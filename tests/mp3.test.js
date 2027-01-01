'use strict';
// MP3 export (src/mp3.js) with the encoder the page fetches (lib/lame/): the file it writes, read back frame by frame
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { mp3Encode } = require('../src/mp3.js'), root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const lame = () => require('../lib/lame/WasmMediaEncoder.min.js').createEncoder('audio/mpeg', new Uint8Array(fs.readFileSync(path.join(root, 'lib/lame/mp3.wasm'))));

// the frames of an MP3 file (MPEG-1 layer III): each one's bit rate, sample rate and channels, and whether they fill the file to its last byte
const rates = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
function frames(bytes)
{
    const list = [];
    let at = 0;
    while (at + 4 <= bytes.length)
    {
        const [a, b, c, d] = bytes.subarray(at, at + 4);
        if (a != 0xff || (b & 0xfe) != 0xfa)
            break;
        const kbps = rates[c >> 4], rate = [44100, 48000, 32000][c >> 2 & 3];
        list.push({ kbps, rate, channels: d >> 6 == 3 ? 1 : 2 });
        at += Math.floor(144000*kbps/rate) + (c >> 1 & 1);
    }
    return { list, whole: at == bytes.length };
}
const tone = (n, hz, gain = .4) => Float32Array.from({ length: n }, (x, i) => gain*Math.sin(2*Math.PI*hz*i/44100));

test('a stereo song is a file of 192 kbps frames, as long as the song and a moment more', async () =>
{
    const n = 44100*3 + 777, said = [], bytes = await mp3Encode(await lame(), [tone(n, 440), tone(n, 660)], 44100, 192, part => said.push(part)), { list, whole } = frames(bytes);
    assert.ok(whole, 'frames from the first byte to the last');
    assert.ok(list.every(f => f.kbps == 192 && f.rate == 44100 && f.channels == 2));
    // (the encoder's own delay before the first sample, and the last frame filled up: under three frames in all)
    assert.ok(list.length*1152 >= n && list.length*1152 < n + 3*1152, `${list.length} frames for ${n} samples`);
    assert.ok(Math.abs(bytes.length - n/44100*192000/8) < 2500, 'a tenth of the WAV, near enough');
    assert.equal(said[said.length - 1], 1), assert.ok(said.every((p, i) => p > (said[i - 1] || 0)), 'how far it is only goes up');
});
test('mono is a mono file; the same song twice is the same file, whatever was made between', async () =>
{
    const encoder = await lame(), n = 44100, once = await mp3Encode(encoder, [tone(n, 330)], 44100, 128);
    assert.ok(frames(once).whole && frames(once).list.every(f => f.kbps == 128 && f.channels == 1));
    await mp3Encode(encoder, [tone(n*2, 500), tone(n*2, 700)], 44100, 192);
    assert.deepEqual(Buffer.from(await mp3Encode(encoder, [tone(n, 330)], 44100, 128)), Buffer.from(once));
});
test('samples past full scale are clipped, and one that is no number is silence: the file is the same as the clipped song\'s', async () =>
{
    const encoder = await lame(), loud = tone(44100, 220, 3), clipped = loud.map(x => Math.max(-1, Math.min(1, x)));
    loud[500] = NaN, clipped[500] = 0;
    const a = await mp3Encode(encoder, [loud, loud], 44100, 192), b = await mp3Encode(encoder, [clipped, clipped], 44100, 192);
    assert.ok(frames(a).whole), assert.deepEqual(Buffer.from(a), Buffer.from(b));
});
test('the page has the button and the file, and fetches the encoder only from its own folder, only when asked', () =>
{
    const page = read('index.html'), scripts = [...page.matchAll(/<script src="?([^">\s]+)/g)].map(m => m[1]), mp3 = read('src/mp3.js');
    assert.match(page, /<button id=mp3[^>]*>Export MP3<\/button>/);
    assert.ok(scripts.includes('src/mp3.js') && scripts.indexOf('src/mp3.js') < scripts.indexOf('src/bench/bench.js'));
    assert.ok(!scripts.some(s => /lib\//.test(s)), 'not loaded with the page');
    assert.doesNotMatch(mp3, /https?:|createMp3Encoder|createOggEncoder/, 'the library\'s own ways to it fetch from another site');
    for (const f of ['WasmMediaEncoder.min.js', 'mp3.wasm', 'LICENSE-wasm-media-encoders.txt', 'COPYING-LAME.txt', 'README.txt'])
        assert.ok(fs.existsSync(path.join(root, 'lib/lame', f)), f);
    assert.match(read('THIRD-PARTY.md'), /LAME/), assert.match(read('docs/SOURCES.md'), /LAME/);
});
