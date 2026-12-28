'use strict';
const test = require('node:test'), assert = require('node:assert');
const { musicRate, songValidate, instrumentInfo, instrumentRender } = require('./load.js')
    .loadPlayer(['musicRate', 'songValidate', 'instrumentInfo', 'instrumentRender']);

// a validated instrument of a type, with knobs
const make = (type, knobs, more) =>
    songValidate({ v: 1, instruments: [{ type, knobs, ...more }], patterns: [{ inst: 0 }], sections: [{ bars: 1 }] }).instruments[0];
const peak = s => s.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

test('drums are one-shots, the others hold for the note', () =>
{
    assert.deepStrictEqual(instrumentInfo(make('akick')), { drum: true, hold: false, damp: false });
    assert.deepStrictEqual(instrumentInfo(make('sbass')), { drum: false, hold: true, damp: false });
    const kick = make('akick'), bass = make('sbass', [.5, .5, 0]);
    assert.strictEqual(instrumentRender(kick, 0, .1).length, instrumentRender(kick, 0, 2).length);
    // a held note lasts its length, then its own release
    const second = instrumentRender(bass, 0, 1).length, tenth = instrumentRender(bass, 0, .1).length;
    assert.ok(second >= musicRate && second < 1.5*musicRate, second/musicRate + ' s');
    assert.ok(second - tenth > .85*musicRate, 'a longer note is longer');
    // a note of no length is still a note, and not negative
    assert.ok(instrumentRender(bass, 0, .001).length > 0);
});

test('pitch moves a note by semitones, and stays in range', () =>
{
    const crossings = s => s.reduce((n, x, i) => n + (i && x >= 0 != s[i-1] >= 0), 0);
    const sub = make('sub', [0, 0, .5]);
    const low = crossings(instrumentRender(sub, 0, 1)), high = crossings(instrumentRender(sub, 12, 1));
    assert.ok(Math.abs(high/low - 2) < .03, 'an octave up doubles the pitch: ' + high/low);
    for (const type of ['sub', 'slead', 'sbass', 'spad', 'pluck', 'bell', 'keys', 'chip', 'brass'])
        for (const pitch of [-200, 200, NaN])
            assert.ok(instrumentRender(make(type), pitch, .1).every(isFinite), type + ' at ' + pitch);
});

test('the detune knob changes a lead and keeps its length', () =>
{
    const one = instrumentRender(make('slead', [.5, .5, 0]), 0, .5), two = instrumentRender(make('slead', [.5, .5, 1]), 0, .5);
    assert.strictEqual(one.length, two.length);
    assert.notDeepStrictEqual(one, two);
});

// (overnight 11: songValidate gives a type with no voice one of its family (validate.js songVoiceFor), so
// these are instruments that skipped it: the voice layer itself still plays them silence)
test('a type the player does not know plays silence', () =>
{
    for (const type of ['theremin', 'none', 'custom', 'kick', 'toString'])
    {
        const unchecked = { ...make('akick'), type };
        assert.strictEqual(instrumentRender(unchecked, 0, 1).length, 0, type);
        assert.deepStrictEqual(instrumentInfo(unchecked), { drum: false, hold: false, damp: false }, type);
    }
});

test('a held note sounds at most twenty seconds, whatever it asks for', () =>
{
    const s = instrumentRender(make('spad', [.5, .5, 0]), 0, 600);
    assert.ok(s.length <= (20 + 4)*musicRate, s.length/musicRate + ' s'); // (the sound's own release after it)
});

// the second pass's sounds
const newTypes = { clap: 'drum', tom: 'drum', shaker: 'drum', cymbal: 'drum', crackle: 'drum', tick: 'drum',
    pluck: 'shot', bell: 'shot', chip: 'hold', sub: 'hold', keys: 'hold' };

test('every new type renders clean, audible sound at every knob corner', () =>
{
    for (const type in newTypes)
        for (const a of [0, .5, 1]) for (const b of [0, .5, 1]) for (const c of [0, .5, 1])
        {
            const s = instrumentRender(make(type, [a, b, c]), 0, .25);
            assert.ok(s.length > 20, `${type} ${a},${b},${c} is ${s.length} samples`);
            assert.ok(s.every(isFinite), `${type} ${a},${b},${c} has a bad sample`);
            assert.ok(peak(s) > .001 && peak(s) <= 1, `${type} ${a},${b},${c} peaks at ${peak(s)}`);
        }
});

test('the new types say how they are played, and name their knobs', () =>
{
    const { instrumentTypes } = require('./load.js').loadPlayer(['instrumentTypes']);
    for (const [type, kind] of Object.entries(newTypes))
    {
        // (overnight 5: a pluck and a bell are muted where the chord changes)
        assert.deepStrictEqual(instrumentInfo(make(type)), { drum: kind == 'drum', hold: kind == 'hold', damp: false, ...(['pluck', 'bell'].includes(type) ? { mute: 'chord' } : {}) }, type);
        assert.strictEqual(instrumentTypes[type].knobNames.length, 3, type);
    }
});

test('a held chip note lasts as long as asked, a pluck rings its own length', () =>
{
    const chip = make('chip', [.5, 0, .5]);
    assert.ok(instrumentRender(chip, 0, 1).length > 2*instrumentRender(chip, 0, .3).length);
    const pluck = make('pluck');
    assert.strictEqual(instrumentRender(pluck, 0, .1).length, instrumentRender(pluck, 0, 2).length);
});

const dspTypes = { akick: 'drum', asnare: 'drum', ahat: 'drum', sbass: 'hold', slead: 'hold', spad: 'hold', brass: 'hold' };

test('every new DSP synth type renders clean, audible sound at every knob corner', () =>
{
    const { instrumentTypes } = require('./load.js').loadPlayer(['instrumentTypes']);
    for (const [type, kind] of Object.entries(dspTypes))
    {
        // (overnight 5: a pluck and a bell are muted where the chord changes)
        assert.deepStrictEqual(instrumentInfo(make(type)), { drum: kind == 'drum', hold: kind == 'hold', damp: false, ...(['pluck', 'bell'].includes(type) ? { mute: 'chord' } : {}) }, type);
        assert.strictEqual(instrumentTypes[type].knobNames.length, 3, type);
        for (const a of [0, .5, 1]) for (const b of [0, .5, 1]) for (const c of [0, .5, 1])
        {
            const s = instrumentRender(make(type, [a, b, c]), 0, .25);
            assert.ok(s.length > 50, `${type} ${a},${b},${c} is ${s.length} samples`);
            assert.ok(s.every(isFinite), `${type} ${a},${b},${c} has a bad sample`);
            assert.ok(peak(s) > .001 && peak(s) <= 1, `${type} ${a},${b},${c} peaks at ${peak(s)}`);
        }
    }
});
