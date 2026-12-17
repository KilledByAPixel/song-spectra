'use strict';
// The proofreader (src/generator/proof.js), on notes whose answer is known.
const test = require('node:test'), assert = require('node:assert');
const { loadAll } = require('./load.js');
const P = loadAll(['proofRead', 'proofRepair', 'proofPair']);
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

test('the repair: the lower rank gives way, a held clash is gone, passing notes stay, apart pairs are left', () =>
{
    const parts = [{ part: 'lead', prio: 5, notes: [n('lead', 0, 8, 4)] }, { part: 'counter', prio: 1, notes: [n('counter', 0, 8, 3)] }, { part: 'bass', prio: 4, notes: [n('bass', 0, 8, -21)] }];
    const r = P.proofRepair(parts, 8, () => [4, 8, 11]); // (E G# B)
    assert.ok(r.touched >= 1);
    assert.strictEqual(parts[0].notes[0].pitch, 4);
    const all = parts.flatMap(p => p.notes);
    assert.strictEqual(P.proofRead(all, 8, () => [4, 8, 11]).share.held, 0);
    const passing = [{ part: 'lead', prio: 5, notes: [n('lead', 2, 2, 4)] }, { part: 'chords', prio: 3, notes: [n('chords', 0, 8, 3)] }];
    assert.strictEqual(P.proofRepair(passing, 8, () => C).touched, 0);
    const apart = [{ part: 'lead', prio: 5, notes: [n('lead', 0, 8, 4)] }, { part: 'bass', prio: 4, notes: [n('bass', 0, 8, -9)] }];
    assert.strictEqual(P.proofRepair(apart, 8, () => C, { apart: (a, b) => [a, b].includes('bass') }).touched, 0);
});

test('the repair leaves a part\'s own ringing into its next note alone, as the reader does', () =>
{
    // (a plucked tune steps E to F over E G# B: E rings into F; F is the tune's own next note, not a clash to repair)
    const parts = [{ part: 'lead', prio: 5, notes: [n('lead', 0, 2, 4, 4), n('lead', 2, 4, 5, 4)] }];
    const chord = () => [4, 8, 11];
    assert.strictEqual(P.proofRead(parts[0].notes.map(x => ({ ...x })), 8, chord).share.held, 0);
    assert.strictEqual(P.proofRepair(parts, 8, chord).touched, 0);
    assert.strictEqual(parts[0].notes[1].pitch, 5);
});
