'use strict';

///////////////////////////////////////////////////////////////////////////////
// arrange.js - a band song written to a plan (overnight 6, writeRev 3)
//
// The styles before this rolled each part alone and stacked them. Here a song is planned
// first: what each section does with the theme, the harmony, the groove, the layers and the
// sound; then every part is written for that section, over its own chords, as one pattern of
// the section's length. So nothing has to loop, and a return can come back changed.
//
// PITCH: everything pitched is written in semitones from the tonic (p), the instrument's octave
// apart, and stored as [scale degree, accidental] in patterns marked fixed. Absolute pitch is
// key + 12*octave + p; 0 is A3.
//
// CHORDS: { degree, root, tones (pitch classes from the tonic: root third fifth, a seventh if the
// chord has one), bass (pitch class), quality }. A section's harmony is events [{ at, len, chord }]
// in steps; arrangeChordAt(events, step) is what every writer reads.
//
// THE PLAN (arrangePlan): [{ kind, energy, bars, op, letter, groove, counter, second, layers,
// chordRhythm, bassMethod, lift, ... }]. Rules it keeps: the theme is heard early, there is one
// departure and one return, each section differs from the last and from its own last time, the
// last peak brings something new, something leaves as well as enters.
//
// Called from: band.js (a style with writeRev 3). Needs theme.js, compose.js, harmony.js,
// blocks.js, tables.js and the library banks.
///////////////////////////////////////////////////////////////////////////////

const arrangeMod = (a, n) => ((a % n) + n) % n;
const arrangeSemi = (a, b) => { const d = arrangeMod(a - b, 12); return d == 1 || d == 11; };

///////////////////////////////////////////////////////////////////////////////
// harmony

// a chord from a numeral in a 7-note scale, or from a degree of any scale
function arrangeChord(x, scale)
{
    const pc = p => arrangeMod(p, 12);
    if (typeof x == 'string')
    {
        const c = harmonyParse(x, scale), tones = harmonyRealize({ ...c, bass: 0 }, scale).map(t => pc(harmonyPitch(scale, t)));
        return { degree: arrangeMod(c.degree, scale.length), root: tones[0], tones, bass: tones[Math.min(c.bass || 0, tones.length - 1)], quality: c.quality, name: x };
    }
    // (a five-note scale's triad never stacks a semitone: blocks.js blockChordTones)
    const n = scale.length;
    let degrees = n <= 5 ? blockChordTones('triad', x, scale) : [x, x + 2, x + 4];
    if (n == 5)
    {
        // (a true third and fifth over this root, where the scale has them)
        const up = k => harmonySemitone(scale, x + k) - harmonySemitone(scale, x), third = [1, 2].find(k => up(k) == 3 || up(k) == 4), fifth = [2, 3].find(k => up(k) == 7);
        third && fifth && (degrees = [x, x + third, x + fifth]);
    }
    const tones = degrees.map(d => pc(harmonySemitone(scale, d))), root = pc(harmonySemitone(scale, x));
    // (the triad's own root first, whatever shape the scale gave)
    const ordered = [root, ...tones.filter(t => t != root)];
    return { degree: arrangeMod(x, n), root, tones: ordered, bass: root, quality: 'd', name: '' };
}

// eight bars of harmony, as bars of [[offset in the bar, chord]...]: from the bank, or a 4-bar
// vamp with its second time turned
function arrangeProgression(rng, o, role)
{
    const { scale, scaleName, mood, barSteps } = o, n = scale.length;
    const half = barSteps == 16 ? 8 : 8;
    // (in-sen's fourth degree is a bare tritone: its fifth stands in, or its second beside the fifth)
    const sen = list => n == 5 && scale[1] == 1 ? list.map((x, k) => x == 3 ? (list[k - 1] == 4 || list[k + 1] == 4 ? 1 : 4) : x) : list;
    const toBar = x => Array.isArray(x) ? [[0, arrangeChord(x[0], scale)], [half, arrangeChord(x[1], scale)]] : [[0, arrangeChord(x, scale)]];
    const vamp = () =>
    {
        const p = blockProgression(rng, mood, n), dim = r => n == 7 && arrangeMod(scale[(r + 4) % 7] - scale[r % 7], 12) == 6;
        // (no diminished triad on a bar of its own: the chord a third below)
        const fix = c => dim(arrangeMod(c, n)) && !o.keepDim ? c - 2 : c;
        const a = p.map(fix), b = a.slice();
        // the second time round goes somewhere else at its end
        const ends = n == 7 ? [[3, 4], [5, 4], [1, 4], [3, 0], [5, 3], [2, 4]].filter(x => x[0] != a[2] || x[1] != a[3]) : [[1, 0], [3, 0], [2, 3], [4, 2]].filter(x => x[0] != a[2] || x[1] != a[3]);
        const e = musicPick(rng, ends).map(fix);
        b[2] = e[0], b[3] = e[1];
        return sen(a.concat(b)).map(toBar);
    };
    if (n == 5 && typeof libraryProgressions5 != 'undefined' && rng() > .28)
    {
        const list = libraryProgressions5.filter(p => p.role == role && p.status != 'rejected'), fit = list.filter(p => p.moods.includes(mood));
        const from = fit.length > 1 ? fit : list;
        if (from.length)
            return sen(musicPick(rng, from).chords).map(toBar);
    }
    // (overnight 10: a style of ii-V turnarounds, o.twoFive, always reads the bank, its jazz progressions three times in
    // four; the others never draw them)
    if (n == 7 && typeof libraryProgressions != 'undefined' && (rng() > (role == 'verse' ? .15 : .04) || o.twoFive))
    {
        const jazz = p => (p.tags || []).includes('twoFive'), wantJazz = o.twoFive && rng() < .75;
        const able = libraryProgressions.filter(p => p.mode == scaleName && p.role == role && p.status != 'rejected' && (!o.pedalOnly || p.pedal) && !(o.soft && p.chords.flat().some(c => /^bII(?!I)/.test(c))));
        const list = wantJazz && able.some(jazz) ? able.filter(jazz) : able.filter(p => !jazz(p)), fit = list.filter(p => p.moods.includes(mood));
        const from = fit.length > 2 ? fit : list;
        if (from.length)
        {
            const p = musicPick(rng, from);
            const bars = p.chords.map(toBar);
            // (a chorus lets its pedal go half way: the bass that moves at last is the lift)
            if (p.pedal)
                bars.forEach((b, k) => (role != 'chorus' || k < 4) && b.forEach(e => e[1] = { ...e[1], bass: 0 }));
            return bars;
        }
    }
    const out = vamp();
    // (a bridge starts off the tonic)
    return role == 'bridge' && out[0][0][1].degree == 0 ? out.slice(1).concat([out[0]]).map((b, k) => k == 7 ? toBar(n == 7 ? 4 : 3) : b) : out;
}

const arrangeChordAt = (events, step) => { let c = events[0].chord; for (const e of events) if (e.at <= step) c = e.chord; else break; return c; };

///////////////////////////////////////////////////////////////////////////////
// the plan

// JOURNEYS: the shape of a song. Each step: [kind, energy, operation, harmony]
const arrangeJourneys =
{
    build:      [['verse', 2, 'state', 'A'], ['build', 3, 'fragment', 'A'], ['chorus', 4, 'lift', 'B'], ['verse', 2, 'answer', 'A'], ['bridge', 2, 'contrast', 'C'], ['build', 3, 'fragment', 'A'], ['chorus', 4, 'recap', 'B']],
    story:      [['verse', 2, 'state', 'A'], ['chorus', 4, 'lift', 'B'], ['verse', 3, 'answer', 'A'], ['bridge', 2, 'contrast', 'C'], ['chorus', 4, 'recap', 'B']],
    travelogue: [['verse', 2, 'state', 'A'], ['verse', 3, 'sequence', 'A'], ['bridge', 2, 'contrast', 'C'], ['chorus', 4, 'lift', 'B'], ['verse', 2, 'answer', 'A'], ['chorus', 4, 'recap', 'B']],
    reveal:     [['verse', 2, 'reveal', 'A'], ['verse', 3, 'state', 'A'], ['chorus', 4, 'lift', 'B'], ['break', 1, 'sparse', 'C'], ['build', 3, 'fragment', 'A'], ['chorus', 4, 'recap', 'B']],
    hookFirst:  [['chorus', 3, 'lift', 'B'], ['verse', 2, 'state', 'A'], ['chorus', 4, 'liftOrn', 'B'], ['bridge', 2, 'contrast', 'C'], ['chorus', 4, 'recap', 'B']],
    rebuild:    [['verse', 3, 'state', 'A'], ['chorus', 4, 'lift', 'B'], ['break', 1, 'sparse', 'C'], ['verse', 2, 'answer', 'A'], ['build', 3, 'fragment', 'A'], ['chorus', 4, 'recap', 'B']],
    question:   [['verse', 2, 'state', 'A'], ['verse', 2, 'answer', 'A'], ['chorus', 4, 'lift', 'B'], ['bridge', 3, 'sequence', 'C'], ['verse', 2, 'sparse', 'A'], ['chorus', 4, 'recap', 'B']],
    doubleDrop: [['verse', 2, 'state', 'A'], ['build', 3, 'fragment', 'A'], ['drop', 4, 'lift', 'B'], ['break', 1, 'contrast', 'C'], ['build', 3, 'fragment', 'A'], ['drop', 4, 'recap', 'B']],
    dropStory:  [['verse', 2, 'state', 'A'], ['build', 3, 'fragment', 'A'], ['drop', 4, 'lift', 'B'], ['verse', 2, 'answer', 'A'], ['break', 1, 'contrast', 'C'], ['build', 3, 'fragment', 'A'], ['drop', 4, 'recap', 'B']],
    ride:       [['verse', 2, 'state', 'A'], ['drop', 4, 'lift', 'B'], ['break', 2, 'sparse', 'C'], ['verse', 3, 'sequence', 'A'], ['drop', 4, 'recap', 'B']],
    drift:      [['verse', 2, 'sparse', 'A'], ['verse', 2, 'state', 'A'], ['bridge', 2, 'contrast', 'C'], ['chorus', 3, 'lift', 'B'], ['verse', 1, 'sparse', 'A']],
    tide:       [['verse', 2, 'state', 'A'], ['chorus', 3, 'lift', 'B'], ['break', 1, 'sparse', 'C'], ['chorus', 4, 'recap', 'B'], ['verse', 1, 'sparse', 'A']],
    horizon:    [['verse', 2, 'reveal', 'A'], ['verse', 2, 'state', 'A'], ['chorus', 3, 'lift', 'B'], ['bridge', 2, 'augment', 'C'], ['chorus', 4, 'recap', 'B']],
    beats:      [['verse', 2, 'state', 'A'], ['chorus', 3, 'lift', 'B'], ['verse', 2, 'answer', 'A'], ['break', 1, 'sparse', 'C'], ['chorus', 4, 'recap', 'B'], ['outro', 2, 'sparse', 'A']],
    loopTape:   [['verse', 2, 'reveal', 'A'], ['chorus', 3, 'lift', 'B'], ['verse', 3, 'state', 'A'], ['bridge', 2, 'contrast', 'C'], ['chorus', 3, 'recap', 'B']], // (overnight 10: the chorus after the opening verse, not at 60-80%)
};

// the two chords before home, by scale
const arrangeCadences = { minor: [['VI', 'VII'], ['iv', 'VII'], ['iv', 'V'], ['VI', 'V']], dorian: [['IV', 'VII'], ['III', 'VII'], ['IV', 'v']], major: [['IV', 'V'], ['ii', 'V'], ['IV', 'iv']], mixolydian: [['IV', 'VII'], ['VII', 'IV']] };

// WHAT A STYLE ADDS to its tables for a planned song: journeys and openings by weight, section
// lengths, when a slot joins (by energy), a second voice, a texture, its movement
const arrangeStyles =
{
    synthwave: { coreShare: .8, journeys: { build: 3, story: 3, reveal: 2, hookFirst: 2, rebuild: 2, travelogue: 1 }, openings: { hook: 3, groove: 2, filtered: 3, call: 1, pickup: 1, cold: 1 },
        bars: { verse: [8, 8, 8, 12, 16], build: [4, 4, 8, 2], chorus: [8, 8, 10, 16], bridge: [8, 8, 6], break: [8, 4, 6] }, enter: { kick: 2, snare: 2, hat: 1, perc: 3, bass: 1, lead: 1, chords: 1, counter: 2, second: 3 },
        second: [{ type: 'strings', knobs: [[.3, .7], [.3, .6], [.45, .9]], octave: 0, hp: .3, reverb: .45, pan: .3, vol: .6 }], arpHigh: true }, // (overnight 9: no brass second: rated bad)
    chiptune: { journeys: { story: 3, question: 2, hookFirst: 3, travelogue: 2, rebuild: 1 }, openings: { hook: 3, groove: 1, call: 2, pickup: 2, filtered: 1, cold: 1 },
        bars: { verse: [8, 8, 12], build: [4, 2], chorus: [8, 8, 10], bridge: [8, 6], break: [4, 8] }, enter: { kick: 2, snare: 2, hat: 1, perc: 3, bass: 1, lead: 1, chords: 2, counter: 3, second: 4 },
        second: [{ type: 'chip', knobs: [[.4, .7], [0, .08], [.15, .4]], octave: 0, hp: .3, pan: -.35, echo: .2, vol: .42 }], arpHigh: false },
    dnb: { coreShare: .8, journeys: { dropStory: 3, doubleDrop: 2, ride: 3, build: 1 }, openings: { groove: 3, filtered: 3, bed: 2, hook: 2, call: 1, cold: 1 },
        bars: { verse: [8, 8, 16], build: [4, 8], drop: [16], chorus: [16], bridge: [8], break: [8] }, enter: { kick: 2, snare: 2, hat: 1, perc: 2, bass: 2, lead: 2, chords: 1, counter: 2, second: 4 },
        second: [{ type: 'spad', knobs: [[.3, .6], [.4, .7], [.4, .7]], octave: 0, hp: .4, chorus: .5, reverb: .5, pan: .3, vol: .6 },
                 { type: 'bell', knobs: [[.2, .5], [.3, .6], [.25, .6]], octave: 0, hp: .4, reverb: .5, echo: .4, pan: -.32, vol: .5 }] },
    ambient: { journeys: { drift: 3, tide: 2, horizon: 3 }, openings: { bed: 4, hook: 3, call: 3, filtered: 2, cold: 1 },
        bars: { verse: [8], chorus: [8, 8, 12], bridge: [8], break: [4] }, enter: { kick: 4, snare: 9, hat: 2, perc: 3, bass: 1, lead: 1, chords: 1, counter: 2, second: 2 },
        second: [{ type: 'strings', knobs: [[.2, .5], [.6, .9], [.4, .8]], octave: 0, hp: .35, reverb: .75, pan: .25, vol: .55 }] },
    lofi: { coreShare: .8, journeys: { beats: 3, loopTape: 3, story: 2, hookFirst: 1 }, openings: { groove: 2, hook: 3, filtered: 3, call: 2, pickup: 1, cold: 1 },
        bars: { verse: [8, 8, 10], chorus: [8, 8, 10, 16], bridge: [8, 6, 4], break: [4], outro: [4] }, enter: { kick: 2, snare: 2, hat: 1, perc: 1, bass: 1, lead: 1, chords: 1, counter: 3, second: 3 },
        second: [{ type: 'keys', knobs: [[.2, .5], [.3, .6], [.2, .5]], octave: 0, hp: .3, chorus: .4, reverb: .35, pan: -.32, vol: .6, vary: { vel: .2, time: .3, drop: 0 } }] },
    // (overnight 10: deep house: drops with a breakdown between, the groove or the chords first; its second voice
    // keys or a pad that answers the tune; its cores, library/cores-house-*.js, in four songs of five)
    house: { coreShare: .8, journeys: { doubleDrop: 3, dropStory: 3, ride: 2, rebuild: 1, reveal: 1 }, openings: { groove: 4, filtered: 3, hook: 2, call: 1, cold: 1 },
        bars: { verse: [8, 8, 16], build: [4, 8], chorus: [8, 16, 16], drop: [16, 16, 8], bridge: [8], break: [8, 8, 4], outro: [8] }, enter: { kick: 2, snare: 2, hat: 1, perc: 2, bass: 1, lead: 2, chords: 1, counter: 2, second: 3 },
        second: [{ type: 'keys', knobs: [[.25, .55], [.3, .6], [.2, .5]], octave: 0, hp: .32, chorus: .4, reverb: .38, echo: .3, pan: -.3, vol: .55 },
                 { type: 'spad', knobs: [[.3, .6], [.35, .65], [.4, .7]], octave: 0, hp: .4, chorus: .5, reverb: .5, pan: .3, vol: .55 }] },
    // (overnight 10: Jazz-hop, a pop song with a bridge more often than Lo-fi's beat tape; the counter from the choruses;
    // a long verse ten bars, not twelve: a twelve-bar section sings the theme's operations on the core, not the core, Task 5)
    jazzhop: { coreShare: .8, journeys: { story: 3, beats: 2, hookFirst: 2, question: 2, rebuild: 1 }, openings: { groove: 3, hook: 2, call: 2, pickup: 2, filtered: 1, cold: 1 },
        bars: { verse: [8, 8, 10], build: [4], chorus: [8, 8, 16], bridge: [8, 6], break: [4], outro: [4] }, enter: { kick: 2, snare: 2, hat: 1, perc: 2, bass: 1, lead: 1, chords: 1, counter: 3, second: 3 },
        second: [{ type: 'keys', knobs: [[.25, .55], [.3, .6], [.15, .4]], octave: 0, hp: .3, chorus: .3, reverb: .25, pan: -.3, vol: .58, vary: { vel: .15, time: .12, drop: 0 } },
                 { type: 'vibes', knobs: [.5, .5, .5], octave: 0, hp: .35, reverb: .25, echo: .2, pan: .3, vol: .55 }] },
};

// a song's form: the opening, then the journey's sections with lengths
function arrangeForm(rng, t)
{
    const a = arrangeStyles[t.key], seed = 1 + musicInt(rng, 1e9), r = musicSeeded(seed);
    const journey = blockWeighted(r, a.journeys);
    let opening = blockWeighted(r, a.openings);
    // (8 bars now and then; a pickup is 2)
    const introBars = opening == 'pickup' ? 2 : r() < .13 ? 8 : musicPick(r, t.introBars || [4, 4, 2, 2]);
    const form = arrangeJourneys[journey].map(([kind, energy, op, letter]) => ({ kind, energy, bars: musicPick(r, a.bars[kind] || [8]), op: op == 'contrast' && r() < .34 ? 'augment' : op, letter }));
    // (the last peak is never the smaller one; the first peak comes inside about 45 s; a cold start states its theme)
    const peaksOf = form.filter(f => f.kind == 'chorus' || f.kind == 'drop');
    peaksOf.length > 1 && (peaksOf[peaksOf.length - 1].bars = Math.max(...peaksOf.map(f => f.bars)));
    const firstPeak = form.findIndex(f => f.kind == 'chorus' || f.kind == 'drop'), perBar = 4*60/((t.bpm[0] + t.bpm[1])/2);
    if (!t.slowArrival)
        for (let k = firstPeak - 1; k >= 0 && form.slice(0, firstPeak).reduce((x, f) => x + f.bars, 0)*perBar > 45; --k)
            form[k].bars == 16 && (form[k].bars = 8);
    opening == 'cold' && form[0].op == 'reveal' && (form[0].op = 'state');
    opening == 'cold' || form.unshift({ kind: 'intro', energy: 1, bars: introBars, op: opening == 'hook' || opening == 'call' ? 'tease' : 'none', letter: 'A' });
    return { form, journey, opening, planSeed: seed };
}

///////////////////////////////////////////////////////////////////////////////
// the writers

const arrangeBass = // rhythms, one bar of 4/4: [step, length, what] (r root, f fifth, o octave, t third)
{
    lazy:       [[[0, 6, 'r'], [7, 1, 'r'], [10, 4, 'r'], [14, 2, 'f']], [[0, 4, 'r'], [8, 3, 'r'], [11, 4, 'f']], [[0, 7, 'r'], [10, 5, 'r']], [[0, 3, 'r'], [6, 4, 'f'], [10, 4, 'r']]],
    roll:       [[[0, 3, 'r'], [3, 3, 'r'], [6, 2, 'o'], [8, 2, 'r'], [10, 3, 'r'], [13, 1, 'f'], [14, 2, 'r']], [[0, 2, 'r'], [3, 2, 'r'], [6, 2, 'r'], [7, 1, 'o'], [10, 2, 'r'], [11, 3, 'f'], [14, 2, 'o']],
                 [[0, 6, 'r'], [6, 2, 'r'], [8, 2, 'o'], [10, 3, 'r'], [13, 1, 'f'], [14, 2, 'r']], [[0, 2, 'r'], [2, 3, 'r'], [5, 1, 'o'], [6, 4, 'r'], [10, 3, 'r'], [13, 1, 'f'], [14, 2, 'r']],
                 [[0, 3, 'r'], [3, 3, 'r'], [6, 3, 'f'], [9, 1, 'o'], [10, 3, 'r'], [13, 3, 'f']], [[0, 1, 'r'], [2, 4, 'r'], [6, 1, 'o'], [7, 3, 'r'], [10, 2, 'f'], [12, 2, 'r'], [14, 2, 'o']]],
    long:       [[[0, 16, 'r']], [[0, 10, 'r'], [10, 6, 'f']], [[0, 12, 'r'], [12, 4, 'o']]],
    pulse:      [[[0, 4, 'r'], [4, 4, 'r'], [8, 4, 'r'], [12, 4, 'r']], [[0, 2, 'r'], [2, 2, 'r'], [4, 2, 'r'], [6, 2, 'r'], [8, 2, 'r'], [10, 2, 'r'], [12, 2, 'r'], [14, 2, 'f']]],
    octave:     [[[0, 2, 'r'], [2, 2, 'o'], [4, 2, 'r'], [6, 2, 'o'], [8, 2, 'r'], [10, 2, 'o'], [12, 2, 'r'], [14, 2, 'o']], [[0, 2, 'r'], [2, 2, 'r'], [4, 2, 'o'], [6, 2, 'r'], [8, 2, 'r'], [10, 2, 'o'], [12, 2, 'r'], [14, 2, 'o']],
                 [[0, 1, 'r'], [2, 2, 'r'], [4, 2, 'o'], [7, 1, 'r'], [8, 2, 'r'], [10, 2, 'o'], [12, 2, 'r'], [14, 1, 'o'], [15, 1, 'o']]],
    arpeggio:   [[[0, 2, 'r'], [2, 2, 'f'], [4, 2, 'o'], [6, 2, 'f'], [8, 2, 'r'], [10, 2, 'f'], [12, 2, 'o'], [14, 2, 't']], [[0, 2, 'r'], [2, 2, 't'], [4, 2, 'f'], [6, 2, 't'], [8, 2, 'r'], [10, 2, 't'], [12, 2, 'f'], [14, 2, 'o']]],
    walking:    [[[0, 4, 'r'], [4, 4, 't'], [8, 4, 'f'], [12, 4, 'n']], [[0, 4, 'r'], [4, 4, 'f'], [8, 4, 't'], [12, 4, 'n']], [[0, 6, 'r'], [6, 2, 'f'], [8, 4, 'o'], [12, 4, 'f']]],
    syncopated: [[[0, 3, 'r'], [3, 3, 'r'], [6, 4, 'r'], [10, 2, 'f'], [12, 2, 'r'], [14, 2, 'o']], [[0, 6, 'r'], [6, 2, 'o'], [8, 2, 'r'], [11, 3, 'r'], [14, 2, 'f']], [[0, 3, 'r'], [6, 2, 'r'], [8, 3, 'o'], [11, 1, 'r'], [12, 4, 'f']]],
    dotted:     [[[0, 6, 'r'], [6, 6, 'r'], [12, 4, 'f']], [[0, 6, 'r'], [6, 2, 'f'], [8, 6, 'r'], [14, 2, 'o']]],
    gallop:     [[[0, 2, 'r'], [2, 1, 'r'], [3, 1, 'r'], [4, 2, 'r'], [6, 1, 'r'], [7, 1, 'r'], [8, 2, 'r'], [10, 1, 'r'], [11, 1, 'r'], [12, 2, 'r'], [14, 1, 'o'], [15, 1, 'f']]],
};
const arrangeBass3 = { long: [[[0, 12, 'r']], [[0, 8, 'r'], [8, 4, 'f']]], walking: [[[0, 4, 'r'], [4, 4, 't'], [8, 4, 'f']], [[0, 4, 'r'], [4, 4, 'f'], [8, 4, 'o']]],
    pulse: [[[0, 4, 'r'], [4, 4, 'f'], [8, 4, 'f']], [[0, 6, 'r'], [6, 2, 'r'], [8, 4, 'f']]], arpeggio: [[[0, 2, 'r'], [2, 2, 'f'], [4, 2, 'o'], [6, 2, 'f'], [8, 2, 't'], [10, 2, 'f']]], octave: [[[0, 4, 'r'], [4, 2, 'o'], [6, 2, 'r'], [8, 4, 'o']]],
    syncopated: [[[0, 6, 'r'], [6, 4, 'f'], [10, 2, 'o']]], dotted: [[[0, 6, 'r'], [6, 6, 'f']]], gallop: [[[0, 2, 'r'], [2, 1, 'r'], [3, 1, 'r'], [4, 4, 'f'], [8, 4, 'o']]] };

// a chord part's rhythms, a bar: [step, length, velocity]
const arrangeComp =
{
    held:    null,
    pulse:   [[0, 3, .74], [4, 3, .6], [8, 3, .68], [12, 3, .6]],
    eighths: [[0, 2, .74], [2, 1, .5], [4, 2, .62], [6, 1, .5], [8, 2, .7], [10, 1, .5], [12, 2, .62], [14, 1, .52]],
    stabs:   [[0, 2, .8], [3, 2, .66], [6, 3, .74], [11, 2, .62], [14, 1, .56]],
    stabs2:  [[2, 2, .66], [6, 2, .72], [8, 1, .55], [10, 3, .74], [14, 2, .62]],
    comp:    [[0, 6, .72], [7, 3, .56], [10, 5, .66]],
    comp2:   [[0, 3, .7], [6, 5, .64], [13, 3, .56]],
    offbeat: [[2, 2, .66], [6, 2, .7], [10, 2, .66], [14, 2, .7]],
    dotted:  [[0, 6, .74], [6, 6, .64], [12, 4, .68]],
    long2:   [[0, 8, .72], [8, 8, .62]],
};

// a pitched line's held notes put right against their chord: a held note that is no tone of it and
// a semitone from one moves to the nearest scale pitch that rubs with nothing
function arrangeSettle(notes, events, o, span = 1)
{
    const beat = o.barSteps/o.beats;
    for (const [k, x] of notes.entries())
    {
        // (overnight 10, Q4: a style's lead may settle its off-beat eighths too, o.settleEighths)
        const long = x.len >= .75*beat || x.len >= beat/2 && (x.step % beat == 0 || o.settleEighths), next = notes[k + 1];
        if (!long)
            continue;
        // (a short note passing by step into a tone of the chord is a passing note, on the beat or off it)
        if (x.len < .75*beat && next && next.step - x.step <= beat && Math.abs(next.pitch - x.pitch) <= 2 && arrangeChordAt(events, next.step).tones.includes(arrangeMod(next.pitch, 12)))
            continue;
        // (what it is held over: the chord it starts on, and the one it runs into for a beat or more)
        const over = [arrangeChordAt(events, x.step)];
        const late = arrangeChordAt(events, x.step + x.len - 1), cut = events.find(e => e.at > x.step && e.at < x.step + x.len);
        // (a note that clashes with the chord it runs into ends where that chord begins)
        const trim = () => late != over[0] && cut && late.tones.concat(late.pad || []).some(t => arrangeSemi(x.pitch, t)) && !late.tones.includes(arrangeMod(x.pitch, 12)) &&
            (x.len = Math.max(1, cut.at - x.step));
        trim();
        const all = over[0].tones, pads = over[0].pad || all;
        const bad = p => !all.includes(arrangeMod(p, 12)) && all.concat(pads).some(t => arrangeSemi(p, t)) || all.includes(arrangeMod(p, 12)) && pads.some(t => arrangeSemi(p, t) && !all.includes(t));
        if (!bad(x.pitch))
            continue;
        for (const d of [-1, 1, -2, 2, -3, 3])
        {
            const p = x.pitch + d;
            if (all.includes(arrangeMod(p, 12)) && !bad(p))
            {
                x.pitch = p;
                trim();
                break;
            }
        }
    }
    return notes;
}

// a cell over its chords, keeping its CONTOUR: a chord tone stands as far from the last one as the cell's
// shape says, at the nearest pitch its own chord has; a step is the scale's (a raised tone of the chord taken
// where the step would rub against it). turn: the whole cell moved up or down the ladder of chord tones
// (a sequence, not an octave). first: where it would like to begin
const arrangeLadder = [-8, -7, -6, -4, -3, -2, 0, 1, 2, 4, 5, 6, 8, 9, 10];
function arrangeCell(cell, chordAt, scale, first, turn = 0)
{
    const notes = cell.notes.filter(x => x[1] != 'r'), pitches = [];
    const turned = v => { if (!turn) return v; const at = arrangeLadder.indexOf(v == 3 ? (turn > 0 ? 2 : 4) : v); return at < 0 ? v : arrangeLadder[Math.max(0, Math.min(arrangeLadder.length - 1, at + turn))]; };
    let lastV = null, lastP = null;
    notes.forEach(([step, kind, v], k) =>
    {
        if (kind == 'c')
        {
            const w = turned(v), tone = composeTone(chordAt(step), w);
            const p = lastV === null ? composeNearest(tone, first) : composeNearest(tone, lastP + composeShape(w) - composeShape(lastV));
            pitches[k] = p, lastV = w, lastP = p;
        }
        else if (kind == 's')
        {
            const from = pitches[k - 1] ?? lastP ?? first, tones = chordAt(step);
            let p = composeStep(scale, from, v);
            const pc = arrangeMod(p, 12), up = arrangeMod(p + 1, 12), down = arrangeMod(p - 1, 12);
            if (!tones.includes(pc) && composeDegree(scale, from)[1] && Math.abs(p - from) == 1)
                p = composeStep(scale, p, p > from ? 1 : -1);
            else if (!tones.includes(pc))
            {
                if (tones.includes(up) && !scale.includes(up))
                    p = p + 1 == from ? composeStep(scale, p, -1) : p + 1;
                else if (tones.includes(down) && !scale.includes(down) && p - 1 != from)
                    p = p - 1;
            }
            pitches[k] = p;
        }
    });
    notes.forEach(([, kind, v], k) => kind == 'a' && (pitches[k] = (pitches[k + 1] ?? first) + v));
    return notes.map(([step, kind, , len, vel, pickup], k) => ({ step, len, vel, kind, pickup, pitch: pitches[k] }));
}

// a theme's line over a section's chords: notes [{ step, len, vel, pitch }]. Each cell is tried at several
// turns and octaves; the first time, the one sitting nearest the section's register; again, the one that
// begins nearest where it began before plus its rise
function arrangeLine(line, events, o)
{
    const notes = [], began = new Map;
    let prev = o.prev; // (where the line before left off, if it was just now)
    for (const { cell, at, rise, gain } of line)
    {
        const from = at*o.barSteps, chordAt = step => arrangeChordAt(events, from + step).tones;
        const id = cell.id == 'w' ? cell : cell.id + cell.role, before = began.get(id), target = o.center + rise;
        let best = null;
        for (const turn of cell.role == 'cadence' ? [0] : [0, 1, -1, 2])
            for (const want of [target - 12, target - 7, target - 4, target, target + 4, target + 8])
            {
                const made = arrangeCell(cell, chordAt, o.scale, want, turn), ps = made.map(x => x.pitch);
                if (!ps.length || ps.some(p => !Number.isFinite(p)))
                    continue;
                const lo = Math.min(...ps), hi = Math.max(...ps), mean = ps.reduce((t, p) => t + p, 0)/ps.length;
                let cost = 4*Math.max(0, hi - o.window[1]) + 4*Math.max(0, o.window[0] - lo) + (turn ? .9 + .5*(Math.abs(turn) - 1) : 0);
                cost += before === undefined ? 1.2*Math.abs(mean - target) : 1.5*Math.abs(ps[0] - (before + rise)) + .35*Math.abs(mean - target);
                prev !== undefined && (cost += (at % 8 ? .8 : .45)*Math.max(0, Math.abs(ps[0] - prev) - 5) + 3*Math.max(0, Math.abs(ps[0] - prev) - 12));
                cell.role == 'cadence' && ps.length > 1 && (cost += 1.2*Math.max(0, Math.abs(ps[ps.length - 1] - ps[ps.length - 2]) - 4));
                (!best || cost < best[0]) && (best = [cost, made]);
            }
        if (!best)
            continue;
        const made = best[1];
        // (a cadence falls into place by the nearest way)
        if (cell.role == 'cadence' && made.length > 1)
        {
            const x = made[made.length - 1], y = made[made.length - 2];
            while (x.pitch - y.pitch > 6) x.pitch -= 12;
            while (y.pitch - x.pitch > 6) x.pitch += 12;
        }
        if (o.close !== undefined && cell.role == 'cadence' && from + cell.notes.length && at >= o.steps/o.barSteps - 2)
        {
            const x = made[made.length - 1], y = made[made.length - 2];
            x.pitch = composeNearest(o.close, y ? y.pitch : x.pitch);
            x.len = Math.max(x.len, Math.min(6, o.steps - from - x.step)); // (home is stayed on)
        }
        // (a peak's cadence that sank under it: its last notes an octave up, from where that makes the smallest leap)
        if (o.land !== undefined && cell.role == 'cadence' && made.length > 2 && made[made.length - 1].pitch < target - o.land)
        {
            let cut = null;
            for (let j = 1; j < made.length; ++j)
            {
                const up = made[j].pitch + 12 - made[j - 1].pitch, cost = Math.abs(up) + (up ? 0 : 2) + (j == made.length - 1 ? 1 : 0);
                Math.max(...made.slice(j).map(x => x.pitch + 12)) <= o.window[1] && Math.abs(up) <= 8 && (!cut || cost < cut[0]) && (cut = [cost, j]);
            }
            if (cut)
                made.slice(cut[1]).forEach(x => x.pitch += 12);
        }
        before === undefined && began.set(id, made[0].pitch - rise);
        for (const x of made)
        {
            const step = from + x.step, len = Math.min(x.len, o.steps - step);
            if (len <= 0)
                continue;
            // (an approach stays in the scale unless its chord has the note: a band's line is diatonic)
            let pitch = x.pitch;
            if (x.kind == 'a' && !o.scale.includes(arrangeMod(pitch, 12)) && !chordAt(x.step).includes(arrangeMod(pitch, 12)))
                pitch = harmonySemitone(o.scale, composeDegree(o.scale, pitch)[0]);
            notes.push({ step, len, vel: +Math.min(1, x.vel*gain).toFixed(2), pitch, seam: x == made[0], pickup: x.pickup });
        }
        prev = made[made.length - 1].pitch;
    }
    notes.sort((a, b) => a.step - b.step);
    // one note at a time
    notes.forEach((x, k) => { const y = notes[k + 1]; y && x.step + x.len > y.step && (x.len = Math.max(1, y.step - x.step)); });
    const folded = new Set;
    for (const x of notes)
    {
        while (x.pitch > o.window[1]) x.pitch -= 12, folded.add(x);
        while (x.pitch < o.window[0]) x.pitch += 12, folded.add(x);
    }
    // (the neighbour of a folded note goes with it where it would be left hanging an octave away)
    for (let pass = 0; pass < 3 && folded.size; ++pass)
        notes.forEach((x, k) =>
        {
            const near = [notes[k - 1], notes[k + 1]].filter(y => y && Math.abs(y.step - x.step) <= o.barSteps);
            if (folded.has(x) || !near.some(y => folded.has(y)))
                return;
            const cost = p => near.reduce((t, y) => t + Math.abs(p - y.pitch), 0);
            const best = [x.pitch - 12, x.pitch + 12].filter(p => p >= o.window[0] && p <= o.window[1]).sort((p, q) => cost(p) - cost(q))[0];
            best !== undefined && cost(best) < cost(x.pitch) - 4 && (x.pitch = best, folded.add(x));
        });
    notes.forEach((x, k) => { const y = notes[k - 1]; if (!y) return; const d = x.pitch - y.pitch, was = x.pitch; d > 12 && x.pitch - 12 >= o.window[0] && (x.pitch -= 12), d < -12 && x.pitch + 12 <= o.window[1] && (x.pitch += 12); x.folded = x.pitch != was; });
    o.smooth && arrangeSeams(notes, o);
    // (a pickup that would miss what it leads to: the two steps just under or over that, from the nearer side)
    for (let k = 2; k + 1 < notes.length; ++k)
    {
        const [w, a, b, y] = notes.slice(k - 2, k + 2);
        if (!a.pickup || !b.pickup || y.pickup || y.step - b.step > o.barSteps || Math.abs(y.pitch - b.pitch) <= 4)
            continue;
        const pair = [-1, 1].map(up => { const q = composeStep(o.scale, y.pitch, up); return [composeStep(o.scale, q, up), q]; })
            .filter(x => x.every(q => q >= o.window[0] && q <= o.window[1]) && Math.abs(x[0] - w.pitch) <= 9).sort((x, z) => Math.abs(x[0] - w.pitch) - Math.abs(z[0] - w.pitch))[0];
        pair && ([a.pitch, b.pitch] = pair);
    }
    const sung = arrangeSettle(notes.filter((x, k) => !k || x.step != notes[k - 1].step), events, o), joined = [];
    sung.forEach((x, k) =>
    {
        const y = sung[k + 1], gap = y && y.pitch - x.pitch, leap = Math.abs(gap);
        joined.push(x);
        if (!y || leap < 3 || leap > 9 || x.len < 4 || y.step - x.step - x.len > 0 || y.len < 2 && leap > 4)
            return;
        // a third: the note between; wider: the scale step before the target, from inside the leap
        const up = Math.sign(gap), p = composeStep(o.scale, y.pitch, -up), from = y.step - 2;
        if (p == x.pitch || Math.abs(p - y.pitch) > 2 || !o.join || (c => (c.pad || c.tones).some(t => arrangeSemi(p, t)))(arrangeChordAt(events, from)))
            return;
        x.len -= 2;
        joined.push({ step: from, len: 2, vel: +(x.vel*.78).toFixed(2), pitch: p });
    });
    // (a section's last short note is a tone of its chord, not a step left hanging at the join)
    const last = joined[joined.length - 1], tones = last && arrangeChordAt(events, last.step).tones;
    if (o.join && last && last.len < 4 && last.step + last.len > o.steps - 4 && !tones.includes(arrangeMod(last.pitch, 12)))
    {
        const to = [-1, 1, -2, 2].map(k => last.pitch + k).find(p => tones.includes(arrangeMod(p, 12)) && p >= o.window[0] && p <= o.window[1]);
        to !== undefined && (last.pitch = to);
    }
    return joined;
}

// where two cells meet, or an octave was folded, a seventh (or more than an octave) is sung by no one: the few
// notes on one side of it move an octave together, if that leaves fewer such leaps
const arrangeTear = d => (d = Math.abs(d)) == 10 || d == 11 || d > 12;
function arrangeSeams(notes, o)
{
    for (let k = 1; k < notes.length; ++k)
    {
        if (!arrangeTear(notes[k].pitch - notes[k - 1].pitch) || ![notes[k - 1], notes[k]].some(x => x.folded || x.seam))
            continue;
        const price = () =>
        {
            let t = 0;
            for (let j = Math.max(1, k - 6); j <= Math.min(notes.length - 1, k + 6); ++j)
            {
                const d = notes[j].pitch - notes[j - 1].pitch;
                t += (arrangeTear(d) ? 8 : 0) + Math.max(0, Math.abs(d) - 7);
            }
            return t;
        };
        const before = price();
        let best = null;
        for (const by of [12, -12])
            for (let n = 1; n <= 5; ++n)
                for (const run of [notes.slice(k, k + n), notes.slice(Math.max(0, k - n), k)])
                {
                    run.forEach(x => x.pitch += by);
                    // (a tear mended by sinking the tune out of its register is no mend)
                    const cost = price() + .4*n + run.reduce((t, x) => t + Math.max(0, Math.abs(x.pitch - o.center) - 10), 0);
                    run.every(x => x.pitch >= o.window[0] && x.pitch <= o.window[1]) && cost < before - 5 && (!best || cost < best[0]) && (best = [cost, run, by]);
                    run.forEach(x => x.pitch -= by);
                }
        best && best[1].forEach(x => x.pitch += best[2]);
    }
}

// what is wrong with a line that no taste is needed to hear: a count of faults
function arrangeFaults(notes, o)
{
    let faults = 0, run = 1, last = null, free = 0;
    const pitches = notes.map(x => x.pitch);
    if (notes.length < 2)
        return 0;
    for (let k = 1; k < notes.length; ++k)
    {
        const leap = Math.abs(pitches[k] - pitches[k - 1]);
        leap > 12 && ++faults;
        leap > 9 && notes[k].step - notes[k - 1].step > 6 && ++faults; // (a leap over a gap is a tear)
        run = pitches[k] == pitches[k - 1] ? run + 1 : 1;
        run == 6 && ++faults;
    }
    Math.max(...pitches) - Math.min(...pitches) > 22 && ++faults;
    return faults;
}

// A CORE'S TUNE as the section sings it (overnight 7). The written 8 bars, moved by octaves to sit around
// centre and inside the window (the verse and the chorus each, so the chorus stays above). A longer section
// sings it again; a shorter one its first bars and then its last two (its cadence). The verse in an A section,
// the chorus in a peak, the bridge in a bridge if the core has one; null where the section's work is another
// (a build's fragments, a break's thin line: the theme's operations, from the same tune's cells).
function arrangeCoreLine(core, progs, s, bars, barSteps, centre, window, verseCentre = centre, vary = null)
{
    // (overnight 7: the critics heard a second verse that was the first, note for note: the tune as written where it is
    // stated, its verse and its chorus; a second verse's answer and a sequence are the theme's operations on the same
    // tune's cells. Overnight 8's critics heard recaps sing the verse's cells and never the chorus: a recap and an
    // ornamented chorus sing the core's chorus, varied as a second time (round 2's critics heard the last chorus copy the
    // first: vary: (tune, chords) -> a second time's tune))
    const literal = { state: 'verse', lift: 'chorus', liftOrn: 'chorus', recap: 'chorus' }[s.op];
    const sheet = s.kind == 'bridge' && progs.bridge ? progs.bridge : literal && s.letter != 'C' ? core[literal] : null;
    // (only where the tune's bars and the harmony's line up: eight bars and their multiples, six and ten, which both cut
    // the same way; twelve and a time-cut four are the theme's operations on the core's cells: the final review. Ten
    // came in overnight 8: Lo-fi's verses are ten bars in many songs, and the core went unsung in them)
    if (!sheet || !(bars % 8 == 0 || bars == 6 || bars == 10))
        return null;
    const total = 8*barSteps, tune = sheet.tune.filter(x => x[0] < total);
    // (the verse and the chorus move together, by the verse's own octave, so the chorus stays above the verse as its
    // author wrote it: overnight 7, the critics heard choruses below their verses)
    const pair = sheet == core.verse || sheet == core.chorus, both = pair ? core.verse.tune.concat(core.chorus.tune).filter(x => x[0] < total) : tune;
    const vs = (pair ? core.verse.tune : tune).map(x => x[1]).sort((a, b) => a - b), ps = both.map(x => x[1]).sort((a, b) => a - b), mid = vs[vs.length >> 1] ?? 0;
    let shift = 12*Math.round(((pair ? verseCentre : centre) - mid)/12);
    while (ps.length && ps[ps.length - 1] + shift > window[1] && ps[0] + shift - 12 >= window[0] - 3) shift -= 12;
    while (ps.length && ps[0] + shift < window[0] && ps[ps.length - 1] + shift + 12 <= window[1] + 3) shift += 12;
    // (the finale says its chorus an octave up if it has the room)
    s.finale && ps.length && ps[ps.length - 1] + shift + 12 <= window[1] && mid + shift + 12 - centre <= 7 && (shift += 12);
    const at = (x, from) => ({ step: from + x[0], len: x[2], vel: x[3] ?? .8, pitch: x[1] + shift });
    const out = [], lengthOf = sheet.chords ? sheet.chords.length : 8;
    // (a second time, where the tune comes round again unlifted: the 8 bars again, the ten-bar tag, an ornamented chorus;
    // where the first pass was already the varied one, a recap's or an ornamented chorus's, the second is another: moved
    // notes and a breath, no added passing notes)
    const again = vary && sheet.chords ? vary(tune, sheet.chords).filter(x => x[0] < total) : tune, first = s.op == 'liftOrn' || s.op == 'recap' ? again : tune;
    const second = first === again && vary && sheet.chords ? vary(tune, sheet.chords, 1).filter(x => x[0] < total) : again;
    if (bars >= 8)
    {
        // (round 2's critics heard a 16-bar chorus sing its 8 bars twice, unchanged: the second time goes up an octave where
        // the window has room)
        const up = ps.length && ps[ps.length - 1] + shift + 12 <= window[1] ? 12 : 0;
        for (let from = 0; from < Math.floor(bars/8)*8*barSteps; from += total)
            (!from ? first : s.peak && up ? tune : second).forEach(x => out.push({ ...at(x, from), pitch: at(x, from).pitch + (from && s.peak ? up : 0) }));
        // (ten bars: the harmony says the last two again, or, where those are one chord, the one before them and then the
        // last; the tune says the same bars again, a tag)
        if (bars == 10)
        {
            const prog = sheet == core.verse ? progs.A : sheet == core.chorus ? progs.B : null, rootOf = k => prog[k].map(e => e[1].root).join();
            const still = prog && prog.length >= 8 && rootOf(6) == rootOf(7) ? [5, 4].find(k => rootOf(k) != rootOf(7)) : undefined;
            [still ?? 6, 7].forEach((src, k) => again.filter(x => x[0] >= src*barSteps && x[0] < (src + 1)*barSteps)
                .forEach(x => out.push(at([x[0] + (8 + k - src)*barSteps, ...x.slice(1)], 0))));
        }
    }
    else
    {
        // the first bars, then the last two
        const keep = Math.max(0, bars - 2);
        tune.filter(x => x[0] < keep*barSteps).forEach(x => out.push(at(x, 0)));
        tune.filter(x => x[0] >= (lengthOf - 2)*barSteps).forEach(x => out.push(at([x[0] - (lengthOf - 2 - keep)*barSteps, ...x.slice(1)], 0)));
    }
    out.forEach((x, k) => { const y = out[k + 1]; y && x.step + x.len > y.step && (x.len = Math.max(1, y.step - x.step)); x.len = Math.min(x.len, bars*barSteps - x.step); });
    // (the verse's chorus where it will sing, for the tune's floor: a verse is not lifted over its own chorus)
    const kept = out.filter(x => x.step < bars*barSteps && x.len > 0);
    sheet == core.verse && core.chorus.tune.length && (kept.chorusTop = Math.max(...core.chorus.tune.map(x => x[1])) + shift);
    return kept;
}

// a core's theme: its own tune cut into the two-bar cells the operations know (a hook, an answer, a lift, a
// cadence): a note on a tone of its chord is that tone ('c'), any other a step from the last ('s')
function arrangeCoreTheme(core, progs, harm, meter, rng)
{
    const bar = meter*4, n = harm.length;
    const cell = (sheet, prog, from, role) =>
    {
        const notes = sheet.tune.filter(x => x[0] >= from*bar && x[0] < (from + 2)*bar);
        let prev = null;
        const out = notes.map(([step, pitch, len, vel]) =>
        {
            const b = prog[Math.min(prog.length - 1, Math.floor(step/bar))], ev = b.filter(e => e[0] <= step % bar).pop() || b[0], tones = ev[1].tones;
            const k = tones.indexOf(arrangeMod(pitch, 12)), deg = composeDegree(harm, pitch)[0];
            const note = k >= 0 ? [step - from*bar, 'c', k + (pitch - composeNearest(tones[k], 6) >= 6 ? 4 : 0), Math.min(len, 2*bar - (step - from*bar)), vel ?? .8] :
                [step - from*bar, 's', prev === null ? 0 : deg - prev, Math.min(len, 2*bar - (step - from*bar)), vel ?? .8];
            prev = deg;
            return note;
        });
        out.length && out[0][1] == 's' && (out[0][1] = 'c', out[0][2] = 0);
        return { id: 'core:' + core.id + ':' + role, meter, role, notes: out };
    };
    const hook = cell(core.verse, progs.A, 0, 'hook');
    return { id: core.id, hook, answer: cell(core.verse, progs.A, 2, 'answer'), lift: cell(core.chorus, progs.B, 0, 'lift'), cadence: cell(core.verse, progs.A, 6, 'cadence'),
        cadenceB: cell(core.chorus, progs.B, 6, 'cadence'), plan: musicInt(rng, 4), planB: musicInt(rng, 3), shape: 0, pickup: 0, finale: musicInt(rng, 2), ornamentSeed: 1 + musicInt(rng, 1e6) };
}

// the chords' pitches (from the tonic) for each event, led smoothly inside [lo, hi] of absolute
// pitch less the key: spread ('open') or close, nothing a second apart below C4 on a held voice
function arrangeVoice(events, o)
{
    const { lo, hi, voicing, held, base, scale } = o;
    let prev = null;
    const cache = new Map;
    return events.map((e, k0) =>
    {
        const c = e.chord, avoid = o.avoid && o.avoid[k0] && o.avoid[k0].join();
        let pcs = c.padPcs;
        pcs.length > 4 && (pcs = pcs.filter(q => q != c.tones[2]));
        pcs.length > 3 && c.omitFifth !== undefined && (pcs = pcs.filter(q => q != c.omitFifth));
        pcs.length > 3 && !held && o.rootless && (pcs = pcs.filter(q => q != c.root));
        // (a held pad keeps its root; its fifth goes instead, so a four-note chord and a tune are not five pitch classes: overnight 7)
        pcs.length > 3 && held && o.rootless && (pcs = pcs.filter(q => q != c.tones[2]));
        // (and, still four, its ninth: root, third and seventh, the shell a tune sings over)
        pcs.length > 3 && held && o.rootless && (pcs = pcs.slice(0, 3));
        let best = null;
        // (overnight 11: o.shift moves the voicing's centre, o.flip prefers the other shape: a return voiced anew)
        const mid = (lo + hi)/2 + (o.shift || 0), ceil = o.ceilAt ? o.ceilAt(e) : undefined, open = (voicing == 'open' || held) != !!o.flip; // (overnight 7: a minor third under the tune's lowest note over the chord)
        for (let bottom = lo; bottom <= hi; ++bottom)
        {
            const at = pcs.indexOf(arrangeMod(bottom, 12));
            if (at < 0)
                continue;
            for (const shape of open ? ['open', 'close'] : ['close', 'open'])
            {
                const rest = pcs.slice(at + 1).concat(pcs.slice(0, at)), list = [bottom];
                let p = bottom;
                const sorted = rest.map(q => arrangeMod(q - bottom, 12) || 12).sort((a, b) => a - b);
                sorted.forEach((iv, k) => list.push(bottom + iv + (shape == 'open' && k == 0 && sorted.length > 1 ? 12 : 0)));
                list.sort((a, b) => a - b);
                if (list[list.length - 1] > hi)
                    continue;
                let cost = 0;
                for (let k = 1; k < list.length; ++k)
                {
                    const gap = list[k] - list[k - 1];
                    gap <= 2 && list[k - 1] + base < 3 && (cost += held ? 1000 : 120); // (muddy)
                    gap < 2 && (cost += 12);
                    for (let j = 0; j < k; ++j)
                        (list[k] - list[j]) % 12 == 1 && (cost += 40); // (a minor ninth)
                }
                // (a voice-leading cost: each voice's move, the top line by step most of all)
                if (prev)
                {
                    cost += list.reduce((s, q) => s + Math.min(...prev.map(r => Math.abs(q - r))), 0);
                    const top = Math.abs(list[list.length - 1] - prev[prev.length - 1]);
                    cost += top > 4 ? 2*(top - 4) : top == 0 ? .5 : 0;
                }
                cost += .35*Math.abs(list.reduce((s, q) => s + q, 0)/list.length - mid) + (shape == 'open' == open ? 0 : 1.5);
                c.root == arrangeMod(list[0], 12) && (cost -= .5);
                ceil !== undefined && list[list.length - 1] > ceil && (cost += 25*(list[list.length - 1] - ceil));
                avoid !== undefined && list.join() == avoid && (cost += 8); // (overnight 11: o.avoid, the voicings a return moves off)
                // (and never lower than those near the bass's register: a low third against it is mud)
                avoid !== undefined && list[0] < o.avoid[k0][0] && list[0] + base < -4 && (cost += 60);
                (!best || cost < best[0]) && (best = [cost, list]);
            }
        }
        // (no voicing fits: the triad wherever it falls, from the bottom)
        const list = best && best[0] < 900 ? best[1] : c.tones.slice(0, 3).map(q => lo + arrangeMod(q - lo, 12)).sort((a, b) => a - b).filter((q, k, all) => !k || q - all[k - 1] > 2 || all[k - 1] + base >= 3);
        prev = list;
        return { ...e, list };
    });
}

// counter-lines. role: 'answer' in the lead's gaps; 'arp' a broken chord; 'line' a slow inner line of
// the chords' thirds and sevenths; 'harmony' under the lead; 'double' an octave from it; 'pedal' an ostinato
function arrangeCounter(role, rng, o, events, lead)
{
    const { steps, barSteps, center, window, scale } = o, notes = [];
    const near = (pc, target) => composeNearest(pc, target);
    const rubs = (c, t) => c.omitFifth === arrangeMod(t, 12) || // (overnight 8: the fifth the pad gave up under the tune's colour)
        o.wander && ((c.pad || []).includes(arrangeMod(t - 1, 12)) || // (a root over the pad's own major seventh)
        c.pad && !c.pad.includes(t) && arrangeMod(c.root - t, 12) == 1); // (or the major seventh the pad gave up)
    const put = (step, len, pitch, vel) =>
    {
        while (pitch > window[1]) pitch -= 12;
        while (pitch < window[0]) pitch += 12;
        step < steps && notes.push({ step, len: Math.min(len, steps - step), vel: +vel.toFixed(2), pitch });
    };
    // (a figure moves by octaves as one, so the window keeps its shape)
    const putAll = list =>
    {
        const lo = Math.min(...list.map(x => x[2])), hi = Math.max(...list.map(x => x[2]));
        const by = [0, -12, 12, -24, 24].find(k => lo + k >= window[0] && hi + k <= window[1]) ?? 0;
        list.forEach(([step, len, pitch, vel]) => put(step, len, pitch + by, vel));
        return list[list.length - 1][2] + by;
    };
    if (role == 'answer')
    {
        const busy = new Uint8Array(steps);
        for (const x of lead)
            for (let j = -1; j < Math.min(x.len, 5) && x.step + j < steps; ++j)
                x.step + j >= 0 && (busy[x.step + j] = 1);
        // the reply's shape is one shape all song: so the two parts are two people, not noise
        const shape = musicPick(rng, [[0, 1, 2], [2, 1, 0], [0, 2, 1], [1, 2, 4], [2, 0], [0, 1, 0]]), rhythm = musicPick(rng, [[0, 2, 4], [0, 3, 6], [0, 1, 4], [0, 4, 6]]);
        let prev = center, quiet = 0;
        for (let s = 0; s < steps;)
        {
            if (busy[s] || s % 2)
            {
                ++s;
                continue;
            }
            let run = 0;
            while (s + run < steps && !busy[s + run] && run < 2*barSteps) ++run;
            if (run >= 5)
            {
                const c = arrangeChordAt(events, s), said = lead.filter(x => x.step < s && x.step >= s - 2*barSteps).slice(-3);
                if (said.length == 3 && said[2].step - said[0].step <= run - 3 && new Set(said.map(x => x.pitch)).size > 1)
                {
                    const deg = p => composeDegree(scale, p)[0], by = deg(near(c.tones[2] ?? c.root, prev)) - deg(said[0].pitch);
                    prev = putAll(said.map(x => [s + x.step - said[0].step, Math.min(x.len, 4), harmonySemitone(scale, deg(x.pitch) + by), .62]));
                    s += run;
                    continue;
                }
                const base = near(c.tones[shape[0] % 3], prev), figure = [];
                shape.forEach((k, j) =>
                {
                    const at = s + (rhythm[j] ?? 6);
                    if (at >= s + run || at >= steps)
                        return;
                    const here = arrangeChordAt(events, at), q = near(here.tones[k % Math.min(3, here.tones.length)], base + [0, 4, 7, 10, 12][k]);
                    figure.push([at, Math.max(2, Math.min(j == shape.length - 1 ? 6 : (rhythm[j + 1] ?? 8) - rhythm[j], s + run - at)), q, .6 + .12*(j == 0)]);
                });
                figure.length && (prev = putAll(figure));
                s += Math.max(run, 1);
            }
            else
                s += Math.max(1, run);
        }
        // (a lead with no room in it: no reply worth the name; the slow inner line instead)
        if (notes.length < steps/barSteps*(o.want ?? .8))
            return o.took = o.instead || 'line', arrangeCounter(o.took, rng, o, events, lead);
        return arrangeSettle(notes, events, o);
    }
    if (role == 'relay')
    {
        for (let at = 0; at + 2 <= steps/barSteps; at += 2)
            if (lead.filter(x => x.step >= at*barSteps && x.step < (at + 2)*barSteps).length < 2)
                arrangeLine([{ cell: o.theme.hook, at: 0, rise: 0, gain: .85 }], events.map(e => ({ ...e, at: e.at - at*barSteps })), { ...o, steps: 2*barSteps, window, center }).forEach(x => notes.push({ ...x, step: x.step + at*barSteps }));
        return notes.length ? notes : arrangeCounter('line', rng, o, events, lead);
    }
    if (role == 'harmony')
    {
        // a third or a sixth under the lead's longer notes, always a tone of the chord
        lead.length && (window[1] = Math.max(window[1], Math.max(...lead.map(x => x.pitch)) - 3));
        for (const x of lead)
        {
            if (x.len < 2)
                continue;
            const c = arrangeChordAt(events, x.step);
            if (!c.tones.includes(arrangeMod(x.pitch, 12)))
            {
                x.len >= 2 && put(x.step, x.len, composeStep(scale, x.pitch, -2) + (o.up || 0), x.vel*.78);
                continue;
            }
            const under = c.tones.filter(t => !rubs(c, t)).map(t => near(t, x.pitch - 5)).filter(p => x.pitch - p >= 3 && x.pitch - p <= 9).sort((a, b) => b - a);
            under.length && put(x.step, x.len, under[0] + (o.up || 0), x.vel*.82);
        }
        return arrangeSettle(notes, events, o);
    }
    if (role == 'double')
    {
        const up = center > 12 ? -12 : 12;
        lead.forEach(x => put(x.step, x.len, x.pitch + (o.doubleAt ?? up), x.vel*.75));
        return notes;
    }
    if (role == 'line')
    {
        // guide tones: the nearest third or seventh (or fifth) of each chord, a note a chord (or two)
        let prev = center;
        const merged = events.filter((e, k) => !k || e.chord != events[k - 1].chord);
        merged.forEach((e, k) =>
        {
            const end = merged[k + 1] ? merged[k + 1].at : steps, len = end - e.at, c = e.chord;
            const free = p => !(e.list || []).some(q => Math.abs(q + (o.padShift || 0) - p) == 1);
            const options = [c.tones[1], c.tones[3] ?? c.tones[2], c.tones[0]].filter(t => t !== undefined && !rubs(c, t)).map(t => near(t, prev)).flatMap(p => o.wander ? [p, p - 12] : [p]).filter(p => p >= window[0] && p <= window[1] && free(p));
            const sung = lead.find(x => x.step <= e.at && e.at < x.step + x.len);
            const shift = o.wander ? o.leadShift || 0 : 0; // (the lead as this voice writes it: the two may stand octaves apart)
            const price = p => (lead.some(x => x.step < end && x.step + x.len > e.at && x.len >= (o.wander ? 2 : 4) && p > x.pitch + shift - 2) ? 14 : 0) + (Math.abs(p - prev) || 2.5) + (sung && sung.pitch + shift == p ? 6 : 0) + 2*Math.max(0, Math.abs(p - prev) - 4);
            const go = options.sort((a, b) => price(a) - price(b))[0] ?? near(c.tones[0], center);
            // (a long chord moves inside itself: up to the next tone and on)
            if (len >= barSteps && !o.held && rng() < .55)
            {
                const other = c.tones.filter(t => !rubs(c, t)).map(t => near(t, go + 3)).filter(p => p != go && Math.abs(p - go) <= 5 && p >= window[0] && p <= window[1] && free(p)).sort((a, b) => Math.abs(a - go) - Math.abs(b - go))[0] ?? go;
                const cut = len - (barSteps >> 1);
                other == go ? put(e.at, len, go, .66) : (put(e.at, cut, go, .66), put(e.at + cut, len - cut, other, .62)), prev = other;
            }
            else
                put(e.at, len, go, .66), prev = go;
        });
        if (o.struck)
        {
            const figure = musicPick(rng, [[0, 6, 10], [0, 4, 10], [2, 6, 12], [0, 7]]);
            if (o.wander)
            {
                // (a plucked line is a phrase, not one note tapped: out to a near tone of the chord and back, the
                // other way and in another rhythm every other time; never over the tune)
                const other = musicPick(rng, [[0, 3, 6, 10], [0, 4, 7, 12], [2, 4, 8, 11], [0, 6, 8, 14]]);
                return notes.flatMap((x, k) => (k % 2 ? other : figure).filter(s => s < x.len).map((s, j) =>
                {
                    const at = x.step + s, over = lead.find(y => y.step <= at && at < y.step + y.len), cap = over ? over.pitch + (o.leadShift || 0) - 2 : 99;
                    const go = arrangeChordAt(events, at).tones.slice(0, 3).map(t => near(t, x.pitch + (k % 2 ? -3 : 3))).filter(p => p != x.pitch && Math.abs(p - x.pitch) <= 7 && p >= window[0] && p <= window[1] && p <= cap)
                        .sort((a, b) => Math.abs(a - x.pitch) - Math.abs(b - x.pitch))[0];
                    const under = arrangeChordAt(events, at).tones.slice(0, 3).map(t => near(t, cap - 5)).filter(p => p <= cap && p >= window[0]).sort((a, b) => b - a)[0];
                    return { ...x, step: at, len: Math.min(3, x.len - s), vel: +(x.vel*(j ? .74 : 1)).toFixed(2), pitch: j % 2 && go !== undefined ? go : x.pitch <= cap ? x.pitch : under };
                })).filter(x => x.pitch !== undefined);
            }
            return notes.flatMap(x => figure.filter(s => s < x.len).map((s, j) => ({ ...x, step: x.step + s, len: Math.min(3, x.len - s), vel: +(x.vel*(j ? .74 : 1)).toFixed(2) })));
        }
        return notes;
    }
    if (role == 'pedal')
    {
        // an ostinato of two tones, the rhythm its identity; it bends only where a chord will not have it
        const hit = new Set((o.hook || []).map(x => x % barSteps)), own = [...Array(barSteps >> 1).keys()].map(x => 2*x).filter(x => !hit.has(x) && !hit.has(x + 1)).slice(0, 5), beats = own.length >= 3 && own.length <= 6 ? own : musicPick(rng, barSteps == 12 ? [[0, 4, 8], [0, 6, 10]] : [[0, 3, 6, 10, 12], [0, 2, 6, 8, 14], [2, 6, 10, 14], [0, 6, 12]]), pair = rng() < .5 ? [0, 7] : [7, 12];
        let last = near(pair[0] % 12, center);
        for (let b = 0; b*barSteps < steps; ++b)
            beats.forEach((s, j) =>
            {
                const at = b*barSteps + s, c = arrangeChordAt(events, at);
                let q = near(pair[j && j == beats.length - 1 ? 1 : 0] % 12, center);
                // (held against every chord it does not rub with; else the chord's nearest tone to where it was)
                (c.pad || c.tones).some(x => arrangeSemi(q, x)) && (q = c.tones.map(x => near(x, last)).sort((x, y) => Math.abs(x - last) - Math.abs(y - last))[0]);
                // (and under the tune: where that is lower, the nearest free tone below it)
                const over = o.led && lead.find(x => x.step <= at && at < x.step + x.len), cap = over ? over.pitch + (o.leadShift || 0) - 2 : 99;
                if (q > cap)
                {
                    const free = c.tones.slice(0, 3).flatMap(x => [near(x, q), near(x, q) - 12]).concat(q - 12).filter(p => p <= cap && p >= window[0] && !(c.pad || c.tones).some(x => arrangeSemi(p, x)));
                    if (!free.length)
                        return;
                    q = free.sort((x, y) => Math.abs(x - last) - Math.abs(y - last))[0];
                }
                last = q;
                b % 4 == 3 && j > beats.length/2 || put(at, 2, q, j ? .55 : .68);
            });
        return notes;
    }
    // 'arp'
    const every = o.arpEvery || 2, orders = [[0, 1, 2, 3], [0, 2, 1, 2], [3, 2, 1, 0], [0, 1, 2, 1], [0, 2, 3, 1], [0, 3, 1, 2]];
    o.breathe = rng() < .6;
    const order = musicPick(rng, orders), second = musicPick(rng, orders), gap = rng() < .45 ? musicInt(rng, 4) + 4 : -1;
    for (let s = 0, k = 0; s < steps; s += every, ++k)
    {
        const bar = Math.floor(s/barSteps), c = arrangeChordAt(events, s), use = bar % 4 == 3 ? second : order;
        if (gap >= 0 && s/every % 8 == gap)
            continue;
        if (bar % 4 == 3 && s % barSteps >= barSteps - 4 && o.breathe)
            continue;
        // (under the tune by INVERSION, half a bar at a time: one shape in one place, no note flung an octave from the rest;
        // a root that rubs goes down to the seventh, but a fifth the pad gave up stays: lowered it would be a flat fifth)
        const span = s - s % 8, v = (o.turn ? order : use)[(k + (bar >> 2)) % 4], tones = c.tones.slice(0, 3).map(t => near(rubs(c, t) && c.omitFifth !== arrangeMod(t, 12) ? t - 1 : t, center)).sort((a, b) => a - b);
        const cap = Math.min(99, ...lead.filter(x => x.step < span + 8 && x.step + x.len > span).map(x => x.pitch + (o.leadShift || 0) - 2));
        const dip = () => tones[tones.length - 1] - 12 >= window[0] - 5;
        while (tones[tones.length - 1] > cap && dip())
            tones.unshift(tones.pop() - 12);
        // (the fourth of the shape: the bottom an octave up; with no room over it, the top an octave down)
        const q = v < 3 ? tones[v % tones.length] : tones[0] + 12 <= cap ? tones[0] + 12 : dip() ? tones[tones.length - 1] - 12 : tones[1] ?? tones[0];
        const over = lead.find(x => x.step <= s && s < x.step + x.len);
        if (over && q > over.pitch + (o.leadShift || 0) - 2)
            continue;
        // (and swells and falls over four bars, as a hand does)
        const swell = o.led ? -.07*Math.cos(Math.PI*2*s/(4*barSteps)) : 0;
        notes.push({ step: s, len: every, pitch: q, vel: +((s % barSteps == 0 ? .74 : s % 4 == 0 ? .62 : .5) + swell).toFixed(2) });
    }
    return notes;
}

///////////////////////////////////////////////////////////////////////////////
// a song

let arrangeTrace = null; // the last song's plan, section by section (tests and tools read it)
const arrangeLast = () => arrangeTrace;

function arrangeBuild(t, d, pinned, band)
{
    const a = arrangeStyles[t.key];
    const scale = musicScales[d.scale] || musicScales.minor, n = scale.length, beats = d.beats, barSteps = beats*4, mode = scale[2] == 3 || scale[1] == 3 && n == 5 ? 'minor' : 'major';
    const o = { barSteps, beats, scale, scaleName: d.scale, mood: d.mood, keepDim: t.keepDim, soft: t.soft, twoFive: t.twoFive }; // (soft: no Neapolitan; twoFive: the jazz progressions)
    // (a pentatonic song's melody stays in its five notes; its chords are the seven-note scale's, with thirds. Overnight 7
    // measured the other way: chords from the five notes clash 0% against the parent's 0.9-1.5% (the corpus median song:
    // 5.1%), but the critics heard them as sus chords without thirds, vague, not gelling; the gate keeps these clean)
    const harmName = { minorPentatonic: 'minor', majorPentatonic: 'major' }[d.scale] || d.scale, harm = musicScales[harmName] || scale, hn = harm.length, ho = { ...o, scale: harm, scaleName: harmName };
    const isPeak = k => k == 'chorus' || k == 'drop';
    const own4 = !!t.wanderLines; // (seams sung, plucked lines that move, arpeggios led)
    const planSeed = d.planSeed || d.variationSeed || 1, pr = salt => musicSeeded((planSeed ^ salt) || 1);

    // ---- the instruments: the eight slots, a riser (8), a second voice (9), a texture (10), events (11, 12)
    const instruments = band.instruments;
    const absent = i => !instruments[i] || instruments[i].type == 'none';

    // ---- patterns: one a part a section, deduplicated by content
    const patterns = [], index = new Map;
    const add = (inst, bars, notes, fixed = false) =>
    {
        if (!notes.length || absent(inst))
            return -1;
        const pattern = { inst, bars, notes: notes.map(x => x.map(v => v || 0)) };
        fixed && (pattern.fixed = true);
        const key = JSON.stringify(pattern);
        index.has(key) || (index.set(key, patterns.length), patterns.push(pattern));
        return index.get(key);
    };
    // pitches (from the tonic) as the format's tuples
    // (an accidental is at most 2: across a wide step of a five-note scale it counts down from above)
    const tuple = x => { let [deg, acc] = composeDegree(scale, Math.round(x.pitch)); acc > 2 && (acc += harmonySemitone(scale, deg) - harmonySemitone(scale, deg + 1), ++deg); return acc ? [x.step, deg, Math.max(1, x.len), x.vel, acc] : [x.step, deg, Math.max(1, x.len), x.vel]; };

    // ---- harmony: A, B and C, eight bars each
    const crng = musicSeeded(d.chordSeed);
    const pickProg = role => { let p = arrangeProgression(crng, ho, role); for (let k = 0; k < 5 && t.chordHold == 2 && [0, 4].some(a => new Set(p.slice(a, a + 4).map(b => b[0][1].root)).size < 3); ++k) p = arrangeProgression(crng, ho, role); return p; };
    const progs = { A: pickProg('verse'), B: pickProg('chorus'), C: pickProg('bridge') };
    // A SONG CORE (overnight 7: library/cores-*.js): in about half the songs of a style that has them, a verse and a chorus
    // written together, tune and chords; its chords are the song's A and B, a bridge of the same mode its C. Chosen with
    // the chords (the chords' seed); whether its own tune is sung is the melody's (a reroll of the melody may write another
    // over the same chords). (overnight 8: matched on the harmony's mode, so a pentatonic song, whose chords are its
    // parent scale's, can draw its parent's cores)
    const coreR =musicSeeded((d.chordSeed ^ 0xC07E) || 1), cores = (typeof libraryCores != 'undefined' ? libraryCores : []).filter(c => c.style == t.key && c.meter == beats && c.mode == harmName && c.status != 'rejected');
    const drawnCore = cores.filter(c => c.role != 'bridge').length && coreR() < (arrangeStyles[t.key].coreShare ?? .5) ? musicPick(coreR, cores.filter(c => c.role != 'bridge')) : null;
    // (overnight 8, for the tools only: d.coreForce, 'off' or a core's id of the song's own mode and meter, sung, so a song
    // can be heard with and without a core, and two songs with the same one; never drawn, so no song has it)
    const written = d.coreForce == 'off' ? null : d.coreForce ? cores.find(c => c.id == d.coreForce && c.role != 'bridge') || drawnCore : drawnCore;
    // (overnight 8: the song's own version of it, its harmony varied by the chords' seed, its tune by the melody's: corevary.js)
    const core = written && typeof coreVary == 'function' ? coreVary(written, harm, d.chordSeed, d.melodySeed) : written;
    if (core)
    {
        const toBars = list => list.map(x => Array.isArray(x) ? [[0, arrangeChord(x[0], harm)], [barSteps >> 1, arrangeChord(x[1], harm)]] : [[0, arrangeChord(x, harm)]]);
        progs.A = toBars(core.verse.chords), progs.B = toBars(core.chorus.chords);
        const bridges = cores.filter(c => c.role == 'bridge');
        if (bridges.length)
        {
            const b = musicPick(coreR, bridges), chords = toBars(b.chords);
            progs.C = [...Array(8).keys()].map(k => chords[k % chords.length]), progs.bridge = b;
        }
    }
    const coreSung = core && (musicSeeded((d.melodySeed ^ 0xC07E) || 1)() < .85 || !!d.coreForce);
    const tonic = arrangeChord(hn == 7 && mode == 'minor' ? 'i' : hn == 7 ? 'I' : 0, harm);
    // (Ambient's slow harmony: four different chords, each two bars)
    if (t.chordHold == 2)
        for (const k in progs)
        {
            const id = c => c.tones.slice(0, 3).sort((x, y) => x - y).join() + '/' + c.bass, four = [];
            const pool = progs[k].map(b => b[0][1]).concat((hn == 7 ? (mode == 'minor' ? [0, 5, 3, 2, 6] : [0, 3, 5, 1, 4]) : [0, 1, 3, 4, 2]).map(x => arrangeChord(x, harm)));
            for (const c of pool)
                four.length < 8 && !four.slice(four.length >> 2 << 2).some(x => id(x) == id(c)) && (!four.length || id(four[four.length - 1]) != id(c)) && four.push(c);
            k != 'A' && four[0] && progs.A[0][0][1] && id(four[0]) == id(progs.A[0][0][1]) && four.push(four.shift());
            progs[k] = [...Array(8).keys()].map(i => [[0, four[i % four.length]]]);
        }
    // (a style whose harmony moves slowly holds each chord two bars)
    // the pads' tones: the voicing's colour over each chord, if it rubs with nothing in it
    const colour = c =>
    {
        // (a style of functional sevenths keeps a written one on the second and fifth degrees, or on a
        // chord that leads to another; elsewhere the plain triad: no lounge in a march)
        if (t.functionalSevenths && c.tones.length > 3 && !(c.degree == 1 || c.degree == 4) && !String(c.name).includes('/'))
            c.tones = c.tones.slice(0, 3);
        const pcs = c.tones.slice(0, 4), at = harm.indexOf(c.root);
        const can = q => q !== undefined && !pcs.includes(q) && !pcs.some(p => arrangeSemi(p, q));
        if (at >= 0 && hn == 7 && pcs.length == 3 && c.quality != 'dim')
        {
            const seventh = harm[(at + 6) % 7], ninth = harm[(at + 1) % 7];
            const functional = !t.functionalSevenths || c.degree == 1 || c.degree == 4;
            (d.voicing == 'seventh' || d.voicing == 'ninth') && functional && (arrangeMod(c.root - seventh, 12) == 2) && can(seventh) && pcs.push(seventh);
            // (a major seventh only where the style means it: lo-fi's, ambient's and drum and bass's own)
            (d.voicing == 'seventh' || d.voicing == 'ninth') && !t.functionalSevenths && pcs.length == 3 && t.majorSevenths && c.quality != 'min' && arrangeMod(c.root - seventh, 12) == 1 && pcs.push(seventh);
            (d.voicing == 'ninth' || d.voicing == 'sus') && pcs.length < 5 && arrangeMod(ninth - c.root, 12) == 2 && can(ninth) && pcs.push(ninth);
        }
        // (overnight 10: a style of written ninths, t.writtenNinths: a seventh chord as written takes the ninth too, a major
        // ninth over the root that rubs with nothing (a major or dominant ninth: a minor chord's ninth sits under its third))
        if (t.writtenNinths && at >= 0 && hn == 7 && pcs.length == 4 && d.voicing == 'ninth')
        {
            const ninth = harm[(at + 1) % 7];
            arrangeMod(ninth - c.root, 12) == 2 && can(ninth) && pcs.push(ninth);
        }
        // (five-note scales: the triad shape is their colour)
        c.padPcs = pcs, c.pad = pcs;
    };
    // a section's chords, as events over its bars; closing: its last bar home
    const slow = t.chordHold == 2; // (each chord held two bars: eight bars hear four of them, the next time round the other four)
    const harmonyOf = (letter, bars, from, closing, pivot, again = 0) =>
    {
        const prog = progs[letter] || progs.A, out = [];
        // (ten bars' tag says the last two again; where those are one chord, the one before them comes between)
        const rootOf = k => prog[k].map(e => e[1].root).join(), still = bars == 10 && rootOf(6) == rootOf(7) ? [5, 4].find(k => rootOf(k) != rootOf(7)) : undefined;
        for (let b = 0; b < bars; ++b)
        {
            // (odd lengths: ten bars say the last two again; six skip the fifth and sixth; twelve end on the second half)
            const at = slow ? (Math.floor((from + b)/2) + 4*(again % 2)) % 8 : bars == 10 && b == 8 && still !== undefined ? still : bars == 10 && b >= 8 ? b - 2 : bars == 6 && b >= 4 ? b + 2 : bars == 12 && b >= 8 ? b - 4 : (from + b) % 8;
            let bar = prog[at];
            slow && (bar = [bar[0]]);
            // (a progression heard again is not quite the same: its fifth bar, if home, is home's relative; its
            // second and sixth, the chord's third in the bass where that steps to the next bar)
            if (!slow && !closing && hn == 7 && !core && (again > 0 || b >= 8) && bar.length == 1)
            {
                const c = bar[0][1], next = prog[(at + 1) % 8][0][1], plain = c.tones.length == 3 && c.bass == c.root;
                if (at == 4 && c.degree == 0 && plain)
                {
                    const six = arrangeChord(5, harm);
                    arrangeMod(six.tones[2] - six.tones[0], 12) == 7 && (bar = [[0, six]]);
                }
                else if ((at == 1 || at == 5) && c.degree && plain && [1, 2, 10, 11].includes(arrangeMod(c.tones[1] - next.bass, 12)))
                    bar = [[0, { ...c, bass: c.tones[1] }]];
            }
            closing && b >= bars - (slow ? 2 : 1) && (bar = [[0, { ...tonic }]]);
            pivot !== undefined && b == bars - 1 && (bar = [[0, pivot]]);
            bar.forEach(([s, chord], k) => s < barSteps && out.push({ at: b*barSteps + s, chord: { ...chord } }));
        }
        // (a chord held over the bar line is one chord)
        for (let k = out.length - 1; k > 0; --k)
            slow && out[k].chord.root == out[k - 1].chord.root && out[k].chord.bass == out[k - 1].chord.bass && out[k].chord.name == out[k - 1].chord.name && out[k].chord.degree == out[k - 1].chord.degree && out.splice(k, 1);
        out.forEach((e, k) => (e.len = (out[k + 1] ? out[k + 1].at : bars*barSteps) - e.at, colour(e.chord)));
        return out;
    };

    // ---- the form, cut to fit the time limit
    const form = d.form.map(f => ({ ...f })), barSeconds = beats*60/d.bpm;
    // (long enough to travel, short enough to want again: about 2:35, the slow styles longer; the hard limit is the player's)
    const longEnough = t.longEnough || 155;
    while (form.reduce((s, f) => s + f.bars, 0)*barSeconds > longEnough)
    {
        const longest = form.reduce((x, y) => y.bars > x.bars ? y : x);
        if (longest.bars <= (form.reduce((s, f) => s + f.bars, 0)*barSeconds > 250 ? 4 : 8))
            break;
        longest.bars = longest.bars > 8 ? 8 : 4;
    }
    // (the last peak stays the longest)
    {
        const tops = form.filter(f => isPeak(f.kind)), end = tops[tops.length - 1];
        const longest = Math.max(...tops.map(f => f.bars)), total = form.reduce((s, f) => s + f.bars, 0);
        (total - end.bars + longest)*barSeconds <= longEnough ? end.bars = longest : tops.forEach(f => f.bars = Math.min(f.bars, end.bars));
    }
    const peaks = form.map((f, i) => isPeak(f.kind) ? i : -1).filter(i => i >= 0), lastPeak = peaks[peaks.length - 1], firstPeak = peaks[0];
    const first = form[0].kind == 'intro' && form.length > 1 ? 1 : 0;
    // (where the loop starts: after the first peak where the form opens on it, so a song is not heard twice opening on its chorus)
    const loopAt = isPeak(form[first].kind) && first == firstPeak && form.length > first + 2 ? first + 1 : first;

    // ---- the theme, redrawn only for faults no one has to judge
    const reg = { verse: 11, chorus: 16, lo: -3, hi: 29, ...(t.registers || {}) };
    const leadOct = absent(5) ? 0 : 12*(instruments[5].octave || 0);
    const lineFor = (theme, op, events, bars, centre, variant, oct = leadOct, more = {}) => arrangeLine(themeLine(theme, op, bars, variant), events,
        { ...o, steps: bars*barSteps, center: centre - d.key - oct, window: [reg.lo - d.key - oct, reg.hi - d.key - oct - (more.under || 0)], join: true, smooth: true, settleEighths: t.leadSettlesEighths, ...more });
    let theme = null, least = 99;
    if (core)
        theme = arrangeCoreTheme(core, progs, harm, beats, musicSeeded((d.melodySeed ^ 0x7E3) || 1));
    for (let k = 0; k < 16 && !theme; ++k)
    {
        const made = themeMake(musicSeeded((d.melodySeed + 7919*k) || 1), { style: t.key, meter: beats, mode });
        const test = arrangeFaults(lineFor(made, 'state', harmonyOf('A', 8, 0), 8, reg.verse, 0), o) + arrangeFaults(lineFor(made, 'lift', harmonyOf('B', 8, 0), 8, reg.chorus, 0), o);
        test < least && (theme = made, least = test);
        if (!test)
            break;
        k == 15 && (theme = theme || made);
    }

    // ---- the drums: a family of patterns of four bars (A, B, peak, half) and its fills
    const euclid = d.euclid || {}, drng = musicSeeded(d.drumSeed);
    const families = (typeof libraryGrooves != 'undefined' ? libraryGrooves : []).filter(g => g.style == t.key && g.meter == beats && g.status != 'rejected');
    const family = families.length ? families[musicInt(drng, families.length)] : null;
    const grooveName = beats == 3 && d.groove != 'sparse' ? 'waltz' : d.groove;
    const feel = t.drums.feel && barSteps == 16 && !(t.drums.feel.skip || []).includes(grooveName) ? t.drums.feel : null;
    const four = (density, salt) =>
    {
        const bars = [0, 2].map(b => blockDrums(musicSeeded((d.drumSeed ^ salt) + b), { groove: grooveName, hats: t.drums.hatsFor || d.hats, barSteps, bars: 2, density, euclid, feel }));
        const out = {};
        for (const row of ['kick', 'snare', 'hat', 'perc'])
            out[row] = bars[0][row].concat(bars[1][row].map(([s, ...r]) => [s + 2*barSteps, ...r])).sort((x, y) => x[0] - y[0]);
        return out;
    };
    // (the drummers' feel: a main hit at its place's level, the bank's own accents kept a little)
    const shaped = (row, list) => list.map(([s, vel]) =>
    {
        if (!feel || row == 'perc' || vel < .45 && row == 'snare')
            return [s, 0, 1, vel];
        const table = feel[row], top = { kick: 1, snare: .95, hat: .82 }[row], want = table[s % 16]/Math.max(...table)*top;
        return [s, 0, 1, +Math.max(.18, Math.min(1, want + Math.max(-.09, Math.min(.09, .5*(vel - want))))).toFixed(2)];
    });
    const grooves = {};
    for (const [name, density, salt] of [['A', d.drumDensity*.7, 0], ['B', d.drumDensity, 0x51], ['peak', Math.min(1, d.drumDensity + .12), 0xA7], ['half', d.drumDensity*.35, 0x1D]])
    {
        const g = four(density, salt);
        if (family)
            for (const row of ['kick', 'snare', 'hat', 'perc'])
                blockEuclidSetting(euclid[row]) || (g[row] = shaped(row, family[name][row] || []));
        grooves[name] = g;
    }
    if (t.drums.percEvery && !blockEuclidSetting(euclid.perc))
        for (const name in grooves)
            grooves[name].perc = [...Array(barSteps*4).keys()].map(s => [s, instruments[3].type == 'crackle' ? musicInt(drng, 8) : 0, 1, +(.45 + .45*drng()).toFixed(2)]);
    if (t.hatsPerBar && !blockEuclidSetting(euclid.hat))
        for (const name in grooves)
        {
            const bars = [0, 1, 2, 3].map(b => grooves[name].hat.filter(x => Math.floor(x[0]/barSteps) == b).sort((x, y) => y[3] - x[3]).slice(0, t.hatsPerBar));
            grooves[name].hat = bars.flat().sort((x, y) => x[0] - y[0]);
        }
    const tom = bandTom(instruments[3].type);
    const fillSet = (family ? family.fills.map(f => ({ kick: (f.kick || []).map(([s, v]) => [s, 0, 1, v]), snare: f.snare.map(([s, v]) => [s, 0, 1, v]), perc: (f.perc || []).map(([s, v, p]) => [s, p || 0, 1, v]) })) : [])
        .concat([0, 1, 2].map(k => ({ kick: [], ...blockFill(musicSeeded(d.drumSeed + 101 + k), { ...o, fillKinds: t.fillKinds }) })))
        .filter(f => (f.snare.length || tom && f.perc.length)).slice(0, 6);
    // A RETURN IS NEVER A COPY (overnight 11): a section heard again plays its groove another way. The ways a style
    // may play (t.drums.again) are shuffled once a song, from the drums' own seed, so songs differ in which they use:
    // the n-th return of a kind takes the menu's next two, the last peak every way that makes it fuller and its percussion
    // doubled (and turned, where fewer than three of those apply). Review: a kit's own sounds change some: a clap takes no
    // ghosts (a quiet clap off the beat is a flam) but a clap a sixteenth before a backbeat ('clap'); a
    // ringing cymbal is never doubled (ambient's suspended cymbal)
    const clap = instruments[1].type == 'clap', ringing = ['suscymbal', 'cymbal'].includes(instruments[3].type);
    const againMenu = (() =>
    {
        const m = (t.drums.again || []).filter(w => !(w == 'perc' && ringing)).map(w => w == 'ghost' && clap ? 'clap' : w), r = musicSeeded((d.drumSeed ^ 0x3A0E) || 1);
        for (let k = m.length - 1; k > 0; --k) { const j = musicInt(r, k + 1); [m[k], m[j]] = [m[j], m[k]]; }
        return m;
    })();
    const fuller = againMenu.filter(w => w != 'turn' && w != 'perc').concat(ringing || t.drums.percEvery ? [] : ['perc']);
    const againWays = again => !again || !againMenu.length ? [] : again.finale ? fuller.concat(fuller.length < 3 && againMenu.includes('turn') ? ['turn'] : []) :
        [againMenu[(2*again.times - 2) % againMenu.length], againMenu[(2*again.times - 1) % againMenu.length]];
    // a section's drum rows: the phrase over its bars, varied every fourth and eighth bar, a fill at its end
    const drumRows = (name, bars, so) =>
    {
        const g = grooves[name] || grooves.A, rows = { kick: [], snare: [], hat: [], perc: [] }, r = musicSeeded((d.drumSeed + 977*so.i) || 1), phrase = 4*barSteps;
        const ways = againWays(so.again), turned = ways.includes('turn');
        so.ways = ways;
        for (const row in rows)
            for (let at = 0; at < bars*barSteps; at += phrase)
                // (from the ninth bar the phrase is heard from its other half: the same groove, turned; a return turned
                // the other way round, its first eight bars from the other half)
                g[row].map(([s, ...rest]) => [(at >= 8*barSteps) != turned && !blockEuclidSetting(euclid[row]) ? (s + phrase/2) % phrase : s, ...rest]).forEach(([s, ...rest]) => at + s < bars*barSteps && rows[row].push([at + s, ...rest]));
        const dialled = row => blockEuclidSetting(euclid[row]);
        // (the return's other ways, drawn from the drums' own seed and the section's place: never the fill's bar)
        if (ways.length)
        {
            const vr = musicSeeded(((d.drumSeed ^ 0x3A0D) + 31*so.i) || 1), upTo = (bars - (so.fill ? 1 : 0))*barSteps, beat = barSteps/beats;
            const has = (row, s) => rows[row].some(x => x[0] == s);
            for (const way of ways)
                if (way == 'hats' && !dialled('hat') && rows.hat.length)
                {
                    // the neighbour groove's hats (A and B, the peak's B), or where those are the same, its own filled in
                    // with soft sixteenths (the last peak: always filled, the fullest)
                    const sig = list => list.map(x => x[0]).join(), next = grooves[{ A: 'B', B: 'peak', peak: 'B', half: 'A' }[name]];
                    // (review: a laid-back style's, t.drums.fillBeats, over the bar's last beats only and never to fourteen of
                    // sixteen: a fill, not a wall of sixteenths)
                    const reach = beat*Math.min(beats, t.drums.fillBeats || beats), filled = [], inBar = s => [...g.hat, ...filled].filter(x => Math.floor(x[0]/barSteps) == Math.floor(s/barSteps)).length;
                    g.hat.forEach(([s]) => s % 2 == 0 && (s + 1) % barSteps >= barSteps - reach && !g.hat.some(x => x[0] == s + 1) && s + 1 < phrase && (!t.drums.fillBeats || inBar(s) < barSteps - 3) && filled.push(...shaped('hat', [[s + 1, .3 + .08*vr()]])));
                    const use = so.again.finale && filled.length ? g.hat.concat(filled) : next && sig(next.hat) != sig(g.hat) && next.hat.length ? next.hat : filled.length ? g.hat.concat(filled) : null;
                    if (use)
                    {
                        const keep = rows.hat.filter(x => x[0] >= upTo);
                        rows.hat = keep;
                        for (let at = 0; at < upTo; at += phrase)
                            use.forEach(([s, ...rest]) => at + s < upTo && rows.hat.push([at + s, ...rest]));
                    }
                }
                else if (way == 'ghost' && !dialled('snare') && rows.snare.length)
                {
                    // ghost notes on the snare: the style's own places (its feel's), else off the beat, two a bar
                    const weight = s => s % beat == 0 || has('kick', s) ? 0 : feel && feel.ghostAt ? feel.ghostAt[s % 16] : s % 2 ? .12 : .2;
                    const places = [];
                    for (let k = 0; k < 2; ++k)
                    {
                        const free = [...Array(barSteps).keys()].filter(s => !places.includes(s) && weight(s) > 0);
                        let x = vr()*free.reduce((a, s) => a + weight(s), 0);
                        const s = free.find(q => (x -= weight(q)) <= 0) ?? free[0];
                        s !== undefined && places.push(s);
                    }
                    const lo = feel && feel.ghostVel ? feel.ghostVel[0] : .2, hi = feel && feel.ghostVel ? feel.ghostVel[1] : .32;
                    for (let at = 0; at < upTo; at += barSteps)
                        places.forEach(s => has('snare', at + s) || has('kick', at + s) || rows.snare.push(...shaped('snare', [[at + s, +(lo + (hi - lo)*vr()).toFixed(2)]])));
                }
                else if (way == 'clap' && !dialled('snare') && rows.snare.length)
                {
                    // (a clap's way: one clap a sixteenth before the second or the fourth beat of every bar, drawn once)
                    const s = (vr() < .5 ? 1 : 3)*beat - 1;
                    for (let at = 0; at < upTo; at += barSteps)
                        has('snare', at + s) || has('kick', at + s) || has('snare', at + s - 1) || rows.snare.push(...shaped('snare', [[at + s, +(.5 + .1*vr()).toFixed(2)]]));
                }
                else if (way == 'push' && !dialled('kick') && rows.kick.length)
                {
                    // a kick pushed onto the last off-beat of the second and fourth bars (or the second beat's, of the first
                    // and third), into a downbeat that has its kick (review: the last peak pushes in every bar, the second
                    // beat's in the first and third, the last off-beat in the second and fourth: its other ways laid back)
                    const late = vr() < .6, both = so.again.finale;
                    for (let b = both ? 0 : late ? 1 : 0; b*barSteps < upTo; b += both ? 1 : 2)
                    {
                        const lateHere = both ? b % 2 == 1 : late, s = b*barSteps + (lateHere ? barSteps - 2 : beat + 2);
                        !rows.kick.some(x => Math.abs(x[0] - s) <= 1) && (!lateHere || has('kick', (b + 1)*barSteps) || (b + 1)*barSteps >= bars*barSteps) && rows.kick.push(...shaped('kick', [[s, .72]]));
                    }
                }
                else if (way == 'perc' && !dialled('perc') && rows.perc.length && !t.drums.percEvery)
                {
                    // the percussion doubled: toms a pickup at every second bar's end, the others an eighth after each hit
                    // (review: never onto a beat: an off-beat open hat or shaker doubled onto the kick's beats loses the pump;
                    // an off-beat one takes a soft sixteenth after it instead, a skip into the beat)
                    const add = [];
                    if (tom)
                        for (let b = 1; b*barSteps < upTo; b += 2)
                            has('perc', (b + 1)*barSteps - 3) || add.push([(b + 1)*barSteps - 3, 2, 1, .48], [(b + 1)*barSteps - 1, -2, 1, .56]);
                    else
                        rows.perc.forEach(([s, dd, l, v]) =>
                        {
                            const into = (s + 2) % beat == 0, at = into ? s + 1 : s + 2;
                            at < upTo && Math.floor(at/barSteps) == Math.floor(s/barSteps) && !has('perc', s + 1) && !has('perc', s + 2) &&
                                (!into || s % beat) && add.push([at, dd, l, +(v*(into ? .5 : .7)).toFixed(2)]);
                        });
                    rows.perc.push(...add);
                }
            // (a build heard again rises in its hats too: a level thinner in its first half, sixteenths in its second)
            if (so.build && !dialled('hat') && rows.hat.length)
            {
                const half = Math.max(1, bars >> 1)*barSteps, odd = rows.hat.some(x => x[0] < half && x[0] % 2);
                const plain = rows.hat.filter(x => x[0] >= half || (odd ? x[0] % 2 == 0 : x[0] % 4 == 0));
                const more = [];
                plain.forEach(([s]) => s >= half && s < upTo && s % 2 == 0 && !plain.some(x => x[0] == s + 1) && more.push(...shaped('hat', [[s + 1, .3 + .08*vr()]])));
                rows.hat = plain.concat(more);
            }
            // (a style that thins its hats keeps them thinned)
            if (t.hatsPerBar && !dialled('hat'))
                rows.hat = [...Array(bars).keys()].flatMap(b => rows.hat.filter(x => Math.floor(x[0]/barSteps) == b).sort((x, y) => y[3] - x[3]).slice(0, t.hatsPerBar)).sort((x, y) => x[0] - y[0]);
            for (const row in rows)
                rows[row].sort((x, y) => x[0] - y[0]);
        }
        // every fourth bar, a small turn: an open space, a pickup, a ghost; every eighth, a bigger one
        for (let b = 3; b < bars - (so.fill ? 1 : 0); b += 4)
        {
            const at = b*barSteps, last = at + barSteps, kind = musicInt(r, 4), big = b % 8 == 7;
            if (kind == 0 && !dialled('kick') && rows.kick.some(x => x[0] >= last - 4 && x[0] < last))
                rows.kick = rows.kick.filter(x => x[0] < last - 4 || x[0] >= last);
            else if (kind == 1 && !dialled('snare') && rows.snare.length)
                rows.snare.some(x => x[0] == last - 2) || rows.snare.push([last - 2, 0, 1, .42]), big && rows.snare.push([last - 1, 0, 1, .5]);
            else if (kind == 2 && !dialled('hat') && rows.hat.length)
                rows.hat.filter(x => x[0] >= last - 2 && x[0] < last).forEach(x => x[3] = +Math.min(1, x[3] + .18).toFixed(2));
            else if (kind == 3 && !dialled('perc') && tom && rows.perc.length)
                rows.perc.push([last - 3, 2, 1, .5], [last - 1, -2, 1, .6]);
        }
        // (a small fill in the middle of a long section)
        if (fillSet.length && bars >= 16 && !dialled('snare') && d.fills)
        {
            const f = fillSet[(so.fillAt + 1) % fillSet.length], at = 7*barSteps, hits = f.snare.filter(x => x[0] >= barSteps - 3 && x[0] < barSteps); // (the backbeat stays)
            hits.length && rows.snare.length && (rows.snare = rows.snare.filter(x => x[0] < at + barSteps - 3 || x[0] >= at + barSteps).concat(hits.map(([s, dd, l, v]) => [at + s, dd, l, +(v*.85).toFixed(2)])));
        }
        if (so.fill && fillSet.length)
        {
            const f = fillSet[so.fillAt % fillSet.length], at = (bars - 1)*barSteps, from = Math.min(...f.snare.concat(tom ? f.perc : []).map(x => x[0]), barSteps - 1);
            if (!dialled('snare'))
                rows.snare = rows.snare.filter(x => x[0] < at + from).concat(f.snare.filter(x => x[0] < barSteps).map(([s, ...rest]) => [at + s, ...rest]));
            if (tom && !dialled('perc') && f.perc.length)
                rows.perc = rows.perc.filter(x => x[0] < at + from).concat(f.perc.filter(x => x[0] < barSteps).map(([s, ...rest]) => [at + s, ...rest]));
            if (f.kick.length && !dialled('kick'))
                rows.kick = rows.kick.filter(x => x[0] < at + from).concat(f.kick.filter(x => x[0] < barSteps).map(([s, ...rest]) => [at + s, ...rest]));
        }
        if (!dialled('hat') && rows.hat.length && bars >= 8)
        {
            const at = b => rows.hat.filter(x => Math.floor(x[0]/barSteps) == b).map(x => x[0] % barSteps).join();
            if ([...Array(Math.min(bars, 8)).keys()].every(b => at(b) == at(0)))
                rows.hat = rows.hat.filter(x => !(Math.floor(x[0]/barSteps) % 2 && x[0] % barSteps == barSteps - 2)).map(x => !feel && Math.floor(x[0]/barSteps) % 4 == 3 && x[0] % barSteps >= barSteps - 4 && x[0] % 2 == 0 ? [x[0], x[1], x[2], +Math.min(1, x[3] + .2).toFixed(2)] : x);
        }
        for (const row in rows)
        {
            // (one hit a step)
            const seen = new Map;
            rows[row].forEach(x => seen.has(x[0]) && seen.get(x[0])[3] >= x[3] || seen.set(x[0], x));
            rows[row] = [...seen.values()].sort((x, y) => x[0] - y[0]);
        }
        return rows;
    };

    // ---- the bass
    const bassRoot = pc => { let p = arrangeMod(pc, 12); while (p + d.key >= 5) p -= 12; while (p + d.key < -7) p += 12; return p; };
    // (the k-th note of the scale above or below a pitch; in a five-note song, of it and the chord there)
    const beside = (p, k, c) => { const pcs = n == 5 ? scale.concat(c.tones) : scale; for (const by = Math.sign(k); k; k -= by) do p += by; while (!pcs.includes(arrangeMod(p, 12))); return p; };
    // again (overnight 11): a return's { times, finale, up }: its shape another than the last time's, the last peak's the
    // busiest (another where that was the last time's), a follow on another bar of the kick, and with up, the second half of
    // every second bar's roots answered an octave higher
    const bassLine = (events, bars, method, variant, nextBass, peak, kicks, again = null) =>
    {
        // (lo-fi's pulse is lazier than straight eighths; a peak takes the method's busiest shape)
        t.lazyBass && method == 'pulse' && (method = 'lazy');
        t.breathingBass && (method = 'long');
        t.peakRoll && beats == 4 && peak && (method = 'roll');
        const steps = bars*barSteps, out = [], bank = (beats == 3 ? arrangeBass3 : arrangeBass), dial = blockEuclidSetting(euclid.bass);
        const list = bank[method] || bank.pulse, r = musicSeeded((d.bassSeed + 131*variant) || 1), own = musicInt(musicSeeded(d.bassSeed), 97) % list.length, busiest = list.map((x, k) => k).sort((x, y) => list[y].length - list[x].length)[0],
            // (a drop rolls on a pair of shapes the song drew, the last drop on another pair)
            firstAt = v => own == busiest && list.length > 1 && v % 2 == 0 ? (own + 1) % list.length : v % 2 ? own : (own + (v ? 1 : 0)) % list.length,
            // (a return: the first statement's shape moved on by its count; the last peak the busiest, or the next where the
            // peak before it played that one)
            home = peak ? own : firstAt(0), before = again && again.times ? (again.times == 1 ? home : (home + again.times - 1) % list.length) : -1,
            second = list.map((x, k) => k).sort((x, y) => list[y].length - list[x].length)[1] ?? busiest,
            // (a breathing bass returns on another shape of no more notes than its home, Ambient as sparse as it was; where
            // there is none, on its home with its last note a beat later: a breath in before it (review: a beat shorter
            // differed in length alone, its places and pitches the home's). The returns take those in turn and then home
            // again, so none repeats the one before it)
            fewer = (h, n) => (c => (c.length ? [...c.map(k => list[k]), list[h]] : [list[h].map(([s, len, x], j) => j == list[h].length - 1 && len > 4 ? [s + 4, len - 4, x] : [s, len, x]), list[h]])[(n - 1) % (c.length ? c.length + 1 : 2)])(list.map((x, k) => k).filter(k => k != h && list[k].length <= list[h].length)),
            shape = method == 'roll' ? list[(own + (again && again.times ? 2*again.times : variant >= 10 ? 2 : 0)) % list.length] :
                variant >= 10 ? list[busiest == before ? second : busiest] : again && again.times ? t.breathingBass ? fewer(home, again.times) : list[(home + again.times) % list.length] : list[firstAt(variant)];
        const kb = again ? again.times % 4 : 0, kickRow = (peak ? grooves.peak : grooves.A).kick, onBar = k => kickRow.filter(x => x[0] >= k*barSteps && x[0] < (k + 1)*barSteps).map(x => x[0] - k*barSteps);
        const kickBar = method == 'follow' ? (onBar(kb).length ? onBar(kb) : onBar(0)) : null;
        const rhythm = dial ? blockOnsets(blockEuclid(dial[0], dial[1], dial[2])).map(i => Math.floor(i*barSteps/dial[1])).filter((s, i, all) => all.indexOf(s) == i).map((s, i, all) => [s, (all[i + 1] ?? barSteps) - s, i % 3 == 2 ? 'f' : 'r']) :
            kickBar && kickBar.length ? kickBar.map((s, i) => [s, (kickBar[i + 1] ?? barSteps) - s, i && i == kickBar.length - 1 ? 'f' : 'r']) : shape;
        for (let b = 0; b < bars; ++b)
        {
            const bar = b*barSteps, turn = (b % 4 == 3 || bars % 4 == 2 && bars > 2 && b == bars - 1) && !dial && method != 'long';
            // (drum and bass's drop and lo-fi's walk change shape every other bar)
            // (Adventure's and Chiptune's walking and broken basses are a line of two bars: the second answers the first)
            const other = list[(list.indexOf(shape) + 1) % list.length], answers = b % 2 && other.length >= shape.length - 1 && t.answeringBass && ['walking', 'arpeggio', 'syncopated', 'dotted'].includes(method);
            const here = !dial && !kickBar && (method == 'roll' && b % 4 > 1 || t.lazyBass && b % 2 || answers) && list.length > 1 ? other : rhythm;
            for (const [s, len, what] of here)
            {
                if (s >= barSteps)
                    continue;
                const at = bar + s, c = arrangeChordAt(events, at), root = bassRoot(c.bass);
                const own = c.bass == c.root, fifth = own ? composeNearest(c.tones[2] ?? c.root, root + 5) : root, third = own ? composeNearest(c.tones[1] ?? c.root, root + 3) : root;
                const up = again && again.up && b % 2 && s >= barSteps/2 && what == 'r';
                let p = what == 'f' ? fifth : what == 'o' || up ? root + 12 : what == 't' ? third : root;
                if (what == 'n')
                {
                    // (a walking bar's last beat: a step of the scale beside the next root, unless it rubs with the chord)
                    const to = bassRoot(arrangeChordAt(events, Math.min(steps - 1, bar + barSteps)).bass), side = beside(to, to >= root ? -1 : 1, c);
                    p = c.tones.some(x => arrangeSemi(side, x)) || Math.abs(side - root) > 9 ? fifth : side;
                }
                // (a touch differs from bar to bar; now and then a weak note is left out)
                if (s % 4 && s && r() < (t.lazyBass ? .14 : .03))
                    continue;
                out.push({ step: at, len: Math.min(len, barSteps - s), vel: +((s == 0 ? .95 : what == 'o' ? .74 : .82) + .05*(r() - .5)).toFixed(2), pitch: p });
            }
            // the fourth bar answers the phrase: a run, or a pickup, to the next root
            if (turn && bar + barSteps < steps + 1)
            {
                const next = bassRoot(bar + barSteps >= steps ? nextBass ?? arrangeChordAt(events, 0).bass : arrangeChordAt(events, bar + barSteps).bass), there = arrangeChordAt(events, bar + barSteps - 1), here = bassRoot(there.bass);
                const big = b % 8 == 7 && r() < .6 && !t.breathingBass, count = big ? 3 : 1;
                // (from below where the line rises to it, if there is room below)
                const dir = next >= here && beside(next, -count, there) + d.key >= -9 ? -1 : 1;
                for (let k = 0; k < count; ++k)
                {
                    const at = bar + barSteps - 2*(count - k);
                    out.forEach(x => x.step < at && x.step + x.len > at && (x.len = at - x.step));
                    for (let j = out.length - 1; j >= 0; --j)
                        out[j].step >= at && out[j].step < at + 2 && out.splice(j, 1);
                    out.push({ step: at, len: 2, vel: +(.74 + .06*k).toFixed(2), pitch: beside(next, dir*(count - k), arrangeChordAt(events, at)) });
                }
            }
        }
        for (const e of events)
            if (e.at % barSteps && !out.some(x => x.step >= e.at - 1 && x.step <= e.at + 1))
            {
                const x = out.find(x => x.step < e.at && x.step + x.len > e.at), nextAt = Math.min(...out.filter(x => x.step > e.at).map(x => x.step), e.at + e.len);
                x && (x.len = e.at - x.step), out.push({ step: e.at, len: nextAt - e.at, vel: .82, pitch: bassRoot(e.chord.bass) });
            }
        // (ambient's bass breathes with its slow chords: held into the second bar, then a soft fifth or octave
        // leads on; in a peak the second bar rocks. A returning peak rocks another way of as many notes: the two of four
        // trade, the one of three answers its octave before its fifth)
        if (t.breathingBass && beats == 4 && !dial)
            events.forEach((e, k) =>
            {
                const own = e.chord.bass == e.chord.root, own3 = musicInt(musicSeeded(d.bassSeed || 1), 97), root = bassRoot(e.chord.bass), fifth = own ? composeNearest(e.chord.tones[2] ?? e.chord.root, root + 5) : root;
                for (let at = e.at; e.at % barSteps == 0 && at + 2*barSteps <= e.at + e.len; at += 2*barSteps)
                {
                    for (let j = out.length - 1; j >= 0; --j)
                        out[j].step >= at && out[j].step < at + 2*barSteps && out.splice(j, 1);
                    const up = root + 12, rock = [[[0, 16, root, .94], [16, 10, fifth, .76], [26, 6, up, .7]], [[0, 12, root, .94], [12, 4, fifth, .72], [16, 8, k % 2 ? up : root, .8], [24, 8, fifth, .72]], [[0, 10, root, .94], [10, 6, fifth, .72], [16, 10, up, .76], [26, 6, fifth, .7]]];
                    const at3 = (own3 + (variant >= 10 ? 1 : 0)) % 3, mirror = [[0, 16, root, .94], [16, 10, up, .74], [26, 6, fifth, .7]];
                    const line = peak ? (again && again.times ? [mirror, rock[2], rock[1]][at3] : rock[at3]) : [[[0, 24, root, .92], [24, 8, k % 2 ? up : fifth, .68]], [[0, 16, root, .92], [16, 16, fifth, .7]], [[0, 22, root, .92], [22, 10, k % 2 ? fifth : up, .66]]][(own3 + variant) % 3];
                    line.forEach(([s, len, pitch, vel]) => out.push({ step: at + s, len, vel, pitch }));
                }
            });
        out.sort((x, y) => x.step - y.step);
        // THE POCKET (overnight 7): the bass with the kick. An onset a sixteenth from a kick moves onto it; a bar whose kick
        // comes after its downbeat still has its root on the one. (A reroll of the drums may move the bass's rhythm: approved.)
        if (kicks && kicks.length && !dial)
        {
            const on = new Set(kicks.map(x => x[0]));
            for (const x of out)
                if (!on.has(x.step) && x.step % 4)
                {
                    const to = [x.step - 1, x.step + 1].find(k => on.has(k) && !out.some(y => y != x && y.step == k));
                    // (overnight 9: moved on across a chord change, it is the new chord's root: the old one's sounded over the
                    // change. Moved back across one, it would hold its chord's root under the chord before: it stays)
                    const c = to !== undefined && arrangeChordAt(events, to), across = to !== undefined && c !== arrangeChordAt(events, x.step);
                    across && to > x.step && (x.pitch = bassRoot(c.bass));
                    if (to !== undefined && !(across && to < x.step))
                        x.len = Math.max(1, x.len + x.step - to), x.step = to;
                }
            out.sort((x, y) => x.step - y.step);
            out.forEach((x, k) => { const y = out[k + 1]; y && x.step + x.len > y.step && (x.len = Math.max(1, y.step - x.step)); });
        }
        // (held notes on the chord's own tones: an approach that would rub against it, for a beat or more, is its root instead)
        proofNoteSet(out, step => arrangeChordAt(events, Math.min(steps - 1, step)), 3);
        return out.filter(x => x.step < steps && x.len > 0);
    };

    // ---- the chords part
    const chordsOct = absent(6) ? 0 : 12*(instruments[6].octave || 0), held6 = bandSustained.includes(instruments[6].type);
    const drawnRhythm = band.chordRhythm;
    const rhythms = { held: ['held', 'pulse', 'long2'], pulse: ['pulse', 'eighths', 'held'], stabs: ['stabs', 'stabs2', 'held'], comp: ['comp', 'comp2', 'held'], offbeat: ['offbeat', 'comp2', 'held'], broken: ['broken', 'brokenUp', 'held'] }[drawnRhythm] || ['held', 'pulse', 'held'];
    t.sustainedPads && (rhythms[0] = rhythms[1] = rhythms[2] = 'held');
    t.compTurns && drawnRhythm == 'held' && (rhythms.splice(0, 3, 'comp', 'comp2', 'long2'));
    // (drum and bass's drop: its pads pushed, not four to the bar; which, the song's own)
    t.pushedPeakPads && beats == 4 && drawnRhythm == 'held' && (rhythms[1] = musicPick(musicSeeded((d.chordSeed ^ 0xD4) || 1), t.pushedPeakPads));
    // (overnight 11: a style's peak comp by the drawn one, t.peakComp, never fewer hits than the verse's; which, the song's own)
    t.peakComp && beats == 4 && t.peakComp[drawnRhythm] && (rhythms[1] = musicPick(musicSeeded((d.chordSeed ^ 0xD5) || 1), t.peakComp[drawnRhythm]));
    const ownHeld = band.heldChords;
    // (overnight 11: a style's own chord figures, t.chords.figures: one for the verses, one for the peaks, one for the bridges,
    // the chords' own seed with a fresh salt; each another rhythm than those before it where it can be)
    const figures = t.chords && t.chords.figures && (fr =>
    {
        const kin = f => f.startsWith('broken') ? 'broken' : f, got = [];
        const other = menu => { let f; for (let k = 0; k < 8 && (!f || got.some(g => kin(g) == kin(f))); ++k) f = blockWeighted(fr, menu); got.push(f); return f; };
        return [other(t.chords.figures.verse), other(t.chords.figures.peak), other(t.chords.figures.away)];
    })(musicSeeded((d.chordSeed ^ 0xF16E5) || 1));
    // (each figure as heavy as the old broken eighths, length x velocity squared a bar: the peak's a little over it, the bridge's
    // under, so the chords lift into the chorus and step back in the bridge whatever figures are drawn)
    const weigh = f => { const sh = t.chords.shapes[f], bank = arrangeComp[f], bk = [0, 2, 4, 6, 8, 10, 12, 14]; return sh ? sh.reduce((n, [s, len, v]) => n + len*(s == 0 ? .74 : s % 4 == 0 ? .64 : .54)**2*(v < 0 ? 3 : 1), 0) : f.startsWith('broken') ? bk.reduce((n, s) => n + (s % 4 ? 2 : 4)*(s % 8 ? s % 4 ? .54 : .62 : .74)**2, 0) : bank ? bank.reduce((n, [, len, vel]) => n + 3*len*vel*vel, 0) : 3*16*.49; };
    const level = (f, role) => role < 0 ? 1 : Math.max(.6, Math.min(1.3, Math.sqrt(weigh('broken')*[1, 1.2, .8][role]/weigh(f))));
    const chordsPart = (events, bars, rhythm, so) =>
    {
        const base = d.key + chordsOct, lo = -9 - base, hi = Math.max(lo + 14, (so.energy >= 4 ? reg.chorus : reg.verse) - 2 - base);
        // (the tune's lane: each chord's top a minor third under the tune's lowest note over it, where it can be)
        const ceilAt = e => { const over = (so.tune || []).filter(y => y.len >= 2 && y.step < e.at + e.len && y.step + y.len > e.at); return over.length ? Math.min(...over.map(y => y.pitch)) + leadOct - chordsOct - 3 : undefined; };
        // A RETURN IS NEVER A COPY (overnight 11): a section heard again (so.again) is voiced lower or in the other shape (never
        // higher: the tune's lane and the ears' treble stay), and comped its rhythm's sibling way every other time, a held pad
        // moving; the last peak the busier of the two. Drawn from the chords' own seed, by the return's count
        const drawn = n => { const g = musicSeeded((d.chordSeed ^ (0xC4A7 + 977*n + (so.again.peak ? 0x40 : 0))) || 1); return [g, -musicPick(g, [0, 0, 2, 3]), g() < .5]; };
        const [vr, shift, drew] = so.again ? drawn(so.again.times) : [null, 0, false];
        // (W8: a style's own figures keep their rhythm on a return, so its voicing alone tells it from the return before it: where
        // that one drew the same shift and shape, this one takes the other shape. Chiptune 1003's last chorus was its second's copy)
        const before = so.again && so.again.times >= 2 ? drawn(so.again.times - 1) : null, flip = before && before[1] == shift && before[2] == drew ? !drew : drew;
        const plain = { lo, hi, voicing: d.voicing, held: held6, base, scale, rootless: !!t.rootless, ceilAt };
        const voiced = arrangeVoice(events, vr ? { ...plain, shift, flip, avoid: arrangeVoice(events, plain).map(v => v.list) } : plain), out = [], r = musicSeeded((d.chordSeed + 71*so.i) || 1);
        events.forEach((e, k) => e.list = voiced[k].list); // (what the lines over it must not lean on)
        const role = figures ? rhythms.indexOf(rhythm) : -1, levels = [];
        figures && (rhythm = figures[role] || rhythm);
        // (a plucked chord dies away: it is broken or struck again, never left to hold)
        if (instruments[6].type == 'pluck' || instruments[6].type == 'chip')
            rhythm = { held: 'broken', long2: 'brokenUp', pulse: 'eighths' }[rhythm] || rhythm;
        else if (instruments[6].type == 'keys' && rhythm == 'held')
            rhythm = 'long2';
        ownHeld && rhythm != 'held' && (rhythm = rhythm == 'long2' ? 'long2' : 'held');
        if (vr && !t.sustainedPads && !ownHeld)
        {
            const shapes = t.chords && t.chords.shapes || {}, strikes = x => shapes[x] ? shapes[x].length : arrangeComp[x] ? arrangeComp[x].length : String(x).startsWith('broken') ? 8 : 1;
            // (W8: a style's own figure, t.chords.figures, has a sibling too: another of its role's menu, of another kind, the song's
            // own; without one a figure came back in its own rhythm, told from the return before it by its voicing alone)
            const kin = x => String(x).startsWith('broken') ? 'broken' : x, menu = figures && role >= 0 && Object.keys(t.chords.figures[['verse', 'peak', 'away'][role]]);
            const figureSibling = menu && (g => { const m = menu.filter(x => kin(x) != kin(rhythm)); return m.length ? musicPick(g, m) : null; })(musicSeeded((d.chordSeed ^ (0xF16E6 + 31*role)) || 1));
            // (W8 review: off-beat stabs come back as off-beat stabs with one more, stabs2: as comp2, 3 hits a bar and one with the
            // kick, a deep-house verse or build thinned on its return)
            const sibling = { comp: 'comp2', comp2: 'comp', stabs: 'stabs2', stabs2: 'stabs', offbeat: 'stabs2', pulse: 'eighths', eighths: 'pulse', long2: 'comp', dotted: 'stabs', broken: 'brokenUp', brokenUp: 'broken', held: musicPick(vr, ['long2', 'pulse']) }[rhythm] || figureSibling;
            sibling && (rhythm = so.again.finale ? (strikes(sibling) > strikes(rhythm) ? sibling : rhythm) : so.again.times % 2 ? sibling : rhythm);
        }
        if (t.sustainedPads)
            for (let k = voiced.length - 1; k > 0; --k)
                voiced[k].list.join() == voiced[k - 1].list.join() && (voiced[k - 1].len += voiced[k].len, voiced.splice(k, 1));
        const first = rhythm, turn = { comp: 'comp2', comp2: 'comp', stabs2: 'comp2', stabs: 'stabs2', offbeat: 'comp2', long2: 'comp' };
        for (const e of voiced)
        {
            // (a long section's second half its own way)
            rhythm = so.other && e.at >= 8*barSteps ? so.other : first;
            figures && levels.push([out.length, level(rhythm, role)]);
            const bank = arrangeComp[rhythm], shape = t.chords && t.chords.shapes && t.chords.shapes[rhythm];
            if (shape)
            {
                // (the style's own figure, bar by bar; a chord that comes in between its notes is struck where it comes)
                const up = e.list, from = out.length, tone = v => { const p = v < up.length ? up[v] : up[0] + 12; return p > hi + 5 ? p - 12 : p; };
                for (let bar = Math.floor(e.at/barSteps); bar*barSteps < e.at + e.len; ++bar)
                    for (const [s, len, v] of shape)
                    {
                        const at = bar*barSteps + s, vel = s == 0 ? .74 : s % 4 == 0 ? .64 : .54;
                        if (s < barSteps && at >= e.at && at < e.at + e.len)
                            (v < 0 ? up : [tone(v)]).forEach(p => out.push({ step: at, len: Math.min(len, e.at + e.len - at), vel, pitch: p }));
                    }
                out.length > from && out[from].step == e.at || out.splice(from, 0, { step: e.at, len: Math.max(1, Math.min(2, (out[from] ? out[from].step : e.at + e.len) - e.at)), vel: .7, pitch: tone(0) });
                continue;
            }
            if (rhythm == 'broken' || rhythm == 'brokenUp')
            {
                // the chord spread out in eighths, its shape the song's own
                const up = e.list, shape = rhythm == 'brokenUp' ? [0, 1, 2, 3, 2, 1, 2, 3] : [0, 2, 1, 2, 3, 2, 1, 2];
                for (let s = 0, k = 0; s < e.len; s += 2, ++k)
                {
                    const v = shape[(k + (e.at % barSteps)/2) % 8], p = v < up.length ? up[v] : up[0] + 12;
                    out.push({ step: e.at + s, len: Math.min(s % 4 == 0 ? 4 : 2, e.len - s), vel: s % 8 == 0 ? .74 : s % 4 == 0 ? .62 : .54, pitch: p > hi + 5 ? p - 12 : p });
                }
                continue;
            }
            if (!bank)
            {
                e.list.forEach((p, k) => out.push({ step: e.at, len: e.len, vel: +(.7 - .03*k).toFixed(2), pitch: p }));
                continue;
            }
            for (let bar = Math.floor(e.at/barSteps); bar*barSteps < e.at + e.len; ++bar)
                // (lo-fi's hands: every fourth bar another figure)
                for (const [s, len, vel] of t.compTurns && bar % 4 == 3 && arrangeComp[turn[rhythm]] || bank)
                {
                    const at = bar*barSteps + s;
                    if (s >= barSteps || at < e.at || at >= e.at + e.len)
                        continue;
                    const l = Math.min(len, e.at + e.len - at, barSteps - s);
                    // (the voicing's top alone on a weak hit now and then, so a comp breathes)
                    const thin = vel < .58 && e.list.length > 2 && r() < .3;
                    (thin ? e.list.slice(1) : e.list).forEach(p => out.push({ step: at, len: l, vel, pitch: p }));
                }
        }
        levels.forEach(([from, m], k) => out.slice(from, k + 1 < levels.length ? levels[k + 1][0] : out.length).forEach(x => x.vel = +Math.min(1, x.vel*m).toFixed(2)));
        return out;
    };

    // ---- the plan: what each section does
    const plan = form.map((f, i) =>
    {
        const r = pr(0x3A1 + 613*i), prev = form[i - 1], next = form[i + 1], times = form.slice(0, i).filter(g => g.kind == f.kind).length, peak = isPeak(f.kind);
        const s = { ...f, i, peak, times, last: i == form.length - 1, finale: i == lastPeak, prev, next };
        s.groove = f.kind == 'break' ? 'half' : f.kind == 'bridge' ? (f.energy >= 3 ? 'B' : 'half') : peak ? (f.energy >= 4 ? 'peak' : 'B') : f.kind == 'build' ? 'B' : f.kind == 'verse' && (times || f.energy >= 3) ? 'B' : 'A';
        s.rhythm = peak ? rhythms[1] : f.kind == 'break' || f.kind == 'bridge' ? rhythms[2] : rhythms[0];
        s.bass = f.kind == 'break' || f.kind == 'bridge' && f.energy < 3 ? 'long' : peak && d.bassMethod == 'long' && !t.breathingBass && pr(0xBA5)() < .5 ? 'dotted' : d.bassMethod;
        // (overnight 11: a return climbs the style's ladder, t.bass.again: its method's neighbours, in an order the song's
        // own (the bass's seed), each return the next; a break or a bridge stays held)
        const ladder = t.bass.again && t.bass.again[s.bass];
        if (times && ladder && f.kind != 'break' && f.kind != 'bridge')
        {
            const lr = musicSeeded((d.bassSeed ^ 0xBA55) || 1), m = ladder.slice();
            for (let k = m.length - 1; k > 0; --k) { const j = musicInt(lr, k + 1); [m[k], m[j]] = [m[j], m[k]]; }
            s.bass = [s.bass, ...m][times % (m.length + 1)];
        }
        // (Action's peaks never chug in quarters: its pulse is eighths at the first, a gallop at the last)
        s.fill = !!(d.fills && f.bars > 1 && (next || first) && (!next || next.energy > f.energy || isPeak(next.kind) || pr(0xF1 + i)() < .7) && f.kind != 'intro') || !!(d.fills && f.kind == 'intro' && next && f.bars > 1);
        s.closing = !!((peak && (!next || next.energy < f.energy)) || s.last) && f.kind != 'bridge' && f.kind != 'build';
        // the counter: a different partner each time
        const roles = t.counterRoles || ['answer', 'arp', 'pedal'];
        // (W8 review: the last peak's counter the busiest, an arpeggio, from a style's menu too, as the others' always: a pedal
        // drawn there played under half the notes of the chorus before it)
        s.counter = peak ? (t.peakCounters ? (x => s.finale && t.peakCounters.includes('arp') ? 'arp' : x)(musicPick(r, t.peakCounters)) : rhythms[1] == 'broken' || rhythms[0] == 'broken' && !t.brokenVerseFree ? musicPick(r, ['pedal', 'arp']) : s.finale || t.peakCounter == 'arpeggio' || t.peakArp ? 'arp' : musicPick(r, ['arp', 'pedal'])) : f.kind == 'break' || f.kind == 'bridge' ? musicPick(r, ['arp', 'line', 'answer']) : roles[times % 3];
        s.second = peak ? (s.finale ? musicPick(r, ['harmony', 'harmony', 'line']) : 'line') : f.kind == 'bridge' ? 'line' : f.kind == 'break' ? 'line' : f.op == 'sparse' || f.op == 'reveal' ? 'relay' : times ? t.laterSecond || 'answer' : 'line';
        (f.op == 'sparse' || f.op == 'reveal') && f.kind == 'verse' && (s.counter = 'answer');
        return s;
    });
    // a key lift for the last peak, in some songs (t.keyLift, overnight 11: a style-table property; a whole tone mostly, now
    // and then a semitone, drawn from the form; only a last peak that closes the form): its last bar the dominant of home, for
    // the way back round the loop and into the ending, which is in the home key
    const lr = pr(0x11F7), lifted = lr() < (t.keyLift || 0) && peaks.length > 1 && form[lastPeak].bars >= 8 && lastPeak == form.length - 1 ? musicPick(lr, [2, 2, 1]) : 0;

    // which slots play where: { slot: [from, to] } in bars
    const slots = ['kick', 'snare', 'hat', 'perc', 'bass', 'lead', 'chords', 'counter', 'second'];
    const layersOf = s =>
    {
        const { kind, energy, bars, i, times } = s, r = pr(0x77C + 389*i), half = bars >= 8 ? 4*Math.max(1, bars >> 3) : bars >> 1, L = {};
        const on = slot => (a.enter[slot] ?? 1) <= energy && !absent(slot == 'second' ? 9 : bandSlots.indexOf(slot));
        const all = (...list) => list.forEach(x => on(x) && (L[x] = [0, bars]));
        const force = (slot, from, to = bars) => absent(slot == 'second' ? 9 : bandSlots.indexOf(slot)) || (L[slot] = [from, to]);
        if (kind == 'intro')
        {
            const late = bars >> 1, rhythmSection = ['hat'];
            if (d.opening == 'hook') force('lead', 0), force('bass', 0), force('chords', bars >= 8 ? late >> 1 : late), force('hat', bars >= 8 ? late + 1 : late), bars >= 4 && force('kick', late);
            else if (d.opening == 'groove') force('kick', 0), force('hat', 0), force('bass', bars >= 4 ? late : 0), force('snare', late), force('chords', late), force('perc', bars >= 4 ? late : 0);
            else if (d.opening == 'filtered') force('chords', 0), force('bass', 0), force('kick', 0), force('hat', 0), force('snare', late), force('counter', late);
            else if (d.opening == 'call') force('lead', 0), force('counter', 0), force('chords', bars >= 4 ? late : 0), force('bass', 0), force('hat', late);
            else if (d.opening == 'pickup') force('bass', 0), force('chords', 0), force('snare', 1), force('kick', 0), force('hat', 0);
            else force('chords', 0), force('counter', 0), force('bass', late), force('hat', late), bars >= 8 && force('lead', late);
            // (a long opening's last arrival comes a bar after the others, whatever a hand's timing does)
            if (bars >= 8)
            {
                const at4 = ['hat', 'counter', 'kick', 'chords', 'bass', 'lead'].find(x => L[x] && L[x][0] == late);
                at4 && (L[at4][0] = late + 1);
            }
            // (a drumless style's opening: its kick and snare stay out)
            (a.enter.kick ?? 1) > 3 && delete L.kick;
            (a.enter.snare ?? 1) > 4 && delete L.snare;
            if (bars >= 8 && !Object.values(L).some(x => x[0] >= 4))
                force('counter', 4), L.lead || force('lead', 4);
        }
        else if (kind == 'verse' || kind == 'outro')
        {
            all('kick', 'snare', 'hat', 'bass', 'lead', 'chords');
            if (!times)
                on('perc') && bars >= 8 && force('perc', half), on('counter') && bars >= 8 && force('counter', half);
            else
                // a later verse: something gone at its top, something new
                all('perc', 'counter'), (r() < .5 ? force('second', bars >= 8 ? half : 0) : 0), energy < 3 && r() < .5 && L.chords && bars >= 8 && (L.counter ? L.chords[0] = half : 0);
            energy >= 3 && (all('perc', 'counter', 'second'), L.second && times == 0 && delete L.second); // (a first verse leaves the second voice to what follows)
            if (['reveal', 'sparse'].includes(s.op) && kind == 'verse')
                absent(9) ? force('counter', 2) : (force('second', 0), bars >= 8 && force('counter', 4));
            // (what leads to a drop gives up its bass for the last bar, in most: the drop is where it comes back)
            t.bassOutBeforeDrop && s.next && isPeak(s.next.kind) && bars >= 8 && L.bass && pr(0xB0 + i)() < .7 && (L.bass[1] = bars - 1);
            if (kind == 'outro')
                L.kick && (L.kick[1] = half), L.snare && (L.snare[1] = half), delete L.perc, delete L.second;
        }
        else if (kind == 'build')
        {
            all('kick', 'hat', 'bass', 'chords', 'lead', 'snare');
            L.snare && (L.snare[0] = bars >> 1), on('perc') && force('perc', bars >> 1), on('counter') && force('counter', 0);
            r() < .4 && L.kick && (L.kick[1] = Math.max(1, bars - 1));
            t.bassOutBeforeDrop && L.bass && bars >= 4 && (L.bass[1] = bars >> 1);
        }
        else if (kind == 'break')
        {
            const which = musicInt(r, 3);
            force('chords', 0);
            if (which == 0) force('lead', 0), force('counter', bars >> 1), force('second', 0);
            else if (which == 1) force('counter', 0), force('lead', 0), force('hat', bars >> 1), force('bass', bars >> 1);
            else force('bass', 0), force('lead', 0), force('hat', bars >> 1), force('second', bars >> 1);
            for (const slot of t.breakKeeps || [])
                force(slot, 0);
        }
        else if (kind == 'bridge')
        {
            all('bass', 'chords', 'lead', 'hat', 'perc');
            force('second', 0);
            energy >= 3 || r() < .6 ? all('kick', 'snare') : 0;
            force('lead', 0), bars >= 8 && force('counter', half);
            r() < .4 && L.kick && (L.kick[0] = half), r() < .4 && L.perc && delete L.perc;
        }
        else // a peak
        {
            all(...slots);
            // (a long peak gains its second voice half way, and any peak in drum and bass keeps one thing back)
            // (a peak is never thinner than the verses before it: where one had the second voice, so has the peak)
            s.finale || (form.slice(0, i).some(g => g.kind == 'verse' && g.energy >= 3) ? 0 : delete L.second), s.finale && energy >= 3 && force('second', 0);
            // (overnight 11: where it does, the counter hands over to it there, one extra line at a time, so the cap keeps both)
            // (and the second takes the counter's figure up, so a held one, a pad's or strings', takes nothing over: the cap chooses, as before)
            // (W8 review: the last peak too, its second voice from half way where it had it throughout: the cap kept one of the
            // two, so a long last peak had a part fewer than the long peak before it, which hands over)
            const handOver = bars >= 16 && !absent(9) && (!L.second || s.finale) && !t.noForcedSecond && force('second', 8);
            L.counter && (L.counter[0] = 0, handOver && !bandSustained.includes(instruments[9].type) && (L.counter[1] = 8));
        }
        (t.drums.percEvery) && !absent(3) && (L.perc = [0, bars]);
        // the last section thins before the loop comes round
        if (s.last && bars >= 8)
            for (const slot of ['perc', 'counter', 'hat'])
                if (L[slot] && L[slot][1] == bars && !(slot == 'perc' && t.drums.percEvery))
                {
                    L[slot][1] = bars - (s.peak ? 2 : 4);
                    break;
                }
        return L;
    };

    // THE LINEUP, the whole song's before any section is written (lineup fix): which parts play where, the role budget and
    // the featured extra as each section decides them; then the song read whole, its lineup as form
    const lineupOf = s =>
    {
        const { kind, i } = s, L = layersOf(s);
        // THE ROLE BUDGET (overnight 7): beside the tune, the bass and the chords, one more moving line at a time. A second voice
        // that answers or relays the tune takes the counter's place; one that holds a slow line or sings under the tune leaves it
        L.counter && L.second && ['answer', 'relay'].includes(s.second) && delete L.counter;
        // THE FEATURED EXTRA (overnight 11; Overnight 10's Ruling #2): where the counter and the second voice would both play
        // and only one more line fits (the voice cap, generate.js), the form says which this section features: the first of
        // its kind by the form's coin, a return the other one than the last of its kind. The cap chose by their note lengths,
        // which a reroll of the chords moves, so a chords reroll flipped them. The first build or break features the counter:
        // its filter opens into the peak (arrange-sound.js), the device that section carries
        // (W8 review: where the counter hands over to the second voice, one ending where the other begins, they take turns:
        // one extra line at a time, as the cap counts them (generate.js), so both stay, or half a long peak had neither)
        const both = L.counter && L.second && !absent(7) && !absent(9), room = Math.max(0, Math.min(1, (t.lines ?? 4) - ['bass', 'lead', 'chords'].filter(x => L[x]).length));
        const turns = both && (L.counter[1] <= L.second[0] || L.second[1] <= L.counter[0]);
        if (turns)
            s.featured = 'both';
        else if (both && room == 1)
        {
            const before = plan.slice(0, i).filter(g => g.kind == kind && g.featured).pop();
            // (W8 review: the last peak features the counter, the busier: after a peak that featured it, the alternation gave
            // the climax the second voice's slow line, thinner than the chorus before it)
            s.featured = s.finale ? 'counter' : before ? (before.featured == 'counter' ? 'second' : 'counter') : kind == 'build' || kind == 'break' || pr(0xFEA7 + 389*i)() < .5 ? 'counter' : 'second';
            // (W8 review: in a peak the one featured plays wherever either would have: a held second voice that came in half
            // way, the counter gone, left the first half with neither. A verse's or break's entries stay its own)
            const keep = L[s.featured], gone = L[s.featured == 'counter' ? 'second' : 'counter'];
            s.both = { counter: L.counter.slice(), second: L.second.slice() }; // (as planned, before the choice: lineupWhole)
            s.peak && (L[s.featured] = [Math.min(keep[0], gone[0]), Math.max(keep[1], gone[1])]);
            delete L[s.featured == 'counter' ? 'second' : 'counter'], s.chose = true;
        }
        else
            s.featured = L.counter && !absent(7) ? 'counter' : L.second && !absent(9) ? 'second' : null;
        return L;
    };
    // THE SONG'S LINEUP READ WHOLE (lineup fix; overnight3's rule, mc-arrangement-arch §5, layering as form): some part comes
    // in a bar or more after the song's first note, and some part leaves two bars or more before the loop comes round. W8's
    // last peak featuring the counter cut the one part that did either in some songs: the second voice, heard first in the
    // climax, or the counter, gone before it. Only a song whose lineup lacks one is changed, each way the song's own:
    const lineupWhole = Ls =>
    {
        const at = [], whole = plan.reduce((n, s) => (at.push(n), n + s.bars), 0);
        const read = () =>
        {
            const first = {}, last = {};
            Ls.forEach((L, i) => Object.entries(L).forEach(([slot, [a, b]]) => b > a && (first[slot] ??= at[i] + a, last[slot] = at[i] + b)));
            const start = Math.min(...Object.values(first));
            return { late: Object.values(first).some(x => x >= start + 1), early: Object.values(last).some(x => x <= whole - 2) };
        };
        let { late, early } = read();
        const f = plan.findIndex(s => s.finale), fin = plan[f];
        // (1) a last peak that cut a second voice heard nowhere before it, one that takes the counter's figure up: the two take
        // turns, the counter first, the second voice taking its figure over half way through the peak, as a long peak's
        // hand-over, and on to its planned end (the climax's new voice the part in late, the counter's leaving the part out
        // early). A held one, a pad's or strings', takes nothing over (jazzhop.test.js), and the drop's counter keeps its
        // first bars: (2) and (3) are its song's ways
        if (!(late && early) && fin && fin.chose && fin.featured == 'counter' && !bandSustained.includes(instruments[9].type) && !Ls.slice(0, f).some(L => L.second))
        {
            const { counter: c, second: v } = fin.both, half = Math.max(2, (fin.bars >> 1) & ~1);
            if (c[0] == 0 && v[0] <= half && half < Math.min(c[1], v[1]))
                Ls[f].counter = [0, half], Ls[f].second = [half, v[1]], fin.featured = 'both', fin.chose = false, ({ late, early } = read());
        }
        // (2) nothing in late: the first section builds in, its counter (else its second voice, its percussion) entering half
        // way, as a first verse's counter does; the song's first sound is then the band without it
        if (!late)
        {
            const L = Ls[0], bars = plan[0].bars, half = bars >= 8 ? 4*Math.max(1, bars >> 3) : bars >> 1;
            const slot = ['counter', 'second', 'perc'].find(x => L[x] && L[x][0] == 0 && L[x][1] > half && !(x == 'perc' && t.drums.percEvery));
            half >= 1 && slot && (L[slot][0] = half);
        }
        // (3) nothing out early: the last section thins before the loop comes round (layersOf), which a featured extra's span,
        // stretched over the voice it cut, had undone
        if (!early)
        {
            const n = Ls.length - 1, L = Ls[n], bars = plan[n].bars;
            const slot = bars >= 8 && ['counter', 'second', 'perc', 'hat'].find(x => L[x] && L[x][1] == bars && !(x == 'perc' && t.drums.percEvery));
            slot && (L[slot][1] = Math.max(L[slot][0] + 1, bars - (plan[n].peak ? 2 : 4)));
        }
    };
    const lineups = plan.map(lineupOf);
    lineupWhole(lineups);

    // (a pad gives up its major seventh, for the sixth if that fits, where the lead holds the root over it)
    const soften = (events, lead) =>
    {
        for (const e of events)
        {
            const c = e.chord, seventh = arrangeMod(c.root - 1, 12), six = arrangeMod(c.root + 9, 12);
            if (c.padPcs.includes(seventh) && lead.some(x => x.len >= 4 && x.step < e.at + e.len && x.step + x.len > e.at && arrangeMod(x.pitch, 12) == c.root))
            {
                const kept = c.padPcs.filter(x => x != seventh);
                harm.includes(six) && !kept.some(x => x == six || arrangeSemi(x, six)) && kept.push(six);
                c.pad = c.padPcs = kept;
            }
            // (overnight 8: a pad of four tones or more under a tune that sounds a tone outside it gives up its fifth, as a
            // player voicing a seventh under a tension would; the larger core banks sang their colour over full sevenths,
            // five pitch classes at once. Only in the voicing: the chord keeps its fifth for the proofreader and the bass)
            const fifth = arrangeMod(c.root + 7, 12);
            if (c.padPcs.length >= 4 && c.padPcs.includes(fifth) && c.tones.includes(fifth) &&
                lead.some(x => x.len >= 3 && x.step < e.at + e.len && x.step + x.len > e.at && !c.padPcs.includes(arrangeMod(x.pitch, 12)) && Math.abs(arrangeMod(x.pitch - fifth + 6, 12) - 6) >= 2))
                c.omitFifth = fifth;
        }
    };

    // ---- write it
    const proofStats = { touched: 0, total: 0 };
    // THE PROOFREADER (overnight 7: proof.js): a passage's pitched parts read together before any becomes a pattern
    // (staged: [{ slot, inst, notes: [{ step, len, pitch }] }], pitches in the part's own frame): the tune's held notes
    // put on their chord, then whatever still clashes for more than an eighth gives way, the part of lower rank first
    const proofGate = (staged, events, steps) =>
    {
        const beat = barSteps/beats, rank = { lead: 5, bass: 4, chords: 3, second: 2, counter: 1 };
        // (a struck note rings a beat past its end, or to the bar line where the chord changes: the player mutes it there)
        const changes = events.filter(e => e.at > 0 && e.at % barSteps == 0).map(e => e.at);
        const chordAt = step => (arrangeChordAt(events, step).pad || arrangeChordAt(events, step).tones).map(x => arrangeMod(x + d.key, 12));
        const parts = staged.map(p =>
        {
            const base = d.key + 12*(instruments[p.inst].octave || 0), ringing = ['pluck', 'bell', 'piano', 'mpiano', 'keys', 'chip', 'vibes', 'marimba', 'kalimba'].includes(instruments[p.inst].type),
                damped = ['vibes', 'marimba', 'kalimba'].includes(instruments[p.inst].type); // (overnight 11: damped where the part next strikes a second away, bake.js stepDamp)
            const notes = p.notes.map(x => ({ ...x, pitch: x.pitch + base, base }));
            const ps = notes.map(x => x.pitch), lane = ps.length ? [Math.min(...ps) - 2, Math.max(...ps) + 2] : [0, 0];
            notes.forEach(x => { const next = changes.find(c => c >= x.step + x.len) ?? steps, struck = damped ? Math.min(...notes.filter(y => y.step > x.step && Math.abs(y.pitch - x.pitch) >= 1 && Math.abs(y.pitch - x.pitch) <= 2).map(y => y.step)) : steps; x.ring = ringing ? Math.max(0, Math.min(beat, next - x.step - x.len, struck - x.step - x.len)) : 0; });
            return { part: p.slot, prio: rank[p.slot] ?? 0, notes, lane, ringing, damped };
        });
        // the tune's own held notes first (held, or ringing, a beat or more): one that is no tone of its chord and a
        // semitone from one moves to it
        for (const p of parts.filter(p => p.part == 'lead'))
            for (const x of p.notes)
            {
                // (overnight 8: a note that rings a beat or more into the next chord belongs to that chord, an anticipation)
                const into = events.find(e => e.at > x.step && e.at < x.step + x.len && x.step + x.len - e.at >= beat), tones = chordAt(into ? into.at : x.step);
                // (overnight 11: a mallet's line note only where written a beat or more: the player damps its runs, and what
                // else of its ring rubs is the other part's to give way; settled, its passing tones became repeated notes)
                if (x.len + (p.damped ? 0 : x.ring) >= beat && !tones.includes(arrangeMod(x.pitch, 12)) && tones.some(t => arrangeSemi(x.pitch, t)))
                {
                    // (a tone of the chord it rings into, in the scale or of its own chord too: no accidental its own chord lacks)
                    const own = chordAt(x.step), to = [-1, 1, -2, 2].map(k => x.pitch + k).find(q => tones.includes(arrangeMod(q, 12)) &&
                        (!into || scale.includes(arrangeMod(q - x.base, 12)) || own.includes(arrangeMod(q, 12))));
                    // (none, where the next chord's near tones are borrowed, an approach chord's say: a note that rings into it
                    // from before goes onto the change, where that tone is its own chord's)
                    const back = to === undefined && into && x.step < into.at ? [-1, 1, -2, 2].map(k => x.pitch + k).find(q => tones.includes(arrangeMod(q, 12))) : undefined;
                    to !== undefined ? (x.pitch = to, ++proofStats.touched) : back !== undefined && (x.len -= into.at - x.step, x.step = into.at, x.pitch = back, ++proofStats.touched);
                }
            }
        // (the bass and the melody's parts never edit each other, not even through the chords: a reroll of one must leave
        // the other. So two rounds: the melody's parts and the chords, no bass; then the bass and the chords, the melody's
        // parts heard but never moved)
        const melodic = ['lead', 'counter', 'second'], apart = (a, b) => a == 'bass' && melodic.includes(b) || b == 'bass' && melodic.includes(a);
        const first = proofRepair(parts.filter(p => p.part != 'bass'), steps, chordAt, { apart });
        const rank0 = parts.map(p => p.prio);
        parts.forEach(p => melodic.includes(p.part) && (p.prio = 9));
        const second = parts.some(p => p.part == 'bass') ? proofRepair(parts, steps, chordAt, { apart: (a, b) => apart(a, b) || melodic.includes(a) && melodic.includes(b) }) : { touched: 0 };
        parts.forEach((p, k) => p.prio = rank0[k]);
        proofStats.touched += first.touched + second.touched, proofStats.total += first.total;
        // (proofRepair works on the notes it is given, ring per note: back into each part, the dropped left out)
        parts.forEach((p, k) => staged[k].notes = p.notes.filter(x => !x.dead).map(x => ({ ...x, pitch: x.pitch - x.base })));
        return staged;
    };
    let said; // (the lead's last pitch, where the next section's line follows on it)
    let heardTop = null; // (overnight 7: the highest the verses and builds have sung so far, sounding)
    let firstSung = null; // (overnight 11: the first peak's lead, its mean pitch, the section's key aside)
    const sections = plan.map(s =>
    {
        const { bars, kind, energy, i } = s, steps = bars*barSteps, list = [], L = lineups[i], r = pr(0x5E3 + 211*i);
        const key = s.finale && lifted ? lifted : 0;
        // (in the lifted key, the last bar is home's dominant: a pitch class 7 - lift from the lifted tonic)
        const pivot = key ? (() => { const root = arrangeMod(7 - key, 12); return { degree: composeDegree(scale, root)[0], root, tones: [root, arrangeMod(root + 4, 12), arrangeMod(root + 7, 12)], bass: root, quality: 'dom', name: 'V' }; })() : undefined;
        // (an intro and a build read the end of the progression's eight, so they lead in)
        const from = kind == 'build' && bars < 8 ? 8 - bars : kind == 'intro' && s.op == 'none' && bars < 8 && d.opening == 'pickup' ? 8 - bars : 0;
        // (the section that follows: the next in the plan, or the loop's start after the last; overnight 7: this read s.next,
        // the form's entry, which has no .peak and no .finale, so a peak's own handoff never knew it)
        // (W8 review: after the last, the loop's start, not the form's first: a key-lifted peak's bass walked into the first
        // chorus where the loop came round to the verse after it, a tritone off the pivot)
        const follow = plan[i + 1] || plan[loopAt], nextBass = (progs[follow.letter] || progs.A)[follow.kind == 'build' && follow.bars < 8 ? 8 - follow.bars : 0][0][1].bass + (follow.finale ? lifted : 0) - key;
        const events = harmonyOf(s.letter, bars, from, s.closing && !key, pivot, plan.slice(0, i).filter(g => g.letter == s.letter && g.kind != 'intro').length);
        // THE HANDOFF INTO A PEAK (overnight 7: the critics heard choruses entered from an unrelated chord, V into IV): where
        // the next section is a peak that opens off the tonic, this one's last half bar is that chord's own dominant (a
        // seventh chord), so the peak arrives as a resolution; V into vi stays
        {
            const target = follow.peak && !s.peak && !key && !(follow.finale && lifted) && hn == 7 && !s.closing && bars >= 2 ?
                (progs[follow.letter] || progs.A)[follow.kind == 'build' && follow.bars < 8 ? 8 - follow.bars : 0][0][1] : null;
            const last = events[events.length - 1], r = target && arrangeMod(target.root + 7, 12);
            // (V into vi, the deceptive cadence, is an entry of its own: kept)
            if (target && target.root != 0 && last && last.chord.root != r && last.chord.root != target.root && !(last.chord.root == 7 && [8, 9].includes(target.root)))
            {
                const tones = [r, r + 4, r + 7, r + 10].map(x => arrangeMod(x, 12));
                const dom = { degree: composeDegree(scale, r)[0], root: r, tones, bass: r, quality: 'dom', name: 'V/' + (target.name || target.degree), pad: tones, padPcs: tones };
                const half = barSteps/2;
                if (last.len > half && last.at + last.len >= steps)
                    last.len -= half, events.push({ ...last, at: steps - half, len: half, chord: dom });
                else
                    last.chord = dom;
                s.handoff = dom.name;
            }
        }
        const put = (slot, notes, fixed = true) =>
        {
            const inst = slot == 'second' ? 9 : bandSlots.indexOf(slot), span = L[slot];
            if (!span || span[1] <= span[0])
                return;
            const keep = notes.filter(x => (fixed ? x.step : x[0]) >= span[0]*barSteps && (fixed ? x.step : x[0]) < span[1]*barSteps);
            // (a pitched part waits for the proofreader: every part is read together before any becomes a pattern)
            if (fixed && !absent(inst))
                return void staged.push({ slot, inst, notes: keep.map(x => ({ ...x, len: Math.min(x.len, span[1]*barSteps - x.step) })) });
            const p = add(inst, bars, fixed ? keep.map(x => tuple({ ...x, len: Math.min(x.len, span[1]*barSteps - x.step) })) : keep, fixed);
            p >= 0 && list.push([p, 0, bars]);
        };
        const staged = [];
        // (lineup fix, Jazz-hop's crowd: chordToneLines keeps a line to four pitch classes over a four-note chord, but a written
        // ninth, t.writtenNinths, has five, and W8's last peak and long peaks kept a busy extra line throughout, so the bass,
        // the tune, the rootless chord and the line sounded five at once (proof-gate: 9.7% of the sounding steps, then 10.3%).
        // Where the parts already written sound four pitch classes over a note of the counter or the second voice, it takes a
        // tone of the chord among them, up to a fourth away, before one that makes a fifth. Else none: the nearest as before.
        // The bass is read as its chord's bass note, never its written line: the bass and the melody's parts never edit each
        // other, so a reroll of the drums, which the bass follows, or of the bass leaves the lines as they were)
        const unheard = () => 0, crowds = (x, ch, pcs) =>
        {
            if (!t.writtenNinths || pcs.length < 5)
                return unheard;
            const here = new Set(staged.filter(p => p.slot != 'bass').flatMap(p => p.notes.filter(y => y.step < x.step + x.len && y.step + y.len > x.step).map(y => arrangeMod(y.pitch, 12))));
            L.bass && here.add(arrangeMod(ch.bass ?? ch.root, 12));
            return here.size >= 4 ? p => here.has(arrangeMod(p, 12)) ? 0 : 1 : unheard;
        };
        // drums
        const so = { i, fill: s.fill && (L.snare || L.perc), fillAt: i, again: s.times || s.finale ? { times: s.times, finale: s.finale } : null, build: kind == 'build' };
        const rows = drumRows(s.groove, bars, so);
        s.drumWays = so.ways;
        if (kind == 'build' && L.snare)
        {
            // a build's snare: quarters, then eighths, then sixteenths, rising
            if (!blockEuclidSetting(euclid.snare) && !t.gentle)
            {
                rows.snare = [];
                const span = steps - L.snare[0]*barSteps;
                // (overnight 11: a build heard again rolls its own way, drawn from the drums' seed: eighths from the start,
                // or quarters straight into sixteenths)
                const roll = s.times ? 1 + musicInt(musicSeeded((((d.drumSeed ^ 0x3A0D) + 31*i) ^ 0xB11D) || 1), 2) : 0;
                for (let k = L.snare[0]*barSteps; k < steps; )
                {
                    const left = steps - k, gap = roll == 1 ? (left > barSteps/2 ? 2 : 1) : roll == 2 ? (left > span*.5 ? 4 : 1) : left > span*.5 ? 4 : left > barSteps/2 ? 2 : 1;
                    rows.snare.push([k, 0, 1, +(.4 + .52*(1 - left/span)).toFixed(2)]), k += gap;
                }
            }
        }
        for (const row of ['kick', 'snare', 'hat'])
            put(row, rows[row], false);
        if (L.perc)
        {
            const keep = rows.perc.filter(x => x[0] >= L.perc[0]*barSteps && x[0] < L.perc[1]*barSteps);
            // (a cymbal slot: a crash where the percussion enters, not a ride)
            const p = add(3, bars, instruments[3].type == 'cymbal' ? keep.filter(x => x[0] % (4*barSteps) == 0).concat(keep.some(x => x[0] % (4*barSteps) == 0) ? [] : [[L.perc[0]*barSteps, 0, 1, .7]]) : keep, false);
            p >= 0 && list.push([p, 0, bars]);
        }
        // the lead, then what answers it
        const centre = s.peak ? reg.chorus : s.op == 'sequence' ? reg.verse + 2 : s.kind == 'build' && s.times && t.buildLift ? reg.verse + t.buildLift : reg.verse;
        const again = typeof coreVaryTune == 'function' ? (tune, chords, salt = 0) => coreVaryTune(tune, chords, harm, barSteps, salt ? ['recast', 'breathe'] : ['recast', 'ornament'], musicSeeded((d.melodySeed ^ (0x5EC0 + 31*i + 0x1000*salt)) || 1)) : null;
        let sung = coreSung && arrangeCoreLine(core, progs, s, bars, barSteps, (s.peak ? reg.chorus : reg.verse) - d.key - leadOct, [reg.lo - d.key - leadOct, reg.hi - d.key - leadOct], reg.verse - d.key - leadOct, again);
        // (a recap sings the core's chorus only above the verses heard: where a narrow register put the verse up an octave
        // under its floor, the written chorus would land under it; the theme's operations then, as before overnight 8)
        s.op == 'recap' && sung && sung.length && heardTop !== null && Math.max(...sung.map(x => x.pitch)) + key <= heardTop && (sung = null);
        // (overnight 8: a sung core keeps to the song's own scale but for its chord's tones: a pentatonic song sings its
        // parent scale's cores in its five notes, and a borrowed passing note stays only where its chord has it. The
        // nearest tone of the scale, its chord's first)
        // (round 2's critic: a note moved early rings a beat or more into the next chord, maybe a reharmonised one; it is
        // fitted to that chord, and moved to its tone where it would sound a semitone off it)
        for (const x of sung || [])
        {
            const into = events.find(e => e.at > x.step && e.at < x.step + x.len && x.step + x.len - e.at >= 4);
            const own = events.filter(e => e.at <= x.step).pop().chord, toneOf = (c, p) => c.tones.includes(arrangeMod(p, 12)) || (c.pad || []).includes(arrangeMod(p, 12));
            const ch = into ? into.chord : own, tone = p => toneOf(ch, p);
            const rub = into && !tone(x.pitch) && (ch.pad || ch.tones).some(t => arrangeSemi(x.pitch, t));
            if (!rub && (scale.includes(arrangeMod(x.pitch, 12)) || toneOf(own, x.pitch)))
                continue;
            // (a rub moves to a tone of the chord it rings into that is in the scale or of its own chord: no accidental its
            // own chord lacks; none, and the nearest tone of the scale below)
            const fit = rub ? [-1, 1, -2, 2].map(k => x.pitch + k).filter(tone).find(p => scale.includes(arrangeMod(p, 12)) || toneOf(own, p)) : undefined;
            // (none, where the chord's near tones are borrowed: the note was moved early into it; it goes back onto the
            // change, where the chord's tone is its own)
            const back = rub && fit === undefined && x.step < into.at && [-1, 1, -2, 2].map(k => x.pitch + k).find(tone);
            if (back !== undefined && back !== false)
            {
                x.len -= into.at - x.step, x.step = into.at, x.pitch = back;
                continue;
            }
            if (fit !== undefined || scale.includes(arrangeMod(x.pitch, 12)) || toneOf(own, x.pitch))
            {
                x.pitch = fit ?? x.pitch;
                continue;
            }
            const near = [-1, 1, -2, 2].map(k => x.pitch + k).filter(p => scale.includes(arrangeMod(p, 12)));
            x.pitch = near.find(tone) ?? near[0] ?? x.pitch;
        }
        let lead = s.op == 'none' ? [] : sung ? sung : lineFor(theme, s.op, events, bars, centre, i, leadOct, { close: s.closing && !key && events[events.length - 1].chord.root == 0 ? 0 : undefined, prev: said === undefined || s.peak && said - key < centre - d.key - leadOct ? undefined : said - key, under: s.finale ? 0 : 3, land: s.peak ? 4 : undefined });
        // (into the lifted key's pivot bar, the lead lets go)
        key && (lead = lead.filter(x => x.step < steps - barSteps/2));
        L.lead && (lead = lead.filter(x => x.step >= L.lead[0]*barSteps && x.step < L.lead[1]*barSteps)), L.lead || (lead = []);
        // (the tune's floor, overnight 7: the line writer's window is soft, and round 2's critic heard a Lo-fi verse sink to
        // G3 under its chords; a section under the floor by more than a whole tone goes up an octave, whole, where it fits)
        // (overnight 8: a sung core's verse stays under its chorus: round 2's critics heard the floor lift a verse alone)
        if (lead.length && Math.min(...lead.map(x => x.pitch)) + d.key + leadOct < reg.lo - 2 && Math.max(...lead.map(x => x.pitch)) + 12 + d.key + leadOct <= reg.hi &&
            !(sung && sung.chorusTop !== undefined && Math.max(...lead.map(x => x.pitch)) + 12 >= sung.chorusTop))
            lead = lead.map(x => ({ ...x, pitch: x.pitch + 12 }));
        // THE PEAK SINGS HIGHER (overnight 7: the critics heard choruses and drops below their verses; DnB's first drop was
        // no higher than its verse in half the songs): a peak whose top is no higher than any verse's before it goes up an
        // octave where the lead's register has room; the verses and builds keep count
        if (lead.length)
        {
            const top = Math.max(...lead.map(x => x.pitch)) + key;
            if (s.peak && heardTop !== null && top <= heardTop && top + 12 + d.key + leadOct <= reg.hi)
                lead = lead.map(x => ({ ...x, pitch: x.pitch + 12 }));
            !s.peak && (kind == 'verse' || kind == 'build') && (heardTop = Math.max(heardTop ?? -99, top));
        }
        // THE LAST PEAK SINGS NO LOWER THAN THE FIRST (overnight 11): an octave up where the lead's register has room
        if (lead.length && s.peak)
        {
            const mean = lead.reduce((x, y) => x + y.pitch, 0)/lead.length;
            s.finale && firstSung !== null && mean < firstSung - 1 && Math.max(...lead.map(x => x.pitch)) + key + 12 + d.key + leadOct <= reg.hi && (lead = lead.map(x => ({ ...x, pitch: x.pitch + 12 })));
            firstSung === null && (firstSung = mean);
        }
        // PASSING TONES (overnight 7): a written line moves by step more often than ours did (the corpus: two moves in three,
        // ours one in two, a third of them thirds). A note of a beat or more that a third follows gives its second half to the
        // scale tone between, so the third is two steps (a core's own tune is left as its author wrote it; the melody's seed)
        if (!sung && lead.length > 1)
        {
            const pass = musicSeeded((d.melodySeed ^ (0x9A55 + 31*i)) || 1), out = [];
            lead.forEach((x, k) =>
            {
                const y = lead[k + 1], gap = y ? Math.abs(y.pitch - x.pitch) : 0;
                const between = y && gap >= 3 && gap <= 4 ? [...Array(gap - 1).keys()].map(j => Math.min(x.pitch, y.pitch) + j + 1).filter(p => scale.includes(arrangeMod(p, 12))) : [];
                if (between.length == 1 && x.len >= barSteps/beats && y.step - x.step - x.len < 2 && x.step + x.len <= y.step && pass() < .6)
                {
                    const half = Math.max(2, (x.len >> 1) & ~1);
                    out.push({ ...x, len: half }, { ...x, step: x.step + half, len: x.len - half, vel: +(x.vel*.9).toFixed(2), pitch: between[0] });
                }
                else
                    out.push(x);
            });
            lead = out;
        }
        // (overnight 10, Q5: a style that breathes, t.leadThin, leaves out that share of its tune's short notes off the
        // beat, so the line rests; the bar's first note stays, and a core's own tune is left as its author wrote it)
        if (t.leadThin && !sung && !s.peak && lead.length > 2) // (a peak sings its whole line: the song still builds)
        {
            const thin = musicSeeded((d.melodySeed ^ (0x7417 + 31*i)) || 1), beat = barSteps/beats;
            lead = lead.filter((x, k) => !k || x.len > beat/2 || x.step % beat == 0 || lead[k - 1] && Math.floor(lead[k - 1].step/barSteps) != Math.floor(x.step/barSteps) || thin() >= t.leadThin);
        }
        L.lead && put('lead', lead);
        { const x = lead[lead.length - 1]; said = x && steps - x.step - x.len < barSteps ? x.pitch + key : undefined; }
        {
            const variant = s.peak ? (s.finale || plan.filter(g => g.peak).length < 2 ? 10 : 1) : s.times;
            // (a return's bass answers itself an octave up in about half the returns: the bass's own seed)
            const again = s.times || variant >= 10 ? { times: s.times, finale: variant >= 10, up: !!s.times && musicSeeded(((d.bassSeed ^ 0xBA56) + 31*i) || 1)() < .5 } : null;
            L.bass && put('bass', bassLine(events, bars, s.bass, variant, nextBass, s.peak, rows.kick, again));
        }
        // (and where the second voice takes the tune over)
        const pair = 2*barSteps, relayed = own4 && L.second && s.second == 'relay' ? events.filter(e => lead.filter(x => Math.floor(x.step/pair) == Math.floor(e.at/pair)).length < 2).map(e => ({ step: e.at, len: e.len, pitch: e.chord.root })) : [];
        soften(events, lead.concat(relayed));
        // (the last peak's second half never settles onto fewer chords: it is the top of the song)
        const turned = s.peak && bars >= 16 ? rhythms[rhythms[1] == s.rhythm ? 0 : 1] : null, strikes = x => arrangeComp[x] ? arrangeComp[x].length : x.startsWith('broken') ? 8 : 1;
        L.chords && put('chords', chordsPart(events, bars, s.rhythm, { i, energy, tune: L.lead ? lead : [], other: s.finale && turned && strikes(turned) < strikes(s.rhythm) ? null : turned,
            again: s.times || s.finale ? { times: s.times, finale: s.finale, peak: s.peak } : null }));
        const mr = salt => musicSeeded((d.melodySeed ^ (salt + 97*(s.peak ? 7 : s.times))) || 1);
        if (L.counter && !absent(7))
        {
            const oct = 12*(instruments[7].octave || 0), top = lead.length ? Math.max(...lead.map(x => x.pitch)) + leadOct : centre - d.key + 5;
            const c = { ...o, steps, center: centre - d.key - oct - (s.counter == 'line' ? 4 : 3), window: [Math.max(-3, reg.lo) - d.key - oct, top - 1 - oct], arpEvery: t.arpEvery || (s.peak && d.counterDensity > .55 && d.bpm < 150 ? 1 : 2), hook: theme.hook.notes.map(x => x[0]), leadShift: leadOct - oct, theme, want: s.peak || s.kind == 'break' ? .8 : .5, wander: own4, led: own4, padShift: chordsOct - oct };
            c.window[1] < c.window[0] + 12 && (c.window[0] = c.window[1] - 12);
            // (overnight 11: and a style's peak line on a struck kalimba or piano, t.pluckedLine: one held tone a chord was near-silent)
            c.struck = ['pluck', 'chip'].includes(instruments[7].type) || !!(t.pluckedLine && s.peak);
            // (an answer with no room becomes a line; where the second voice has the line, an ostinato)
            c.instead = L.second && s.second == 'line' ? 'pedal' : 'line', c.took = s.counter;
            let written = arrangeCounter(s.counter, mr(0xC0), c, events, lead);
            // (overnight 11: a planned line that would say nothing in its span, where the tune left it no room, plays its
            // other ways in turn: whether it sounds is the form's, never the chords' or the tune's)
            const inSpan = (w, span) => w.some(x => x.step >= span[0]*barSteps && x.step < span[1]*barSteps);
            for (const role of [c.instead, 'pedal', 'line', 'arp'])
                inSpan(written, L.counter) || (c.took = role, written = arrangeCounter(role, mr(0xC0), c, events, lead));
            proofNoteSet(written, step => arrangeChordAt(events, Math.min(steps - 1, step)), 3, c.window);
            // (over the four-note chords of Lo-fi and DnB the counter moves among the chord's own
            // pitch classes: a line, but no fifth pitch class at once)
            t.chordToneLines && written.forEach((x, k) =>
            {
                const ch = arrangeChordAt(events, Math.min(steps - 1, x.step)), pcs = ch.pad || ch.tones;
                const ok = p => pcs.includes(arrangeMod(p, 12)) && p >= c.window[0] && p <= c.window[1], was = k ? written[k - 1].pitch : null, fifth = crowds(x, ch, pcs);
                // (the nearest of the chord's tones, and not the line's last note again where another is as near or a step further)
                const to = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5].slice(0, fifth == unheard ? 5 : 11).map(j => x.pitch + j).filter((p, j) => ok(p) && (j < 5 || !fifth(p))).sort((p, q) => fifth(p) - fifth(q) || (p == was) - (q == was) || Math.abs(p - x.pitch) - Math.abs(q - x.pitch))[0];
                to !== undefined && (x.pitch = to);
            });
            // (W8 review: a style's peak counter softer, t.peakCounterVel: House's drop counter, an arpeggio of 54-120 notes where it
            // had about 20, came as loud as the lead)
            s.peak && t.peakCounterVel && written.forEach(x => x.vel = +(x.vel*t.peakCounterVel).toFixed(2));
            s.counterRole = c.took, s.counterAs = { arpEvery: c.arpEvery, struck: c.struck }, s.counterWritten = written, put('counter', written);
        }
        if (L.second && !absent(9))
        {
            const oct = 12*(instruments[9].octave || 0), role0 = s.second;
            const c = { ...o, steps, center: centre - d.key - oct - 6, window: [Math.max(-12, reg.lo - 8) - d.key - oct, centre + 5 - d.key - oct] };
            // (the lead's pitches as this voice writes them)
            c.struck = ['pluck', 'chip'].includes(instruments[9].type), c.leadShift = 0, c.wander = own4, c.padShift = chordsOct - oct, c.center += t.secondLift || 0;
            c.hook = theme.hook.notes.map(x => x[0]), c.theme = theme, c.center += role0 == 'relay' ? 6 : 0, c.window[1] += role0 == 'relay' ? 4 : 0;
            const there = lead.map(x => ({ ...x, pitch: x.pitch + leadOct - oct }));
            let role = s.second;
            role == 'harmony' && !there.length && (role = 'line');
            role == 'answer' && !there.length && (role = 'line');
            // (never the counter's own job: two lines of the same kind are one line, doubled)
            c.instead = bandSustained.includes(instruments[9].type) ? 'line' : 'pedal';
            // (overnight 11 review: where the counter hands over to it, the two never sound together: it takes the counter's
            // figure up, as busy, in its own sound and register, so a long peak's second half is never the thinner)
            const after = L.counter && L.counter[1] == L.second[0] && L.second[0] > 0 && s.counterWritten;
            after && (role = s.counter, Object.assign(c, s.counterAs));
            !after && role == s.counterRole && (role = s.finale && there.length && role != 'harmony' ? 'harmony' : role == 'line' ? (bandSustained.includes(instruments[9].type) ? 'harmony' : 'pedal') : 'line');
            role == 'harmony' && !there.length && (role = 'line');
            // (overnight 9: a pad or strings as the second holds: one guide tone a chord, struck on the change.
            // Moving through a line, its slow swell and long release smeared note into note: the user heard
            // it as "out of key", "dissonant", "overlapping")
            bandSustained.includes(instruments[9].type) && (role = 'line', c.held = true);
            let voiced = arrangeCounter(role, mr(after ? 0xC0 : 0x2D), c, events, there);
            for (const other of ['line', 'pedal', 'arp'])
                voiced.some(x => x.step >= L.second[0]*barSteps && x.step < L.second[1]*barSteps) || bandSustained.includes(instruments[9].type) && other != 'line' || (voiced = arrangeCounter(other, mr(after ? 0xC0 : 0x2D), c, events, there));
            proofNoteSet(voiced, step => arrangeChordAt(events, Math.min(steps - 1, step)), 3, c.window);
            // (Lo-fi's and DnB's: among the chord's own pitch classes, as their counter-lines)
            t.chordToneLines && voiced.forEach((x, k) =>
            {
                const ch = arrangeChordAt(events, Math.min(steps - 1, x.step)), pcs = ch.pad || ch.tones;
                const ok = p => pcs.includes(arrangeMod(p, 12)) && p >= c.window[0] && p <= c.window[1], was = k ? voiced[k - 1].pitch : null, fifth = crowds(x, ch, pcs);
                // (the nearest of the chord's tones, and not the line's last note again where another is as near or a step further)
                const to = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5].slice(0, fifth == unheard ? 5 : 11).map(j => x.pitch + j).filter((p, j) => ok(p) && (j < 5 || !fifth(p))).sort((p, q) => fifth(p) - fifth(q) || (p == was) - (q == was) || Math.abs(p - x.pitch) - Math.abs(q - x.pitch))[0];
                to !== undefined && (x.pitch = to);
            });
            // (overnight 9: a held tone is never the counter's note under it: a held guide tone under a moving guide-tone
            // line is that line, doubled. It takes the nearest other tone of its chord, in its window)
            c.held && s.counterWritten && voiced.forEach(x =>
            {
                const under = s.counterWritten.filter(m => m.step <= x.step && m.step + m.len > x.step).map(m => arrangeMod(m.pitch, 12));
                if (!under.includes(arrangeMod(x.pitch, 12)))
                    return;
                const ch = arrangeChordAt(events, Math.min(steps - 1, x.step)), pcs = ch.pad || ch.tones;
                const to = [-1, 1, -2, 2, -3, 3, -4, 4, -5, 5].map(j => x.pitch + j).find(q => pcs.includes(arrangeMod(q, 12)) && !under.includes(arrangeMod(q, 12)) && q >= c.window[0] && q <= c.window[1]);
                to !== undefined && (x.pitch = to);
            });
            put('second', voiced);
        }
        // THE PROOFREADER (overnight 7: proof.js; proofGate, above)
        proofGate(staged, events, steps);
        for (const p of staged)
        {
            const q = add(p.inst, bars, p.notes.map(x => tuple(x)), true);
            q >= 0 && list.push([q, 0, bars]);
        }
        // NO SILENT BAR: a bar in which nothing would sound holds its chord
        const heard = new Uint8Array(bars);
        for (const [p] of list)
            for (const x of patterns[p].notes)
                for (let b = Math.floor(x[0]/barSteps); b <= Math.min(bars - 1, Math.floor((x[0] + Math.max(1, x[2]) - 1)/barSteps)); ++b)
                    patterns[p].inst == 3 && instruments[3].type == 'crackle' || (heard[b] = 1);
        for (let b = 0; b < bars; ++b)
            if (!heard[b])
            {
                const c = arrangeChordAt(events, b*barSteps), base = d.key + chordsOct;
                const v = arrangeVoice([{ at: 0, len: barSteps, chord: c }], { lo: -9 - base, hi: 8 - base, voicing: 'open', held: true, base, scale })[0].list;
                const p = add(6, 1, v.map(q => tuple({ step: 0, len: barSteps, vel: .6, pitch: q })), true);
                p >= 0 ? list.push([p, b, b + 1]) : list.push([add(4, 1, [tuple({ step: 0, len: barSteps, vel: .7, pitch: bassRoot(c.bass) })], true), b, b + 1]);
            }
        const perBar = [...Array(bars).keys()].map(b => arrangeChordAt(events, b*barSteps));
        const section = { name: kind, bars, chords: perBar.map(c => composeDegree(scale, c.root)[0]), patterns: list };
        perBar.some(c => c.quality != 'd') && (section.qualities = perBar.map(c => String(c.quality)));
        key && (section.key = key);
        kind == 'build' ? section.sweep = [.3, 1] : kind == 'intro' ? section.sweep = [d.opening == 'filtered' ? .25 : .55, 1] : kind == 'break' && (section.sweep = [.85, .55]);
        s.lead = lead, s.L = L, s.events = events;
        return section;
    });

    // ---- the dropped beat and the sound's movement (arrange-sound.js, if the player has it)
    // (overnight 9: no risers: the user rated them bad in every style)
    const dr = pr(0x0D0B);
    if (t.dropBeat !== false && dr() < .5)
        form.forEach((f, i) =>
        {
            if (!i || !isPeak(f.kind) || form[i - 1].energy >= f.energy)
                return;
            const before = sections[i - 1], cut = before.bars*barSteps - barSteps/beats;
            before.patterns = before.patterns.map(([p, from, to]) =>
            {
                const pat = patterns[p];
                if (!pat || ![0, 2, 3, 4].includes(pat.inst) || from || to != before.bars || pat.bars != before.bars)
                    return [p, from, to];
                const q = add(pat.inst, pat.bars, pat.notes.filter(x => x[0] < cut).map(([s, dd, l, ...rest]) => [s, dd, Math.min(l, Math.max(1, cut - s)), ...rest]), pat.fixed);
                return q >= 0 ? [q, from, to] : [p, from, to];
            });
        });
    const song = { master: { ...d.master } };
    typeof arrangeSound == 'function' && arrangeSound({ t, a, d, o, master: song.master, plan, sections, instruments, add, pr, barSteps, isPeak, lastPeak, patterns, scale });

    let endEvents = null;
    // ---- THE ENDING, after the loop: a cadence, a hit, or a fade, in the home key
    {
        // (overnight 11 review: in the home key after a key lift too: the lifted peak's last bar is home's dominant, the way back
        // round the loop and the way into the ending both; an ending in the lifted key left that dominant unresolved)
        const er = pr(0x0E7D), gentle = t.gentle;
        const kind = musicPick(er, t.ending?.kinds || (gentle ? ['fade', 'fade', 'cadence'] : ['cadence', 'cadence', 'hit', 'fade']));
        const endRitard = t.ending?.ritard ?? .3, B = barSteps, list = [], put = (p, f, to) => p >= 0 && to > f && list.push([p, f, to]);
        // (a fade walks, then holds home two bars: after an outro, which already wound down, it walks two
        // bars; else as long as the style says, t.ending.fadeBars, default 8: overnight 11, Lo-fi #3)
        const outro = form[form.length - 1].kind == 'outro', walkBars = (outro ? 4 : musicPick(pr(0x0E7F), t.ending?.fadeBars || [8])) - 2;
        const homeOf = x => { const c = arrangeChord(x, harm); colour(c); return c; };
        const home = homeOf(hn == 7 ? (mode == 'minor' ? 'i' : 'I') : 0), [p1, p2] = hn == 7 ? musicPick(er, arrangeCadences[harmName] || (mode == 'minor' ? arrangeCadences.minor : arrangeCadences.major)).map(homeOf) : [homeOf(3), homeOf(2)];
        n == 5 && scale[1] == 1 && (home.tones = [0, 7], home.padPcs = home.pad = [0, 7]);
        const events = kind == 'fade' ? harmonyOf('A', walkBars, walkBars < 6 ? 8 - walkBars : 0).concat([{ at: walkBars*B, len: 2*B, chord: home }]) :
            (kind == 'cadence' ? [{ at: 0, len: B, chord: p1 }, { at: B, len: B, chord: p2 }, { at: 2*B, len: 2*B, chord: home }] : [{ at: 0, len: B, chord: p2 }, { at: B, len: 2*B, chord: home }]);
        endEvents = events;
        const bars = kind == 'fade' ? walkBars + 2 : kind == 'cadence' ? 4 : 3, hold = bars - 2;
        // the lead: the hook's last word on the way home
        const centre = reg.chorus - d.key - leadOct;
        const walk = kind == 'fade' ? arrangeLine(themeLine(theme, 'sparse', hold), events, { ...o, prev: said, steps: hold*B, center: reg.verse - d.key - leadOct, window: [reg.lo - d.key - leadOct, reg.hi - d.key - leadOct] }) :
            arrangeLine([{ cell: hold >= 2 ? theme.hook : themeFragment(theme.hook, true), at: 0, rise: 0, gain: .95 }], events, { ...o, prev: said, steps: hold*B, center: centre - 2, window: [reg.lo - d.key - leadOct, reg.hi - d.key - leadOct] });
        const spoken = walk.filter(x => x.step + x.len <= hold*B), target = composeNearest(0, spoken.length ? spoken[spoken.length - 1].pitch : centre);
        arrangeSettle(walk, events, { ...o, steps: bars*B });
        soften(events, spoken.concat([{ step: hold*B, len: 2*B, pitch: target }]));
        const base = d.key + chordsOct, voiced = arrangeVoice(events, { lo: -9 - base, hi: reg.verse - 1 - base, voicing: d.voicing, held: held6, base, scale, rootless: !!t.rootlessEnding });
        const toTuple = list => list.map(tuple);
        const bassNotes = kind == 'fade' ? bassLine(events.filter(e => e.at < hold*B), hold, d.bassMethod, 0) : bassLine(events.filter(e => e.at < hold*B), hold, plan[lastPeak] ? plan[lastPeak].bass : d.bassMethod, 1, home.bass);
        // (the ending's pitched parts through the proofreader too)
        const ending = proofGate([{ slot: 'chords', inst: 6, notes: voiced.flatMap(e => e.list.map(p => ({ step: e.at, len: e.len, vel: e.at >= hold*B ? .82 : .72, pitch: p }))) },
            { slot: 'bass', inst: 4, notes: bassNotes.concat([{ step: hold*B, len: 2*B, vel: .92, pitch: bassRoot(home.bass) }]) },
            { slot: 'lead', inst: 5, notes: spoken.concat([{ step: hold*B, len: 2*B, vel: kind == 'fade' ? .6 : .88, pitch: target }]) }].filter(p => !absent(p.inst)), events, bars*B);
        for (const p of ending)
            put(add(p.inst, bars, toTuple(p.notes), true), 0, bars);
        if (kind == 'fade')
        {
            const rows = drumRows('A', 4, { i: 99 });
            // (the beat through four bars of the walk at most; after an outro, whose kick already left, the hats
            // carry on to the held chord)
            const beat = Math.min(4, hold);
            !outro && (a.enter.kick ?? 1) <= 2 && put(add(0, 4, rows.kick), 0, beat);
            put(add(2, 4, rows.hat), 0, beat);
            t.drums.percEvery && put(add(3, 4, grooves.A.perc.filter(x => x[0] < 4*B)), 0, bars);
            sections.push({ name: 'ending', bars, chords: [...Array(bars).keys()].map(b => composeDegree(scale, arrangeChordAt(events, b*B).root)[0]), patterns: list, gain: [1, .4], ritard: .25 });
        }
        else
        {
            const drummed = (a.enter.kick ?? 1) <= 2;
            if (drummed)
            {
                const rows = drumRows('B', Math.max(1, hold), { i: 99, fill: true, fillAt: 1 });
                for (const [k, row] of [[0, 'kick'], [1, 'snare'], [2, 'hat']])
                    put(add(k, hold, rows[row].filter(x => x[0] < hold*B)), 0, hold);
                put(add(0, 1, [[0, 0, 1, 1]]), hold, hold + 1), put(add(1, 1, [[0, 0, 1, .9]]), hold, hold + 1);
            }
            instruments[3].type == 'cymbal' && put(add(3, 1, [[0, 0, 1, .85]]), hold, hold + 1);
            sections.push({ name: 'ending', bars, chords: [...Array(bars).keys()].map(b => composeDegree(scale, arrangeChordAt(events, b*B).root)[0]), patterns: list, ...(kind == 'cadence' && endRitard ? { ritard: endRitard } : {}) });
        }
    }

    arrangeTrace = plan.map(s => ({ kind: s.kind, op: s.op, letter: s.letter, groove: s.groove, counter: s.counter, second: s.second, rhythm: s.rhythm, bass: s.bass, layers: s.L, events: s.events, finale: s.finale, peak: s.peak, energy: s.energy, bars: s.bars, lifted: s.finale ? lifted : 0, featured: s.featured, chose: !!s.chose, drumWays: s.drumWays }));
    arrangeTrace.push({ kind: 'ending', events: endEvents });
    arrangeTrace.proof = proofStats;
    arrangeTrace.core = core ? core.id : null, arrangeTrace.coreSung = !!coreSung, arrangeTrace.coreVary = core && core.vary || null;
    // (holes in the list of instruments are silent slots)
    for (let i = 0; i < instruments.length; ++i)
        instruments[i] = instruments[i] || { type: 'none', vol: 0 }, instruments[i].type != 'none' && d.voiceRev && (instruments[i].voiceRev = d.voiceRev);
    return {
        v: 1, name: d.name, bpm: d.bpm, key: d.key, scale: scale.slice(), parallel: false,
        beatsPerBar: beats, swing: d.swing, seed: d.variationSeed,
        instruments, patterns,
        sections, order: sections.map((s, i) => i), loop: loopAt, loopEnd: sections.length - 1,
        master: song.master,
        edit: { style: t.key, pinned, draws: d, ...(d.palette ? { palette: d.palette } : {}) },
    };
}
