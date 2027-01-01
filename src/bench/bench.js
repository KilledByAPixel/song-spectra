'use strict';

///////////////////////////////////////////////////////////////////////////////
// bench.js - the tool's page
//
// Holds one song at a time and a list of every song it has been (undo and redo). Every
// change makes a new song through the generator (generate.js) or a knob, adds it to the
// list and bakes it through the same player a game uses (playback.js), quick: its opening
// first, so it is heard within a moment.
//
// Two kinds of change. A NEW SONG (randomize, a style, an arrangement, a tempo, key or
// scale, a file) stops the one playing at once and plays from the top as soon as it can.
// A CHANGE TO THIS SONG (a part, a mutation, a knob) keeps the place: the song playing
// carries on until the new one can play there, then the new one takes over at that beat.
// Undo and redo go as the change they step over went. A change the sound does not hear
// (a pin) is not baked again. Note renders are kept from bake to bake, so a part changed
// bakes quicker.
//
// A song loaded from a file plays and exports whether or not it was made here; the
// generator buttons need the choices it was made from (song.edit) and say so.
//
// Called from: index.html, after the player's and the generator's files.
///////////////////////////////////////////////////////////////////////////////

const $ = id => document.getElementById(id);
// the rows the page shows, a part each: the style's own, or one an instrument for a song
// not made here: [name, [instrument indices], colour]
// (a silent slot of a band style is left out)
const benchColours = ['var(--kick)', 'var(--snare)', 'var(--hat)', 'var(--perc)', 'var(--bass)', 'var(--lead)', 'var(--pad)', 'var(--counter)'];
const styleOf = s => made(s) ? musicStyleNamed(s.edit.style) : undefined;
const rowsOf = s => (styleOf(s) && styleOf(s).rows ||
    s.instruments.map((inst, i) => [inst.type || 'instrument', [i], benchColours[i%benchColours.length]]))
    .filter(([, group]) => s.instruments[group[0]] && s.instruments[group[0]].type != 'none');

// audio: everything plays into one gain, through the analyser the spectrum reads
const context = new AudioContext, analyser = context.createAnalyser(), master = context.createGain();
analyser.fftSize = 1024;
analyser.smoothingTimeConstant = .7;
master.connect(analyser);
// the output volume: after the analyser, so the spectrum keeps its size; only what is heard
// (not the song, not an export). Remembered per browser where storage allows.
const outGain = context.createGain(), outSlider = $('outvol');
try { const v = localStorage.getItem('songSpectraVolume'); v !== null && isFinite(+v) && (outSlider.value = v); } catch (e) {}
outGain.gain.value = (+outSlider.value)**2; // (squared: the slider's travel is closer to loudness)
outSlider.addEventListener('input', () =>
{
    outGain.gain.setTargetAtTime((+outSlider.value)**2, context.currentTime, .02);
    try { localStorage.setItem('songSpectraVolume', outSlider.value); } catch (e) {}
});
analyser.connect(outGain);
outGain.connect(context.destination);

let history = [], kinds = [], ways = [], at = -1; // every song so far, how each came ('new' or 'keep'), which section went
                                  // where if they moved (arrangeBy), and which one is showing
let song, view, layout;           // the song showing, as made and as validated (the page shows
                                  // only the validated one: a file can hold anything), and its layout
let heard;                        // the song as heard and exported: view once through, its loop
                                  // played as many more times as fit when Extend is on, then its outro (songUnroll);
                                  // layout is this one's
let music, baking, bakeStarted;   // the song playing (or to play), and a bake in progress
let baked;                        // the sound of the song last baked, to know a change it cannot hear
let playing = false, playFrom = 0;
// the section picked on the timeline (its place in the song's order), whether the loop is gone round, and how many beats on the song showing has the place
// that sounds now (its sections moved, the song before them still playing)
let picked = null, goingRound = false, shifted = 0;
let note = '';                    // a message about the song showing, kept when its bake reports
const renders = new Map;          // note renders kept between bakes (bake.js)
(navigator.deviceMemory || 8) >= 4 && (renders.keep_ = 4e7); // (overnight 23: every note of a song with a piano, 160 MB at most, forgotten
                                  // with the song. With less, a filter moved on one part made the part's notes again, ten seconds)
const stems = new Map;            // each instrument's finished track, kept between bakes (bake.js, overnight 4)
stems.keep_ = 1.2e8;              // (overnight 11: room for every track of a four-minute song of ten parts, 480 MB at
                                  // most: a mute is heard at once only from tracks at hand)
// (overnight 12: a new song, from Randomize, a style change or a file, forgets the tracks kept for the songs before:
// they were kept up to the cap, 480 MB in a tab after a few Randomizes. Undo back to one bakes it again)
const forgetStems = () => (stems.clear(), stems.size_ = 0, renders.clear(), renders.size_ = 0);
// MUTE AND SOLO (overnight 10, Q6): a row's label in the pattern grid. Click mutes or unmutes it;
// shift-click solos it (every other row muted); shift-click on the soloed row un-mutes everything.
// Heard (and exported) only, the song keeps its volumes. (Overnight 11, Task 6: FAST.) A muted row is left
// out of what is heard and of nothing else (bake.js SILENCE: a muted kick still pumps the bass), so the rest
// is exactly the whole song's, through the same master. A mute is heard at once wherever the song is playing:
// a few seconds from the place are mixed from the kept tracks and mastered first (playback.js A WINDOW, a
// tenth of a second or two) and take over there, without a restart; the whole song bakes behind them (from
// the kept tracks: only the mix and the master run, a few seconds) and takes over when it is done.
// Cleared by Randomize and by loading a file. A row is known by its part (rowId: the style's row name;
// a song not made here, its instrument and place), so a song that comes back on undo or redo keeps the
// state of the rows it has, and drops the rest (overnight 11, #8: a solo or mute was kept by the row's
// first instrument, and landed on another part of a song in another style)
let muted = new Set, soloed = null; // (row ids)
const rowId = (s, [name, group]) => made(s) ? s.edit.style + '|' + name : '|' + name + '|' + group.join();
const isMutedRow = (s, row) => { const id = rowId(s, row); return soloed !== null ? id != soloed : muted.has(id); };
const isMuted = (k, s = view) => { const row = rowsOf(s).find(r => r[1][0] == k); return !!row && isMutedRow(s, row); };
// the instruments left out of what is heard: every one of a muted row (bake.js SILENCE)
const silenced = (s = view) => rowsOf(s).filter(row => isMutedRow(s, row)).flatMap(row => row[1]);
// the mute and solo of rows a song does not have are let go (and with a solo gone, every mute)
function muteFor(s)
{
    const ids = new Set(rowsOf(s).map(r => rowId(s, r)));
    soloed !== null && !ids.has(soloed) && (soloed = null, muted = new Set);
    muted = new Set([...muted].filter(id => ids.has(id)));
}

const current = () => history[at];
// the Loops box: 0 plays the song once through, each more plays its loop once more
const loopCount = () => $('loops').checked ? songLimits.order : 0;  // as many as fit: songUnroll stops at the length cap
// what Extend added: whole times round the loop, then the sections of its end played again
const extended = () =>
{
    const added = heard.loopEnd - view.loopEnd, body = view.loopEnd - view.loop, part = added % body;
    return { loops: Math.floor(added/body), again: heard.order.slice(heard.loopEnd - part, heard.loopEnd).map(s => heard.sections[s].name) };
};
const extendedText = () =>
{
    const { loops, again } = extended();
    return [loops && `the loop plays ${loops + 1} times`, again.length && `${again.join(' ')} again before the outro`].filter(Boolean).join(', then ')
        || 'no room: the song is already near five minutes';
};

// text from a song file, made safe to put in the page's HTML
const esc = text => String(text).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const clone = x => JSON.parse(JSON.stringify(x));
const made = s => !!(s && s.edit && musicStyleNamed(s.edit.style) && s.edit.draws && s.edit.draws.studio);

///////////////////////////////////////////////////////////////////////////////
// changes

// show a new song and keep it for undo; message: something to say about it; kind: 'new'
// (from the top, at once) or 'keep' (the place kept)
function commit(next, message = '', kind = 'keep')
{
    // (a slower tempo may take a long arrangement past the limit: generate.js musicArranged leaves some of its sections out there)
    const mine = made(next) && next.edit.draws.arrange, cut = mine ? mine.order.length - next.order.length : 0;
    note = cut > 0 ? (message ? message + '; ' : '') + `at this tempo your arrangement is over five minutes: ${cut > 1 ? cut + ' of its sections are' : 'one of its sections is'} left out (a faster tempo brings ${cut > 1 ? 'them' : 'it'} back)` : message;
    kind == 'new' && (picked = null);
    history = history.slice(0, at + 1);
    kinds = kinds.slice(0, at + 1);
    ways = ways.slice(0, at + 1);
    history.push(next);
    kinds.push(kind);
    ways.push(arranging.ids);
    history.length > 200 && (history.shift(), kinds.shift(), ways.shift());
    at = history.length - 1;
    show(next, kind, ways[at]);
}

// run a generator verb on the song showing; a song not made here says why it cannot. (The palette heard is
// kept through it, THE PALETTE below, but for a verb that sets it: sound false)
function change(verb, kind = 'keep', sound = true)
{
    try
    {
        const was = current(), next = verb(was), own = s => made(s) && s.edit.draws.arrange;
        // (the same song still: a tempo far from the one before may give it other sections)
        commit(sound ? keepSound(was, next) : next, own(was) && !own(next) && ownSong(was) == ownSong(next) && sound ? 'your own arrangement is gone: this change made other sections (Undo brings it back)' : '', kind);
    }
    catch (e)
    {
        status(e.message, true);
    }
}

// the settings the person has pinned
const pinned = () => made(song) ? clone(song.edit.pinned) : {};

// THE PALETTE (overnight 11, Task 6b): the style's next palette (its library's), round to the first, and
// nothing else: the song is built again with it, as the generator draws one (its sounds, their filters' moves, and its
// master EQ), and only those are taken. The notes stay as they are, note for note: the parts' patterns and sections, and what
// of an instrument places its notes (octave, tune, lag, vary, pedal), since a build with another palette may
// register a line or play a chord sound's own rhythm differently.
// (Overnight 11's review: the draws keep the palette the notes were built with, and the palette heard is the
// edit's own, edit.sound. The draws had taken the new palette, so the next verb, which builds the whole song again
// from the draws (a volume, a knob's dice, a Euclid dial, the tempo, a reroll), moved the notes of parts nobody
// touched in most songs. Now every verb builds the notes as before the palette, and the palette heard is put on
// what it built, the same way: keepSound.)
const paletteKeeps = ['octave', 'tune', 'lag', 'vary', 'pedalGroup'];
const palettesOf = s => made(s) ? styleOf(s).palettes : [];
// a verb's song (next, from was): the palette was heard in, if it is the same song in another state (its style and
// its variation's seed: a new song draws a new one), on what the verb built
const keepSound = (was, next) => made(was) && was.edit.sound && made(next) && next !== was && next.edit.style == was.edit.style &&
    next.edit.draws.variationSeed == was.edit.draws.variationSeed ? withSound(next, was.edit.sound) : next;
// a song (made here) in a palette of its style's (name): built again with that palette, its sounds and master taken
// (the palette the draws hold: the song as they build it, edit.sound let go)
function withSound(s, name)
{
    const style = styleOf(s), pal = palettesOf(s).find(p => p.name == name), draws = clone(s.edit.draws);
    if (!pal)
        return s;
    draws.palette = pal.name;
    const built = musicBuild(style, draws, clone(s.edit.pinned)), next = clone(s);
    next.instruments = s.instruments.map((old, i) =>
    {
        const fresh = built.instruments[i];
        if (!fresh || old.type == 'none' || fresh.type == 'none')
            return clone(old);
        const inst = clone(fresh);
        for (const k of paletteKeeps)
            k in old ? inst[k] = old[k] : delete inst[k];
        return inst;
    });
    next.sections = clone(musicSoundSections(s.sections, built.sections));
    next.master = clone(built.master);
    next.edit = { ...next.edit, palette: pal.name };
    pal.name == s.edit.draws.palette ? delete next.edit.sound : next.edit.sound = pal.name;
    return next;
}

// the choices of each style's last twelve songs, so its next one brings another tune, other chords, sounds, form and opening
// (generateFresh). Every song the page shows counts, one that the next press replaced at once too, and one that another
// button made of it (a new arrangement, other drums, an undo), as it is when the next is asked for
const heardDraws = {};
function remember(s)
{
    if (!made(s))
        return;
    const past = heardDraws[s.edit.style] = heardDraws[s.edit.style] || [], last = past[past.length - 1], draws = s.edit.draws;
    // (the same layers as the last: the song it already holds)
    if (last && Object.keys(draws).every(k => typeof draws[k] != 'string' || draws[k] == last[k]))
        return;
    past.push(clone(draws)), past.length > 12 && past.shift();
}
function randomize()
{
    muted = new Set, soloed = null;
    forgetStems();
    change(() =>
    {
        remember(song);
        const style = $('style').value, next = generateFresh(style, pinned(), heardDraws[style] || []);
        remember(next);
        return ownCarry(next);
    }, 'new');
}

// new knobs for an instrument (both of the lead's voices)
function setKnobs(index, knobs)
{
    // (a song made here is edited as it is; one from elsewhere as validated, so every
    // instrument is there to take the knobs)
    const next = clone(made(song) ? song : view), group = (rowsOf(view).find(p => p[1][0] == index) || [0, [index]])[1];
    if (ownOf(index)) // (a sound of the person's own keeps its own knobs)
        return ownKept[index] && (ownKept[index].knobs = knobs.slice()), ownChange(s => group.reduce((t, g) => setOwn(t, g, { knobs }), s));
    for (const i of group)
        next.instruments[i] && (next.instruments[i].knobs = knobs.slice());
    made(next) && (next.edit.draws.knobs[index] = knobs.slice());
    commit(next);
}

///////////////////////////////////////////////////////////////////////////////
// baking and playing

// show a song: the page at once, the sound as soon as it can play. ids, back: its sections have moved (bench-logic.js benchPlaceMoved)
function show(next, kind = 'keep', ids, back)
{
    zzfxmStop();
    const was = view, once = !was || heard.order.length == was.order.length;
    try
    {
        const shown = songValidate(next);
        heard = songValidate(songUnroll(shown, loopCount(), $('loops').checked));
        view = shown;
        muteFor(view);
        // (the synthesized measured piano by default, 2026-11-27; the sampled upright when 'Real piano
        // samples' is ticked; heard and exported only, the song keeps 'piano')
        $('realpiano').checked || heard.instruments.forEach(i => i.type == 'piano' && (i.type = 'mpiano', delete i.pack));
        layout = songLayout(heard);
        song = next;
        // (with Extend on, a section has more than one place: the place stays)
        if (playing && music && music.playing)
            shifted = benchShift({ beat: music.position, shifted, playing: music.forView, was, next: view, ids: once && heard.order.length == view.order.length ? ids : undefined, back });
    }
    catch (e)
    {
        return status(e.message, true);
    }
    wantPacks(view); // (overnight 4: a sampled instrument's pack, fetched the first time a song needs it)
    const hue = [...(view.name || 'song')].reduce((h, c) => h*31 + c.charCodeAt(0) & 0xffff, 7)%360;
    document.documentElement.style.setProperty('--hue', hue);
    showSong();
    bakeHeard(kind);
}

// THE SAMPLE PACKS a song needs, asked for the first time one does. A song baked before its packs are here plays their stand-ins (playback.js THE VOICES),
// so whenever a pack comes, whichever song it was asked for, the song showing is baked again if it plays on it and was baked without it
const wantPacks = s => musicWantPacks(s).forEach(load => load.then(() => packCame(), () => packCame()));
// the packs still on their way for a song
const packsPending = s => [...new Set(s.instruments.map(x => { const type = instrumentType(x.type); return type && type.sampled && (x.pack || type.sampled); }))]
    .filter(id => id && !musicPackRegistry.has(id)).map(id => musicPackLoads.get(id)).filter(Boolean);
// whether a load of the song showing was made without a pack that is here now, for a part that has a note to play
function packsMissed(load)
{
    const context = musicRenderContext();
    return !!load && heard.instruments.some((x, i) => instrumentVoiceMode(x, context) != load.voiceModes[i] && layout.notes.some(n => n.inst == i));
}
// (packs asked for together come together: one bake for them all. But a slow one, or one that never comes, is not waited for long)
const packsWait = 2000;
let packTimer = 0;
function packCame(waited)
{
    if (heard)
        showFacts();
    if (!heard || bakeWrong() || !packsMissed(baking || music)) // (one that could not be made is tried again only when asked)
        return;
    if (!waited && packsPending(heard).length)
        return packTimer ||= setTimeout(() => (packTimer = 0, packCame(true)), packsWait);
    clearTimeout(packTimer), packTimer = 0;
    baked = undefined; // (the same notes: baked again all the same, the place kept)
    bakeHeard('keep', bakedNotes);
}

// bake what is heard (the song showing, less what is muted) and play it, from the top or the place now (kind,
// as show's); notes: what is heard as text, if it is known (a mute: the song last baked's)
// (the notes and the voices of a song, apart from how they are mixed and filtered)
const soundsOf = s => JSON.stringify([s.patterns, s.order, s.bpm, s.key, s.scale, s.sections.map(({ auto, ...x }) => x), s.instruments.map(x => [x.type, x.knobs, x.octave, x.tune, x.glide, x.voiceRev, x.pack])]);
let bakedSounds; // (the last baked song's)
let bakedNotes; // (the song last baked, without what was muted: a change to the mute alone is heard at once)
// (the song showing could not be made, and nothing has been baked since)
const bakeWrong = () => !!music && !baking && baked === undefined;
let mixed;      // the last whole bake's mix before the master, what it left silent and its song (bakedNotes): a
                // mute's window starts from it (bake.js A WINDOW FROM A MIX)
function bakeHeard(kind = 'keep', notes = JSON.stringify({ ...heard, edit: undefined, name: undefined }))
{
    // a change the sound cannot hear (a pin, say) leaves the bake as it is
    const silence = silenced(), sound = notes + '|' + silence;
    if (sound == baked && music)
    {
        (baking || music).forView = view; // (the same sound: the load serves this view too)
        (baking || music).forLayout = layout;
        showFacts();
        return status(note || 'nothing to hear changed');
    }
    // (only the mute changed, the song playing: a window from the place first. Not a bake asked for again, baked
    // undefined: a sample pack has come, and the tracks and the mix kept are of the voices before it)
    // (overnight 23: a change of volume, filter or movement too, whose notes and voices are at hand: only the tracks it touches are made again. And any other
    // change far into the song, where a preview from the top is not worth its time)
    const same = notes == bakedNotes, played = soundsOf(heard), late = music && music.playing && music.position > .35*layout.length/layout.beatSamples,
        windowed = kind == 'keep' && baked !== undefined && (same || played == bakedSounds || late || arranging) && !!music && music.playing;
    const before = bakedSounds;
    bakedSounds = played;
    baked === undefined && (mixed = undefined);
    baked = sound, bakedNotes = notes;

    // where the new song plays from: the top, or the place now (and as the song goes on). (A song ringing out past its
    // end, a mute or an edit clicked there: the place is there, in the ring-out, not round to the top; once it has rung out, it has ended,
    // and a play starts from the top. Overnight 11's final review: a mute clicked in the ring-out baked a window at
    // the top, which could not play from the ring-out: the song stopped, silence for the whole bake, then the
    // ring-out again from its start)
    const old = music, lay = layout, beats = lay.length/lay.beatSamples,
        placeOf = fallback =>
        {
            const at = old && old.playing ? old.position + shifted : fallback;
            return kind == 'new' ? 0 : at >= beats ? (old && old.playing ? at : 0) : at % beats;
        },
        here = placeOf(playFrom), place = () => placeOf(here),
        secondsOf = beat => beat*lay.beatSamples/musicRate,
        // a preview reaching the place, if that is not far in (else the whole bake is sooner); a window, anywhere but
        // the ring-out (none reaches it: the whole song takes over there, where the ring-out is then, if it is still
        // ringing)
        quick = here < beats && (windowed || secondsOf(here) < .35*lay.length/musicRate);
    // a bake still going is not wanted now. What it plays, if it plays (its preview, or a mute's window), plays on
    // until this one takes over from it, as from any song playing. (Overnight 11's review: it was stopped, so a second
    // mute while the first one's window played fell silent and then restarted from the first one's place, and a
    // third in that gap was silent until the whole bake was done)
    baking && baking.cancel(baking == music && music.playing && kind != 'new');
    bakeStarted = performance.now();
    status((note ? note + ' · ' : '') + 'baking…');

    // the new song takes over from the old where the old is now (once): crossfaded there, a moment ahead
    // (playback.js FROM ANOTHER LOAD); a new song, or one with nothing sounding, starts as from a play
    let m;
    const takeOver = () =>
    {
        if (m != baking || music == m)
            return;
        // (the old song played to its end a moment ago, before the page's tick saw it: it has ended, as the tick stops it)
        kind != 'new' && old && old.ended && playing && stop();
        const beat = place(), follow = playing && kind != 'new' && old && old.playing;
        follow || old && old.stop();
        music = m;
        playFrom = beat;
        goRound();
        try
        {
            playing && m.play(beat, follow ? old : null, shifted);
        }
        catch (e) // (no memory for its sound: what was playing, if it can, plays on)
        {
            follow && (music = old);
            return bakeFailed(e);
        }
        shifted = 0;
    };
    const load = { ending: true, context, destination: master, renders, stems, silence, quick, quickBeat: here, window: windowed && (same || played == before ? true : 9), laid: { song: heard, layout },
        keepMix: true, mix: windowed && mixed && mixed.notes == notes ? mixed : undefined,
        // (the preview takes over only if it reaches well past the place: a window, which a longer one follows, past
        // where it can play from)
        onpreview: () => playing && secondsOf(place()) >= m.previewFrom && secondsOf(place()) < m.preview - (windowed ? 1 : 1.5) && takeOver(),
        onready: () =>
        {
            if (m != baking)
                return;
            takeOver();
            if (m != baking) // (it could not)
                return;
            baking = 0;
            mixed = { mix: m.mix, silence: m.silence, notes };
            status((note ? note + ' · ' : '') + `baked in ${((performance.now() - bakeStarted)/1e3).toFixed(1)} s` + (m.dropped ? ` · too much for one bake: ${m.dropped} notes left out` : ''));
            showFacts();
        },
        onerror: e => m == baking && bakeFailed(e) };
    try
    {
        m = musicLoad(heard, load);
    }
    catch (e)
    {
        kind == 'new' && old && old.stop();
        return bakeFailed(e);
    }
    baking = m;
    m.forView = view;
    m.forLayout = layout;
    showFacts(); // (at once: the voices this bake renders with are known before it ends)

    // a new song (or nothing sounding): the old one stops now, and this one plays as soon
    // as it can
    if (kind == 'new' || !old || !old.playing)
        takeOver();
}

// a bake, or a song about to play, failed: no memory for it, most likely. Said, and nothing of it is kept, so that the same song asked for again, or Play,
// tries again, with the room the tracks kept took. (What is playing, the song before it or its own opening, plays to its end: tick)
function bakeFailed(e)
{
    baking && baking.cancel(true);
    baking = 0;
    baked = bakedNotes = bakedSounds = mixed = undefined;
    forgetStems();
    status(`this song could not be made: ${e.message}. Press Play to try again`, true);
    showFacts();
}

function play(beat = 0)
{
    zzfxmStop();
    playing = true;
    playFrom = beat;
    context.resume();
    if (bakeWrong()) // (the song showing is not made: again, from there)
    {
        music && music.stop();
        bakeHeard();
        return showPlay();
    }
    // (a song still baking starts when it can: on its preview, or when it is baked)
    baking && music != baking && (music && music.stop(), music = baking);
    shifted = 0;
    goRound();
    try
    {
        music && music.play(beat);
    }
    catch (e)
    {
        playing = false;
        bakeFailed(e);
    }
    showPlay();
}

function stop()
{
    playing = false;
    playFrom = shifted = 0;
    music && music.stop();
    showPlay();
}

const toggle = () => playing ? stop() : play(music && music.playing ? music.position : 0);

///////////////////////////////////////////////////////////////////////////////
// the page

function status(text, error)
{
    $('status').textContent = text;
    $('status').classList.toggle('error', !!error);
}

const seconds = s => `${s/60|0}:${String(s%60|0).padStart(2, '0')}`;

function showSong()
{
    $('name').textContent = view.name || 'untitled';
    const isMade = made(view), pins = isMade ? view.edit.pinned : {};
    for (const b of document.querySelectorAll('[data-reroll], #rearrange, #mutate'))
    {
        b.disabled = !isMade;
        b.dataset.tip ??= b.title; // (its own, from the page)
        b.title = isMade ? b.dataset.tip : 'This song was not made here: Randomize makes one that can be changed';
        b.hidden = isMade && b.dataset.reroll && !styleOf(view).parts[b.dataset.reroll];
    }
    isMade && ($('style').value = view.edit.style);

    $('bpm').value = Math.round(view.bpm*10)/10;
    $('key').value = (view.key%12 + 12)%12;
    const scaleName = musicScaleOf(view.scale || []);
    $('scale').value = scaleName || '';
    for (const p of document.querySelectorAll('.pin'))
        p.classList.toggle('on', pins[p.dataset.pin] != undefined), p.setAttribute('aria-pressed', pins[p.dataset.pin] != undefined);
    for (const id of ['bpm', 'key', 'scale'])
        $(id).disabled = !isMade;
    // (the sets of sounds of the song's style, the one it is heard on chosen)
    const worn = view.edit && view.edit.palette, sound = worn && (typeof worn == 'string' ? worn : worn.name || worn.id), sets = palettesOf(view).map(p => p.name);
    $('sounds').innerHTML = (sets.length ? sets : [sound || '']).map(n => `<option${n == sound ? ' selected' : ''}>${esc(n)}</option>`).join('');
    $('sounds').disabled = sets.length < 2;

    // (a piano, and a band played on keys alone, has no filters to open)
    const moves = isMade && view.edit.moves, keys = 'This song is played on keys alone: it has no filters to open and close';
    for (const [key, can, lit] of [['move', moves, pins.move ?? 1], ['space', isMade, pins.space ?? 1], ['swing', isMade, musicSwingLit(view)], ['pump', isMade && view.edit.pumps, musicPumpLit(view)]])
        for (const b of document.querySelectorAll(`[data-${key}]`))
            b.disabled = !can, b.classList.toggle('on', !!can && +b.dataset[key] == lit), b.setAttribute('aria-pressed', !!can && +b.dataset[key] == lit);
    $('move').title = moves ? 'How far the filters open and close through the song. The notes stay the same; the next songs keep it too' : isMade ? keys : '';
    const pumps = isMade && view.edit.pumps;
    $('pump').title = pumps ? 'The kick pushes the band down and it swells back, with a soft pad in the choruses. Some songs have it by themselves' : isMade ? studioLibrary[view.edit.style].pump ? 'This song has no kick drum to pump on' : `${styleOf(view).name} songs do not pump` : '';
    document.querySelector('[data-pin=pump]').disabled = !pumps && pins.pump == undefined; // (one kept from another style can be let go)
    $('movement').disabled = !moves;
    $('movement').title = moves ? 'The same song, its filters opening and closing in another way' : isMade ? keys : '';
    $('undo').disabled = at <= 0;
    $('redo').disabled = at >= history.length - 1;

    // the timeline: a block a section, the loop over it (Extend's times round again are only shown)
    picked = picked === null ? null : Math.min(picked, view.order.length - 1);
    const total = layout.length;
    $('timeline').querySelectorAll('.sec').forEach(e => e.remove());
    $('timeline').insertAdjacentHTML('afterbegin', layout.sections.map((s, i) =>
    {
        const section = view.sections[s.section], bars = +((s.end - s.start)/(layout.stepSamples*layout.barSteps)).toFixed(2);
        return `<div class="sec k-${esc(section.name)}${placeIn(i) === null ? ' again' : placeIn(i) === picked ? ' picked' : ''}" data-at=${s.start}${placeIn(i) === null ? '' : ` id=sec${placeIn(i)} data-place=${placeIn(i)} role=option aria-selected=${placeIn(i) === picked}`} style="left:${s.start/total*100}%;width:${(s.end - s.start)/total*100}%">${esc(section.name || 'section ' + (i + 1))}<small>${bars} bars</small></div>`;
    }).join(''));
    $('length').textContent = `${seconds(total/musicRate)} · ${view.bpm} bpm · ${musicKeyName(view.key)} ${musicScaleNames[scaleName] || 'own scale'}`;

    showArrange();
    showInstruments();
    showGrid(-1);
    showFacts();
    $('json').textContent = JSON.stringify(song);
}

function showFacts()
{
    const size = JSON.stringify(song).length, packNote = x => { const id = x.pack || instrumentType(x.type).sampled; return musicPackRegistry.has(id) ? 'ready' : musicPackLoads.has(id) ? 'loading' : 'unavailable'; };
    const facts = [['Song file', `${(size/1024).toFixed(1)} KB`], ['Notes', layout.notes.length],
        ['Length', seconds(layout.length/musicRate)], ['Loops from', (view.sections[view.order[view.loop]].name || 'the top') + (view.loopEnd < view.order.length ? `, then the outro (${view.order.slice(view.loopEnd).map(s => view.sections[s].name).join(' ')})` : ', no outro')], ...($('loops').checked ? [['Extended', extendedText()]] : [])];
    // (a song made here says which of its style's layers it is made of)
    if (made(view))
    {
        const L = studioResolve(studioLibrary[view.edit.style], view.edit.draws);
        facts.push(['Chords', L.loop.chords.join(' ')], ['Tune', { cell: 'a short figure that comes back', groove: 'no tune, the groove leads', bones: 'a tune with room around it' }[L.hook.strategy]],
            ['Layers', [L.hook, L.pocket, L.bass, L.comp, L.arp].map(x => x.id.replace(/^[a-z]+-/, '')).join(' ')], ['Sections', view.order.map(i => view.sections[i].name + ' ' + view.sections[i].bars).join(', ')]);
    }
    // what the instruments render with (Pass 3), from the bake showing
    // (only a load made for the song showing: just after a change, the playing one is the old song)
    const load = [baking, music].find(x => x && x.forView === view), modes = load && load.voiceModes;
    if (modes)
    {
        const kinds = new Set(modes.map((m, i) => view.instruments[i].type == 'none' || !layout.notes.some(n => n.inst == i) ? '' :
            m.startsWith('sampled:') ? `sampled (${m.slice(8).split('@')[0]})` :
            m == 'dsp' ? view.instruments[i].type == 'piano' && !$('realpiano').checked ? 'synth piano' : (instrumentType(view.instruments[i].type) || {}).sampled ? `DSP fallback (samples ${packNote(view.instruments[i])})` : 'revised voices' :
            'first-revision voices').filter(Boolean));
        facts.push(['Voices', [...kinds].join(', ')]);
    }
    // (every value escaped: the choices a file carries are text from anywhere)
    $('facts').innerHTML = facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
}

// the instruments: a card a part, three knobs each
// (cardKeyed: they are worked from the keyboard, so a control keeps the focus when its card is drawn again. After a mouse, Space plays)
let cardKeyed = false;
$('insts').addEventListener('pointerdown', () => cardKeyed = false), $('insts').addEventListener('keydown', () => cardKeyed = true);
function showInstruments()
{
    const sounding = new Set(layout.notes.map(n => n.inst)), on = cardKeyed && $('insts').contains(document.activeElement) && document.activeElement,
        same = on && [...on.attributes].filter(a => a.name.startsWith('data-')).map(a => `[${a.name}="${a.value}"]`).join('');
    $('insts').innerHTML = rowsOf(view).map(([name, group, colour]) =>
    {
        const i = group[0], inst = view.instruments[i];
        if (!inst)
            return '';
        const type = instrumentTypes[inst.type] || {}, names = type.knobNames || [], mine = ownOf(i);
        return `<div class="inst${group.some(g => sounding.has(g)) ? '' : ' idle'}" style="--c:${colour}">
            <header><div><h3>${esc(name)}</h3><small>${mine ? `<span class=file title="${esc(mine.name)}">${esc(mine.name)}</span>` : esc(inst.type)}${group.some(g => sounding.has(g)) ? '' : ' · not playing in this song'}</small></div>
            <div class=tools><button data-audition=${i} title="Hear this sound alone, dry" aria-label="Audition ${esc(name)}">▶ Audition</button>${mine ? '' : `<button data-dice=${i} title="A new sound" aria-label="A new ${esc(name)} sound">🎲</button>`}</div></header>
            ${names.map((n, k) => `<label class=knob>${n}<input type=range min=0 max=1 step=.01 value=${inst.knobs[k] ?? .5} data-knob=${i} data-k=${k}><output>${(inst.knobs[k] ?? .5).toFixed(2)}</output></label>`).join('')}
            <label class="knob vol">volume<input type=range min=0 max=2 step=.05 value=${inst.vol} data-vol=${i}><output>${inst.vol.toFixed(2)}</output></label>
            ${filterRow(i, inst)}
            ${euclidDial(name)}
            ${ownRow(i, inst, mine)}
        </div>`;
    }).join('');
    const again = same ? $('insts').querySelectorAll(same) : [];
    again.length == 1 && again[0].focus({ preventScroll: true });
}

// an instrument's own filter: a slider from much darker to as bright as its sound goes well (a tune's no brighter than it was
// made), and for a part whose filter moves in this song, a box to keep it still. Not for drums, nor a song not made here
const filterText = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
function filterRow(i, inst)
{
    if (!made(view) || (instrumentTypes[inst.type] || {}).drum)
        return '';
    const set = (view.edit.draws.filter || {})[i] || {}, value = Math.round(Math.max(-1, Math.min(1, +set.offset || 0))*100), tune = (styleOf(view).partInstruments.melody || []).includes(i),
        open = value <= 0 && (inst.cutoff ?? 1)/(1 + .65*value/100) > .995; // (made with no filter: there is nothing to open)
    const moves = set.still || (inst.move || []).some(w => w.param == 'cutoff') || view.sections.some(s => (s.auto || []).some(a => a.inst == i && a.param == 'cutoff'));
    return `<label class="knob filt" title="Left: darker. Right: brighter, where the sound has room for it. 0 is as it was made">filter<input type=range min=-100 max=${tune || open ? 0 : 100} step=5 value=${value} data-filter=${i}><output>${filterText(value)}</output></label>
            ${moves ? `<label class=moving title="Its filter opens and closes through the song. Off: it stays open">filter moves<input type=checkbox data-moving=${i}${set.still ? '' : ' checked'}></label>` : ''}`;
}

// YOUR OWN SOUNDS (overnight 24): a recording, or a sound out of a MOD or an XM (modules.js), in place of a part's own voice (own.js; generate.js setOwn).
// Files stay in this tab: read here, sent nowhere. Every one used is kept as long as the tab, since Undo may bring back a song that plays it; when there
// is no more room a new one is refused.
const ownSounds = new Map;        // by its mark (a song's draws.own names it): { name, sound, loop, drum, pack }
const ownKept = {};               // by a row's first instrument: { pack, knobs }, for the next songs too
let ownFor = null, ownModule = null; // the instrument a file is being picked for; the last module opened: { name, title, sounds }
const ownOf = (i, s = view) => made(s) && s.edit.draws.own && s.edit.draws.own[i] && ownSounds.get(s.edit.draws.own[i].pack);
const ownRowOf = (i, s = view) => rowsOf(s).find(r => r[1][0] == i);

// a card's last lines
function ownRow(i, inst, mine)
{
    if (!made(view))
        return '';
    if (!mine)
        return `<div class=own><button data-ownpick=${i} title="A WAV, MP3, OGG, MOD or XM file; or drop one here. It stays in this tab: nothing is uploaded">Use my own sound</button></div>`;
    const can = !mine.drum && ownCanLoop(mine.sound), tune = Math.round(((inst.knobs[3] ?? .5) - .5)*4800)/100;
    return `<div class="own on"><label class=knob title="Semitones up or down; 0.1 is a tenth of one">tuning<input type=number min=-24 max=24 step=any value=${tune} data-owntune=${i}></label>
        ${mine.drum ? '' : `<label class=moving title="${can ? 'The sound goes round for as long as a note is held. Off: it plays once' : 'It is too short to go round'}">loop while held<input type=checkbox data-ownloop=${i}${mine.loop ? ' checked' : ''}${can ? '' : ' disabled'}></label>`}
        <label class=moving title="The next songs play this part with it too">keep for new songs<input type=checkbox data-ownkeep=${i}${ownKept[i] ? ' checked' : ''}></label>
        <div class=two><button data-ownpick=${i}>Another sound</button><button data-ownback=${i}>Back to ours</button></div></div>`;
}

// a sound made ready for a part: tuned, its loop laid out, given to the player. Throws in plain words
function ownReady(name, sound, { loop, drum })
{
    const pack = ownPack(sound, { loop, drum });
    if (!ownSounds.has(pack.id))
    {
        const kept = [...ownSounds.values()].reduce((sum, s) => sum + s.pack.bytes, 0);
        if (kept + pack.bytes > ownMaxBytes)
            throw new Error('there is no more room for sounds of your own in this tab: use a shorter one, or start afresh by reloading the page');
        musicRegisterOwn(pack);
        ownSounds.set(pack.id, { name, sound, loop, drum, pack });
    }
    return ownSounds.get(pack.id);
}

// a song with a sound on a row, each of its instruments as loud as the voice it takes the place of (one note of it, dry, measured)
function ownPut(s, group, id, knobs)
{
    for (const i of group)
    {
        if (!s.instruments[i] || s.instruments[i].type == 'none')
            continue;
        // (in the sounds heard, which may be others than the song was drawn with)
        const plain = songValidate(keepSound(s, setOwn(s, i, null))), next = keepSound(s, setOwn(s, i, { pack: id, trim: 1, ...(knobs ? { knobs } : {}) })), pitches = songLayout(plain).notes.filter(n => n.inst == i).map(n => n.pitch).sort((a, b) => a - b),
            pitch = pitches[pitches.length >> 1] || 0, drum = instrumentInfo(plain.instruments[i]).drum, loud = t => zzfxmMeasure(zzfxmDry(t, i, drum ? t.instruments[i].tune : pitch, .5)).loud, was = loud(plain), now = loud(songValidate(next));
        s = keepSound(next, setOwn(next, i, { trim: was > 1e-5 && now > 1e-5 ? was/now : 1 }));
    }
    return s;
}
// other sounds for the rest of the song: the person's own made as loud as the voices they now stand for
const ownAgain = s => made(s) && s.edit.draws.own ? rowsOf(s).reduce((t, row) => ownOf(row[1][0], t) ? ownPut(t, row[1], t.edit.draws.own[row[1][0]].pack) : t, s) : s;

// a change of a part's own sound, or of what is said of it
function ownChange(verb, say = '')
{
    try { const was = current(); commit(keepSound(was, verb(was)), say); return true; }
    catch (e) { status(e.message, true); }
}
const ownNote = pitch => { const n = Math.round(pitch) + 57; return ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][n%12] + (Math.floor(n/12) - 1); };
// (a song is known by its style and its seed: a change of it is still the same song)
const ownSong = s => made(s) ? s.edit.style + s.edit.draws.variationSeed : '';
function ownUse(i, name, sound)
{
    const row = ownRowOf(i);
    if (!row)
        return;
    status(`getting ${name} ready…`);
    afterPaint(() =>
    {
        try
        {
            const drum = !!instrumentInfo(view.instruments[i]).drum, mine = ownReady(name, sound, { drum, loop: !drum && ownHasLoop(sound) }), pitch = mine.pack.pitch;
            const knobs = drum ? [0, 1, 0, .5] : [0, .3, 0, .5];
            ownKept[i] && (ownKept[i] = { pack: mine.pack.id, knobs });
            ownChange(s => ownPut(s, row[1], mine.pack.id, knobs), `${row[0]} plays ${name}${drum ? '' : pitch === null ? sound.zones.length > 1 || sound.module ? ', tuned as its file says' : ': no clear note was heard in it, so set its tuning by ear' : ', tuned by the ' + ownNote(pitch) + ' heard in it'}${ownIsCut(sound) ? `. It is long: only its first ${ownMaxSeconds} seconds are used` : ''}. It stays in this tab; what you may do with it is up to its own licence`);
        }
        catch (e) { status(`${name}: ${e.message}`, true); }
    });
}
// the sounds kept for new songs, on one just made
function ownCarry(s)
{
    for (const i in ownKept)
    {
        const row = ownRowOf(i, s);
        try { row && !!instrumentInfo(s.instruments[i]).drum == !!ownSounds.get(ownKept[i].pack).drum && (s = ownPut(s, row[1], ownKept[i].pack, ownKept[i].knobs)); } catch (e) {}
    }
    return s;
}

// how long a sound file is, from its first bytes (seconds; null: not told), so that a whole album is not decoded to be refused
const ownLength = file => new Promise(done =>
{
    const a = new Audio, url = URL.createObjectURL(file), end = v => { clearTimeout(timer), a.onloadedmetadata = a.onerror = null, a.removeAttribute('src'), URL.revokeObjectURL(url), done(v); }, timer = setTimeout(() => end(null), 3000);
    a.preload = 'metadata', a.onloadedmetadata = () => end(isFinite(a.duration) ? a.duration : null), a.onerror = () => end(null), a.src = url;
});
// a file for an instrument's part: a module opens its list, a recording is used at once
async function ownTake(file, i)
{
    try
    {
        if (!made(song))
            throw new Error('this song was not made here');
        const mine = ownSong(song), still = () => { if (ownSong(song) != mine || !ownRowOf(i)) throw new Error('another song came while it was being read: add it again'); };
        if (file.size > 32*1024*1024)
            throw new Error('it is too big: 32 MB at most');
        status(`reading ${file.name}…`);
        const bytes = new Uint8Array(await file.arrayBuffer()), module = moduleSounds(bytes);
        if (module)
        {
            if (!module.sounds.length)
                throw new Error('there are no sounds in it that can be read');
            module.sounds.forEach(s => s.module = true);
            ownModule = { name: file.name, ...module };
            still(), status('');
            return ownList(i);
        }
        const long = await ownLength(file);
        if (long > 90 || long === null && file.size > 5e6)
            throw new Error('it is too long: cut out the sound you want, 20 seconds at most');
        const decoded = await context.decodeAudioData(bytes.buffer).catch(() => { throw new Error('this browser cannot read it as a sound (WAV, MP3, OGG, MOD and XM files work)'); });
        still(), ownUse(i, file.name, ownRecording(Array.from({ length: Math.min(8, decoded.numberOfChannels) }, (_, k) => decoded.getChannelData(k)), decoded.sampleRate, file.name));
    }
    catch (e) { status(`${file.name}: ${e.message.replace(/^(mod|xm): /, 'it could not be read: ')}`, true); }
}
function ownPick(i)
{
    ownFor = i;
    $('ownfile').value = '';
    $('ownfile').click();
}
$('ownfile').onchange = () => $('ownfile').files[0] && ownFor !== null && ($('modbox').open && $('modbox').close(), ownTake($('ownfile').files[0], ownFor));

// a module's sounds, each to hear and to use
function ownList(i)
{
    const row = ownRowOf(i);
    ownFor = i;
    $('modtitle').textContent = `A sound for ${row[0]}`;
    $('modhint').textContent = `${ownModule.name}: ${ownModule.sounds.length} sound${ownModule.sounds.length > 1 ? 's' : ''}. The file stays in this tab.`;
    $('modlist').innerHTML = ownModule.sounds.map((s, k) =>
    {
        const z = s.zones[s.zones.length >> 1], long = z.data.length/z.rate;
        return `<div class=modrow><button data-modplay=${k} aria-label="Hear ${esc(s.name)}">▶</button><span title="${esc(s.name)}">${esc(s.name)}</span><small>${ownHasLoop(s) ? 'loops' : long.toFixed(long < 10 ? 1 : 0) + ' s'}</small><button data-moduse=${k}>Use</button></div>`;
    }).join('');
    $('modbox').open || $('modbox').showModal();
    $('modlist').scrollTop = 0;
}
function ownHear(k, button)
{
    const again = button.classList.contains('on');
    auditionStop();
    if (again)
        return;
    const s = ownModule.sounds[k], z = s.zones[s.zones.length >> 1], buffer = context.createBuffer(1, z.data.length, Math.round(Math.max(8000, Math.min(96000, z.rate)))), source = context.createBufferSource(), gain = context.createGain();
    const top = z.data.reduce((a, v) => Math.max(a, Math.abs(v)), 1);
    buffer.copyToChannel(Float32Array.from(z.data, v => v*.6/top), 0);
    source.buffer = buffer, source.loop = !!z.loop, source.playbackRate.value = z.rate/buffer.sampleRate;
    z.loop && (source.loopStart = z.loop.from/buffer.sampleRate, source.loopEnd = z.loop.to/buffer.sampleRate);
    source.connect(gain), gain.connect(master);
    source.onended = () => audition.source === source && auditionStop();
    context.resume();
    audition.source = source;
    button.classList.add('on');
    source.start();
    const end = context.currentTime + (z.loop ? 1.5 : 4);
    gain.gain.setValueAtTime(1, end - .1), gain.gain.linearRampToValueAtTime(0, end), source.stop(end);
}
$('modlist').onclick = e =>
{
    const play = e.target.closest('[data-modplay]'), use = e.target.closest('[data-moduse]');
    play && ownHear(+play.dataset.modplay, play);
    if (use)
    {
        const s = ownModule.sounds[+use.dataset.moduse];
        $('modbox').close();
        ownUse(ownFor, s.name, s);
    }
};
$('modbox').onclose = () => auditionStop();
$('modbox').onclick = e => e.target == $('modbox') && $('modbox').close();
$('modclose').onclick = () => $('modbox').close();
$('modother').onclick = () => ownPick(ownFor);

// a file dropped on a card is for its part; anywhere else it does nothing (a browser would leave the page for it, and the songs with it)
const ownCardAt = e => { const card = e.target.closest && e.target.closest('.inst'), pick = card && card.querySelector('[data-ownpick]'); return pick ? [card, +pick.dataset.ownpick] : []; };
const ownOver = card => document.querySelectorAll('.inst.over').forEach(x => x != card && x.classList.remove('over'));
addEventListener('dragover', e =>
{
    if (!e.dataTransfer || ![...e.dataTransfer.types].includes('Files'))
        return;
    const [card] = ownCardAt(e);
    e.preventDefault();
    e.dataTransfer.dropEffect = card ? 'copy' : 'none';
    ownOver(card), card && card.classList.add('over');
});
addEventListener('dragleave', e => e.relatedTarget || ownOver());
addEventListener('drop', e =>
{
    if (!e.dataTransfer || !e.dataTransfer.files.length)
        return;
    const [card, i] = ownCardAt(e);
    e.preventDefault(), ownOver();
    card && ownTake(e.dataTransfer.files[0], i);
});

// a row's Euclid dial: hits over steps, turned; off gives the row back to the style
function euclidDial(row)
{
    const style = styleOf(view);
    if (!style || !style.euclidRows.includes(row))
        return '';
    // (a file's setting may be anything: made numbers here, as the generator makes them)
    const raw = (view.edit.draws.euclid || {})[row], set = blockEuclidSetting(raw), [h, n, r] = set || [0, 16, 0];
    const field = (name, value, min, max) => `<label>${name}<input type=number min=${min} max=${max} value=${value} data-eu=${name}></label>`;
    return `<div class="euclid${set ? ' on' : ''}" data-row=${row}><span title="Euclidean rhythm: the hits spread as evenly as they go">euclid</span>
        ${field('hits', set ? h : 4, 0, 32)}${field('steps', n, 1, 32)}${field('turn', r, -31, 31)}
        <button data-euclid=${row}>${set ? 'set' : 'use'}</button>${set ? `<button data-euclid-off=${row}>off</button>` : ''}</div>`;
}

// the pattern grid: every part's notes in the bar under the playhead (or the loop's first
// bar, stopped), the step now lit, a pitched note's height marked
let gridBar = -1, gridLayout = null;
const shown = () => [view, layout]; // (the song showing, read from inside functions that name their own)
// the grid shows the song it is given: the one sounding while it plays (a new song may still be
// baking), else the one showing; it is drawn again whenever the bar or the song changes
function showGrid(step, gridView, gridLayoutOf)
{
    const [shownView, shownLayout] = shown(), view = gridView || shownView, layout = gridLayoutOf || shownLayout;
    // stopped: the first bar of the busiest section (where every part shows)
    const busiest = layout.sections.reduce((a, b) => view.sections[b.section].patterns.length > view.sections[a.section].patterns.length ? b : a, layout.sections[0]);
    const barSteps = layout.barSteps, bar = step < 0 ? (busiest.start/layout.stepSamples/barSteps|0) : step/barSteps|0;
    if (bar != gridBar || layout != gridLayout || !$('grid').children.length)
    {
        gridBar = bar;
        gridLayout = layout;
        const from = bar*barSteps, notes = layout.notes.filter(n => n.step >= from && n.step < from + barSteps);
        $('grid').style.setProperty('--steps', barSteps);
        $('grid').innerHTML = rowsOf(view).map(([name, group, colour]) =>
        {
            const mine = notes.filter(n => group[0] == n.inst);
            const k = group[0], id = rowId(view, [name, group]), state = soloed === id ? ' solo' : isMuted(k, view) ? ' muted' : '';
            return `<span class=lab><button class="mute${state}" data-mute=${k} title="Click: mute or unmute · Shift-click: solo (again: everything back)" aria-pressed=${!!state}>${esc(name)}</button></span>` + [...Array(barSteps).keys()].map(s =>
            {
                const n = mine.find(n => n.step - from == s);
                const y = n ? ((n.pitch%24 + 24)%24)/23 : 0;
                return `<i class="cell${n ? ' on' : ''}${s && s%(view.stepsPerBeat || 4) == 0 ? ' beat' : ''}" style="--c:${colour};--y:${y.toFixed(2)}">${n ? '<i></i>' : ''}</i>`;
            }).join('');
        }).join('');
        const section = layout.sections.find(s => s.start <= bar*barSteps*layout.stepSamples && bar*barSteps*layout.stepSamples < s.end);
        $('barinfo').textContent = `bar ${bar + 1}${section ? ' · ' + view.sections[section.section].name : ''}`;
    }
    const now = step < 0 ? -1 : step%barSteps;
    $('grid').querySelectorAll('.cell').forEach((c, k) => c.classList.toggle('now', k%barSteps == now));
}

function showPlay()
{
    $('play').textContent = playing ? '■' : '▶';
    $('play').ariaLabel = playing ? 'Stop' : 'Play';
    if (!playing)
    {
        $('pos').textContent = 'stopped';
        $('head').style.left = $('fill').style.width = '0';
        showGrid(-1);
    }
}

// the spectrum beside the title: log-spaced rainbow bars, as SP13KTRA's bench
const scope = $('scope'), scopeContext = scope.getContext('2d'), bars = 40, levels = new Float32Array(bars),
    freq = new Uint8Array(analyser.frequencyBinCount);
function drawScope()
{
    const w = scope.clientWidth*devicePixelRatio|0, h = scope.clientHeight*devicePixelRatio|0;
    if (scope.width != w || scope.height != h)
        scope.width = w, scope.height = h;
    const sounding = playing || tiny && tiny.sources.length; // (the ZzFXM preview too)
    sounding && analyser.getByteFrequencyData(freq);
    scopeContext.clearRect(0, 0, w, h);
    const gap = w/bars*.28, bw = w/bars - gap;
    for (let i = 0; i < bars; ++i)
    {
        const lo = 1 + (2**(i/bars*7.3)|0), hi = 1 + (2**((i + 1)/bars*7.3)|0);
        let v = 0;
        if (sounding)
        {
            for (let k = lo; k <= hi; ++k)
                v = Math.max(v, freq[k]);
            v = Math.min(1, v/255*(.85 + i/bars*.5));
        }
        levels[i] = Math.max(v, levels[i]*.9);
        const bh = Math.max(h*.03, levels[i]**1.5*h);
        scopeContext.fillStyle = `hsl(${i/bars*300} 95% ${55 + levels[i]*15}%)`;
        scopeContext.globalAlpha = .35 + levels[i]*.65;
        scopeContext.fillRect(i*(bw + gap), h - bh, bw, bh);
    }
    scopeContext.globalAlpha = 1;
}

function tick()
{
    drawScope();
    // a song played to its end stops, and one whose bake failed where its opening runs out
    playing && music && (music.ended || bakeWrong() && !(music.playing && (music.runsOutAt ?? Infinity) > context.currentTime)) && stop();
    if (playing && music && music.playing)
    {
        // (the song sounding: until a new one takes over, the old one plays on)
        const [shownView, shownLayout] = shown(), view = music.forView || shownView, layout = music.forLayout || shownLayout;
        const beat = music.position, sample = music.time*musicRate,
            section = layout.sections.find(s => sample < s.end) || layout.sections[0],
            barBeats = view.beatsPerBar || 4;
        $('pos').innerHTML = `<b>${esc(view.sections[section.section].name)}</b> &nbsp; bar <b>${(beat/barBeats|0) + 1}</b> &nbsp; beat <b>${(beat|0)%barBeats + 1}</b>`;
        // (on the song showing, which may have another order than the one still sounding)
        $('head').style.left = $('fill').style.width = Math.min(100, (beat + shifted)*shownLayout.beatSamples/shownLayout.length*100) + '%';
        showGrid(beat*(view.stepsPerBeat || 4)|0, view, layout);
    }
    else if (playing)
    {
        // waiting on a bake to start playing (a moment, quick)
        $('pos').innerHTML = '<b>starting…</b>';
        $('head').style.left = $('fill').style.width = playFrom*layout.beatSamples/layout.length*100 + '%';
    }
    // the bake under way, as far as it should have got (at the rate bakes have gone)
    $('bake').style.width = baking ? Math.min(97, (performance.now() - bakeStarted)/(musicBakeRate*layout.length/musicRate)*100) + '%' : '0';
    $('bake').classList.toggle('on', !!baking);
    // (overnight 10, Q8: what cannot play yet, shaded: past the preview of a song still baking. A click there
    // waits, and plays from that place as soon as the whole song is baked: playback.js)
    const loading = baking || music, playable = !loading || loading.ready ? 1 : Math.min(1, (loading.preview || 0)*musicRate/layout.length);
    $('wait').style.left = playable*100 + '%';
    requestAnimationFrame(tick);
}

///////////////////////////////////////////////////////////////////////////////
// audition (overnight 9): one row's sound alone, dry, rendered here without a bake
//   a drum: one hit; a chords or pad row: one triad, held 1.5 s; any other voice: a short
//   phrase in the song's key and scale. The instrument as the song plays it (knobs, type,
//   pack, voice revision, cutoff, grit, volume); no echo, no reverb, no pan.

let audition = { token: 0, source: null };
const auditionChordRow = (name, inst) => /chord|pad|stab/i.test(name) || ['spad', 'strings'].includes(inst.type);

function auditionStop()
{
    ++audition.token;
    audition.source && (audition.source.onended = null, audition.source.stop(), audition.source.disconnect());
    audition.source = null;
    document.querySelectorAll('[data-audition].on, [data-modplay].on').forEach(b => b.classList.remove('on'));
}

// the instrument's notes: [pitch in semitones from A3, seconds from the start, length in seconds, velocity]
function auditionNotes(name, inst)
{
    const tune = inst.tune || 0;
    if ((instrumentType(inst.type) || {}).drum)
        return [[tune, 0, 1.5, .85]];
    const scale = view.scale && view.scale.length ? view.scale : [0, 2, 4, 5, 7, 9, 11], count = scale.length,
        semis = d => scale[(d%count + count)%count] + 12*Math.floor(d/count),
        root = tune + view.key + 12*(inst.octave || 0);
    if (auditionChordRow(name, inst))
        return [0, 2, 4].map(d => [root + semis(d), 0, 1.5, .7]);
    // an eighth note at the song's tempo (kept between .15 and .35 s), the last held
    const step = Math.min(.35, Math.max(.15, 30/(view.bpm || 120))), phrase = [0, 2, 4, 2, 1, 0];
    return phrase.map((d, k) => [root + semis(d), k*step, k == phrase.length - 1 ? 3*step : step*.9, k ? .65 + .1*(k%2) : .8]);
}

// mono samples: every note of every instrument in the row, mixed at its volume
function auditionRender(name, group, renderCtx)
{
    const tracks = [];
    let length = 0;
    for (const i of group)
    {
        const inst = (heard && heard.instruments[i]) || view.instruments[i];
        if (!inst || inst.type == 'none' || !instrumentType(inst.type))
            continue;
        const info = instrumentInfo(inst), level = inst.vol*(inst.trim || 1);
        for (const [pitch, start, seconds, vel] of auditionNotes(name, inst))
        {
            let samples = instrumentRender(inst, pitch, seconds, musicVelBucket(vel), renderCtx);
            // a damped voice (the piano) rings whole: let go at the note's end, over 120 ms
            if (info.damp)
            {
                const end = Math.round((seconds + .12)*musicRate), fade = Math.round(.12*musicRate);
                samples = samples.slice(0, end);
                for (let k = Math.max(0, end - fade); k < samples.length; ++k)
                    samples[k] *= (end - k)/fade;
            }
            const at = Math.round(start*musicRate);
            tracks.push([at, samples, vel*level, inst]);
            length = Math.max(length, at + samples.length);
        }
    }
    length = Math.min(length, Math.round(6*musicRate)); // (a long ring cut at 6 s)
    const out = new Float32Array(length);
    // each instrument's notes summed, then its grit and filter, as the bake does
    for (const inst of new Set(tracks.map(t => t[3])))
    {
        const work = new Float32Array(length);
        for (const [at, samples, amp, of] of tracks)
            if (of === inst)
                for (let k = 0; k < samples.length && at + k < length; ++k)
                    work[at + k] += samples[k]*amp;
        const run = steps => { for (const s = steps;;) if (s.next().done) break; };
        inst.grit > 0 && run(effectGritSteps(work, inst.grit));
        inst.cutoff < 1 && run(effectFilterSteps(work, () => inst.cutoff, inst.peak));
        for (let k = 0; k < length; ++k)
            out[k] += work[k];
    }
    // the last 30 ms faded, so a cut ring does not click
    for (let k = Math.max(0, length - Math.round(.03*musicRate)), f = Math.round(.03*musicRate); k < length; ++k)
        out[k] *= (length - k)/f;
    return out;
}

async function auditionPlay(row, button)
{
    auditionStop();
    const token = audition.token, [name, group] = row;
    button && button.classList.add('on');
    context.resume();
    // a sampled voice's pack: fetched (or the fetch under way awaited) before it is heard
    const instruments = group.map(i => (heard && heard.instruments[i]) || view.instruments[i]).filter(Boolean);
    wantPacks({ instruments });
    const loads = packsPending({ instruments });
    loads.length && status(`loading ${name}'s samples…`);
    await Promise.all(loads.map(l => l.catch(() => {})));
    if (token != audition.token)
        return;
    let samples;
    try
    {
        samples = auditionRender(name, group, musicRenderContext());
    }
    catch (e)
    {
        button && button.classList.remove('on');
        return status(e.message, true);
    }
    if (!samples.length)
        return button && button.classList.remove('on');
    const buffer = context.createBuffer(1, samples.length, musicRate);
    buffer.copyToChannel(samples, 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(master);
    source.onended = () => audition.source === source && auditionStop();
    audition.source = source;
    source.start();
    const modes = instruments.map(i => instrumentVoiceMode(i, musicRenderContext()));
    status(`audition: ${name} (${modes.map((m, k) => m.startsWith('sampled:') ? 'sampled ' + m.slice(8).split('@')[0] : m == 'dsp' && instrumentType(instruments[k].type).sampled ? 'DSP fallback' : 'synth').join(', ')})`);
    window.__lastAudition = { name, modes, seconds: samples.length/musicRate }; // (for the browser smoke check)
}

///////////////////////////////////////////////////////////////////////////////
// files

function download(bytes, name, type)
{
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}
const fileName = () => (view.name || 'song').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'song';

// (Save and Load song are off until the song format settles, so no saved file breaks when the generator changes: to bring
// them back, restore their buttons in index.html and their three onclick lines; save() and open() below are kept for that)
function save()
{
    download(JSON.stringify(song), fileName() + '.json', 'application/json');
    status(`saved ${fileName()}.json`);
}

function open(file)
{
    const reader = new FileReader;
    reader.onload = () =>
    {
        try
        {
            const loaded = JSON.parse(reader.result);
            songValidate(loaded); // throws with a plain message if there is no song in it
            muted = new Set, soloed = null;
            forgetStems();
            commit(loaded, `loaded ${file.name}` + (made(loaded) ? '' : ': it plays, but it was not made here, so the generator buttons are off'), 'new');
        }
        catch (e)
        {
            status(`${file.name} is not a song: ${e.message}`, true);
        }
    };
    reader.readAsText(file);
}

// the song as heard, its loop once (Extend or not)
const once = () => songValidate({ ...heard, order: view.order, loop: view.loop, loopEnd: view.loopEnd });

// an export's work: one that fails (no memory for it, most likely) says so
async function exporting(what, work)
{
    try { await work(); }
    catch (e) { status(`the ${what} could not be made: ${e.message}`, true); }
}

// the finished music as a file: a WAV, or an MP3 (mp3.js: a tenth of the size, and the same sound to most ears)
function exportWav()
{
    return exportSound('WAV');
}
function exportMp3()
{
    return exportSound('MP3');
}
function exportSound(what)
{
    // (the song showing now, whatever is shown by the time its samples are here)
    const mp3 = what == 'MP3', mono = $('channels').value == 'mono', loop = $('extent').value == 'loop', asked = heard, silence = silenced(),
        name = `${fileName()}${loop ? '-loop' : heard.loopEnd > view.loopEnd ? '-extended' : ''}${mono ? '-mono' : ''}.${mp3 ? 'mp3' : 'wav'}`;
    mp3 && ($('mp3').disabled = true); // (one at a time: it takes a while)
    return exporting(what, async () =>
    {
        const whole = loop && once();
        wantPacks(asked); // (one that failed to load before is tried once more)
        const pending = packsPending(asked);
        if (pending.length)
            status(`waiting for the samples of the ${what}…`), await Promise.allSettled(pending);
        status(`baking the ${what}…`);
        await new Promise(r => setTimeout(r));
        let samples;
        if (loop)
        {
            const cut = songLoopOnly(whole), from = cut.layout.loopStart;
            samples = musicBake(cut.song, { mono, renders, laid: cut, silence }).samples.map(s => s.subarray(from));
        }
        else
        {
            // the song as heard: once through (its loop as many times as asked), ringing out. A stereo bake is already in hand once ready; mono is baked now
            const ready = !mono && music && music.ready && !baking && !bakeWrong() && asked == heard && silence.join() == silenced().join() && !packsMissed(music);
            samples = ready ? music.samples : musicBake(asked, { mono, renders, stems, ending: true, silence }).samples;
        }
        const length = seconds(samples[0].length/musicRate);
        if (!mp3)
            return download(wavBytes(samples), name, 'audio/wav'), status(`exported ${name}: ${length}${loop ? ', it repeats without a gap' : ''}`);
        // (what goes on showing is said once a second at most: the page is read aloud to some)
        let said = 0;
        const bytes = await mp3Bytes(samples, musicRate, part => Date.now() - said > 1000 && (said = Date.now(), status(`making the MP3… ${Math.round(part*100)}%`)));
        download(bytes, name, 'audio/mpeg');
        status(`exported ${name}: ${length}, ${(bytes.length/1e6).toFixed(1)} MB${loop ? '. An MP3 has a moment of silence at each end: for a loop without a gap, export the WAV' : ''}`);
    }).finally(() => mp3 && ($('mp3').disabled = false));
}

// the notes as heard, the same song as the WAV's: once through or extended, without what is muted
function exportMidi()
{
    exporting('MIDI file', () =>
    {
        const loop = $('extent').value == 'loop', names = [], name = `${fileName()}${loop ? '-loop' : heard.loopEnd > view.loopEnd ? '-extended' : ''}.mid`;
        for (const [row, group] of rowsOf(view))
            for (const k of group)
                names[k] = row;
        download(midiBytes(loop ? once() : heard, { names, silence: silenced(), loop }), name, 'audio/midi');
        status(`exported ${name}: the notes only, pick your own sounds in your music program`);
    });
}

// the song as ZzFXM (zzfxm.js), as heard: muted parts left out, once through or extended, or only its loop
function zzfxmNow()
{
    const loop = $('extent').value == 'loop', small = $('zzfxmsize').value == 'small', draws = song.edit && song.edit.draws, own = song.edit && studioLibrary[song.edit.style],
        hook = draws && own && (own.hooks || []).find(h => h.id == draws.sHook);
    return { ...zzfxmSong(loop ? once() : heard, { small, loop, silence: silenced(), groove: !!hook && hook.strategy == 'groove' }), loop, small };
}
// (once the words are on the page)
const afterPaint = f => requestAnimationFrame(() => setTimeout(f));

function exportZzfxm()
{
    status('remaking the song for ZzFXM…');
    afterPaint(() => exporting('ZzFXM file', async () =>
    {
        const made = zzfxmNow(), name = `${fileName()}${made.loop ? '-loop' : heard.loopEnd > view.loopEnd ? '-extended' : ''}${made.small ? '-small' : ''}.js`,
            text = `// ${(view.name || 'A song').replace(/[^ -~]/g, '')}, made with Song Spectra: https://github.com/KilledByAPixel/song-spectra (the song is yours, free to use for anything)
// for ZzFXM by Keith Clark and Frank Force: https://github.com/keithclark/ZzFXM (${made.channels} channels, ${seconds(made.rows*Math.floor(zzfxR/made.song[3]*60/4)/zzfxR)})
//   const node = zzfxP(...zzfxM(...song));${made.loop ? ' node.loop = true;' : ''}
const song = ${made.text};
`;
        download(text, name, 'text/javascript');
        let zipped = '';
        try { zipped = `, about ${((await new Response(new Blob([made.text]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()).byteLength/1e3).toFixed(1)} KB of a zip`; } catch (e) {} // (an older browser: no number)
        const mine = rowsOf(view).filter(r => ownOf(r[1][0])).map(r => r[0]);
        status(`exported ${name}: ${(made.text.length/1e3).toFixed(1)} KB${zipped}, ${made.channels} channels${mine.length ? `. ${mine.join(' and ')}: ZzFX sounds near your own, not the recordings` : ''}`);
    }));
}

// ZzFXM's own player makes a whole song before a note is heard, seconds of work: in a worker, made of its two functions as they stand (so a page opened as
// a file has it too). First the two patterns from where the song is, heard at once; then all of it, which takes over from them in the same place
let tiny; // the preview: { sources, worker, url }
function zzfxmStop(say)
{
    if (!tiny)
        return;
    const { sources, worker, url } = tiny;
    tiny = undefined;
    for (const { source } of sources) source.onended = null, source.stop();
    worker && worker.terminate();
    url && URL.revokeObjectURL(url);
    $('zzfxmplay').textContent = '▶ Preview ZzFXM';
    say && status(say);
}
function zzfxmPreview()
{
    if (tiny)
        return zzfxmStop('preview stopped');
    context.resume();
    const mine = tiny = { sources: [] }, at = playing && music && music.playing ? music.time*musicRate : 0;
    $('zzfxmplay').textContent = '■ Stop ZzFXM';
    status('remaking the song for ZzFXM…');
    afterPaint(() =>
    {
        if (tiny != mine)
            return;
        let made;
        try { made = zzfxmNow(); } catch (e) { return zzfxmStop(''), status(e.message, true); }
        const [instruments, patterns, sequence, bpm] = made.song, row = Math.floor(zzfxR/bpm*60/4)/zzfxR, laid = songLayout(heard),
            // where the song is, in rows, and the pattern there
            step = Math.max(0, laid.stepAt(at) - (made.loop ? laid.stepAt(laid.loopStart) : 0))%made.rows;
        let first = 0, from = 0;
        for (let size; from + (size = patterns[sequence[first]][0].length - 2) <= step && first < sequence.length - 1; ++first) from += size;
        const some = [...sequence, ...made.loop ? sequence : []].slice(first, first + 2), says = () => status(`playing the ZzFXM version (${made.channels} channels): press Stop, or Play for the song itself`);
        let base; // (the time its first row would have been at)
        const start = (sides, whole) =>
        {
            if (tiny != mine)
                return;
            const buffer = context.createBuffer(2, sides[0].length, zzfxR), source = context.createBufferSource(), gain = context.createGain(), old = mine.sources[0];
            sides.forEach((s, k) => buffer.copyToChannel(s, k));
            source.buffer = buffer, source.loop = whole && made.loop;
            source.connect(gain), gain.connect(master);
            const now = context.currentTime + .05;
            if (!old)
                stop(), base = now - step*row;
            else if (old.end < now)
                base += now - old.end; // (the first part was over before the whole was made: on from there)
            const place = now - base - (whole ? 0 : from*row);
            if (place%buffer.duration > buffer.duration - .05 || !made.loop && place > buffer.duration)
                return zzfxmStop('the ZzFXM version is over');
            source.start(now, place%buffer.duration);
            if (old) // (the same music under the seam)
                old.source.onended = null, gain.gain.setValueAtTime(0, now), gain.gain.linearRampToValueAtTime(1, now + .03), old.gain.gain.setValueAtTime(1, now), old.gain.gain.linearRampToValueAtTime(0, now + .03);
            source.onended = () => tiny == mine && (whole ? zzfxmStop('the ZzFXM version is over') : status('ZzFXM is still making the rest…'));
            mine.sources.unshift({ source, gain, end: now + buffer.duration - place });
            says();
        };
        status('ZzFXM is making its version…');
        const failed = () => tiny == mine && zzfxmStop('the ZzFXM preview did not start');
        try
        {
            mine.url = URL.createObjectURL(new Blob([`const zzfxR = ${zzfxR}; ${zzfxG}; const zzfxM = ${zzfxM}; onmessage = e => { const sides = zzfxM(...e.data).map(s => Float32Array.from(s, v => v || 0)); postMessage(sides, sides.map(s => s.buffer)); };`], { type: 'text/javascript' }));
            mine.worker = new Worker(mine.url);
            let part = 0;
            mine.worker.onmessage = e => start(e.data, part++ > 0);
            mine.worker.onerror = failed;
            mine.worker.postMessage([instruments, patterns, some, bpm]);
            mine.worker.postMessage(made.song);
        }
        catch (e)
        {
            failed();
        }
    });
}

///////////////////////////////////////////////////////////////////////////////
// wiring

$('style').innerHTML = Object.entries(musicStyles).map(([k, s]) => `<option value=${k}>${s.name}</option>`).join('');
$('key').innerHTML = musicKeyNames.map((k, i) => `<option value=${i}>${k}</option>`).join('');
$('scale').innerHTML = Object.keys(musicScales).map(k => `<option value=${k}>${musicScaleNames[k]}</option>`).join('');

$('play').onclick = toggle;
// (as the change stepped over went: undoing a new song goes back to the old one's top)
$('undo').onclick = () => at > 0 && (note = 'undone', show(history[--at], kinds[at + 1], ways[at + 1], true));
$('redo').onclick = () => at < history.length - 1 && (note = 'redone', show(history[++at], kinds[at], ways[at]));
$('randomize').onclick = randomize;
$('rearrange').onclick = () => change(s => rearrange(s), 'new');
$('mutate').onclick = () => change(s => mutate(s));
$('movement').onclick = () => change(s => newMovement(s));
$('sounds').onchange = () => change(s => ownAgain(withSound(s, $('sounds').value)), 'keep', false);
for (const b of document.querySelectorAll('[data-reroll]'))
    b.onclick = () => change(s => reroll(s, b.dataset.reroll));
$('style').onchange = randomize;

// a setting changes the song and pins itself; its pin lets it go again
const repinWith = (key, value) => change(s => repin(s, { ...s.edit.pinned, [key]: value }), 'new');
$('bpm').onchange = () => repinWith('bpm', Math.min(240, Math.max(40, Math.round(+$('bpm').value) || 120)));
$('key').onchange = () => repinWith('key', (+$('key').value + 5)%12 - 5);
$('scale').onchange = () => repinWith('scale', $('scale').value);
// (how far the filters move, and how much echo and room: kept for the next songs, as a pinned tempo is; Normal lets it go. Heard from where it plays)
for (const key of ['move', 'space'])
    for (const b of document.querySelectorAll(`[data-${key}]`))
        b.onclick = () => made(song) && (song.edit.pinned[key] ?? 1) == +b.dataset[key] || change(s => { const { [key]: was, ...rest } = s.edit.pinned; return repin(s, +b.dataset[key] == 1 ? rest : { ...rest, [key]: +b.dataset[key] }); });
// (the swing and the pump pin themselves, as the tempo does. The one lit already: nothing to change but the pin)
for (const key of ['swing', 'pump'])
    for (const b of document.querySelectorAll(`[data-${key}]`))
        b.onclick = () => made(song) && song.edit.pinned[key] == +b.dataset[key] || change(s => repin(s, { ...s.edit.pinned, [key]: +b.dataset[key] }));
for (const p of document.querySelectorAll('.pin'))
    p.onclick = () =>
    {
        if (!made(song))
            return;
        const next = clone(song), key = p.dataset.pin;
        next.edit.pinned[key] != undefined ? delete next.edit.pinned[key] :
            next.edit.pinned[key] = key == 'scale' ? musicScaleOf(view.scale) : key == 'swing' ? musicSwingLit(view) : key == 'pump' ? musicPumpLit(view) : view[key];
        commit(next);
    };

$('insts').addEventListener('input', e =>
{
    const k = e.target.dataset.knob ?? e.target.dataset.vol;
    e.target.dataset.filter != undefined && (e.target.nextElementSibling.textContent = filterText(+e.target.value));
    k != undefined && (e.target.nextElementSibling.textContent = (+e.target.value).toFixed(2));
});
$('insts').addEventListener('change', e =>
{
    const v = e.target.dataset.vol;
    if (v != undefined)
    {
        // (both of a pair: the techno lead's voices)
        const group = (rowsOf(view).find(p => p[1][0] == v) || [0, [+v]])[1], value = +e.target.value;
        if (made(song))
            return change(s => group.reduce((t, g) => setVolume(t, g, value), s));
        const next = clone(view);
        group.forEach(g => next.instruments[g].vol = value);
        return commit(next);
    }
    const f = e.target.dataset.filter ?? e.target.dataset.moving;
    if (f != undefined)
    {
        const group = (rowsOf(view).find(p => p[1][0] == f) || [0, [+f]])[1], card = e.target.closest('.inst'), box = card.querySelector('[data-moving]'),
            set = { offset: +card.querySelector('[data-filter]').value/100, still: box ? !box.checked : false };
        return change(s => group.reduce((t, g) => setFilter(t, g, set), s));
    }
    const { owntune, ownloop, ownkeep } = e.target.dataset;
    if (owntune != undefined)
    {
        const knobs = view.instruments[owntune].knobs.slice(0, 3);
        return setKnobs(+owntune, [...knobs, .5 + Math.max(-24, Math.min(24, +e.target.value || 0))/48]);
    }
    if (ownloop != undefined)
    {
        const was = ownOf(+ownloop), row = ownRowOf(+ownloop), loop = e.target.checked;
        try
        {
            const now = ownReady(was.name, was.sound, { loop, drum: false });
            ownKept[ownloop] && (ownKept[ownloop].pack = now.pack.id);
            return ownChange(s => ownPut(s, row[1], now.pack.id));
        }
        catch (e) { return status(e.message, true); }
    }
    if (ownkeep != undefined)
        return e.target.checked ? ownKept[ownkeep] = { pack: song.edit.draws.own[ownkeep].pack, knobs: view.instruments[ownkeep].knobs.slice() } : delete ownKept[ownkeep], undefined;
    const i = e.target.dataset.knob;
    if (i == undefined)
        return;
    const knobs = view.instruments[i].knobs.slice();
    knobs[e.target.dataset.k] = +e.target.value;
    setKnobs(+i, knobs);
});
$('insts').addEventListener('click', e =>
{
    const aud = e.target.closest('[data-audition]'), row = aud && rowsOf(view).find(r => r[1][0] == aud.dataset.audition);
    if (row)
        return auditionPlay(row, aud);
    const dice = e.target.dataset.dice, euclid = e.target.dataset.euclid, off = e.target.dataset.euclidOff;
    const { ownpick, ownback } = e.target.dataset;
    ownpick != undefined && (ownModule ? ownList(+ownpick) : ownPick(+ownpick));
    if (ownback != undefined)
        delete ownKept[ownback], ownChange(s => ownRowOf(+ownback)[1].reduce((t, g) => setOwn(t, g, null), s));
    if (euclid != undefined)
    {
        const dial = e.target.closest('.euclid'), value = name => +dial.querySelector(`[data-eu=${name}]`).value;
        change(s => setEuclid(s, euclid, [value('hits'), value('steps'), value('turn')]));
    }
    off != undefined && change(s => setEuclid(s, off, null));
    if (dice != undefined)
        made(song) ? change(s => randomizeInstrument(s, +dice)) : setKnobs(+dice, [Math.random(), Math.random(), Math.random()].map(x => Math.round(x*100)/100));
});

///////////////////////////////////////////////////////////////////////////////
// arranging (overnight 24): the timeline's sections, picked by a click, dragged to another place, copied, deleted; and the loop's ends (generate.js arrangeEdit)

// a block's place in the song's own order: none for the loop played again (Extend)
function placeIn(i)
{
    return i < view.loopEnd ? i : i >= heard.loopEnd ? i - heard.loopEnd + view.loopEnd : null;
}
const blockAt = place => $('timeline').querySelector(`[data-place="${place}"]`);
// where a gap between two blocks is, from the timeline's left (0: before the first)
// (after the block before it: with Extend on, the ending's first block is far from the loop's last)
const gapAt = gap => { const b = blockAt(gap - 1) || blockAt(gap), r = b.getBoundingClientRect(), left = $('timeline').getBoundingClientRect().left; return (b.dataset.place == gap ? r.left : r.right) - left; };

// the loop as the page goes round it: its first time round
function goRound(m = music)
{
    const list = layout.sections, bar = list[view.loopEnd - 1];
    m && m.forLayout == layout && (m.around = goingRound ? [list[view.loop].start/layout.beatSamples, bar.end/layout.beatSamples] : null);
}
function showArrange(loop = view.loop, loopEnd = view.loopEnd)
{
    const width = $('timeline').getBoundingClientRect().width || 1, left = gapAt(loop), s = picked === null ? null : view.sections[view.order[picked]];
    $('band').style.left = left/width*100 + '%', $('band').style.width = ((blockAt(loopEnd - 1).getBoundingClientRect().right - $('timeline').getBoundingClientRect().left) - left)/width*100 + '%';
    $('band').classList.toggle('live', goingRound);
    $('around').classList.toggle('on', goingRound), $('around').setAttribute('aria-pressed', goingRound);
    $('picked').textContent = s ? `${s.name || 'section'}, ${s.bars} bars` : 'Click a section to change it, or drag it';
    for (const b of document.querySelectorAll('[data-arrange]'))
        b.disabled = !s || b.dataset.arrange == 'left' && !picked || b.dataset.arrange == 'right' && picked == view.order.length - 1 || b.dataset.arrange == 'delete' && view.order.length < 2;
    $('unarrange').disabled = !made(song) || !song.edit.draws.arrange;
    // (which section a screen reader is on)
    picked === null ? $('timeline').removeAttribute('aria-activedescendant') : $('timeline').setAttribute('aria-activedescendant', 'sec' + picked);
}
function pick(place)
{
    picked = place;
    $('timeline').querySelectorAll('.sec').forEach(e => { const on = e.dataset.place !== undefined && +e.dataset.place === picked; e.classList.toggle('picked', on), e.dataset.place === undefined || e.setAttribute('aria-selected', on); });
    showArrange();
}

// one change of the arrangement (arrangeEdit's); reset: as the song was made. Playing goes on in the section it is in, wherever that is now
let arranging = false;            // (while one is made: { ids: where each section comes from }, for commit)
function arrangeBy(what, place, to)
{
    if (what == 'left' || what == 'right')
        to = place + (what == 'left' ? -1 : 1), what = 'move';
    if (what == 'move' && (to < 0 || to >= view.order.length || to == place))
        return;
    const was = arrangeOf(view);
    arranging = {};
    change(s =>
    {
        const next = what == 'reset' ? null : arrangeEdit(was, what, place, to), done = made(s) ? setArrange(s, next) : Object.assign(clone(s), { order: next.order, loop: next.loop, loopEnd: next.loopEnd });
        made(s) || arrangeFits(view, next);
        if (next && what != 'start' && what != 'end')
            arranging.ids = arrangeEdit({ ...was, order: was.order.map((k, n) => n) }, what, place, to).order;
        picked = next ? next.at : null;
        return done;
    }, 'keep', false);
    arranging = false;
}
for (const b of document.querySelectorAll('[data-arrange]'))
    b.onclick = () => picked !== null && arrangeBy(b.dataset.arrange, picked);
$('unarrange').onclick = () => arrangeBy('reset');
$('around').onclick = () => (goingRound = !goingRound, goRound(), showArrange());

// a block or an end of the loop under the pointer: a press that moves less than 6 px is a click. A finger holds it a moment first, so the page still scrolls
let grab = null;
// (where the gaps are, measured as it is taken: a lifted block takes its own edges along)
const gapsNow = () => view.order.map((s, i) => gapAt(i)).concat(gapAt(view.order.length));
const nearest = (x, from, to) => { let best = from; for (let g = from; g <= to; ++g) Math.abs(grab.gaps[g] - x) < Math.abs(grab.gaps[best] - x) && (best = g); return best; };
$('timeline').onpointerdown = e =>
{
    const sec = e.target.closest('.sec');
    if (!sec || e.button)
        return;
    grab = { sec, x: e.clientX, y: e.clientY, id: e.pointerId, place: sec.dataset.place === undefined ? null : +sec.dataset.place, finger: e.pointerType == 'touch', gaps: gapsNow() };
    grab.finger && (grab.hold = setTimeout(() => grab && lift(), 350));
};
function lift()
{
    if (!grab || grab.place === null || grab.lifted || view.order.length < 2)
        return;
    grab.lifted = true;
    grab.sec.classList.add('lift');
    try { $('timeline').setPointerCapture(grab.id); } catch {}
}
function letGo(moved)
{
    const g = grab;
    if (!g)
        return;
    grab = null;
    clearTimeout(g.hold);
    if (g.grip)
        return moved && g.gap !== g.was ? arrangeBy(g.grip, g.grip == 'start' ? g.gap : g.gap - 1) : showArrange();
    g.sec.classList.remove('lift'), g.sec.style.transform = '', $('drop').hidden = true;
    // (a gap after its own place is one less with it taken out)
    g.lifted && moved && g.gap !== undefined && arrangeBy('move', g.place, g.gap > g.place ? g.gap - 1 : g.gap);
}
onpointermove = e =>
{
    if (!grab || e.pointerId != grab.id)
        return;
    const left = $('timeline').getBoundingClientRect().left, x = e.clientX - left;
    if (grab.grip)
    {
        grab.gap = grab.grip == 'start' ? nearest(x, 0, view.loopEnd - 1) : nearest(x, view.loop + 1, view.order.length);
        return showArrange(...(grab.grip == 'start' ? [grab.gap, view.loopEnd] : [view.loop, grab.gap]));
    }
    const far = Math.hypot(e.clientX - grab.x, e.clientY - grab.y) >= 6;
    if (far && !grab.lifted)
    {
        if (grab.finger)
            return letGo(false); // (it scrolls the page)
        lift();
    }
    if (!grab || !grab.lifted)
        return;
    grab.sec.style.transform = `translateX(${e.clientX - grab.x}px)`;
    grab.gap = nearest(x, 0, view.order.length);
    const here = grab.gap == grab.place || grab.gap == grab.place + 1;
    $('drop').hidden = here, $('drop').style.left = Math.max(2, grab.gaps[grab.gap]) + 'px';
    here && (grab.gap = undefined);
};
onpointerup = e =>
{
    if (!grab || e.pointerId != grab.id)
        return;
    const { sec, lifted, place, grip } = grab;
    letGo(true);
    if (grip || lifted)
        return;
    pick(place);
    play(+sec.dataset.at/layout.beatSamples);
};
onpointercancel = () => letGo(false);
// (held by a finger: the page keeps still)
$('timeline').addEventListener('touchmove', e => grab && grab.lifted && e.preventDefault(), { passive: false });
$('timeline').oncontextmenu = e => grab && grab.finger && e.preventDefault();
$('rail').onpointerdown = e =>
{
    const grip = e.target.dataset.grip;
    if (!grip || e.button)
        return;
    e.preventDefault();
    const gap = grip == 'start' ? view.loop : view.loopEnd;
    grab = { grip, id: e.pointerId, gap, was: gap, gaps: gapsNow() };
    $('rail').setPointerCapture(e.pointerId);
};
$('timeline').onkeydown = e =>
{
    const { ours, act, step } = benchTimelineKey(e);
    if (!ours)
        return;
    if (act == 'pick')
        pick(picked === null ? step < 0 ? view.order.length - 1 : 0 : Math.max(0, Math.min(view.order.length - 1, picked + step)));
    else if (act && picked !== null)
        act == 'play' ? play(+blockAt(picked).dataset.at/layout.beatSamples) : arrangeBy(act == 'move' ? step < 0 ? 'left' : 'right' : act, picked);
    e.preventDefault(), e.stopPropagation();
};
addEventListener('keydown', e => e.key == 'Escape' && grab && letGo(false));

$('wav').onclick = exportWav;
$('mp3').onclick = exportMp3;
$('midi').onclick = exportMidi;
$('zzfxm').onclick = exportZzfxm;
$('zzfxmplay').onclick = zzfxmPreview;
$('zzfxmsize').onchange = $('extent').onchange = () => zzfxmStop('');
// how many more times round the loop before the outro: a new length, the place kept
$('loops').onchange = () => song && show(current(), 'keep');
$('realpiano').onchange = () => song && show(current(), 'keep');

// whether the keyboard brought the focus where it is: Space is a button's own then, and plays after a mouse. (Asked as the focus comes: a browser says
// :focus-visible of a button clicked with the mouse too, once any key is pressed)
// (and only after a key: of a list, :focus-visible is said after a mouse as well)
let focusKeyed = false, keyedLast = true;
addEventListener('focusin', e => focusKeyed = keyedLast && e.target.matches(':focus-visible'));
addEventListener('pointerdown', () => focusKeyed = keyedLast = false, true);
// (a list keeps the keys while it has the focus, so one chosen from with the mouse lets go of it; worked with the keyboard, it stays)
addEventListener('keydown', e => (keyedLast = true, e.target.tagName == 'SELECT' && (focusKeyed = true)), true);
addEventListener('change', e => e.target.tagName == 'SELECT' && !focusKeyed && e.target.blur());
onkeydown = e =>
{
    // (behind the list of a module's sounds the page waits)
    const keeps = benchKeeps(e.target.tagName, e.target.type, focusKeyed);
    if ($('modbox').open || keeps == 'all')
        return;
    const { ours, act } = benchKey(e, keeps == 'space');
    ours && e.preventDefault();
    act == 'toggle' ? toggle() : act == 'randomize' ? randomize() : act && $(act).click(); // (a button that is off does nothing)
};

// THE PIANO'S SAMPLES (Pass 3): fetched at once, in the background (THE SAMPLE PACKS, above). The facts say
// which a song is playing, so a fallback is never mistaken for the sampled piano.
wantPacks({ instruments: [{ type: 'piano' }] });

// start with a new song (it plays on the first click: browsers need one)
randomize();
tick();

// mute and solo (above): the grid's row labels
function benchMute(k, shift)
{
    const row = rowsOf(view).find(r => r[1][0] == k);
    if (!row)
        return;
    const id = rowId(view, row);
    if (shift)
        soloed === id ? (soloed = null, muted = new Set) : (soloed = id);
    else
    {
        // (a click while one row is soloed starts from what is heard: every other row muted)
        soloed !== null && (muted = new Set(rowsOf(view).map(r => rowId(view, r)).filter(x => x != soloed)), soloed = null);
        muted.has(id) ? muted.delete(id) : muted.add(id);
    }
    // (the song is as it was: its labels drawn again, and what is heard baked)
    gridBar = -1;
    playing || showGrid(-1);
    bakeHeard('keep', bakedNotes);
}
$('grid').addEventListener('click', e =>
{
    const b = e.target.closest('[data-mute]');
    b && benchMute(+b.dataset.mute, e.shiftKey);
});
