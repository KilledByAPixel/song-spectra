'use strict';
// Overnight 4, workstream 5: the measured piano (piano.js pianoMeasuredSteps, type mpiano).
const test = require('node:test'), assert = require('node:assert');
const { loadPlayer } = require('./load.js');
const P = loadPlayer(['pianoMeasuredSteps', 'pianoTable', 'musicRate']);
const run = g => { for (;;) { const s = g.next(); if (s.done) return s.value; } };
const R = P.musicRate;

test('the measured piano: finite, repeatable, across the keyboard and the velocity tiers', () =>
{
    for (const pitch of [-36, -21, -9, 0, 12, 24, 39])
        for (const vb of [0, 3])
        {
            const a = run(P.pianoMeasuredSteps([.5, .5, .5], pitch, vb)), b = run(P.pianoMeasuredSteps([.5, .5, .5], pitch, vb));
            assert.ok(a.length > .5*R && a.length <= 8*R + 1, `pitch ${pitch}: length ${a.length}`);
            assert.ok(a.every(Number.isFinite), `pitch ${pitch}: finite`);
            assert.deepStrictEqual(a, b, `pitch ${pitch}: repeatable`);
            const peak = a.reduce((p, x) => Math.max(p, Math.abs(x)), 0);
            assert.ok(peak > .01 && peak < 1.5, `pitch ${pitch} vb ${vb}: peak ${peak}`);
        }
});

test('a harder strike is brighter, not only louder (the table\'s dynamics differ in tone)', () =>
{
    // the share of the first half second's energy above 1 kHz (a first difference's energy
    // against the signal's, as a brightness gauge), at A3
    const bright = x => { let e = 0, d = 0; for (let i = 1; i < R/2; ++i) e += x[i]*x[i], d += (x[i] - x[i - 1])**2; return d/e; };
    const soft = bright(run(P.pianoMeasuredSteps([.5, .5, .5], 0, 0))), hard = bright(run(P.pianoMeasuredSteps([.5, .5, .5], 0, 3)));
    assert.ok(hard > soft, `hard ${hard} against soft ${soft}`);
});

test('the table is whole: every key has three dynamics, each with its decays and partial levels', () =>
{
    assert.ok(P.pianoTable.length >= 20);
    for (const row of P.pianoTable)
    {
        assert.strictEqual(row.length, 6, 'key ' + row[0]);
        for (const d of row.slice(3))
            assert.ok(d.length >= 6 && d.slice(0, 4).every(x => x >= 0) && d[4] <= 0, 'key ' + row[0]);
    }
});

test('the measured piano\'s fundamental is in equal temperament, as the sampled piano plays (overnight 5)', () =>
{
    // (the lowest strong peak, within 3 cents of the key: the table's raw cents ran -16 to +56)
    const { framePeaks } = require('../tools/roughness.js');
    for (const pitch of [-24, 0, 24])
    {
        const x = run(P.pianoMeasuredSteps([0, .5, .5], pitch, 2)), hz = 440*2**((57 + pitch - 69)/12);
        const near = framePeaks(x, Math.round(.05*R), R).filter(p => Math.abs(1200*Math.log2(p.f/hz)) < 60);
        assert.ok(near.length, `pitch ${pitch}: a fundamental`);
        const f = near.reduce((a, b) => b.a > a.a ? b : a), cents = 1200*Math.log2(f.f/hz);
        assert.ok(Math.abs(cents) <= 3, `pitch ${pitch}: ${cents.toFixed(1)} cents`);
    }
});
