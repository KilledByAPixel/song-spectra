'use strict';
// The balance gauge (tools/balance.js), on signals whose answer is known.
const test = require('node:test'), assert = require('node:assert');
const { kWeight, balanceLoudness, balanceHits } = require('../tools/balance.js');
const rate = 44100, sine = (f, amp, s = 3) => Float64Array.from({ length: s*rate }, (_, i) => amp*Math.sin(2*Math.PI*f*i/rate));
const loud = (f, amp) => { const c = kWeight(sine(f, amp)); return balanceLoudness([c, c]); };

test('a 997 Hz full-scale stereo sine reads 0 LUFS; half of it 6.02 lower', () =>
{
    assert.ok(Math.abs(loud(997, 1)) <= .1, loud(997, 1));
    assert.ok(Math.abs(loud(997, 1) - loud(997, .5) - 6.0206) < .01);
});

test('60 Hz reads lower than 997 Hz, 4 kHz higher; silence is -Infinity', () =>
{
    assert.ok(loud(60, .5) < loud(997, .5) - .5);
    assert.ok(loud(4000, .5) > loud(997, .5) + 2);
    assert.strictEqual(balanceLoudness([new Float64Array(rate*2), new Float64Array(rate*2)]), -Infinity);
});

test('a kick\'s hit level does not depend on how often it plays', () =>
{
    const track = gap =>
    {
        const x = new Float64Array(rate*4), on = [];
        for (let at = 0; at + 8000 < x.length; at += gap)
        {
            on.push(at);
            for (let i = 0; i < 6000; ++i)
                x[at + i] += Math.exp(-i/1800)*Math.sin(2*Math.PI*70*i/rate);
        }
        const c = kWeight(x);
        return balanceHits([c, c], on);
    };
    assert.ok(Number.isFinite(track(22050)));
    assert.ok(Math.abs(track(22050) - track(44100)) < .1, track(22050) + ' ' + track(44100));
});
