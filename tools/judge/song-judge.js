'use strict';

///////////////////////////////////////////////////////////////////////////////
// song-judge.js - the song judge (Overnight 11, Task 2a/2b; a dev tool, never ships)
//
//   node tools/judge/song-judge.js song STYLE SEED [--tree DIR]   one song: five axes and overall
//   node tools/judge/song-judge.js report [STYLES] [COUNT] [FIRST] per style: median, 10th percentile,
//                                                                 the 5 worst seeds and what sank them
//   node tools/judge/song-judge.js calibrate [--write]             the check against verdicts.json (STATUS: NOT
//                                                                 calibrated; --write rewrites judge-weights.json)
//   node tools/judge/song-judge.js train                           tune-model.json from the study corpora
//
// It grades a song from its NOTE DATA only (no audio, no bake), on five axes of 0-100:
//
//   tune         the lead line against the study corpora (POP909 + Nottingham, tools/.cache/corpus),
//                three readings, each scored by how far it falls OUTSIDE the corpus's middle 50%
//                (in units of that band's width, so a reading inside the band costs nothing):
//                  surprise  mean bits a note of the interval (semitones, -12..12: 25 tokens) given the
//                            one before, a bigram interpolated with its unigram (Witten-Bell). 25x25
//                            cells are dense in the corpus, so nothing is out of vocabulary (Overnight 8's
//                            trigram over 600 tokens scored every tune of ours 8-9 bits against the
//                            corpus's 4.5-6.4: sparsity, not quality).
//                  rhythm    entropy (bits) of the onset gaps (8 buckets, 1..16+ sixteenths)
//                  contour   entropy of (gap bucket, direction up/same/down) pairs
//                Costs (after the 2026-12-09 review): surprise only as it nears RANDOM notes (a seeded random-lead
//                yardstick) or falls under the corpus; rhythm and contour only when plainer than the corpus. A
//                song with no lead scores 0 (a scrap of one, up to 50). Mostly saturated at 100 outside Techno/Piano.
//   harmony      tools/proof.js's reading of every pitched note (src/generator/proof.js proofRead):
//                the held clash share of the song, the clash share of its worst 4-bar window, and
//                crowding (5+ pitch classes at once).
//   development  tools/development.js measure: how alike returning sections are (1 = a copy), the
//                share of boundaries into a peak with a device, first vs last peak lift, and the
//                energy arc (spread of notes per bar across sections); one chord root for the whole song
//                caps it at 30.
//   life         change inside sections, 4 bars at a time: parts entering or leaving, the lead's
//                register moving 2+ semitones, a part's rhythm changing; dead stretches (8+ bars
//                where every bar repeats the bar 1 or 2 before it, part by part 85% alike, so the player's
//                random note drops do not hide a loop; or is silent); sound motion
//                (development.js motion: curves or waves on long sections).
//   shape        bars before the tune enters, bars to the full groove (75% of the most parts that
//                ever sound together), silent gaps inside the song, and the ending (tonic chord,
//                tonic in the bass, the last lead note held a beat).
//
// OVERALL = a*min(axes) + (1 - a)*weighted mean: one broken axis sinks a song. a and the weights are
// fitted by "calibrate" on the user's pairs (verdicts.json) outside its pre-registered heldOut ids.
//
// STATUS (2026-12-09, after the skeptics' review): NOT CALIBRATED. The check set cannot tell this judge from
// "the newer tree wins"; held-out agreement moves with the split and vanishes under a 2-point margin; it
// ranks styles against each other below chance. A dev report only: never a gate, never shipped.
//
// Old songs are rebuilt from their own tree (a baseline worktree or a commit checked out to a temp
// worktree), read through that tree's own songValidate/songLayout; the judge's measures are this tree's.
///////////////////////////////////////////////////////////////////////////////

const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const MODEL_FILE = path.join(__dirname, 'tune-model.json'), WEIGHTS_FILE = path.join(__dirname, 'judge-weights.json');
const VERDICTS_FILE = path.join(__dirname, 'verdicts.json');
const AXES = ['tune', 'harmony', 'development', 'life', 'shape'];
const STYLES = ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'techno', 'piano', 'house', 'jazzhop'];
const clamp01 = x => Math.max(0, Math.min(1, x));
const lin = (x, good, bad) => clamp01((x - bad)/(good - bad)); // 1 at good, 0 at bad (either direction)
const r1 = x => Math.round(x*10)/10;

///////////////////////////////////////////////////////////////////////////////
// trees: a generator and player, loaded from a source folder (this one by default)

const trees = new Map;
function loadTree(dir = ROOT)
{
    dir = path.resolve(dir);
    if (trees.has(dir))
        return trees.get(dir);
    const L = require(path.join(dir, 'tests', 'load.js'));
    const join = (folder, files) => files.map(f => path.join(dir, 'src', folder, f + '.js')).filter(f => fs.existsSync(f)).map(f => fs.readFileSync(f, 'utf8')).join('\n');
    const names = ['generate', 'songValidate', 'songLayout', 'instrumentInfo', 'musicRate', 'musicStyleNamed', 'musicStyles', 'arrangeLast'];
    const T = new Function(`${join('player', L.playerFiles)}\n${join('generator', L.generatorFiles)}\nreturn {${names.map(n => `${n}: typeof ${n} == 'undefined' ? undefined : ${n}`).join()}};`)();
    T.seeded = L.seeded, T.dir = dir;
    trees.set(dir, T);
    return T;
}

// a style's object from a tree, with the part slots development.js reads (older trees have none)
function styleOf(T, name, song)
{
    const st = (T.musicStyleNamed ? T.musicStyleNamed(name) : T.musicStyles && T.musicStyles[name]) || {};
    if (st.partInstruments)
        return st;
    const { lead, bass } = slots(name), drums = [], chords = [];
    (song.instruments || []).forEach((inst, i) => { try { T.instrumentInfo(inst).drum ? drums.push(i) : i != lead && i != bass && chords.push(i); } catch (e) { } });
    return { ...st, partInstruments: { drums, bass: [bass], melody: [lead], chords } };
}

const slots = style => style == 'techno' ? { lead: 4, bass: 3 } : style == 'piano' ? { lead: 1, bass: 0 } : { lead: 5, bass: 4 };

///////////////////////////////////////////////////////////////////////////////
// the song as flat note data

function readSong(raw, T, style, trace = null)
{
    const v = T.songValidate(JSON.parse(JSON.stringify(raw))), l = T.songLayout(v);
    const beat = v.stepsPerBeat || 4, barSteps = v.beatsPerBar*beat, ss = l.stepSamples || Math.round(T.musicRate*60/v.bpm/beat);
    const { lead, bass } = slots(style), infos = v.instruments.map(i => T.instrumentInfo(i));
    const ringing = ['pluck', 'bell', 'piano', 'mpiano', 'keys', 'chip'];
    const changes = (l.chordChanges || []).map(t => Math.round(t/ss)).sort((a, b) => a - b);
    const notes = [];
    for (const n of l.notes)
    {
        const inst = v.instruments[n.inst];
        if (!inst || !inst.vol || inst.type == 'none')
            continue;
        const step = n.step !== undefined ? n.step : Math.round(n.time/ss), len = Math.max(1, Math.round(n.length/ss)), drum = !!infos[n.inst].drum;
        const end = step + len, next = changes.find(c => c >= end);
        const ring = !drum && ringing.includes(inst.type) ? Math.max(0, Math.min(beat, (next === undefined ? Infinity : next) - end)) : 0;
        const part = drum ? 'drum' + n.inst : n.inst == lead ? 'lead' : n.inst == bass ? 'bass' : inst.type == 'drone' ? 'drone' : 'p' + n.inst;
        notes.push({ step, len, ring, inst: n.inst, pitch: Math.round(n.pitch), drum, part });
    }
    notes.sort((a, b) => a.step - b.step || a.inst - b.inst || a.pitch - b.pitch);
    const sections = [];
    let at = 0;
    for (const i of v.order)
    {
        const s = v.sections[i];
        sections.push({ index: i, name: s.name || '', start: at, bars: s.bars, chords: s.chords || [0], qualities: s.qualities || null, key: s.key || 0 });
        at += s.bars;
    }
    // the chord at a step, as pitch classes in the notes' frame, root first: the section's quality where it
    // has one (a triad gets the seventh the band arranger voices on its pads: minor 7, major maj7), else the
    // scale's chord on that degree, stacked in thirds (a tree-independent stand-in for the arranger's trace)
    const count = v.scale.length, semi = d => v.scale[(d%count + count)%count] + 12*Math.floor(d/count), mod = x => (x%12 + 12)%12;
    // (where the tree's band arranger left its trace, its chords, as tools/proof.js reads them)
    if (trace && trace.length && !['piano', 'techno'].includes(style) && l.sections)
    {
        const spans = [];
        l.sections.forEach(x =>
        {
            const sec = v.sections[x.section], t = trace[x.section];
            t && t.events && spans.push({ from: Math.round(x.start/ss), to: Math.round(x.end/ss), events: t.events, key: v.key + (sec.key || 0) });
        });
        const traced = step =>
        {
            const sp = spans.find(x => step >= x.from && step < x.to), e = sp && sp.events.filter(x => x.at <= step - sp.from).pop();
            return e ? (e.chord.pad || e.chord.tones).map(t => mod(t + sp.key)) : null;
        };
        if (spans.length)
            return { v, barSteps, beat, bars: at, notes, sections, bpm: v.bpm, chordAt: traced, traced: true };
    }
    const chordAt = step =>
    {
        const bar = step/barSteps|0, sec = sections.find(x => bar >= x.start && bar < x.start + x.bars);
        if (!sec)
            return null;
        const at = (bar - sec.start)%sec.chords.length, c = sec.chords[at], base = v.key + sec.key, q = sec.qualities && QUALITIES[sec.qualities[at]];
        if (q)
            return q.map(x => mod(base + semi(c) + x));
        if (count >= 7 && !v.parallel)
            return [0, 2, 4, 6].map(d => mod(base + semi(c + d)));
        // (a parallel or gapped scale, Techno's [0,1,5,7,8]: stacking its degrees gave root, 4th, b6, b9, no
        // chord; take the scale's tones, counted from the chord's root, nearest a third, a fifth and a seventh)
        const root = base + semi(c), rel = v.parallel ? v.scale.map(mod) : [...Array(count)].map((_, d) => mod(semi(c + d) - semi(c)));
        const near = (want, span) => rel.filter(t => Math.abs(t - want) <= span).sort((x, y) => Math.abs(x - want) - Math.abs(y - want))[0];
        const third = near(3.5, .5), fifth = near(7, 1), seventh = near(10.5, .5);
        return [0, third, fifth, ...(third !== undefined && seventh !== undefined ? [seventh] : [])].filter(t => t !== undefined).map(t => mod(root + t));
    };
    return { v, barSteps, beat, bars: at, notes, sections, bpm: v.bpm, chordAt };
}

///////////////////////////////////////////////////////////////////////////////
// tune

const QUALITIES = { maj: [0, 4, 7, 11], min: [0, 3, 7, 10], dim: [0, 3, 6], aug: [0, 4, 8], sus4: [0, 5, 7, 10], sus2: [0, 2, 7, 10],
    dom7: [0, 4, 7, 10], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], min7: [0, 3, 7, 10], hdim7: [0, 3, 6, 10], dim7: [0, 3, 6, 9] };

const GAPS = [1, 2, 3, 4, 6, 8, 12, 16];
const gapBucket = g => { let b = 0; while (b + 1 < GAPS.length && GAPS[b + 1] <= g) ++b; return b; };

// a tune ([{step, pitch}] in sixteenths) -> [{iv, gap}] after monophony (the highest note of an onset)
function tuneMoves(tune)
{
    const s = tune.slice().sort((a, b) => a.step - b.step || b.pitch - a.pitch), mono = [];
    for (const n of s)
        (!mono.length || mono[mono.length - 1].step != n.step) && mono.push(n);
    const moves = [];
    for (let i = 1; i < mono.length; ++i)
        moves.push({ iv: Math.max(-12, Math.min(12, mono[i].pitch - mono[i - 1].pitch)), gap: gapBucket(mono[i].step - mono[i - 1].step) });
    return moves;
}

const entropy = counts => { const n = counts.reduce((a, b) => a + b, 0); return n ? -counts.reduce((a, c) => a + (c ? c/n*Math.log2(c/n) : 0), 0) : 0; };

function tuneReadings(moves, model)
{
    let bits = 0, prev = -1;
    for (const m of moves)
    {
        const t = m.iv + 12, p1 = (model.uni[t] + .5)/(model.N + .5*25), row = prev >= 0 ? model.bi[prev] : null;
        const n = row ? row.reduce((a, b) => a + b, 0) : 0, T = row ? row.filter(Boolean).length : 0;
        const p = n ? (row[t] + T*p1)/(n + T) : p1;
        bits -= Math.log2(p), prev = t;
    }
    const gaps = new Array(8).fill(0), contour = new Array(24).fill(0);
    moves.forEach(m => { ++gaps[m.gap]; ++contour[m.gap*3 + Math.sign(m.iv) + 1]; });
    return { surprise: moves.length ? bits/moves.length : 0, rhythm: entropy(gaps), contour: entropy(contour) };
}

let model = null;
function loadModel()
{
    if (!model)
    {
        if (!fs.existsSync(MODEL_FILE))
            throw new Error(`song judge: no ${MODEL_FILE}; run "node tools/judge/song-judge.js train"`);
        model = JSON.parse(fs.readFileSync(MODEL_FILE, 'utf8'));
        model.N = model.uni.reduce((a, b) => a + b, 0);
        model.random = randomBand(model);
    }
    return model;
}

// random notes as a yardstick (the skeptics' review, 2026-12-09): 300 leads of 48 notes, each a random
// degree of a major scale over two octaves on a random gap, seeded; their readings' quartiles
function randomBand(m)
{
    let s = 12345;
    const rnd = () => (s = s*16807%2147483647)/2147483647, scale = [0, 2, 4, 5, 7, 9, 11], out = [];
    for (let k = 0; k < 300; ++k)
    {
        const tune = [];
        for (let i = 0, step = 0; i < 48; ++i, step += [1, 2, 2, 4, 4, 4, 8][rnd()*7|0])
        {
            const d = rnd()*14|0;
            tune.push({ step, pitch: scale[d%7] + 12*(d/7|0) });
        }
        out.push(tuneReadings(tuneMoves(tune), m));
    }
    return Object.fromEntries(['surprise', 'rhythm', 'contour'].map(k => [k, { p25: quantile(out.map(r => r[k]), .25), p50: quantile(out.map(r => r[k]), .5) }]));
}

function tuneAxis(song)
{
    const m = loadModel(), to16 = s => Math.round(s*4/song.beat);
    const tune = song.notes.filter(n => n.part == 'lead').map(n => ({ step: to16(n.step), pitch: n.pitch }));
    const moves = tuneMoves(tune);
    // (no tune is not a neutral tune: a song without a lead scores 0 here, a scrap of one up to 50; the
    // skeptics' review found removing the lead raised the overall of 22 songs when it read a fixed 60)
    if (moves.length < 12)
        return { score: 50*moves.length/12, notes: moves.length };
    const r = tuneReadings(moves, m), out = {}, b = m.band, o = m.ours, rand = m.random;
    // what costs (redone after the review, 2026-12-09; the old joined band cost 173 of 360 songs for being
    // MORE surprising or varied than our own 75th percentile, and 2 for being plainer, so a plainer lead won):
    //  surprise   on the high side only as it nears RANDOM NOTES: nothing up to halfway from our own 75th
    //             percentile to random leads' 25th, 3 units there; on the low side, below the corpus's 25th
    //  rhythm and contour entropy: only on the low side (below the corpus's 25th, a plain line); variety above
    //             is not a fault (random leads read LOWER than ours on both: high is not random)
    const hiGood = (o.surprise.p75 + rand.surprise.p25)/2, hiBad = rand.surprise.p25;
    const offs = {
        surprise: 3*Math.max(0, r.surprise - hiGood)/Math.max(.05, hiBad - hiGood) + Math.max(0, b.surprise.p25 - r.surprise)/Math.max(.05, o.surprise.p75 - o.surprise.p25),
        rhythm: Math.max(0, b.rhythm.p25 - r.rhythm)/Math.max(.05, b.rhythm.p75 - b.rhythm.p25),
        contour: Math.max(0, b.contour.p25 - r.contour)/Math.max(.05, b.contour.p75 - b.contour.p25) };
    let d = 0;
    for (const k of ['surprise', 'rhythm', 'contour'])
        d += offs[k], out[k] = +r[k].toFixed(2);
    return { score: 100*Math.exp(-d/2), notes: moves.length, ...out, outside: +d.toFixed(2) };
}

///////////////////////////////////////////////////////////////////////////////
// harmony

let proofFns = null;
function proof()
{
    return proofFns ||= new Function(fs.readFileSync(path.join(ROOT, 'src/generator/proof.js'), 'utf8') + ';return { proofRead };')();
}

function harmonyAxis(song)
{
    const W = 4*song.barSteps, windows = Math.ceil(song.bars/4), byWindow = [...Array(windows)].map(() => []);
    for (const n of song.notes)
        if (!n.drum)
            for (let w = Math.max(0, n.step/W|0), last = Math.min(windows - 1, (n.step + n.len + n.ring - 1)/W|0); w <= last; ++w)
                byWindow[w].push(n);
    let steps = 0, held = 0, crowd = 0, worst = 0;
    for (let w = 0; w < windows; ++w)
    {
        const from = w*W;
        const here = byWindow[w].map(n => ({ ...n, step: n.step - from }));
        if (here.length < 2)
            continue;
        const r = proof().proofRead(here, W, s => song.chordAt(s + from), 'lead', 'bass');
        steps += r.steps, held += r.held, crowd += r.crowd;
        r.steps >= song.barSteps && (worst = Math.max(worst, r.clash/r.steps));
    }
    const heldShare = steps ? held/steps : 0, crowdShare = steps ? crowd/steps : 0;
    // anchors (frozen before calibration): held clash 1% (POP909's median) good, 8% broken; the worst
    // window 10% good, 45% broken; crowding 5% good, 40% broken
    const score = 100*(.5*lin(heldShare, .01, .08) + .3*lin(worst, .1, .45) + .2*lin(crowdShare, .05, .4));
    return { score, held: +heldShare.toFixed(3), worst4: +worst.toFixed(3), crowd: +crowdShare.toFixed(3) };
}

///////////////////////////////////////////////////////////////////////////////
// development (tools/development.js)

let dev = null;
function developmentAxis(raw, T, style, song)
{
    dev ||= require(path.join(ROOT, 'tools', 'development.js'));
    const d = dev.measure(raw, styleOf(T, style, raw), T);
    const same = d.returns.length ? d.returns.reduce((a, r) => a + r.all, 0)/d.returns.length : (d.sections > 1 ? 0 : 1);
    const devices = d.intoPeak ? d.intoPeakWithDevice/d.intoPeak : d.boundaries.length ? d.boundaries.filter(b => b.devices.length).length/d.boundaries.length : 0;
    const lift = d.lift === null ? .5 : Math.min(1, d.lift/2);
    const npb = d.notesPerBar, mean = npb.reduce((a, b) => a + b, 0)/(npb.length || 1);
    const arc = npb.length > 1 && mean ? Math.sqrt(npb.reduce((a, x) => a + (x - mean)**2, 0)/npb.length)/mean : 0;
    const distinct = new Set(d.names).size;
    let score = 100*(.35*(1 - same) + .2*devices + .2*lift + .25*Math.min(1, arc/.35));
    distinct < 2 && (score = Math.min(score, 15)); // one section, looped
    // (one chord for the whole song: the skeptics' review found it invisible, every axis as before; the root
    // of every bar's chord (a degree), counted over the song: a quality change or a key lift alone is not motion)
    const chords = new Set;
    song && song.sections.forEach(s => { for (let b = 0; b < s.bars; ++b) { const at = b%s.chords.length; chords.add(s.chords[at]); } });
    song && chords.size < 2 && (score = Math.min(score, 30));
    return { score, d, sameness: +same.toFixed(2), devices: +devices.toFixed(2), lift: d.lift, arc: +arc.toFixed(2), distinct, chords: chords.size };
}

///////////////////////////////////////////////////////////////////////////////
// life

// a bar's notes, part by part, as sets of tokens (place, pitch, length): Map inst -> Set
function barSignatures(song)
{
    const sig = [...Array(song.bars)].map(() => new Map);
    for (const n of song.notes)
    {
        const b = n.step/song.barSteps|0;
        b < song.bars && (sig[b].get(n.inst) || sig[b].set(n.inst, new Set).get(n.inst)).add((n.step - b*song.barSteps) + ':' + n.pitch + ':' + n.len);
    }
    return sig;
}

// how alike two token sets are (Jaccard): 1 the same. (The skeptics' review, 2026-12-09: the player drops a
// few hat, shaker and crackle notes at random in every DnB, Ambient, Lo-fi, House and Jazz-hop song, so no two
// bars were ever EXACTLY alike and a one-chord song of 1-bar loops read as lively; "alike" is now 85% or more)
const ALIKE = .85;
const alike = (a, b) =>
{
    if (!a.size && !b.size)
        return 1;
    let both = 0;
    for (const x of a)
        b.has(x) && ++both;
    return both/(a.size + b.size - both);
};
// two bars alike: the mean over their parts of each part's likeness (so a busy hat's drops weigh as one part)
const barsAlike = (a, b) =>
{
    const parts = new Set([...a.keys(), ...b.keys()]);
    if (!parts.size)
        return 1;
    let sum = 0;
    for (const i of parts)
        sum += a.has(i) && b.has(i) ? alike(a.get(i), b.get(i)) : 0;
    return sum/parts.size;
};

function lifeAxis(song, motion)
{
    const W = 4*song.barSteps, bars = song.bars;
    // 4-bar windows inside sections: what changes from one to the next
    const win = (from) =>
    {
        const here = song.notes.filter(n => n.step >= from && n.step < from + W), parts = new Set(here.map(n => n.inst));
        const lead = here.filter(n => n.part == 'lead'), reg = lead.length ? lead.reduce((a, n) => a + n.pitch, 0)/lead.length : null;
        const rhythm = new Map, folded = new Map;
        for (const n of here)
        {
            (rhythm.get(n.inst) || rhythm.set(n.inst, new Set).get(n.inst)).add((n.step - from)%W);
            (folded.get(n.inst) || folded.set(n.inst, new Set).get(n.inst)).add((n.step - from)%song.barSteps);
        }
        return { parts, reg, rhythm, folded };
    };
    const pairs = [];
    for (const s of song.sections)
        for (let b = s.start + 4; b + 4 <= s.start + s.bars; b += 4)
            pairs.push([win((b - 4)*song.barSteps), win(b*song.barSteps)]);
    if (!pairs.length)
        for (let b = 4; b + 4 <= bars; b += 4)
            pairs.push([win((b - 4)*song.barSteps), win(b*song.barSteps)]);
    const change = pairs.length ? pairs.reduce((acc, [a, b]) =>
    {
        const parts = a.parts.size != b.parts.size || [...a.parts].some(i => !b.parts.has(i));
        const reg = a.reg !== null && b.reg !== null ? Math.abs(a.reg - b.reg) >= 2 : a.reg !== b.reg;
        // (a part's rhythm changes when its onsets are less than ALIKE the same AND its onsets folded into one bar
        // are less than ALIKE too: a 1-bar loop with notes dropped at random by the player is not a change)
        const rhythm = [...b.rhythm].some(([i, s]) => { const t = a.rhythm.get(i); return t && alike(t, s) < ALIKE && alike(a.folded.get(i), b.folded.get(i)) < ALIKE; });
        return acc + (parts + reg + rhythm)/3;
    }, 0)/pairs.length : 0;
    // dead stretches: bars that repeat the bar 1 or 2 before them (ALIKE or more), or are silent
    const sig = barSignatures(song), dead = sig.map((s, b) => !s.size || b >= 1 && barsAlike(s, sig[b - 1]) >= ALIKE || b >= 2 && barsAlike(s, sig[b - 2]) >= ALIKE);
    // (a stretch counts the bar its repeats copy: bars 2-8 repeating bar 1 is an 8-bar dead stretch; a silent run, itself)
    let run = 0, longest = 0, deadBars = 0;
    for (let b = 0; b <= bars; ++b)
        if (b < bars && dead[b])
            ++run;
        else
        {
            const start = b - run, stretch = run && start > 0 && sig[start].size ? run + 1 : run;
            stretch >= 8 && (deadBars += stretch);
            longest = Math.max(longest, stretch), run = 0;
        }
    const deadShare = bars ? deadBars/bars : 0;
    const m = motion === null || motion === undefined ? .5 : motion;
    let score = 100*(.55*Math.min(1, change/.5) + .15*m + .3*(1 - Math.min(1, deadShare/.25)));
    longest >= 8 && (score = Math.min(score, 100 - 5*(longest - 6)));
    return { score: Math.max(0, score), change: +change.toFixed(2), motion: motion === null ? null : +(+motion).toFixed(2), deadShare: +deadShare.toFixed(2), longestDead: longest };
}

///////////////////////////////////////////////////////////////////////////////
// shape

function shapeAxis(song, d)
{
    const partsIn = [...Array(song.bars)].map(() => new Set);
    for (const n of song.notes)
    {
        const b = n.step/song.barSteps|0;
        b < song.bars && partsIn[b].add(n.inst);
    }
    const most = Math.max(1, ...partsIn.map(s => s.size)), full = Math.ceil(.75*most);
    const groove = partsIn.findIndex(s => s.size >= full);
    // (no lead: the whole song is waiting for its tune)
    const firstLead = song.notes.find(n => n.part == 'lead'), intro = firstLead ? firstLead.step/song.barSteps|0 : song.bars;
    const sounding = partsIn.map(s => s.size > 0), first = sounding.indexOf(true), last = sounding.lastIndexOf(true);
    let gap = 0, run = 0;
    for (let b = first; b <= last; ++b)
        sounding[b] ? (run = 0) : (gap = Math.max(gap, ++run));
    const e = d.ending || {}, ending = ((e.tonicChord ? 1 : 0) + (e.tonicBass ? 1 : 0) + (e.leadHeld ? 1 : 0))/3;
    // anchors: an intro of 4 bars or less good, 16 broken (the user: "8 bars is probably too long");
    // the full groove by bar 8 good, by 24 broken; a silent gap of 2+ bars inside the song costs 20 a bar
    let score = 100*(.3*lin(intro, 4, 16) + .3*lin(groove, 8, 24) + .3*ending + .1);
    gap >= 2 && (score -= 20*gap);
    return { score: Math.max(0, score), intro, groove, gap, ending: +ending.toFixed(2) };
}

///////////////////////////////////////////////////////////////////////////////
// the judge

const DEFAULT_WEIGHTS = { a: .5, w: { tune: 1, harmony: 1, development: 1, life: 1, shape: 1 } };
let weights = null;
function loadWeights()
{
    return weights ||= fs.existsSync(WEIGHTS_FILE) ? JSON.parse(fs.readFileSync(WEIGHTS_FILE, 'utf8')) : DEFAULT_WEIGHTS;
}

function blend(axes, W = loadWeights())
{
    const sum = AXES.reduce((a, k) => a + W.w[k], 0), mean = AXES.reduce((a, k) => a + W.w[k]*axes[k], 0)/sum;
    return W.a*Math.min(...AXES.map(k => axes[k])) + (1 - W.a)*mean;
}

// raw: a generated song; T: its tree (loadTree); style: its style's name
function judgeSong(raw, T, style, trace = null)
{
    const song = readSong(raw, T, style, trace);
    const dv = developmentAxis(raw, T, style, song);
    const parts = { tune: tuneAxis(song), harmony: harmonyAxis(song), development: dv, life: lifeAxis(song, dv.d.motion), shape: shapeAxis(song, dv.d) };
    const axes = Object.fromEntries(AXES.map(k => [k, r1(Math.max(0, Math.min(100, parts[k].score)))]));
    const sank = AXES.reduce((a, k) => axes[k] < axes[a] ? k : a, AXES[0]);
    const detail = Object.fromEntries(AXES.map(k => { const { score, d, ...rest } = parts[k]; return [k, rest]; }));
    return { overall: r1(blend(axes)), axes, sank, notesPerBar: r1(song.notes.length/Math.max(1, song.bars)), detail };
}

function judgeSeed(style, seed, tree = ROOT)
{
    const T = loadTree(tree), raw = T.generate(style, {}, T.seeded(seed));
    return judgeSong(raw, T, style, T.arrangeLast ? T.arrangeLast() : null);
}

///////////////////////////////////////////////////////////////////////////////
// the report

const quantile = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.max(0, Math.floor(q*(s.length - 1) + 1e-9)))] : NaN; };

function styleReport(style, count = 40, first = 1001, tree = ROOT)
{
    const rows = [];
    for (let s = first; s < first + count; ++s)
        rows.push({ seed: s, ...judgeSeed(style, s, tree) });
    const col = k => rows.map(r => k == 'overall' ? r.overall : r.axes[k]);
    const stat = Object.fromEntries(['overall', ...AXES].map(k => [k, { median: quantile(col(k), .5), p10: quantile(col(k), .1) }]));
    // (what sank a seed: the axis furthest below ITS OWN median in this style, not the lowest axis; development
    // never reaches 100 while the others saturate, so the lowest axis was development for 2 songs in 3)
    const below = r => AXES.map(k => [k, stat[k].median - r.axes[k]]).sort((x, y) => y[1] - x[1])[0];
    const worst = rows.slice().sort((a, b) => a.overall - b.overall).slice(0, 5).map(r => { const [k, d] = below(r); return { seed: r.seed, overall: r.overall, sank: d > 0 ? k : 'none (every axis at or above its median)', [k]: r.axes[k], under: r1(d) }; });
    // (an axis with 3 or fewer distinct values over the seeds tells the seeds apart hardly at all)
    const flat = AXES.filter(k => new Set(col(k)).size <= 3);
    return { style, count, stat, worst, flat, rows };
}

///////////////////////////////////////////////////////////////////////////////
// calibration

// a tree spec from verdicts.json: { worktree } (a path under the repo) or { commit }; commits are checked
// out to a temp worktree under SCRATCH, removed at the end
const SCRATCH = process.env.JUDGE_SCRATCH || path.join(require('os').tmpdir(), 'song-judge-trees');
const temps = [];
function treeDir(spec)
{
    if (spec.worktree == '.')
        return ROOT;
    if (spec.worktree)
    {
        const main = execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: ROOT }).toString().trim();
        const dir = path.join(path.dirname(main), spec.worktree);
        if (fs.existsSync(path.join(dir, 'tests', 'load.js')))
            return dir;
        if (!spec.commit)
            throw new Error(`no worktree ${dir}`);
    }
    const dir = path.join(SCRATCH, spec.commit);
    if (!fs.existsSync(path.join(dir, 'tests', 'load.js')))
    {
        fs.mkdirSync(SCRATCH, { recursive: true });
        execSync(`git worktree add --detach "${dir}" ${spec.commit}`, { cwd: ROOT, stdio: 'ignore' });
        temps.push(dir);
    }
    return dir;
}
function removeTemps()
{
    for (const dir of temps.splice(0))
        try { execSync(`git worktree remove --force "${dir}"`, { cwd: ROOT, stdio: 'ignore' }); } catch (e) { }
}

// a side: { tree, style, seeds } -> its songs' axes (cached per tree|style|seed|reading). common: every tree
// read the same way, without the arranger's trace (the O5 trees have none; harmony then reads every tree alike)
const songCache = new Map;
function sideSongs(side, trees, common = false)
{
    return side.seeds.map(seed =>
    {
        const key = side.tree + '|' + side.style + '|' + seed + '|' + common;
        if (!songCache.has(key))
        {
            const T = loadTree(trees[side.tree]), raw = T.generate(side.style, {}, T.seeded(seed)), trace = T.arrangeLast ? T.arrangeLast() : null;
            songCache.set(key, judgeSong(raw, T, side.style, common ? null : trace));
        }
        return songCache.get(key);
    });
}
const sideScore = (songs, W) => songs.reduce((a, s) => a + blend(s.axes, W), 0)/songs.length;
const mean = (songs, f) => songs.reduce((a, s) => a + f(s), 0)/songs.length;
const MARGIN = 2; // (a win by more than this many points: the skeptics' review found 5 of 17 hits within 2)

// pairs: [{ P, O (the preferred and other side's songs), Pc, Oc (the same, read in common) }]
function agreement(pairs, W, { margin = 0, common = false } = {})
{
    const hits = pairs.filter(p => sideScore(common ? p.Pc : p.P, W) > sideScore(common ? p.Oc : p.O, W) + margin);
    return { hits: hits.length, of: pairs.length, share: pairs.length ? +(hits.length/pairs.length).toFixed(3) : null };
}
const share = (hits, of) => ({ hits, of, share: of ? +(hits/of).toFixed(3) : null });

// every weight set of the grid: a in {.25, .5, .75}, each axis's weight in {.5, 1, 2}
function* grid()
{
    const opts = [.5, 1, 2];
    for (const a of [.25, .5, .75])
        for (let k = 0; k < 3**AXES.length; ++k)
        {
            const w = {};
            AXES.forEach((ax, i) => w[ax] = opts[(k/3**i|0)%3]);
            yield { a, w };
        }
}

// the split, from verdicts.json alone (before any song is built or measured): heldOut names the held-out ids
function splitPairs(V)
{
    const use = V.pairs.filter(p => p.use), held = new Set(V.heldOut || []);
    return { fit: use.filter(p => !held.has(p.id)), held: use.filter(p => held.has(p.id)) };
}

// the grid's best on the given (fit) pairs only; ties go to the set nearest the defaults
function fitWeights(fit)
{
    const dist = W => Math.abs(W.a - .5) + AXES.reduce((a, k) => a + Math.abs(Math.log2(W.w[k])), 0);
    let best = DEFAULT_WEIGHTS, bestHits = agreement(fit, DEFAULT_WEIGHTS).hits, ties = 0;
    for (const W of grid())
    {
        const h = agreement(fit, W).hits;
        h > bestHits ? (best = W, bestHits = h, ties = 1) : h == bestHits && (++ties, dist(W) < dist(best) && (best = W));
    }
    return { best, hits: bestHits, ties };
}

// the check against the user's verdicts. Prints nothing; writes judge-weights.json only when write is true
// (the CLI: "calibrate --write"), so running it as a check changes no file.
function calibrate(write = false)
{
    const V = JSON.parse(fs.readFileSync(VERDICTS_FILE, 'utf8'));
    const trees = {};
    for (const [name, spec] of Object.entries(V.trees))
        trees[name] = treeDir(spec);
    try
    {
        const npb = songs => mean(songs, s => s.notesPerBar);
        const build = list => list.map(p => ({ ...p, P: sideSongs(p.preferred, trees), O: sideSongs(p.other, trees), Pc: sideSongs(p.preferred, trees, true), Oc: sideSongs(p.other, trees, true) }));
        const split = splitPairs(V), fitAll = build(split.fit), heldAll = build(split.held);
        // (a pair whose verdict names fuller afters only counts where the after side is fuller: more notes a bar;
        // the filter only drops pairs, it never moves one between fit and held)
        const fuller = p => !p.requireFuller || npb(p.P) > npb(p.O);
        const notFuller = [...fitAll, ...heldAll].filter(p => !fuller(p)).map(p => p.id);
        const fit = fitAll.filter(fuller), held = heldAll.filter(fuller), order = new Map(V.pairs.map((p, i) => [p.id, i]));
        const pairs = [...fit, ...held].sort((a, b) => order.get(a.id) - order.get(b.id));
        const { best, ties } = fitWeights(fit);
        const fitAgree = agreement(fit, best), heldAgree = agreement(held, best), allAgree = agreement(pairs, best);

        // how much the result leans on the split and the weights (the skeptics' review, 2026-12-09)
        const gridAll = [...grid()].map(W => agreement(pairs, W).hits);
        const rotations = [0, 1, 2].map(r =>
        {
            const f = pairs.filter((p, i) => i%3 != r), h = pairs.filter((p, i) => i%3 == r), w = fitWeights(f);
            return { rotation: r, fit: agreement(f, w.best), held: agreement(h, w.best), ties: w.ties, weights: w.best };
        });
        const margin = { all: agreement(pairs, best, { margin: MARGIN }), held: agreement(held, best, { margin: MARGIN }) };
        // trivial rules the judge must beat: the newer tree wins; the side with more notes a bar wins
        const age = t => V.trees[t].age;
        const newer = ps => share(ps.filter(p => age(p.preferred.tree) > age(p.other.tree)).length, ps.length);
        const across = pairs.filter(p => p.preferred.tree != p.other.tree); // (where "newer wins" can decide)
        const fullerWins = ps => share(ps.filter(p => npb(p.P) > npb(p.O)).length, ps.length);
        const same = pairs.filter(p => p.preferred.style == p.other.style), cross = pairs.filter(p => p.preferred.style != p.other.style);
        const baselines = {
            all: { judge: allAgree, newerWins: newer(pairs), fullerWins: fullerWins(pairs) },
            sameStyle: { judge: agreement(same, best), newerWins: newer(same), fullerWins: fullerWins(same) },
            crossStyle: { judge: agreement(cross, best), newerWins: newer(cross), fullerWins: fullerWins(cross) },
            held: { judge: heldAgree, newerWins: newer(held), fullerWins: fullerWins(held) },
            acrossTrees: { judge: agreement(across, best), newerWins: newer(across), fullerWins: fullerWins(across) } };
        const verdicts = {};
        for (const p of pairs)
            (verdicts[p.verdict] ||= []).push(p);
        const byVerdict = Object.fromEntries(Object.entries(verdicts).map(([k, ps]) => [k, agreement(ps, best)]));
        const biggest = Math.max(...Object.values(verdicts).map(ps => ps.length));
        // harmony read the same way on every tree (no arranger trace): what the readings change
        const commonAgree = agreement(pairs, best, { common: true });

        // known-bad. The current tree's songs (9 styles x 40 seeds from 1001) give the floors.
        const pool = [];
        for (const style of STYLES)
            for (let s = 1001; s < 1041; ++s)
                pool.push({ style, ...judgeSeed(style, s) });
        const floor = quantile(pool.map(x => blend(x.axes, best)), .25);
        // (a style's own songs, or every style's where the style was cut since: Adventure, Action)
        const ofStyle = style => { const ps = pool.filter(x => x.style == style); return ps.length ? ps : pool; };
        const axisFloor = (style, k) => quantile(ofStyle(style).map(x => x.axes[k]), .25), styleFloor = style => quantile(ofStyle(style).map(x => blend(x.axes, best)), .25);
        const bad = V.knownBad.filter(b => b.use).map(b =>
        {
            const songs = b.sides.flatMap(side => sideSongs(side, trees)), styles = b.sides.flatMap(side => side.seeds.map(() => side.style)), score = mean(songs, s => blend(s.axes, best));
            const lows = AXES.map(k => [k, mean(songs, s => s.axes[k])]).sort((x, y) => x[1] - y[1]);
            const sFloor = styles.reduce((a, st) => a + styleFloor(st), 0)/styles.length;
            const fa = b.fault ? mean(songs, s => s.axes[b.fault]) : null, fFloor = b.fault ? styles.reduce((a, st) => a + axisFloor(st, b.fault), 0)/styles.length : null;
            return { id: b.id, score: r1(score), belowFloor: score < floor, belowStyleFloor: score < sFloor, styleFloor: r1(sFloor),
                fault: b.fault, faultAxis: fa === null ? null : r1(fa), faultFloor: fFloor === null ? null : r1(fFloor), flaggedForFault: fa !== null && fa < fFloor,
                lowest: lows[0][0] + ' ' + r1(lows[0][1]) };
        });
        // (tree age: the share of each known-bad tree's own songs, other styles too, under the same floor)
        const treeAge = {};
        for (const tree of [...new Set(V.knownBad.filter(b => b.use).flatMap(b => b.sides.map(s => s.tree)))])
        {
            const T = loadTree(trees[tree]), xs = [];
            for (const style of [...STYLES, 'adventure', 'action'])
                for (const seed of [1001, 1002])
                    try { xs.push(blend(judgeSong(T.generate(style, {}, T.seeded(seed)), T, style, T.arrangeLast ? T.arrangeLast() : null).axes, best)); } catch (e) { }
            treeAge[tree] = { songs: xs.length, belowFloor: xs.filter(x => x < floor).length };
        }
        const flaggedForFault = bad.filter(b => b.flaggedForFault).length;

        const checks = [
            ['at least 12 usable pairs', pairs.length >= 12],
            ['fit agreement >= 75%', fitAgree.share >= .75],
            ['held-out agreement >= 75%', heldAgree.share >= .75],
            ['held-out >= 75% under every rotation of the split', rotations.every(r => r.held.share >= .75)],
            [`held-out >= 75% when a win needs a margin above ${MARGIN} points`, margin.held.share >= .75],
            ['beats "the newer tree wins" on the pairs across two trees', baselines.acrossTrees.judge.hits > baselines.acrossTrees.newerWins.hits],
            ['beats "more notes a bar wins" over all pairs', allAgree.hits > baselines.all.fullerWins.hits],
            ['cross-style pairs (where it must rank by quality) >= 75%', baselines.crossStyle.judge.share >= .75],
            ['no one verdict supplies more than half the pairs', biggest <= pairs.length/2],
            ['at least 4 of 5 known-bad cases flagged for their stated fault', flaggedForFault >= Math.ceil(.8*bad.length)]];
        const failed = checks.filter(c => !c[1]).map(c => c[0]), calibrated = !failed.length;
        const status = calibrated ? 'calibrated' : 'NOT calibrated: ' + failed.join('; ');
        const result = { status, calibrated, checks: Object.fromEntries(checks),
            usablePairs: pairs.length, notFuller, fitPairs: fit.length, heldPairs: held.length, fitIds: fit.map(p => p.id), heldOut: held.map(p => p.id), weights: best, fitTies: ties,
            agreement: { fit: fitAgree, held: heldAgree, all: allAgree, defaultWeightsAll: agreement(pairs, DEFAULT_WEIGHTS), margin, commonHarmonyReading: commonAgree },
            gridAllPairs: { min: Math.min(...gridAll), max: Math.max(...gridAll), of: pairs.length, settings: gridAll.length },
            rotations, baselines, byVerdict,
            knownBad: { cases: bad.length, flaggedForFault, belowFloor: bad.filter(b => b.belowFloor).length, floor: r1(floor), treeAge, rows: bad },
            pairs: pairs.map(p => ({ id: p.id, set: held.includes(p) ? 'held' : 'fit', verdict: p.verdict, preferred: r1(sideScore(p.P, best)), other: r1(sideScore(p.O, best)),
                hit: sideScore(p.P, best) > sideScore(p.O, best), byMargin: sideScore(p.P, best) > sideScore(p.O, best) + MARGIN,
                axes: AXES.map(k => k[0] + (mean(p.P, s => s.axes[k]) - mean(p.O, s => s.axes[k])).toFixed(0)).join(' '),
                harmonyCommon: +(mean(p.Pc, s => s.axes.harmony) - mean(p.Oc, s => s.axes.harmony)).toFixed(0) })) };
        // (not calibrated: the judge keeps the default weights; the grid's pick is reported, never used, as the
        // grid moves off the defaults wherever it has room and what it gains on the fit it loses on the held-out)
        const keep = calibrated ? best : DEFAULT_WEIGHTS;
        write && fs.writeFileSync(WEIGHTS_FILE, JSON.stringify({ a: keep.a, w: keep.w, calibrated, status, gridPick: best, fittedOn: `${fit.length} pairs (verdicts.json; heldOut ids held out)`, held: heldAgree, floor: r1(floor) }, null, 1) + '\n');
        return result;
    }
    finally
    {
        removeTemps();
    }
}

///////////////////////////////////////////////////////////////////////////////
// training the tune model (study corpora; only counts and bands are written)

function train()
{
    const NJ = require(path.join(__dirname, 'note-judge.js')), { readMidi } = require(path.join(ROOT, 'tools', 'midi.js'));
    const tunes = [...NJ.readPop909(readMidi), ...NJ.readNottingham(readMidi)];
    const uni = new Array(25).fill(0), bi = [...Array(25)].map(() => new Array(25).fill(0)), held = [];
    tunes.forEach((t, i) =>
    {
        const moves = tuneMoves(t.notes);
        if (i%5 == 0)
            return held.push(moves);
        let prev = -1;
        for (const m of moves)
        {
            ++uni[m.iv + 12];
            prev >= 0 && ++bi[prev][m.iv + 12];
            prev = m.iv + 12;
        }
    });
    const m = { uni, bi, N: uni.reduce((a, b) => a + b, 0) }, readings = held.filter(x => x.length >= 12).map(x => tuneReadings(x, m));
    const bandOf = rs => Object.fromEntries(['surprise', 'rhythm', 'contour'].map(k => { const v = rs.map(r => r[k]); return [k, { p25: +quantile(v, .25).toFixed(3), p50: +quantile(v, .5).toFixed(3), p75: +quantile(v, .75).toFixed(3) }]; }));
    const band = bandOf(readings);
    // our own songs: this tree, 9 styles x 40 seeds from 1001, the same readings (the lead's tune)
    const T = loadTree(ROOT), ours = [];
    for (const style of STYLES)
        for (let seed = 1001; seed < 1041; ++seed)
        {
            const song = readSong(T.generate(style, {}, T.seeded(seed)), T, style), to16 = x => Math.round(x*4/song.beat);
            const moves = tuneMoves(song.notes.filter(n => n.part == 'lead').map(n => ({ step: to16(n.step), pitch: n.pitch })));
            moves.length >= 12 && ours.push(tuneReadings(moves, m));
        }
    const oursBand = bandOf(ours);
    fs.writeFileSync(MODEL_FILE, JSON.stringify({ about: 'song-judge tune model: interval bigram counts (semitones -12..12) and the held-out band of three readings, from POP909 + Nottingham (study only; counts, never ships)', tunes: tunes.length, heldOut: readings.length, band, oursSongs: ours.length, ours: oursBand, uni, bi }) + '\n');
    console.log(JSON.stringify({ tunes: tunes.length, heldOut: readings.length, band, oursSongs: ours.length, ours: oursBand }));
}

module.exports = { judgeSong, judgeSeed, styleReport, calibrate, loadTree, readSong, blend, AXES, STYLES, harmonyAxis, lifeAxis, shapeAxis, tuneAxis, treeDir, removeTemps,
    tuneReadingsOf: (tune, m = loadModel()) => tuneReadings(tuneMoves(tune), m), splitPairs, fitWeights };

///////////////////////////////////////////////////////////////////////////////
// the CLI

if (require.main == module)
{
    const args = process.argv.slice(2), t = args.indexOf('--tree'), tree = t >= 0 ? path.resolve(args.splice(t, 2)[1]) : ROOT;
    const [command, ...rest] = args;
    if (command == 'song' && rest.length >= 2)
    {
        const t0 = process.hrtime.bigint(), T = loadTree(tree), raw = T.generate(rest[0], {}, T.seeded(+rest[1])), trace = T.arrangeLast ? T.arrangeLast() : null, t1 = process.hrtime.bigint();
        const r = judgeSong(raw, T, rest[0], trace), t2 = process.hrtime.bigint();
        console.log(JSON.stringify({ style: rest[0], seed: +rest[1], overall: r.overall, axes: r.axes, sank: r.sank, detail: r.detail }));
        console.error(`generate ${Number(t1 - t0)/1e6|0} ms (with loading), judge ${Number(t2 - t1)/1e6|0} ms`);
    }
    else if (command == 'report')
    {
        const styles = rest[0] && rest[0] != 'all' ? rest[0].split(',') : STYLES, count = +rest[1] || 40, first = +rest[2] || 1001;
        for (const style of styles)
        {
            const r = styleReport(style, count, first, tree), f = k => `${k} ${r.stat[k].median}/${r.stat[k].p10}`;
            console.log(`${style.padEnd(10)} (median/p10) ${['overall', ...AXES].map(f).join('  ')}`);
            console.log(`           worst: ${r.worst.map(w => `${w.seed} ${w.overall} (${w.sank} ${w[w.sank] ?? ''}${w.under > 0 ? ', ' + w.under + ' under its median' : ''})`).join(', ')}`);
            r.flat.length && console.log(`           flat here (3 or fewer values over ${count} seeds, no information): ${r.flat.join(', ')}`);
        }
    }
    else if (command == 'calibrate')
    {
        // (a check changes no file: --write to rewrite judge-weights.json)
        const r = calibrate(rest.includes('--write'));
        rest.includes('--write') && fs.writeFileSync(path.join(__dirname, 'calibration-result.json'), JSON.stringify(r, null, 1) + '\n');
        console.log(r.status);
        console.log(JSON.stringify(r, null, 1));
        console.log(r.status);
    }
    else if (command == 'train')
        train();
    else
    {
        console.log('usage: node tools/judge/song-judge.js song STYLE SEED | report [STYLES] [COUNT] [FIRST] | calibrate [--write] | train   [--tree DIR]');
        process.exitCode = 1;
    }
}
