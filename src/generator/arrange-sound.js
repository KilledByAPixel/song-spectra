'use strict';

///////////////////////////////////////////////////////////////////////////////
// arrange-sound.js - a planned song's sound in motion (overnight 6)
//
// What arrange.js writes as notes, this makes move:
//   dynamics   each section its level, as a curve (section.auto vol over all): verses under
//              choruses, a build that rises, a break that falls away, the last peak the biggest
//   journeys   a filter that opens across a section, a reverb that swells into a break
//   motion     each instrument's own slow movement (instrument.move): a drifting filter, a
//              wandering pan, a breathing level; the thinner the section, the more of it
//   events     an echo throw at a phrase's end, a filtered bar before a peak (overnight 9: the
//              impacts, swells, downlifters and beds are gone: the user rated them all bad)
// Everything comes from the song's plan seed, so no part's notes move with it.
//
// Called from: arrange.js, at the end of a song. The fields: player/validate.js.
///////////////////////////////////////////////////////////////////////////////

// the styles' ways of moving: cut: how far a filter closes in a verse (0 none, 1 much); pan: how
// wide parts wander; throws: how often a phrase ends in an echo; events by weight
const arrangeMotion =
{
    synthwave: { cut: .8, pan: .3, throws: .7, events: { filterbar: 2, throw: 3 }, bass: .8, ensemble: .7, grit: .5, phaser: .22, plate: 1 },
    chiptune:  { cut: 0,  pan: .25, throws: .3, events: { throw: 2 }, bass: 1, ensemble: 0, grit: 0, phaser: 0, plate: 0 },
    dnb:       { cut: .7, pan: .35, throws: .8, events: { filterbar: 3, throw: 3 }, bass: .82, ensemble: .6, grit: .6, phaser: .25, plate: 1 },
    ambient:   { cut: .9, pan: .55, throws: .5, events: { throw: 3 }, bass: 1, ensemble: .7, grit: 0, phaser: .2, plate: 0 },
    house:     { cut: .7, pan: .3, throws: .6, events: { filterbar: 3, throw: 3 }, bass: .85, ensemble: .5, grit: .2, phaser: .3, plate: 1 },
    lofi:      { cut: .5, pan: .2, throws: .35, events: { filterbar: 3, throw: 2 }, bass: 1, ensemble: .3, grit: .45, phaser: .25, plate: 0 },
    // (overnight 10: Jazz-hop, clean and close: filters that barely close, little grit or phaser, always the small plate)
    jazzhop:   { cut: .3, pan: .22, throws: .45, events: { filterbar: 2, throw: 3 }, bass: 1, ensemble: .2, grit: .15, phaser: .1, plate: 1 },
};

const arrangeHas = type => typeof instrumentTypes != 'undefined' && !!instrumentTypes[type];

function arrangeSound({ t, d, master, plan, sections, instruments, add, pr, barSteps, isPeak, lastPeak, patterns })
{
    const m = arrangeMotion[t.key];
    if (!m)
        return;
    const streams = {}, S = k => streams[k] || (streams[k] = pr(0x50D1 + 977*(k + 1))), // (a stream a slot or a purpose: one part's sound drawn again leaves the others as they were)
        live = i => instruments[i] && instruments[i].type != 'none', round = x => +x.toFixed(3) || 0; // (never -0: a song is JSON)
    const sounds = [6, 7, 5, 4].filter(live), playsIn = (s, i) => s.patterns.some(p => p[0] >= 0 && s.slots.has(i));
    sections.forEach((s, i) =>
    {
        const L = plan[i] && plan[i].L || {};
        Object.defineProperty(s, 'slots', { value: new Set(Object.keys(L).map(k => k == 'second' ? 9 : bandSlots.indexOf(k))), enumerable: false });
    });
    // (overnight 11) where each part sounds in each section: inst -> [its first bar, the bar after its last];
    // a curve goes only on a part that sounds there, and a part's own notes decide it (a reroll stays local)
    const spans = sections.map(s =>
    {
        const out = new Map;
        for (const [p, from = 0, to = s.bars] of s.patterns)
        {
            const pat = patterns[p];
            if (!pat || !pat.notes || !pat.notes.length)
                continue;
            for (let first = from; first < to; first += pat.bars || 1)
                for (const n of pat.notes)
                {
                    const b = first + Math.floor(n[0]/barSteps), e = Math.min(to, first + Math.ceil((n[0] + Math.max(1, n[2] || 1))/barSteps)), was = out.get(pat.inst);
                    b < to && out.set(pat.inst, was ? [Math.min(was[0], b), Math.max(was[1], e)] : [b, e]);
                }
        }
        return out;
    });

    // ---- each instrument's own motion
    const move = (i, ...list) => live(i) && (instruments[i].move = list.filter(Boolean).slice(0, 3).map(x => ({ phase: round(S(i)()), ...x })));
    const sustained = type => ['spad', 'strings', 'keys', 'brass', 'reese', 'sbass'].includes(type);
    {
        const pads = instruments[6], bars = musicPick(S(6), [8, 16, 16, 32]);
        if (live(6))
        {
            m.cut && pads.type != 'chip' && (pads.cutoff = round(.97 - .14*m.cut*S(6)()));
            move(6, m.cut > .2 && { param: 'cutoff', shape: 'drift', bars, depth: round(.05 + .09*m.cut*S(6)()) },
                { param: 'pan', shape: 'drift', bars: 16, depth: round(m.pan*(.2 + .25*S(6)())) },
                sustained(pads.type) && { param: 'vol', shape: 'sine', bars: musicPick(S(6), [2, 4, 4]), depth: round(.06 + .08*S(6)()) });
        }
        move(7, { param: 'pan', shape: musicPick(S(7), ['sine', 'tri', 'drift']), bars: musicPick(S(7), [1, 2, 4, 8]), depth: round(m.pan*(.6 + .5*S(7)())) },
            m.cut > .2 && { param: 'cutoff', shape: 'tri', bars: musicPick(S(7), [4, 8, 16]), depth: round(.06 + .1*S(7)()) },
            (instruments[7]?.echo || 0) > .1 && { param: 'echo', shape: 'drift', bars: 8, depth: round(.3 + .3*S(7)()) });
        live(7) && m.cut > .2 && (instruments[7].cutoff = round(.95 - .1*S(7)()));
        move(5, (instruments[5]?.reverb || 0) > .1 && { param: 'reverb', shape: 'drift', bars: 16, depth: round(.15 + .2*S(5)()) },
            (instruments[5]?.echo || 0) > .1 && { param: 'echo', shape: 'sine', bars: 8, depth: round(.2 + .25*S(5)()) });
        move(2, { param: 'pan', shape: 'drift', bars: 4, depth: round(.12 + .2*S(2)()) }, { param: 'vol', shape: 'drift', bars: 4, depth: round(.08 + .1*S(2)()) });
        live(3) && instruments[3].type != 'crackle' && move(3, { param: 'pan', shape: musicPick(S(3), ['sine', 'drift']), bars: musicPick(S(3), [2, 4, 8]), depth: round(.15 + .3*S(3)()) });
        move(9, { param: 'pan', shape: 'drift', bars: 8, depth: round(.12 + .3*m.pan) }, sustained(instruments[9]?.type) && { param: 'vol', shape: 'sine', bars: 4, depth: .12 });
        // (the basses: fully open was a fizz once the filter could open; each style's own lid)
        if (live(4) && m.bass < 1)
        {
            instruments[4].cutoff = round(Math.min(instruments[4].cutoff ?? 1, m.bass) - .06*S(4)());
            move(4, { param: 'cutoff', shape: musicPick(S(4), ['drift', 'sine', 'tri']), bars: musicPick(S(4), [4, 8, 16]), depth: round(.04 + .1*S(4)()) });
        }
    }

    // ---- richer voices, drawn: a wide ensemble on what sustains, grit on basses, keys and leads, a phaser
    // on a pad or keys, the plate for the whole song's room
    for (const i of [6, 9])
        live(i) && sustained(instruments[i].type) && S(20 + i)() < m.ensemble && (instruments[i].ensemble = round(.25 + .22*S(20 + i)()), delete instruments[i].chorus);
    live(4) && ['sbass', 'reese', 'sub', 'chip'].includes(instruments[4].type) && S(34)() < m.grit && (instruments[4].grit = round(.12 + .3*S(34)()));
    // (overnight 7: no grit on the tune: the user heard the leads as harsh)
    S(35)(), S(35)();
    live(6) && instruments[6].type == 'keys' && S(36)() < m.grit && (instruments[6].grit = round(.08 + .15*S(36)()));
    live(6) && ['spad', 'strings', 'keys'].includes(instruments[6].type) && S(37)() < m.phaser && (instruments[6].phaser = round(.25 + .35*S(37)()));
    S(30)() < m.plate && master && (master.reverbMode = 'plate');

    // ---- the song's events
    const kinds = [], weights = { ...m.events }, want = 2 + musicInt(S(31), 3);
    while (kinds.length < want && Object.keys(weights).length)
    {
        const k = blockWeighted(S(31), weights);
        kinds.push(k), delete weights[k];
    }
    const uses = k => kinds.includes(k);
    // (overnight 9: no beds; the user rated every air bed and drone bad)

    // ---- life inside a long section (overnight 11, 3c: a chorus or a drop of 8 bars or more was frozen,
    // close = 0, and a long verse moved half the time). A sustained part (the pad or chords, the bass, the
    // counter or the second voice) that sounds through a section of 8 bars or more may:
    //   breathe  (the bass only) its filter dips across the phrase and comes back (never above its own
    //            cutoff). Not a pad, counter or second voice: the player's low-pass is resonant
    //            (effectFilterDamp .4, about +8 dB at the cutoff), and a dip sweeps that peak down through
    //            6-12 kHz, the band heard as harsh: rendered as tools/brilliance.js renders, 57 of 101 such
    //            breaths were brighter across the dip, open parts by 3-8 dB; the bass's, under the band,
    //            all darker. They drift or bloom;
    //   drift    its pan leans away and comes back (an arc, or a sway to one side and the other);
    //   bloom    its echo (or, dry of echo, its reverb) swells into a phrase's end and settles.
    // Each starts and ends where the part is, so a seam or the loop's join never steps. Which ways a song
    // uses, the breath's shape and its depth are drawn once (a menu: songs differ); each part in each
    // section draws for itself from its own salt, on its own type and the plan's layers only (a reroll stays
    // local). The counter and the second voice take turns where the voice cap has room for one of them
    // (generate.js musicVoiceCap, which keeps the one with the most notes): there neither moves, as either may leave.
    const lr = pr(0x7A3BFF), skip = musicInt(lr, 4), menu = ['breathe', 'drift', 'bloom'].filter((w, j) => j != skip),
        breath = musicPick(lr, ['phrase', 'long', 'late']), lean = .8 + .4*lr(), sway = lr() < .5;
    const lifeChance = { chorus: .85, drop: .85, verse: .8 }, slotOf = { 6: 'chords', 4: 'bass', 7: 'counter', 9: 'second' }, breathes = (k, type) => k == 4 && ['sbass', 'reese', 'dbass'].includes(type);
    const life = (s, i, auto) =>
    {
        const L = s.L || {}, core = ['bass', 'lead', 'chords'].filter(x => L[x]).length, turns = ['counter', 'second'].filter(x => L[x]).length > Math.max(0, Math.min(1, (t.lines ?? 4) - core));
        for (const k of [6, 4, 7, 9])
        {
            const r = pr(0x7A3C00 + 131*i + 7919*k), u = [r(), r(), r(), r(), r(), r()], span = L[slotOf[k]], inst = instruments[k];
            if (!live(k) || !span || span[1] - span[0] < 4 || (k == 7 || k == 9) && turns || u[0] >= (lifeChance[s.kind] || .7)*(k == 6 ? 1 : .8)) // (the pad the most often: it holds the section)
                continue;
            const has = param => auto.some(x => x.inst == k && x.param == param), send = ['echo', 'reverb'].find(p => (inst[p] || 0) >= .12);
            const can = { breathe: breathes(k, inst.type) && !has('cutoff'), drift: k != 4 && !has('pan'), bloom: k != 4 && !!send };
            const ways = menu.filter(w => can[w]), pool = ways.length ? ways : Object.keys(can).filter(w => can[w]);
            if (!pool.length)
                continue;
            const way = pool[Math.floor(u[1]*pool.length)], [a, b] = span, len = b - a;
            if (way == 'breathe')
            {
                // one breath a phrase (8 bars, at most three), or one long one, or one late in each phrase; open
                // again before the phrase ends (the cadence is heard whole). It reaches into the part's band: a
                // low-pass near 10 kHz on a bass is not heard (under 3.4 kHz, .7).
                // A bass's is a colour, not a muffle: .16 at most below its own, never under .42 (about 770 Hz)
                const own = Math.min(1, inst.cutoff ?? 1), bass = k == 4, depth = Math.min(bass ? .16 : .2, Math.max(.11, (.12 + .08*u[2])*lean)),
                    low = round(Math.max(bass ? .42 : .35, Math.min(bass ? .7 : .82, own - depth))), n = breath == 'long' ? 1 : Math.max(1, Math.min(3, Math.round(len/8))), P = len/n;
                const points = [[a, round(own)]], late = breath == 'late';
                for (let j = 0; j < n; ++j)
                    points.push([round(a + P*(j + (late ? .6 : .35 + .2*u[3]))), low], [round(a + P*(j + (late ? .9 : .85))), round(own)]);
                own - low >= .1 && auto.push({ inst: k, param: 'cutoff', points }); // (a bass with its lid under .52 has no room to breathe)
            }
            else if (way == 'drift')
            {
                // toward the middle from a side, else either way; an arc, or a sway past the part's place
                const own = inst.pan || 0, dir = Math.abs(own) > .2 ? -Math.sign(own) : u[2] < .5 ? -1 : 1, d = (.22 + .14*u[3])*dir;
                auto.push({ inst: k, param: 'pan', points: sway ? [[a, round(own)], [round(a + len/3), round(own + .8*d)], [round(a + 2*len/3), round(own - .6*d)], [b, round(own)]] :
                    [[a, round(own)], [round(a + len*(.4 + .2*u[4])), round(own + d)], [b, round(own)]] });
            }
            else
            {
                // into the last phrase end of the span (8, 16, ... bars from the section's start), and, a time
                // in three, the one before it too
                const own = inst[send], f = round(Math.min(2, 1 + Math.max(.11, (.12 + .1*u[2])*lean)/own)), ends = [];
                for (let e = 8; e <= b; e += 8)
                    e - 3 >= a && ends.push(e);
                for (const e of ends.slice(u[5] < .35 ? -2 : -1))
                    auto.push({ inst: k, param: send, points: e < s.bars ? [[e - 3, 1], [e - 1, f], [e, f], [Math.min(s.bars, e + 1.5), 1]] : [[e - 3, 1], [e - 1, f], [e - .25, f], [e, 1]] });
            }
        }
    };

    // ---- section by section
    const base = { intro: [.66, .78], verse: [.74, .8], build: [.66, .95], chorus: [.98, 1], drop: [.98, 1], break: [.58, .7], bridge: [.7, .8], outro: [.8, .55] };
    plan.forEach((s, i) =>
    {
        const section = sections[i], bars = s.bars, auto = [], prev = plan[i - 1], next = plan[i + 1], qs = {}, q = k => (qs[k] || (qs[k] = pr(0x9A0 + 101*i + 4099*k)))();
        const enters = s.peak && prev && prev.energy < s.energy, parts = Object.keys(s.L).filter(k => k != 'perc' || instruments[3].type != 'crackle').length;
        // the level
        let [a, b] = base[s.kind] || [.9, .95];
        s.times && s.kind == 'verse' && (a += .05, b += .05);
        s.finale && (a = 1.06, b = 1.1);
        // (a quiet style keeps its dynamics gentler)
        const gentle = t.gentle ? .6 : 1, level = x => round(1 - (1 - x)*gentle);
        auto.push({ inst: -1, param: 'vol', points: [[0, level(a)], [bars, level(b)]] });
        // a verse's lead and hats behind a filter that a chorus takes away; its drums a step back. (Not the sampled
        // tops, fmpiano, vibes, marimba, kalimba: open, the filter's resonance at .84-.95 sat at 7-12 kHz and raised
        // their 6-12 kHz share 3-7 dB, a fmpiano over the harsh line, tools/brilliance.js)
        if (['verse', 'bridge', 'intro'].includes(s.kind))
        {
            live(5) && ['slead', 'brass', 'keys', 'pluck', 'bell'].includes(instruments[5].type) && s.L.lead && m.cut && !(d.opening == 'filtered' && s.kind == 'intro') && auto.push({ inst: 5, param: 'cutoff', points: [[0, round(.84 + .06*q(1))], [bars, round(.9 + .05*q(1))]] });
            live(2) && s.L.hat && m.cut && !s.times && auto.push({ inst: 2, param: 'cutoff', points: [[0, .84], [bars, .95]] });
        }
        // filters that travel: the thinner or the earlier, the more closed at first
        const close = m.cut*(s.kind == 'intro' ? (d.opening == 'filtered' ? 1 : .55) : s.kind == 'verse' ? (s.times ? .3 : .5) : s.kind == 'build' ? .7 : s.kind == 'break' ? .75 : s.kind == 'bridge' ? .55 : 0);
        if (close > .05)
        {
            const down = s.kind == 'break' && q(2) < .4, to = s.kind == 'build' ? 1 : round(Math.min(1, .97 - .25*close*(s.kind == 'verse' ? .6 : .3))), from = round(Math.max(.34, .95 - .5*close - .08*q(2)));
            const points = down ? [[0, to], [bars*.5, from], [bars, round((from + to)/2)]] : [[0, from], [bars, to]];
            live(6) && instruments[6].type != 'chip' && s.slots !== null && auto.push({ inst: 6, param: 'cutoff', points });
            if (d.opening == 'filtered' && s.kind == 'intro')
                for (const k of [4, 7, 5])
                    live(k) && auto.push({ inst: k, param: 'cutoff', points: [[0, .3], [bars, round(k == 4 ? Math.min(.9, instruments[4].cutoff ?? .9) : .95)]] });
            else if ((s.kind == 'build' || s.kind == 'break') && live(7) && s.L.counter)
                auto.push({ inst: 7, param: 'cutoff', points: s.kind == 'build' ? [[0, .5], [bars, 1]] : [[0, .62], [bars, .85]] });
            if (s.kind == 'build' && live(4) && m.bass < 1)
                auto.push({ inst: 4, param: 'cutoff', points: [[0, .5], [bars, round(Math.min(.95, m.bass + .1))]] });
        }
        // thin sections: what is there moves more
        if (parts <= 4 && bars >= 4)
        {
            live(7) && s.L.counter && auto.push({ inst: 7, param: 'reverb', points: [[0, 1], [bars, 1.6]] });
            live(6) && s.L.chords && auto.push({ inst: 6, param: 'pan', points: [[0, round(-.35*m.pan)], [bars*.5, round(.35*m.pan)], [bars, round(-.1*m.pan)]] });
            live(5) && s.L.lead && auto.push({ inst: 5, param: 'reverb', points: [[0, 1], [bars, 1.4]] });
        }
        // a phrase's end thrown into the echo: the lead's last beat of an 8-bar phrase
        if (live(5) && s.L.lead && (instruments[5].echo || 0) > .05)
            for (let e = 8; e <= bars; e += 8)
                q(3) < m.throws*(uses('throw') ? 1 : .35) && auto.push({ inst: 5, param: 'echo', points: [[e - .6, 1], [e - .4, 2], [e - .05, 2], [Math.min(bars, e), 1]] });
        // the snare's room opens into a break; the lead's too
        if (next && (next.kind == 'break' || next.kind == 'bridge') && live(1) && s.L.snare)
            auto.push({ inst: 1, param: 'reverb', points: [[Math.max(0, bars - 1), 1], [bars - .25, 1.9], [bars, 1.9]] });
        // before a peak: a bar of the band heard through a wall
        if (uses('filterbar') && next && isPeak(next.kind) && next.energy > s.energy && s.kind != 'build' && bars >= 4)
            for (const k of [6, 7, 4, 2])
                live(k) && section.slots.has(k) && !auto.some(x => x.inst == k && x.param == 'cutoff') && auto.push({ inst: k, param: 'cutoff', points: [[bars - 1, round(Math.min(1, instruments[k].cutoff ?? 1))], [bars - .99, round(.5*Math.min(1, instruments[k].cutoff ?? 1))], [bars - .05, round(.66*Math.min(1, instruments[k].cutoff ?? 1))], [bars, round(.66*Math.min(1, instruments[k].cutoff ?? 1))]] });
        bars >= 8 && life(s, i, auto);
        // (overnight 11: no curve on a part that does not sound in the section: the filtered intro's were)
        section.auto = auto.filter(x => x.inst < 0 || spans[i].has(x.inst)).slice(0, 24);
        delete section.sweep; // (the curves say it, continuously)

        // (overnight 9: no impacts, reverse swells, downlifters or beds: the user rated them bad in
        // every style, "the wrong way to go"; a section change is the drums' fill and the filters')
    });
}
