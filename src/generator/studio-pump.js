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

// (knobs: the person's own for the pad, kept as every part's are)
function studioPump(pump, amount, { sections, instruments, patterns, trace, master, scale, knobs })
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

    // the pad: the chords' own notes, each chord held until the next. Of two notes side by side it holds the upper, and it leaves out a note that
    // would lie a semitone (or a seventh, or a ninth) against what another part holds: struck and gone that is colour, held it is a clash
    const B = 16, made = new Map, own = instruments[6].cutoff ?? 1, cutoff = .62;
    const pitch = n => scale[studioMod(n[1], scale.length)] + 12*Math.floor(n[1]/scale.length) + (n[4] || 0), rubs = (x, y) => [1, 11].includes(Math.abs(pitch(x) - pitch(y))%12);
    // (what the other parts of a section sound between two bars of it, in steps from the first; a struck sound rings a beat on.
    // The last of a note: the bar whose chord it is the root of, in the bass: there a major seventh over it is the chord's own)
    const around = (s, from, to) => s.patterns.flatMap(e =>
    {
        const [q, a = 0, b = s.bars] = Array.isArray(e) ? e : [e], p = patterns[q], size = (p.bars || 1)*B, out = [];
        // (the pad of the section's other chords may be in the list already)
        if (![4, 5, 6, 7, 9].includes(p.inst) || instruments[p.inst].type == 'none')
            return out;
        const ring = studioRings.includes(instruments[p.inst].type) ? 4 : 0;
        for (let at = a*B; at < b*B; at += size)
            out.push(...p.notes.filter(n => at + n[0] < b*B).map(n => [at + n[0] - from*B, n[1], n[2] + ring, n[3], n[4] || 0, p.inst == 4 && !n[4] && studioMod(n[1] - s.chords[Math.floor((at + n[0])/B)], scale.length) == 0 ? Math.floor((at + n[0])/B) - from : -1]));
        return out.filter(n => n[0] < (to - from)*B && n[0] + n[2] > 0);
    });
    // (and what the section before leaves ringing over its first beat)
    const over = (k, from) => !k || from ? [] : around(sections[k - 1], 0, sections[k - 1].bars).map(n => [n[0] - sections[k - 1].bars*B, ...n.slice(1, 5), -1]).filter(n => n[0] + n[2] > 0);
    const hold = (q, others) =>
    {
        const p = patterns[q], end = (p.bars || 1)*B, struck = [...new Set(p.notes.map(n => n[0]))].sort((a, b) => a - b).map(t => p.notes.filter(n => n[0] == t)), kept = [];
        // (a chord played one note after another, as Chiptune does, is taken together, half a bar of it at a time)
        const hits = [...Array(end/8).keys()].flatMap(k =>
        {
            const here = struck.filter(h => h[0][0] >= k*8 && h[0][0] < k*8 + 8), notes = here.flat();
            return !here.length || here.some(h => h.length > 1) ? here.filter(h => h.length > 1) : [notes.filter((n, i) => notes.findIndex(x => pitch(x) == pitch(n)) == i).map(n => [k*8, ...n.slice(1)])];
        });
        const key = h => h.map(n => n[1] + '/' + (n[4] || 0)).sort().join(), half = h => Math.floor((h[0][0] + 2)/8);
        // (the same chord struck again, or another voicing of it within the half bar, is one held chord)
        for (const h of hits)
        {
            const last = kept[kept.length - 1];
            last && (key(h) == key(last) || half(h) == half(last) && !h.some(x => last.some(y => rubs(x, y)))) || kept.push(h);
        }
        const notes = kept.flatMap((h, i) =>
        {
            const from = i ? h[0][0] : 0, to = i + 1 < kept.length ? kept[i + 1][0][0] : end, up = h.slice().sort((a, b) => pitch(a) - pitch(b)).slice(-4);
            const rub = n => others.reduce((sum, x) => { const long = Math.min(to, x[0] + x[2]) - Math.max(from, x[0]); return sum + (long > 2 && rubs(n, x) && !(x[5] == Math.floor((h[0][0] + 2)/B) && studioMod(pitch(n) - pitch(x), 12) == 11) ? long : 0); }, 0);
            const clear = up.filter((n, j) => j == up.length - 1 || pitch(up[j + 1]) - pitch(n) > 2).filter((n, j, all) => !all.slice(j + 1).some(x => rubs(n, x)) && !rub(n));
            // (never nothing at all: a hole in the pad is a hole in the pump)
            return (clear.length ? clear : [up.reduce((best, n) => rub(n) < rub(best) ? n : best)])
                .map(n => [from, n[1], to - from, .8, ...(n[4] ? [n[4]] : [])]);
        });
        const text = JSON.stringify([p.bars, notes]);
        notes.length && !made.has(text) && made.set(text, patterns.push({ inst: studioPumpPad, bars: p.bars || 1, notes, ...(p.fixed ? { fixed: true } : {}) }) - 1);
        return notes.length ? made.get(text) : -1;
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
            const pad = hold(q, [...around(s, span[0] || 0, span[1] ?? s.bars), ...over(k, span[0])]);
            pad < 0 || s.patterns.push(span.length ? [pad, ...span] : pad);
        }
        // (where the chords' filter moves, the pad's moves with it)
        for (const a of (s.auto || []).filter(a => a.inst == 6 && (a.param == 'cutoff' || a.param == 'vol')))
            s.auto.push({ inst: studioPumpPad, param: a.param, points: a.points.map(([b, v]) => [b, a.param == 'vol' ? v : round(Math.min(1, v*cutoff/own))]) });
    });
    if (!made.size)
        return;
    while (instruments.length < studioPumpPad)
        instruments.push({ type: 'none' });
    instruments[studioPumpPad] = { type: pump.pad, knobs: knobs ? knobs.slice() : [.45, .5, .5], hp: .34, cutoff, chorus: .35, reverb: .3, vol: 1, trim: round(pump.level*(amount > 1 ? 1.1 : 1)*.85), voiceRev: 2, pump: m.pad, pumpMode: 'kick', pumpBack: m.back };
}
