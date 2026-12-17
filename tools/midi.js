'use strict';

// A small Standard MIDI File reader (formats 0 and 1), for reading public-domain scores into the
// library's skeletons. Bounded: it reads notes, tempo, time and key signatures and track names,
// and REPORTS anything it skips rather than guessing (the plan's bounded importer, §4 item 4).
//   readMidi(bytes) -> { format, division, tempo (µs a quarter, the first), timeSig: [num, den],
//     keySig: { sharps, minor } | null, tracks: [{ name, notes: [{ tick, dur, pitch (MIDI), vel }] }],
//     skipped: { [what]: count } }
function readMidi(bytes)
{
    let at = 0;
    const u8 = () => bytes[at++], u16 = () => (bytes[at++] << 8) | bytes[at++], u32 = () => ((bytes[at++] << 24) | (bytes[at++] << 16) | (bytes[at++] << 8) | bytes[at++]) >>> 0;
    const vlq = () => { let v = 0, b; do { b = bytes[at++]; v = (v << 7) | (b & 127); } while (b & 128 && at < bytes.length); return v; };
    const text = n => String.fromCharCode(...bytes.slice(at, at + n));
    if (text(4) != 'MThd') throw new Error('midi: not a MIDI file');
    at = 4;
    const headerLength = u32(), format = u16(), count = u16(), division = u16();
    at = 8 + headerLength;
    if (division & 0x8000) throw new Error('midi: SMPTE time division is not supported');
    const out = { format, division, tempo: 500000, timeSig: [4, 4], keySig: null, tracks: [], skipped: {} };
    const skip = what => out.skipped[what] = (out.skipped[what] || 0) + 1;
    let tempoSeen = false, timeSeen = false;
    for (let t = 0; t < count && at < bytes.length; ++t)
    {
        if (text(4) != 'MTrk') { skip('unknown chunk'); at += 8 + ((bytes[at + 4] << 24 | bytes[at + 5] << 16 | bytes[at + 6] << 8 | bytes[at + 7]) >>> 0); --t; continue; }
        at += 4;
        const length = u32(), end = at + length, track = { name: '', notes: [] }, open = new Map;
        let tick = 0, status = 0;
        while (at < end)
        {
            tick += vlq();
            let s = bytes[at];
            if (s & 0x80) { status = s; ++at; } else s = status; // (running status)
            if (s == 0xFF)
            {
                const type = u8(), len = vlq(), data = bytes.slice(at, at + len);
                if (type == 0x51 && len == 3) { !tempoSeen && (out.tempo = data[0] << 16 | data[1] << 8 | data[2]); tempoSeen = true; }
                else if (type == 0x58 && len >= 2) { !timeSeen && (out.timeSig = [data[0], 2**data[1]]); timeSeen = true; }
                else if (type == 0x59 && len == 2) out.keySig ||= { sharps: data[0] << 24 >> 24, minor: !!data[1] };
                else if (type == 0x03) track.name = String.fromCharCode(...data);
                at += len;
                status = 0;
            }
            else if (s == 0xF0 || s == 0xF7) { at += vlq(); skip('sysex'); status = 0; }
            else
            {
                const kind = s & 0xF0, ch = s & 15, a = u8(), b = kind == 0xC0 || kind == 0xD0 ? 0 : u8();
                if (kind == 0x90 && b > 0)
                {
                    const key = ch*128 + a;
                    open.has(key) || open.set(key, []);
                    open.get(key).push({ tick, pitch: a, vel: b });
                }
                else if (kind == 0x80 || kind == 0x90)
                {
                    const stack = open.get(ch*128 + a);
                    const n = stack && stack.shift();
                    n ? track.notes.push({ tick: n.tick, dur: Math.max(1, tick - n.tick), pitch: n.pitch, vel: n.vel }) : skip('note-off without a note');
                }
                else if (kind != 0xB0 && kind != 0xC0) skip('other channel events');
            }
        }
        for (const stack of open.values())
            stack.length && skip('notes left on') ;
        at = end;
        track.notes.sort((x, y) => x.tick - y.tick || x.pitch - y.pitch);
        out.tracks.push(track);
    }
    return out;
}

module.exports = { readMidi };
