'use strict';

// Arrangement numbers from real multi-part music (overnight 7, step 2: the corpus lane).
//   node tools/corpus-stats.js [--lakh N (songs, default 1500)] [--write]
// Reads study-only MIDI from tools/.cache/corpus/ (never shipped, never committed; see its
// manifest.json): POP909 (pop songs: MELODY, BRIDGE, PIANO tracks), Nottingham (folk tunes:
// melody + block chords), and Lakh clean_midi (band arrangements; only files whose track names
// identify a melody and that have a bass track). Only the numbers below enter the repo, as
// docs/reference/arrangement-stats.json (--write); definitions are in DEFS and that file.
// Defined before its first reading, 2026-12-02. The grid: a sixteenth of the file's quarter note
// (ticks, so tempo changes do not matter); notes ring as written; drums (channel 10) are left out.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { readMidi } = require('./midi.js');

const root = path.join(__dirname, '..'), cache = path.join(__dirname, '.cache', 'corpus');
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1]; };
const lakhCap = +(opt('--lakh') || 1500), write = args.includes('--write');
const mod = (a, n) => ((a % n) + n) % n;

const DEFS = {
    grid: 'Sixteenth steps of the file\'s quarter note; a note sounds from its rounded onset step to its rounded written end (at least one step). Parts: the melody, the bass, and each other pitched track (drums excluded). Shares of time are of the steps where two or more pitched notes sound.',
    clash: 'Share of those steps with two notes of DIFFERENT parts a minor second or minor ninth (upper a semitone above an octave of the lower) apart, or a major seventh (mod 12 = 11) that is not colour.',
    clashHeld: 'As clash, counting only pairs that overlap more than an eighth (the repair tolerance: a passing note against a held one passes).',
    maj7: 'Share of steps with colour: a major seventh (mod 12 = 11, 11+ semitones) whose lower note is the root of a major third also sounding (a maj7 chord voiced root under seventh).',
    lowMud: 'Share of steps with two different notes a major third or less apart, the lower under C3 (MIDI 48).',
    crowd: 'Share of steps with five or more pitch classes sounding.',
    cross: 'Share of steps with an accompaniment note sustained (2+ steps) more than a whole tone above the melody\'s top note, or any part under the bass.',
    stepShare: 'Melody (highest note at each onset): share of moves between successive onsets of two semitones or less (repeats included).',
    leap: 'Melody moves of 3-4, 5-7, and 8+ semitones, as shares of all moves.',
    melodyPerBar: 'Melody onsets per bar, over the bars from its first to its last note.',
    restShare: 'Share of those melody bars holding a silent run of the melody of a beat or more inside the bar.',
    chordToneStrong: 'Melody onsets on a strong beat (beat 1, and the bar\'s midpoint in even meters) whose pitch class sounds in the other parts at that step; onsets with nothing else sounding are skipped.',
    phraseBars: 'Per song, the median length in bars of melody phrases (stretches between melody silences of a beat or more).',
    accPerBar: 'Accompaniment onsets (all pitched parts but melody and bass) per bar of the song; accPerPartBar: the same divided by the accompaniment parts that play.',
    partsSounding: 'Mean number of parts sounding, over the steps where any pitched part sounds.',
    bassPerBar: 'Bass onsets per bar of the bass\'s span.',
    bassStrong: 'Share of bass onsets on a strong beat (as above).',
    bassRoot: 'Share of bass onsets whose pitch class is the root of the chord the other parts sound at that step (best-fitting triad or seventh chord template, root position or not, from accompaniment and melody pitch classes; onsets with no full triad found are skipped). bassChordTone: share in that chord at all.',
    bass: 'POP909 and Nottingham have no bass track: their bass is DERIVED, the lowest accompaniment note at each onset when under G3 (MIDI 55). Lakh: the track with most notes among GM programs 33-40 or named bass.',
    stats: 'Per-song values; median, 10th and 90th percentiles across songs of each dataset.'
};

// --- a light second pass over the bytes, for what midi.js leaves out: each track's channels and
// first program, and the tempo-change count (so drums and the bass can be told apart in Lakh)
function scanTracks(bytes)
{
    let at = 0;
    const u32 = () => ((bytes[at++] << 24) | (bytes[at++] << 16) | (bytes[at++] << 8) | bytes[at++]) >>> 0;
    const vlq = () => { let v = 0, b; do { b = bytes[at++]; v = (v << 7) | (b & 127); } while (b & 128 && at < bytes.length); return v; };
    const tag = () => String.fromCharCode(bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3]);
    at = 8 + ((bytes[4] << 24 | bytes[5] << 16 | bytes[6] << 8 | bytes[7]) >>> 0);
    const count = bytes[10] << 8 | bytes[11], out = [];
    let tempos = 0;
    for (let t = 0; t < count && at < bytes.length; ++t)
    {
        if (tag() != 'MTrk') { at += 8 + ((bytes[at + 4] << 24 | bytes[at + 5] << 16 | bytes[at + 6] << 8 | bytes[at + 7]) >>> 0); --t; continue; }
        at += 4;
        const length = u32(), end = at + length, info = { ch: new Array(16).fill(0), program: -1 };
        let status = 0;
        while (at < end)
        {
            vlq();
            let s = bytes[at];
            if (s & 0x80) { status = s; ++at; } else s = status;
            if (s == 0xFF) { const type = bytes[at++], len = vlq(); type == 0x51 && ++tempos; at += len; status = 0; }
            else if (s == 0xF0 || s == 0xF7) { at += vlq(); status = 0; }
            else
            {
                const kind = s & 0xF0, ch = s & 15;
                if (kind == 0xC0 || kind == 0xD0) { const p = bytes[at++]; kind == 0xC0 && info.program < 0 && ch != 9 && (info.program = p); }
                else { at += 2; kind == 0x90 && ++info.ch[ch]; }
                if (!s) break; // (a broken stream)
            }
        }
        at = end;
        out.push(info);
    }
    return { tracks: out, tempos };
}

// the chord's root from pitch classes: the largest template fully present (ties: template order)
const TEMPLATES = [[0, 4, 7, 10], [0, 3, 7, 10], [0, 4, 7, 11], [0, 3, 6, 10], [0, 4, 7], [0, 3, 7], [0, 3, 6], [0, 4, 8], [0, 5, 7], [0, 2, 7]];
function chordRoot(pcs)
{
    let best = null, bestScore = -1;
    for (let r = 0; r < 12; ++r)
    {
        if (!pcs.has(r)) continue;
        TEMPLATES.forEach((t, i) =>
        {
            if (t.every(x => pcs.has((r + x) % 12)))
            {
                const score = t.length*100 - i;
                score > bestScore && (bestScore = score, best = r);
            }
        });
    }
    return best;
}

// one song: parts: [{ part: 'mel'|'bass'|name, notes: [{ step, len, pitch }] }]; barSteps, beatSteps
function measure(parts, barSteps, beatSteps)
{
    const all = parts.flatMap(p => p.notes.map(n => ({ ...n, part: p.part })));
    if (!all.length) return null;
    const first = Math.min(...all.map(n => n.step)), last = Math.max(...all.map(n => n.step + n.len));
    const steps = last;
    const grid = [...Array(steps)].map(() => []);
    for (const n of all)
        for (let s = Math.max(0, n.step); s < Math.min(steps, n.step + n.len); ++s)
            grid[s].push(n);
    const strong = s => mod(s, barSteps) == 0 || (barSteps/beatSteps) % 2 == 0 && mod(s, barSteps) == barSteps/2;
    let multi = 0, held = 0, clash = 0, colour = 0, mud = 0, crowd = 0, cross = 0, anySound = 0, partSum = 0;
    for (let s = first; s < steps; ++s)
    {
        const here = grid[s];
        if (here.length)
        {
            ++anySound;
            partSum += new Set(here.map(n => n.part)).size;
        }
        if (here.length < 2) continue;
        ++multi;
        const pcs = new Set(here.map(n => mod(n.pitch, 12)));
        let c = false, col = false, m = false, h = false;
        for (let i = 0; i < here.length; ++i)
            for (let j = i + 1; j < here.length; ++j)
            {
                const a = here[i], b = here[j];
                if (a.pitch == b.pitch) continue;
                const lo = a.pitch < b.pitch ? a : b, hi = lo == a ? b : a, d = hi.pitch - lo.pitch;
                if (a.part != b.part)
                {
                    const bad = d % 12 == 1 || d % 12 == 11 && !pcs.has(mod(lo.pitch + 4, 12));
                    d % 12 == 11 && !bad && (col = true);
                    bad && (c = true, Math.min(a.step + a.len, b.step + b.len) - Math.max(a.step, b.step) > 2 && (h = true));
                }
                d <= 4 && lo.pitch < 48 && (m = true);
            }
        const mel = here.filter(n => n.part == 'mel'), bass = here.filter(n => n.part == 'bass');
        let x = false;
        if (mel.length)
        {
            const top = Math.max(...mel.map(n => n.pitch));
            x = here.some(n => n.part != 'mel' && n.pitch > top + 2 && n.len >= 2);
        }
        if (bass.length)
        {
            const low = Math.min(...bass.map(n => n.pitch));
            x = x || here.some(n => n.part != 'bass' && n.pitch < low);
        }
        c && ++clash, h && ++held, col && ++colour, m && ++mud, pcs.size >= 5 && ++crowd, x && ++cross;
    }
    const r = { clash: clash/multi, clashHeld: held/multi, maj7: colour/multi, lowMud: mud/multi, crowd: crowd/multi, cross: cross/multi, partsSounding: partSum/anySound };
    const bars = Math.max(1, Math.ceil(steps/barSteps) - Math.floor(first/barSteps));

    // the melody: highest note at each onset
    const melNotes = (parts.find(p => p.part == 'mel') || { notes: [] }).notes;
    const byStep = new Map;
    for (const n of melNotes) (!byStep.has(n.step) || byStep.get(n.step).pitch < n.pitch) && byStep.set(n.step, n);
    const mel = [...byStep.values()].sort((a, b) => a.step - b.step);
    if (mel.length >= 8)
    {
        const moves = [];
        for (let k = 1; k < mel.length; ++k) moves.push(Math.abs(mel[k].pitch - mel[k - 1].pitch));
        const sh = f => moves.filter(f).length/moves.length;
        Object.assign(r, { stepShare: sh(d => d <= 2), leap3to4: sh(d => d >= 3 && d <= 4), leap5to7: sh(d => d >= 5 && d <= 7), leap8up: sh(d => d >= 8) });
        const m0 = Math.floor(mel[0].step/barSteps), m1 = Math.ceil(Math.max(...mel.map(n => n.step + n.len))/barSteps), mbars = Math.max(1, m1 - m0);
        r.melodyPerBar = mel.length/mbars;
        const on = new Uint8Array((m1 - m0)*barSteps);
        for (const n of melNotes)
            for (let s = n.step; s < n.step + n.len; ++s) s - m0*barSteps < on.length && (on[s - m0*barSteps] = 1);
        let rest = 0;
        for (let b = 0; b < mbars; ++b)
        {
            let run = 0, best = 0;
            for (let s = b*barSteps; s < (b + 1)*barSteps; ++s) run = on[s] ? 0 : run + 1, best = Math.max(best, run);
            best >= beatSteps && ++rest;
        }
        r.restShare = rest/mbars;
        // phrases: from the first onset after a rest of a beat or more to the last sounding step before the next
        const phrases = [];
        let start = mel[0].step, end = mel[0].step + mel[0].len;
        for (let k = 1; k < mel.length; ++k)
        {
            if (mel[k].step - end >= beatSteps) { phrases.push((end - start)/barSteps); start = mel[k].step; }
            end = Math.max(end, mel[k].step + mel[k].len);
        }
        phrases.push((end - start)/barSteps);
        r.phraseBars = median(phrases);
        // chord tones on strong beats
        let ct = 0, ctn = 0;
        for (const n of mel)
        {
            if (!strong(n.step)) continue;
            const other = new Set(grid[n.step].filter(x => x.part != 'mel').map(x => mod(x.pitch, 12)));
            if (!other.size) continue;
            ++ctn, other.has(mod(n.pitch, 12)) && ++ct;
        }
        ctn >= 4 && (r.chordToneStrong = ct/ctn);
    }
    // accompaniment
    const acc = parts.filter(p => p.part != 'mel' && p.part != 'bass');
    const accNotes = acc.reduce((t, p) => t + p.notes.length, 0), accParts = acc.filter(p => p.notes.length).length;
    r.accPerBar = accNotes/bars;
    accParts && (r.accPerPartBar = accNotes/bars/accParts);
    // bass
    const bassNotes = (parts.find(p => p.part == 'bass') || { notes: [] }).notes;
    if (bassNotes.length >= 8)
    {
        const b0 = Math.floor(Math.min(...bassNotes.map(n => n.step))/barSteps), b1 = Math.ceil(Math.max(...bassNotes.map(n => n.step + n.len))/barSteps);
        const onsets = [...new Map(bassNotes.map(n => [n.step, n])).values()];
        r.bassPerBar = onsets.length/Math.max(1, b1 - b0);
        r.bassStrong = onsets.filter(n => strong(n.step)).length/onsets.length;
        let rt = 0, tone = 0, nr = 0;
        for (const n of onsets)
        {
            const pcs = new Set(grid[n.step].filter(x => x.part != 'bass').map(x => mod(x.pitch, 12)));
            const rootPc = chordRoot(pcs);
            if (rootPc == null) continue;
            ++nr, mod(n.pitch, 12) == rootPc && ++rt, pcs.has(mod(n.pitch, 12)) && ++tone;
        }
        nr >= 4 && (r.bassRoot = rt/nr, r.bassChordTone = tone/nr);
    }
    return r;
}

const toSteps = (notes, division, offset = 0) => notes.map(n =>
{
    const step = Math.round((n.tick - offset)*4/division);
    return { step, len: Math.max(1, Math.round((n.tick + n.dur - offset)*4/division) - step), pitch: n.pitch };
}).filter(n => n.step >= 0);

// the DERIVED bass of a piano-style accompaniment: at each onset, the lowest accompaniment note under G3
function deriveBass(accNotes)
{
    const low = new Map;
    for (const n of accNotes) (!low.has(n.step) || low.get(n.step).pitch > n.pitch) && low.set(n.step, n);
    const bass = new Set([...low.values()].filter(n => n.pitch < 55));
    return { bass: [...bass], rest: accNotes.filter(n => !bass.has(n)) };
}

function median(xs) { const s = [...xs].sort((a, b) => a - b); return s.length ? s.length % 2 ? s[s.length >> 1] : (s[s.length/2 - 1] + s[s.length/2])/2 : null; }
function pct(xs, p) { const s = [...xs].sort((a, b) => a - b); if (!s.length) return null; const i = (s.length - 1)*p, lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo])*(i - lo); }

// --- the datasets
function* pop909()
{
    const dir = path.join(cache, 'pop909', 'x', 'POP909-Dataset-master', 'POP909');
    for (const id of fs.readdirSync(dir).sort())
    {
        try
        {
            const bytes = fs.readFileSync(path.join(dir, id, id + '.mid')), m = readMidi(bytes);
            // the meter and the bar phase from the dataset's beat annotation (seconds; column 3 marks downbeats)
            const beats = fs.readFileSync(path.join(dir, id, 'beat_midi.txt'), 'utf8').trim().split(/\r?\n/).map(l => l.trim().split(/\s+/).map(Number));
            const downs = beats.map((b, i) => b[2] == 1 ? i : -1).filter(i => i >= 0);
            const gaps = downs.slice(1).map((d, i) => d - downs[i]), per = median(gaps) || 4;
            const tick = sec => sec*1e6/m.tempo*m.division;
            const offset = Math.round(tick(beats[downs[0] ?? 0][0]));
            const ph = offset % (per*m.division);
            const tr = name => (m.tracks.find(t => t.name.trim().toUpperCase() == name) || { notes: [] }).notes;
            const acc = toSteps([...tr('PIANO')], m.division, ph), bridge = toSteps(tr('BRIDGE'), m.division, ph);
            const { bass, rest } = deriveBass(acc);
            yield { id, barSteps: per*4, beatSteps: 4, parts: [{ part: 'mel', notes: toSteps(tr('MELODY'), m.division, ph) }, { part: 'bass', notes: bass }, { part: 'piano', notes: rest }, { part: 'bridge', notes: bridge }] };
        }
        catch (e) { yield { id, error: e.message }; }
    }
}

function* nottingham()
{
    const dir = path.join(cache, 'nottingham', 'x', 'nottingham-dataset-master', 'MIDI');
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.mid')).sort())
    {
        try
        {
            const m = readMidi(fs.readFileSync(path.join(dir, f)));
            const [num, den] = m.timeSig, beatSteps = den == 8 && num % 3 == 0 ? 6 : 16/den, barSteps = num*16/den;
            const withNotes = m.tracks.filter(t => t.notes.length);
            if (withNotes.length < 2) { yield { id: f, error: 'one track' }; continue; }
            const { bass, rest } = deriveBass(toSteps(withNotes[1].notes, m.division));
            yield { id: f, barSteps, beatSteps, parts: [{ part: 'mel', notes: toSteps(withNotes[0].notes, m.division) }, { part: 'bass', notes: bass }, { part: 'chords', notes: rest }] };
        }
        catch (e) { yield { id: f, error: e.message }; }
    }
}

function* lakh()
{
    const dir = path.join(cache, 'lakh-clean', 'x', 'clean_midi');
    const files = [];
    for (const artist of fs.readdirSync(dir).filter(a => fs.statSync(path.join(dir, a)).isDirectory()))
    {
        const seen = new Set;
        for (const f of fs.readdirSync(path.join(dir, artist)))
        {
            const song = f.replace(/(\.\d+)?\.mid$/i, '').toLowerCase();
            if (!/\.mid$/i.test(f) || seen.has(song)) continue; // (one version a song)
            seen.add(song);
            files.push(path.join(artist, f));
        }
    }
    // a fixed shuffle (by hash), so the cap samples across artists
    const h = s => crypto.createHash('md5').update(s).digest('hex');
    files.sort((a, b) => h(a) < h(b) ? -1 : 1);
    let kept = 0;
    for (const f of files)
    {
        if (kept >= lakhCap) return;
        try
        {
            const bytes = fs.readFileSync(path.join(dir, f));
            if (bytes.length > 400000) continue;
            const m = readMidi(bytes), scan = scanTracks(bytes);
            if (m.format != 1 || scan.tracks.length != m.tracks.length) continue;
            const [num, den] = m.timeSig;
            if (![2, 3, 4, 6, 12].includes(num) || (den != 4 && !(den == 8 && num % 3 == 0))) continue;
            const tracks = m.tracks.map((t, i) =>
            {
                const ch = scan.tracks[i].ch, total = ch.reduce((a, b) => a + b, 0);
                return { ...t, drum: total > 0 && ch[9] > total/2, program: scan.tracks[i].program };
            }).filter(t => t.notes.length && !t.drum);
            const melodyName = /melod|vocal|voice|vox|sing|^lead$|lead voc|lead vox|tune|canto|voz/i;
            const mels = tracks.filter(t => melodyName.test(t.name) && !/bass|drum|perc|back|harm|bgv|choir|2nd|second/i.test(t.name));
            if (!mels.length) continue;
            const mel = mels.reduce((a, b) => b.notes.length > a.notes.length ? b : a);
            const basses = tracks.filter(t => t != mel && (t.program >= 32 && t.program <= 39 || /bass/i.test(t.name)));
            if (!basses.length) continue;
            const bass = basses.reduce((a, b) => b.notes.length > a.notes.length ? b : a);
            const beatSteps = den == 8 ? 6 : 4, barSteps = num*16/den;
            const parts = [{ part: 'mel', notes: toSteps(mel.notes, m.division) }, { part: 'bass', notes: toSteps(bass.notes, m.division) }];
            tracks.filter(t => t != mel && t != bass).forEach((t, i) => parts.push({ part: 't' + i, notes: toSteps(t.notes, m.division) }));
            if (parts.reduce((t, p) => t + p.notes.length, 0) > 60000) continue;
            ++kept;
            yield { id: f, barSteps, beatSteps, parts };
        }
        catch (e) { /* (unreadable files are skipped) */ }
    }
}

const KEYS = ['clash', 'clashHeld', 'maj7', 'lowMud', 'crowd', 'cross', 'stepShare', 'leap3to4', 'leap5to7', 'leap8up', 'melodyPerBar', 'restShare', 'chordToneStrong', 'phraseBars', 'accPerBar', 'accPerPartBar', 'partsSounding', 'bassPerBar', 'bassStrong', 'bassRoot', 'bassChordTone'];
const round = x => x == null ? null : Math.round(x*1000)/1000;
const datasets = {
    pop909: { name: 'POP909 (Music X Lab, MIT licence): 909 Chinese pop songs arranged for piano by musicians; MELODY, BRIDGE (sub-melody) and PIANO tracks; bass derived from the piano', gen: pop909 },
    nottingham: { name: 'Nottingham Music Database (jukedeck MIDI rendering, GPL-3.0): 1036 British/American folk tunes; melody + block-chord track; bass derived from the chords', gen: nottingham },
    lakh: { name: 'Lakh MIDI dataset clean_midi (Raffel 2016, CC-BY 4.0 for the dataset; the MIDI files are third-party): pop/rock band arrangements; one version per song, sampled by hash; only files with a named melody track and a bass track', gen: lakh }
};
const out = { generated: '2026-12-02', tool: 'tools/corpus-stats.js', definitions: DEFS, caveats: [
    'Nottingham chords are a mechanical rendering (close block triads around G2-D3 under every bar): its lowMud, cross, crowd and all bass numbers describe that rendering, not musicianship. Use it for the melody and chord-tone numbers only.',
    'POP909 and Nottingham bass is derived (see definitions.bass); POP909\'s is a pianist\'s left hand, so it moves more (arpeggios) than a bass part would.',
    'Lakh files are hobbyist transcriptions, often unquantized with overlapping vocal notes and doubled parts; its clash is an upper reference. clashHeld is the fairer number for a held-note gate.',
    'Strong beats are beat 1 and the bar\'s midpoint only, so bassStrong counts onsets on those, not every beat.'
], datasets: {} };
for (const [key, d] of Object.entries(datasets))
{
    const rows = [];
    let errors = 0;
    for (const song of d.gen())
    {
        if (song.error) { ++errors; continue; }
        if (!song.parts[0].notes.length) { ++errors; continue; }
        const r = measure(song.parts, song.barSteps, song.beatSteps);
        r ? rows.push(r) : ++errors;
    }
    const stats = {};
    for (const k of KEYS)
    {
        const xs = rows.map(r => r[k]).filter(x => x != null && isFinite(x));
        stats[k] = { n: xs.length, p10: round(pct(xs, 0.1)), median: round(median(xs)), p90: round(pct(xs, 0.9)) };
    }
    out.datasets[key] = { source: d.name, songs: rows.length, skipped: errors, stats };
    console.log('\n' + key, rows.length, 'songs', errors, 'skipped');
    for (const k of KEYS) console.log('  ' + k.padEnd(16), String(stats[k].p10).padStart(7), String(stats[k].median).padStart(7), String(stats[k].p90).padStart(7), ' n', stats[k].n);
}
if (write)
{
    fs.writeFileSync(path.join(root, 'docs', 'reference', 'arrangement-stats.json'), JSON.stringify(out, null, 2) + '\n');
    console.log('\nwrote docs/reference/arrangement-stats.json');
}
