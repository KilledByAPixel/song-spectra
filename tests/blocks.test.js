'use strict';
const test = require('node:test'), assert = require('node:assert');
const { loadAll } = require('./load.js');
const B = loadAll(['blockEuclid', 'blockOnsets', 'musicSeeded']);

// the gaps between hits, around the circle
const gaps = bits =>
{
    const on = bits.map((b, i) => b ? i : -1).filter(i => i >= 0);
    return on.map((s, i) => ((on[(i + 1)%on.length] - s) + bits.length)%bits.length || bits.length);
};

test('Euclid spreads hits as evenly as they go', () =>
{
    assert.deepStrictEqual(B.blockEuclid(3, 8), [1,0,0,1,0,0,1,0]);   // the tresillo
    assert.deepStrictEqual(B.blockEuclid(4, 16), [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0]);
    for (let steps = 1; steps <= 32; ++steps)
        for (let hits = 0; hits <= steps; ++hits)
        {
            const bits = B.blockEuclid(hits, steps);
            assert.strictEqual(bits.length, steps);
            assert.strictEqual(bits.filter(Boolean).length, hits, `${hits} over ${steps}`);
            if (hits)
            {
                assert.strictEqual(bits[0], 1, `${hits} over ${steps} starts on a hit`);
                const g = gaps(bits);
                assert.ok(Math.max(...g) - Math.min(...g) <= 1, `${hits} over ${steps}: gaps ${g}`);
            }
        }
});

test('Euclid rotates, and takes any numbers without breaking', () =>
{
    assert.deepStrictEqual(B.blockEuclid(3, 8, 1), [0,1,0,0,1,0,0,1]);
    assert.deepStrictEqual(B.blockEuclid(3, 8, -1), [0,0,1,0,0,1,0,1]);
    assert.deepStrictEqual(B.blockEuclid(3, 8, 9), B.blockEuclid(3, 8, 1));
    assert.deepStrictEqual(B.blockEuclid(9, 8), Array(8).fill(1));
    assert.deepStrictEqual(B.blockEuclid(-2, 8), Array(8).fill(0));
    assert.deepStrictEqual(B.blockEuclid(3, 0), []);
    assert.deepStrictEqual(B.blockOnsets(B.blockEuclid(3, 8)), [0, 3, 6]);
});

test('a seeded random function repeats itself, and differs by seed', () =>
{
    const a = B.musicSeeded(5), b = B.musicSeeded(5), c = B.musicSeeded(6);
    const run = r => Array.from({ length: 50 }, r);
    const x = run(a);
    assert.deepStrictEqual(x, run(b));
    assert.notDeepStrictEqual(x, run(c));
    assert.ok(x.every(v => v >= 0 && v < 1));
});
