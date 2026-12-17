'use strict';
const test = require('node:test'), assert = require('node:assert');
const { wavBytes } = require('../src/wav.js');

const text = (bytes, at, n) => String.fromCharCode(...bytes.slice(at, at + n));
const view = bytes => new DataView(bytes.buffer);

test('a stereo file has the right header', () =>
{
    const bytes = wavBytes([new Float32Array(1000), new Float32Array(1000)]), v = view(bytes);
    assert.strictEqual(bytes.length, 44 + 1000*2*2);
    assert.strictEqual(text(bytes, 0, 4), 'RIFF');
    assert.strictEqual(v.getUint32(4, true), bytes.length - 8);
    assert.strictEqual(text(bytes, 8, 8), 'WAVEfmt ');
    assert.strictEqual(v.getUint16(20, true), 1);       // PCM
    assert.strictEqual(v.getUint16(22, true), 2);       // channels
    assert.strictEqual(v.getUint32(24, true), 44100);
    assert.strictEqual(v.getUint32(28, true), 44100*4); // bytes a second
    assert.strictEqual(v.getUint16(32, true), 4);       // bytes a frame
    assert.strictEqual(v.getUint16(34, true), 16);
    assert.strictEqual(text(bytes, 36, 4), 'data');
    assert.strictEqual(v.getUint32(40, true), 4000);
});

test('samples are 16 bits, the channels in turn, clipped at full scale', () =>
{
    const v = view(wavBytes([[0, 1, -1, 5, NaN], [.5, 0, 0, -5, 0]]));
    const at = (frame, channel) => v.getInt16(44 + (frame*2 + channel)*2, true);
    assert.deepStrictEqual([at(0,0), at(0,1)], [0, 16383]);
    assert.deepStrictEqual([at(1,0), at(2,0)], [32767, -32767]);
    assert.deepStrictEqual([at(3,0), at(3,1)], [32767, -32767]);
    assert.strictEqual(at(4,0), 0);
});

test('a mono file, at another rate', () =>
{
    const v = view(wavBytes([[0, .25]], 22050));
    assert.strictEqual(v.getUint16(22, true), 1);
    assert.strictEqual(v.getUint32(24, true), 22050);
    assert.strictEqual(v.getUint32(40, true), 4);
});
