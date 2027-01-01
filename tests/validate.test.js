'use strict';
const test = require('node:test'), assert = require('node:assert');
const { songValidate, instrumentType, instrumentTypes } = require('./load.js').loadPlayer(['songValidate', 'instrumentType', 'instrumentTypes']);

// the smallest song there is
const tiny = () => ({ v: 1, instruments: [{ type: 'akick' }], patterns: [{ inst: 0, notes: [[0]] }], sections: [{ bars: 2, patterns: [0] }] });

test('a minimal song gets every default', () =>
{
    const s = songValidate(tiny());
    assert.strictEqual(s.bpm, 120);
    assert.strictEqual(s.key, 0);
    assert.deepStrictEqual(s.scale, [0,3,5,7,10]);
    assert.strictEqual(s.parallel, false);
    assert.strictEqual(s.beatsPerBar, 4);
    assert.strictEqual(s.stepsPerBeat, 4);
    assert.strictEqual(s.swing, 0);
    assert.strictEqual(s.seed, 0);
    assert.deepStrictEqual(s.order, [0]);
    assert.strictEqual(s.loop, 0);
    assert.deepStrictEqual(s.instruments[0], { type: 'akick', knobs: [.5,.5,.5], vol: 1, pan: 0, octave: 0, tune: 0,
        cutoff: 1, sweep: 0, pump: 0, echo: 0, reverb: 0, vary: { drop: 0, vel: 0, time: 0 } });
    assert.deepStrictEqual(s.patterns[0], { inst: 0, bars: 1, notes: [[0,0,1,1]] });
    assert.deepStrictEqual(s.sections[0], { name: '', bars: 2, chords: [0], patterns: [[0,0,2]], sweep: null });
    assert.deepStrictEqual(s.master, { drive: .5, echoSteps: 3, echoFeedback: .35, echoPump: 0, reverbSize: .5, reverbDamp: .5, tone: 1, wobble: 0, mixRev: 4 }); // (overnight 10: every song on the one master)
});

test('it throws only when there is no song to save', () =>
{
    for (const bad of [null, undefined, 7, 'song', [], () => 0])
        assert.throws(() => songValidate(bad), /not an object/);
    assert.throws(() => songValidate({}), /no version/);
    assert.throws(() => songValidate({ ...tiny(), v: '1' }), /no version/);
    assert.throws(() => songValidate({ ...tiny(), v: 2 }), /newer player/);
    assert.throws(() => songValidate({ ...tiny(), instruments: [] }), /no instruments/);
    assert.throws(() => songValidate({ ...tiny(), patterns: 'x' }), /no patterns/);
    assert.throws(() => songValidate({ ...tiny(), sections: undefined }), /no sections/);
});

test('the input is never changed', () =>
{
    const input = tiny();
    input.instruments[0].knobs = [9, -9];
    input.order = [0, 0, 99];
    const before = JSON.stringify(input);
    songValidate(input);
    assert.strictEqual(JSON.stringify(input), before);
});

test('numbers are clamped and wrong types take the default', () =>
{
    const s = songValidate({ ...tiny(), bpm: 9999, key: -40, beatsPerBar: 'four', stepsPerBeat: 9, swing: NaN, seed: -5,
        master: { drive: 7, echoSteps: 0, echoFeedback: 5, echoPump: -1 } });
    assert.strictEqual(s.bpm, 240);
    assert.strictEqual(s.key, -12);
    assert.strictEqual(s.beatsPerBar, 4);
    assert.strictEqual(s.stepsPerBeat, 4);
    assert.strictEqual(s.swing, 0);
    assert.strictEqual(s.seed, 0);
    assert.deepStrictEqual([s.master.drive, s.master.echoSteps, s.master.echoFeedback, s.master.echoPump], [1, 1, .8, 0]);
});

test('a bad scale falls back, a messy one is tidied', () =>
{
    assert.deepStrictEqual(songValidate({ ...tiny(), scale: [0, 5] }).scale, [0,3,5,7,10]);
    assert.deepStrictEqual(songValidate({ ...tiny(), scale: [2, 4, 7] }).scale, [0,3,5,7,10]); // does not start on 0
    assert.deepStrictEqual(songValidate({ ...tiny(), scale: 'minor' }).scale, [0,3,5,7,10]);
    assert.deepStrictEqual(songValidate({ ...tiny(), scale: [7, 0, 3, 3, 12, 2.5, -1] }).scale, [0,3,7]);
});

test('bad entries keep their place so indices stay right', () =>
{
    const s = songValidate({ v: 1,
        instruments: [null, { type: 'ahat' }],
        patterns: ['junk', { inst: 1, notes: [[0]] }, { inst: 5, notes: [[0]] }],
        sections: [7, { bars: 1, patterns: [1, 2, 9, [1, 0, 1], 'x'] }],
        order: [1, 0, 4, -1, 1.5] });
    assert.strictEqual(s.instruments[0].type, 'none');
    assert.strictEqual(s.instruments[1].type, 'ahat');
    assert.deepStrictEqual(s.patterns[0].notes, []);
    assert.strictEqual(s.patterns[1].inst, 1);
    assert.deepStrictEqual(s.patterns[2], { inst: 0, bars: 1, notes: [] }); // its instrument does not exist
    assert.deepStrictEqual(s.sections[0], { name: '', bars: 4, chords: [0], patterns: [], sweep: null });
    assert.deepStrictEqual(s.sections[1].patterns, [[1,0,1],[2,0,1],[1,0,1]]);
    assert.deepStrictEqual(s.order, [1, 0]);
});

test('notes outside their pattern are dropped, the rest are filled in', () =>
{
    const s = songValidate({ ...tiny(), patterns: [{ inst: 0, bars: 1, notes: [[0], [15, 2, 4, .5], [16], [-1], [1.5], 'x', [3, 99, 0, 7]] }] });
    assert.deepStrictEqual(s.patterns[0].notes, [[0,0,1,1], [15,2,4,.5], [3,48,1,1]]);
});

test('a section plays a pattern over part of itself', () =>
{
    const s = songValidate({ ...tiny(), sections: [{ bars: 8, patterns: [[0, 4], [0, 7, 8], [0, 6, 2], [0, 20, 30]] }] });
    assert.deepStrictEqual(s.sections[0].patterns, [[0,4,8], [0,7,8], [0,6,6], [0,8,8]]);
});

test('lists are cut to their limits', () =>
{
    const many = (n, x) => Array.from({ length: n }, () => x);
    const s = songValidate({ v: 1,
        instruments: many(40, { type: 'akick' }),
        patterns: many(200, { inst: 0, notes: many(2000, [0]) }),
        sections: many(50, { bars: 1, patterns: many(99, 0) }),
        order: many(500, 0) });
    assert.strictEqual(s.instruments.length, 16);
    assert.strictEqual(s.patterns.length, 128); // (raised from 64, 2026-11-27: Adventure's songs reached 63)
    assert.strictEqual(s.patterns[0].notes.length, 512);
    assert.strictEqual(s.sections.length, 32);
    assert.strictEqual(s.sections[0].patterns.length, 32);
    assert.strictEqual(s.order.length, 64);
});

test('a song is cut to 300 seconds', () =>
{
    // 60 bpm, 4 beats: a bar is 4 s, so 16 bars are 64 s and four of them fit
    const s = songValidate({ ...tiny(), bpm: 60, sections: [{ bars: 16, patterns: [0] }], order: [0,0,0,0,0,0], loop: 5 });
    assert.deepStrictEqual(s.order, [0,0,0,0]);
    assert.strictEqual(s.loop, 3); // clamped to what is left
    // one section alone too long: 40 bpm, 7 beats, a bar is 10.5 s, so 28 bars fit
    const t = songValidate({ ...tiny(), bpm: 40, beatsPerBar: 7, sections: [{ bars: 64, patterns: [0] }] });
    assert.strictEqual(t.sections[0].bars, 28);
    assert.deepStrictEqual(t.order, [0]);
});

test('the tool notes ride along, and cannot break the load', () =>
{
    assert.deepStrictEqual(songValidate({ ...tiny(), edit: { style: 'techno' } }).edit, { style: 'techno' });
    const loop = {}; loop.self = loop;
    assert.strictEqual(songValidate({ ...tiny(), edit: loop }).edit, undefined);
});

test('an older version number is accepted', () =>
{
    assert.strictEqual(songValidate({ ...tiny(), v: 0 }).v, 1);
});

test('a song saved as JSON and loaded again is the same song', () =>
{
    const first = songValidate({ ...tiny(), name: 'round trip', swing: .2, seed: 4127,
        instruments: [{ type: 'akick', knobs: [.2, .7, .4], pan: -.3 }, { type: 'slead', knobs: [1, 0, .3], vary: { drop: .1 } }],
        patterns: [{ inst: 1, bars: 2, notes: [[0, -3, 4, .5]] }],
        sections: [{ name: 'a', bars: 3, chords: [0, 2], patterns: [[0, 1, 3]], sweep: [0, 1] }],
        edit: { style: 'techno' } });
    const again = songValidate(JSON.parse(JSON.stringify(first)));
    assert.deepStrictEqual(again, first);
    // and validating twice changes nothing more
    assert.deepStrictEqual(songValidate(first), first);
});

// (overnight 11, carry-over #7: an old song naming the glock, removed overnight 10, rendered
// silence; now a type with no voice plays a voice of its family)
test('a type with no voice falls back to a voice of its family', () =>
{
    const typeOf = type => songValidate({ ...tiny(), instruments: [{ type }] }).instruments[0].type;
    const info = type => instrumentType(typeOf(type));
    // removed types: their named stand-ins
    for (const [old, now] of Object.entries({ glock: 'vibes', orchstrings: 'strings', horn: 'brass', kick: 'akick', snare: 'asnare', hat: 'ahat', bass: 'sbass', lead: 'slead', pad: 'spad' }))
        assert.strictEqual(typeOf(old), now, old);
    // an unknown drum: its nearest drum
    for (const [name, now] of Object.entries({ '909kick': 'akick', trapsnare: 'asnare', openhat: 'ahat', handclap: 'clap', crashcymbal: 'cymbal', lowtom: 'tom', congaperc: 'shaker' }))
        assert.strictEqual(typeOf(name), now, name);
    for (const name of ['909kick', 'trapsnare', 'openhat', 'lowtom'])
        assert.ok(info(name).drum, name + ' is a drum');
    // an unknown pitched voice: the first family its name suggests, else a plain pitched voice
    for (const [name, now] of Object.entries({ celesta: 'vibes', xylophone: 'marimba', tubularbells: 'bell', violin: 'strings', choirpad: 'spad', trombone: 'brass', guitar: 'pluck', subbass: 'sub', slapbass: 'sbass', sawlead: 'slead', organ: 'keys', squarewave: 'chip' }))
        assert.strictEqual(typeOf(name), now, name);
    for (const name of ['theremin', 'custom', 'toString', '__proto__', 'constructor', 'Glock2000'])
    {
        const type = info(name);
        assert.ok(type && !type.drum, name + ' plays a pitched voice');
    }
    assert.strictEqual(typeOf('theremin'), 'keys');
    // every fallback is a voice of ours, and a known type, or 'none' (a slot left empty), is kept
    for (const name of ['glock', 'theremin', 'toString', 'kick', 'zzz'])
        assert.ok(Object.prototype.hasOwnProperty.call(instrumentTypes, typeOf(name)), name);
    for (const name of ['akick', 'vibes', 'piano', 'dbass', 'trumpet', 'acidbass', 'none'])
        assert.strictEqual(typeOf(name), name);
    assert.strictEqual(typeOf(undefined), 'none');
    assert.strictEqual(typeOf(''), 'none');
    // a pack the removed type named is not kept; the stand-in plays its own
    assert.strictEqual(songValidate({ ...tiny(), instruments: [{ type: 'glock', pack: 'glock' }] }).instruments[0].pack, undefined);
});
