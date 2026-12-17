'use strict';

// The score printer (tools/score-print.js) must show the defects a reviewer is asked to
// find (plan §3.3 D.3): a dropped accidental, a wrong octave, an overlong note, pedal bleed,
// and an accompaniment collision each change the printed score, in the bar where they are.
const test = require('node:test'), assert = require('node:assert');
const { printScore, pitchName, chordName } = require('../tools/score-print.js');

// a two-hand piano song in A major (key 0): left hand inst 0, right hand inst 1
const song = ({ left = [], right = [], pedals, bars = 2, rightOctave = 0, leftOctave = -1 } = {}) => ({
    v: 1, bpm: 90, key: 0, scale: [0,2,4,5,7,9,11], beatsPerBar: 4, seed: 1,
    instruments: [{ type: 'piano', octave: leftOctave, voiceRev: 2, pedalGroup: 1 }, { type: 'piano', octave: rightOctave, voiceRev: 2, pedalGroup: 1 }],
    patterns: [{ inst: 0, bars, fixed: true, notes: left, ...(pedals ? { pedals } : {}) }, { inst: 1, bars, fixed: true, notes: right }],
    sections: [{ name: 'A', bars, chords: [0], patterns: [0, 1] }], order: [0],
    edit: { style: 'piano', pinned: {}, draws: {} },
});
const bar = (text, n) => text.split('\n\n').find(b => b.startsWith(`bar ${n} `)) || '';

test('pitch names: 0 is A3; chords are named from what sounds', () =>
{
    assert.deepStrictEqual([0, 3, 12, -21, 4].map(pitchName), ['A3', 'C4', 'A4', 'C2', 'C#4']);
    assert.strictEqual(chordName(new Set([9, 1, 4]), 9), 'A');
    assert.strictEqual(chordName(new Set([9, 0, 4]), 4), 'Am/E');
    assert.strictEqual(chordName(new Set([2, 9]), 2), 'D5');
});

test('an accidental shows: dropping it changes the printed pitch', () =>
{
    const withIt = printScore(song({ right: [[0, 2, 4, .6, 1]] }), { expand: 'all' }),
        without = printScore(song({ right: [[0, 2, 4, .6]] }), { expand: 'all' });
    assert.match(bar(withIt, 1), /RH\s+1 D4:4/);   // C#4 raised a semitone
    assert.match(bar(without, 1), /RH\s+1 C#4:4/);
});

test('a wrong octave shows', () =>
{
    assert.match(bar(printScore(song({ right: [[0, 2, 4, .6]], rightOctave: 1 }), { expand: 'all' }), 1), /RH\s+1 C#5:4/);
});

test('an overlong note shows its length, its tie over the bar line, and LONG past two bars', () =>
{
    const text = printScore(song({ right: [[8, 0, 12, .6]] }), { expand: 'all' });
    assert.match(bar(text, 1), /RH\s+3 A3:12→/);
    assert.match(bar(text, 2), /RH\s+\(A3\)/);
    const long = printScore(song({ right: [[0, 0, 40, .6]], bars: 4 }), { expand: 'all' });
    assert.match(bar(long, 1), /! LONG 1: A3 40/);
});

test('pedal bleed shows: a chord held by the pedal into the next chord', () =>
{
    // bar 1: A major (A1 C#2 E2: the left hand is an octave down) released at its end; bar 2:
    // D major struck, keys down.
    // Pedal held straight through both bars: the A chord's C#3 and E3 ring under the D chord.
    const left = [[0, -7, 16, .5], [0, -5, 16, .5], [0, -3, 16, .5], [16, -4, 16, .5], [16, -2, 16, .5], [16, 0, 16, .5]];
    const blurred = printScore(song({ left, pedals: [[1, 32]] }), { expand: 'all' });
    assert.match(bar(blurred, 2), /! BLEED 1: C#2/);
    assert.match(bar(blurred, 2), /! BLEED 1: E2/);
    // lifted at the chord change and pressed again a step later: no bleed
    const clean = printScore(song({ left, pedals: [[1, 16], [17, 32]] }), { expand: 'all' });
    assert.doesNotMatch(clean, /BLEED/);
});

test('an accompaniment collision shows: the left hand at or above the melody', () =>
{
    // the right hand plays C#4; the left hand holds E4 (an octave down instrument: degree 11)
    const text = printScore(song({ right: [[4, 2, 4, .6]], left: [[0, 11, 16, .5]] }), { expand: 'all' });
    assert.match(bar(text, 1), /! COLLIDE 2: LH E4 vs RH C#4/);
    assert.doesNotMatch(printScore(song({ right: [[4, 2, 4, .6]], left: [[0, 0, 16, .5]] }), { expand: 'all' }), /COLLIDE/);
});

test('it prints every generated anchor-style song without failing, and flags nothing in a clean phrase', () =>
{
    const { loadAll, seeded } = require('./load.js'), { generate } = loadAll(['generate']);
    for (const style of ['piano', 'synthwave'])
        assert.match(printScore(generate(style, {}, seeded(5))), /^SCORE /);
    assert.doesNotMatch(printScore(song({ right: [[0, 9, 4, .6], [4, 8, 4, .6]], left: [[0, 0, 16, .5]] }), { expand: 'all' }), /! /);
});
