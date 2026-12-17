'use strict';

///////////////////////////////////////////////////////////////////////////////
// wav.js - samples to a WAV file
//
// A tool's file, not the player's: a game never needs it.
//
// Called from: the bench's Export, and tools/spectra-reference.js.
///////////////////////////////////////////////////////////////////////////////

// channels: one array of samples per channel, each -1 to 1 (clipped if past it)
// returns the bytes of a 16-bit WAV file, a Uint8Array
function wavBytes(channels, sampleRate = 44100)
{
    const count = channels.length, length = channels[0].length, size = length*count*2,
        data = new DataView(new ArrayBuffer(44 + size)),
        text = (at, t) => [...t].forEach((c, i) => data.setUint8(at + i, c.charCodeAt()));
    text(0, 'RIFF'); data.setUint32(4, 36 + size, 1); text(8, 'WAVEfmt ');
    data.setUint32(16, 16, 1);                  // the format chunk's size
    data.setUint16(20, 1, 1);                   // PCM
    data.setUint16(22, count, 1);
    data.setUint32(24, sampleRate, 1);
    data.setUint32(28, sampleRate*count*2, 1);  // bytes a second
    data.setUint16(32, count*2, 1);             // bytes a frame
    data.setUint16(34, 16, 1);                  // bits a sample
    text(36, 'data'); data.setUint32(40, size, 1);
    for (let i = 0; i < length; ++i)
        for (let c = 0; c < count; ++c)
            data.setInt16(44 + (i*count + c)*2, Math.max(-1, Math.min(1, channels[c][i] || 0))*32767, 1);
    return new Uint8Array(data.buffer);
}

if (typeof module == 'object')
    module.exports = { wavBytes };
