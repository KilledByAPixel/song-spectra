'use strict';

///////////////////////////////////////////////////////////////////////////////
// mp3.js - samples to an MP3 file
//
// A tool's file, not the player's: a game never needs it.
//
// The encoder is not ours: LAME 3.100, compiled to WebAssembly by the wasm-media-encoders project (lib/lame/, with both licences). The page fetches it
// the first time an MP3 is asked for, from this site and nowhere else.
//
// An MP3 begins and ends with a few hundredths of a second of silence, which is how the format works: a loop repeats without a gap only as a WAV.
//
// Called from: the bench's Export.
///////////////////////////////////////////////////////////////////////////////

const mp3Folder = 'lib/lame/';
let mp3Loading = null, mp3Line = Promise.resolve(); // (the encoder on its way or here; and one file at a time, as it holds one song's state)

// the encoder: its script, then its WebAssembly, once (one that did not come is asked for again the next time)
const mp3Load = () => mp3Loading ||= (async () =>
{
    const gone = () => new Error('the MP3 encoder did not load');
    globalThis.WasmMediaEncoder || await new Promise((done, fail) =>
    {
        const script = document.createElement('script');
        script.src = mp3Folder + 'WasmMediaEncoder.min.js', script.onload = done, script.onerror = () => fail(gone());
        document.head.append(script);
    });
    const file = await fetch(mp3Folder + 'mp3.wasm').catch(() => { throw gone(); });
    if (!file.ok)
        throw gone();
    return WasmMediaEncoder.createEncoder('audio/mpeg', new Uint8Array(await file.arrayBuffer()));
})().catch(e => { mp3Loading = null; throw e; });

// channels: one array of samples per channel, one or two, each -1 to 1 (clipped if past it); kbps: a constant bit rate
// progress(part): called as it goes, with how far it is, 0 to 1
// returns a promise of the bytes of the MP3 file, a Uint8Array
async function mp3Encode(encoder, channels, sampleRate, kbps, progress)
{
    const length = channels[0].length, block = sampleRate, parts = [], some = channels.map(() => new Float32Array(block));
    encoder.configure({ sampleRate, channels: channels.length, bitrate: kbps });
    let paused = Date.now();
    for (let at = 0; at < length; at += block)
    {
        const n = Math.min(block, length - at);
        channels.forEach((from, c) =>
        {
            for (let i = 0; i < n; ++i)
            {
                const x = from[at + i];
                some[c][i] = x > 1 ? 1 : x < -1 ? -1 : x || 0;
            }
        });
        parts.push(encoder.encode(some.map(s => s.subarray(0, n))).slice()); // (the encoder's own bytes, copied before it writes over them)
        progress && progress((at + n)/length);
        // (the page goes on answering; a tab out of sight is given a turn only once a second, so there it works on)
        if (Date.now() - paused > 40 && !(typeof document == 'object' && document.hidden))
            await new Promise(r => setTimeout(r)), paused = Date.now();
    }
    parts.push(encoder.finalize().slice());
    const bytes = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
    let at = 0;
    for (const p of parts)
        bytes.set(p, at), at += p.length;
    return bytes;
}

// the page's own: the encoder fetched if it is not here yet. 192 kbps in stereo, 128 in mono
const mp3Bytes = (channels, sampleRate = 44100, progress) =>
    mp3Line = mp3Line.catch(() => {}).then(async () => mp3Encode(await mp3Load(), channels, sampleRate, channels.length > 1 ? 192 : 128, progress));

if (typeof module == 'object')
    module.exports = { mp3Encode };
