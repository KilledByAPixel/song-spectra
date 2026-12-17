'use strict';
// Overnight 5, task 15: the copy check flags only what is long and distinctive (tools/copy-check.js).
const test = require('node:test'), assert = require('node:assert');
const { copyFlags } = require('../tools/copy-check.js');
const theirs = new Map([['common', new Set(['a', 'b', 'c'])], ['rare', new Set(['a'])], ['pair', new Set(['a', 'b'])], ['ours-first', new Set(['d'])]]);
const ours = new Map([['common', 'lofi 1001 bar 3'], ['rare', 'dnb 1002 bar 9'], ['pair', 'action 1003 bar 1'], ['ours-first', 'adventure 1001 bar 5'], ['unknown', 'techno 1001 bar 2']]);
test('a pattern three sources share is vocabulary, never flagged', () =>
{
    assert.ok(!copyFlags(ours, theirs, new Set).some(f => f.key == 'common'));
});
test('a pattern only one or two sources play is flagged', () =>
{
    assert.deepStrictEqual(copyFlags(ours, theirs, new Set).map(f => f.key).filter(k => k != 'ours-first').sort(), ['pair', 'rare']);
});
test('a pattern the generator wrote before any reference was read is exempt', () =>
{
    assert.ok(!copyFlags(ours, theirs, new Set(['ours-first'])).some(f => f.key == 'ours-first'));
});
test('a flag says where ours is and which sources play it', () =>
{
    const f = copyFlags(ours, theirs, new Set).find(x => x.key == 'rare');
    assert.deepStrictEqual([f.where, f.sources], ['dnb 1002 bar 9', 1]);
});
