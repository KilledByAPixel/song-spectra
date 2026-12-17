'use strict';

///////////////////////////////////////////////////////////////////////////////
// note-judge.js - the note judge (Overnight 8, plan 1b; a dev tool, never ships)
//
//   node tools/judge/note-judge.js train              builds tools/.cache/judge/note-model.json
//   node tools/judge/note-judge.js song STYLE SEED    prints one song's tune score
//   node tools/judge/note-judge.js sanity [COUNT] [FIRST] [STYLES]
//                                                     median surprise per style (20 seeds from 1001)
//
// What it measures: how natural a song's TUNE is given its chords, from note data, as the
// mean surprise per note (negative log2-likelihood, bits) under a chord-conditioned
// interval-and-rhythm n-gram model trained on the study corpora. Lower is more expected;
// the judge reports whether a tune lands inside the corpus's own middle 50% (`band`),
// never "lower is better" (a likelihood rewards the safe and dull).
//
// Training data (study only; it stays in tools/.cache/, only counts are written):
//   - POP909 (tools/.cache/corpus/pop909/x/POP909-Dataset-master/POP909/NNN/): the MELODY track
//     of NNN.mid, chords from chord_midi.txt (seconds; mapped to ticks through the file's own
//     tempo map). Labels like "C#:min7/b7": the slash bass is ignored, "N" or an unknown quality
//     means no chord.
//   - Nottingham (tools/.cache/corpus/nottingham/x/nottingham-dataset-master/MIDI/*.mid): track 0
//     is the tune, track 1 the block chords; the chord at a step is the pitch classes sounding
//     in track 1 there.
//   Lakh is not used.
//
// The tune: notes sorted by onset, quantized to sixteenths (round(tick / (division/4))); of
// notes starting on the same sixteenth only the highest is kept (a melody, not a chord).
//
// Tokens: one per note after the first, from the note before it:
//   interval  pitch - previous pitch, in semitones, clamped to -12..+12 (25 values)
//   rhythm    the onset gap from the previous note in sixteenths (its length plus any rest),
//             floored to a bucket of {1,2,3,4,6,8,12,16+} (5 -> 4, 7 -> 6, 10 -> 8, 20 -> 16+)
//   chord     is this note's pitch class in the chord sounding at its onset? {yes, no, unknown}
//   token id = ((interval + 12)*8 + bucket)*3 + chord, so V = 600 tokens.
//
// The model: order 3 (a token given the two before it; a tune starts with two BOS pads), with
// interpolated Witten-Bell smoothing down to an add-k (k = 0.5) unigram:
//   P1(t)     = (c(t) + k) / (N + kV)
//   P2(t|b)   = (c(b,t) + T(b) P1(t)) / (c(b) + T(b))              T = distinct tokens seen after
//   P3(t|a,b) = (c(a,b,t) + T(a,b) P2(t|b)) / (c(a,b) + T(a,b))
// A tune's surprise is the mean of -log2 P3 over its tokens.
//
// The band: the corpora are split by tune, every 5th tune of each held out. The model is
// trained on the other four fifths; the held-out tunes are scored and their 25th/50th/75th
// percentiles written as `band` (both corpora together) and `bands` (each alone).
//
// A song's tune (scoreSong): the band lead (instrument slot 5; Techno's 4, Piano's right hand
// 1), read from songLayout as tools/proof.js reads it; the chord at a step from the band
// arranger's trace (arrangeLast()), as proof.js does. Without a trace every chord is unknown.
///////////////////////////////////////////////////////////////////////////////

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const CORPUS = path.join(ROOT, 'tools', '.cache', 'corpus');
const MODEL_FILE = path.join(ROOT, 'tools', '.cache', 'judge', 'note-model.json');
const BUCKETS = [1, 2, 3, 4, 6, 8, 12, 16];
const V = 25*8*3, BOS = V, K = 0.5, HOLD_OUT = 5;
const mod12 = x => ((x % 12) + 12) % 12;

///////////////////////////////////////////////////////////////////////////////
// tokens

function bucketOf(gap)
{
    let b = 0;
    while (b + 1 < BUCKETS.length && BUCKETS[b + 1] <= gap) ++b;
    return b;
}

// tune: [{step, len, pitch}] (sixteenths, semitones); chordAt(step) -> [pitch classes] | null
function tokenize(tune, chordAt)
{
    const sorted = tune.slice().sort((a, b) => a.step - b.step || b.pitch - a.pitch), notes = [];
    for (const n of sorted)
        (!notes.length || notes[notes.length - 1].step != n.step) && notes.push(n);
    const tokens = [];
    for (let i = 1; i < notes.length; ++i)
    {
        const iv = Math.max(-12, Math.min(12, Math.round(notes[i].pitch - notes[i - 1].pitch)));
        const chord = chordAt ? chordAt(notes[i].step) : null;
        const ct = chord && chord.length ? (chord.includes(mod12(Math.round(notes[i].pitch))) ? 0 : 1) : 2;
        tokens.push(((iv + 12)*8 + bucketOf(notes[i].step - notes[i - 1].step))*3 + ct);
    }
    return tokens;
}

function describeToken(t)
{
    const ct = t % 3, b = (t/3 | 0) % 8, iv = (t/24 | 0) - 12;
    return `${iv >= 0 ? '+' : ''}${iv}/${BUCKETS[b]}${b == 7 ? '+' : ''}/${['ct', 'non', '?'][ct]}`;
}

///////////////////////////////////////////////////////////////////////////////
// the model

function newCounts() { return { uni: new Array(V).fill(0), bi: {}, tri: {} }; }

function addTune(counts, tokens)
{
    let a = BOS, b = BOS;
    for (const t of tokens)
    {
        counts.uni[t]++;
        const bi = counts.bi[b] ||= {}, tri = counts.tri[a + ',' + b] ||= {};
        bi[t] = (bi[t] || 0) + 1;
        tri[t] = (tri[t] || 0) + 1;
        a = b, b = t;
    }
}

// totals and type counts per context, for scoring
function prepare(model)
{
    const sum = o => { let n = 0, T = 0; for (const k in o) n += o[k], ++T; return { n, T }; };
    model.N = model.uni.reduce((x, y) => x + y, 0);
    model.biSum = {}, model.triSum = {};
    for (const k in model.bi) model.biSum[k] = sum(model.bi[k]);
    for (const k in model.tri) model.triSum[k] = sum(model.tri[k]);
    return model;
}

function probability(model, a, b, t)
{
    const p1 = (model.uni[t] + K)/(model.N + K*V);
    const bc = model.bi[b], bs = model.biSum[b];
    const p2 = bc ? ((bc[t] || 0) + bs.T*p1)/(bs.n + bs.T) : p1;
    const tk = a + ',' + b, tc = model.tri[tk], ts = model.triSum[tk];
    return tc ? ((tc[t] || 0) + ts.T*p2)/(ts.n + ts.T) : p2;
}

let loaded = null;
function loadModel()
{
    if (loaded) return loaded;
    if (!fs.existsSync(MODEL_FILE))
        throw new Error(`note judge: no model at ${MODEL_FILE}; run "node tools/judge/note-judge.js train"`);
    return loaded = prepare(JSON.parse(fs.readFileSync(MODEL_FILE, 'utf8')));
}

function scoreTokens(model, tokens)
{
    let a = BOS, b = BOS;
    const bits = tokens.map(t => { const s = -Math.log2(probability(model, a, b, t)); a = b, b = t; return s; });
    return { surprise: bits.length ? bits.reduce((x, y) => x + y, 0)/bits.length : NaN, notes: bits.length, bits };
}

// tune: [{step, len, pitch}] in sixteenths; chordAt(step) -> pitch classes | null
// returns { surprise (mean bits a note), notes (tokens scored), bits (per token) }
function scoreNotes(tune, chordAt, model = loadModel())
{
    return scoreTokens(model, tokenize(tune, chordAt));
}

///////////////////////////////////////////////////////////////////////////////
// generated songs

// the tune and its chords, read the way tools/proof.js reads them, in sixteenths
function songTune(song, P, trace)
{
    const v = P.songValidate(song), l = P.songLayout(v), ss = l.stepSamples, beat = v.stepsPerBeat || 4;
    const style = song.edit && song.edit.style, tuneInst = style == 'techno' ? 4 : style == 'piano' ? 1 : 5;
    const to16 = step => Math.round(step*4/beat), from16 = s => Math.round(s*beat/4);
    const inst = v.instruments[tuneInst], tune = [];
    if (inst && inst.vol && inst.type != 'none')
        for (const n of l.notes)
            n.inst == tuneInst && tune.push({ step: to16(Math.round(n.time/ss)), len: Math.max(1, to16(Math.round(n.length/ss))), pitch: Math.round(n.pitch) });
    let chordAt = () => null;
    if (trace && trace.length && !['piano', 'techno'].includes(style))
    {
        const spans = [];
        l.sections.forEach(s =>
        {
            const sec = v.sections[s.section], t = trace[s.section], key = v.key + (sec.key || 0);
            t && t.events && spans.push({ from: Math.round(s.start/ss), to: Math.round(s.end/ss), events: t.events, key });
        });
        chordAt = s16 =>
        {
            const step = from16(s16), sp = spans.find(x => step >= x.from && step < x.to);
            if (!sp) return null;
            const at = step - sp.from, e = sp.events.filter(x => x.at <= at).pop();
            return e ? (e.chord.pad || e.chord.tones).map(t => mod12(t + sp.key)) : null;
        };
    }
    return { tune, chordAt };
}

// song: as from generate(style, {}, seeded(seed)); P: loadAll(['songValidate', 'songLayout', ...]);
// trace: arrangeLast() right after generate (band styles), or null
function scoreSong(song, P, trace, model = loadModel())
{
    const { tune, chordAt } = songTune(song, P, trace), r = scoreNotes(tune, chordAt, model), band = model.band;
    const chordKnown = tune.length ? tune.filter(n => chordAt(n.step)).length/tune.length : 0;
    return { surprise: r.surprise, notes: r.notes, chordKnown, band, inBand: r.surprise >= band.p25 && r.surprise <= band.p75 };
}

///////////////////////////////////////////////////////////////////////////////
// the corpora (study data: read here, never copied out)

// the tempo map of a MIDI file: [{tick, us (a quarter)}], from every track's FF 51 events
function tempoMap(bytes)
{
    let at = 14;
    const division = bytes[12] << 8 | bytes[13], count = bytes[10] << 8 | bytes[11], map = [];
    at = 8 + ((bytes[4] << 24 | bytes[5] << 16 | bytes[6] << 8 | bytes[7]) >>> 0);
    const vlq = () => { let v = 0, b; do { b = bytes[at++]; v = (v << 7) | (b & 127); } while (b & 128 && at < bytes.length); return v; };
    for (let t = 0; t < count && at + 8 <= bytes.length; ++t)
    {
        const id = String.fromCharCode(bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3]);
        const length = (bytes[at + 4] << 24 | bytes[at + 5] << 16 | bytes[at + 6] << 8 | bytes[at + 7]) >>> 0;
        at += 8;
        const end = at + length;
        if (id != 'MTrk') { at = end; --t; continue; }
        let tick = 0, status = 0;
        while (at < end)
        {
            tick += vlq();
            let s = bytes[at];
            if (s & 0x80) { status = s; ++at; } else s = status;
            if (s == 0xFF)
            {
                const type = bytes[at++], len = vlq();
                type == 0x51 && len == 3 && map.push({ tick, us: bytes[at] << 16 | bytes[at + 1] << 8 | bytes[at + 2] });
                at += len, status = 0;
            }
            else if (s == 0xF0 || s == 0xF7) { at += vlq(); status = 0; }
            else at += (s & 0xF0) == 0xC0 || (s & 0xF0) == 0xD0 ? 1 : 2;
        }
        at = end;
    }
    map.sort((a, b) => a.tick - b.tick);
    (!map.length || map[0].tick > 0) && map.unshift({ tick: 0, us: 500000 });
    return { division, map };
}

function secondsToTicks(sec, { division, map })
{
    let t0 = 0, tick = 0;
    for (let i = 0; i < map.length; ++i)
    {
        const next = map[i + 1], spt = map[i].us/1e6/division;
        const segEnd = next ? t0 + (next.tick - map[i].tick)*spt : Infinity;
        if (sec < segEnd) return map[i].tick + (sec - t0)/spt;
        t0 = segEnd, tick = next.tick;
    }
    return tick;
}

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUALITY = { maj: [0, 4, 7], min: [0, 3, 7], sus2: [0, 2, 7], sus4: [0, 5, 7], min7: [0, 3, 7, 10], maj7: [0, 4, 7, 11],
    7: [0, 4, 7, 10], 'sus4(b7)': [0, 5, 7, 10], maj6: [0, 4, 7, 9], min6: [0, 3, 7, 9], dim: [0, 3, 6], dim7: [0, 3, 6, 9],
    hdim7: [0, 3, 6, 10], aug: [0, 4, 8], minmaj7: [0, 3, 7, 11] };
function parseChord(label)
{
    const m = /^([A-G])([#b]*):([^/]+)/.exec(label.trim());
    if (!m || !QUALITY[m[3]]) return null;
    const root = NOTE[m[1]] + [...m[2]].reduce((x, c) => x + (c == '#' ? 1 : -1), 0);
    return QUALITY[m[3]].map(x => mod12(root + x));
}

// a sorted list of spans [{from, to, pcs}] -> chordAt(step)
function spanLookup(spans)
{
    return step =>
    {
        let lo = 0, hi = spans.length - 1;
        while (lo <= hi)
        {
            const mid = lo + hi >> 1, s = spans[mid];
            if (step < s.from) hi = mid - 1;
            else if (step >= s.to) lo = mid + 1;
            else return s.pcs;
        }
        return null;
    };
}

function melodyOf(notes, division)
{
    return notes.map(n => ({ step: Math.round(n.tick*4/division), len: Math.max(1, Math.round(n.dur*4/division)), pitch: n.pitch }));
}

function readPop909(readMidi)
{
    const dir = path.join(CORPUS, 'pop909', 'x', 'POP909-Dataset-master', 'POP909'), tunes = [];
    if (!fs.existsSync(dir)) return tunes;
    for (const id of fs.readdirSync(dir).filter(d => /^\d+$/.test(d)).sort())
    {
        const mid = path.join(dir, id, id + '.mid'), chords = path.join(dir, id, 'chord_midi.txt');
        if (!fs.existsSync(mid) || !fs.existsSync(chords)) continue;
        try
        {
            const bytes = fs.readFileSync(mid), m = readMidi(bytes), tempo = tempoMap(bytes);
            const track = m.tracks.find(t => t.name.trim().toUpperCase() == 'MELODY');
            if (!track || track.notes.length < 8) continue;
            const q = m.division/4, spans = [];
            for (const line of fs.readFileSync(chords, 'utf8').split(/\r?\n/))
            {
                const [a, b, label] = line.split('\t');
                if (label == null) continue;
                const pcs = parseChord(label);
                pcs && spans.push({ from: Math.round(secondsToTicks(+a, tempo)/q), to: Math.round(secondsToTicks(+b, tempo)/q), pcs });
            }
            spans.sort((x, y) => x.from - y.from);
            tunes.push({ corpus: 'pop909', name: id, notes: melodyOf(track.notes, m.division), chordAt: spanLookup(spans) });
        }
        catch (e) { console.warn(`pop909 ${id}: ${e.message}`); }
    }
    return tunes;
}

function readNottingham(readMidi)
{
    const dir = path.join(CORPUS, 'nottingham', 'x', 'nottingham-dataset-master', 'MIDI'), tunes = [];
    if (!fs.existsSync(dir)) return tunes;
    for (const f of fs.readdirSync(dir).filter(f => /^[a-z-]+\d+\.mid$/i.test(f)).sort())
    {
        try
        {
            const m = readMidi(fs.readFileSync(path.join(dir, f))), withNotes = m.tracks.filter(t => t.notes.length);
            if (withNotes.length < 2 || withNotes[0].notes.length < 8) continue;
            const q = m.division/4, at = new Map;
            for (const n of withNotes[1].notes)
                for (let s = Math.round(n.tick/q), e = Math.round((n.tick + n.dur)/q); s < e; ++s)
                    at.has(s) || at.set(s, new Set), at.get(s).add(mod12(n.pitch));
            tunes.push({ corpus: 'nottingham', name: f.replace(/\.mid$/, ''), notes: melodyOf(withNotes[0].notes, m.division),
                chordAt: s => at.has(s) && at.get(s).size >= 2 ? [...at.get(s)] : null });
        }
        catch (e) { console.warn(`nottingham ${f}: ${e.message}`); }
    }
    return tunes;
}

function percentiles(values)
{
    const s = values.filter(Number.isFinite).sort((a, b) => a - b), at = p => s[Math.min(s.length - 1, Math.max(0, Math.round(p*(s.length - 1))))];
    const r = x => Math.round(x*1000)/1000;
    return { p25: r(at(.25)), p50: r(at(.5)), p75: r(at(.75)), tunes: s.length };
}

function train()
{
    const { readMidi } = require(path.join(ROOT, 'tools', 'midi.js'));
    const corpora = { pop909: readPop909(readMidi), nottingham: readNottingham(readMidi) };
    const counts = newCounts(), held = [], stats = {};
    for (const [name, tunes] of Object.entries(corpora))
    {
        const st = stats[name] = { tunes: tunes.length, trainTunes: 0, trainNotes: 0, heldTunes: 0, heldNotes: 0, chordKnown: 0, chordTone: 0 };
        tunes.forEach((tune, i) =>
        {
            const tokens = tokenize(tune.notes, tune.chordAt);
            tokens.forEach(t => { t % 3 != 2 && ++st.chordKnown; t % 3 == 0 && ++st.chordTone; });
            if (i % HOLD_OUT == 0) { held.push({ corpus: name, name: tune.name, tokens }); st.heldTunes++, st.heldNotes += tokens.length; }
            else { addTune(counts, tokens); st.trainTunes++, st.trainNotes += tokens.length; }
        });
        const all = st.trainNotes + st.heldNotes;
        st.chordKnownShare = Math.round(1000*st.chordKnown/all)/1000, st.chordToneShare = Math.round(1000*st.chordTone/Math.max(1, st.chordKnown))/1000;
        delete st.chordKnown, delete st.chordTone;
    }
    const model = prepare({ ...counts });
    const scores = held.filter(h => h.tokens.length >= 16).map(h => ({ ...h, surprise: scoreTokens(model, h.tokens).surprise }));
    const out = {
        about: 'note judge model (tools/judge/note-judge.js): order-3 Witten-Bell n-gram over (interval, onset-gap bucket, chord tone) tokens; counts only, from study corpora; never ships',
        built: new Date().toISOString(), V, K, buckets: BUCKETS, holdOut: `every ${HOLD_OUT}th tune of each corpus`, stats,
        band: percentiles(scores.map(s => s.surprise)),
        bands: Object.fromEntries(Object.keys(corpora).map(c => [c, percentiles(scores.filter(s => s.corpus == c).map(s => s.surprise))])),
        uni: counts.uni, bi: counts.bi, tri: counts.tri };
    fs.mkdirSync(path.dirname(MODEL_FILE), { recursive: true });
    fs.writeFileSync(MODEL_FILE, JSON.stringify(out));
    loaded = null;
    const top = counts.uni.map((c, t) => [t, c]).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t, c]) => `${describeToken(t)} ${c}`);
    console.log(JSON.stringify({ stats, band: out.band, bands: out.bands, contexts: { bi: Object.keys(counts.bi).length, tri: Object.keys(counts.tri).length },
        bytes: fs.statSync(MODEL_FILE).size, topTokens: top }, null, 1));
}

///////////////////////////////////////////////////////////////////////////////
// the CLI

function loadGenerator()
{
    const L = require(path.join(ROOT, 'tests', 'load.js'));
    return { L, P: L.loadAll(['generate', 'songValidate', 'songLayout', 'instrumentInfo', 'arrangeLast']) };
}

function scoreSeed(L, P, style, seed)
{
    const song = P.generate(style, {}, L.seeded(seed)), trace = P.arrangeLast ? P.arrangeLast() : null;
    return scoreSong(song, P, trace);
}

if (require.main == module)
{
    const [command, ...args] = process.argv.slice(2);
    const r3 = x => Math.round(x*1000)/1000;
    if (command == 'train')
        train();
    else if (command == 'song' && args.length >= 2)
    {
        const { L, P } = loadGenerator(), r = scoreSeed(L, P, args[0], +args[1]);
        console.log(JSON.stringify({ style: args[0], seed: +args[1], surprise: r3(r.surprise), notes: r.notes, chordKnown: r3(r.chordKnown), inBand: r.inBand, band: r.band }));
    }
    else if (command == 'sanity')
    {
        const { L, P } = loadGenerator(), count = +args[0] || 20, first = +args[1] || 1001;
        const styles = (args[2] || 'adventure,synthwave,lofi,dnb').split(','), med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
        const model = loadModel();
        console.log('corpus band', JSON.stringify(model.band), 'pop909', JSON.stringify(model.bands.pop909), 'nottingham', JSON.stringify(model.bands.nottingham));
        for (const style of styles)
        {
            const rows = [];
            for (let k = 0; k < count; ++k) rows.push(scoreSeed(L, P, style, first + k));
            const s = rows.map(r => r.surprise);
            console.log(style.padEnd(10), 'median', r3(med(s)), 'min', r3(Math.min(...s)), 'max', r3(Math.max(...s)),
                'inBand', rows.filter(r => r.inBand).length + '/' + count, 'notes', med(rows.map(r => r.notes)), 'chordKnown', r3(med(rows.map(r => r.chordKnown))));
        }
    }
    else
    {
        console.log('usage: node tools/judge/note-judge.js train | song STYLE SEED | sanity [COUNT] [FIRST] [STYLES]');
        process.exitCode = 1;
    }
}

module.exports = { scoreNotes, scoreSong, songTune, tokenize, describeToken, loadModel, train, MODEL_FILE, readPop909, readNottingham };
