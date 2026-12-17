'use strict';

// Overnight 5, task 16: a ProTracker module reader (31 samples; M.K., M!K!, FLT4, 4CHN, 6CHN, 8CHN),
// for reading public-domain or CC0 tracker modules as reference material. Bounded: every length
// in the file is checked against the bytes there; a header or pattern that runs past the end is
// refused, a sample that claims more than remains is cut and marked. Never trusts the file.
//   readMod(bytes) -> { title, channels, order: [pattern index], patterns: [rows (64) of
//     [channel cells: { sample (1-31, 0 none), period, note (MIDI, period 428 = C-2 = 60), effect,
//     param } or null if empty]], samples: [{ name, length (bytes), finetune (-8..7), volume
//     (0-64), loopStart, loopLength (bytes), truncated }] }
const modChannels = { 'M.K.': 4, 'M!K!': 4, 'FLT4': 4, '4CHN': 4, '6CHN': 6, '8CHN': 8 };

function readMod(bytes)
{
    if (bytes.length < 1084)
        throw new Error('mod: truncated header');
    const text = (at, n) => String.fromCharCode(...bytes.subarray(at, at + n)).replace(/\0.*$/s, '').replace(/[^\x20-\x7e]/g, '').trim();
    const word = at => (bytes[at] << 8) | bytes[at + 1];
    const sig = String.fromCharCode(...bytes.subarray(1080, 1084)), channels = modChannels[sig];
    if (!channels)
        throw new Error('mod: not a 31-sample ProTracker module (signature ' + JSON.stringify(sig) + ')');
    const songLength = bytes[950];
    if (songLength < 1 || songLength > 128)
        throw new Error('mod: song length ' + songLength + ' (1 to 128)');
    const order = [...bytes.subarray(952, 952 + songLength)];
    // the pattern count: the highest index in the whole order table, as ProTracker counts it
    const count = Math.max(...bytes.subarray(952, 1080)) + 1, patternBytes = 64*channels*4;
    if (1084 + count*patternBytes > bytes.length)
        throw new Error('mod: truncated patterns (' + count + ' patterns need ' + (1084 + count*patternBytes) + ' bytes, the file has ' + bytes.length + ')');
    const patterns = [];
    for (let p = 0; p < count; ++p)
    {
        const rows = [];
        for (let r = 0; r < 64; ++r)
        {
            const row = [];
            for (let c = 0; c < channels; ++c)
            {
                const at = 1084 + p*patternBytes + (r*channels + c)*4, b0 = bytes[at], b1 = bytes[at + 1], b2 = bytes[at + 2], b3 = bytes[at + 3];
                const sample = (b0 & 0xF0) | (b2 >> 4), period = ((b0 & 0x0F) << 8) | b1, effect = b2 & 0x0F;
                row.push(sample || period || effect || b3 ? { sample, period, note: period ? Math.round(60 + 12*Math.log2(428/period)) : null, effect, param: b3 } : null);
            }
            rows.push(row);
        }
        patterns.push(rows);
    }
    // the samples' data follows the patterns, in order; each cut to what the file holds
    let at = 1084 + count*patternBytes;
    const samples = [];
    for (let k = 0; k < 31; ++k)
    {
        const h = 20 + 30*k, claimed = 2*word(h + 22), length = Math.max(0, Math.min(claimed, bytes.length - at));
        samples.push({ name: text(h, 22), length, finetune: ((bytes[h + 24] & 15) ^ 8) - 8, volume: Math.min(64, bytes[h + 25]),
            loopStart: 2*word(h + 26), loopLength: 2*word(h + 28), truncated: length < claimed });
        at += length;
    }
    return { title: text(0, 20), channels, order, patterns, samples };
}

module.exports = { readMod };
