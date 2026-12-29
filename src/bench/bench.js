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

let history = [], kinds = [], at = -1; // every song so far, how each came ('new' or 'keep'),
                                  // and which one is showing
let song, view, layout;           // the song showing, as made and as validated (the page shows
                                  // only the validated one: a file can hold anything), and its layout
let heard;                        // the song as heard and exported: view once through, its loop
                                  // played as many more times as fit when Extend is on, then its outro (songUnroll);
                                  // layout is this one's
let music, baking, bakeStarted;   // the song playing (or to play), and a bake in progress
let baked;                        // the sound of the song last baked, to know a change it cannot hear
let playing = false, playFrom = 0;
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
    note = message;
    history = history.slice(0, at + 1);
    kinds = kinds.slice(0, at + 1);
    history.push(next);
    kinds.push(kind);
    history.length > 200 && (history.shift(), kinds.shift());
    at = history.length - 1;
    show(next, kind);
}

// run a generator verb on the song showing; a song not made here says why it cannot. (The palette heard is
// kept through it, THE PALETTE below, but for a verb that sets it: sound false)
function change(verb, kind = 'keep', sound = true)
{
    try
    {
        const was = current(), next = verb(was);
        commit(sound ? keepSound(was, next) : next, '', kind);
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
function nextPalette(s)
{
    const list = palettesOf(s);
    if (list.length < 2)
        throw new Error('this song has no other palette');
    const heard = s.edit.sound || s.edit.draws.palette;
    return withSound(s, list[(list.findIndex(p => p.name == heard) + 1)%list.length].name);
}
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
        return next;
    }, 'new');
}

// new knobs for an instrument (both of the lead's voices)
function setKnobs(index, knobs)
{
    // (a song made here is edited as it is; one from elsewhere as validated, so every
    // instrument is there to take the knobs)
    const next = clone(made(song) ? song : view), group = (rowsOf(view).find(p => p[1][0] == index) || [0, [index]])[1];
    for (const i of group)
        next.instruments[i] && (next.instruments[i].knobs = knobs.slice());
    made(next) && (next.edit.draws.knobs[index] = knobs.slice());
    commit(next);
}

///////////////////////////////////////////////////////////////////////////////
// baking and playing

// show a song: the page at once, the sound as soon as it can play
function show(next, kind = 'keep')
{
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
    }
    catch (e)
    {
        return status(e.message, true);
    }
    // (overnight 4: a sampled instrument's pack, fetched the first time a song needs it; a
    // song still showing when it arrives, and baked on the fallback, is baked again with it)
    for (const load of musicWantPacks(view))
        load.then(() =>
        {
            if (song === next && music && (music.voiceModes || []).includes('dsp'))
                baked = undefined, show(current(), 'keep');
        }, () => {});
    const hue = [...(view.name || 'song')].reduce((h, c) => h*31 + c.charCodeAt(0) & 0xffff, 7)%360;
    document.documentElement.style.setProperty('--hue', hue);
    showSong();
    bakeHeard(kind);
}

// bake what is heard (the song showing, less what is muted) and play it, from the top or the place now (kind,
// as show's); notes: what is heard as text, if it is known (a mute: the song last baked's)
// (the notes and the voices of a song, apart from how they are mixed and filtered)
const soundsOf = s => JSON.stringify([s.patterns, s.order, s.bpm, s.key, s.scale, s.swing, s.sections.map(({ auto, ...x }) => x), s.instruments.map(x => [x.type, x.knobs, x.octave, x.tune, x.glide, x.voiceRev, x.pack])]);
let bakedSounds; // (the last baked song's)
let bakedNotes; // (the song last baked, without what was muted: a change to the mute alone is heard at once)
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
        windowed = kind == 'keep' && baked !== undefined && (same || played == bakedSounds || late) && !!music && music.playing;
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
            const at = old && old.playing ? old.position : fallback;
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
        playing && m.play(beat, follow ? old : null);
    };
    m = musicLoad(heard, { ending: true, context, destination: master, renders, stems, silence, quick, quickBeat: here, window: windowed, laid: { song: heard, layout },
        keepMix: true, mix: windowed && mixed && mixed.notes == notes ? mixed : undefined,
        // (the preview takes over only if it reaches well past the place: a window, which a longer one follows, past
        // where it can play from)
        onpreview: () => playing && secondsOf(place()) >= m.previewFrom && secondsOf(place()) < m.preview - (windowed ? 1 : 1.5) && takeOver(),
        onready: () =>
        {
            if (m != baking)
                return;
            takeOver();
            baking = 0;
            mixed = { mix: m.mix, silence: m.silence, notes };
            status((note ? note + ' · ' : '') + `baked in ${((performance.now() - bakeStarted)/1e3).toFixed(1)} s`);
            showFacts();
        }});
    baking = m;
    m.forView = view;
    m.forLayout = layout;
    showFacts(); // (at once: the voices this bake renders with are known before it ends)

    // a new song (or nothing sounding): the old one stops now, and this one plays as soon
    // as it can
    if (kind == 'new' || !old || !old.playing)
        takeOver();
}

function play(beat = 0)
{
    playing = true;
    playFrom = beat;
    context.resume();
    // (a song still baking starts when it can: on its preview, or when it is baked)
    baking && music != baking && (music && music.stop(), music = baking);
    music && music.play(beat);
    showPlay();
}

function stop()
{
    playing = false;
    playFrom = 0;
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
        b.title = isMade ? '' : 'This song was not made here: Randomize makes one that can be changed';
        b.hidden = isMade && b.dataset.reroll && !styleOf(view).parts[b.dataset.reroll];
    }
    isMade && ($('style').value = view.edit.style);

    $('bpm').value = Math.round(view.bpm*10)/10;
    $('key').value = (view.key%12 + 12)%12;
    const scaleName = musicScaleOf(view.scale || []);
    $('scale').value = scaleName || '';
    for (const p of document.querySelectorAll('.pin'))
        p.classList.toggle('on', pins[p.dataset.pin] != undefined);
    for (const id of ['bpm', 'key', 'scale'])
        $(id).disabled = !isMade;

    // (a piano, and a band played on keys alone, has no filters to open)
    const moves = isMade && view.edit.moves, amount = pins.move ?? 1;
    for (const b of document.querySelectorAll('[data-move]'))
        b.disabled = !moves, b.classList.toggle('on', !!moves && +b.dataset.move == amount), b.setAttribute('aria-pressed', !!moves && +b.dataset.move == amount);
    $('move').title = moves ? 'How far the filters open and close through the song. The notes stay the same; the next songs keep it too' : isMade ? 'This song is played on keys alone: it has no filters to open and close' : '';
    $('movement').disabled = !moves || !amount;
    $('undo').disabled = at <= 0;
    $('redo').disabled = at >= history.length - 1;

    // the timeline: a block a section, the loop's start marked
    const total = layout.length;
    $('timeline').querySelectorAll('.sec').forEach(e => e.remove());
    $('timeline').insertAdjacentHTML('afterbegin', layout.sections.map((s, i) =>
    {
        const section = view.sections[s.section], bars = +((s.end - s.start)/(layout.stepSamples*layout.barSteps)).toFixed(2);
        return `<div class="sec k-${esc(section.name)}${i == heard.loop ? ' loop' : ''}${i == heard.loopEnd ? ' outro' : ''}" data-at=${s.start} style="left:${s.start/total*100}%;width:${(s.end - s.start)/total*100}%">${esc(section.name || 'section ' + (i + 1))}<small>${bars} bars</small></div>`;
    }).join(''));
    $('length').textContent = `${seconds(total/musicRate)} · ${view.bpm} bpm · ${musicKeyName(view.key)} ${musicScaleNames[scaleName] || 'own scale'}`;
    // (overnight 9: the sound palette the song was dressed in, where it has one; overnight 11, Task 6b: a button,
    // for the style's next palette, where the style has more than one)
    const palette = view.edit && view.edit.palette, paletteName = palette && (typeof palette == 'string' ? palette : palette.name || palette.id),
        cycles = isMade && palettesOf(view).length > 1;
    $('palette').hidden = !paletteName;
    $('palette').disabled = !cycles;
    $('palette').textContent = paletteName ? `${paletteName} palette` : '';

    showInstruments();
    showGrid(-1);
    showFacts();
    $('json').textContent = JSON.stringify(song);
}

function showFacts()
{
    const size = JSON.stringify(song).length;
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
        const kinds = new Set(modes.map((m, i) => view.instruments[i].type == 'none' ? '' :
            m.startsWith('sampled:') ? `sampled (${m.slice(8).split('@')[0]})` :
            m == 'dsp' ? view.instruments[i].type == 'piano' && !$('realpiano').checked ? 'synth piano' : (instrumentType(view.instruments[i].type) || {}).sampled ? `DSP fallback (samples ${packNote})` : 'revised voices' :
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
        const type = instrumentTypes[inst.type] || {}, names = type.knobNames || [];
        return `<div class="inst${group.some(g => sounding.has(g)) ? '' : ' idle'}" style="--c:${colour}">
            <header><div><h3>${esc(name)}</h3><small>${esc(inst.type)}${group.some(g => sounding.has(g)) ? '' : ' · not playing in this song'}</small></div>
            <div class=tools><button data-audition=${i} title="Hear this sound alone, dry" aria-label="Audition ${esc(name)}">▶ Audition</button><button data-dice=${i} title="A new sound" aria-label="A new ${esc(name)} sound">🎲</button></div></header>
            ${names.map((n, k) => `<label class=knob>${n}<input type=range min=0 max=1 step=.01 value=${inst.knobs[k] ?? .5} data-knob=${i} data-k=${k}><output>${(inst.knobs[k] ?? .5).toFixed(2)}</output></label>`).join('')}
            <label class="knob vol">volume<input type=range min=0 max=2 step=.05 value=${inst.vol} data-vol=${i}><output>${inst.vol.toFixed(2)}</output></label>
            ${filterRow(i, inst)}
            ${euclidDial(name)}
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
    playing && analyser.getByteFrequencyData(freq);
    scopeContext.clearRect(0, 0, w, h);
    const gap = w/bars*.28, bw = w/bars - gap;
    for (let i = 0; i < bars; ++i)
    {
        const lo = 1 + (2**(i/bars*7.3)|0), hi = 1 + (2**((i + 1)/bars*7.3)|0);
        let v = 0;
        if (playing)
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
    // a song played to its end stops
    playing && music && music.ended && stop();
    if (playing && music && music.playing)
    {
        // (the song sounding: until a new one takes over, the old one plays on)
        const [shownView, shownLayout] = shown(), view = music.forView || shownView, layout = music.forLayout || shownLayout;
        const beat = music.position, sample = music.time*musicRate,
            section = layout.sections.find(s => sample < s.end) || layout.sections[0],
            barBeats = view.beatsPerBar || 4;
        $('pos').innerHTML = `<b>${esc(view.sections[section.section].name)}</b> &nbsp; bar <b>${(beat/barBeats|0) + 1}</b> &nbsp; beat <b>${(beat|0)%barBeats + 1}</b>`;
        $('head').style.left = $('fill').style.width = sample/layout.length*100 + '%';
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
    document.querySelectorAll('[data-audition].on').forEach(b => b.classList.remove('on'));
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
    const loads = [...musicWantPacks({ instruments })];
    for (const inst of instruments)
    {
        const type = instrumentType(inst.type), id = type && type.sampled && (inst.pack || type.sampled);
        id && musicPackLoads.has(id) && !musicPackRegistry.has(id) && loads.push(musicPackLoads.get(id));
    }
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

function exportWav()
{
    const mono = $('channels').value == 'mono';
    status('baking the WAV…');
    // a stereo bake is already in hand once ready; mono is baked now
    setTimeout(() =>
    {
        // the song as heard: once through (its loop as many times as asked), ringing out
        const longer = heard.loopEnd > view.loopEnd,
            name = `${fileName()}${longer ? '-extended' : ''}${mono ? '-mono' : ''}.wav`;
        const samples = !mono && music && music.ready && !baking ? music.samples : musicBake(heard, { mono, renders, stems, ending: true, silence: silenced() }).samples;
        download(wavBytes(samples), name, 'audio/wav');
        status(`exported ${name}: ${seconds(samples[0].length/musicRate)}`);
    });
}

// the notes as heard, the same song as the WAV's: once through or extended, without what is muted
function exportMidi()
{
    const names = [], name = `${fileName()}${heard.loopEnd > view.loopEnd ? '-extended' : ''}.mid`;
    for (const [row, group] of rowsOf(view))
        for (const k of group)
            names[k] = row;
    download(midiBytes(heard, { names, silence: silenced() }), name, 'audio/midi');
    status(`exported ${name}: the notes only, pick your own sounds in your music program`);
}

///////////////////////////////////////////////////////////////////////////////
// wiring

$('style').innerHTML = Object.entries(musicStyles).map(([k, s]) => `<option value=${k}>${s.name}</option>`).join('');
$('key').innerHTML = musicKeyNames.map((k, i) => `<option value=${i}>${k}</option>`).join('');
$('scale').innerHTML = Object.keys(musicScales).map(k => `<option value=${k}>${musicScaleNames[k]}</option>`).join('');

$('play').onclick = toggle;
// (as the change stepped over went: undoing a new song goes back to the old one's top)
$('undo').onclick = () => at > 0 && (note = 'undone', show(history[--at], kinds[at + 1]));
$('redo').onclick = () => at < history.length - 1 && (note = 'redone', show(history[++at], kinds[at]));
$('randomize').onclick = randomize;
$('rearrange').onclick = () => change(s => rearrange(s), 'new');
$('mutate').onclick = () => change(s => mutate(s));
$('movement').onclick = () => change(s => newMovement(s));
$('palette').onclick = () => change(nextPalette, 'keep', false);
for (const b of document.querySelectorAll('[data-reroll]'))
    b.onclick = () => change(s => reroll(s, b.dataset.reroll));
$('style').onchange = randomize;

// a setting changes the song and pins itself; its pin lets it go again
const repinWith = (key, value) => change(s => repin(s, { ...s.edit.pinned, [key]: value }), 'new');
$('bpm').onchange = () => repinWith('bpm', Math.min(240, Math.max(40, Math.round(+$('bpm').value) || 120)));
$('key').onchange = () => repinWith('key', (+$('key').value + 5)%12 - 5);
$('scale').onchange = () => repinWith('scale', $('scale').value);
// (how much it moves: kept for the next songs, as a pinned tempo is; Normal lets it go. Heard from where it plays)
for (const b of document.querySelectorAll('[data-move]'))
    b.onclick = () => made(song) && (song.edit.pinned.move ?? 1) == +b.dataset.move || change(s => { const { move, ...rest } = s.edit.pinned; return repin(s, +b.dataset.move == 1 ? rest : { ...rest, move: +b.dataset.move }); });
for (const p of document.querySelectorAll('.pin'))
    p.onclick = () =>
    {
        if (!made(song))
            return;
        const next = clone(song), key = p.dataset.pin;
        next.edit.pinned[key] != undefined ? delete next.edit.pinned[key] :
            next.edit.pinned[key] = key == 'scale' ? musicScaleOf(view.scale) : view[key];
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
    if (euclid != undefined)
    {
        const dial = e.target.closest('.euclid'), value = name => +dial.querySelector(`[data-eu=${name}]`).value;
        change(s => setEuclid(s, euclid, [value('hits'), value('steps'), value('turn')]));
    }
    off != undefined && change(s => setEuclid(s, off, null));
    if (dice != undefined)
        made(song) ? change(s => randomizeInstrument(s, +dice)) : setKnobs(+dice, [Math.random(), Math.random(), Math.random()].map(x => Math.round(x*100)/100));
});

$('timeline').onclick = e =>
{
    const sec = e.target.closest('.sec');
    sec && play(+sec.dataset.at/layout.beatSamples);
};

$('wav').onclick = exportWav;
$('midi').onclick = exportMidi;
// how many more times round the loop before the outro: a new length, the place kept
$('loops').onchange = () => song && show(current(), 'keep');
$('realpiano').onchange = () => song && show(current(), 'keep');

onkeydown = e =>
{
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.altKey || e.metaKey)
        return;
    const key = e.key.toLowerCase();
    if (e.ctrlKey)
    {
        key == 'z' && !e.shiftKey && (e.preventDefault(), $('undo').click());
        (key == 'y' || key == 'z' && e.shiftKey) && (e.preventDefault(), $('redo').click());
        return;
    }
    if (e.code == 'Space') { e.preventDefault(); toggle(); }
    key == 'r' && randomize();
    key == 'm' && made(song) && $('mutate').click();
};

// THE PIANO'S SAMPLES (Pass 3): fetched at once, in the background. A song already baking
// keeps the voices it started with (playback.js); if the first song is still the one
// showing, untouched, and has a piano playing its DSP fallback, it is baked again cleanly
// with the samples. The facts say which a song is playing, so a fallback is never mistaken
// for the sampled piano.
let packNote = 'loading';
musicWantPacks({ instruments: [{ type: 'piano' }] })[0].then(() =>
{
    packNote = 'ready';
    if ($('realpiano').checked && at == 0 && music && (music.voiceModes || []).includes('dsp') && view.instruments.some(i => i.type == 'piano'))
    {
        baked = undefined; // (the same notes: bake it again all the same)
        show(current(), 'keep');
    }
    else
        showFacts();
}, e =>
{
    packNote = 'unavailable';
    console.warn(e.message);
    showFacts();
});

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
