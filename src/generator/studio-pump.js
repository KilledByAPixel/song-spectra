'use strict';

///////////////////////////////////////////////////////////////////////////////
// studio-pump.js - a song that pumps: the kick pushes the band down, and it swells back over most of the beat
//
// Every dance style ducks its bass and chords under the kick for a tenth of a second, to make room for it (pumpMode 'kick' in the
// libraries). That is not heard as a pump. This is: the dip is deeper, it comes back slowly (instrument.pumpBack, in beats), and the
// room goes down with the band (master.roomPump), or its tail would fill the hole. It needs a held sound, and most of our chords are short
// stabs: so in the choruses a soft pad (instrument 10) holds each chord as long as it lasts. No other note changes.
//
// HOW MUCH: the person's own choice, pinned.pump: 0 off, 1 on, 2 strong; else the song's draw, sPump, which a style's share of songs has on
// (Frank, 2027-01-01: for some songs in the right styles, not for all; 1 is the strength to use, 2 is often too much).
//
// Called from: studio.js studioBuild, at its end. The fields it writes: player/validate.js.
///////////////////////////////////////////////////////////////////////////////

// share: how many of a style's songs pump by themselves; pad, level: the held sound of its choruses. A style without a row cannot pump
const studioPumps =
{
    house:     { share: .4, pad: 'warmpoly', level: 1.53 },
    techno:    { share: .35, pad: 'stringer', level: 1.53 },
    synthwave: { share: .35, pad: 'warmpoly', level: 1.28 },
    dnb:       { share: 0, pad: 'warmpoly', level: 1.2 },
    lofi:      { share: 0, pad: 'warmpoly', level: 1 },
    jazzhop:   { share: 0, pad: 'warmpoly', level: 1 },
    chiptune:  { share: 0, pad: 'warmpoly', level: 1 },
};
for (const key in studioPumps)
    studioLibrary[key].pump = studioPumps[key];

const studioPumpPad = 10;
// how far each part goes down, how long it takes to come back, and how much louder chords and second voice are made for it
const studioPumpDepths = [null,
    { chords: .7, arp: .5, second: .6, pad: .85, bass: .55, lead: .15, room: .5, back: .8, up: 1.12 },
    { chords: .88, arp: .7, second: .8, pad: .95, bass: .65, lead: .3, room: .75, back: .95, up: 1.28 }];

// what a song pumps at, 0 to 2: the choice pinned, one that was pinned when it was made (as musicSwingLit), else its draw
const studioPumpOf = (draws, pinned) => { const x = (pinned && pinned.pump) ?? draws.pumped ?? draws.sPump; return [1, 2].includes(x) ? x : 0; };

const musicPumpLit = song => song.edit && song.edit.pumps ? studioPumpOf(song.edit.draws || {}, song.edit.pinned) : 0; // (for the page)

// the kick has to play for there to be a pump
const studioPumpable = (lib, instruments, patterns) => !!lib.pump && !lib.hands && instruments[0].type != 'none' && patterns.some(p => p.inst == 0 && p.notes.length);

function studioPump(pump, amount, { sections, instruments, patterns, trace, master })
{
    const m = studioPumpDepths[amount], round = x => Math.round(x*1000)/1000;
    if (!m)
        return;
    for (const [slot, i] of Object.entries({ bass: 4, lead: 5, chords: 6, arp: 7, second: 9 }))
    {
        const x = instruments[i];
        if (!x || x.type == 'none')
            continue;
        x.pump = Math.max(x.pump || 0, m[slot]), x.pumpMode = 'kick', x.pumpBack = m.back;
        (slot == 'chords' || slot == 'second') && (x.trim = round((x.trim || 1)*m.up));
    }
    master.roomPump = m.room;

    // the pad: the chords' own notes, each chord held until the next
    const B = 16, held = new Map, own = instruments[6].cutoff ?? 1, cutoff = .62;
    const hold = q =>
    {
        const p = patterns[q], at = [...new Set(p.notes.map(n => n[0]))].sort((a, b) => a - b), hits = at.map(t => p.notes.filter(n => n[0] == t)).filter(h => h.length > 1), key = h => h.map(n => n[1] + '/' + (n[4] || 0)).sort().join();
        // (the same chord struck again, or another voicing of it within the half bar, is one held chord)
        const half = h => Math.floor((h[0][0] + 2)/8), kept = hits.filter((h, i) => !i || key(h) != key(hits[i - 1]) && half(h) != half(hits[i - 1])), end = (p.bars || 1)*B;
        const notes = kept.flatMap((h, i) => { const from = i ? h[0][0] : 0, to = i + 1 < kept.length ? kept[i + 1][0][0] : end; return h.slice(-4).map(n => [from, n[1], to - from, .8, ...(n[4] ? [n[4]] : [])]); });
        return notes.length ? patterns.push({ inst: studioPumpPad, bars: p.bars || 1, notes }) - 1 : -1;
    };
    sections.forEach((s, k) =>
    {
        if (!trace[k].peak)
            return;
        for (const e of s.patterns.slice())
        {
            const [q, ...span] = Array.isArray(e) ? e : [e];
            if (patterns[q].inst != 6)
                continue;
            held.has(q) || held.set(q, hold(q));
            held.get(q) < 0 || s.patterns.push(span.length ? [held.get(q), ...span] : held.get(q));
        }
        // (where the chords' filter moves, the pad's moves with it)
        for (const a of (s.auto || []).filter(a => a.inst == 6 && (a.param == 'cutoff' || a.param == 'vol')))
            s.auto.push({ inst: studioPumpPad, param: a.param, points: a.points.map(([b, v]) => [b, a.param == 'vol' ? v : round(Math.min(1, v*cutoff/own))]) });
    });
    if (![...held.values()].some(q => q >= 0))
        return;
    while (instruments.length < studioPumpPad)
        instruments.push({ type: 'none' });
    instruments[studioPumpPad] = { type: pump.pad, knobs: [.45, .5, .5], hp: .34, cutoff, chorus: .35, reverb: .3, vol: 1, trim: round(pump.level*(amount > 1 ? 1.1 : 1)*.85), voiceRev: 2, pump: m.pad, pumpMode: 'kick', pumpBack: m.back };
}
