'use strict';

///////////////////////////////////////////////////////////////////////////////
// techno.js - the techno style
//
// SP13KTRA's music (its music.js, musicBakeSteps) as a style: its tempos, scales, grooves,
// step patterns, root walk, melody rule, kit and timbres, drawn the way it draws them.
// What is new is the form. SP13KTRA always plays 128 beats in one shape; here a song is a
// list of sections drawn from a few shapes, each 4 to 16 bars, and each kind of section
// has its own chord walk. The loop returns to after the intro, so the intro plays once.
//
// The instruments are always these, in this order (generate.js relies on it):
//   0 kick, 1 snare, 2 hat, 3 bass, 4 and 5 the lead's two voices (a hair apart in tune,
//   one each side, as SP13KTRA's), 6 pad, 7 open hat (overnight 3), 8 none (the riser, retired overnight 9)
// The bass, the lead and the pad are SP13KTRA's melodic stem: they follow the filter
// sweep, pump on the beat and feed the echo.
//
// Harmony is parallel, as SP13KTRA's: a chord moves its whole bar by the chord's root.
//
// Called from: generate.js (through musicStyles).
///////////////////////////////////////////////////////////////////////////////

// the shapes a song can take, as kinds of section
const technoShapes =
[
    ['intro', 'phrase', 'lead', 'phrase', 'break', 'drop'],   // SP13KTRA's own
    ['intro', 'lead', 'phrase', 'lead', 'break', 'drop'],
    ['intro', 'phrase', 'lead', 'break', 'drop', 'lead'],
    ['intro', 'lead', 'break', 'drop'],
    ['intro', 'phrase', 'lead', 'break', 'drop', 'break', 'drop'],
    ['intro', 'lead', 'lead', 'break', 'drop', 'phrase'],
];
// (overnight 5: the intro 2 to 4 bars, 8 in about one song in six; it was 8 in two of three)
const technoBars = { intro: [4, 4, 2, 4, 8, 4], phrase: [8, 8, 12, 16], lead: [8, 8, 16], break: [4, 4, 8], drop: [8, 8, 16] };

// chord walks, one chord per four bars, as 0 (home), 'a' and 'b' (the two drawn chords)
const technoWalks = [[0], [0, 'a'], [0, 0, 'a', 0], [0, 'b', 'a', 0], ['a', 0], [0, 'a', 'b', 'a'], ['b', 'a'], [0, 0, 0, 'b']];

const technoParts =
{
    drums: rng => ({
        // (overnight 3: four on the floor is techno's identity: it and the busy floor take about
        // 7 songs in 10, where each groove had one in 8; one draw, as before)
        groove: (u => { let x = u*13; return [5, 1, 1, 4, 1, .5, .25, .25].findIndex(w => (x -= w) < 0); })(rng()),
        hat: musicInt(rng, 8),
        kit: musicInt(rng, 2),                                   // short snare and closed hat, or long and open
        drumTune: musicInt(rng, 5) - 2,                          // semitones
        drumLevel: musicPick(rng, [1, 1, .5, .2]),
        kick: [musicRange(rng, .35, .7), musicRange(rng, .35, .7), musicRange(rng, .35, .65)],
        snap: musicRange(rng, .35, .65),
        bright: musicRange(rng, .35, .65),
        fills: rng() < .5,
        // a Euclidean hat line instead of a pattern from the table, now and then
        hatEuclid: rng() < .3 ? [5 + musicInt(rng, 7), 16, musicInt(rng, 4)] : 0,
    }),
    bass: rng =>
    {
        const saw = rng() < .5;
        return {
            bassBits: musicInt(rng, 8),
            bass: [saw ? musicRange(rng, .5, .8) : musicRange(rng, 0, .3), musicRange(rng, 0, .4), musicRange(rng, .1, .35)],
            walking: rng() < .5,
            bassEuclid: rng() < .25 ? [3 + musicInt(rng, 5), 16, musicInt(rng, 3)] : 0,
        };
    },
    melody: rng => ({
        leadOn: rng() > .06,                                     // SP13KTRA's loops without a lead are about one in sixteen
        leadBits: (musicInt(rng, 8) + 2)%8,
        rate: musicInt(rng, 2),                                  // a note every sixteenth or every eighth
        stride: 1 + musicInt(rng, 5),                            // climbing, leaping in thirds, rocking, fifths, falling
        leadOctave: musicInt(rng, 2),
        timbre: musicPick(rng, [0, .5, 1]),                      // square pluck, triangle, saw
        soft: musicRange(rng, 0, .3),
        leadLevel: musicPick(rng, [1, 1, 1.3]),                  // (overnight 12: 1.8 before, +5 dB; the lead the user heard harsh owned the mix's 2-5 kHz)
        leadInBreak: rng() < .6,
        echoSteps: musicPick(rng, [3, 3, 2]),
        leadReverb: rng() < .3 ? musicRange(rng, .15, .4) : 0,
        // SP13KTRA's stride walk, or one of the shared ways to write a line (blocks.js)
        leadMethod: blockWeighted(rng, { stride: 5, riff: 1.5, arpeggio: 1, callResponse: 1, contour: 1 }),
        leadSeed: musicInt(rng, 1e9),
    }),
    chords: rng =>
    {
        const a = 1 + musicInt(rng, 4);
        return {
            a, b: 1 + (a + musicInt(rng, 3))%4,                  // two different chords, as scale degrees
            walks: { intro: musicInt(rng, 3), phrase: musicInt(rng, 8), lead: musicInt(rng, 8), break: musicInt(rng, 8), drop: musicInt(rng, 8) },
            pad: rng() < .5,
            padSound: [musicRange(rng, .4, .9), musicRange(rng, .3, .7), musicRange(rng, 0, .5)],
            padReverb: rng() < .5 ? musicRange(rng, .2, .6) : 0,
            reverbSize: musicRange(rng, .3, .8),
        };
    },
    // the arrangement: the sections, and when the kick, snare, hat and bass come into the
    // intro (at its top, half way, or not until it is over)
    form: rng => ({
        form: musicPick(rng, technoShapes).map(kind => ({ kind, bars: musicPick(rng, technoBars[kind]) })),
        enter: [musicInt(rng, 3), musicInt(rng, 3), musicInt(rng, 3), musicInt(rng, 3)],
        // the part the song features beside its 8 (the voice cap's ninth): the stabs, the perc or the colour line; drawn
        // with the form, so a chords, drums or melody reroll never moves another part (generate.js musicVoiceCap)
        feature: musicPick(rng, ['stabs', 'stabs', 'stabs', 'perc', 'perc', 'colour', 'colour']),
    }),
};

musicStyles.techno =
{
    name: 'Techno',
    parts: technoParts,
    partInstruments: { drums: [0,1,2,7,8,10,14], bass: [3], melody: [4,5,13], chords: [6,9] },
    // (overnight 10: bass, lead, pad are core. Every song has 8 parts without the stabs, perc and colour, so one of those
    // fits: the one the form's draw features (oneOf, featured); past 9 parts, still, the colour, perc, stabs, open hat leave)
    voices: { core: [3, 4, 6], twin: { 5: 4 }, spare: [13, 10, 9, 7], oneOf: [9, 10, 13], featured: d => ({ stabs: 9, perc: 10, colour: 13 })[d.feature] ?? 9 },
    euclidRows: ['kick', 'snare', 'hat', 'bass'],
    rows: [['kick', [0], 'var(--kick)'], ['snare', [1], 'var(--snare)'], ['hat', [2], 'var(--hat)'],
        ['bass', [3], 'var(--bass)'], ['lead', [4, 5], 'var(--lead)'], ['pad', [6], 'var(--pad)'], ['hat 2', [7], 'var(--hat)'], ['stabs', [9], 'var(--counter)'], ['perc', [10], 'var(--perc)'], ['reply', [13], 'var(--lead)'], ['clap', [14], 'var(--snare)']],

    draw(pinned, rng)
    {
        return {
            name: musicName(rng),
            bpm: pinned.bpm ?? musicPick(rng, [118, 120, 122, 124, 125, 126, 128, 128, 130, 134, 138]), // (overnight 3: techno's range)
            key: pinned.key ?? musicInt(rng, 12) - 5,
            scale: pinned.scale ?? musicPick(rng, ['minorPentatonic', 'minorPentatonic', 'majorPentatonic', 'inSen', 'suspended']),
            swing: rng() < .2 ? musicRange(rng, .08, .2) : 0, // the song's feel: no part owns it
            ...technoParts.drums(rng), ...technoParts.bass(rng), ...technoParts.melody(rng),
            ...technoParts.chords(rng), ...technoParts.form(rng),
            knobs: {},
        };
    },

    // THE BUILD (overnight 6): the same draws, written to develop. Every part is a short idea that
    // mutates: drums of four-bar phrases (library/grooves.js), a bass line with variations, a lead
    // hook (library/hooks-b.js, or the drawn walk) that is stated, thinned, shifted and broken up, stabs
    // and a pad; layers come and go inside a section, every four or eight bars; and filters, sends and
    // pans travel the whole way (section.auto, instrument.move: player/validate.js).
    build(d, pinned)
    {
        const scale = musicScales[d.scale] || musicScales.minorPentatonic, n = scale.length,
            fifth = Math.max(1, scale.indexOf(7)), // the fifth's degree (every scale here has one)
            col = Math.max(scale.indexOf(3), scale.indexOf(4)) > 0 ? Math.max(scale.indexOf(3), scale.indexOf(4)) : 2, // the third's degree; a scale without one colours its chords with its fourth
            groove = musicGrooves[d.groove], melodic = { sweep: 0, pump: 1 };
        const seedOf = (x, salt) => musicSeeded((Math.floor(x*1e6) ^ salt) || 1), round = x => +x.toFixed(3);
        // streams of each part's own draws: a reroll of one leaves the others
        const drumR = seedOf(d.kick[0] + d.kick[1]*7, 0xD3), bassR = seedOf(d.bass[0] + d.bassBits, 0xBA), leadR = musicSeeded((d.leadSeed || 1) ^ 0x1E), chordR = seedOf(d.padSound[0] + d.a, 0xC4);
        // (overnight 10, Q7: the lead glides in two songs of five, across a step: bake.js; its own seed, no draw spent)
        const leadGlide = musicSeeded(((d.leadSeed || 1) ^ 0x611D) || 1)() < .4 ? { glide: .4 } : {};
        const formSeed = d.form.reduce((h, x) => (h*31 + x.bars*7 + x.kind.length) | 0, 17 + d.enter.reduce((h, x) => h*3 + x, 0)), formR = musicSeeded(formSeed || 1);
        // (overnight 11, 3a: what a returning section varies, a fresh stream per section: the form's for which layers, a
        // layer's own draws for how; seeded from a salt, so no part's stream is extended and a reroll moves its own part alone)
        const saltAt = (x, salt, i) => musicSeeded(((Math.floor(x*1e6) ^ salt) + 31*i) || 1), formAt = i => musicSeeded(((formSeed ^ 0x2E7A) + 31*i) || 1);
        const stabType = musicPick(chordR, ['keys', 'brass']), feat = d.feature || 'stabs', stabOn = chordR() < .72 && feat == 'stabs', percOn = drumR() < .8 && feat == 'perc', echo = round(.3 + .3*chordR()), drumVol = Math.max(.6, d.drumLevel);
        const instruments =
        [
            // overnight 3: the punch kit (909-style), the hats in one choke group
            { type: 'punchkick', knobs: [d.kick[2], d.kick[1], d.kick[0]], vol: round(.72*drumVol) },
            { type: 'punchsnare', knobs: [.5, d.snap, d.kit ? .6 : .25], vol: round(.95*drumVol), reverb: .05 }, // (overnight 9: drier drums, under the plate)
            { type: 'ahat',  knobs: [d.kit ? .444 : 0, d.bright, .5], vol: round(1.1*drumVol), pan: .3, chokeGroup: 1,
              move: [{ param: 'vol', shape: 'drift', bars: 4, depth: .15, phase: round(drumR()) }, { param: 'pan', shape: 'drift', bars: 8, depth: .2, phase: round(drumR()) }] },
            { type: 'sbass', knobs: d.bass, octave: -2, ...melodic, cutoff: round(.62 + .16*bassR()), move: [{ param: 'cutoff', shape: musicPick(bassR, ['sine', 'tri', 'drift']), bars: musicPick(bassR, [8, 16, 16, 32]), depth: round(.07 + .1*bassR()), phase: round(bassR()) }] },
            { type: 'slead', knobs: [d.timbre, d.soft, 0], vol: d.leadLevel, pan: -.5, octave: d.leadOctave, reverb: Math.max(.12, d.leadReverb), echo: .4, ...melodic, cutoff: .86, ensemble: .6, ...leadGlide },
            { type: 'slead', knobs: [d.timbre, d.soft, 0], vol: d.leadLevel, pan: .5, octave: d.leadOctave, reverb: Math.max(.12, d.leadReverb), echo: .4, ...melodic, cutoff: .86, ensemble: .45, ...leadGlide },
            { type: 'spad',  knobs: d.padSound, octave: -1, reverb: Math.max(.25, d.padReverb), vol: 1.1, chorus: .6, pump: 1, cutoff: .78,
              move: [{ param: 'cutoff', shape: 'drift', bars: 16, depth: .12, phase: round(chordR()) }, { param: 'pan', shape: 'drift', bars: 8, depth: .25, phase: round(chordR()) }] },
            // the open hat on the off-beats, closed by the next hat (its choke group)
            { type: 'ahat',  knobs: [.62, d.bright, .55], vol: round(1.1*drumVol), pan: -.2, chokeGroup: 1 },
            // (slot 8 was the riser into a drop; overnight 9: no risers, the user rated them bad)
            { type: 'none', vol: 0 },
            // overnight 6: chord stabs into the echo, and a small percussion voice
            stabOn ? { type: stabType, knobs: [round(.35 + .4*chordR()), round(.15 + .25*chordR()), round(.3 + .4*chordR())], octave: stabType == 'pluck' ? 0 : -1, vol: stabType == 'keys' ? .7 : stabType == 'brass' ? .75 : 1.1, hp: .35, echo, reverb: .35, pan: .18, pump: .4, cutoff: .72,
              move: [{ param: 'pan', shape: 'sine', bars: 4, depth: .3, phase: round(chordR()) }, { param: 'echo', shape: 'drift', bars: 8, depth: .5, phase: round(chordR()) }] } : { type: 'none', vol: 0 },
            percOn ? { type: musicPick(drumR, ['shaker', 'tom', 'woodtom']), knobs: [round(.3 + .4*drumR()), round(.15 + .25*drumR()), round(.35 + .4*drumR())], vol: .5, pan: -.35, reverb: .18,
              move: [{ param: 'pan', shape: 'sine', bars: 4, depth: .3, phase: round(drumR()) }] } : { type: 'none', vol: 0 },
        ];
        const has = type => typeof instrumentTypes != 'undefined' && !!instrumentTypes[type];
        // (slots 11 and 12 were an air bed and an impact, 15 a downlifter: overnight 9, gone)
        // a second colour for the hook: it replies in later leads, and doubles the last drop's last half
        const colourR = musicSeeded((d.leadSeed || 1) ^ 0xC010), colour = musicPick(colourR, ['vibes', 'marimba']); // (overnight 9: sampled mallets, CC0 VCSL, for the pluck the user rated bad)
        instruments[13] = { type: colour, knobs: [round(.35 + .3*colourR()), round(.3 + .3*colourR()), round(.3 + .3*colourR())], octave: 0, vol: round(Math.min(2, (colour == 'pluck' ? 1.9 : colour == 'bell' || colour == 'vibes' || colour == 'marimba' ? .95 : .52)*(d.leadLevel > 1 ? 1.25 : 1))), pan: round(.3*colourR() - .15), echo: .4, reverb: .3, pump: .5, cutoff: .85,
            move: [{ param: 'pan', shape: 'sine', bars: 4, depth: .35, phase: round(colourR()) }] };
        has('clap') && (instruments[14] = { type: 'clap', knobs: [round(.3 + .3*drumR()), round(.3 + .25*drumR()), round(.4 + .25*drumR())], vol: round(1.05*drumVol), pan: .12, reverb: .22 });
        // the synth voices (synth.js), revised: velocity shapes their tone
        for (let i = 0; i < 16; ++i)
            (instruments[i] ||= { type: 'none', vol: 0 }).voiceRev = 2;
        for (const i in d.knobs)
            instruments[i] && (instruments[i].knobs = d.knobs[i]);
        instruments[5].knobs = instruments[4].knobs; // the lead's second voice is the first's twin

        // patterns, each kept once however many sections play it
        const patterns = [], index = new Map;
        const add = (inst, bars, notes) =>
        {
            if (!notes.length || !instruments[inst] || instruments[inst].type == 'none')
                return -1;
            const pattern = { inst, bars, notes: notes.map(x => x.map(v => v || 0)) }, key = JSON.stringify(pattern);
            index.has(key) || (index.set(key, patterns.length), patterns.push(pattern));
            return index.get(key);
        };
        // a row's sixteen steps as bits: the Euclid dial's if it is set, else the drawn ones
        // (a setting's own steps are laid over the bar's sixteen)
        const euclid = d.euclid || {}, dial = row => blockEuclidSetting(euclid[row]),
            asBits = ([hits, n, rotate]) => blockOnsets(blockEuclid(hits, n, rotate)).reduce((b, i) => b | 1 << Math.floor(i*16/n), 0);
        const rowBits = (row, bits) => dial(row) ? asBits(dial(row)) : bits;
        const tune = d.drumTune, hit = ([s, v = 1]) => [s, tune, 1, v];

        // ---- drums: four-bar phrases, from the bank in about two songs in three, or the drawn patterns
        // with turns of their own; { kick, snare, hat, perc (the open hat) } by kind
        const families = (typeof libraryGrooves != 'undefined' ? libraryGrooves : []).filter(g => g.style == 'techno' && g.meter == 4 && g.status != 'rejected');
        const family = families.length && drumR() < .68 ? families[musicInt(drumR, families.length)] : null;
        const openOn = drumR() < .8, snareBits = rowBits('snare', groove.snare), kickBits = rowBits('kick', groove.kick), hatBits = rowBits('hat', d.hatEuclid ? asBits(d.hatEuclid) : musicStepPatterns[d.hat]), hatAlt = dial('hat') ? hatBits : musicStepPatterns[(d.hat + 3) % 8];
        const fourBars = (bits, level) => [0, 1, 2, 3].flatMap(b => musicBits(bits).map(x => [b*16 + x, level(x, b)]));
        const own = kind =>
        {
            const busy = kind == 'peak' ? 2 : kind == 'B' ? 1 : 0;
            return {
                kick: fourBars(kickBits, x => x % 4 == 0 ? 1 : .8).concat(!dial('kick') && busy ? [[63, .6]] : []),
                snare: fourBars(snareBits, () => .92).concat(!dial('snare') && snareBits && busy ? [[46, .35], [61, .45]] : []),
                hat: fourBars(busy > 1 && !dial('hat') ? hatBits | 0x4444 : busy ? hatAlt : hatBits, (x, b) => x % 4 == 2 ? .85 : x % 2 ? .45 + .1*(b % 2) : .66),
                perc: [0, 1, 2, 3].flatMap(b => [2, 6, 10, 14].map(x => [b*16 + x, b == 3 && x == 14 ? .95 : .78])),
            };
        };
        const grooves = {};
        for (const kind of ['A', 'B', 'peak', 'half'])
        {
            const mine = own(kind), g = grooves[kind] = {};
            for (const row of ['kick', 'snare', 'hat', 'perc'])
                g[row] = (family && !dial(row) && (family[kind][row] || []).length ? family[kind][row] : mine[row]).slice().sort((x, y) => x[0] - y[0]);
        }
        let kickSet = null;
        const kickSets = [[[30, .62], [59, .5], [62, .74]], [[27, .5], [30, .66], [62, .7]], [[31, .55], [58, .5], [63, .7]]];
        // THE DROP'S ARRIVAL: the floor whole under it, whatever came before, with pickups in its second and
        // fourth bars; a clap on two and four; the open hat on the off-beats, all bars (a set dial keeps its row)
        {
            const g = grooves.peak, under = (row, hits) => { const has = new Set(g[row].map(x => x[0])); g[row] = g[row].concat(hits.filter(x => !has.has(x[0]))).sort((x, y) => x[0] - y[0]); }, every = (steps, v) => [0, 1, 2, 3].flatMap(b => steps.map(s => [b*16 + s, v]));
            if (!dial('kick'))
            {
                under('kick', every([0, 4, 8, 12], 1));
                under('kick', kickSet = musicPick(drumR, kickSets));
                g.kick = g.kick.map(([s, v]) => [s, s % 4 ? v : Math.max(v, .96)]);
            }
            dial('snare') || (under('snare', every([4, 12], .8)), g.snare = g.snare.map(([s, v]) => [s, round(Math.min(1, v*1.06))]));
            under('perc', every([6, 14], .74)), under('perc', [[34, .66], [42, .7], [50, .66], [58, .72]]);
        }
        const clapLine = (bars, and4) => dial('snare') ? [] : [...Array(bars).keys()].flatMap(b => [[b*16 + 4, tune, 1, .82], [b*16 + 12, tune, 1, .9]].concat(and4 ? [[b*16 + 14, tune, 1, .5]] : [], b % 4 == 3 ? [[b*16 + 15, tune, 1, .4]] : []));
        const percDrawn = blockOnsets(blockEuclid(3 + musicInt(drumR, 5), 16, musicInt(drumR, 5))), percBits = percDrawn.every(x => x % 4 == 0) ? percDrawn.map(x => x + 2) : percDrawn, percTune = [0, 0, 5, -5], percTurn = musicPick(drumR, [[[13, 7, .6], [15, 2, .8]], [[10, 5, .5], [11, 5, .65], [15, -5, .8]], [[14, 3, .6], [15, -2, .85]]]);
        const fills = [[[12, .45], [13, .6], [14, .8], [15, 1]], [[8, .5], [11, .6], [14, .8], [15, .95]], [[4, .4], [8, .5], [10, .6], [12, .7], [13, .75], [14, .85], [15, 1]], [[14, .7], [15, .95]]];
        const turnFill = musicPick(drumR, [[[12, .45], [14, .6], [15, .75]], [[13, .5], [14, .4], [15, .7]], [[12, .6], [13, .35], [15, .7]]]);
        // (B with the peak's hats: what a long section goes on to)
        grooves.B2 = { ...grooves.B, hat: grooves.peak.hat };
        // A RETURN IS NEVER A COPY (overnight 11, 3a): a section that comes back plays a return groove, its recipe drawn for
        // that section from a fresh salt of the drums' own draws: its hats run in sixteenths with ghosts, or gallop, and two
        // or three turns, in an order drawn, of those the section has a row for (can): the other kick pickups, ghost snares,
        // the open hat on every eighth, the perc turned, a clap on the and of four (a drop), the break's snare build. A set
        // Euclid dial keeps its row; a row the section has no notes in stays empty.
        // (3d: the last of two drops or more plays its fullest: every turn it has a row for, the hats running)
        const drumsBack = (i, can, full) =>
        {
            const r = saltAt(d.kick[2] + d.snap*3, 0x3A0D, i), order = ['kick', 'ghost', 'open', 'perc', 'clap', 'build'];
            for (let k = order.length - 1; k > 0; --k)
            {
                const j = musicInt(r, k + 1);
                [order[k], order[j]] = [order[j], order[k]];
            }
            const count = musicPick(r, [2, 2, 3]), hat = musicPick(r, ['run', 'run', 'gallop']);
            return { full, hat: full ? 'run' : hat, turns: order.filter(t => can[t]).slice(0, full ? order.length : count),
                kick: musicPick(r, kickSets.filter(x => x != kickSet)), ghost: musicPick(r, [[7, 10], [3, 11], [7, 15], [6, 13]]), perc: musicPick(r, [1, 3, 5]) };
        };
        const hatWays = { run: s => [s, s % 4 == 2 ? .85 : s % 2 ? .34 : .62], gallop: s => s % 4 > 1 ? [s, s % 4 == 2 ? .85 : .42] : null, skip: s => s % 4 ? [s, s % 4 == 2 ? .82 : .4] : null };
        // (a long return's second eight, B2, still goes on: its hats the other way)
        const varyGroove = (g, back, peak, second) =>
        {
            const out = { kick: g.kick.slice(), snare: g.snare.slice(), hat: g.hat.slice(), perc: g.perc.slice() }, steps = row => out[row].map(x => x[0]).join();
            const more = (row, hits) => { const has = new Set(out[row].map(x => x[0])); out[row] = out[row].concat(hits.filter(x => !has.has(x[0]))).sort((x, y) => x[0] - y[0]); };
            if (!dial('hat') && out.hat.length)
            {
                // (the way drawn, else another; the second eight never the first's way)
                const was = steps('hat'), line = way => [...Array(64).keys()].map(hatWays[way]).filter(Boolean), flip = back.hat == 'run' ? 'gallop' : 'run';
                // (the fullest, 3d: running sixteenths, its ghosts new where the hats ran already)
                const way = back.full ? 'run' : (second ? [flip, 'skip', back.hat] : [back.hat, flip, 'skip']).filter(w => w != (second && back.hatUsed)).find(w => line(w).map(x => x[0]).join() != was);
                way && (out.hat = line(way)), second || (back.hatUsed = way);
            }
            if (back.turns.includes('kick') && !dial('kick') && kickSet)
            {
                const mine = new Set(kickSet.map(x => x[0]));
                peak && (out.kick = out.kick.filter(x => x[0] % 4 == 0 || !mine.has(x[0])));
                more('kick', back.kick);
            }
            back.turns.includes('ghost') && !dial('snare') && out.snare.length && more('snare', [0, 1, 2, 3].flatMap(b => back.ghost.map(s => [b*16 + s, .28])));
            back.turns.includes('open') && out.perc.length && (out.perc = [...Array(32).keys()].map(k => [2*k, k % 2 ? .8 : .42]));
            return out;
        };
        // rows over a section's bars, a kind for each eight of them. Where an eight ends (turns: up to
        // that bar) the kick leaves its last beat to a short fill
        const rowsOf = (kinds, bars, fill, turns = 0, snares = true) =>
        {
            const out = {};
            for (const row of ['kick', 'snare', 'hat', 'perc'])
            {
                out[row] = [];
                for (let at = 0; at < bars*16; at += 64)
                    grooves[kinds[Math.min(kinds.length - 1, at >> 7)]][row].forEach(([s, v]) => at + s < bars*16 && out[row].push([at + s, v]));
            }
            if (fill >= 0 && !dial('snare'))
                out.snare = out.snare.filter(x => x[0] < (bars - 1)*16 + fills[fill][0][0]).concat(fills[fill].map(([s, v]) => [(bars - 1)*16 + s, v]));
            for (let e = 8; e <= turns; e += 8)
            {
                const inside = x => x[0] >= e*16 - 4 && x[0] < e*16, row = snares && !dial('snare') ? 'snare' : 'hat';
                dial('kick') || (out.kick = out.kick.filter(x => !inside(x)));
                dial(row) || (out[row] = out[row].filter(x => !inside(x)).concat(turnFill.map(([s, v]) => [(e - 1)*16 + s, v])));
            }
            return out;
        };
        // (a return's perc, turned some sixteenths on: never all on the beats)
        const percBack = back => { const bits = percBits.map(x => (x + back.perc) % 16).sort((x, y) => x - y); return bits.every(x => x % 4 == 0) ? bits.map(x => x + 2) : bits; };
        const percLine = (bars, level, bits = percBits) => [...Array(bars).keys()].flatMap(b => bits.map((x, k) => [b*16 + x, tune + percTune[(k + b) % 4], 1, +(level*(k ? .74 : 1)).toFixed(2)]).concat(b % 4 == 3 ? percTurn.filter(x => !bits.includes(x[0])).map(([s, up, v]) => [b*16 + s, tune + up, 1, round(level*v)]) : []));

        // ---- the bass: two bars on its pattern; walking or not; and the ways it changes
        const bassBits = rowBits('bass', d.bassEuclid ? asBits(d.bassEuclid) : musicStepPatterns[d.bassBits]);
        // (a walk of the song's own, a degree a beat: measured, every song that walked climbed the scale)
        // (overnight 10: a phrygian walk ended on the flat second, under the pad's held root, every bar:
        // the user heard "random notes"; it climbs to the octave instead)
        const bassWalk = scale[1] == 1 ? [0, 2, fifth, n] : musicPick(seedOf(d.bass[0] + d.bassBits*3, 0xB7), [[0, 1, 2, 3], [0, 0, fifth, 2], [0, fifth, 2, fifth], [0, 0, 1, fifth], [0, fifth, n, fifth]]);
        const bassAt = t => (d.walking ? bassWalk[(t >> 2) % 4] : 0) - ((t >> 2) == 7 ? n : 0);
        const bassTwo = [...Array(32).keys()].filter(t => bassBits >> (t & 15) & 1).map(t => [t, bassAt(t)]);
        // (no leaning on a flat second or a flat sixth, under chords that have neither)
        // (a phrygian walk shifted up by degrees lands on the flat second: it answers a fifth down, root and fifth)
        const bassPicked = musicPick(bassR, scale[1] == 1 ? [fifth, fifth, 2, n] : [fifth, 1, 2, n - 1]), bassShift = scale[1] == 1 && d.walking ? -fifth : bassPicked;
        const bassWays =
        {
            plain: x => x,
            up: (x, two) => [x[0], x[1] + (two % 2 && x[0] >= 16 ? n : 0)],             // its second bar an octave up, every other time
            answer: x => [x[0], x[0] >= 24 ? x[1] + bassShift : x[1]],                  // its last half bar somewhere else
            roll: x => [x[0], x[1] + (x[0] % 4 == 3 ? n : 0)],                          // the weak sixteenths an octave up
            sparse: (x, two) => x[0] % 8 == 0 || x[0] % 8 == 3 || (two % 2 && x[0] > 24) ? x : null,
            pump: x => [x[0], x[1] + (x[0] % 4 == 2 ? n : 0)],                          // (overnight 11) the off-beat eighths an octave up
        };
        // (overnight 11, 3a: the bass of a return the form has chosen to vary: another order of ways, the octave pump among
        // them, drawn per section from a fresh salt of the bass's own draws)
        const bassBack = i => musicPick(saltAt(d.bass[1] + d.bassBits, 0xA6B, i), [['pump', 'roll', 'pump', 'answer'], ['answer', 'pump', 'up', 'pump'], ['plain', 'roll', 'pump', 'roll'], ['pump', 'up', 'roll', 'answer']]);
        // (review, 3d: the last of two drops rolls: the sixteenths off the kick, every beat or most, with the bass's own, its
        // rhythm drawn from a fresh salt of the bass's own draws. The lift the gated pad only measured)
        const bassRolls = musicPick(saltAt(d.bass[1] + d.bassBits, 0xD21E, 0), [[[1, 2, 3]], [[2, 3], [1, 2, 3]], [[1, 2, 3], [1, 2, 3], [1, 2, 3], [2, 3]], [[1, 3], [1, 2, 3]]]);
        const bassRolled = [...Array(32).keys()].filter(t => bassBits >> (t & 15) & 1 || bassRolls[(t >> 2) % bassRolls.length].includes(t & 3)).map(t => [t, bassAt(t)]);
        const bassLine = (way, bars, rhythm = bassTwo) =>
        {
            const out = [], bare = way == 'sparse' && !dial('bass') && !rhythm.some(x => bassWays.sparse(x, 0)); // (nothing left: its bars' roots, held)
            for (let two = 0; two*2 < bars; ++two)
                for (const x of bare ? [[0, 0], [16, 0]] : rhythm)
                {
                    const y = dial('bass') ? x : bassWays[way](x, two);
                    y && two*32 + y[0] < bars*16 && out.push([two*32 + y[0], y[1], bare ? 6 : 1, x[0] % 16 == 0 ? 1 : x[0] % 4 == 0 ? .9 : .8]);
                }
            return out;
        };
        // a section's bass, another way every four bars (a way that changes nothing here is passed over)
        const bassDiffers = way => JSON.stringify(bassLine(way, 4)) != JSON.stringify(bassLine('plain', 4));
        const bassSection = (ways, bars, rhythm = bassTwo) =>
        {
            let was = null;
            const picks = [...Array(Math.ceil(bars/4)).keys()].map(k =>
            {
                const want = ways[k % ways.length], list = [want, 'answer', 'roll', 'up', 'sparse'].filter(w => w == 'plain' || bassDiffers(w));
                return was = list.find(w => w != was) || 'plain';
            });
            return picks.flatMap((w, k) => bassLine(w, bars, rhythm).filter(x => x[0] >> 6 == k));
        };

        // (and under E3: what climbs over it comes down an octave; what falls under E1, where a small speaker
        // has nothing, goes up one)
        const bassFold = (notes, chords) => notes.map(x => { let p = x[1]; const at = () => d.key - 24 + harmonySemitone(scale, chords[(x[0] >> 4) % chords.length]) + harmonySemitone(scale, p); while (at() > -5) p -= n; while (at() < -32) p += n; return [x[0], p, x[2], x[3]]; });

        // ---- the lead: a two-bar hook over home's chord (a bar's chord moves all of it, parallel), and what
        // becomes of it. Authored, or the drawn walk, or a shared method's line
        const useHook = leadR() < .7, bank = role => themeBank('techno', 4, null, role);
        const home = [0, col, fifth].map(x => arrangeMod(harmonySemitone(scale, x), 12));
        const cellNotes = cell => composeCell(cell, () => home, scale, 0, [-7, 19], 6, undefined, { passing: true }).map(x => [x.step, composeDegree(scale, x.pitch)[0], Math.min(x.len, 6), x.vel]);
        const walkTwo = () => [...Array(32).keys()].filter(t => musicStepPatterns[d.leadBits] >> (t & 15) & 1).map(t => [t, (t >> d.rate)*d.stride % 6, 1, t % 8 == 0 ? .9 : t % 4 == 0 ? .78 : .66]);
        const methodTwo = () => blockMelody(d.leadMethod, musicSeeded(d.leadSeed + 2), { bars: 2, barSteps: 16, beats: 4, scaleLength: n, density: d.rate ? .45 : .7 }).filter(x => x[0] < 32).map(x => [x[0], x[1], Math.min(x[2], 32 - x[0]), x[3]]);
        const pickBank = role => { const list = bank(role); return list.length ? cellNotes(musicPick(leadR, list)) : null; };
        let hook = useHook && pickBank('hook') || (d.leadMethod && d.leadMethod != 'stride' ? methodTwo() : walkTwo());
        // (a walk of one or two notes is no hook)
        new Set(hook.map(x => x[1])).size < 3 && (hook = pickBank('hook') || walkTwo());
        // (over a flat second, what is leant on is a tone of the chord: the dark degrees pass)
        const leant = x => scale[1] == 1 && (x[0] % 8 == 0 || (x[2] || 1) > 2 || (x[3] ?? .8) >= .8),
            toChord = p => [...Array(8).keys()].flatMap(o => [0, col, fifth].map(x => x + (o - 4)*n)).reduce((best, x) => Math.abs(x - p) < Math.abs(best - p) ? x : best);
        const clip = list => list.filter(x => x[0] < 32).map(x => [x[0], leant(x) ? toChord(x[1]) : x[1], Math.max(1, Math.min(x[2] || 1, 32 - x[0])), x[3] ?? .8]);
        // (a hook whose two bars are one rhythm is always answered, by a line of its own)
        const rhythm = bar => hook.filter(x => x[0] >> 4 == bar).map(x => x[0] & 15).join(), oneRhythm = rhythm(0) == rhythm(1);
        // (upside down, kept in its register by octaves, its downbeats and long notes on chord tones: clamped to
        // a lowest degree, one song in five answered a climbing hook with two bars of one note)
        const inside = p => { while (p < -3) p += n; while (p > n + 3) p -= n; return p; };
        const answer = (leadR() < .6 && useHook || oneRhythm) && pickBank('answer') || hook.map(x => { const p = inside(2*hook[0][1] - x[1]); return [x[0], x[0] % 8 == 0 || x[2] > 2 ? toChord(p) : p, x[2], x[3]]; });
        // (a drop's lift never sits under the hook it lifts)
        const middle = list => list.reduce((t, x) => t + x[1], 0)/list.length, lifted = useHook && pickBank('lift'),
            lift = lifted && lifted.map(x => [x[0], x[1] + (middle(lifted) < middle(hook) - .5 ? n : 0), x[2], x[3]]);
        const turn = 2 + 2*musicInt(leadR, 3), thinned = hook.filter((x, k) => x[0] % 8 == 0 || k % 3 == 0), shift = musicPick(leadR, [1, -1, 2]);
        const cell = (size, o) => hook.filter(x => x[0] < size).map(x => [x[0] + o, x[1], Math.min(x[2] || 1, size - x[0]), x[3]]);
        const leadWays =
        {
            hook: clip(hook), answer: clip(answer), lift: lift ? clip(lift) : clip(hook).map(x => x[0] % 8 == 0 ? [x[0], x[1] + n, x[2], x[3], 1] : x), thin: clip(thinned.length > 1 ? thinned : hook),
            late: clip(hook.map(x => [x[0] + 2, x[1], x[2], x[3]])),
            high: clip(hook).map(x => x[0] >= 32 - 2*turn ? [x[0], x[1] + n, x[2], x[3], 1] : x), // (the last: an octave it can give back)
            step: clip(hook.map(x => [x[0], x[1] + (x[0] >= 16 ? shift : 0), x[2], x[3]])),
            // (its first bar, and room for a reply)
            call: clip(hook.filter(x => x[0] < 16)),
            // (its first half bar twice, then its first beat four times; a beat of one note climbs the chord)
            broken: clip([0, 8].flatMap(o => cell(8, o)).concat(cell(4, 0).length ? [16, 20, 24, 28].flatMap((o, k) => cell(4, o).map(x => new Set(cell(4, 0).map(y => y[1])).size > 1 ? x : [x[0], toChord(x[1] + [0, col, fifth, n][k]), x[2], x[3]])) : [16, 24].flatMap(o => cell(8, o))).sort((x, y) => x[0] - y[0])),
        };
        // what a section does with it, two bars a word
        const leadPlans =
        {
            lead:  [['hook', 'call', 'hook', 'answer'], ['hook', 'hook', 'step', 'answer'], ['hook', 'thin', 'hook', 'answer'], ['hook', 'late', 'hook', 'high']],
            lead2: [['hook', 'answer', 'call', 'high'], ['hook', 'answer', 'step', 'high'], ['late', 'hook', 'answer', 'high']],
            break: [['thin', 'thin', 'answer', 'broken'], ['thin', 'answer', 'thin', 'broken']],
            drop:  [['lift', 'hook', 'lift', 'answer'], ['high', 'hook', 'lift', 'step']],
            tease: [['thin', 'thin', 'late', 'thin'], ['thin', 'late', 'thin', 'answer']],
            coda:  [['hook', 'thin', 'late', 'thin'], ['late', 'thin', 'hook', 'thin']],
            drop2: [['lift', 'high', 'lift', 'broken'], ['high', 'lift', 'step', 'lift']],
        };
        oneRhythm && Object.assign(leadPlans,
        {
            lead:  [['hook', 'answer', 'step', 'answer'], ['hook', 'answer', 'hook', 'high']],
            lead2: [['hook', 'answer', 'step', 'high'], ['late', 'answer', 'hook', 'high']],
            drop:  [['lift', 'answer', 'hook', 'answer'], ['high', 'answer', 'lift', 'step']],
            drop2: [['lift', 'answer', 'lift', 'broken'], ['high', 'answer', 'step', 'lift']],
        });
        const leadPick = {};
        for (const k in leadPlans)
            leadPick[k] = musicPick(leadR, leadPlans[k]);
        // (overnight 11, 3d: a 16-bar drop another drop follows goes on to a plan of the drop's own, so the last drop's drop2
        // is not heard before it; a lone drop still goes on to drop2, its climax. Drawn from a fresh salt of the lead's seed,
        // no stream extended)
        leadPick.dropB = musicPick(musicSeeded(((d.leadSeed || 1) ^ 0xD20B) || 1), oneRhythm ? [['hook', 'answer', 'lift', 'step'], ['lift', 'answer', 'hook', 'step']] : [['hook', 'lift', 'answer', 'step'], ['lift', 'step', 'hook', 'answer'], ['step', 'answer', 'hook', 'lift']]);
        // (nothing over F6: a raised note gives its octave back, and a bar still over comes down whole)
        const leadTop = 32, leadPitch = (degree, chord) => d.key + 12*d.leadOctave + harmonySemitone(scale, chord) + harmonySemitone(scale, degree);
        const leadFold = (notes, chords) =>
        {
            const over = new Map, at = x => chords[(x[0] >> 4) % chords.length], out = notes.map(x => x[4] && leadPitch(x[1], at(x)) > leadTop ? [x[0], x[1] - n, x[2], x[3]] : x.slice(0, 4));
            out.forEach(x => over.set(x[0] >> 4, Math.max(over.get(x[0] >> 4) || 0, Math.ceil((leadPitch(x[1], at(x)) - leadTop)/12))));
            return out.map(x => [x[0], x[1] - n*over.get(x[0] >> 4), x[2], x[3]]);
        };
        // the chord's tone under a degree, a third or more below (in parallel with it: a bar's chord moves both)
        const under = p => { const all = [...Array(8).keys()].flatMap(o => [0, col, fifth].map(x => x + (o - 4)*n)).sort((x, y) => y - x); return all.find(x => harmonySemitone(scale, p) - harmonySemitone(scale, x) >= 3) ?? p; };
        // (review, 3d: the last drop's lead no longer goes up an octave. Raised, a word at a time, it bunched under F6, C6 and
        // up from 8.9% of its notes to 15.9%, doubled by the twin, and went up and down by octaves; and this lead sits near
        // C#5, so a raise that stays under C6 is never taken. The last drop lifts in its drums and its rolling bass instead)
        const leadLine = (kind, bars, until, chords, later = false) => leadFold( [...Array(Math.ceil(bars/2)).keys()].flatMap(two =>
        {
            const plan = two >= 4 && leadPick[kind == 'drop' && later ? 'dropB' : kind + '2'] || leadPick[kind];
            const word = leadWays[plan[two % 4]].map(x => [two*32 + x[0], x[1], x[2], x[3], x[4]]);
            return word;
        }), chords).filter(x => x[0] < until*16).map(x => [x[0], x[1], Math.max(1, Math.min(x[2], until*16 - x[0])), +x[3].toFixed(2)]);

        // ---- stabs and the pad
        const stabRhythm = musicPick(chordR, [[2, 10], [6, 14], [3, 6, 11], [4, 12], [0, 3, 6], [10], [7, 15]]);
        const stabOther = musicPick(chordR, [[2, 8, 14], [3, 11], [6, 12, 14], [0, 6, 10], [4, 7, 12]]);
        // (overnight 7: an open voicing, the colour a tenth up: a third under C3 is mud)
        const stabLow = [0, fifth, col + n].sort((x, y) => x - y).filter((x, k, all) => all.indexOf(x) == k), stabHigh = [col, fifth, n].filter((x, k, all) => all.indexOf(x) == k);
        // (thin: every other bar; reply: the bars a call leaves; other: a second rhythm)
        const stabLine = (bars, way, other) => [...Array(bars).keys()].flatMap(b => b % 4 == 3 && way == 'turn' ? [[b*16 + 2, 1], [b*16 + 6, 1], [b*16 + 10, 0]] : way == 'thin' && b % 2 || way == 'reply' && b % 2 == 0 ? [] : (other ? stabOther : stabRhythm).map((s, k) => [b*16 + s, b % 4 == 2 && k ? 1 : 0]))
            .flatMap(([s, up]) => (up ? stabHigh : stabLow).map((x, k) => [s, x, 2, +(.78 - .05*k).toFixed(2)]));
        // (a chord of the pad lasts as long as the section's chords do)
        // (overnight 11, 3a: a return's pad, the way drawn per section from a fresh salt of the chords' own draws: wide, its
        // fifth under the root where that stays on E2 or over (the pad's floor before: lower is under the bass and in its own
        // high-pass); swell, its filter opening and closing between the section's own darkest and brightest, its top voice the
        // other way round; or both. Never higher: its octave stays -1, harsh treble. (Review: a gate in eighths was a wash, a
        // spad's swell is a third of a second or more; a section with no chord that fits wide swells instead)
        const padFloor = -17, padLow = chord => d.key - 12 + harmonySemitone(scale, chord) + harmonySemitone(scale, fifth - n) >= padFloor;
        const padLine = (bars, per, way, chords = [0]) => [...Array(Math.ceil(bars/per)).keys()].flatMap(k =>
        {
            const t = k*per*16, cut = per*10, low = (way == 'wide' || way == 'both') && padLow(chords[(k*per) % chords.length]), top = [k % 2 ? n : col + n, k % 2 ? n + (scale[1] == 1 ? 2 : 1) : n];
            (way == 'swell' || way == 'both') && top.reverse();
            return [[t, 0, per*16, .7], [t, low ? fifth - n : fifth, per*16, .66], [t, top[0], cut, .6], [t + cut, top[1], per*16 - cut, .56]];
        }).filter(x => x[0] < bars*16 && x[1] !== undefined).map(x => [x[0], x[1], Math.min(x[2], bars*16 - x[0]), x[3]]);
        const padBack = (i, chords, bars, per) =>
        {
            const way = musicPick(saltAt(d.padSound[1] + d.a, 0xA6C, i), ['wide', 'swell', 'both']);
            return way == 'swell' || [...Array(Math.ceil(bars/per)).keys()].some(k => padLow(chords[(k*per) % chords.length])) ? way : 'swell';
        };

        // ---- the form, made to fit the player's 300 seconds at a slow tempo: the longest
        // section is halved (to no less than 4 bars) until it fits, so nothing is cut off
        const form = d.form.map(f => ({ ...f })), barSeconds = 4*60/d.bpm;
        // (room for the ending's nine bars as well)
        while ((form.reduce((t, f) => t + f.bars, 0) + 9)*barSeconds > 290)
        {
            const longest = form.reduce((a, b) => b.bars > a.bars ? b : a);
            if (longest.bars <= 4)
                break;
            longest.bars = Math.max(4, longest.bars/2|0);
        }

        // a third chord, so a walk can go further than two; two bars a chord where there is a tune, four elsewhere
        const third = [4, 3, 2, 1].find(x => x != d.a && x != d.b), chordOf = c => c == 'a' ? d.a : c == 'b' ? d.b : c == 'c' ? third : 0, seen = {};
        const walks = { intro: [[0, 0]], phrase: [[0, 0, 'a', 'b'], [0, 'a', 0, 'b'], [0, 'c', 0, 'a']], lead: [[0, 'a', 'b', 'a'], [0, 'b', 'a', 'c'], [0, 0, 'a', 'b']], break: [['a', 'c', 'b', 'a'], ['b', 0, 'c', 'a']], drop: [[0, 'a', 'b', 0], [0, 'c', 'a', 'b'], ['b', 'a', 0, 0]] };
        const perOf = (kind, bars) => bars >= 12 || kind == 'lead' || kind == 'drop' || kind == 'break' ? 2 : 4;
        const walkFor = (kind, again, bars) => { const list = walks[kind] || walks.phrase, walk = list[((d.walks[kind] ?? 0) + again) % list.length];
            // (four bars a chord: a phrase of eight goes somewhere all the same)
            return (kind == 'phrase' && perOf(kind, bars) == 4 && walk[0] === walk[1] ? walk.slice(1) : walk).flatMap(c => Array(perOf(kind, bars)).fill(chordOf(c))); };
        const firstDrop = form.findIndex(f => f.kind == 'drop'), lastDrop = form.map(f => f.kind).lastIndexOf('drop');
        // (most songs hold their breath for a beat before a drop: only the rooms and the echo ring through it)
        const breath = formR() < .8, snareBuild = formR() < .6;
        const sections = form.map(({ kind, bars }, i) =>
        {
            const last = i == form.length - 1, next = form[i + 1], brk = kind == 'break', list = [], again = seen[kind] = (seen[kind] ?? -1) + 1, half = bars >> 1, chords = walkFor(kind, again, bars);
            // the intro brings the parts in: at its top, half way, or not until it is over;
            // whatever comes in first comes in at the top
            let enter = [0, 0, 0, 0];
            if (!i && kind == 'intro')
            {
                // the snare never opens a song on its own: it waits for the kick or the hat
                // (a backbeat with nothing under it is not an intro)
                const at = [...d.enter];
                at[1] = Math.max(at[1], Math.min(at[0], at[2]));
                at[3] = Math.max(at[3], Math.min(at[0], at[2]) + 1); // (overnight 4: the bass comes in over the beat, half way or later)
                const first = Math.min(...at);
                enter = at.map(x => Math.round((x - first)*bars/2));
                // (overnight 5: an 8-bar intro develops: if nothing comes in inside it, the bass
                // comes in half way)
                bars >= 8 && !enter.some(e => e > 0 && e < bars) && (enter[3] = half);
                // (never one drum alone: what opens has a partner, the hats, or the kick)
                enter.filter(e => !e).length < 2 && (enter[enter[2] ? 2 : 0] = 0);
            }
            // (the song's last section keeps its tune to the end, but for a bar of a long one; the percussion
            // leaves it early)
            // (overnight 9: and the open hats and the clap leave the last section two bars early: the riser and the
            // impact that used to leave it are gone)
            const thinAt = last && bars >= 16 ? bars - 1 : bars, stripAt = last && bars >= 4 ? bars - 2 : thinAt, snares = !!(snareBits || (family || kind == 'drop') && !dial('snare'));
            const openThere = kind == 'drop' || openOn && (kind == 'lead' || kind == 'phrase' && again);
            const live = k => instruments[k].vol !== 0 && instruments[k].type != 'none', put = (p, from, to) => p >= 0 && list.push([p, from, to]);
            const endStep = bars*16 - (breath && brk && next && next.kind == 'drop' ? 4 : 0);
            // (from, to in bars; a part's notes outside are cut)
            const part = (inst, notes, from = 0, to = bars) => put(add(inst, bars, notes.filter(x => x[0] >= from*16 && x[0] < Math.min(to*16, endStep)).map(x => [x[0], x[1], Math.max(1, Math.min(x[2] || 1, Math.min(to*16, endStep) - x[0])), x[3] ?? 1]).sort((x, y) => x[0] - y[0])), 0, bars);
            const q = musicSeeded((i*977 + bars*13 + d.enter[0]*5 + d.enter[1]*11 + 1) || 1);
            // (a return: its drums' recipe, and the layers the form has it vary beside them)
            const can = { kick: !brk && !dial('kick') && !!kickSet, ghost: !brk && snares && !dial('snare'), open: !brk && openThere, perc: live(10) && (!brk || again > 0), clap: kind == 'drop' && !dial('snare'),
                build: brk && snareBuild && next && next.kind == 'drop' && !dial('snare') };
            const back = again > 0 ? drumsBack(i, can, i == lastDrop && lastDrop != firstDrop) : null, layers = again > 0 ? musicPick(formAt(i), [['bass'], ['chords'], ['bass', 'chords'], ['bass', 'chords']]) : [];
            const backGroove = name => { if (!back) return name; const key = name + '~' + i; grooves[key] ||= varyGroove(grooves[name], back, name == 'peak', name == 'B2'); return key; };
            const groovePick = (brk ? ['half'] : kind == 'drop' ? ['peak'] : kind == 'phrase' && again || kind == 'lead' && again ? ['B', 'B2'] : kind == 'lead' ? bars >= 12 ? ['A', 'B'] : ['B'] : ['A', 'B']).map(backGroove);
            const fillHere = next && (next.kind == 'drop' || d.fills), rows = rowsOf(groovePick, bars, !brk && fillHere && snares ? (i + (d.kit ? 1 : 0)) % fills.length : -1, brk ? 0 : next && !fillHere ? bars : bars - 1, snares);
            if (!brk)
            {
                part(0, rows.kick.map(hit), enter[0], next && next.kind == 'drop' && bars >= 8 && !dial('kick') ? bars - .5 : bars);
                snares && part(1, rows.snare.map(hit), enter[1], fillHere ? bars : thinAt);
                part(2, rows.hat.map(hit), enter[2]);
                kind == 'drop' && part(14, clapLine(bars, back && back.turns.includes('clap')), 0, stripAt);
                openThere && part(7, rows.perc.map(hit), bars >= 16 && kind != 'drop' ? half : 0, stripAt);
                // the bass, another way every four bars
                const ways = layers.includes('bass') ? bassBack(i) : kind == 'drop' ? (again ? ['answer', 'up', 'roll', 'up'] : ['up', 'roll', 'answer', 'up']) : kind == 'lead' ? (again ? ['up', 'roll', 'plain', 'answer'] : ['answer', 'plain', 'roll', 'up']) : again ? ['roll', 'answer', 'up', 'plain'] : ['plain', 'answer', 'roll', 'plain'];
                part(3, bassFold(kind == 'intro' ? bassLine('plain', bars) : bassSection(ways, bars, kind == 'drop' && i == lastDrop && lastDrop != firstDrop && !dial('bass') ? bassRolled : bassTwo), chords), enter[3]);
                // percussion joins the first phrase part way, and is there in what follows
                kind != 'intro' && part(10, percLine(bars, .68, back && back.turns.includes('perc') ? percBack(back) : percBits), kind == 'phrase' && !again ? Math.min(4, half) : 0, last && bars > 2 ? bars - 2 : bars);
                live(8) && next && next.kind == 'drop' && put(add(8, 1, [[0, 0, 16, .7]]), bars - 1, bars);
                // (and a small one into a long section's second eight)
                live(8) && bars >= 16 && kind != 'drop' && put(add(8, 1, [[0, 0, 16, .4]]), 7, 8);
            }
            else
            {
                // a break: something soft keeps time, then a roll of hats out of it
                // (a return's roll: eighths, then a bar of sixteenths)
                const roll = back ? [...Array(20).keys()].map(k => [(bars - 2)*16 + 8 + (k < 4 ? 2*k : k + 4), tune, 1, +(.45 + .028*k).toFixed(2)]) : [...Array(12).keys()].map(k => [(bars - 2)*16 + 9 + 2*k, tune, 1, +(.5 + .035*k).toFixed(2)]);
                part(2, (bars >= 8 && !dial('hat') ? rows.hat.filter(x => x[0] >= half*16 && x[0] < (bars - 2)*16).map(([s, v]) => [s, tune, 1, +(v*.6).toFixed(2)]) : []).concat(roll));
                // (in six songs of ten a snare builds under the hats: quarters, eighths, then sixteenths)
                snareBuild && next && next.kind == 'drop' && !dial('snare') && part(1, (back && back.turns.includes('build') ? [0, 2, 4, 6, 8, 10, 12, 14, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27] : [0, 4, 8, 12, 16, 18, 20, 22, 24, 25, 26, 27]).map((x, k, all) => [(bars - 2)*16 + x, tune, 1, round(.3 + .44*k/(all.length - 1))]));
                again && part(10, percLine(bars, .55, back.turns.includes('perc') ? percBack(back) : percBits), 0, half);
                part(3, bassFold(bassLine('sparse', bars), chords), bars >= 8 ? half : 0, bars - 1);
                live(8) && next && next.kind == 'drop' && put(add(8, 2, [[0, 0, 32 - (bars*16 - endStep), .85]]), Math.max(0, bars - 2), bars);
            }
            const leadKind = kind == 'lead' ? (again ? 'lead2' : 'lead') : kind == 'drop' ? (i == lastDrop && lastDrop != firstDrop ? 'drop2' : 'drop') : brk ? 'break' : kind == 'phrase' && last ? 'coda' : kind == 'phrase' && bars >= 12 ? 'tease' : null;
            // (in the last drop's second half the twin takes the chord's tone below;
            // a long phrase hints at the tune from half way; a last phrase lets it go)
            const soft = leadKind == 'tease' ? .62 : brk && !d.leadInBreak ? .75 : leadKind == 'coda' ? .85 : 1;
            if (d.leadOn && leadKind)
            {
                const line = leadLine(brk && !d.leadInBreak ? 'tease' : leadKind, bars, thinAt, chords, i < lastDrop).map(x => [x[0], x[1], x[2], round(x[3]*soft)]), from = leadKind == 'tease' || brk && !d.leadInBreak ? half : 0;
                // (in a later lead section the second colour replies, the second word of every four)
                const reply = x => feat == 'colour' && kind == 'lead' && again > 0 && (x[0] >> 5) % 4 == 1;
                part(4, line.filter(x => !reply(x)), from);
                part(5, line.filter(x => !reply(x)).map(x => i == lastDrop && x[0] >= half*16 ? [x[0], under(x[1]), x[2], x[3]] : x), from);
                feat == 'colour' && part(13, line.filter(x => reply(x) || i == lastDrop && x[0] >= half*16), from);
            }
            // (a short first phrase, its tune still to come: the second colour lets its bones be heard in the last half)
            if (feat == 'colour' && d.leadOn && !leadKind && kind == 'phrase' && !again && bars >= 8 && !last)
                part(13, leadLine('tease', bars, bars, chords).map(x => [x[0], x[1], x[2], round(x[3]*.62)]), half);
            // stabs: from the first phrase's half way, through leads, in drops
            if (stabOn)
                kind == 'drop' ? part(9, stabLine(bars, 'turn', again).filter(x => x[0] < half*16).concat(stabLine(bars, 'turn', !again).filter(x => x[0] >= half*16)), 0, thinAt) : kind == 'lead' || kind == 'phrase' ? part(9, stabLine(bars, again ? 'turn' : kind == 'lead' ? 'reply' : 'thin', again), again ? 0 : bars >= 12 ? 4 : half, thinAt) : brk ? part(9, stabLine(bars, 'thin'), 0, half) : bars >= 8 && part(9, stabLine(bars, 'thin').map(x => [x[0], x[1], x[2], round(x[3]*.75)]), half);
            const padOn = brk || (d.pad || !stabOn) && kind != 'intro' || !stabOn && bars >= 8 || kind == 'drop' && i == lastDrop, padWay = padOn && layers.includes('chords') ? padBack(i, chords, bars, perOf(kind, bars)) : null;
            padOn && part(6, padLine(bars, perOf(kind, bars), padWay, chords));
            brk && live(15) && put(add(15, 2, [[0, 0, 32, .8]]), 0, 2);
            live(11) && (brk || kind == 'intro') && put(add(11, bars, [...Array(Math.ceil(bars/4)).keys()].map(k => [k*64, 0, Math.min(64, endStep - k*64), .7])), 0, bars);
            live(12) && kind == 'drop' && put(add(12, 1, [[0, 0, 16, .9]]), 0, 1);
            // NO SILENT BAR (overnight 3; the standing rule): a bar where nothing sounds holds the root and fifth
            const heard = new Uint8Array(bars);
            for (const [p, from, to] of list)
            {
                const pat = patterns[p];
                if (live(pat.inst))
                    for (let b = from; b < to; ++b)
                    {
                        const pb = (b - from) % pat.bars;
                        pat.notes.some(x => Math.floor(x[0]/16) <= pb && pb*16 < x[0] + Math.max(1, x[2] || 1)) && (heard[b] = 1);
                    }
            }
            for (let b = 0; b < bars; ++b)
                heard[b] || put(add(6, 1, [[0, 0, 16, .7], [0, fifth, 16, .7]]), b, b + 1);

            // ---- the section's journeys
            const auto = [], curve = (inst, param, ...points) => instruments[inst] && instruments[inst].type != 'none' && auto.push({ inst, param, points: points.map(([b, v]) => [round(b), round(v)]) });
            curve(0, 'vol', [0, 1], [bars, 1]), auto.pop();
            auto.push({ inst: -1, param: 'vol', points: kind == 'drop' ? [[0, i == lastDrop ? 1.03 : 1], [bars, i == lastDrop ? 1.06 : 1.02]] : brk ? [[0, .8], [bars, .92]] : kind == 'intro' ? [[0, .86], [bars, .94]] : [[0, .9], [bars, .95]] });
            const open = kind == 'lead' ? [again ? .54 : .42, .84] : kind == 'drop' ? [.8, .96] : brk ? [.4, .72] : [.5, .8];
            const shape = q() < .3 && bars >= 8 ? [[0, open[0]], [half, open[1]], [bars - 1, open[0] + .1], [bars, open[1]]] : [[0, open[0]], [bars, open[1]]];
            curve(4, 'cutoff', ...shape), curve(5, 'cutoff', ...shape);
            // (a swelling pad: open by a quarter of the section, closed by half way, open again, and open to the end; it closes
            // to some 450 Hz, darker than the section's start, as at 1.5 kHz a spad has little left to take: never brighter)
            const padDark = brk ? .38 : .55, padBright = brk ? .86 : .78, padDip = brk ? .3 : .34;
            padWay == 'swell' || padWay == 'both' ? curve(6, 'cutoff', [0, padDip], [bars/4, padBright], [bars/2, padDip], [3*bars/4, padBright], [bars, padBright]) : curve(6, 'cutoff', [0, padDark], [bars, padBright]);
            curve(9, 'cutoff', [0, .45 + .2*q()], [half, .62 + .2*q()], [bars, kind == 'phrase' ? .85 : .7]);
            brk && curve(3, 'cutoff', [0, .38], [bars, .7]);
            kind == 'phrase' && curve(3, 'cutoff', [0, .5], [bars, .74]);
            // phrases end in the echo; the break's last bars swell in the room
            for (let e = 8; leadKind && e <= bars; e += 8)
                for (const k of [4, 5])
                    curve(k, 'echo', [e - .6, .8], [e - .45, 2], [e - .05, 2], [e, .8]);
            brk && [4, 5, 9].forEach(k => curve(k, 'reverb', [0, 1], [bars - .5, 2], [bars, 1]));
            stabOn && q() < .6 && curve(9, 'echo', [0, .7], [bars - 1, 1.6], [bars, .7]);
            return { name: kind, bars, chords, patterns: list, auto: auto.slice(0, 24) };
        });

        // THE ENDING (overnight 3; docs/gates/style-techno.md): a mirror of the intro, as a DJ's
        // outro would strip a track down, in nine bars with no slowing and no fade. Bars 1-4 the
        // groove on the tonic and the thinned hook, the filter closing; then the snare and the bass leave, in
        // the reverse of the order the intro brought them in, so bar 8 is kick and hats alone;
        // bar 9 one kick and a stab of the tonic. No random draw is spent.
        const loopEnd = sections.length;
        {
            // (each part's bar from the entry order alone, whether or not the other plays: a drums
            // reroll that takes the snare away leaves the bass where it was)
            const rows = rowsOf(['A'], 8, -1), list = [[add(0, 8, rows.kick.map(hit)), 0, 8], [add(2, 8, rows.hat.map(hit)), 0, 8]];
            const snares = !!(snareBits || family && !dial('snare'));
            [[1, snares ? rows.snare.map(hit) : []], [3, bassFold(bassLine('plain', 8), [0])]].sort((a, b) => d.enter[b[0]] - d.enter[a[0]] || a[0] - b[0])
                .forEach(([inst, notes], k) => list.push([add(inst, 8, notes.filter(x => x[0] < (5 + k)*16)), 0, 8]));
            openOn && list.push([add(7, 4, rows.perc.filter(x => x[0] < 64).map(hit)), 0, 4]);
            d.pad && list.push([add(6, 4, padLine(4, 4)), 0, 4]);
            // (the hook's bones go out with the groove, the filter closing over them, and come to rest on the root)
            // (overnight 11, 3e: and that root is held to the end of the fourth bar, a beat at least: one that came in the
            // last beat comes in on it, what else was there giving way)
            const restOn = notes => { const last = notes.reduce((a, x) => x[0] > a[0] ? x : a), at = Math.min(last[0], 60); return notes.filter(x => x[0] < at).concat([[at, last[1], 64 - at, last[3]]]); };
            if (d.leadOn)
                for (const inst of [4, 5])
                    list.push([add(inst, 4, restOn(leadFold([0, 1].flatMap(two => leadWays.thin.map((x, k, all) => [two*32 + x[0], two && k == all.length - 1 ? n*Math.round(x[1]/n) : x[1], x[2], +(x[3]*.8).toFixed(2)])), [0]))), 0, 4]);
            list.push([add(0, 1, [[0, tune]]), 8, 9], [add(6, 1, [[0, 0, 8], [0, fifth, 8]]), 8, 9]);
            sections.push({ name: 'ending', bars: 9, chords: [0], patterns: list.filter(x => x[0] >= 0), auto: [{ inst: 3, param: 'cutoff', points: [[0, .75], [8, .45]] }, { inst: 6, param: 'cutoff', points: [[0, .75], [8, .5]] }, ...[4, 5].flatMap(inst => [{ inst, param: 'cutoff', points: [[0, .56], [4, .3]] }, { inst, param: 'echo', points: [[0, 1], [3.5, 2], [4.5, 2], [6, 1]] }])] });
        }

        return {
            v: 1, name: d.name, bpm: d.bpm, key: d.key, scale: scale.slice(), parallel: true, swing: d.swing,
            instruments, patterns, sections,
            order: sections.map((s, i) => i), loop: form[0].kind == 'intro' && form.length > 1 ? 1 : 0, loopEnd,
            master: { mixRev: 4, reverbPre: .02, eq: [0, -1.5, -2], reverbMode: 'plate', glue: +(.55 + .3*musicSeeded((Math.floor(d.kick[0]*1e6) ^ 0x6105) || 1)()).toFixed(3), drive: .5, echoSteps: d.echoSteps, echoFeedback: .35, echoPump: 1, echoTone: .65, reverbSize: d.reverbSize, reverbDamp: .5, reverbCut: .35 },
            edit: { style: 'techno', pinned, draws: d },
        };
    },
};
