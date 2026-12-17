'use strict';

// Song files a game might be handed that are small, pass validation, and used to crash
// the player, freeze it or run it out of memory (found by the final review, 2026-09-30).
// Every one must bake without throwing, in bounded time.
const test = require('node:test'), assert = require('node:assert');
const { musicBake, musicBakeSteps, songValidate, songLayout, effectRun, effectMasterSteps, instrumentTypes } =
    require('./load.js').loadPlayer(['musicBake', 'musicBakeSteps', 'songValidate', 'songLayout', 'effectRun', 'effectMasterSteps', 'instrumentTypes']);

// bake a song a slice at a time; returns the result, the whole time and the longest slice
function timed(song)
{
    const steps = musicBakeSteps(song), t0 = performance.now();
    let worst = 0, s;
    do
    {
        const t = performance.now();
        s = steps.next();
        worst = Math.max(worst, performance.now() - t);
    }
    while (!s.done);
    return { baked: s.value, ms: performance.now() - t0, worst };
}

// (overnight 11: was "plays silence". A type with no voice now plays one of its family (validate.js
// songVoiceFor), so these names must be taken as unknown types, never as the object's own properties:
// each plays one of our voices, finite and in range, and the rest still plays)
test('an instrument type named like a property of every object is an unknown type, and plays one of our voices', () =>
{
    for (const type of ['toString', 'constructor', '__proto__', 'hasOwnProperty', 'valueOf'])
    {
        const song = { v: 1, instruments: [{ type }, { type: 'akick' }],
            patterns: [{ inst: 0, notes: [[0]] }, { inst: 1, notes: [[8]] }], sections: [{ bars: 1, patterns: [0, 1] }] };
        const voice = songValidate(song).instruments[0].type;
        assert.ok(voice != type && Object.prototype.hasOwnProperty.call(instrumentTypes, voice), type + ' plays ' + voice);
        const { samples: [left] } = musicBake(song);
        assert.ok(left.every(isFinite), type);
        assert.ok(left.every(x => Math.abs(x) <= 1), type);
        assert.ok(left.slice(8*5513).some(x => x != 0), type + ': the kick after it is heard');
    }
});

test('a tiny file asking for millions of notes is cut to a bounded number, quickly', () =>
{
    // 512 hats in a bar, 32 copies a section, a 64-bar section, played nine times: 9.4
    // million notes from two kilobytes
    const song = { v: 1, bpm: 240, beatsPerBar: 2, stepsPerBeat: 2, instruments: [{ type: 'ahat' }],
        patterns: [{ inst: 0, bars: 1, notes: Array.from({ length: 512 }, (_, i) => [i%4]) }],
        sections: [{ bars: 64, patterns: Array(32).fill(0) }], order: Array(9).fill(0) };
    const t = performance.now(), layout = songLayout(songValidate(song));
    assert.ok(performance.now() - t < 1500, 'layout took ' + (performance.now() - t).toFixed(0) + ' ms');
    assert.ok(layout.notes.length <= 100000, layout.notes.length + ' notes');
    const { ms } = timed(song);
    assert.ok(ms < 15000, 'the bake took ' + ms.toFixed(0) + ' ms');
});

test('long held notes of many lengths bake in bounded time', () =>
{
    // pads up to 16 bars long at the slowest tempo, every one a different length (so none
    // is reused): this ran Node out of memory
    const song = { v: 1, bpm: 40, beatsPerBar: 7, stepsPerBeat: 4, instruments: [{ type: 'spad', knobs: [.5, .5, 1] }],
        patterns: [{ inst: 0, bars: 16, notes: Array.from({ length: 80 }, (_, i) => [0, 0, 448 - i]) }],
        sections: [{ bars: 16, patterns: [0] }] };
    const { baked, ms } = timed(song);
    assert.ok(ms < 20000, 'the bake took ' + ms.toFixed(0) + ' ms');
    assert.ok(baked.samples[0].every(isFinite));
});

test('the master bus turns anything non-finite into silence rather than spreading it', () =>
{
    const left = Float32Array.from([0, .5, NaN, -.5, Infinity, .25]), right = Float32Array.from(left);
    effectRun(effectMasterSteps(left, right, .5));
    assert.ok(left.every(isFinite) && right.every(isFinite));
    assert.strictEqual(left[2], 0);
    assert.ok(left[1] > 0);
});
