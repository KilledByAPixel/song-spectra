'use strict';
const test = require('node:test'), assert = require('node:assert');
const { hashRandom, hashDrop, hashVelocity, hashTime } = require('./load.js').loadPlayer(['hashRandom', 'hashDrop', 'hashVelocity', 'hashTime']);

test('purposes keep their numbers', () =>
{
    assert.deepStrictEqual([hashDrop, hashVelocity, hashTime], [0, 1, 2]);
});

test('draws are in 0..1 and spread out', () =>
{
    let sum = 0, low = 0;
    for (let step = 0; step < 10000; ++step)
    {
        const r = hashRandom(4127, 2, step, hashDrop);
        assert.ok(r >= 0 && r < 1);
        sum += r;
        r < .1 && ++low;
    }
    assert.ok(Math.abs(sum/10000 - .5) < .02, 'mean ' + sum/10000);
    assert.ok(Math.abs(low/10000 - .1) < .02, 'share under .1: ' + low/10000);
});

test('a draw depends on every input', () =>
{
    const base = hashRandom(1, 2, 3, 0);
    assert.notStrictEqual(hashRandom(2, 2, 3, 0), base);
    assert.notStrictEqual(hashRandom(1, 3, 3, 0), base);
    assert.notStrictEqual(hashRandom(1, 2, 4, 0), base);
    assert.notStrictEqual(hashRandom(1, 2, 3, 1), base);
});

test('the same inputs always give the same draw', () =>
{
    assert.strictEqual(hashRandom(4127, 5, 300, 2), hashRandom(4127, 5, 300, 2));
});

// THE FORMAT'S CONTRACT: these were recorded when the function was written. If this test
// fails the function has changed, and every saved song's variation with it: put it back.
test('recorded draws never change', () =>
{
    assert.strictEqual(hashRandom(0, 0, 0, 0), 0.148721095174551);
    assert.strictEqual(hashRandom(1, 2, 3, 0), 0.13560637389309704);
    assert.strictEqual(hashRandom(4127, 0, 16, 1), 0.5142943579703569);
    assert.strictEqual(hashRandom(4127, 5, 300, 2), 0.26336798071861267);
    assert.strictEqual(hashRandom(4294967295, 15, 100000, 0), 0.5815894298721105);
});
