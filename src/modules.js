'use strict';

///////////////////////////////////////////////////////////////////////////////
// modules.js - the sounds inside a tracker module: a ProTracker MOD or a FastTracker 2 XM
//
// A tool's file, not the player's: the main page takes a person's own instruments from such files (own.js), in the browser; tools/mod.js reads MODs with it.
//
// moduleSounds(bytes) -> { title, sounds: [{ name, zones }] }, each sound with something in it; or null: this is neither. A zone is one recording:
//   { data (Int16Array), rate (Hz), root (the key it plays at that rate, semitones from A3, may be fractional), lo, hi (the keys it is for), volume (0..1),
//     loop: null or { from, to (frames), back (true: there and back) } }
// Every length in a file is checked against the bytes there: what runs past the end is cut, and a file is never trusted.
//
// Called from: src/bench/bench.js, tools/mod.js, tests/own24.test.js.
///////////////////////////////////////////////////////////////////////////////

// A ProTracker module (31 samples; M.K., M!K!, FLT4, 4CHN, 6CHN, 8CHN; overnight 5). Bounded: every length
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

// a MOD's sounds: 8-bit recordings, one a sound; 8287 Hz is its note C-2, middle C here
function modSounds(bytes)
{
    const m = readMod(bytes), sounds = [];
    let at = 1084 + m.patterns.length*64*m.channels*4;
    m.samples.forEach((s, k) =>
    {
        const raw = bytes.subarray(at, at + s.length);
        at += s.length;
        if (s.length < 32)
            return;
        // (a loop of one word is none; some old files give its start in bytes, not words)
        let from = s.loopStart;
        s.loopLength > 2 && from + s.loopLength > s.length && (from >>= 1);
        const to = Math.min(s.length, from + s.loopLength), loop = s.loopLength > 2 && to - from > 2 ? { from, to, back: false } : null;
        sounds.push({ name: s.name || 'sample ' + (k + 1), zones: [{ data: Int16Array.from(raw, v => (v << 24 >> 24)*256), rate: 8287*2**(s.finetune/96), root: 3, lo: -72, hi: 84, volume: (s.volume || 64)/64, loop }] });
    });
    return { title: m.title, sounds };
}

// an XM's sounds: 8 or 16 bits, stored as the change from one to the next; an instrument may have up to 16 recordings, each for some of its keys
function xmSounds(bytes)
{
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), size = bytes.length, fail = why => { throw new Error('xm: ' + why); },
        u8 = at => at < size ? bytes[at] : fail('cut short'), i8 = at => u8(at) << 24 >> 24, u16 = at => at + 2 <= size ? view.getUint16(at, true) : fail('cut short'), u32 = at => at + 4 <= size ? view.getUint32(at, true) : fail('cut short'),
        text = (at, n) => String.fromCharCode(...bytes.subarray(at, at + n)).replace(/\0.*$/s, '').replace(/[^\x20-\x7e]/g, '').trim();
    u16(58) == 0x104 || fail('version ' + u16(58).toString(16) + ' (only 104 is read)');
    const patterns = u16(70), instruments = u16(72), sounds = [];
    patterns <= 256 && instruments <= 256 || fail(patterns + ' patterns, ' + instruments + ' instruments');
    let at = 60 + u32(60), total = 0;
    for (let p = 0; p < patterns; ++p)
    {
        const head = u32(at);
        head >= 9 || fail('a bad pattern');
        at += head + u16(at + 7);
    }
    for (let k = 0; k < instruments && at + 29 <= size; ++k)
    {
        const head = u32(at), name = text(at + 4, 22), count = u16(at + 27), keys = at + 33, own = count ? u32(at + 29) : 40;
        head >= 29 && count <= 64 && own >= 40 && own <= 4096 || fail('a bad instrument');
        at += head;
        const heads = [];
        for (let j = 0; j < count; ++j, at += own)
            heads.push({ bytes: u32(at), from: u32(at + 4), long: u32(at + 8), volume: u8(at + 12), fine: i8(at + 13), type: u8(at + 14), up: i8(at + 16), packed: u8(at + 17) == 0xAD, name: text(at + 18, 22) });
        const zones = heads.map(h =>
        {
            const wide = h.type & 16 ? 2 : 1, room = Math.max(0, Math.min(h.bytes, size - at)), n = Math.floor(room/wide), start = at;
            at += h.packed ? Math.ceil(h.bytes/2) + 16 : h.bytes;
            if (h.packed || n < 32) // (packed by another program's own scheme: not read)
                return null;
            (total += n) <= 1 << 25 || fail('too much sound in it');
            const data = new Int16Array(n);
            for (let i = 0, v = 0; i < n; ++i)
                data[i] = v = wide == 2 ? v + view.getInt16(start + 2*i, true) << 16 >> 16 : v + (bytes[start + i] << 8) << 16 >> 16;
            const from = Math.min(n, Math.floor(h.from/wide)), to = Math.min(n, from + Math.floor(h.long/wide));
            // (8363 Hz is its key C-4, middle C here; the sample's own tuning says how much faster or slower it is to play there)
            return { data, rate: 8363*2**((h.up + h.fine/128)/12), root: 3, lo: Infinity, hi: -Infinity, volume: Math.min(64, h.volume)/64 || 1, loop: h.type & 3 && to - from > 1 ? { from, to, back: (h.type & 3) == 2 } : null };
        });
        // (which of its 96 keys plays which recording: each gets the stretch from its first to its last)
        for (let key = 0; count && key < 96 && keys + key < size; ++key)
        {
            const z = zones[bytes[keys + key]];
            z && (z.lo = Math.min(z.lo, key - 45), z.hi = Math.max(z.hi, key - 45));
        }
        const used = zones.filter(z => z && z.hi >= z.lo).sort((a, b) => a.lo - b.lo || a.hi - b.hi);
        used.forEach((z, j) => j && z.lo <= used[j - 1].hi && (z.lo = used[j - 1].hi + 1));
        const fit = used.filter(z => z.lo <= z.hi);
        fit.length && sounds.push({ name: name || heads.map(h => h.name).find(Boolean) || 'instrument ' + (k + 1), zones: fit });
    }
    return { title: text(17, 20), sounds };
}

function moduleSounds(bytes)
{
    const begins = (at, word) => bytes.length > at + word.length && [...word].every((c, i) => bytes[at + i] == c.charCodeAt(0));
    return begins(0, 'Extended Module: ') ? xmSounds(bytes) : Object.keys(modChannels).some(sig => begins(1080, sig)) ? modSounds(bytes) : null;
}

if (typeof module == 'object')
    module.exports = { readMod, moduleSounds };
