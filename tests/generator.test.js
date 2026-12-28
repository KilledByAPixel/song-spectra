'use strict';
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const { generate, reroll, rearrange, mutate, randomizeInstrument, musicStyles, musicScales, songValidate, songLayout, songLimits, songCurveRange } =
    loadAll(['generate', 'reroll', 'rearrange', 'mutate', 'randomizeInstrument', 'musicStyles', 'musicScales', 'songValidate', 'songLayout', 'songLimits', 'songCurveRange']);

// what validation would lose: counts of everything that matters
const shape = s => ({ patterns: s.patterns.map(p => p.notes.length), sections: s.sections.map(x => [x.bars, x.patterns.length]), order: s.order });
const seconds = s => { const l = songLayout(songValidate(s)); return l.length/44100; };

test('techno is a style', () =>
{
    assert.strictEqual(musicStyles.techno.name, 'Techno');
});

test('a thousand techno songs are all whole, playable and different', () =>
{
    const rng = seeded(1), seen = new Set;
    for (let k = 0; k < 1000; ++k)
    {
        const song = generate('techno', {}, rng), valid = songValidate(song);
        assert.deepStrictEqual(shape(valid), shape(song), 'song ' + k + ' lost something in validation');
        const l = songLayout(valid);
        assert.ok(l.notes.length > 50, `song ${k} has ${l.notes.length} notes`);
        assert.ok(l.notes.some(n => n.inst == 0) && l.notes.some(n => n.inst == 4), 'song ' + k + ' has no kick or no bass');
        assert.ok(l.length/44100 < 300 && l.length/44100 > 30, `song ${k} lasts ${l.length/44100} s`);
        seen.add(JSON.stringify(song.patterns));
    }
    assert.strictEqual(seen.size, 1000);
});

test('a song is plain JSON: saving and loading it changes nothing', () =>
{
    const song = generate('techno', {}, seeded(2));
    assert.deepStrictEqual(JSON.parse(JSON.stringify(song)), song);
});

test('the same random numbers make the same song', () =>
{
    assert.deepStrictEqual(generate('techno', {}, seeded(3)), generate('techno', {}, seeded(3)));
    assert.notDeepStrictEqual(generate('techno', {}, seeded(3)), generate('techno', {}, seeded(4)));
});

test('pinned settings are kept', () =>
{
    const rng = seeded(5);
    for (let k = 0; k < 50; ++k)
    {
        const song = generate('techno', { bpm: 90, key: 4, scale: 'major' }, rng);
        assert.strictEqual(song.bpm, 90);
        assert.strictEqual(song.key, 4);
        assert.deepStrictEqual(song.scale, musicScales.major);
    }
});

test('the style draws a range of tempos, keys and scales', () =>
{
    const rng = seeded(6), bpms = new Set, keys = new Set, scales = new Set;
    for (let k = 0; k < 200; ++k)
    {
        const s = generate('techno', {}, rng);
        bpms.add(s.bpm); keys.add(s.key); scales.add(s.scale.join());
    }
    assert.ok(bpms.size >= 4 && keys.size >= 5 && scales.size >= 3, [bpms.size, keys.size, scales.size].join());
});

test('the song remembers how it was made, for the tool', () =>
{
    const song = generate('techno', { bpm: 120 }, seeded(7));
    assert.strictEqual(song.edit.style, 'techno');
    assert.deepStrictEqual(song.edit.pinned, { bpm: 120 });
    assert.strictEqual(typeof song.edit.draws, 'object');
});

test('the slowest, longest song the style can draw fits the limit', () =>
{
    const rng = seeded(8);
    let longest = 0;
    for (let k = 0; k < 300; ++k)
        longest = Math.max(longest, seconds(generate('techno', { bpm: 100 }, rng)));
    assert.ok(longest < 300, longest + ' s');
});

test('an unknown style is a plain error', () =>
{
    assert.throws(() => generate('polka', {}, seeded(9)), /no style called polka/);
});

// the notes each instrument plays over the whole song, and the chords
const { repin } = loadAll(['repin']);
const played = (song, insts) => JSON.stringify(songLayout(songValidate(song)).notes.filter(n => insts.includes(n.inst)).map(n => [n.time, n.pitch]));
const chords = song => JSON.stringify(song.sections.map(s => s.chords));
const parts = { drums: [0,1,2,3], bass: [4], melody: [5,7,9] };

test('a reroll changes its own part and nothing else', () =>
{
    const rng = seeded(20);
    for (let k = 0; k < 30; ++k)
    {
        const song = generate('techno', {}, rng);
        for (const part of ['drums', 'bass', 'melody'])
        {
            const next = reroll(song, part, rng);
            for (const other of Object.keys(parts).filter(p => p != part))
                assert.strictEqual(played(next, parts[other]), played(song, parts[other]), `rerolling ${part} changed ${other}`);
            assert.strictEqual(chords(next), chords(song), `rerolling ${part} changed the chords`);
            assert.strictEqual(next.bpm, song.bpm);
        }
        const next = reroll(song, 'chords', rng);
        assert.strictEqual(played(next, parts.drums), played(song, parts.drums), 'rerolling chords changed the drums');
    }
});

test('a reroll usually changes its part', () =>
{
    const rng = seeded(21);
    let changed = { drums: 0, bass: 0, melody: 0, chords: 0 };
    for (let k = 0; k < 40; ++k)
    {
        const song = generate('techno', {}, rng);
        for (const part of Object.keys(changed))
        {
            const next = reroll(song, part, rng);
            const same = part == 'chords' ? chords(next) == chords(song) && played(next, [6]) == played(song, [6]) : played(next, parts[part]) == played(song, parts[part]);
            same || ++changed[part];
        }
    }
    for (const part in changed)
        assert.ok(changed[part] >= 30, `${part} changed ${changed[part]} times in 40`);
});

test('a new arrangement keeps the parts and changes the sections', () =>
{
    const rng = seeded(22);
    let different = 0;
    for (let k = 0; k < 40; ++k)
    {
        const song = generate('techno', {}, rng), next = rearrange(song, rng);
        for (const key of ['sLoop', 'sHook', 'sArp', 'sPocket', 'sBass', 'sComp', 'palette'])
            assert.deepStrictEqual(next.edit.draws[key], song.edit.draws[key], key + ' changed');
        JSON.stringify(next.sections.map(s => [s.name, s.bars])) != JSON.stringify(song.sections.map(s => [s.name, s.bars])) && ++different;
    }
    assert.ok(different >= 30, different + ' of 40 arrangements changed');
});

test('a mutation changes one choice, and only what has to go with it', () =>
{
    const rng = seeded(23);
    let one = 0;
    for (let k = 0; k < 60; ++k)
    {
        const song = generate('techno', {}, rng), next = mutate(song, rng);
        const a = song.edit.draws, b = next.edit.draws;
        const changed = Object.keys(a).filter(key => JSON.stringify(a[key]) != JSON.stringify(b[key]));
        assert.ok(changed.length && changed.length < 8, 'changed ' + changed.join());
        changed.length < 3 && ++one;
    }
    // (another tune or loop may bring a bass, an arp and a pocket that go with it)
    assert.ok(one > 45, one + ' of 60 changed one or two');
});

test('an instrument\'s new knobs stay through other rerolls, and go with its own', () =>
{
    const rng = seeded(24), song = generate('techno', {}, rng);
    const tuned = randomizeInstrument(song, 4, rng);
    assert.notDeepStrictEqual(tuned.instruments[4].knobs, song.instruments[4].knobs);
    assert.deepStrictEqual(tuned.instruments[0], song.instruments[0]);
    assert.deepStrictEqual(reroll(tuned, 'drums', rng).instruments[4].knobs, tuned.instruments[4].knobs);
    assert.notDeepStrictEqual(reroll(tuned, 'bass', rng).instruments[4].knobs, tuned.instruments[4].knobs);
    assert.throws(() => randomizeInstrument(song, 99, rng), /no instrument 99/);
});

test('pinned settings survive every verb', () =>
{
    const rng = seeded(25);
    let song = generate('techno', { bpm: 90, key: -3, scale: 'dorian' }, rng);
    for (const verb of [s => reroll(s, 'drums', rng), s => reroll(s, 'melody', rng), s => rearrange(s, rng), s => mutate(s, rng), s => randomizeInstrument(s, 1, rng)])
    {
        song = verb(song);
        assert.deepStrictEqual([song.bpm, song.key, song.scale], [90, -3, musicScales.dorian]);
    }
});

test('new settings build the song again in the new tempo, key or scale', () =>
{
    const song = generate('techno', {}, seeded(26)), next = repin(song, { bpm: 97, key: 2 }), major = repin(song, { bpm: 97, key: 2, scale: 'major' });
    assert.deepStrictEqual([next.bpm, next.key, next.scale], [97, 2, song.scale]);
    assert.deepStrictEqual([major.bpm, major.key, major.scale], [97, 2, musicScales.major]);
    assert.deepStrictEqual(major.edit.pinned, { bpm: 97, key: 2, scale: 'major' });
    assert.strictEqual(played(next, [0]).length > 10, true);
    // another tempo alone: the same notes (another key may keep a note or two in its register, another scale bring a tune written for it)
    assert.deepStrictEqual(repin(song, { bpm: 97 }).patterns, song.patterns);
});

test('no verb changes the song it was given', () =>
{
    const rng = seeded(27), song = generate('techno', {}, rng), before = JSON.stringify(song);
    reroll(song, 'drums', rng); reroll(song, 'chords', rng); rearrange(song, rng); mutate(song, rng);
    randomizeInstrument(song, 2, rng); repin(song, { bpm: 100 });
    assert.strictEqual(JSON.stringify(song), before);
});

test('a song not made here plays, but the verbs say why they cannot touch it', () =>
{
    // written by hand: nothing in it says how it was made
    const song = { v: 1, instruments: [{ type: 'akick' }, { type: 'slead' }], patterns: [{ inst: 0, notes: [[0], [8]] }, { inst: 1, notes: [[0, 0], [4, 2]] }], sections: [{ bars: 2, patterns: [0, 1] }] };
    for (const verb of [s => reroll(s, 'drums'), s => rearrange(s), s => mutate(s), s => randomizeInstrument(s, 0), s => repin(s, {})])
        assert.throws(() => verb(song), /not made here/);
    assert.throws(() => reroll(generate('techno', {}, seeded(28)), 'kazoo'), /no part called kazoo/);
});

// the piano style
test('three hundred piano songs are whole and have both hands', () =>
{
    const rng = seeded(40);
    for (let k = 0; k < 300; ++k)
    {
        const song = generate('piano', {}, rng), valid = songValidate(song), l = songLayout(valid);
        assert.deepStrictEqual(shape(valid), shape(song), 'song ' + k + ' lost something in validation');
        assert.ok(l.notes.some(n => n.inst == 5) && l.notes.some(n => [4, 6].includes(n.inst)), 'song ' + k + ' is missing a hand');
        assert.ok(song.instruments.every(i => ['piano', 'none'].includes(i.type)));
        assert.ok(l.length/44100 > 20 && l.length/44100 < 300, `song ${k} lasts ${l.length/44100} s`);
    }
});

test('rerolling one hand keeps the other', () =>
{
    const rng = seeded(42);
    for (let k = 0; k < 30; ++k)
    {
        const song = generate('piano', {}, rng);
        assert.strictEqual(played(reroll(song, 'melody', rng), [4]), played(song, [4]), 'a new melody changed the bass');
        const next = reroll(song, 'chords', rng);
        assert.strictEqual(next.beatsPerBar, song.beatsPerBar);
        assert.throws(() => reroll(song, 'drums', rng), /no part called drums/);
    }
});

test('piano keeps pinned settings, and every verb works on it', () =>
{
    const rng = seeded(43);
    let song = generate('piano', { bpm: 70, key: 1, scale: 'minor' }, rng);
    for (const verb of [s => reroll(s, 'melody', rng), s => reroll(s, 'chords', rng), s => rearrange(s, rng), s => mutate(s, rng), s => randomizeInstrument(s, 5, rng)])
    {
        song = verb(song);
        assert.deepStrictEqual([song.bpm, song.key, song.scale], [70, 1, musicScales.minor]);
    }
});

test('a style name from a file is never taken for a property of every object', () =>
{
    assert.throws(() => generate('toString', {}, seeded(50)), /no style called toString/);
    for (const style of ['constructor', '__proto__', 'hasOwnProperty'])
        assert.throws(() => reroll({ v: 1, edit: { style, draws: {}, pinned: {} } }, 'drums'), /not made here/);
});

test('at the slowest tempo a person can pin, every song still fits whole', () =>
{
    const rng = seeded(51);
    for (const style of Object.keys(musicStyles))
        for (let k = 0; k < 60; ++k)
        {
            const song = generate(style, { bpm: 40 }, rng);
            assert.deepStrictEqual(shape(songValidate(song)), shape(song), `${style} song ${k} was cut`);
            assert.ok(song.sections.length >= 3, `${style} song ${k} kept ${song.sections.length} sections`);
        }
});

test('a piano song never has a bar of silence', () =>
{
    // (heard: a break of empty bars sounded like a fault; every bar has something struck or
    // still sounding, pedal included, past its first beat)
    const { musicPedalReleases } = loadAll(['musicPedalReleases']), rng = seeded(60);
    for (let k = 0; k < 300; ++k)
    {
        const song = generate('piano', {}, rng), v = songValidate(song), l = songLayout(v), rel = musicPedalReleases(v, l), bs = l.barSteps;
        // (bars counted in the song's steps, and a note's end read back through the layout's time
        // map: a ritardando's bars last longer than stepSamples says)
        const bars = v.order.reduce((s, i) => s + v.sections[i].bars, 0), sounding = new Array(bars).fill(false);
        for (const n of l.notes)
        {
            const end = Math.round(l.stepAt(rel.has(n) ? rel.get(n) : n.time + n.length));
            for (let b = Math.floor(n.step/bs); b < Math.min(bars, Math.ceil(end/bs)); ++b)
                n.step < (b + 1)*bs && end > b*bs + 4 && (sounding[b] = true);
        }
        assert.ok(sounding.every(Boolean), `song ${k} is silent in bar ${sounding.indexOf(false) + 1}`);
    }
});

// (from the tests of the first engine: nothing a song writes may be cut or clamped when it is opened)
test('every style: curves inside their ranges, patterns and placements inside the format\'s limits', () =>
{
    for (const style of Object.keys(musicStyles))
        for (let seed = 1; seed <= 40; ++seed)
        {
            const song = generate(style, {}, seeded(seed));
            assert.ok(song.patterns.length <= songLimits.patterns, `${style} ${seed}: ${song.patterns.length} patterns`);
            song.sections.forEach((s, k) =>
            {
                const auto = s.auto || [], where = `${style} ${seed} section ${k} (${s.name})`;
                assert.ok(s.patterns.length <= songLimits.sectionPatterns, `${where}: ${s.patterns.length} placements`);
                assert.ok(auto.length <= songLimits.auto, `${where}: ${auto.length} curves`);
                for (const a of auto)
                {
                    const range = songCurveRange[a.param], text = where + ' ' + JSON.stringify(a);
                    assert.ok(range && Number.isInteger(a.inst) && a.inst >= -1 && a.inst < song.instruments.length, text);
                    assert.ok(a.points.length >= 2 && a.points.length <= songLimits.autoPoints, text);
                    a.points.forEach(([bar, value], j) =>
                    {
                        assert.ok(bar >= 0 && bar <= s.bars && value >= range[0] && value <= range[1], text);
                        assert.ok(!j || bar >= a.points[j - 1][0], text);
                    });
                }
            });
        }
});
