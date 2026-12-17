'use strict';
// Overnight 5, task 2: the roughness gauge (tools/roughness.js) must rank sounds whose answer is
// known before any reading of a song is trusted.
const test = require('node:test'), assert = require('node:assert'), path = require('path');
const { roughnessOf } = require('../tools/roughness.js');
const { loadPlayer } = require('./load.js');
const P = loadPlayer(['instrumentRenderSteps', 'songValidate', 'musicRenderContext', 'synthHz']);
const rate = 44100;

// a harmonic tone: 6 partials at 1/k, 1 s, `semis` from A3
const harmonic = semis =>
{
    const f = 220*2**(semis/12), x = new Float32Array(rate);
    for (let k = 1; k <= 6; ++k)
        for (let i = 0; i < rate; ++i)
            x[i] += Math.sin(2*Math.PI*f*k*i/rate)/k;
    return x;
};
const mix = list => list.reduce((s, x) => { for (let i = 0; i < s.length; ++i) s[i] += x[i] || 0; return s; }, new Float32Array(rate));
const r = semis => roughnessOf(mix(semis.map(harmonic)), rate, 0, rate);

// (like with like: the summed model rises with the number of partials, so a chord is compared with
// chords of as many notes)
const ranks = (smooths, roughs) =>
{
    for (const smooth of smooths)
        for (const rough of roughs)
            assert.ok(r(smooth) < r(rough), `${smooth} (${r(smooth).toExponential(3)}) < ${rough} (${r(rough).toExponential(3)})`);
};
test('roughness ranks known intervals', () => ranks([[0, 12], [0, 7]], [[0, 6], [0, 1]]));
test('roughness ranks known triads', () => ranks([[0, 4, 7], [0, 3, 7]], [[0, 1, 7], [0, 6, 7], [0, 4, 5]]));
test('roughness ranks a major and minor third together above a plain chord of four', () => ranks([[0, 4, 7, 12]], [[0, 3, 4, 7]]));

test('roughness does not depend on level', () =>
{
    const x = mix([0, 4, 7].map(harmonic)), quiet = x.map(v => v*.25);
    assert.ok(Math.abs(roughnessOf(x, rate, 0, rate) - roughnessOf(quiet, rate, 0, rate)) < 1e-6*roughnessOf(x, rate, 0, rate));
});

// (NOT VALIDATED, and so not asserted: whether the gauge separates an inharmonic FM bell from a
// harmonic one of the same brightness. It does not: a reference FM bell on A4 over A minor reads
// 5.6e-2 at ratio 3.5 and 5.8e-2 at ratio 3. A harmonic tone's 5th partial is already a major
// third; the 3.5 bell's fault is partials off the harmonic series (2.5, 4.5, 9.5, 11.5), which
// this model scores as ordinary close pairs. The bell's gate is tests/consonance.test.js's
// harmonicity test. An earlier version of this file compared tone .5 with tone .2 and passed on
// brightness alone.)
