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
// HOW MUCH (overnight 23): the person's own setting, pinned.move: 0 still, 1 as the style moves (also when there is none), 2
// dramatic. The draw is the same at every amount: each choice is made with the style's own numbers first, and only then is what
// it writes made deeper, so a song keeps its plan as the setting goes up or down, and at 1 it is what it was before there was one.
// Dramatic, as at 1, is never brighter than the sound was made: openings start lower, and waves reach further down.
//
// Called from: studio.js studioBuild, at its end. The fields it writes: player/validate.js.
///////////////////////////////////////////////////////////////////////////////

// start: where each part's filter starts in an opening. riff: a tune that is no singer's, which may start lower. plans: how often a song's
// first big opening is in its verses, one long one from the first bar to the first chorus, in its intro, or in the verses with the choruses
// breathing in their second half. wave: how deep the slow waves go; bars: their lengths. beat: how often a part's filter moves in time, half
// a bar or a bar. door: how often the band goes muffled for the bar before a chorus. phaser, pan, throws: a share of songs, a width, a height. ring: how much the chords' filter
// sings at its edge as it opens (instrument.peak, .35: 1 dB; the tunes' never does). more: the sweeps of studioSweeps (overnight 23), below. big: the big build (overnight 24), below that
const studioMoves =
{
    synthwave: { ring: .35, start: { bass: .15, lead: .3, chords: .1, arp: .1, second: .2 }, plans: { verse: 2, long: 3, intro: 3, breath: 2 }, wave: .16, bars: [2, 4, 8], beat: .25, on: ['chords'], door: .35, phaser: .35, pan: .28, throws: 2,
        more: { chorus: { breathe: 3, answer: 3, sink: 2 }, dip: 0.7, closed: 0.1, steps: .15, fall: .35, under: .3, thin: .4, hats: true }, big: { share: .8, twice: 0, drums: 1, hold: .5 } },
    house:     { ring: .35, start: { bass: .15, lead: .28, chords: .1, arp: .1, second: .2 }, plans: { verse: 2, long: 3, intro: 3, breath: 3 }, wave: .16, bars: [2, 4, 8], beat: .45, on: ['chords'], door: .45, phaser: .35, pan: .28, throws: 2,
        more: { chorus: { breathe: 2, answer: 3, steps: 2, sink: 1 }, dip: 0.75, closed: 0.05, steps: .3, fall: .4, under: .35, thin: .5, hats: true }, big: { share: .85, twice: .15, drums: 1, hold: .6 } },
    techno:    { ring: .35, start: { bass: .15, lead: .2, chords: .1, arp: .1, second: .15 }, riff: true, plans: { verse: 2, long: 3, intro: 3, breath: 3 }, wave: .18, bars: [2, 4, 8], beat: .65, on: ['lead', 'chords'], door: .4, phaser: 0, pan: .3, throws: 2,
        more: { chorus: { breathe: 2, answer: 3, steps: 3, sink: 1 }, dip: 0.7, closed: 0, steps: .4, fall: .4, under: .35, thin: .5, hats: true }, big: { share: .9, twice: .35, drums: 1, hold: .6 } },
    dnb:       { ring: .35, start: { bass: .15, lead: .3, chords: .1, arp: .1, second: .2 }, plans: { verse: 2, long: 2, intro: 3, breath: 3 }, wave: .16, bars: [2, 4, 8], beat: .3, on: ['chords'], door: .4, phaser: .3, pan: .3, throws: 2,
        more: { chorus: { breathe: 2, answer: 3, steps: 2, sink: 1 }, dip: 0.7, closed: 0.05, steps: .25, fall: .35, under: .3, thin: .45, hats: true }, big: { share: .85, twice: .3, drums: 1, hold: .5 } },
    lofi:      { start: { bass: .25, lead: .32, chords: .18, arp: .2, second: .3 }, plans: { verse: 2, long: 3, intro: 3 }, wave: .12, bars: [4, 8], beat: 0, on: [], door: .25, phaser: .35, pan: .2, throws: 1.9,
        more: { chorus: { breathe: 2, answer: 3, sink: 3 }, dip: 0.6, closed: 0.2, steps: 0, fall: .35, under: .3, thin: 0, hats: true, long: 2 }, big: { share: .4, twice: 0, drums: .5, hold: 0, soft: true } },
    jazzhop:   { start: { bass: .27, lead: .35, chords: .2, arp: .2, second: .32 }, plans: { verse: 2, long: 3, intro: 3 }, wave: .1, bars: [4, 8], beat: 0, on: [], door: .2, phaser: 0, pan: .2, throws: 1.9,
        more: { chorus: { breathe: 1, answer: 3, sink: 3 }, dip: 0.5, closed: 0.25, steps: 0, fall: .3, under: .2, thin: 0, hats: true, long: 2 }, big: { share: .35, twice: 0, drums: .5, hold: 0, soft: true } },
    ambient:   { start: { bass: .22, lead: .32, chords: .17, arp: .2, second: .3 }, plans: { verse: 2, long: 3, intro: 3 }, wave: .16, bars: [8, 16], beat: 0, on: [], door: 0, phaser: .35, pan: .35, throws: 1.9,
        more: { chorus: { answer: 3, sink: 3 }, dip: 0.5, closed: 0.1, steps: 0, fall: .4, under: .3, thin: 0 }, big: { share: .5, twice: 0, drums: 0, hold: 0, swell: true } },
    chiptune:  { start: { bass: .3, lead: .4, chords: .25, arp: .2, second: .35 }, plans: { verse: 2, long: 3, intro: 3 }, wave: .12, bars: [4, 8], beat: .25, on: ['chords'], door: .2, phaser: 0, pan: .2, throws: 1.7,
        more: { chorus: { breathe: 2, answer: 3, steps: 1, sink: 1 }, dip: 0.55, closed: 0.15, steps: .1, fall: .25, under: .2, thin: 0, hats: true }, big: { share: .45, twice: 0, drums: 1, hold: .3 } },
};

const studioMoveSlots = { bass: 4, lead: 5, chords: 6, arp: 7, second: 9 };

// how much a song is asked to move (pinned: its edit's)
const studioMoveAmount = pinned => { const x = pinned && pinned.move; return typeof x == 'number' && isFinite(x) ? Math.max(0, Math.min(2, x)) : 1; };

// at 0: every filter stands where its sound has it, nothing goes to the side or is thrown into the echo
function studioStill({ sections, instruments })
{
    for (const s of sections)
        s.auto && (s.auto = s.auto.filter(a => a.param == 'vol' || a.param == 'pan'), s.auto.length || delete s.auto);
    for (const x of instruments)
        x && (delete x.move, delete x.phaser);
}

// m: the style's row above; seed: the song's sMove; sung: its tune is a singer's; form: what each section asked for; amount: 1 to 2
function studioMovement(m, seed, { sections, instruments, patterns, trace, form, sung }, amount = 1)
{
    const more = Math.max(0, Math.min(1, amount - 1)); // (0: as the style moves; 1: dramatic)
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
        // (deeper: the top stays where it was, the bottom goes down, never under .14)
        const top = now + depth, deep = more ? round(Math.max(depth, Math.min(depth*(1 + .7*more), (top - .14)/2))) : depth, middle = more ? round(top - deep) : now;
        x.cutoff = middle, x.move = [...(x.move || []).filter(w => w != had), { param: 'cutoff', shape, bars, depth: deep, phase }];
        sections.forEach(s => curves(s, i, 'cutoff').forEach(a => a.points = a.points.map(([b, v]) => [b, round(v*middle/was)])));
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
            instruments[i].move = [...(instruments[i].move || []), { param: 'pan', shape: 'sine', bars: i == 7 ? 8 : 16, depth: round(Math.min(m.pan*width*(1 + .6*more), .7 - Math.abs(instruments[i].pan || 0))), phase: side }], side = .5 - side;
    rng() < m.phaser && live(6) && !instruments[6].phaser && (instruments[6].phaser = round((.35 + .15*rng())*(1 + .4*more)));

    m.ring && live(6) && !instruments[6].peak && (instruments[6].peak = round(m.ring*(1 + .6*more)));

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
    // (dramatic: nearly closed at the start, as in the 13K game, and later verses from lower down too)
    const starts = slot => m.start[slot]*(1 - .5*more), doors = new Set;
    for (const [k, [drawnAt, b]] of opens)
    {
        const a = drawnAt*(1 - .6*more);
        const s = sections[k], n = s.bars, next = k + 1 < sections.length && peak(k + 1), door = next && n >= 8 && rng() < m.door*(1 + more), asked = (form[k] && form[k].own || {}).filter || {}, held = n >= 8 && rng() < .3;
        door && doors.add(k);
        for (const [slot, i] of all)
        {
            if (!sounds(s, i))
                continue;
            // (a form that closes a part's filter after a chorus has it closed, further; anywhere else the band opens together)
            const low = Math.min(own(i), starts(slot)), value = x => low + (own(i) - low)*x, falls = k && peak(k - 1) && asked[slot] && asked[slot][0] > asked[slot][1], end = door ? n - 1 : n;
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
                const low = Math.min(own(i), starts(slot)), value = x => low + (own(i) - low)*x;
                put(s, i, 'cutoff', [[0, own(i)], [half, own(i)], [half + .5, value(.15)], [half + 3, own(i)], [n, own(i)]]);
            }
    });
    const thin = i => instruments[i].hp || 0, builds = m.big ? studioBuilds(m.big, seed, { sections, trace, sounds, peak, live, own }, more) : [];
    m.more && studioSweeps(m, seed, { sections, trace, all, sounds, peak, own, curves, put, live, starts, opens, doors, sung, thin, landed: new Set(builds.map(x => x.into)) }, more);
    builds.forEach(x => studioBigBuild(x, m, { sections, sounds, own, curves, put, live, sung, thin }, more));
    trace.builds = builds;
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

// MORE SWEEPS (overnight 23). The openings leave most choruses without a filter moving, up to 50 s of an Ambient song, and a song's one big opening was
// always the same trick. These come after it, from a draw of their own (what was drawn before stays), and each may be left out by its share in the style:
//   in a chorus where nothing moves, one of: answer, the chords closing as the arp opens, and back; breathe, the band under the tune closes at its middle and
//     opens; steps, it opens again in jumps of a bar; sink, it goes slowly down and is lifted into the last bars. All start fully open, since a chorus has to
//     arrive, and the last one goes half as deep. A song takes another each time where it can. A verse left without one takes an answer or a sink
//   steps: the band opens in jumps, every bar of a short section and every other bar of a longer one, where it would have opened in a line
//   dip: the whole band goes under for a bar at the end of a chorus's first phrase, and is back on the one (long: over so many bars, 1.5)
//   under: a break stays under water for its first half and opens in the second
//   fall: the last bars before a break close, so filters fall as well as rise
//   thin: the bass, and the kick with it, thins away over the last bars before a chorus and is back on the one (section.auto hp)
//   hats: where the band goes muffled for the bar before a chorus (door), and in a dip, hats, snare and percussion go under with it, and are bright on the one
// What the bass and the chords do is decided by the two of them alone, not by what the tune, the arp or the second voice does beside them: another tune moves nobody
// else's filter. closed: how far the parts close, 0 their start in an opening, 1 as open as their sound is
function studioSweeps(m, seed, { sections, trace, all, sounds, peak, own, curves, put, live, starts, opens, doors, sung, thin, landed }, more)
{
    const x = m.more, rng = musicSeeded(seed*31 + 7), crowns = sections.map((s, k) => k).filter(peak), last = crowns[crowns.length - 1], used = [];
    const under = s => all.filter(([slot, i]) => sounds(s, i) && (slot != 'lead' || m.riff || !sung) && own(i) - Math.min(own(i), starts(slot)) > .12);
    const at = (slot, i, open) => { const low = Math.min(own(i), starts(slot)); return low + (own(i) - low)*open; }, moving = (s, i) => curves(s, i, 'cutoff').some(a => Math.max(...a.points.map(p => p[1])) - Math.min(...a.points.map(p => p[1])) >= .06);
    const weigh = (o, pick) => { const list = Object.entries(o).filter(e => e[1] > 0); let r = pick*list.reduce((a, e) => a + e[1], 0); return (list.find(e => (r -= e[1]) < 0) || list[0] || [])[0]; };
    // a staircase from one openness to another between two bars
    const stairs = (from, to, a, b, count) => Array.from({ length: count }, (_, j) => { const v = a + (b - a)*(count > 1 ? j/(count - 1) : 1), t = from + (to - from)*j/count; return [[t + (j ? .02 : 0), v], [from + (to - from)*(j + 1)/count, v]]; }).flat();
    const valueAt = (q, b) => { const j = q.findIndex(p => p[0] >= b); return j < 0 ? q[q.length - 1][1] : !j || q[j][0] == q[j - 1][0] ? q[j][1] : q[j - 1][1] + (q[j][1] - q[j - 1][1])*(b - q[j - 1][0])/(q[j][0] - q[j - 1][0]); };
    const write = (s, slot, i, points) => put(s, i, 'cutoff', points.map(([b, open]) => [b, at(slot, i, open)]));

    sections.forEach((s, k) =>
    {
        const n = s.bars, kind = trace[k].kind, crown = peak(k), next = trace[k + 1] && trace[k + 1].kind, draw = [rng(), rng(), rng(), rng()], pick = rng(), parts = under(s), band = all.filter(([, i]) => (i == 4 || i == 6) && sounds(s, i)), floor = band.length ? band : all, dips = crown && draw[3] < x.dip && !landed.has(k);
        if (kind == 'ending' || n < 4)
            return;
        const open = opens.get(k), door = doors.has(k);
        // the openings, told another way
        if (open && !door && (kind == 'break' || kind == 'build') && draw[0] < x.under)
            for (const [slot, i] of parts)
                slot == 'lead' || write(s, slot, i, [[0, 0], [n/2, .12], [n, 1]]);
        else if (open && !door && open[0] < .3 && open[1] == 1 && kind != 'intro' && draw[0] > 1 - x.steps)
            for (const [slot, i] of parts)
                slot != 'second' && (slot != 'lead' || m.riff) && write(s, slot, i, stairs(0, n, open[0]*(1 - .6*more), 1, n > 5 && n%2 == 0 ? n/2 : n));

        // a stretch where nothing moves
        if (!x.chorus); // (one kind of sweep by itself, for a listening page)
        else if (!floor.some(([, i]) => sounds(s, i) && moving(s, i)) && parts.length)
        {
            const deep = (k == last ? 1 - (1 - x.closed)*.5 : x.closed)*(1 - .5*more), can = { ...x.chorus };
            // (an answer takes the chords, and the arp where there is one)
            parts.some(p => p[0] == 'chords') || (can.answer = 0);
            dips && (can.breathe = 0);
            n >= 8 && crown || (can.breathe = 0), n >= 8 && crown && k != last || (can.steps = 0);
            for (const u of used.slice(-2)) Object.values(can).filter(Boolean).length > 1 && (can[u] = 0);
            const what = weigh(can, pick);
            band.length && used.push(what);
            for (const [slot, i] of parts)
            {
                // (the bass only breathes: it holds the chorus up)
                if (slot == 'bass' && what != 'breathe' || slot == 'second' && what == 'breathe')
                    continue;
                if (what == 'answer')
                {
                    const p = n >= 8 ? n/4 : n/2, first = slot == 'chords' ? 1 : 0;
                    write(s, slot, i, Array.from({ length: Math.round(n/p) + 1 }, (_, j) => [j*p, (j + first)%2 ? 1 : deep]));
                }
                else
                    write(s, slot, i, what == 'breathe' ? [[0, 1], [n/2, 1], [n/2 + .5, deep], [n/2 + 3, 1], [n, 1]] :
                        what == 'steps' ? [[0, 1], [n - 4, 1], ...stairs(n - 3.98, n, deep*.6, 1, 4)] : [[0, 1], [n - 2, deep], [n - .5, 1], [n, 1]]);
            }
        }

        // and a stretch of four bars or more left still beside one that moves: a part that stands still there sinks and is lifted out of it
        else if (parts.length)
        {
            const still = Array.from({ length: n }, (_, b) => !floor.some(([, i]) => sounds(s, i) && curves(s, i, 'cutoff').some(a => Math.abs(valueAt(a.points, b) - valueAt(a.points, b + .5)) + Math.abs(valueAt(a.points, b + .5) - valueAt(a.points, b + 1)) >= .03)));
            let from = 0, size = 0;
            for (let b = 0, run = 0; b < n; ++b)
                run = still[b] ? run + 1 : 0, run > size && (size = run, from = b + 1 - run);
            const some = parts.filter(([slot, i]) => slot == 'chords' || slot != 'bass' && !moving(s, i)), to = from + size, deep = (k == last ? 1 - (1 - x.closed)*.5 : x.closed)*(1 - .5*more);
            if (size >= 4)
                for (const [slot, i] of some)
                {
                    // (a part that moves elsewhere in the section keeps what it does there)
                    const was = (curves(s, i, 'cutoff')[0] || { points: [[0, own(i)], [n, own(i)]] }).points, a = valueAt(was, from), b = valueAt(was, to), dip = Math.min(a, b, at(slot, i, deep));
                    put(s, i, 'cutoff', [...was.filter(p => p[0] < from), [from, a], [from + size - 1.5, dip], [to - (to == n ? .25 : 0), b], ...(to == n ? [[n, b]] : was.filter(p => p[0] > to))]);
                }
        }

        // the whole band, the tune with it, goes under at the end of the chorus's first phrase and is back on the one (a short chorus: at its own end).
        // The one sweep of a chorus nobody misses: under an open tune the others are a color. The tune goes to some 500 Hz: it is still to be followed
        if (dips && (n >= 8 || next && next != 'ending' && next != 'break'))
        {
            const to = n >= 8 ? n/2 : n, from = to - (x.long || 1.5), light = k == last ? .5 : 0, low = (slot, i) => slot == 'lead' && sung && !m.riff ? Math.min(own(i), .35 + light*.3) : at(slot, i, slot == 'bass' ? .35 + light*.5 : light*.5);
            const cut = (i, bottom, param = 'cutoff', open = own(i)) =>
            {
                const was = (curves(s, i, param)[0] || { points: [[0, open], [n, open]] }).points, a = valueAt(was, from), b = valueAt(was, to);
                put(s, i, param, [...was.filter(p => p[0] < from), [from, a], [to - .35, Math.min(a, bottom)], [to - .04, Math.min(a, bottom)], [to, b], ...was.filter(p => p[0] > to)]);
            };
            for (const [slot, i] of all)
                sounds(s, i) && own(i) - low(slot, i) > .08 && cut(i, low(slot, i));
            if (x.hats)
                for (const i of [1, 2, 3])
                    live(i) && sounds(s, i) && cut(i, own(i)*(.6 + light*.3));
        }

        // into a break the filters fall
        if (next == 'break' && draw[1] < x.fall)
        {
            const over = n >= 8 ? 3 : 2;
            for (const [slot, i] of parts)
            {
                const was = (curves(s, i, 'cutoff')[0] || { points: [[0, own(i)], [n, own(i)]] }).points, from = n - over;
                put(s, i, 'cutoff', [...was.filter(p => p[0] < from), [from, valueAt(was, from)], [n, Math.min(valueAt(was, n), at(slot, i, .1))]]);
            }
        }

        // into a chorus the bass goes, and comes back on the one
        const into = trace[k + 1] && trace[k + 1].peak && !crown, over = n >= 8 ? 4 : 2;
        if (into && !door && draw[2] < x.thin && live(4) && sounds(s, 4) && sounds(sections[k + 1], 4))
            for (const [i, far] of [[4, .75], [0, .6]])
                live(i) && sounds(s, i) && put(s, i, 'hp', [[0, thin(i)], [n - over, thin(i)], [n - .03, Math.max(thin(i), far)], [n, thin(i)]]);
        // the door shuts on the drums too
        if (door && x.hats)
            for (const i of [1, 2, 3])
                live(i) && sounds(s, i) && put(s, i, 'cutoff', [[0, own(i)], [n - 1, own(i)], [n - .75, own(i)*.55], [n - .03, own(i)*.55], [n, own(i)]]);
    });
}

// THE BIG BUILD (overnight 24; Frank: "suddenly the filter comes in and then it has like a slow build-up ... and then suddenly like it comes back on fully").
// Before a chorus the whole band goes muffled within a beat, the drums with it, and opens over 8 bars or 16, slowly at first; it is still over a quarter closed
// when the chorus lands, everything open at once. In some the kick and the bass are gone for the last beat or bar. One a song (twice: the share of songs with
// a second, two choruses on at least), so that it stays an event. Where the section before the chorus is a short break, it starts in the one before that.
//   share: of songs; drums: how far they go under, 0 to 1; hold: the share of builds whose kick and bass stop; soft: closed only half; swell: down and up
//   again over the bars, nothing to land. Every other sweep there steps aside, and the chorus it lands in does not dip
const studioBuildDrums = [0, 1, 2, 3], studioBuildLengths = [16, 8];
function studioBuilds(big, seed, { sections, trace, sounds, peak, live, own }, more)
{
    const rng = musicSeeded(seed*17 + 5), draw = [rng(), rng(), rng(), rng()], places = [];
    sections.forEach((s, k) =>
    {
        const into = k + 1;
        if (into >= sections.length || !peak(into) || peak(k))
            return;
        // (how far back it can go: over sections that are no chorus and no intro)
        let from = k, bars = s.bars;
        while (bars < 8 && from > 0 && !peak(from - 1) && trace[from - 1].kind != 'intro')
            bars += sections[--from].bars;
        const length = studioBuildLengths.find(n => n <= bars && (n < 16 || draw[2] < .6));
        // (two parts at least that have somewhere to go, from its first bar on: one alone is no band)
        const band = at => [4, 5, 6, 7, 9].filter(i => live(i) && sounds(sections[at], i) && own(i) > (i == 5 ? .5 : .34)).length > 1;
        trace[k].kind != 'intro' && length && band(from) && band(k) && places.push({ into, bars: length, from: k, chance: rng() });
    });
    if (!places.length || draw[0] >= (more ? big.soft || big.swell ? Math.min(1, big.share*(1 + more)) : 1 : big.share))
        return [];
    // (rather a later chorus than the first: the song has been heard by then)
    const main = places[Math.min(places.length - 1, Math.floor(places.length*Math.pow(draw[1], .6)))], others = places.filter(p => Math.abs(places.indexOf(p) - places.indexOf(main)) > 1 || Math.abs(p.into - main.into) > 3);
    return [main, ...(others.length && draw[3] < big.twice*(1 + more) ? [others[0]] : [])].map(p => ({ into: p.into, bars: p.bars, hold: p.chance < big.hold ? p.chance < big.hold*.4 ? 1 : .25 : 0 }));
}
function studioBigBuild({ into, bars, hold }, m, { sections, sounds, own, curves, put, live, sung, thin }, more)
{
    const big = m.big, shut = { 0: .2, 1: .16, 2: .16, 3: .16, 4: .15, 5: sung && !m.riff ? .36 : .2, 6: .16, 7: .16, 9: .24 };
    const closed = i => { const o = own(i), low = Math.min(o, shut[i] - .03*more*(i != 5 || !sung ? 1 : 0)); return i < 4 ? o - (o - low)*big.drums : big.soft && i != 5 ? Math.min(o, low + .08) : low; };
    // how open it is, 0 closed to 1, x of the way: still over a quarter to go when the chorus lands (the 13K game's own trick)
    const top = big.swell ? 1 : .72 - .07*more, rise = x => top*Math.pow(x, 1.25), steps = [0, .2, .4, .6, .8, 1];
    // the sections it goes over, the last one first: [the section, the build's bar where the section starts]
    const over = [];
    for (let k = into - 1, end = bars; end > 0; end -= sections[k--].bars)
        over.unshift([sections[k], end - sections[k].bars]);
    for (const i of [...studioBuildDrums, 4, 5, 6, 7, 9])
    {
        const o = own(i), low = closed(i);
        if (!live(i) || i < 4 && !big.drums)
            continue;
        // (a sound made dark has nowhere to go: it stands still under the others)
        const still = o - low < .05;
        // (where the part comes from: as open as it was left)
        const values = b => low + (o - low)*rise(Math.max(0, b)/bars), dive = big.swell ? 2 : .25;
        over.forEach(([s, start], j) =>
        {
            if (!sounds(s, i))
                return;
            if (still)
                return curves(s, i, 'cutoff').length ? put(s, i, 'cutoff', [[0, o], [s.bars, o]]) : 0;
            const n = s.bars, zero = Math.max(0, -start), was = (curves(s, i, 'cutoff')[0] || { points: [[0, o], [n, o]] }).points, before = zero > 0 ? was.filter(p => p[0] < zero) : [];
            const points = start > 0 ? [[0, values(start)]] : [...before, ...(zero ? [[zero, before.length ? before[before.length - 1][1] : o]] : [[0, big.swell ? o : low + (o - low)*.6]]), [zero + dive, big.swell ? low : values(dive)]];
            for (const x of steps)
                x*bars - start > points[points.length - 1][0] + .3 && x*bars - start < n && points.push([x*bars - start, values(x*bars)]);
            put(s, i, 'cutoff', [...points.slice(-14), [n, values(start + n)]]);
            // (the low end stays: the bass is there, under the filter)
            curves(s, i, 'hp').length && put(s, i, 'hp', [[0, thin(i)], [n, thin(i)]]);
        });
    }
    // what it lands in stays open for its first half: a sweep of the chorus's own waits until then
    const chorus = sections[into], half = chorus.bars >= 8 ? chorus.bars/2 : chorus.bars;
    for (const i of [4, 5, 6, 7, 9])
        curves(chorus, i, 'cutoff').forEach(a => a.points = [[0, own(i)], [half, own(i)], ...a.points.filter(p => p[0] > half + .5)].concat(half < chorus.bars && a.points[a.points.length - 1][0] <= half + .5 ? [[chorus.bars, own(i)]] : []));
    // the tune is followed under the filter; the kick and the bass stop for the last beat, or the last bar, and are back on the one
    const [s, start] = over[over.length - 1], n = s.bars;
    sung && sounds(s, 5) && put(s, 5, 'vol', [[0, start > 0 ? 1.15 : 1], ...(start > 0 ? [] : [[Math.max(.25, -start + .25), 1.2]]), [n, 1]]);
    for (const i of [0, 4])
        if (hold && !big.swell && sounds(s, i))
        {
            const was = (curves(s, i, 'vol')[0] || { points: [[0, 1], [n, 1]] }).points.filter(p => p[0] < n - hold), at = was.length ? was[was.length - 1][1] : 1;
            put(s, i, 'vol', [...(was.length ? was : [[0, at]]), [n - hold, at], [n - hold, 0], [n, 0]]);
        }
}

for (const key in studioMoves)
    studioLibrary[key].moves = studioMoves[key];
