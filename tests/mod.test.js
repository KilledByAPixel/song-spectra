'use strict';
// Overnight 5, task 16: the ProTracker module reader (tools/mod.js): bounded, never trusting a length.
const test = require('node:test'), assert = require('node:assert');
const { readMod } = require('../tools/mod.js');

// a small 4-channel module: one pattern, one sample of `sampleBytes` (its header says `claimed` words)
function makeMod({ songLength = 1, orders = [0], claimed = 4, sampleBytes = 8, sig = 'M.K.', cut = 0 } = {})
{
    const head = new Uint8Array(1084);
    head.set([...'TEST SONG'].map(c => c.charCodeAt(0)), 0);
    const s = 20; // sample 1
    head.set([...'kick'].map(c => c.charCodeAt(0)), s);
    head[s + 22] = claimed >> 8, head[s + 23] = claimed & 255, head[s + 25] = 64, head[s + 29] = 1; // (length in words; volume 64; loop length 1 word: none)
    head[950] = songLength, head[951] = 127;
    orders.forEach((o, i) => head[952 + i] = o);
    head.set([...sig].map(c => c.charCodeAt(0)), 1080);
    const pattern = new Uint8Array(64*4*4);
    // row 0, channel 0: sample 1, period 428 (C-2), effect C (volume) 0x30
    pattern.set([0x01, 0xAC, 0x1C, 0x30], 0);
    // row 4, channel 1: sample 1, period 214 (C-3)
    pattern.set([0x00, 0xD6, 0x10, 0x00], 4*16 + 4);
    const all = new Uint8Array(head.length + pattern.length + sampleBytes);
    all.set(head, 0), all.set(pattern, head.length);
    return cut ? all.slice(0, all.length - cut) : all;
}

test('a module reads: title, channels, order, a note on its row with its sample, period, note and effect', () =>
{
    const m = readMod(makeMod());
    assert.strictEqual(m.title, 'TEST SONG');
    assert.strictEqual(m.channels, 4);
    assert.deepStrictEqual(m.order, [0]);
    assert.strictEqual(m.patterns.length, 1);
    assert.deepStrictEqual(m.patterns[0][0][0], { sample: 1, period: 428, note: 60, effect: 0xC, param: 0x30 });
    assert.strictEqual(m.patterns[0][4][1].note, 72);
    assert.strictEqual(m.patterns[0][1][0], null);
    assert.deepStrictEqual(m.samples[0], { name: 'kick', length: 8, finetune: 0, volume: 64, loopStart: 0, loopLength: 2, truncated: false });
});
test('a truncated header or pattern is refused, never read past its end', () =>
{
    assert.throws(() => readMod(makeMod().slice(0, 600)), /mod: truncated/);
    assert.throws(() => readMod(makeMod({ cut: 8 + 500 })), /mod: truncated/);
});
test('a song length past 128, or an order past the patterns the file holds, is refused', () =>
{
    assert.throws(() => readMod(makeMod({ songLength: 200 })), /mod: song length/);
    assert.throws(() => readMod(makeMod({ orders: [5] })), /mod: truncated/);
});
test('a sample that claims more than the file holds is cut to what is there, and says so', () =>
{
    const m = readMod(makeMod({ claimed: 5000 }));
    assert.strictEqual(m.samples[0].length, 8);
    assert.strictEqual(m.samples[0].truncated, true);
});
test('a signature it does not know is refused (15-sample and other formats are not read)', () =>
{
    assert.throws(() => readMod(makeMod({ sig: 'XXXX' })), /mod: not a/);
});
