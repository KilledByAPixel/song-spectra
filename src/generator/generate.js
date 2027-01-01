'use strict';

///////////////////////////////////////////////////////////////////////////////
// generate.js - the generator's verbs
//
// A style (styles.js) is in musicStyles (tables.js) as
//   { name, parts: { part: (rng, draws) => choices, ..., form }, partInstruments: { part: [indices] },
//     rows: [[name, [indices], colour]] and palettes (for the bench), euclidRows (rows a Euclid
//     dial may set), voices (musicVoiceCap), draw(pinned, rng), settle(draws),
//     freshen(draws, heard, rng), build(draws, pinned) }
// draw makes the choices, a plain object; a part function makes the choices of one part
// only; build turns choices into a song. Every verb here draws some choices again and
// builds again, and returns a new song: the song it was given is never changed. (freshen
// swaps what the last songs have just played: generateFresh. setArrange alone builds nothing.)
//
// The choices ride in the song as song.edit = {style, pinned, draws}, which the player
// ignores. A song without them (hand-written, or from elsewhere) plays, but the verbs
// cannot work on it.
//
// pinned: settings the person has fixed, any of {bpm, key, scale (a name from musicScales),
//     move (how much the sound moves, studio-moves.js), pump (studio-pump.js), space, swing (musicFeel): 0, 1 or 2}.
// rng: a function returning 0 up to 1 (Math.random in the tool, a seeded one in tests).
//
// Called from: the bench, and games that want endless new music.
///////////////////////////////////////////////////////////////////////////////

const musicClone = x => JSON.parse(JSON.stringify(x));

// a song's sections with the filter moves of the same song built in another palette (fresh): a section's cutoff is written for the sound it moves,
// so another sound takes its own; the notes and every other move stay
const musicSoundSections = (sections, fresh) => sections.map((x, i) =>
{
    const y = fresh[i], cut = a => a.param == 'cutoff', { auto, ...rest } = x;
    if (!y || y.bars != x.bars)
        return x;
    const moves = [...(auto || []).filter(a => !cut(a)), ...(y.auto || []).filter(cut)];
    return moves.length ? { ...rest, auto: moves } : rest;
});

// build a song from its choices, then the person's own settings on top: an instrument's
// volume (draws.vols, kept through every reroll)
function musicBuild(style, draws, pinned)
{
    // (the pump chosen stays with the song when its pin is let go, as the swing does, below)
    pinned && pinned.pump != undefined && (draws.pumped = pinned.pump);
    const song = musicVoiceCap(style.build(draws, pinned), style), vols = draws.vols && typeof draws.vols == 'object' ? draws.vols : {};
    for (const i in vols)
        song.instruments[i] && song.instruments[i].type != 'none' && isFinite(vols[i]) && vols[i] !== null &&
            (song.instruments[i].vol = Math.max(0, Math.min(2, +vols[i])));
    // (the swing chosen stays with the song when its pin is let go, as a tempo does)
    pinned && pinned.swing != undefined && (draws.swung = pinned.swing);
    return musicArranged(musicFeel(musicFilters(musicOwn(song, draws.own), draws.filter, style), { ...pinned, swing: draws.swung }));
}

// THE PERSON'S OWN ARRANGEMENT (overnight 24; draws.arrange, kept through every reroll and setting): { order, loop, loopEnd, of }: which of the song's own
// sections plays when (a section may be there twice, or not at all), and where the loop starts and ends, as song.order, song.loop and song.loopEnd. The
// sections themselves stay as they were made. of: the form it was made for, by its sections: another form lets it go (New arrangement does, and now
// and then Mutate). How long they are does not matter: at another tempo an ending has a bar more or less, and a long song shorter sections, in the same places.
const arrangeSections = song => [song.edit.draws.sForm, ...song.sections.map(s => s.name)].join(' ');
const arrangeSeconds = (song, order) => order.reduce((sum, k) => sum + layoutRitardBars(song.sections[k].bars, song.sections[k].ritard || 0), 0)*60/song.bpm*(song.beatsPerBar || 4);
const arrangeOf = song => ({ order: song.order.slice(), loop: song.loop, loopEnd: song.loopEnd });
function musicArranged(song)
{
    const draws = song.edit.draws, a = draws.arrange;
    if (!a || a.of != arrangeSections(song) || !a.order.every(k => song.sections[k]))
        return delete draws.arrange, song;
    // (at a tempo too slow for all of it: without the last of its copies, or where it has none left the section before the last, so it still ends on its
    // ending. The whole of it stays in the draws, and a faster tempo brings it back)
    let now = a;
    while (arrangeSeconds(song, now.order) > songMaxSeconds && now.order.length > 1)
    {
        const last = now.order.length - 1, copy = now.order.findLastIndex((k, i) => i < last && now.order.indexOf(k) < i);
        now = arrangeEdit(now, 'delete', copy < 0 ? last - 1 : copy);
    }
    song.order = now.order.slice(), song.loop = now.loop, song.loopEnd = now.loopEnd;
    return song;
}

// a song arranged so (null: as it was made). Throws, with a plain message, what would not fit
function setArrange(song, arrange)
{
    musicStyleOf(song);
    // (nothing is built again: the sections are there, and only when they play changes. As made: each once, the first before the loop, the last after it)
    arrange && arrangeFits(song, arrange);
    const next = musicClone(song), last = next.sections.length - 1;
    next.order = next.sections.map((s, i) => i), next.loop = 1, next.loopEnd = last;
    next.edit.draws.arrange = arrange && { order: arrange.order.slice(), loop: arrange.loop, loopEnd: arrange.loopEnd, of: arrangeSections(song) };
    return musicArranged(next);
}
function arrangeFits(song, { order })
{
    if (order.length > songLimits.order)
        throw new Error(`no room: a song has ${songLimits.order} sections at most`);
    if (arrangeSeconds(song, order) > songMaxSeconds)
        throw new Error('no room: a song is 5 minutes long at most');
}

// one change to an arrangement { order, loop, loopEnd }, at a place in the order (at): move it to another (to), copy it (the copy right after it), delete
// it, or have the loop start or end with it. The loop's ends go with their sections, and it always holds one. Returns the arrangement and the place (at)
// of the section changed
function arrangeEdit({ order, loop, loopEnd }, what, at, to = at)
{
    const next = order.slice(), section = order[at], inside = at >= loop && at < loopEnd;
    if (section === undefined)
        throw new Error('no section there');
    if (what == 'start')
        return { order: next, loop: at, loopEnd: Math.max(loopEnd, at + 1), at };
    if (what == 'end')
        return { order: next, loop: Math.min(loop, at), loopEnd: at + 1, at };
    if (what == 'copy')
        return next.splice(at + 1, 0, section), { order: next, loop: loop + (at < loop), loopEnd: loopEnd + (at < loopEnd), at: at + 1 };
    if (what == 'delete' && order.length < 2)
        throw new Error('the last section stays: a song needs one');
    // (taken out: what is after it moves up)
    next.splice(at, 1);
    at < loop && --loop, at < loopEnd && --loopEnd;
    if (what == 'delete')
        return loop >= loopEnd && (loop = Math.min(loop, next.length - 1), loopEnd = loop + 1), { order: next, loop, loopEnd, at: Math.min(at, next.length - 1) };
    // (and put in at its new place: at an end of the loop, on the side it came from)
    to = Math.max(0, Math.min(next.length, to));
    next.splice(to, 0, section);
    if (loop == loopEnd) // (it was the whole loop: the loop goes with it)
        return { order: next, loop: to, loopEnd: to + 1, at: to };
    const within = to > loop && to < loopEnd || inside && (to == loop || to == loopEnd);
    within ? ++loopEnd : to <= loop && (++loop, ++loopEnd);
    return { order: next, loop, loopEnd, at: to };
}

// THE PERSON'S OWN SOUNDS (overnight 24; draws.own, kept through every reroll): { pack, knobs, trim } by instrument: a recording of theirs in place of the
// part's own voice (own.js; knobs: synth.js synthOwnSteps; trim: what makes it as loud as the sound it stands for). The part plays the same notes, at its
// own volume, side, echo and room. What coloured the voice it had (grit, chorus, phaser, glide) goes with that voice; its filter opens as far as a
// recording needs, and still closes as far as it did. One whose sound is not in this tab is left as it was made.
function musicOwn(song, own)
{
    for (const i in own && typeof own == 'object' ? own : {})
    {
        const x = song.instruments[i], { pack, knobs, trim = 1 } = own[i] || {};
        if (!x || x.type == 'none' || !musicPackRegistry.has(pack))
            continue;
        const was = x.cutoff ?? 1, open = .96, low = .2, scale = v => was >= open || v <= low || was <= low + .02 ? was <= low + .02 ? Math.min(1, v*open/was) : v : low + (v - low)*(open - low)/(was - low), round = v => Math.round(Math.min(1, v)*1000)/1000;
        // (in the kick's place it is the kick: what ducks under that one ducks under this)
        musicKickTypes.includes(x.type) && (x.kick = true);
        Object.assign(x, { type: instrumentInfo(x).drum ? 'ownhit' : 'own', knobs: knobs.slice(), pack, trim, voiceRev: 2 });
        // (a drum of theirs plays as they recorded it, not tuned as ours was)
        x.type == 'ownhit' && (x.tune = 0);
        for (const k of ['grit', 'chorus', 'ensemble', 'phaser', 'glide', 'peak', 'sweep'])
            delete x[k];
        (x.move || []).forEach(w => w.param == 'cutoff' && (w.depth = round(scale(was) - scale(Math.max(0, was - w.depth)))));
        x.cutoff = round(scale(was));
        song.sections.forEach(s => (s.auto || []).forEach(a => a.inst == i && a.param == 'cutoff' && (a.points = a.points.map(([b, v]) => [b, round(scale(v))]))));
    }
    return song;
}

// THE PERSON'S OWN SPACE AND SWING (overnight 24; pinned.space and pinned.swing: 0, 1 or 2, none as the song was made).
// space: how much of every part but the kick and the bass goes to the echo and the reverb: dry (a fifth), as made, roomy (a part sent little goes up more
// than one that swims already, so that every style gets about as much more room, by measurement).
// swing: straight; light, as the song was made where it was made to swing; heavy. (In steps, as song.swing: every second step comes so much later)
const musicSpaces = [x => x*.2, x => x, x => 1 - (1 - x)**2.7], musicSwings = made => [0, made >= .04 ? made : .12, Math.min(.3, Math.max(.22, made + .1))];
function musicFeel(song, { space, swing })
{
    const wet = musicSpaces[space], round = x => Math.round(x*1000)/1000, hands = (studioLibrary[song.edit.style] || {}).hands;
    wet && song.instruments.forEach((x, i) =>
    {
        if (i && (i != 4 || hands)) // (0 the kick, 4 the bass: the low end stays clean. On one keyboard 4 is the left hand, in the same room as the right)
            for (const k of ['echo', 'reverb'])
                x[k] > 0 && (x[k] = round(wet(Math.min(1, x[k]))));
    });
    song.swing = musicSwings(song.swing)[swing] ?? song.swing;
    return song;
}
// which of the three a song swings as: the one chosen, else the nearest to how it was made
const musicSwingLit = song => (song.edit && song.edit.draws || {}).swung ?? (song.swing < .04 ? 0 : 1);

// THE PERSON'S OWN FILTER on an instrument (overnight 23; draws.filter, kept through every reroll): {offset, still} by its index.
// offset: -1 (much darker) to 1 (brighter, as far as its sound goes well: musicFilterRoom), 0 as its sound was made; every
// place the filter goes to in the song moves with it. still: its filter stays where it is, as open as it ever was.
function musicFilters(song, filters, style)
{
    for (const i in filters && typeof filters == 'object' ? filters : {})
    {
        const inst = song.instruments[i], { offset = 0, still } = filters[i] || {};
        if (!inst || inst.type == 'none')
            continue;
        const mine = (s, param) => (s.auto || []).filter(a => a.inst == i && a.param == param), waves = (inst.move || []).filter(w => w.param == 'cutoff');
        if (still)
        {
            // (a wave's top is where its sound was made; a tune under a closing filter had been lifted, song.edit.moves. The volume of any other part is no
            // part of its filter: the bass's stop before a chorus stays)
            const tune = (style.partInstruments.melody || []).includes(+i);
            waves.length && (inst.cutoff = Math.round(Math.min(1, (inst.cutoff ?? 1) + Math.max(...waves.map(w => w.depth)))*1000)/1000), inst.move = (inst.move || []).filter(w => w.param != 'cutoff');
            inst.move.length || delete inst.move;
            delete inst.phaser;
            for (const s of song.sections)
                s.auto && (s.auto = s.auto.filter(a => a.inst != i || a.param != 'cutoff' && a.param != 'hp' && !(a.param == 'vol' && tune && mine(s, 'cutoff').length)), s.auto.length || delete s.auto);
        }
        const was = inst.cutoff ?? 1, off = Math.max(-1, Math.min(1, +offset || 0)), by = off < 0 ? 1 + .65*off : 1 + musicFilterRoom(song, +i, style)/was*off;
        if (by == 1)
            continue;
        const scale = v => Math.round(Math.min(1, v*by)*1000)/1000;
        inst.cutoff = scale(was);
        (inst.move || []).forEach(w => w.param == 'cutoff' && (w.depth = scale(w.depth)));
        song.sections.forEach(s => mine(s, 'cutoff').forEach(a => a.points = a.points.map(([b, v]) => [b, scale(v)])));
    }
    return song;
}
// how far over its made place an instrument's filter may be opened: a tune's not at all (none is ever brighter than it was made), nor one with no filter
const musicFilterRoom = (song, i, style) => (style.partInstruments.melody || []).includes(i) ? 0 : Math.max(0, Math.min(.12, 1 - (song.instruments[i].cutoff ?? 1)));

// A VOICE CAP (overnight 10, the user: "the more voices we have, the more there's a chance that
// things are going to go wrong"). In a section at most one melodic line sounds beyond the style's
// core lines (style.voices.core: bass, lead, chords): where the arp and the second voice would
// sound together, they take turns by section.
function musicVoiceCap(song, style)
{
    const v = style.voices, pi = style.partInstruments;
    const melodic = new Set([...(pi.bass || []), ...(pi.melody || []), ...(pi.chords || [])]), core = new Set(v.core);
    const instOf = e => { const p = song.patterns[Array.isArray(e) ? e[0] : e], inst = p && song.instruments[p.inst]; return p && p.notes && p.notes.length && inst && inst.type != 'none' ? p.inst : -1; };
    let turn = 0;
    const heard = new Set, crown = v.finale && song.sections.filter(s => /chorus|drop/i.test(s.name || '')).at(-1);
    for (const s of song.sections)
    {
        // (a style with fewer lines, style.voices.lines: no extra where the core lines fill them)
        const here = [...new Set(s.patterns.map(instOf))], extras = here.filter(i => melodic.has(i) && !core.has(i)).sort((a, b) => a - b);
        // (style.voices.finale: more lines in the last peak than elsewhere)
        const room = Math.max(0, Math.min(1, (v.lines ?? 4) - here.filter(i => core.has(i)).length)) + (s == crown ? v.finale : 0);
        // (overnight 11: extras that take turns inside the section, one ending before the next begins, are one line at a time)
        // (in steps from the section's start; a pattern that loops in its entry counts the whole entry)
        const bs = song.beatsPerBar*4, span = i => s.patterns.filter(e => instOf(e) == i).map(e =>
        {
            const [p, from = 0, to] = Array.isArray(e) ? e : [e], pat = song.patterns[p];
            return (to ?? from + pat.bars) - from > pat.bars ? [from*bs, to*bs] : pat.notes.reduce(([a, b], x) => [Math.min(a, from*bs + x[0]), Math.max(b, from*bs + x[0] + (x[2] || 1))], [Infinity, -Infinity]);
        }).reduce(([a, b], [c, d]) => [Math.min(a, c), Math.max(b, d)], [Infinity, -Infinity]);
        const turns = room == 1 && extras.map(span).sort((a, b) => a[0] - b[0]).every((x, k, all) => !k || all[k - 1][1] <= x[0]);
        if (extras.length > room && !turns)
        {
            // (a peak, a chorus or a drop, keeps the extra sounding longest, a verse the one sounding least: the song builds to its peaks)
            const notesOf = i => s.patterns.filter(e => instOf(e) == i).reduce((a, e) => a + song.patterns[Array.isArray(e) ? e[0] : e].notes.reduce((t, x) => t + (x[2] || 1), 0), 0);
            const by = up => [...extras].sort((a, b) => up*(notesOf(b) - notesOf(a)))[0];
            // (elsewhere, a bridge say, the extra the song has not yet played: a new colour comes in late)
            const fresh = extras.find(i => !heard.has(i));
            const keep = !room ? -1 : /chorus|drop/i.test(s.name || '') ? by(1) : /verse/i.test(s.name || '') ? by(-1) : fresh ?? extras[turn++ % extras.length];
            s.patterns = s.patterns.filter(e => { const i = instOf(e); return !extras.includes(i) || i == keep; });
        }
        s.patterns.forEach(e => heard.add(instOf(e)));
    }
    return song;
}

// the style a song was made by, or it throws saying why the generator cannot touch it
function musicStyleOf(song)
{
    const edit = song && song.edit, style = edit && musicStyleNamed(edit.style);
    if (!style || !edit.draws || !edit.draws.studio)
        throw new Error('this song was not made here: make a new one to use the generator');
    if (!musicWhole(edit))
        throw new Error('what this song was made from is damaged: it still plays, but only a new one can be changed');
    return style;
}
// (a song file may be hand-edited or cut short: what the verbs read and write is there, and of the kind they expect. A layer's name that is not one is
// no harm: another stands in, studio.js studioResolve)
function musicWhole({ draws, pinned })
{
    const row = x => !!x && typeof x == 'object' && !Array.isArray(x), whole = x => Number.isInteger(x) && x >= 0, a = draws.arrange;
    return row(draws) && row(pinned) && row(draws.knobs) && ['vols', 'euclid', 'filter', 'own'].every(k => draws[k] == undefined || row(draws[k])) &&
        ['bpm', 'swing', 'variationSeed'].every(k => Number.isFinite(draws[k])) && Number.isInteger(draws.key) &&
        (a == undefined || row(a) && Array.isArray(a.order) && a.order.length > 0 && [...a.order, a.loop, a.loopEnd].every(whole));
}

// a new song in a style
function generate(styleName, pinned = {}, rng = Math.random)
{
    const style = musicStyleNamed(styleName);
    if (!style)
        throw new Error('no style called ' + styleName);
    return musicBuild(style, style.draw(pinned, rng), musicClone(pinned));
}

// a new song unlike the last ones: of twelve draws the one that repeats least. heard: the draws of the songs before it, the
// newest last. A tune of the last twelve weighs most, then a chord loop of the last four, then the last one's sounds and form
// (chance alone brought a third of all songs a tune heard within twelve). Then the opening, the groove and the bass that song
// shares with the last ones are swapped for others that fit (studio.js studioFreshen)
function generateFresh(styleName, pinned = {}, heard = [], rng = Math.random)
{
    const style = musicStyleNamed(styleName);
    if (!style)
        throw new Error('no style called ' + styleName);
    const last = heard[heard.length - 1] || {}, same = (a, b) => a !== undefined && a === b;
    let best, least = Infinity;
    for (let i = 0; i < 12 && least; ++i)
    {
        const d = style.draw(pinned, rng);
        const again = (heard.slice(-12).some(x => same(x.sHook, d.sHook)) ? 6 : 0) + (heard.slice(-4).some(x => same(x.sLoop, d.sLoop)) ? 4 : 0) +
            (same(last.palette, d.palette) ? 2 : 0) + (same(last.sForm, d.sForm) ? 1 : 0);
        again < least && (best = d, least = again);
    }
    return musicBuild(style, style.freshen(best, heard, rng), musicClone(pinned));
}

// a song's draws to change, settled on the layers the song plays (studio.js)
function musicDrawsOf(style, song)
{
    return style.settle(musicClone(song.edit.draws));
}

// new choices for one part: 'drums', 'bass', 'melody' or 'chords'
function reroll(song, part, rng = Math.random)
{
    const style = musicStyleOf(song), draws = musicDrawsOf(style, song);
    if (!Object.prototype.hasOwnProperty.call(style.parts, part))
        throw new Error('no part called ' + part);
    Object.assign(draws, style.parts[part](rng, draws));
    // the part's instruments forget their knob changes
    for (const i of style.partInstruments[part] || [])
        delete draws.knobs[i];
    return musicBuild(style, draws, musicClone(song.edit.pinned));
}

// a new arrangement: section lengths and order, the same parts
function rearrange(song, rng = Math.random)
{
    const style = musicStyleOf(song), draws = musicDrawsOf(style, song);
    Object.assign(draws, style.parts.form(rng, draws));
    return musicBuild(style, draws, musicClone(song.edit.pinned));
}

// one small change: one choice of one part drawn again (a choice that comes out the same
// is drawn again, a few times)
function mutate(song, rng = Math.random)
{
    const style = musicStyleOf(song), draws = musicDrawsOf(style, song), parts = Object.keys(style.parts);
    for (let tries = 0; tries < 20; ++tries)
    {
        const fresh = style.parts[musicPick(rng, parts)](rng, draws), key = musicPick(rng, Object.keys(fresh));
        if (JSON.stringify(fresh[key]) != JSON.stringify(draws[key]))
        {
            // (a tune does not leave its own arp, nor a form an introduction that fits it: they are one choice)
            const was = { ...draws };
            /^s(Hook|Arp|Form|Intro|Break)$/.test(key) ? Object.assign(draws, fresh) : draws[key] = fresh[key];
            const next = musicBuild(style, draws, musicClone(song.edit.pinned));
            // (a song may have a layer it does not play, an introduction in a form without one: that is no change)
            const heard = s => JSON.stringify([s.patterns, s.sections, s.instruments]);
            if (heard(next) != heard(song))
                return next;
            Object.assign(draws, was);
        }
    }
    return musicClone(song);
}

// new knobs for one instrument, kept until its part is rerolled
function randomizeInstrument(song, index, rng = Math.random)
{
    const style = musicStyleOf(song), draws = musicClone(song.edit.draws);
    if (!song.instruments[index])
        throw new Error('no instrument ' + index);
    draws.knobs[index] = [rng(), rng(), rng()].map(x => Math.round(x*1000)/1000);
    return musicBuild(style, draws, musicClone(song.edit.pinned));
}

// new pinned settings: the song is built again with them (the tempo, key or scale change)
function repin(song, pinned)
{
    const style = musicStyleOf(song), draws = musicClone(song.edit.draws);
    for (const k of ['bpm', 'key', 'scale'])
        pinned[k] != undefined && (draws[k] = pinned[k]);
    return musicBuild(style, draws, musicClone(pinned));
}

// a row's rhythm from the Euclid dial: hits spread over steps, turned by rotate (null
// gives the row back to the style). row: one of the style's euclidRows
function setEuclid(song, row, setting)
{
    const style = musicStyleOf(song), draws = musicClone(song.edit.draws);
    if (!style.euclidRows.includes(row))
        throw new Error('no Euclid dial for ' + row);
    draws.euclid ||= {};
    if (setting)
        draws.euclid[row] = blockEuclidSetting(setting) || [0, 16, 0];
    else
        delete draws.euclid[row];
    return musicBuild(style, draws, musicClone(song.edit.pinned));
}

// the same song with its sound moving another way (studio-moves.js); not a note changes
function newMovement(song, rng = Math.random)
{
    const style = musicStyleOf(song), draws = musicClone(song.edit.draws), pinned = musicClone(song.edit.pinned), heard = s => JSON.stringify([s.sections, s.instruments]);
    if (!song.edit.moves)
        throw new Error('nothing in this song\'s sound moves');
    // (asked for while the sweeps are off: they are wanted again)
    pinned.move === 0 && delete pinned.move;
    for (let tries = 0; ; ++tries)
    {
        draws.sMove = 1 + musicInt(rng, 999999);
        const next = musicBuild(style, musicClone(draws), musicClone(pinned));
        if (heard(next) != heard(song) || tries > 20)
            return next;
    }
}

// a person's own sound on an instrument, { pack, knobs (four, 0 to 1), trim }, kept through rerolls (musicOwn; null gives the part back its own voice). What is not said
// stays as it is. The pack must be registered (musicRegisterOwn)
function setOwn(song, index, own)
{
    const style = musicStyleOf(song), draws = musicClone(song.edit.draws), x = song.instruments[index];
    if (!x || x.type == 'none')
        throw new Error('no instrument ' + index);
    draws.own ||= {};
    if (own)
    {
        const next = { knobs: instrumentInfo(x).drum ? [0, 1, 0, .5] : [0, .3, 0, .5], trim: 1, ...draws.own[index], ...own };
        if (!musicPackRegistry.has(next.pack))
            throw new Error('that sound is not here');
        draws.own[index] = { pack: next.pack, knobs: next.knobs.slice(0, 4).map(v => Math.max(0, Math.min(1, +v || 0))), trim: Math.max(.05, Math.min(16, +next.trim || 1)) };
    }
    else
        delete draws.own[index];
    return musicBuild(style, draws, musicClone(song.edit.pinned));
}

// an instrument's own filter, {offset: -1 to 1, still: true or not}, kept through rerolls (musicFilters; {} gives it back to the style)
function setFilter(song, index, { offset = 0, still = false } = {})
{
    const style = musicStyleOf(song), draws = musicClone(song.edit.draws);
    if (!song.instruments[index])
        throw new Error('no instrument ' + index);
    draws.filter ||= {};
    offset || still ? draws.filter[index] = { offset: Math.max(-1, Math.min(1, +offset || 0)), ...(still ? { still: true } : {}) } : delete draws.filter[index];
    return musicBuild(style, draws, musicClone(song.edit.pinned));
}

// an instrument's volume, 0 to 2, kept through rerolls (null gives it back to the style)
function setVolume(song, index, volume)
{
    const style = musicStyleOf(song), draws = musicClone(song.edit.draws);
    if (!song.instruments[index])
        throw new Error('no instrument ' + index);
    draws.vols ||= {};
    volume == null ? delete draws.vols[index] : draws.vols[index] = Math.max(0, Math.min(2, +volume || 0));
    return musicBuild(style, draws, musicClone(song.edit.pinned));
}
