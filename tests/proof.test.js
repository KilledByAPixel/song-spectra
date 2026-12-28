'use strict';
// The proofreader (tools/proof-read.js), on notes whose answer is known.
const test = require('node:test'), assert = require('node:assert');
const P = require('../tools/proof-read.js');
const n = (part, step, len, pitch, ring = 0) => ({ part, step, len, pitch, ring });
const C = [3, 7, 10], Cmaj7 = [3, 7, 10, 2]; // (pitch classes from A: C E G, and B)

test('a minor ninth held between two parts is a clash; a clean triad is not', () =>
{
    const r = P.proofRead([n('lead', 0, 8, 4), n('p6', 0, 8, -9)], 8, () => C); // C#4 over C3: a minor ninth
    assert.strictEqual(r.share.clash, 1);
    assert.strictEqual(r.share.held, 1);
    assert.strictEqual(P.proofRead([n('p6', 0, 8, 3), n('p6', 0, 8, 7), n('p6', 0, 8, 10)], 8, () => C).share.clash, 0);
});

test('a major seventh voiced root under, seventh over, of a chord that has it is colour, not a clash', () =>
{
    const r = P.proofRead([n('p6', 0, 8, 3), n('lead', 0, 8, 14)], 8, () => Cmaj7); // C4 and B4
    assert.strictEqual(r.share.clash, 0);
    assert.strictEqual(r.share.colour, 1);
    // the seventh under its root is a minor ninth: a clash
    assert.strictEqual(P.proofRead([n('p6', 0, 8, 2), n('lead', 0, 8, 15)], 8, () => Cmaj7).share.clash, 1);
    // a major seventh the chord does not have: a clash
    assert.strictEqual(P.proofRead([n('p6', 0, 8, 3), n('lead', 0, 8, 14)], 8, () => C).share.clash, 1);
});

test('a struck note ringing over the next chord counts; a passing eighth is a clash but not a held one', () =>
{
    const ring = P.proofRead([n('p7', 0, 4, 3, 4), n('lead', 4, 4, 4)], 8, () => null);
    assert.ok(ring.share.clash > 0);
    const passing = P.proofRead([n('p6', 0, 8, 3), n('lead', 2, 2, 4)], 8, () => C);
    assert.ok(passing.share.clash > 0);
    assert.strictEqual(passing.share.held, 0);
    // one part's own ring into its next note is how a struck voice sounds
    assert.strictEqual(P.proofRead([n('lead', 0, 2, 3, 4), n('lead', 2, 2, 4)], 8, () => null).share.clash, 0);
});
