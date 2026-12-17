'use strict';

///////////////////////////////////////////////////////////////////////////////
// generate.js - the generator's verbs
//
// A style (techno.js, piano.js, and the band styles in styles.js) registers itself in
// musicStyles (tables.js) as
//   { name, parts: { part: rng => choices, ..., form }, partInstruments: { part: [indices] },
//     rows: [[name, [indices], colour]] (for the bench), euclidRows (rows a Euclid dial may
//     set, if any), draw(pinned, rng), build(draws, pinned) }
// draw makes the choices, a plain object; a part function makes the choices of one part
// only; build turns choices into a song. Every verb here draws some choices again and
// builds again, and returns a new song: the song it was given is never changed.
//
// The choices ride in the song as song.edit = {style, pinned, draws}, which the player
// ignores. A song without them (hand-written, or from elsewhere) plays, but the verbs
// cannot work on it.
//
// pinned: settings the person has fixed: {bpm, key, scale (a name from musicScales)}.
// rng: a function returning 0 up to 1 (Math.random in the tool, a seeded one in tests).
//
// Called from: the bench, and games that want endless new music.
///////////////////////////////////////////////////////////////////////////////

const musicClone = x => JSON.parse(JSON.stringify(x));

// build a song from its choices, then the person's own settings on top: an instrument's
// volume (draws.vols, kept through every reroll)
function musicBuild(style, draws, pinned)
{
    const song = musicVoiceCap(style.build(draws, pinned), style), vols = draws.vols && typeof draws.vols == 'object' ? draws.vols : {};
    for (const i in vols)
        song.instruments[i] && song.instruments[i].type != 'none' && isFinite(vols[i]) && vols[i] !== null &&
            (song.instruments[i].vol = Math.max(0, Math.min(2, +vols[i])));
    return song;
}

// A VOICE CAP (overnight 10, the user: "the more voices we have, the more there's a chance that
// things are going to go wrong"). In a section at most one melodic line sounds beyond the style's
// core lines (style.voices.core: bass, lead, chords or pad): where counter and second voice (or
// Techno's stabs and colour) would sound together, they take turns by section. A song then sounds
// at most 9 parts (a stereo twin, style.voices.twin, is one): past that, the parts the style can
// spare (style.voices.spare, in that order; else the drums beyond its first three, the one sounding in the
// fewest sections first) leave.
function musicVoiceCap(song, style)
{
    const v = style.voices, pi = style.partInstruments || {};
    if (!v)
        return song;
    const twin = v.twin || {}, id = i => twin[i] ?? i;
    const melodic = new Set([...(pi.bass || []), ...(pi.melody || []), ...(pi.chords || [])].map(id));
    const spare = v.spare || (pi.drums || []).slice(3), core = new Set(v.core);
    const instOf = e => { const p = song.patterns[Array.isArray(e) ? e[0] : e], inst = p && song.instruments[p.inst]; return p && p.notes && p.notes.length && inst && inst.type != 'none' ? id(p.inst) : -1; };
    // (a style may name parts of which a song plays one, style.voices.oneOf, the one its draws feature, style.voices.featured:
    // the others leave every section. Drawn apart from the parts' own draws, so no part's reroll moves another)
    if (v.oneOf && v.featured)
    {
        const keep = v.featured(song.edit && song.edit.draws || {});
        for (const s of song.sections)
            s.patterns = s.patterns.filter(e => { const i = instOf(e); return !v.oneOf.includes(i) || i == keep; });
    }
    let turn = 0;
    const heard = new Set;
    for (const s of song.sections)
    {
        // (a style with fewer lines, style.voices.lines: no extra where the core lines fill them)
        const here = [...new Set(s.patterns.map(instOf))], extras = here.filter(i => melodic.has(i) && !core.has(i)).sort((a, b) => a - b);
        const room = Math.max(0, Math.min(1, (v.lines ?? 4) - here.filter(i => core.has(i)).length));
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
            // (a style may rank its extras, style.voices.prefer: the first sounding keeps the section, so a reroll of another
            // part never moves it: Techno's stabs, a chords part, before the colour, the melody's)
            const ranked = v.prefer && extras.filter(i => v.prefer.includes(i)).sort((a, b) => v.prefer.indexOf(a) - v.prefer.indexOf(b))[0];
            // (elsewhere, a bridge say, the extra the song has not yet played: a new colour comes in late)
            const fresh = extras.find(i => !heard.has(i));
            const keep = !room ? -1 : ranked !== undefined ? ranked : /chorus|drop/i.test(s.name || '') ? by(1) : /verse/i.test(s.name || '') ? by(-1) : fresh ?? extras[turn++ % extras.length];
            s.patterns = s.patterns.filter(e => { const i = instOf(e); return !extras.includes(i) || i == keep; });
        }
        s.patterns.forEach(e => heard.add(instOf(e)));
    }
    // (the core lines count whether they sound or not, so a reroll of the tune, say, never moves a drum; a part the cap
    // has taken out counts no longer, so each pass leaves one fewer)
    const gone = new Set;
    const sounding = () => new Set([...song.sections.flatMap(s => s.patterns.map(instOf)).filter(i => i >= 0), ...core].filter(i => !gone.has(i)));
    for (let parts = sounding(); parts.size > 9; parts = sounding())
    {
        const count = i => song.sections.filter(s => s.patterns.some(e => instOf(e) == i)).length;
        const out = v.spare ? spare.find(i => parts.has(i)) : spare.filter(i => parts.has(i)).sort((a, b) => count(a) - count(b) || b - a)[0];
        if (out === undefined)
            break;
        gone.add(out);
        for (const s of song.sections)
            s.patterns = s.patterns.filter(e => instOf(e) != out);
    }
    return song;
}

// the style a song was made by, or it throws saying why the generator cannot touch it
function musicStyleOf(song)
{
    const edit = song && song.edit, style = edit && musicStyleNamed(edit.style);
    if (!style || typeof edit.draws != 'object')
        throw new Error('this song was not made here: make a new one to use the generator');
    return style;
}

// a new song in a style
function generate(styleName, pinned = {}, rng = Math.random)
{
    const style = musicStyleNamed(styleName);
    if (!style)
        throw new Error('no style called ' + styleName);
    return musicBuild(style, style.draw(pinned, rng), musicClone(pinned));
}

// new choices for one part: 'drums', 'bass', 'melody' or 'chords'
function reroll(song, part, rng = Math.random)
{
    const style = musicStyleOf(song), draws = musicClone(song.edit.draws);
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
    const style = musicStyleOf(song), draws = musicClone(song.edit.draws);
    Object.assign(draws, style.parts.form(rng, draws));
    return musicBuild(style, draws, musicClone(song.edit.pinned));
}

// one small change: one choice of one part drawn again (a choice that comes out the same
// is drawn again, a few times)
function mutate(song, rng = Math.random)
{
    const style = musicStyleOf(song), draws = musicClone(song.edit.draws), parts = Object.keys(style.parts);
    for (let tries = 0; tries < 20; ++tries)
    {
        const fresh = style.parts[musicPick(rng, parts)](rng, draws), key = musicPick(rng, Object.keys(fresh));
        if (JSON.stringify(fresh[key]) != JSON.stringify(draws[key]))
        {
            // (a planned song's form, its journey, its opening and its plan's seed are one choice)
            fresh.journey ? Object.assign(draws, fresh) : draws[key] = fresh[key];
            return musicBuild(style, draws, musicClone(song.edit.pinned));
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
    if (!(style.euclidRows || []).includes(row))
        throw new Error('no Euclid dial for ' + row);
    draws.euclid ||= {};
    if (setting)
        draws.euclid[row] = blockEuclidSetting(setting) || [0, 16, 0];
    else
        delete draws.euclid[row];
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
