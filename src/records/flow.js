'use strict';

///////////////////////////////////////////////////////////////////////////////
// flow.js - Song Spectra Records: what songs an album is made of
//
// recordSong(album, track): the song itself, made from the track's seed (generate.js). The same track gives the same song everywhere.
// recordChoose(album, allowed): a generator that chooses the songs of an album (bands.js) among many draws of its style, one song a step, and returns
//   album.songs: [{ title, seed, sounds, move, short, last, bpm, key, scale, hook, seconds }].
//
// Songs are chosen, never bent to fit: each stays in the key and at the tempo its tune was drawn with. A song costs by how far it is from what the album
// wants there: a key close to the last song's and not far from the album's home, a tempo and a fullness on the curve of the album's shape, a tune, chords,
// groove, opening and form that did not just play.
//
// A shape: how tempo (and with it the style's energy) goes over the album, from -1 to 1 about the album's pace; how wide (width, in shares of
// what the style allows); full: how full the songs are, 0 to 1; and what else is its own.
///////////////////////////////////////////////////////////////////////////////

const recordShapes =
{
    burn:     { name: 'Slow burn', tempo: t => 2*t - 1, width: .6, full: t => .1 + .8*t },
    comedown: { name: 'Comedown', tempo: t => 1 - 2*t, width: .6, full: t => .9 - .8*t, still: 1 },
    sides:    { name: 'Two sides', tempo: t => t < .5 ? 1 : -1, width: .5, full: t => t < .5 ? .8 : .15, flip: true },
    peak:     { name: 'Peak', tempo: t => t < .67 ? 3*t - 1 : 1 - 4*(t - .67), width: .6, full: t => t < .67 ? .2 + 1.2*t : 1 - 2*(t - .67), big: .67 },
    trip:     { name: 'Round trip', tempo: t => 1 - 4*(t - .5)*(t - .5)*2, width: .3, full: t => .3 + 1.6*t*(1 - t), away: t => t < .5 ? 5*t : 5*(1 - t) },
    room:     { name: 'One room', tempo: t => 0, width: .1, full: t => .4, near: true },
    bookends: { name: 'Bookends', tempo: t => t > .95 ? -1.6 : 1 - 4*(t - .5)*(t - .5)*2, width: .4, full: t => t > .95 ? 0 : .2 + 2.4*t*(1 - t), still: 1 },
    night:    { name: 'Night shift', tempo: t => t > .95 ? -.6 : t < .6 ? 2.6*t - .8 : .9, width: .5, full: t => t > .95 ? .1 : t < .6 ? .2 + 1.1*t : .9, big: .67, still: 1 },
    daynight: { name: 'Day to night', tempo: t => .6 - 1.2*t, width: .4, full: t => .7 - .4*t, dark: t => t >= .5 },
    suite:    { name: 'Suite', tempo: t => t - .5, width: .3, full: t => .3 + .4*t, near: true, joined: true },
};
// which a style's albums may take: what suits it
const recordShapesOf =
{
    synthwave: ['burn', 'comedown', 'night', 'peak', 'sides', 'bookends', 'daynight'], techno: ['suite', 'peak', 'comedown', 'night', 'trip', 'burn'],
    house: ['night', 'comedown', 'sides', 'peak', 'daynight', 'bookends', 'suite'], lofi: ['comedown', 'room', 'sides', 'bookends', 'trip', 'burn', 'daynight'],
    jazzhop: ['sides', 'peak', 'trip', 'burn', 'comedown', 'daynight', 'bookends'], dnb: ['burn', 'daynight', 'peak', 'sides', 'bookends', 'trip', 'night'],
    chiptune: ['burn', 'sides', 'trip', 'daynight', 'peak', 'bookends'], ambient: ['room', 'burn', 'comedown', 'daynight', 'bookends', 'suite'],
    piano: ['room', 'peak', 'sides', 'trip', 'bookends', 'comedown'],
};
// how full each style's songs are, notes a second: a sparse one, a busy one (tools/records/survey.js)
const recordFull = { techno: [15.5, 20.5], piano: [3.2, 6], synthwave: [14, 19.5], chiptune: [22.5, 30], dnb: [21.5, 28], ambient: [1.6, 2.3], lofi: [10.5, 12.8], house: [15.4, 18.5], jazzhop: [12.6, 15.2] };

// a number from a text, the same everywhere
function recordHash(text)
{
    let h = 2166136261;
    for (const c of String(text))
        h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h ^= h >>> 15, h = Math.imul(h, 2246822507), h ^= h >>> 13;
    return h >>> 0;
}

// a key's place on the circle of fifths, a minor key at its relative major's; and how far apart two are, 0 to 6
const recordMinor = scale => !/major|lydian|mixo/i.test(scale);
const recordFifth = d => ((d.key + (recordMinor(d.scale) ? 3 : 0))%12 + 12)%12*7%12;
const recordApart = (a, b) => { const x = Math.abs(a - b)%12; return Math.min(x, 12 - x); };

// the songs that open and close: a form with a way in; the calmest of a style's endings
const recordGentle = ['fade', 'rolled', 'hold'];
const recordIsShort = title => /\(Interlude\)$/.test(title), recordIsReprise = title => /\(Reprise\)$/.test(title);

// the song of a track
function recordSong(album, track)
{
    const style = musicStyles[album.style], draws = style.draw({}, musicSeeded(track.seed)), ends = studioEndings(studioLibrary[album.style]);
    draws.palette = track.sounds, draws.name = track.title;
    track.last && draws.sEnd !== undefined && (draws.sEnd = recordGentle.find(x => ends.includes(x)) || draws.sEnd);
    const song = musicBuild(style, draws, track.move == 1 ? {} : { move: track.move });
    return track.short ? recordShorter(song) : song;
}

// an interlude: the song's opening, up to about a minute, then its ending
function recordShorter(song)
{
    const last = song.sections.length - 1, seconds = i => song.sections[i].bars*240/song.bpm;
    let k = 0, sum = seconds(0) + seconds(last);
    while (k + 1 < last && sum < 44)
        sum += seconds(++k);
    return k + 1 < last ? setArrange(song, { order: [...Array(k + 1).keys(), last], loop: 0, loopEnd: k + 1 }) : song;
}
const recordMeasure = song => { const layout = songLayout(songValidate(song)), seconds = layout.length/musicRate; return { seconds, full: layout.notes.filter(n => n.inst != studioPumpPad).length/seconds }; }; // (a pumping song's held pad does not make it busier)

// allowed(draws, album, songs so far): what a draw costs beyond the album's own wishes (1000: only if nothing else is left; Infinity: not at all)
function* recordChoose(album, allowed = () => 0, draws = 400)
{
    const { style, tracks } = album, shape = recordShapes[album.shape], st = musicStyles[style], lib = studioLibrary[style], n = tracks.length, [low, high] = lib.bpm, [sparse, busy] = recordFull[style], pool = [], songs = album.songs = [];
    const more = function*(count)
    {
        for (const end = pool.length + count; pool.length < end;)
        {
            const seed = recordHash(album.id + ' ' + pool.length);
            pool.push({ seed, d: st.draw({}, musicSeeded(seed)) });
            pool.length%8 || (yield songs);
        }
    };
    yield* more(draws);
    // (the forms by how they begin, and the tunes that are no tune but a groove)
    const opens = Object.fromEntries(lib.forms.map(f => [f.id, f.sections[0][0]])), grooves = new Set(lib.hooks.filter(h => h.strategy == 'groove').map(h => h.id)), picked = [], hard = 1000, single = tracks.indexOf(album.title);
    let home = null, strict = hard;
    for (let k = 0; k < n; ++k)
    {
        const t = k/(n - 1), title = tracks[k], reprise = recordIsReprise(title), short = recordIsShort(title), before = picked[k - 1], first = picked[0],
            want = low + (high - low)*Math.max(0, Math.min(1, album.pace + shape.tempo(t)*shape.width/2)), away = shape.away ? Math.round(shape.away(t)) : 0;
        const cost = d =>
        {
            const other = Math.max(allowed(d, album, picked), 0), f = recordFifth(d), soon = (key, back) => picked.slice(-back).some(p => p[key] == d[key]);
            if (other >= strict || reprise != (!!first && first.sHook == d.sHook) || !reprise && picked.some(p => p.sHook == d.sHook))
                return Infinity;
            return other + 14*Math.abs(d.bpm - want)/(high - low) +
                (before ? (shape.near ? [0, .5, 4, 25, 35, 50, 50] : [1, 0, 2.5, 25, 35, 50, 50])[recordApart(f, recordFifth(before))] : 0) +
                (home != null ? 1.5*Math.abs(recordApart(f, home) - away) : 0) +
                (soon('sLoop', 2) ? 8 : soon('sLoop', 9) ? 2 : 0) + (soon('sForm', 1) ? 2 : 0) + (soon('sPocket', 1) ? 2 : 0) + (soon('sIntro', 3) ? 1.5 : 0) + (soon('sBass', 1) ? 1 : 0) +
                (!k && !/intro|groove/.test(opens[d.sForm]) ? 8 : 0) + (short && /chorus|drop/.test(opens[d.sForm]) ? 12 : 0) + (k == single && grooves.has(d.sHook) ? 8 : 0) +
                (shape.dark && recordMinor(d.scale) != shape.dark(t) ? 9 : 0);
        };
        // (the best few are made, to see which is as full as the album wants here)
        const move = shape.still && k == n - 1 ? 0 : shape.big && k == single ? 2 : 1;
        const bestOf = () => pool.map(p => [cost(p.d), p]).filter(x => x[0] < Infinity).sort((a, b) => a[0] - b[0] || a[1].seed - b[1].seed).slice(0, 5);
        let best = bestOf();
        // (its tunes all played, or the first one not drawn again: more draws)
        for (let i = 0; !best.length && i < 3; ++i)
            yield* more(draws/2), best = bestOf();
        // (none still: one it would rather not have, but may)
        best.length || (strict = Infinity, best = bestOf(), strict = hard);
        if (!best.length)
            throw new Error(`${album.id}: nothing fits as song ${k + 1}, ${title}`);
        let least = Infinity, chosen;
        for (const [c, p] of best)
        {
            const track = { title, seed: p.seed, sounds: recordSounds(album, k), move, ...(short && { short: 1 }), ...(k == n - 1 && { last: 1 }), bpm: p.d.bpm, key: p.d.key, scale: p.d.scale, hook: p.d.sHook }, { seconds, full } = recordMeasure(recordSong(album, track));
            const all = Math.round(10*(c + (short ? 0 : 5*Math.abs((full - sparse)/(busy - sparse) - shape.full(t)))));
            all < least && (least = all, chosen = [{ ...track, seconds: Math.round(seconds) }, p.d]);
            yield songs;
        }
        home ??= recordFifth(chosen[1]);
        songs.push(chosen[0]), picked.push(chosen[1]);
        yield songs; // (before the next is thought of: another album may take a tune first)
    }
    return songs;
}

// an album's sounds: its own set, but for the song that opens the second half and any interlude, in the other one
const recordSounds = (album, k) => k && k < album.tracks.length - 1 && album.tracks[k] != album.title && (recordIsShort(album.tracks[k]) || k == Math.ceil(album.tracks.length/2)) ? album.sister : album.sounds;

// where side B begins, for an album that has sides (its first song there; 0: it has none), and how long the silence before a song is
const recordFlip = album => recordShapes[album.shape].flip ? Math.ceil(album.tracks.length/2) : 0;
const recordGap = (album, k) => recordShapes[album.shape].joined ? 0 : k && k == recordFlip(album) ? 2.5 : 1.5;
