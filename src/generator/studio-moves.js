'use strict';

///////////////////////////////////////////////////////////////////////////////
// studio-moves.js - a studio song's sound in motion (overnight 22)
//
// studio.js writes the notes; this makes the sound open and close over them, the way the 13K game's music did: bass,
// chords, arp and tune share an opening that starts dark and is bright when the chorus comes. It changes no note: filters,
// places, echoes and nothing else, all from one draw, sMove (0, or none: the song stands still, as before).
//
// How deep an opening goes is said by where a part's filter STARTS (0 to 1, player/effects.js effectFilterHz: .1 some 120 Hz,
// .3 some 370 Hz), since the sounds' own filters differ. The tune carries most of a band's brightness: where it stays
// open nobody hears the band open (tools/studio/depth.js), so it starts low too, and is open by the middle of the section.
//
// Called from: studio.js studioBuild, at its end. The fields it writes: player/validate.js.
///////////////////////////////////////////////////////////////////////////////

// start: where each part's filter starts in an opening. riff: a tune that is no singer's, which may start lower. plans: how often a song's
// first big opening is in its verses, one long one from the first bar to the first chorus, in its intro, or in the verses with the choruses
// breathing in their second half. wave: how deep the slow waves go; bars: their lengths. beat: how often a part's filter moves in time, half
// a bar or a bar. door: how often the band goes muffled for the bar before a chorus. phaser, pan, throws: a share of songs, a width, a height. ring: how much the chords' filter
// sings at its edge as it opens (instrument.peak, .35: 1 dB; the tunes' never does)
const studioMoves =
{
    synthwave: { ring: .35, start: { bass: .15, lead: .3, chords: .1, arp: .1, second: .2 }, plans: { verse: 2, long: 3, intro: 3, breath: 2 }, wave: .16, bars: [2, 4, 8], beat: .25, on: ['chords'], door: .35, phaser: .35, pan: .28, throws: 2 },
    house:     { ring: .35, start: { bass: .15, lead: .28, chords: .1, arp: .1, second: .2 }, plans: { verse: 2, long: 3, intro: 3, breath: 3 }, wave: .16, bars: [2, 4, 8], beat: .45, on: ['chords'], door: .45, phaser: .35, pan: .28, throws: 2 },
    techno:    { ring: .35, start: { bass: .15, lead: .2, chords: .1, arp: .1, second: .15 }, riff: true, plans: { verse: 2, long: 3, intro: 3, breath: 3 }, wave: .18, bars: [2, 4, 8], beat: .65, on: ['lead', 'chords'], door: .4, phaser: 0, pan: .3, throws: 2 },
    dnb:       { ring: .35, start: { bass: .15, lead: .3, chords: .1, arp: .1, second: .2 }, plans: { verse: 2, long: 2, intro: 3, breath: 3 }, wave: .16, bars: [2, 4, 8], beat: .3, on: ['chords'], door: .4, phaser: .3, pan: .3, throws: 2 },
    lofi:      { start: { bass: .25, lead: .32, chords: .18, arp: .2, second: .3 }, plans: { verse: 2, long: 3, intro: 3 }, wave: .12, bars: [4, 8], beat: 0, on: [], door: .25, phaser: .35, pan: .2, throws: 1.9 },
    jazzhop:   { start: { bass: .27, lead: .35, chords: .2, arp: .2, second: .32 }, plans: { verse: 2, long: 3, intro: 3 }, wave: .1, bars: [4, 8], beat: 0, on: [], door: .2, phaser: 0, pan: .2, throws: 1.9 },
    ambient:   { start: { bass: .22, lead: .32, chords: .17, arp: .2, second: .3 }, plans: { verse: 2, long: 3, intro: 3 }, wave: .16, bars: [8, 16], beat: 0, on: [], door: 0, phaser: .35, pan: .35, throws: 1.9 },
    chiptune:  { start: { bass: .3, lead: .4, chords: .25, arp: .2, second: .35 }, plans: { verse: 2, long: 3, intro: 3 }, wave: .12, bars: [4, 8], beat: .25, on: ['chords'], door: .2, phaser: 0, pan: .2, throws: 1.7 },
};

const studioMoveSlots = { bass: 4, lead: 5, chords: 6, arp: 7, second: 9 };

// m: the style's row above; seed: the song's sMove; sung: its tune is a singer's; form: what each section asked for
function studioMovement(m, seed, { sections, instruments, patterns, trace, form, sung })
{
    const rng = musicSeeded(seed), round = x => Math.round(x*1000)/1000, live = i => instruments[i] && instruments[i].type != 'none', own = i => instruments[i].cutoff ?? 1;
    const all = Object.entries(studioMoveSlots).filter(([, i]) => live(i)), curves = (s, i, param) => (s.auto || []).filter(a => a.inst == i && a.param == param);
    const sounds = (s, i) => s.patterns.some(e => patterns[Array.isArray(e) ? e[0] : e].inst == i), peak = k => !!trace[k].peak, weighed = o => { let x = rng()*Object.values(o).reduce((a, b) => a + b, 0); return Object.keys(o).find(k => (x -= o[k]) < 0); };
    const put = (s, i, param, points) => { s.auto = (s.auto || []).filter(a => a.inst != i || a.param != param); s.auto.push({ inst: i, param, points: points.map(([b, v]) => [round(b), round(v)]) }); };

    // SLOW WAVES: two or three parts, each at its own pace. A wave is added on top of a part's filter, so the filter comes down by its depth: no part
    // is ever brighter than its sound was made. (The chords have one wherever they can: they are heard, where an arp's highs lie 10 to 20 dB under the band's)
    const waving = (i, bars, depth, shape, phase) =>
    {
        const x = instruments[i], had = (x.move || []).find(w => w.param == 'cutoff'), was = own(i), now = round(Math.min(was, .92) - depth);
        if (now < .38 || had && had.depth >= .1)
            return false;
        x.cutoff = now, x.move = [...(x.move || []).filter(w => w != had), { param: 'cutoff', shape, bars, depth, phase }];
        sections.forEach(s => curves(s, i, 'cutoff').forEach(a => a.points = a.points.map(([b, v]) => [b, round(v*now/was)])));
        return true;
    };
    const paces = m.bars.slice(), can = ['arp', 'chords', 'second', ...(m.riff || !sung ? ['lead'] : [])].map(k => studioMoveSlots[k]).filter(live), beat = m.on.map(k => studioMoveSlots[k]).filter(i => live(i) && (i != 5 || can.includes(5)));
    rng() < m.beat && beat.length && waving(musicPick(rng, beat), musicPick(rng, [.5, 1]), m.wave, musicPick(rng, ['tri', 'sine']), .75);
    can.sort((a, b) => (b == 6) - (a == 6));
    for (let n = 2; n && can.length && paces.length;)
    {
        const i = can.splice(can[0] == 6 ? 0 : musicInt(rng, can.length), 1)[0], bars = paces[musicInt(rng, paces.length)];
        waving(i, bars, m.wave, 'sine', round(rng())) && (--n, paces.splice(paces.indexOf(bars), 1));
    }
    // (the sides: kick, snare, bass and the tune stay in the middle)
    let side = rng() < .5 ? 0 : .5;
    for (const [i, width] of [[7, 1], [9, .8], [6, .5]])
        if (live(i) && (instruments[i].move || []).length < 3 && !(instruments[i].move || []).some(w => w.param == 'pan'))
            instruments[i].move = [...(instruments[i].move || []), { param: 'pan', shape: 'sine', bars: i == 7 ? 8 : 16, depth: round(Math.min(m.pan*width, .7 - Math.abs(instruments[i].pan || 0))), phase: side }], side = .5 - side;
    rng() < m.phaser && live(6) && !instruments[6].phaser && (instruments[6].phaser = round(.35 + .15*rng()));

    m.ring && live(6) && !instruments[6].peak && (instruments[6].peak = m.ring);

    // THE OPENINGS. [from, to] of a section: 0 every part at its start, 1 as open as its sound is
    // (an intro too short for it, or without the chords, leaves it to the verse)
    const drawn = weighed(m.plans), plan = drawn == 'intro' && (trace[0].kind != 'intro' || sections[0].bars < 4 || !sounds(sections[0], 6)) ? musicPick(rng, ['verse', 'long']) : drawn, first = trace.findIndex(x => x.peak), lead = sections.slice(0, Math.max(first, 0)), whole = lead.reduce((n, s) => n + s.bars, 0), opens = new Map;
    let at = 0, verses = 0;
    sections.forEach((s, k) =>
    {
        const kind = trace[k].kind, from = at;
        at += s.bars;
        if (peak(k) || kind == 'ending' || s.bars < 2 || s.bars < 4 && kind != 'intro')
            return;
        if (k < first && plan == 'long')
            opens.set(k, [from/whole, (from + s.bars)/whole]);
        else if (kind == 'intro')
            opens.set(k, plan == 'intro' ? [0, 1] : [0, .25]);
        else if (kind == 'break' || kind == 'build')
            opens.set(k, [musicPick(rng, [0, .15]), 1]);
        else
            opens.set(k, [plan == 'verse' || plan == 'breath' ? verses++ ? .2 : k && trace[k - 1].kind == 'intro' ? .15 : 0 : verses++ ? .1 : .35, 1]);
    });
    for (const [k, [a, b]] of opens)
    {
        const s = sections[k], n = s.bars, next = k + 1 < sections.length && peak(k + 1), door = next && n >= 8 && rng() < m.door, asked = (form[k] && form[k].own || {}).filter || {}, held = n >= 8 && rng() < .3;
        for (const [slot, i] of all)
        {
            if (!sounds(s, i))
                continue;
            // (a form that closes a part's filter after a chorus has it closed, further; anywhere else the band opens together)
            const low = Math.min(own(i), m.start[slot]), value = x => low + (own(i) - low)*x, falls = k && peak(k - 1) && asked[slot] && asked[slot][0] > asked[slot][1], end = door ? n - 1 : n;
            const early = slot == 'lead' && !m.riff && sung ? n/2 : slot == 'second' ? n*.7 : end, top = Math.max(b, slot == 'lead' && sung ? .8 : 0), start = a, wait = a < .15 && n >= 4 ? n >= 8 ? 1 : .5 : 0, dark = wait ? [[wait, value(start)]] : [];
            const points = falls ? [[0, value(1)], [n, value(.1)]] : held && early == end ? [[0, value(start)], ...dark, [n/2 - 1, value(start + (top - start)*.45)], [n/2, value(start + (top - start)*.5)], [end, value(top)]] : [[0, value(start)], ...dark, [early, value(top)]];
            // (the door: muffled for a bar, and open on the one)
            falls || (door ? points.push(...(early < end ? [[end, value(top)]] : []), [end + .25, Math.max(value(.12), slot == 'lead' ? Math.min(own(i), .38) : 0)], [n, Math.max(value(.2), slot == 'lead' ? Math.min(own(i), .4) : 0)]) : early < n && points.push([n, value(top)]));
            put(s, i, 'cutoff', points);
            // (a tune under a low filter is lifted, so that it can still be followed)
            slot == 'lead' && a < .5 && put(s, i, 'vol', [[0, 1 + .3*(1 - a)], ...(wait ? [[wait, 1 + .3*(1 - a)]] : []), [early, 1], ...(early < n ? [[n, 1]] : [])]);
        }
    }
    // (a chorus that breathes: the band under the tune closes at its middle and opens again. Never the last one)
    const crowns = sections.map((s, k) => k).filter(k => peak(k)), last = crowns[crowns.length - 1];
    plan == 'breath' && crowns.filter(k => k != last && sections[k].bars >= 8).forEach(k =>
    {
        const s = sections[k], n = s.bars, half = n/2;
        for (const [slot, i] of all)
            if (sounds(s, i) && (slot != 'lead' || m.riff || !sung) && slot != 'second')
            {
                const low = Math.min(own(i), m.start[slot]), value = x => low + (own(i) - low)*x;
                put(s, i, 'cutoff', [[0, own(i)], [half, own(i)], [half + .5, value(.15)], [half + 3, own(i)], [n, own(i)]]);
            }
    });
    // (an ending goes on as dark as the section before it was left)
    const tail = sections[sections.length - 1], prior = sections[sections.length - 2];
    trace[trace.length - 1].kind == 'ending' && (tail.auto || []).filter(a => a.param == 'cutoff').forEach(a =>
    {
        const c = curves(prior, a.inst, 'cutoff')[0];
        a.points = a.points.map(([b]) => [b, c ? c.points[c.points.length - 1][1] : own(a.inst)]);
    });

    // THROWS: a phrase's last words go into the echo and the room, where a new section comes
    sections.forEach((s, k) =>
    {
        if (trace[k].kind == 'ending' || k + 1 >= sections.length || s.bars < 4)
            return;
        for (const i of [5, 7])
            if (live(i) && sounds(s, i))
                for (const [param, high] of [['echo', m.throws], ['reverb', 1 + (m.throws - 1)*.6]])
                    (instruments[i][param] || 0) >= .1 && put(s, i, param, [[0, 1], [s.bars - 1.5, 1], [s.bars - .5, high], [s.bars, 1]]);
    });
    return plan;
}

for (const key in studioMoves)
    studioLibrary[key].moves = studioMoves[key];
