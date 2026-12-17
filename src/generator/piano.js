'use strict';

///////////////////////////////////////////////////////////////////////////////
// piano.js - the piano style: expressive solo piano
//
// Two hands on our additive piano voice.
//   - Left hand (inst 0): smooth voice-led accompaniments over each 4-bar progression
//     (rolling open-10th arpeggios, Alberti/broken chords, warm open block chords, or
//     a lyrical bass-and-chord waltz/oompah), keeping bass roots deep and midrange tones
//     close with minimal jumps.
//   - Right hand (inst 1): chord-aware 8-bar singing melodies (motif, contour, call &
//     response) with breathing rests, phrase dynamics, and an optional octave lift on A2.
//
// Every note stays strictly in the song's scale (parallel off, fixed key-relative degrees).
//
// Called from: generate.js (through musicStyles).
///////////////////////////////////////////////////////////////////////////////

const pianoProgressions =
[
    [0,4,5,3], [5,3,0,4], [0,5,3,4], [0,3,0,4], [1,4,0,0],
    [0,2,3,4], [0,3,4,4], [3,4,2,5], [0,5,1,4], [0,3,5,4],
    [5,4,3,0], [3,0,4,5],
];

// build a smooth voice-led 4-bar left-hand accompaniment for a progression
function pianoLeftHand(leftStyle, prog, beats, n)
{
    const bar = beats * 4, notes = [], tones = blockVoicingTones('triad', n);
    let prev = null;
    for (let i = 0; i < 4; ++i)
    {
        const b = i * bar, chord = prog[i % prog.length];
        const root = blockBassRoot(chord, n); // deep bass root in [-2..n-3]
        const mid = prev = blockVoiceLead(chord, tones, prev, n);
        const fifth = root + (n <= 5 ? 3 : 4);
        const oct = root + n;
        const tenth = root + n + (n <= 5 ? 1 : 2);

        if (leftStyle == 'block')
        {
            notes.push([b, root - n, bar, .54]);
            mid.forEach(t => notes.push([b, t, bar, .42]));
        }
        else if (leftStyle == 'broken')
        {
            // silky Alberti / broken accompaniment: deep root then voice-led inner notes
            const seq = [root - n, mid[0], mid[mid.length - 1], mid[1 % mid.length]];
            for (let k = 0; k < beats * 2; ++k)
                notes.push([b + k * 2, seq[k % seq.length], Math.min(4, bar - k * 2), k == 0 ? .56 : k % 2 ? .38 : .45]);
        }
        else if (leftStyle == 'arpeggio')
        {
            // modern indie-game rolling open-10th arpeggio held smoothly like sustain pedal!
            const seq = beats == 3 ? [root - n, fifth - n, oct - n, tenth - n, oct - n, fifth - n] :
                [root - n, fifth - n, oct - n, tenth - n, oct - n, fifth - n, oct - n, fifth - n];
            const step = 2;
            for (let k = 0; k < seq.length && k * step < bar; ++k)
                notes.push([b + k * step, seq[k], Math.max(2, bar - k * step), k == 0 ? .58 : k == 3 ? .48 : .4]);
        }
        else // oompah / lyrical waltz
        {
            notes.push([b, root - n, 4, .58]);
            for (let bt = 1; bt < beats; ++bt)
                mid.slice(0, 3).forEach((t, j) => notes.push([b + bt * 4, t, 3, j == 0 ? .4 : .35]));
        }
    }
    return notes;
}

// THE PEDAL (Pass 3): legato pedalling, aware of the melody. Down a step after each bar's
// chord is struck and up as the next is, so one chord's ring never blurs into the next; and
// where the melody steps (a second) from a note the pedal is still holding, up at the new
// note and down again a step later, so a scale in the melody never rings as a cluster
// (measured, Checkpoint 3: a pedal held through the bar left pedal-held seconds above middle C
// sounding 34% of the time). melody: fixed-pattern tuples [step, degree, length, vel, acc?].
// extra: steps of its own to lift at (a walking bass: each note clears the one before it)
function pianoPedals(bars, melody, scale, bar, extra = [])
{
    const n = scale.length, semis = deg => scale[(deg%n + n)%n] + 12*Math.floor(deg/n);
    const cuts = new Set(Array.from({ length: bars + 1 }, (_, b) => b*bar).concat(extra));
    // every right-hand note against every earlier one (a melody, and any chord tones under it)
    const line = melody.slice().sort((x, y) => x[0] - y[0]), pitch = ([, d, , , a = 0]) => semis(d) + a;
    for (let k = 1; k < line.length; ++k)
    {
        const s1 = line[k][0];
        for (let j = 0; j < k; ++j)
        {
            const [s0, , l0] = line[j], step = Math.abs(pitch(line[k]) - pitch(line[j]));
            // the earlier note's key is up, the pedal went down before it lifted, and no lift
            // since: it would ring a second against the new note
            const lastCut = Math.max(...[...cuts].filter(c => c <= s1));
            step > 0 && step <= 2 && s0 + l0 <= s1 && lastCut + 1 <= s0 + l0 && cuts.add(s1); // (<=: a key-off on the step the pedal goes down may land just after it, by the timing variation)
        }
    }
    const at = [...cuts].sort((x, y) => x - y), intervals = [];
    for (let i = 0; i + 1 < at.length; ++i)
        at[i] + 1 < at[i + 1] && intervals.push([at[i] + 1, at[i + 1]]);
    return intervals;
}

// the first writing's parts (every song drawn before the lyrical writing, and songs pinned to a
// scale the lyrical library does not cover)
const pianoClassicParts =
{
    melody: rng => ({
        cadence: musicPick(rng, [0, 2, 4]),
        lift: rng() < .65,
        rightHand: [musicRange(rng, .42, .68), musicRange(rng, .28, .55), musicRange(rng, .55, .85)],
        rightOctave: musicPick(rng, [0, 0, 1]),
        method: blockWeighted(rng, { motif: 3, contour: 3, callResponse: 3, arpeggio: .6 }),
        melodySeed: musicInt(rng, 1e9),
        melodyDensity: musicRange(rng, .25, .52),
    }),
    chords: rng => ({
        progA: musicInt(rng, pianoProgressions.length),
        progB: musicInt(rng, pianoProgressions.length),
        leftStyle: musicPick(rng, ['arpeggio', 'arpeggio', 'broken', 'broken', 'oompah', 'block']),
        leftHand: [musicRange(rng, .28, .52), musicRange(rng, .2, .42), musicRange(rng, .6, .9)],
    }),
    form: rng => ({
        intro: musicPick(rng, [0, 4, 4]),
        shape: musicPick(rng, [['A', 'B', 'A2'], ['A', 'A2', 'B', 'A2'], ['A', 'B', 'A2', 'B']]),
        bBars: musicPick(rng, [8, 8, 4]),
    }),
};

// ---- THE LYRICAL WRITING (Pass 3 Run B, the "Sparse Lyrical" family: library/piano-lyrical.js) ----
// A song drawn with writeRev 2. Arranged by the rules of the arrangement and development
// skills (mc-arrangement-arch, mc-development): a solo piano has no instruments to bring in and
// take out, so its form is carried by register, texture and dynamics. Every section says what
// it does with the hook (the statement cell), and no return is a copy of what came before.
//   intro  4 bars   the left hand alone; the hook's head heard once, at the end (a foreshadow)
//   A      8 bars   the hook STATED: stated, answered, stated again, closed on a full cadence
//                   (no sequence in a statement section); sparse texture
//   A'     8 bars   the hook VARIED: passing tones between its leaps, one chord substituted by
//                   function, its third statement moved up; the right hand alone for the first
//                   bar; another left-hand pattern
//   B      8 bars   FRAGMENT and SEQUENCE: the hook's head rising bar by bar into the climax
//                   cell, ending open on V; the fullest chords and the highest register: the peak
//   break  4 bars   the SUBTRACTION: the left hand drops out, the hook's head alone, quiet: the
//                   energy curve's drop
//   A''   10 bars   the RECAPITULATION, dynamic: the climax in place of the third statement,
//                   then the cadence, then a two-bar plagal tag with the hook's head in long notes
//                   (augmented); fading into the loop back to A
// Energy, section by section: 2, 3, 4, 7, 2, 6 falling to 3. Sections of 4, 8 and 10 bars.
// The library is 4/4, major and minor: other metres and scales use the first writing.
const pianoLyricalScales = ['major', 'minor', 'dorian', 'mixolydian']; // (the modes: overnight 2)
// a scale the lyrical writing can draw now: its library has a statement a review kept
const pianoLyricalReady = scale => pianoLyricalScales.includes(scale) && libraryPianoLyrical.progressions.some(p =>
    p.role == 'statement' && p.modes.includes(scale) && p.status != 'rejected' && !(p.since && p.status == 'unreviewed'));
const pianoLyricalParts =
{
    melody: rng => ({
        statement: musicPick(rng, ['pl-c1', 'pl-c3']),
        // the song's own hook: the reviewed cell, changed in this many ways by this seed
        hookSeed: musicInt(rng, 1e9),
        hookChanges: musicPick(rng, [0, 1, 1, 2, 2, 3]),
        // which cells, from the reviewed library and the public-domain skeletons together
        cellSeed: musicInt(rng, 1e9),
        sequence: musicPick(rng, [1, 2, 2, 3]),
        rightHand: [musicRange(rng, .42, .62), musicRange(rng, .28, .5), musicRange(rng, .6, .85)],
    }),
    chords: rng => ({
        progA: musicInt(rng, 12),
        progB: musicInt(rng, 12),
        accompA: musicPick(rng, ['pl-a1', 'pl-a2']),
        accompB: musicPick(rng, ['pl-a2', 'pl-a1', 'pl-a3']),
        // one chord of A substituted by function, at a seeded bar (or none)
        harmonySeed: musicInt(rng, 1e9),
        // which progressions and left-hand patterns, from both libraries
        chordSeed: musicInt(rng, 1e9),
        leftHand: [musicRange(rng, .3, .5), musicRange(rng, .2, .4), musicRange(rng, .6, .9)],
    }),
    form: rng => ({
        plan: musicPick(rng, Object.keys(pianoPlans)),
        intro: musicPick(rng, ['lh', 'lh', 'cold', 'hook', 'fromB', 'ostinato']),
        // (overnight 5: still one song in six, it was one in four: "Piano is sounding pretty
        // sparse", the user, 2026-11-27; flowing as often as lyrical)
        feel: musicPick(rng, ['still', 'lyrical', 'lyrical', 'flowing', 'flowing', 'lyrical']),
    }),
};

// LIFE IN THE SOUND (overnight 11, Task 3c; the user: songs "sparse, somewhat boring", minimal only
// if it "feels more alive"): curves across the sections (section.auto), drawn from the song's seed,
// which no part owns (a reroll of a part leaves them as they were). Each song draws a menu:
//   shade  the dynamics in the room: a softer section a touch farther (its reverb up to 1.18 times),
//          a louder one a touch closer (down to .91); at each seam the mean of its two sides, the
//          loop's join included (none in a quarter of songs)
//   swell  a slow reverb swell (1.32 to 1.6 times, and back by the section's end) across B (B, B'),
//          across the song's loudest long section, or both
//   pan    the hands' image across a section and back: widening (the hands .21 to .26 apart each)
//          or leaning (both one way); or none, and a bloom at the cadence instead (the reverb up to
//          1.3 to 1.45 times over its last bars, and back). One long section in seven stays still
// Every long section of the loop takes a swell, the pan, or the bloom. Never brighter: no cutoff
// moves (the player's lowpass is resonant: anywhere from .8 to .97 it measured brighter on 6-12 kHz
// than the open piano, -36 dB against -42). Every curve starts where the section before it ends, so
// no seam and no loop join jumps (tests/development-piano.test.js).
function pianoMotion(seed, sections, first, loopEnd, instruments)
{
    const m = musicSeeded((seed ^ 0x3C0E) || 1);
    const shade = musicPick(m, [0, .1, .14, .18]), swellAt = musicPick(m, ['B', 'B', 'peak', 'both']), pan = musicPick(m, ['widen', 'widen', 'lean', 'none']);
    const mid = s => s.gain ? (s.gain[0] + s.gain[1])/2 : 1, loop = sections.slice(first, loopEnd);
    const sorted = loop.map(mid).sort((a, b) => a - b), median = sorted[sorted.length >> 1];
    const peak = loop.filter(s => s.bars >= 8).reduce((a, s) => !a || mid(s) > mid(a) ? s : a, null);
    const round = x => +x.toFixed(3), level = sections.map(s => round(1 + shade*Math.max(-.5, Math.min(1, (median - mid(s))/.12))));
    // the shade at a section's start and end: the loop's first starts where its last ends
    const startOf = p => p == first || p == loopEnd ? round((level[loopEnd - 1] + level[first])/2) : p == 0 ? level[0] : round((level[p - 1] + level[p])/2);
    const endOf = p => p == loopEnd - 1 ? startOf(first) : p == sections.length - 1 ? level[p] : startOf(p + 1);
    const own = instruments.map(x => x.pan || 0);
    sections.forEach((s, p) =>
    {
        const r = musicSeeded(((seed ^ 0x5E11) + 31*p) || 1), bars = s.bars, auto = [];
        if (shade)
        {
            const edge = Math.min(1, bars/4);
            auto.push({ inst: -1, param: 'reverb', points: [[0, startOf(p)], [edge, level[p]], [bars - edge, level[p]], [bars, endOf(p)]] });
        }
        if (bars >= 8 && p >= first && p < loopEnd)
        {
            const at = round(bars*musicRange(r, .4, .7));
            if (swellAt != 'peak' && /^B/.test(s.name) || swellAt != 'B' && s === peak)
                auto.push({ inst: -1, param: 'reverb', points: [[0, 1], [round(bars*musicRange(r, .5, .75)), musicRange(r, 1.32, 1.6)], [bars, 1]] });
            else if (pan == 'none')
                auto.push({ inst: -1, param: 'reverb', points: [[bars - 3, 1], [bars - 1, musicRange(r, 1.3, 1.45)], [bars, 1]] });
            else if (r() < .86)
            {
                const w = musicRange(r, .21, .26), lean = r() < .5 ? -1 : 1;
                own.forEach((o, k) => auto.push({ inst: k, param: 'pan', points: [[0, o], [at, round(o + (pan == 'lean' ? lean : k ? 1 : -1)*w)], [bars, o]] }));
            }
        }
        auto.length && (s.auto = auto);
    });
}

// THE PLANS: five arrangements, each a different place for the arrangement skill's required
// choices (where the peak is, where the music thins, what the second pass changes). Section kinds:
//   A      the hook stated                     Asolo  A, its first two bars the melody alone
//   A2     A varied (A')                       A2thin A' thinner than A (a sparse left hand)
//   A2solo A' with the melody alone for 4 bars A3     the dynamic return (A''), with a tag
//   A3stop A'' with a stop before its cadence (a held chord, the melody silent for its last half bar)
//   B      the climb to the peak               Blow   a quiet B, low: a contrast, not a peak
//   B2     B again, a chord tone higher, fuller: the peak
//   X      the break: the hook's fragment answered by a soft held chord (call and response)
//   coda   the left hand alone, the hook in long notes
const pianoPlans =
{
    arch:   ['A', 'A2', 'B', 'X', 'A3'],
    late:   ['A', 'A2thin', 'B', 'B2', 'A3'],
    return: ['A', 'B', 'A2solo', 'A3', 'coda'],
    rondo:  ['A', 'Blow', 'A2', 'B2', 'A3'],
    build:  ['Asolo', 'A2', 'B', 'A3stop'],
};
// FEELS: the tempo and the left hand belong together (still: wide and slow; flowing: rolling)
const pianoFeels = { still: [52, 64], lyrical: [64, 80], flowing: [84, 108] };
// the waltz's (a beat a quarter): still a Gymnopedie's slow three, lyrical a slow waltz, flowing a
// lilting one
const pianoWaltzFeels = { still: [60, 76], lyrical: [80, 104], flowing: [108, 132] };

// a reviewed cell made the song's own (mc-development §2.1: vary the secondary features, keep
// the main ones, the rhythm above all): n changes, each one of
//   displace  a note other than the first moved by an eighth (its neighbours keep their order)
//   tone      a chord tone other than the first's moved to the next one up or down
//   turn      a long note's second half made a turn through its upper neighbour
//   ending    the last chord tone changed (the cell lands elsewhere)
function pianoMutateCell(cell, seed, n)
{
    if (!n) return cell;
    const rng = musicSeeded(seed || 1), notes = cell.notes.map(x => x.slice()), ops = ['displace', 'tone', 'turn', 'ending'];
    for (let k = 0; k < n; ++k)
    {
        const op = ops[musicInt(rng, ops.length)], real = notes.map((x, i) => [x, i]).filter(([x]) => x[1] != 'r');
        if (op == 'displace' && real.length > 2)
        {
            const [x, i] = real[1 + musicInt(rng, real.length - 1)], prev = notes[i - 1], next = notes[i + 1], d = musicPick(rng, [-2, 2]);
            const to = x[0] + d;
            if (prev && to > prev[0] && (!next || to < next[0]) && to % 4 != 0)
            {
                prev[3] = Math.min(prev[3], to - prev[0]);
                x[3] = Math.max(1, x[3] - d);
                x[0] = to;
            }
        }
        else if (op == 'tone')
        {
            const cs = real.filter(([x], j) => x[1] == 'c' && j > 0);
            if (cs.length) { const [x] = cs[musicInt(rng, cs.length)]; x[2] = Math.max(-1, Math.min(6, x[2] + musicPick(rng, [-1, 1]))); }
        }
        else if (op == 'turn')
        {
            const longs = real.filter(([x]) => x[3] >= 8 && x[1] != 'a');
            if (longs.length)
            {
                const [x, i] = longs[musicInt(rng, longs.length)], half = x[3] - 4;
                notes.splice(i + 1, 0, [x[0] + half, 's', 1, 2, +(x[4]*.8).toFixed(2)], [x[0] + half + 2, 's', -1, 2, +(x[4]*.85).toFixed(2)]);
                x[3] = half;
            }
        }
        else
        {
            const cs = real.filter(([x]) => x[1] == 'c');
            if (cs.length > 1) { const [x] = cs[cs.length - 1]; x[2] = Math.max(0, x[2] + musicPick(rng, [-1, 1])); }
        }
    }
    return { ...cell, id: cell.id + '~' + seed, notes: notes.sort((a, b) => a[0] - b[0]) };
}

// THE LEFT HAND WALKS (overnight 6): two quarters, the last two beats of a phrase's last bar, from
// bass pitch from toward the next bar's bass pitch to: the second a step from it, the first a
// tone of the bar's chord or a step on the way, moving in one direction if it can. tones: the bar's
// chord as pitch classes. Returns the two pitches, or null
// (avoid(p): a note the walk may not play)
function pianoWalk(from, to, tones, scale, low, avoid = () => false)
{
    const pc = p => ((p%12) + 12)%12, inChord = p => tones.includes(pc(p));
    // the scale's notes, but none a semitone from a tone the chord has altered (A flat against A)
    const usable = p => inChord(p) || scale.includes(pc(p)) && !tones.some(t => !scale.includes(t) && (pc(p - t) == 1 || pc(t - p) == 1));
    let best = null;
    for (let w2 = to - 2; w2 <= to + 2; ++w2)
        for (let w1 = Math.min(from, to) - 7; w1 <= Math.max(from, to) + 7; ++w1)
        {
            const leap = Math.abs(w1 - from), step = Math.abs(w2 - w1);
            if (w2 == to || w1 == w2 || w1 == from || w1 == to || w1 < low || w2 < low || step > 5 || leap > 9 || !usable(w1) || !usable(w2) || avoid(w1) || avoid(w2))
                continue;
            const passing = leap <= 2 && step <= 2;
            if (!inChord(w1) && !passing)
                continue;
            const turns = Math.sign(w1 - from) != Math.sign(w2 - w1) || Math.sign(w2 - w1) != Math.sign(to - w2);
            const cost = leap + 1.5*step + (turns ? 3 : 0) + (leap == 6 ? 4 : 0) + (inChord(w1) ? 0 : 1.5) + (w2 == from ? 3 : 0);
            (!best || cost < best.cost) && (best = { cost, notes: [w1, w2] });
        }
    return best && best.notes;
}

// THE ANSWER AT A PHRASE'S END (overnight 6): where the melody stops on a long note (a half note or
// more to the bar's end), the right hand answers under it, softly: 'tenor', the hook head's rhythm
// on chord tones around A3 to C4 (its contour, or upside down: 'echo'), or 'inner', quarters between
// two chord tones under the held note. Chord tones only, clear of what the left hand and the right
// hand sound. Returns notes
// hook: the statement cell; sounding(from, to): the notes of both hands overlapping those steps;
// area: the tenor's [low, high]; floor: the inner voice's lowest
function pianoAnswer(kind, hook, held, from, to, tones, sounding, area, floor)
{
    const inner = kind == 'inner', head = hook.notes.filter(n => n[1] != 'r' && n[1] != 'a' && n[0] - hook.notes[0][0] < to - from);
    let steps = inner ? [] : head.map(n => n[0] - hook.notes[0][0]);
    if (steps.length < 2)
        for (let grid = to - from > 4 ? 4 : 2, s = steps.length = 0; s < to - from; s += grid)
            steps.push(s);
    const pc = p => ((p%12) + 12)%12, out = [], [low, high] = inner ? [floor, held.pitch - 3] : [area[0], Math.min(area[1], held.pitch - 4)];
    let last = inner ? held.pitch - 5 : area[0] + 5, turn = inner || kind == 'echo' ? -1 : 1;
    steps.forEach((s, k) =>
    {
        const at = from + s, end = k + 1 < steps.length ? from + steps[k + 1] : to, len = Math.min(end - at, 8);
        // which way the hook's head goes from its note before this one
        const go = !k ? 0 : inner ? (k%2 ? -1 : 1) : (head[k] && head[k - 1] ? Math.sign(head[k][1] == 's' ? head[k][2] : head[k][2] - head[k - 1][2]) || 1 : -1)*turn;
        const others = sounding(at, at + len);
        const options = tones.flatMap(t => [-24, -12, 0, 12, 24].map(o => composeNearest(t, last) + o)).filter(p => p >= low && p <= high &&
            others.every(n => Math.abs(n.pitch - p) > 2 && (n.pitch < p ? true : n.right ? n.pitch - p >= 3 : true) && ![1, 11].includes(pc(n.pitch - p))) &&
            (!out.length || p != last && Math.abs(p - last) <= 9));
        if (!options.length)
            return;
        const cost = p => Math.abs(p - last) + (go && Math.sign(p - last) != go ? 5 : 0);
        const pitch = options.reduce((a, b) => cost(b) < cost(a) ? b : a);
        out.push({ step: at, len, vel: +(held.vel*(inner ? .62 : .7)*(k ? .94 : 1)).toFixed(2), kind: 'answer', pitch });
        last = pitch;
    });
    return out.length > 1 ? out : [];
}

// THE RETURNS' CADENCES (overnight 6; measured: A' and A'' closed on A's very bars in 107 of 200
// returns): cells as the library's, over the dominant and the tonic, by metre
//   4-2-7-2-1, down the dominant seventh and in; and a broad one whose second holds over the
//   bar line and resolves down (9-8); and a dotted one, turning over the fifth
const pianoReturnCadences =
{
    4: [
        { id: 'pl-k1', notes: [[0, 'c', 3, 4, .52], [4, 'c', 2, 4, .48], [8, 'c', 1, 4, .46], [12, 'c', 2, 4, .44], [16, 'c', 0, 16, .44]] },
        { id: 'pl-k2', notes: [[0, 'c', 2, 6, .54], [6, 's', 1, 2, .46], [8, 's', -1, 8, .5], [16, 's', 0, 4, .48], [20, 'c', 0, 12, .42]] },
        { id: 'pl-k3', notes: [[0, 'c', 2, 6, .52], [6, 's', 1, 2, .46], [8, 's', -1, 4, .48], [12, 'c', 1, 2, .44], [14, 's', 1, 2, .42], [16, 'c', 0, 16, .44]] },
        // (round 4: a rising one, over the leading tone and the second to the third and home; a broad one, up the fifth and in)
        { id: 'pl-k6', notes: [[0, 'c', 1, 4, .5], [4, 'c', 2, 4, .52], [8, 'c', 3, 4, .54], [12, 'c', 2, 4, .46], [16, 'c', 1, 4, .48], [20, 'c', 0, 12, .42]] },
        { id: 'pl-k7', notes: [[0, 'c', 0, 8, .52], [8, 'c', 2, 4, .5], [12, 'c', 1, 4, .46], [16, 'c', 0, 16, .44]] },
    ],
    3: [
        { id: 'pl-k4', notes: [[0, 'c', 3, 4, .54], [4, 'c', 2, 4, .48], [8, 'c', 1, 4, .46], [12, 'c', 0, 12, .46]] },
        { id: 'pl-k5', notes: [[0, 'c', 2, 6, .54], [6, 's', 1, 2, .46], [8, 's', -1, 4, .48], [12, 's', 0, 4, .48], [16, 'c', 0, 8, .42]] },
        { id: 'pl-k8', notes: [[0, 'c', 1, 4, .5], [4, 'c', 2, 4, .52], [8, 'c', 3, 4, .5], [12, 'c', 1, 4, .48], [16, 'c', 0, 8, .42]] },
    ],
};

// the parts a verb draws again: the lyrical writing's for a song drawn with it, else the first's
const pianoParts =
{
    melody: (rng, d) => (d && d.writeRev == 2 ? pianoLyricalParts : pianoClassicParts).melody(rng),
    chords: (rng, d) => (d && d.writeRev == 2 ? pianoLyricalParts : pianoClassicParts).chords(rng),
    form: (rng, d) => (d && d.writeRev == 2 ? pianoLyricalParts : pianoClassicParts).form(rng),
};

// one chord substituted by its function (a variation that adds no new kind of chord): the
// predominants for each other, the tonic for its relative
const pianoSubstitutes = { major: { IV: 'ii', ii: 'IV', I: 'vi', vi: 'IV', iii: 'I' }, minor: { iv: 'VI', VI: 'iv', i: 'VI', III: 'i', VII: 'v' },
    // the modes keep their colour chords (dorian IV, mixolydian VII) and trade the others
    dorian: { ii: 'IV', i: 'III', III: 'i', v: 'VII' }, mixolydian: { ii: 'IV', I: 'vi', vi: 'IV', v: 'ii' } };
// a mode's close: the tag after A'' and the coda (minor's plagal iv-i, dorian's IV-i on its
// raised sixth, mixolydian's VII-I on its flat seventh)
const pianoTags = { major: ['IV', 'I'], minor: ['iv', 'i'], dorian: ['IV', 'i'], mixolydian: ['VII', 'I'] };
// a mode's cells: the abstract cells (chord tones and scale steps) of the nearest of major and minor
const pianoCellMode = { dorian: 'minor', mixolydian: 'major' };

function pianoBuildLyrical(d, pinned)
{
    // the metre: 4/4, or 3/4 (the waltz, overnight 2): a bar of 16 or 12 sixteenths, each with
    // its own authored cells and left hands (library/piano-lyrical.js pl-c*, pl-a*; pl-w*)
    const meter = d.beats || 4, bar = 4*meter, inMeter = e => (e.meter || 4) == meter;
    const ids = meter == 3 ? { statement: ['pl-w1', 'pl-w2'], answer: 'pl-w3', climax: 'pl-w4', cadence: 'pl-w5', sparse: 'pl-w7', flowing: 'pl-w8', still: 'pl-w6' } :
        { statement: ['pl-c1', 'pl-c3'], answer: 'pl-c5', climax: 'pl-c4', cadence: 'pl-c6', sparse: 'pl-a1', flowing: 'pl-a2', still: 'pl-a3' };
    const scale = musicScales[d.scale], lib = libraryPianoLyrical, key = d.key, minor = d.scale == 'minor';
    // pdRev: the library round a song was drawn with (none: the first). An entry that joined in a
    // later round (since) stays out of an older song, so every song rebuilds as it was drawn
    const pdRev = d.pdRev || 1;
    // (an entry of a later round ships only once a review kept it: unreviewed, it waits)
    const live = list => list.filter(e => e.status != 'rejected' && (e.since || 1) <= pdRev && !(e.since && e.status == 'unreviewed'));
    const progs = live(lib.progressions).filter(p => p.modes.includes(d.scale));
    const statements = progs.filter(p => p.role == 'statement'), contrasts = progs.filter(p => p.role == 'contrast');
    // THE PUBLIC-DOMAIN SKELETONS (library/piano-pd.js), for a song drawn since they joined (it
    // has the seeds): its progressions, cells and patterns join the reviewed library's in each pool
    // (round 1: library/piano-pd-1.js, frozen; round 2 on: library/piano-pd.js, its cells and
    // patterns of the song's own metre; progressions, a chord a bar, serve either metre)
    const pd = d.chordSeed === undefined ? null : pdRev == 1 ? (typeof libraryPianoPD1 != 'undefined' ? libraryPianoPD1 : null) :
        typeof libraryPianoPD != 'undefined' ? { ...libraryPianoPD, cells: libraryPianoPD.cells.filter(inMeter), accompaniments: libraryPianoPD.accompaniments.filter(inMeter) } : null;
    const tonicChord = minor || d.scale == 'dorian' ? 'i' : 'I';
    const pdProg = p => ({ ...p, cadences: {
        closed: p.cadence == 'closed' || p.cadence == 'plagal' ? p.chords.slice(-2) : ['V7', tonicChord],
        open: p.cadence == 'open' ? p.chords.slice(-2) : [minor ? 'iv' : 'IV', 'V'], deceptive: ['V7', minor ? 'VI' : 'vi'] } });
    const pdProgs = pd ? pd.progressions.filter(p => p.modes.includes(d.scale)).map(pdProg) : [];
    const allStatements = statements.concat(pdProgs.filter(p => p.role == 'statement')), allContrasts = contrasts.concat(pdProgs.filter(p => p.role == 'contrast'));
    const cr = musicSeeded(d.chordSeed || 1), mr = musicSeeded(d.cellSeed || 1), pick = (r, list) => list[musicInt(r, list.length)];
    const progA = pd ? pick(cr, allStatements) : statements[d.progA % statements.length];
    const progB = pd ? pick(cr, allContrasts.length ? allContrasts : allStatements) : contrasts.length ? contrasts[d.progB % contrasts.length] : statements[(d.progA + 1) % statements.length];
    const cell = id => live(lib.cells).find(c => c.id == id) || live(lib.cells).find(c => c.role == 'statement' && inMeter(c));
    const pdCells = role => pd ? pd.cells.filter(c => c.role == role && c.modes.includes(pianoCellMode[d.scale] || d.scale)) : [];
    const pool = (role, ids) => ids.map(cell).concat(pdCells(role));
    const accompaniment = id => (pd && pd.accompaniments.find(a => a.id == id)) || live(lib.accompaniments).find(a => a.id == id) || live(lib.accompaniments).find(inMeter);
    const S = pianoMutateCell(pd ? pick(mr, pool('statement', ids.statement)) : cell(d.statement), d.hookSeed, d.hookChanges);
    const answer = pd ? pick(mr, pool('statement', [ids.answer, ids.answer]).filter(c => c !== S)) : cell('pl-c5');
    const climax = pd ? pick(mr, pool('climax', [ids.climax, ids.climax])) : cell('pl-c4'), closeA = pd ? pick(mr, pool('cadence', [ids.cadence, ids.cadence])) : cell('pl-c6');

    // (a return's cadences: two of their own, in the song's own order; an extended A' closes on A's)
    // (round 4: A closes on one of them in half the songs: the libraries hold two cadences a metre, and
    // one closed A in 58 songs of 200; the returns take two others)
    const kr = musicSeeded(((d.cellSeed || d.seed) ^ 0xC105) || 1), closes = pianoReturnCadences[meter] || pianoReturnCadences[4],
        own = kr(), cadence = pdRev >= 2 && own < .6 ? closes[musicInt(kr, closes.length)] : closeA, returns = closes.filter(c => c !== cadence),
        turn = musicInt(musicSeeded(((d.cellSeed || d.seed) ^ 0xCAD) || 1), returns.length),
        cadenceA2 = returns[turn], cadenceA3 = returns[(turn + 1)%returns.length];

    const instruments =
    [
        { type: 'piano', knobs: d.leftHand, vol: 1.05, pan: -.2, reverb: .38, vary: { vel: .1, time: .14 }, voiceRev: 2, pedalGroup: 1 },
        { type: 'piano', knobs: d.rightHand, vol: 1.3, pan: .16, reverb: .38, vary: { vel: .1, time: .18 }, voiceRev: 2, pedalGroup: 1 },
    ];
    for (const i in d.knobs)
        instruments[i] && (instruments[i].knobs = d.knobs[i]);

    // registers, in semitones from the tonic (the tonic itself sounds at A3 + key)
    const fromTonic = abs => abs - key, home = composeNearest(0, fromTonic(7)); // the melody's tonic: near E4 (a tonic from C#4 to C5)
    const center = fromTonic(12); // where a phrase's middle sits: around A4
    const melodyWindow = [fromTonic(4), fromTonic(31)], bassWindow = [fromTonic(-24), fromTonic(-12)]; // (a melody from C#4 to E6)
    // the two hands' line: the left hand below C#4, the right hand's chords from D4 up; no
    // close low thirds under C3
    const leftCeiling = fromTonic(4), rightFloor = fromTonic(5), lowLine = fromTonic(-9);
    const steps = n => harmonySemitone(scale, n); // n scale steps in semitones
    // the feel's left hand: still is wide and slow (open fifths, held chords), flowing rolls
    let accompA = d.feel == 'flowing' ? 'pl-a2' : d.feel == 'still' ? (d.accompA == 'pl-a2' ? 'pl-a3' : d.accompA) : d.accompA;
    let otherAccomp = d.feel == 'flowing' ? 'pl-a1' : accompA == 'pl-a1' ? (d.feel == 'still' ? 'pl-a3' : 'pl-a2') : 'pl-a1';
    let accompB = accompA == ids.flowing ? ids.sparse : ids.flowing, denser = id => id;
    if (pd)
    {
        // the feel's densities: still sparse, lyrical sparse or flowing, flowing flowing or busy
        const fits = { still: ['sparse'], lyrical: ['sparse', 'flowing'], flowing: ['flowing', 'busy'] }[d.feel] || ['sparse', 'flowing'];
        // (overnight 5: the still pattern's open fifths, no third, only in a still song)
        const left = [ids.sparse, ids.flowing].concat(d.feel == 'still' ? [ids.still] : []).filter(id => fits.includes(id == ids.flowing ? 'flowing' : 'sparse')).concat(pd.accompaniments.filter(a => fits.includes(a.density)).map(a => a.id));
        // (overnight 5: outside a still song, a left hand that sounds the chord's third, over the
        // home chord: some of the library's patterns are bare fifths and octaves, hollow under a
        // whole piece; the list never empties)
        const tonic = composeChord(scale[2] == 3 ? 'i' : 'I', scale), third = tonic[1];
        const sounds = id => composeAccompany(accompaniment(id), tonic, null, bassWindow, leftCeiling, lowLine).notes.some(x => (((x.pitch ?? x.p) % 12) + 12) % 12 == third);
        const warm = d.feel == 'still' ? left : left.filter(sounds);
        const choices = warm.length ? warm : left;
        accompA = pick(cr, choices);
        otherAccomp = pick(cr, choices.filter(id => id != accompA)) || accompA;
        // B's own pattern, never A's (overnight 6; measured: one in four B sections played A's
        // left hand, louder), as full as A's or fuller; a still song's as before
        const lr = musicSeeded((d.chordSeed ^ 0x1EF7) || 1), onsets = id => new Set(accompaniment(id).notes.map(x => x[0])).size;
        const wide = d.feel == 'still' ? choices : [ids.sparse, ids.flowing].concat(pd.accompaniments.filter(a => a.density != 'sparse').map(a => a.id)).filter(sounds);
        const rhythm = id => accompaniment(id).notes.map(x => x[0]).join();
        const forB = wide.filter(id => rhythm(id) != rhythm(accompA) && id != otherAccomp && onsets(id) >= Math.max(4, onsets(accompA)));
        accompB = d.feel == 'still' && accompA != ids.flowing ? ids.flowing : pick(lr, forB.length ? forB : wide.filter(id => id != accompA)) || ids.flowing;
        // a second phrase's pattern: one step fuller than its first's (one to four onsets more);
        // a still song's another of its own density
        denser = id =>
        {
            const others = wide.concat(choices).filter(x => x != id), n = onsets(id), fuller = others.filter(x => onsets(x) > n && onsets(x) <= n + 4);
            const list = d.feel == 'still' ? choices.filter(x => x != id) : fuller.length ? fuller : others.filter(x => onsets(x) >= n);
            return list.length ? pick(lr, list) : id;
        };
    }
    const accomp2 = { A2: denser(otherAccomp), B: denser(accompB), A3: denser(accompA), B2: denser(accompB) };

    const patterns = [];
    const add = (inst, bars, notes, extra = {}) => patterns.push({ inst, bars, notes, fixed: true, ...extra }) - 1;

    // a section from its spec: chords (a numeral a bar); slots, each { cell, at (bar), shift
    // (semitones), head (the cell's first bar only: a fragment), ornament (passing tones: a
    // variation), augment (twice as slow), soft (a velocity scale) }; density (chord tones under
    // the melody); accomp (the left hand's pattern); leftRest (bars the left hand sits out)
    let bass = null;
    // the melody's top note in A (the statement), and in B: what a later climax must pass
    let peakA = null, peakB = null;
    // (overnight 11) the first A's loudest gain: a last A's climax reaches it at least
    let gainA = null, levelA = null; // (and its right hand's loudest level)
    // (an outro's: close, a number of bars the cell runs before it lands; hold, the landing held to
    // the section's end; leftHold, the bar from which the left hand strikes once and holds)
    // peak, a slot's: the climax cell, placed over A's top; silent [from, to]: steps the right hand
    // is silent for; swell [from, to, lift]: the bars of a section's climax, louder than its gain says
    // (overnight 11, a last A's: a slot's overOpening, its climax placed over the section's own opening
    // where that passes A's top; octaves 'up', the hook in octaves; bassOctaves [from, to], bars whose
    // bass is doubled an octave below; and the swell reaches the first A's loudest gain at least)
    const build =({ name, chords, slots = [], density = 1, accomp, accomp2: second, walk, answers, fuller, leftRest = [], leftHold, silent, swell, bassOctaves }, gain, following) =>
    {
        const chordAt = step => composeChord(chords[Math.min(chords.length - 1, Math.floor(step/bar))], scale);
        const melody = [], harmony = [];
        let prevPitch = undefined, prevShift = undefined;
        // a slot's cell placed (rise: chord tones up; prev: the note before it, for the seam)
        const placeAt = (slot, rise, prev) =>
        {
            const c = rise ? { ...slot.cell, notes: slot.cell.notes.map(n => n[1] == 'c' ? [n[0], 'c', n[2] + rise, ...n.slice(3)] : n) } : slot.cell, shift = slot.shift || 0;
            return composeCell(c, x => chordAt(x*(slot.augment ? 2 : 1) + slot.at*bar), scale, home + shift, melodyWindow, center + shift + 3.5*rise, prev, { borrowed: pdRev >= 2 });
        };
        // (overnight 11: whether the section's climax can still pass a top of ref, as its placement asks below)
        const peakSlot = slots.find(x => x.peak);
        const roomOver = ref => !peakSlot || [-1, 0, 1, 2, 3, 4].some(rise =>
        {
            const list = placeAt(peakSlot, rise), hi = Math.max(...list.map(n => n.pitch)), lo = Math.min(...list.map(n => n.pitch));
            return [-12, 0, 12].some(oct => hi + oct >= ref + 1 && hi + oct <= ref + 9 && hi + oct <= melodyWindow[1] + 2 && lo + oct >= melodyWindow[0]);
        });
        for (const s of slots)
        {
            const offset = s.at*bar, scaleT = s.augment ? 2 : 1, shift = s.shift || 0;
            // rise: a sequence by chord tones (each chord tone of the cell moved up that many: root
            // to third, third to fifth), so the cell climbs while every strong note stays a chord tone
            const seam = shift === prevShift ? prevPitch : undefined;
            const place = rise => placeAt(s, rise, seam);
            let notes = place(s.rise || 0);
            // A LIFT THAT LIFTS (overnight 11, a last A's raised cells; the review: raised by a chord tone, a hook
            // high in the window folded an octave down, and a step or a neighbour note became a repeated note):
            // the cell a chord tone higher, else two, else an octave, only where that keeps its shape (every move's
            // direction, a repeated note only where it had one), opens no lower, sits higher on the whole, stays inside
            // an octave of the note before it, and leaves the climax room to pass it (after the climax: a whole tone over
            // the climax's top at most); else as it was
            if (s.lift && notes.length)
            {
                const shape = list => list.slice(1).map((n, i) => Math.sign(n.pitch - list[i].pitch)).join(), avg = list => list.reduce((a, n) => a + n.pitch, 0)/list.length;
                const near = list => prevPitch === undefined || Math.abs(list[0].pitch - prevPitch) <= 12;
                const raised = [place(1), place(2), notes.map(n => ({ ...n, pitch: n.pitch + 12 }))].find(list => list.length == notes.length && shape(list) == shape(notes) && list[0].pitch >= notes[0].pitch &&
                    avg(list) >= avg(notes) + 1 && near(list) && list.every(n => n.pitch >= melodyWindow[0] && n.pitch <= melodyWindow[1]) &&
                    (peakSlot && s.at > peakSlot.at ? Math.max(...list.map(n => n.pitch)) <= Math.max(...melody.map(n => n.pitch)) + 2 :
                        roomOver(Math.max(peakA ?? -99, ...melody.map(n => n.pitch), ...list.map(n => n.pitch)))));
                raised && (notes = raised);
            }
            // A CLIMAX THAT CLIMAXES (overnight 6; measured: A'' never topped A in 133 songs of 200):
            // of the cell at each rise and octave inside the melody's window, the lowest whose top is
            // 2 to 9 semitones over A's (B' over B's too), reached by an octave's leap at most; where A itself
            // is too high for that, a little past it
            if (s.peak && peakA !== null)
            {
                // (a note in the section's silence is not heard)
                const heard = n => !silent || n.step*scaleT + offset < silent[0], top = list => Math.max(...list.filter(heard).map(n => n.pitch));
                // (overnight 11: a last A that opens higher than A has its climax over its own opening, else over A's top)
                const over = ref =>
                {
                    const tries = [];
                    for (let rise = -1; rise <= 4; ++rise)
                        for (const oct of [-12, 0, 12])
                        {
                            const list = place(rise).map(n => ({ ...n, pitch: n.pitch + oct })), t = top(list);
                            t >= ref + 1 && t <= ref + 9 && t <= melodyWindow[1] + 2 && Math.min(...list.map(n => n.pitch)) >= melodyWindow[0] && tries.push({ list,
                                cost: (rise < 0 || rise > 3 || t < ref + 2 || t > melodyWindow[1] ? 200 : 0) + (prevPitch !== undefined && Math.abs(list[0].pitch - prevPitch) > 12 ? 300 : 0) + (s.over && t <= peakB ? 50 : 0) + t + .1*Math.abs(rise - (s.rise || 0)) });
                        }
                    // (no placement passes A's top: one chord tone of the cell, its longest that can, goes up
                    // to the next tone of its chord that does, reached and left by an octave at most)
                    if (!tries.length)
                        for (let rise = 0; rise <= 3; ++rise)
                            for (const oct of [0, 12])
                            {
                                const list = place(rise).map(n => ({ ...n, pitch: n.pitch + oct }));
                                top(list) <= melodyWindow[1] && list.forEach((n, at) =>
                                {
                                    const up = n.kind != 'c' || !heard(n) ? 99 : Math.min(99, ...chordAt(n.step*scaleT + offset).map(t => composeNearest(t, ref + 7)).filter(p => p > ref));
                                    const leaps = [at ? list[at - 1].pitch : prevPitch ?? up, list[at + 1]?.pitch ?? up].map(p => Math.abs(p - up));
                                    up <= melodyWindow[1] + 2 && Math.max(...leaps) <= 12 && tries.push({ cost: Math.max(...leaps) - 2*n.len + (Math.abs(list[0].pitch - (prevPitch ?? list[0].pitch)) > 12 ? 50 : 0),
                                        list: list.map((x, i) => i == at ? { ...x, pitch: up } : x) });
                                });
                            }
                    return tries;
                };
                let tries = over(s.overOpening && melody.length ? Math.max(peakA, ...melody.map(n => n.pitch)) : peakA);
                !tries.length && s.overOpening && (tries = over(peakA));
                tries.length && (notes = tries.reduce((a, b) => b.cost < a.cost ? b : a).list);
            }
            // A SEAM IS AN OCTAVE'S LEAP AT MOST (overnight 6): a cell further than that from the last
            // note moves by octaves, inside the melody's window (a climax is placed above)
            // (where the window stops that, a cell already raised by chord tones is raised by one more or less)
            if (!s.peak && prevPitch !== undefined && notes.length && Math.abs(notes[0].pitch - prevPitch) > 12)
            {
                const tries = (s.rise === undefined ? [0] : [0, -1, 1, 2]).flatMap(r => ([-12, 0, 12].map(o => (r ? place(s.rise + r) : notes).map(n => ({ ...n, pitch: n.pitch + o })))))
                    .filter(list => Math.abs(list[0].pitch - prevPitch) <= 12 && list.every(n => n.pitch >= melodyWindow[0] && n.pitch <= melodyWindow[1]));
                tries.length && (notes = tries[0]);
            }
            s.head && (notes = notes.filter(n => n.step < bar).map(n => ({ ...n, len: Math.min(n.len, bar - n.step) })));
            notes = notes.map(n => ({ ...n, step: n.step*scaleT + offset, len: n.len*scaleT, vel: +(n.vel*(s.soft || 1)).toFixed(2) }));
            // a closing tag/coda (augmented head over IV->I / iv->i): never sustain a non-tonic note
            // across the barline into the final tonic, and settle the final note onto the tonic chord
            if (s.close && notes.length)
            {
                const endBar = offset + (s.close === true ? 1 : s.close)*bar, endTones = chordAt(endBar),
                    landing = s.hold ? Math.max(bar, chords.length*bar - endBar) : bar;
                notes = notes.map(n => n.step < endBar && n.step + n.len > endBar ? { ...n, len: endBar - n.step } : n);
                const last = notes[notes.length - 1], lastPc = ((last.pitch%12) + 12)%12;
                if (last.step < endBar)
                    notes.push({ step: endBar, len: landing, vel: +(last.vel*.9).toFixed(2), kind: 'c', pitch: composeNearest(endTones[0], last.pitch) });
                else if (!endTones.includes(lastPc))
                {
                    const target = endTones.map(t => composeNearest(t, last.pitch)).reduce((a, b) => Math.abs(b - last.pitch) < Math.abs(a - last.pitch) ? b : a);
                    notes[notes.length - 1] = { ...last, pitch: target };
                }
                s.hold && (notes[notes.length - 1].len = Math.max(notes[notes.length - 1].len, chords.length*bar - notes[notes.length - 1].step));
            }
            s.ornament && (notes = composeOrnament(notes, scale, chordAt));
            if (notes.length) { prevPitch = notes[notes.length - 1].pitch; prevShift = shift; }
            melody.push(...notes);
            let under = composeHarmonize(notes, chordAt, s.density ?? density, rightFloor);
            // OCTAVES AT THE PEAK (overnight 6): B' and A'' double the climax at the octave below where
            // a whole bar of it stays over the right hand's floor; the chord's other notes lie inside the octave
            // THE HOOK IN OCTAVES (overnight 11, a last A's opening: 'up'): its held notes doubled an octave
            // above, where the cell's top stays inside the melody's window (else below, as at the peak); each
            // double follows its note wherever the proofreader moves it
            if (s.octaves == 'up' && notes.length && Math.max(...notes.map(n => n.pitch)) + 12 <= melodyWindow[1])
                under = under.concat(notes.filter(n => n.len >= 2 && n.kind != 'a').map(n => ({ ...n, pitch: n.pitch + 12, vel: +(n.vel*.8).toFixed(2), twin: 12 })));
            else if (s.octaves)
            {
                const room = n => notes.every(x => Math.floor(x.step/bar) != Math.floor(n.step/bar) || x.len < 2 || x.pitch - 12 >= rightFloor);
                const doubled = notes.filter(n => n.len >= 2 && room(n)).map(n => ({ ...n, pitch: n.pitch - 12, vel: +(n.vel*.72).toFixed(2), twin: -12 }));
                under = under.filter(h => !doubled.some(x => x.step < h.step + h.len && x.step + x.len > h.step && (h.pitch <= x.pitch + 2 || h.pitch > x.pitch + 9))).concat(doubled);
            }
            harmony.push(...under);
        }
        // AN APPROACH LEADS SOMEWHERE (overnight 6): a hook's head cut at its bar can end on the
        // semitone before the next bar's note: kept only where the next note is that semitone away
        for (let i = melody.length - 1; i >= 0; --i)
        {
            const n = melody[i], next = melody[i + 1], prev = melody[i - 1];
            if (n.kind != 'a' || next && Math.abs(next.pitch - n.pitch) == 1 && next.step <= n.step + n.len + 1)
                continue;
            prev && prev.step + prev.len >= n.step && (prev.len = Math.max(prev.len, n.step + n.len - prev.step));
            melody.splice(i, 1);
        }
        if (silent)
        {
            // (the notes struck before the silence stop at it)
            const stop = list => list.filter(n => n.step < silent[0] || n.step >= silent[1])
                .map(n => n.step < silent[0] && n.step + n.len > silent[0] ? { ...n, len: silent[0] - n.step } : n);
            melody.splice(0, melody.length, ...stop(melody));
            harmony.splice(0, harmony.length, ...stop(harmony));
        }
        const tops = melody.map(n => n.pitch);
        name == 'A' && peakA === null && tops.length && (peakA = Math.max(...tops));
        name == 'B' && peakB === null && tops.length && (peakB = Math.max(...melody.filter(n => n.step < 4*bar).map(n => n.pitch)));
        // NO BAR IS EVER SILENT (heard: a break of empty bars sounded like a fault, not a breath):
        // a bar the left hand "rests" it holds the bar's chord softly (the still pattern) instead
        // of its pattern, whatever the melody does there (so a new melody leaves it as it was)
        const left = [], lifts = [];
        for (let b = 0; b < chords.length; ++b)
        {
            const rests = leftRest.includes(b), plays = true, tones = composeChord(chords[b], scale);
            // the left hand stays under a line of its own (never fitted to the melody: a new
            // melody leaves the left hand as it was); the right hand's chords stay above it
            // (overnight 6: a section's second phrase has a second pattern, one step fuller)
            const r = composeAccompany(accompaniment(rests ? ids.still : second && b >= 4 && b < 8 ? second : accomp), tones, bass, bassWindow, leftCeiling, lowLine);
            // A FIRST INVERSION (overnight 6) where it makes a leap in the bass of a fourth or more a
            // step: inside a phrase, never on its first bar or in a cadence
            const third = bass === null ? 99 : composeNearest(tones[1], bass), moved = Math.abs(third - bass);
            if (walk && !rests && b%4 && b < Math.min(6, chords.length - 2) && Math.abs(r.bass - bass) >= 5 && moved >= 1 && moved <= 2 && third >= bassWindow[0] - 2 && third <= bassWindow[1] + 2)
            {
                const root = r.bass, kept = [];
                for (const n of r.notes)
                {
                    let p = n.pitch == root ? third : n.pitch;
                    // (V's third, the leading tone, not doubled; nothing at or under the bass, no low thirds)
                    p != third && tones[1] == 11 && ((p%12) + 12)%12 == 11 && (p = composeNearest(tones[0], p));
                    while (p != third && (p < third || p - third <= 4 && p < lowLine + 4)) p += 12;
                    p < leftCeiling && !kept.some(k => k.step == n.step && k.pitch == p) && kept.push({ ...n, pitch: p });
                }
                r.notes = kept, r.bass = third;
            }
            bass = r.bass;
            // A SEVENTH CHORD SOUNDS ITS SEVENTH (overnight 6; measured: the patterns hold none, so a
            // written V7 was a triad): the octave over the root goes down to it, else the fifth up
            // (under the right hand's lowest note by a third; in the tenor if it can. A major seventh
            // stays out: half its bars hold the root in the melody, a semitone from it)
            const seventh = tones[3];
            if (seventh !== undefined && (seventh - tones[0] + 12)%12 != 11 && !r.notes.some(n => ((n.pitch - seventh)%12 + 12)%12 == 0))
            {
                const upper = [...new Set(r.notes.map(n => n.pitch))].filter(p => p > bass), of = (p, t) => ((p - t)%12 + 12)%12 == 0, rootBass = of(bass, tones[0]);
                const moves = upper.filter(p => of(p, tones[0]) || of(p, tones[2])).flatMap(p => [0, -12, 12].map(o => [p, composeNearest(seventh, p) + o])).map(([p, to]) =>
                {
                    const rest = upper.filter(q => q != p).concat(bass);
                    return { p, to, cost: (of(p, tones[0]) == rootBass ? 0 : 2) + Math.abs(to - p)/12 + (to < lowLine ? 3 : 0) + (to > leftCeiling - 3 || to <= bass || rest.some(q => Math.abs(q - to) <= 2) || to < lowLine + 4 && rest.some(q => Math.abs(q - to) <= 4 && Math.min(q, to) < lowLine) ? 9 : 0) };
                }).filter(m => m.cost < 9);
                const move = moves.length && moves.reduce((a, b) => b.cost < a.cost ? b : a);
                move && (r.notes = r.notes.map(n => n.pitch == move.p ? { ...n, pitch: move.to } : n));
            }
            // THE WALK (overnight 6): a phrase's last bar moves its last two beats toward the next
            // bar's bass; what the pattern has well above it goes on (overnight 11: and a section's
            // last bar whatever its length, so a 10-bar A' or A'' hands over too)
            const next = walk && !rests && (b%4 == 3 || b == chords.length - 1) && (chords[b + 1] || following);
            if (next)
            {
                let to = composeNearest(composeChord(next, scale)[0], bass);
                while (to < bassWindow[0]) to += 12;
                while (to > bassWindow[1]) to -= 12;
                // (overnight 11: clear of the bar's chord where it can be, a semitone, a major seventh or a minor ninth
                // from none of its tones: a 10-bar section's last bar holds its cadence's chord tone over the walk. From
                // the chord, not the melody: a new melody leaves the left hand as it was. Only on that new walk: a phrase
                // end's walk keeps its stepwise line, the leading tone included, as before)
                const from = bar - 8, avoid = b%4 != 3 && (p => tones.some(t => [1, 11].includes((((p - t)%12) + 12)%12)));
                const line = avoid && pianoWalk(bass, to, tones, scale, bassWindow[0] - 2, avoid) || pianoWalk(bass, to, tones, scale, bassWindow[0] - 2);
                if (line)
                {
                    // (a note that would sound with the walk stays clear of it: in the tenor, a fourth or more over, no second)
                    const clear = (n, w) => n.pitch - w >= 5 && n.pitch >= lowLine && ![1, 2, 10, 11].includes((((n.pitch - w)%12) + 12)%12);
                    const vel = Math.max(...r.notes.map(n => n.vel)), over = (n, k) => n.step < from + 4*k + 4 && n.step + n.len > from + 4*k;
                    r.notes = r.notes.flatMap(n =>
                    {
                        const k = [0, 1].find(k => over(n, k) && !clear(n, line[k]));
                        return k === undefined ? [n] : n.step < from + 4*k ? [{ ...n, len: from + 4*k - n.step }] : [];
                    }).concat(line.map((pitch, k) => ({ step: from + 4*k, len: 4, vel: +(vel*(k ? .84 : .88)).toFixed(2), pitch })));
                    r.notes.sort((x, y) => x.step - y.step || x.pitch - y.pitch);
                    lifts.push(b*bar + from, b*bar + from + 4);
                }
            }
            if (leftHold !== undefined && b > leftHold)
                continue; // (the struck chord rings on)
            const held = leftHold !== undefined && b == leftHold;
            // (overnight 6: two voices the ceiling folded onto one key are one note)
            r.notes = r.notes.filter((n, i) =>
            {
                const same = r.notes.find(m => m.step == n.step && m.pitch == n.pitch);
                same !== n && (same.len = Math.max(same.len, n.len), same.vel = Math.max(same.vel, n.vel));
                return same === n;
            });
            // THE BASS IN OCTAVES (overnight 11, a last A's weight): the bar's lowest note on its downbeat
            // doubled an octave below, in bars [from, to), never under D1
            if (bassOctaves && !rests && b >= bassOctaves[0] && b < bassOctaves[1] && r.notes.length)
            {
                const low = Math.min(...r.notes.map(n => n.pitch)), root = r.notes.find(n => n.step == 0 && n.pitch == low);
                root && low - 12 >= fromTonic(-31) && (r.notes = r.notes.concat({ ...root, pitch: low - 12, vel: +(root.vel*.9).toFixed(2) }));
            }
            plays && left.push(...r.notes.filter(n => !held || n.step == 0)
                .map(n => ({ ...n, step: n.step + b*bar, vel: rests ? +(n.vel*.7).toFixed(2) : n.vel, ...(held ? { len: (chords.length - b)*bar } : {}) })));
        }
        // (a chord tone under the melody a second from a left-hand note is left out: the hands meet at middle C)
        harmony.splice(0, harmony.length, ...harmony.filter(h => !left.some(n => n.step < h.step + h.len && n.step + n.len > h.step && n.pitch != h.pitch && Math.abs(n.pitch - h.pitch) <= 2)));
        // NO BARE BAR IN B AND THE RETURNS (overnight 6; composeHarmonize dresses long notes on the beat
        // only, so a running bar had none): two tones of the chord held under it, a third or more below
        // its lowest note, over the right hand's floor
        if (fuller)
            for (let b = 0; b < chords.length; ++b)
            {
                const from = b*bar, to = silent && silent[0] > from && silent[0] < from + bar ? silent[0] : from + bar, tones = chordAt(from);
                const line = melody.filter(n => n.step < to && n.step + n.len > from), rings = [...line, ...left.filter(n => n.step < to && n.step + n.len > from)];
                if (!line.length || harmony.some(n => n.step < to && n.step + n.len > from))
                    continue;
                const low = Math.min(...line.map(n => n.pitch)) - 4, pc = p => ((p%12) + 12)%12;
                const free = p => rings.every(n => Math.abs(n.pitch - p) > 2 && (n.len < 3 || ![1, 11].includes(pc(n.pitch - p))));
                const options = tones.flatMap(t => [-12, 0, 12].map(o => composeNearest(t, low - 4) + o)).filter(p => p >= rightFloor && p <= low && free(p)).sort((x, y) => y - x);
                const second = options.find(p => options[0] - p >= 3 && options[0] - p <= 9), vel = +(Math.max(...line.map(n => n.vel))*.62).toFixed(2);
                for (const pitch of [options[0], second])
                    pitch !== undefined && harmony.push({ step: from, len: to - from, vel, pitch });
            }
        // THE ANSWERS (overnight 6): in the sections that state and recall the hook, not still ones
        const answer = [];
        if (answers)
        {
            const lines = [...melody, ...harmony].map(n => ({ ...n, right: true })).concat(left),
                sounding = (from, to) => lines.filter(n => n.step < to && n.step + n.len > from);
            for (let b = 0; b < chords.length; ++b)
            {
                // the bar's last note, alone to the bar's end; the last bar of a 10-bar return rests
                const here = melody.filter(n => n.step >= b*bar && n.step < (b + 1)*bar).sort((x, y) => x.step - y.step), held = here[here.length - 1], end = (b + 1)*bar;
                if (!held || held.len < 8 || held.kind == 'a' || b == 9 || silent && silent[0] < end && silent[1] > held.step)
                    continue;
                const from = Math.ceil((held.step + 4)/4)*4, tones = chordAt(b*bar);
                if (end - from < 4)
                    continue;
                // (round 4: within a hand's reach of the note held over it, a tenth where it can; else where there is room)
                for (const [kind, low, far] of [[answers, -3], [answers == 'inner' ? 'tenor' : 'inner', -3], ['tenor', -7], [answers, -3, true], ['tenor', -7, true]])
                {
                    const notes = pianoAnswer(kind, S, held, from, end, tones, sounding, far ? [fromTonic(low), fromTonic(8)] : [Math.max(fromTonic(low), held.pitch - 16), Math.max(fromTonic(8), held.pitch - 7)], rightFloor);
                    if (notes.length)
                    {
                        answer.push(...notes);
                        break;
                    }
                }
            }
        }
        // THE SWELL (overnight 6): a section whose gain falls from its first bar (A'') still has its
        // loudest at its climax: both hands' touch grows over two bars into bars [from, to), and back
        // (a note's level: its velocity times the section's gain where it sounds)
        const levelOf = n => n.vel*(gain ? gain[0] + (gain[1] - gain[0])*n.step/(chords.length*bar) : 1), rightHand = [melody, harmony, answer];
        if (swell && gain)
        {
            const [from, to, lift] = swell, middle = gain[0] + (gain[1] - gain[0])*(from + to)/2/chords.length;
            // (overnight 11: and the first A's loudest gain at least, where it can: a last A entering low after
            // a quiet section still peaks; measured, one A'' in three was quieter at its climax than A)
            const most = Math.max(1.06, Math.min(1.4, Math.max(lift*gain[0], gainA || 0)/middle));
            const at = step => { const b = step/bar; return b >= from && b < to ? most : b >= from - 2 && b < from ? 1 + (most - 1)*(b - from + 2)/2 : 1; };
            for (const list of [melody, harmony, left, answer])
                list.forEach((n, i) => list[i] = { ...n, vel: +Math.min(1, n.vel*at(n.step)).toFixed(2) });
            // (overnight 11: the right hand's loudest in the climax at least the first A's loudest, where the touch
            // allows, by a quarter at most: the right hand alone, the left as its own seeds made it)
            const inClimax = n => n.step >= from*bar && n.step < to*bar, now = Math.max(0, ...rightHand.flat().filter(inClimax).map(levelOf));
            if (levelA && now && now < levelA)
                for (const list of rightHand)
                    list.forEach((n, i) => inClimax(n) && (list[i] = { ...n, vel: +Math.min(1, n.vel*Math.min(1.25, levelA/now)).toFixed(2) }));
        }
        name == 'A' && levelA === null && (levelA = Math.max(0, ...rightHand.flat().map(levelOf)));
        // THE PROOFREADER (overnight 7: proof.js), between the hands only. The left hand is never edited (a new melody
        // leaves it as it was). The tune's own held notes (ringing counted, a beat or more) that sit a semitone above a tone
        // of their chord move onto it, by the chord alone; then the right hand's inner notes that
        // rub against the left hand for more than an eighth go (moved, they would make seconds in the hand). Its passing seconds stay
        if (typeof proofRepair == 'function' && left.length)
        {
            const changes = chords.map((c, b) => b && c != chords[b - 1] ? b*bar : 0).filter(x => x), end = chords.length*bar;
            const ring = n => { const next = changes.find(c => c >= n.step + n.len) ?? end; return Math.max(0, Math.min(4, next - n.step - n.len)); };
            for (const n of melody)
            {
                const tones = chordAt(n.step), pc = ((n.pitch % 12) + 12) % 12;
                if (n.len + ring(n) >= 4 && !tones.includes(pc) && tones.includes((pc + 11) % 12))
                    n.pitch -= 1;
            }
            // (overnight 11: octaves stay octaves: a double, above or below, follows its note, which the proofreader moves
            // down a semitone at most; measured, a double below at a climax could be left a major seventh under it)
            harmony.forEach(h => { const m = h.twin && melody.find(n => n.step == h.step && (n.pitch == h.pitch - h.twin || n.pitch == h.pitch - h.twin - 1)); m && (h.pitch = m.pitch + h.twin); });
            const copy = list => list.map(n => ({ ...n, pitch: n.pitch + key, ring: ring(n), was: n }));
            const inner = harmony.concat(answer), ps = inner.map(n => n.pitch + key);
            const parts = [{ part: 'lead', prio: 5, notes: copy(melody) }, { part: 'bass', prio: 4, notes: copy(left) },
                { part: 'chords', prio: 2, notes: copy(inner), lane: ps.length ? [Math.min(...ps) - 2, Math.max(...ps) + 2] : [0, 0] }];
            proofRepair(parts, end, step => chordAt(step).map(t => ((t + key)%12 + 12)%12), { apart: (a, b) => a != 'chords' && b != 'chords' || a == 'lead' || b == 'lead', drop: p => p == 'chords' });
            const kept = new Map(parts[2].notes.filter(n => !n.dead).map(n => [n.was, n]));
            for (const list of [harmony, answer])
                list.splice(0, list.length, ...list.filter(n => kept.has(n)).map(n => ({ ...n, pitch: kept.get(n).pitch - key, len: kept.get(n).len })));
        }
        const rh = composeTuples(scale, melody), lh = composeTuples(scale, left), chordsOut = composeTuples(scale, harmony.concat(answer)), bars = chords.length;
        return { left: left.length ? add(0, bars, lh) : -1, right: melody.length ? add(1, bars, rh.concat(chordsOut)) : -1,
            pedal: add(0, bars, [], { pedals: pianoPedals(bars, rh.concat(chordsOut), scale, bar, lifts) }), roots: chords.map(c => harmonyParse(c, scale).degree) };
    };

    let closedA = progA.chords.slice(0, 6).concat(progA.cadences.closed);
    let openB = progB.chords.slice(0, 6).concat(progB.cadences.open);
    const subs = pianoSubstitutes[d.scale] || pianoSubstitutes[minor ? 'minor' : 'major'];
    const plain = c => (c || '').replace(/(maj7|7)$/, ''); // (a chord and its seventh are one)
    const canSub = (list, i) => { const s = subs[list[i]]; return s && s != plain(list[i - 1]) && s != plain(list[i + 1]) ? s : null; };
    // NO CHORD TWICE RUNNING (overnight 6): where two bars hold one chord, V V becomes ii V (or IV V),
    // I I becomes I vi; another chord's second bar is substituted by function. The first bar and the
    // last two (the cadence) stay as they are
    const predominants = { major: ['ii', 'IV'], minor: ['iv', 'VI'], dorian: ['IV', 'III'], mixolydian: ['IV', 'ii'] }[d.scale] || ['iv', 'VI'];
    const travel = list =>
    {
        const out = list.slice(), last = out.length - 2, free = (i, c) => i > 0 && i < last && plain(out[i - 1]) != c && plain(out[i + 1]) != c;
        for (let i = 0; i + 1 < out.length - 1; ++i)
        {
            if (plain(out[i]) != plain(out[i + 1]))
                continue;
            const dominant = ['V', 'v', 'VII'].includes(plain(out[i])), before = dominant && predominants.find(c => free(i, c)), after = subs[plain(out[i])];
            if (before)
                out[i] = before;
            else if (after && free(i + 1, after))
                out[i + 1] = after;
            else if (after && free(i, after))
                out[i] = after;
        }
        return out;
    };
    closedA = travel(closedA), openB = travel(openB);
    const opening = travel(progA.chords).slice(0, 4); // (an intro's and the break's)
    // the song's own A: one chord substituted by function at a seeded bar (2 to 5), or none
    if (d.harmonySeed !== undefined)
    {
        const hr = musicSeeded(d.harmonySeed || 1), bar = 1 + musicInt(hr, 4), sub = canSub(closedA, bar);
        hr() < .7 && sub && (closedA = closedA.map((c, i) => i == bar ? sub : c));
    }
    // A': one chord substituted by function (preferring bar 6 or 2, never creating adjacent duplicate chords)
    const variedA = closedA.slice(), at = [5, 1, 2, 3, 4].find(i => canSub(variedA, i));
    at !== undefined && (variedA[at] = subs[variedA[at]]);
    // MODE MIXTURE (a song drawn since it joined, pdRev 2; WS4): A' may borrow one chord at its
    // tension point, its latest predominant before the cadence (bars 2-6): in major the minor iv for IV,
    // in minor dorian's bright IV for iv. From the song's own harmony seed, after its other draws.
    if (pdRev >= 2 && d.harmonySeed !== undefined && (d.scale == 'major' || minor))
    {
        const mr2 = musicSeeded((d.harmonySeed ^ 0x51ED) || 1), [from, to] = minor ? ['iv', 'IV'] : ['IV', 'iv'];
        const bar = [5, 4, 3, 2, 1].find(i => variedA[i] == from && variedA[i - 1] != to && variedA[i + 1] != to);
        bar !== undefined && mr2() < .45 && (variedA[bar] = to);
    }
    // A PHRASE EXTENDED (pdRev 2; the overnight-2 audit: every phrase a square 8 bars): A' may end
    // deceptively (its progression's deceptive cadence, V7-vi or the mode's own) and close two
    // bars later, the cadence restated (mc-development 3.3, extension): a 10-bar A'
    const decep = progA.cadences && progA.cadences.deceptive;
    const extendA2 = pdRev >= 2 && decep && d.harmonySeed !== undefined && musicSeeded((d.harmonySeed ^ 0xDEC) || 1)() < .4;
    // A SECONDARY DOMINANT (overnight 6): in six songs of ten that are not still, A' and A'' each lead
    // into a chord inside the phrase by its own dominant (V7/ii, V7/vi, V7/V; a mode's own), each
    // in a bar of its own. A'' without one trades a chord by function: never A's harmony again
    const targets = { major: ['ii', 'vi', 'V'], minor: ['iv', 'VI', 'V'], dorian: ['IV', 'III', 'v'], mixolydian: ['ii', 'vi'] }[d.scale] || [];
    const tr = musicSeeded(((d.harmonySeed ?? d.seed) ^ 0x7A4B) || 1), leads = d.feel != 'still' && tr() < .6;
    const lead = (list, avoid) =>
    {
        // the bar before the target's: in a phrase, never the first bar or the cadence
        const bars = [5, 2, 1, 3].filter(i => targets.includes(plain(list[i + 1])) && !list[i].includes('/') && !list[i - 1].includes('/') && plain(list[i]) != plain(list[i + 1]) && i != avoid);
        const i = bars.length ? bars[musicInt(tr, bars.length)] : -1;
        return i < 0 ? -1 : (list[i] = 'V7/' + plain(list[i + 1]), i);
    };
    const ledA2 = leads ? lead(variedA, -1) : -1, variedA3 = closedA.slice(), ledA3 = leads ? lead(variedA3, ledA2) : -1;
    if (ledA3 < 0)
    {
        const i = [5, 2, 1, 3, 4].find(i => i != at && canSub(variedA3, i)) ?? [5, 2, 1, 3, 4].find(i => canSub(variedA3, i));
        i !== undefined ? variedA3[i] = subs[variedA3[i]] : lead(variedA3, -1);
    }
    const chordsA2 = extendA2 ? variedA.slice(0, 6).concat(decep, closedA.slice(-2)) : variedA;
    const closeA2 = extendA2 ? [{ cell: cadence, at: 8 }] : [];
    const tag = pianoTags[d.scale] || (minor ? ['iv', 'i'] : ['IV', 'I']), seq = d.sequence >= 3 ? 2 : 1; // (chord tones to rise)

    // THE OUTRO'S HARMONY: a predominant, the progression's own closing cadence (dominant, tonic),
    // the tonic held (the mixolydian's own VII-I where its cadence has one)
    const outroPre = minor ? 'iv' : 'IV', finalCadence = progA.cadences && progA.cadences.closed || ['V7', tonicChord];
    // (the left hand walks in every feel but still; the answers are the song's own, differing by section)
    const walks = d.feel != 'still', kinds3 = d.hookSeed%2 ? ['tenor', 'inner', 'echo'] : ['inner', 'tenor', 'inner'],
        answersA = walks && kinds3[0], answersA2 = walks && kinds3[1], answersA3 = walks && kinds3[2];
    // THE LAST A LIFTS (overnight 11, Task 3d; measured: the last A differed from the first in register and
    // density together in 3 songs of 40, and one in three was quieter at its climax). Its opening, from a
    // menu drawn on the melody's own seed (a fresh salt):
    //   grand    the hook raised and in octaves, the cadence raised, the climax over that opening (where it
    //            can be: else over A's top, as before)
    //   lifted   the hook and the cadence raised, the climax over them
    // (raised: a chord tone higher, or two, or an octave, where the cell keeps its shape: else as in A)
    //   octaves  the hook in octaves
    // and its left hand, from the chords' own seed: the bass in octaves from the first bar to the
    // cadence, or from the climax on. Inside the melody's window: never higher than the song's tunes go
    const hand3 = musicPick(musicSeeded(((d.hookSeed ?? d.seed) ^ 0xA3C1) || 1), ['grand', 'grand', 'grand', 'lifted', 'octaves']);
    const bass3 = musicPick(musicSeeded(((d.chordSeed ?? d.seed) ^ 0x0C7B) || 1), [[0, 8], [0, 8], [4, 8]]);
    const rise3 = hand3 != 'octaves' ? { lift: true } : {}, oct3 = hand3 != 'lifted' ? { octaves: 'up' } : {};
    const opening3 = [{ cell: S, at: 0, ...rise3, ...oct3 }, { cell: answer, at: 2, ...rise3, ...oct3 },
        { cell: climax, at: 4, peak: true, octaves: true, overOpening: hand3 != 'octaves' }, { cell: cadenceA3, at: 6, ...rise3 }];
    const specs =
    {
        intro: { name: 'intro', gain: [.6, .7], chords: opening, accomp: ids.still, density: 0,
            slots: [{ cell: S, at: 3, head: true, soft: .8 }] },
        A: { name: 'A', gain: [.74, .82], chords: closedA, accomp: accompA, walk: walks, answers: answersA, density: 1,
            slots: [{ cell: S, at: 0 }, { cell: answer, at: 2 }, { cell: S, at: 4 }, { cell: cadence, at: 6 }] },
        A2: { name: "A'", gain: [.82, .9], chords: chordsA2, accomp: otherAccomp, accomp2: accomp2.A2, walk: walks, answers: answersA2, density: 1, leftRest: [0],
            slots: [{ cell: S, at: 0, ornament: true }, { cell: answer, at: 2, ornament: true }, { cell: S, at: 4, rise: seq, ornament: true }, { cell: cadenceA2, at: 6 }, ...closeA2] },
        B: { name: 'B', gain: [.96, 1.08], chords: openB, accomp: accompB, accomp2: accomp2.B, fuller: true, walk: walks, density: 2,
            slots: [{ cell: S, at: 0, head: true }, { cell: S, at: 1, head: true, rise: 1 }, { cell: climax, at: 2, rise: 1, peak: true },
                { cell: S, at: 4, rise: 2 }, { cell: answer, at: 6, rise: 1 }] },
        X: { name: 'break', gain: [.62, .58], chords: opening, accomp: ids.still, density: 0, leftRest: [0, 2],
            slots: [{ cell: S, at: 0, head: true, shift: 12, soft: .75 }, { cell: S, at: 2, head: true, shift: 12, rise: 1, soft: .7 }] },
        A3: { name: "A''", gain: [1, .72], chords: variedA3.concat(tag), accomp: accompA, accomp2: accomp2.A3, fuller: true, walk: walks, answers: answersA3, density: 2, swell: [4, 6, 1.1], bassOctaves: bass3,
            slots: [...opening3, { cell: S, at: 8, head: true, augment: true, close: true, soft: .85, density: 1 }] },
        // ---- the variants the plans draw on ----
        Asolo: { name: 'A', gain: [.7, .82], chords: closedA, accomp: accompA, walk: walks, answers: answersA, density: 1, leftRest: [0, 1],
            slots: [{ cell: S, at: 0 }, { cell: answer, at: 2 }, { cell: S, at: 4 }, { cell: cadence, at: 6 }] },
        A2thin: { name: "A'", gain: [.7, .76], chords: chordsA2, accomp: ids.still, accomp2: ids.sparse, walk: walks, answers: answersA2, density: 0,
            slots: [{ cell: S, at: 0, ornament: true }, { cell: answer, at: 2 }, { cell: S, at: 4, rise: seq }, { cell: cadenceA2, at: 6 }, ...closeA2] },
        A2solo: { name: "A'", gain: [.72, .86], chords: chordsA2, accomp: otherAccomp, accomp2: accomp2.A2, walk: walks, answers: answersA2, density: 1, leftRest: [0, 1, 2, 3],
            slots: [{ cell: S, at: 0, ornament: true }, { cell: answer, at: 2, ornament: true }, { cell: S, at: 4, rise: seq, ornament: true }, { cell: cadenceA2, at: 6 }, ...closeA2] },
        A3stop: { name: "A''", gain: [1, .74], chords: variedA3.concat(tag), accomp: accompA, accomp2: accomp2.A3, fuller: true, walk: walks, answers: answersA3, density: 2, leftRest: [5], swell: [4, 5.5, 1.1], silent: [5.5*bar, 6*bar], bassOctaves: bass3,
            slots: [...opening3, { cell: S, at: 8, head: true, augment: true, close: true, soft: .85, density: 1 }] },
        Blow: { name: 'B', gain: [.78, .86], chords: openB, accomp: ids.still, accomp2: accompA == ids.sparse ? ids.still : ids.sparse, walk: walks, density: 1,
            slots: [{ cell: S, at: 0, head: true, shift: -12 }, { cell: S, at: 1, head: true, rise: 1, shift: -12 }, { cell: answer, at: 2, shift: -12 },
                { cell: S, at: 4, rise: 1, shift: -12 }, { cell: answer, at: 6, shift: -12 }] },
        B2: { name: "B'", gain: [1, 1.12], chords: openB, accomp: accomp2.B, accomp2: accomp2.B2, fuller: true, walk: walks, density: 2,
            slots: [{ cell: S, at: 0, head: true, rise: 1 }, { cell: S, at: 1, head: true, rise: 2 }, { cell: climax, at: 2, rise: 2, density: 3, peak: true, over: true, octaves: true },
                { cell: S, at: 4, rise: 2, density: 3 }, { cell: answer, at: 6, rise: 1 }] },
        coda: { name: 'coda', gain: [.66, .5], chords: tag.concat(tag), accomp: ids.still, density: 0,
            slots: [{ cell: S, at: 0, head: true, augment: true, close: true, soft: .7 }] },
        // ---- the outros (after the loop: the song's end) ----
        // cadence: the cadence cell over a predominant and the dominant, landing on the tonic held
        outroCadence: { name: 'ending', gain: [.8, .6], chords: [outroPre, ...finalCadence, tonicChord], accomp: accompA, density: 2, leftHold: 2, ritard: .6,
            slots: [{ cell: cadence, at: 0, close: 2, hold: true }] },
        // echo: the hook's head an octave up, softly, then the cadence
        outroEcho: { name: 'ending', gain: [.72, .58], chords: [tonicChord, outroPre, ...finalCadence, tonicChord], accomp: ids.still, density: 1, leftHold: 3, ritard: .5,
            slots: [{ cell: S, at: 0, head: true, shift: 12, soft: .75 }, { cell: cadence, at: 1, close: 2, hold: true, density: 2 }] },
        // augmented: the hook's head in long notes over the predominant, then the cadence
        outroAugment: { name: 'ending', gain: [.78, .56], chords: [outroPre, outroPre, ...finalCadence, tonicChord], accomp: ids.still, density: 1, leftHold: 3, ritard: .7,
            slots: [{ cell: S, at: 0, head: true, augment: true, soft: .85 }, { cell: cadence, at: 2, close: 1, hold: true, density: 2 }] },
        // ---- the intros ----
        hook: { name: 'intro', gain: [.62, .68], chords: opening.slice(0, 2), accomp: ids.still, density: 0, leftRest: [0, 1],
            slots: [{ cell: S, at: 0, head: true, soft: .8 }, { cell: S, at: 1, head: true, rise: 1, soft: .75 }] },
        fromB: { name: 'intro', gain: [.58, .66], chords: openB.slice(0, 2), accomp: ids.still, density: 0,
            slots: [{ cell: climax, at: 0, head: true, rise: 1, soft: .7 }] },
        ostinato: { name: 'intro', gain: [.6, .68], chords: [closedA[0], closedA[0]], accomp: accompA, density: 0 },
    };
    const sections = [], order = [];
    // THE SONG'S OWN DYNAMICS (pdRev 2; the overnight-2 Piano audit: one gain envelope stamped on
    // every song): each section's ramp varied by about 12% from a seed of its own; one section,
    // chosen per song among its B', B and A'', the climax, lifted; A'' entering a step below where
    // the section before it ended (never at the peak), then its own fade toward the tag
    const plan = d.plan ? pianoPlans[d.plan] || pianoPlans.arch : d.shape || [];
    const dynamics = pdRev >= 2 ? musicSeeded((d.seed ^ 0xD1A) || 1) : null;
    const peakKind = dynamics && musicPick(dynamics, plan.filter(k => ['B2', 'B', 'A3', 'A3stop'].includes(k)).concat(plan.includes('B2') ? ['B2'] : []));
    let lastGain = null;
    const rubato = pdRev >= 2 ? musicPick(musicSeeded((d.seed ^ 0x2BA7) || 1), [0, .5, 1, 1]) : 0;
    const gainOf = (spec, kind) =>
    {
        if (!dynamics)
            return spec.gain;
        const vary = x => +Math.min(1.25, x*(.88 + .24*dynamics())).toFixed(3);
        let [a, b] = spec.gain.map(vary);
        kind === peakKind && (b = +Math.min(1.25, b*1.1).toFixed(3));
        if ((kind == 'A3' || kind == 'A3stop') && lastGain !== null)
            a = +Math.min(a, lastGain*.86).toFixed(3);
        lastGain = b;
        return [a, b];
    };
    const section = (spec, kind, following) =>
    {
        const gain = gainOf(spec, kind), made = build(spec, gain, following);
        (kind == 'A' || kind == 'Asolo') && gainA === null && (gainA = Math.max(...gain));
        sections.push({ name: spec.name, bars: spec.chords.length, chords: made.roots, gain, ...(spec.ritard ? { ritard: spec.ritard } : {}),
            patterns: [made.left, made.right, made.pedal].filter(p => p >= 0),
            // rubato (a song drawn since it joined, pdRev 2): each 4-bar phrase a little ahead,
            // then broadening into its close; the slower the feel, the more; the coda most.
            // Subtle to none (the listening after overnight 2: never seasick): the song's own
            // depth, none, half or whole, from a seed of its own
            ...(rubato && !spec.ritard ? { timeMap: { phrase: 4, amount: +(rubato*(spec == specs.coda ? .06 : { still: .04, lyrical: .03, flowing: .02 }[d.feel] || .03)).toFixed(3) } } : {}) });
        order.push(sections.length - 1);
    };
    // the intro (an older draw's 4 is the left hand's; 0, or 'cold', none), then the plan
    const intro = d.intro === 4 || d.intro == 'lh' ? specs.intro : specs[d.intro];
    intro && section(intro);
    const first = sections.length;
    // THE SONG'S LENGTH: with its ending (up to 5 bars, slowing to 1.35 times their length), within
    // the player's 300 s; a plan too long at a slow tempo loses its coda, then its break, then the
    // section after its first, never going under three
    const barSeconds = meter*60/d.bpm, kinds = plan.slice(),
        seconds = list => (sections.reduce((s, x) => s + x.bars, 0) + list.reduce((s, k) => s + (specs[k] || specs.A).chords.length, 0) + 7)*barSeconds;
    while (seconds(kinds) > 295 && kinds.length > 3)
    {
        const drop = ['coda', 'X'].map(k => kinds.indexOf(k)).find(i => i >= 0);
        kinds.splice(drop !== undefined ? drop : 1, 1);
    }
    // the outro, after the loop: one of three, from a seed of the song's own (the loop's last section
    // walks into it, as the song is heard once through: songUnroll keeps what leads into the outro)
    const outro = specs[musicPick(musicSeeded((d.seed ^ 0x0E7D) || 1), ['outroCadence', 'outroEcho', 'outroAugment'])];
    kinds.forEach((kind, i) => section(specs[kind] || specs.A, kind, (i == kinds.length - 1 ? outro : specs[kinds[i + 1]] || specs.A).chords[0]));
    const loopEnd = order.length;
    section(outro, 'outro');
    // the sound's life (overnight 11): curves across the sections, from the song's own seed
    pianoMotion(d.seed, sections, first, loopEnd, instruments);

    return {
        v: 1, name: d.name, bpm: d.bpm, key, scale: scale.slice(), parallel: false, beatsPerBar: meter, seed: d.seed,
        instruments, patterns, sections, order, loop: first, loopEnd,
        // (overnight 4: the master bus, its limiter only: no glue, so the pp to ff is kept)
        master: { mixRev: 4, reverbPre: .02, eq: [0, -1, -1.5], reverbMode: 'plate', drive: 0, echoSteps: 3, echoFeedback: 0, reverbSize: d.reverbSize, reverbDamp: .42, reverbCut: .35 },
        edit: { style: 'piano', pinned, draws: d },
    };
}

musicStyles.piano =
{
    name: 'Piano',
    parts: pianoParts,
    partInstruments: { melody: [1], chords: [0] },
    rows: [['left', [0], 'var(--bass)'], ['right', [1], 'var(--lead)']],

    draw(pinned, rng)
    {
        // the lyrical writing, unless a pinned scale is one its library does not cover
        if (!pinned.scale || pianoLyricalReady(pinned.scale))
        {
            const d = {
                name: musicName(rng),
                key: pinned.key ?? musicInt(rng, 12) - 5,
                scale: pinned.scale ?? musicPick(rng, ['major', 'major', 'major', 'minor', 'minor', 'dorian', 'mixolydian'].filter(pianoLyricalReady)),
                // a quarter of new songs are waltzes (overnight 2); a pinned 3 or 4 holds
                beats: pinned.beats == 3 || pinned.beats == 4 ? pinned.beats : musicPick(rng, [4, 4, 4, 3]),
                voiceRev: 2, writeRev: 2, pdRev: 2,
                seed: musicInt(rng, 1e6),
                reverbSize: musicRange(rng, .55, .75),
                ...pianoLyricalParts.melody(rng), ...pianoLyricalParts.chords(rng), ...pianoLyricalParts.form(rng),
                knobs: {},
            };
            const [lo, hi] = (d.beats == 3 ? pianoWaltzFeels : pianoFeels)[d.feel];
            d.bpm = pinned.bpm ?? lo + musicInt(rng, hi - lo + 1);
            return d;
        }
        return {
            name: musicName(rng),
            bpm: pinned.bpm ?? musicPick(rng, [64, 68, 72, 76, 80, 84, 88, 92, 96, 102]),
            key: pinned.key ?? musicInt(rng, 12) - 5,
            scale: pinned.scale ?? musicPick(rng, ['major', 'major', 'minor', 'dorian']),
            beats: musicPick(rng, [4, 4, 3]),
            voiceRev: 2, // Pass 3: the revised piano and its pedal (no random draw spent)
            seed: musicInt(rng, 1e6),
            reverbSize: musicRange(rng, .55, .78),
            ...pianoClassicParts.melody(rng), ...pianoClassicParts.chords(rng), ...pianoClassicParts.form(rng),
            knobs: {},
        };
    },

    build(d, pinned)
    {
        if (d.writeRev == 2)
            return pianoBuildLyrical(d, pinned);
        const beats = d.beats, bar = beats * 4, scale = musicScales[d.scale] || musicScales.major, n = scale.length;
        const instruments =
        [
            { type: 'piano', knobs: d.leftHand,  vol: 1.05, octave: -1, pan: -.24, reverb: .38, vary: { vel: .14, time: .16 } },
            { type: 'piano', knobs: d.rightHand, vol: 1.45, octave: d.rightOctave, pan: .18, hp: .18, reverb: .38, vary: { vel: .15, time: .22 } },
        ];
        for (const i in d.knobs)
            instruments[i] && (instruments[i].knobs = d.knobs[i]);
        // Pass 3: drawn since Pass 3, both hands are one revised piano with one damper pedal
        // (a song drawn before keeps its first voice and no pedal through every verb)
        const rev2 = d.voiceRev == 2;
        rev2 && instruments.forEach(i => Object.assign(i, { voiceRev: 2, pedalGroup: 1 }));

        const patterns = [];
        const add = (inst, bars, notes) => patterns.push({ inst, bars, notes, fixed: true }) - 1;

        // THE PEDAL (Pass 3): legato pedalling, aware of the melody. Down a step after each
        // bar's chord is struck and up as the next is, so one chord's ring never blurs into the
        // next; and where the right hand steps (a second) from a note the pedal is still
        // holding, up at the new note and down again a step later, so a scale in the melody
        // never rings as a cluster (measured, Checkpoint 3: a pedal held through the bar left
        // pedal-held seconds above middle C sounding 34% of the time). It rides on a pattern of
        // its own, no notes, beside each section's two hands, since each section's melody differs.
        const pedalFor = (bars, melody = []) => rev2 ? patterns.push({ inst: 0, bars, notes: [], fixed: true, pedals: pianoPedals(bars, melody, scale, bar) }) - 1 : -1;
        const withPedal = (list, p) => p < 0 ? list : [...list, p];

        // map progressions safely if user pinned a 5-note scale
        const mapProg = p => n <= 5 ? p.map(c => c % n) : p;
        const progA = mapProg(pianoProgressions[d.progA % pianoProgressions.length]);
        const progB = mapProg(pianoProgressions[(d.progB == d.progA ? d.progB + 1 : d.progB) % pianoProgressions.length]);

        // smooth voice-led 4-bar left hand for A and B
        const leftA = add(0, 4, pianoLeftHand(d.leftStyle, progA, beats, n));
        const leftB = add(0, 4, pianoLeftHand(d.leftStyle, progB, beats, n));

        // expressive chord-aware 8-bar right-hand phrases
        const mr = musicSeeded(d.melodySeed || 1);
        const o = { barSteps: bar, beats, scaleLength: n };
        const method = d.method && d.method != 'classic' ? d.method : 'motif';
        const dens = d.melodyDensity ?? .38;
        const notesA = blockMelody(method, mr, { ...o, bars: 8, density: dens, chords: progA, register: Math.round(n * .5) });
        const notesB = blockMelody(method, mr, { ...o, bars: 8, density: Math.min(.7, dens + .14), chords: progB, register: Math.round(n * .72) });
        const notesB4 = blockMelody(method, mr, { ...o, bars: 4, density: Math.min(.7, dens + .1), chords: progB, register: Math.round(n * .72) });

        const rightA = add(1, 8, notesA);
        // (the lift keeps every element past the degree: length, velocity, any accidental)
        const rightA2 = d.lift ? add(1, 8, notesA.map(x => [x[0], x[1] + (x[0] >= 4 * bar ? n : 0), ...x.slice(2)])) : rightA;
        const rightB = add(1, 8, notesB);
        const rightB4 = add(1, 4, notesB4);

        const sections = [], order = [];
        const section = (name, bars, chords, list) => { sections.push({ name, bars, chords, patterns: list }); order.push(sections.length - 1); };
        // the pedal patterns (added last, so the notes' patterns keep their places)
        const notesA2 = d.lift ? patterns[rightA2].notes : notesA;
        const pedalIntro = pedalFor(4), pedalA = pedalFor(8, notesA), pedalA2 = d.lift ? pedalFor(8, notesA2) : pedalA,
            pedalB = pedalFor(8, notesB), pedalB4 = pedalFor(4, notesB4);
        d.intro && section('intro', d.intro, progA, withPedal([leftA], pedalIntro));
        const first = sections.length;
        for (const kind of d.shape)
        {
            if (kind == 'A')
                section('A', 8, progA, withPedal([leftA, rightA], pedalA));
            else if (kind == 'A2')
                section('A again', 8, progA, withPedal([leftA, rightA2], pedalA2));
            else
                section('B', d.bBars, progB, d.bBars == 8 ? withPedal([leftB, rightB], pedalB) : withPedal([leftB, rightB4], pedalB4));
        }

        return {
            v: 1, name: d.name, bpm: d.bpm, key: d.key, scale: scale.slice(), parallel: false,
            beatsPerBar: beats, seed: d.seed,
            instruments, patterns, sections, order, loop: first,
            // (a song drawn before the lyrical writing rebuilds as it was: no master bus)
            master: { drive: 0, echoSteps: 3, echoFeedback: 0, reverbSize: d.reverbSize, reverbDamp: .42, reverbCut: .35 },
            edit: { style: 'piano', pinned, draws: d },
        };
    },
};
