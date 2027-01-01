// player.js - Song Spectra, built by build.js from src/: do not edit.
// Copyright (C) 2026 Frank Force. AGPL-3.0-only (LICENSE). Songs it makes are yours: OUTPUT.md.
'use strict';

///////////////////////////////////////////////////////////////////////////////
// hash.js - the random numbers behind a song's subtle variation
//
// A draw is computed from the song's seed and the draw's own position, never from a running
// sequence, so adding a purpose or an instrument changes no draw that already exists.
// THIS FUNCTION IS PART OF THE SONG FORMAT: its output for given inputs must never change
// (tests/hash.test.js pins recorded values).
//
// Called from: layout.js songLayout.
///////////////////////////////////////////////////////////////////////////////

// the purposes: new ones take new numbers, these are never reused or renumbered
const hashDrop = 0, hashVelocity = 1, hashTime = 2, hashDrift = 3;

// a number from 0 up to, not including, 1
function hashRandom(seed, instrument, step, purpose)
{
    let h = seed ^ 0x9E3779B9;
    h = Math.imul(h ^ instrument, 0x85EBCA6B); h ^= h >>> 15;
    h = Math.imul(h ^ step, 0xC2B2AE35);       h ^= h >>> 13;
    h = Math.imul(h ^ purpose, 0x27D4EB2F);    h ^= h >>> 16;
    h = Math.imul(h, 0x85EBCA6B);              h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
}

'use strict';

///////////////////////////////////////////////////////////////////////////////
// validate.js - makes any input a safe song
//
// A song file may be hand-edited, corrupted or hostile. songValidate returns a complete
// copy with every field present and in range, so the rest of the player never checks
// anything. It throws only when there is no song to save: the input is not an object, has
// no version or a newer one, or has no instruments, patterns or sections. Everything else
// is normalised: clamped, defaulted, dropped or cut. The input is never changed.
//
// Indices into instruments, patterns and sections stay valid because a bad entry of those
// three lists is replaced by an empty one in the same place, never removed.
//
// Called from: bake.js musicBakeSteps, and by tools before they show a loaded song.
///////////////////////////////////////////////////////////////////////////////

const songVersion = 1;       // the newest format this player plays
const musicRate = 44100;     // the sample rate of everything the player makes
const songMaxSeconds = 300;  // a song is cut to this length
const songLimits = { instruments: 16, patterns: 128, sections: 32, order: 64, notes: 512,
    sectionPatterns: 32, chords: 64, knobs: 8, patternBars: 16, sectionBars: 64,
    songNotes: 100000, pedals: 64, auto: 24, autoPoints: 16, moves: 3 }; // (every list's cap together still allowed millions of notes: layout stops here; patterns 128 since 2026-11-27, where 64 was nearly reached)
// what a curve (section.auto) or a movement (instrument.move) may move, each with its curve's range
// (hp, overnight 23: the bass filtered out, 0 none of it to 1, the instrument's own hp where there is no curve)
const songCurveRange = { hp: [0, 1], cutoff: [0, 1], vol: [0, 2], pan: [-1, 1], echo: [0, 2], reverb: [0, 2] };
const songMoveShapes = ['sine', 'tri', 'drift'];
const songDefaultScale = [0,3,5,7,10];

// the sample packs a song may name (instrument.pack): ids only, a song never carries a URL
const musicApprovedPacks = ['upright', 'kitsnare', 'kithat', 'vibes', 'marimba', 'kalimba', 'fmpiano', 'cymbal', 'dbass']; // (overnight 9: the orchestral packs retired with Adventure and Action; overnight 4: a kit's snare and hats, CC0 VCSL)

// OVERNIGHT 11: a type this player has no voice for (a removed one, as the glock an old song names, or
// a newer song's) plays a voice of its family rather than silence: a removed type its stand-in; any
// other the first family its name suggests, drums first (an unknown drum its nearest drum); else a
// plain pitched voice, the keys. 'none' (a slot left empty, as the generator leaves them) stays silent.
const songRetiredTypes = { glock: 'vibes', orchstrings: 'strings', horn: 'brass', timpani: 'sub',
    kick: 'akick', snare: 'asnare', hat: 'ahat', bass: 'sbass', lead: 'slead', pad: 'spad' };
const songTypeFamilies = [
    [/kick|bassdrum/, 'akick'], [/snare/, 'asnare'], [/clap/, 'clap'], [/hat|hh/, 'ahat'],
    [/cymbal|crash|ride|splash/, 'cymbal'], [/(^|[^su])tom|drum/, 'tom'], [/shak|perc|conga|bongo|tabla|cowbell|tambo/, 'shaker'],
    [/marimba|xylo/, 'marimba'], [/glock|vib|mallet|celest/, 'vibes'], [/kalimba|mbira/, 'kalimba'], [/bell|chime/, 'bell'],
    [/sub|808/, 'sub'], [/bass/, 'sbass'], [/string|violin|viola|cello|orch/, 'strings'], [/pad|choir|vox|atmos/, 'spad'],
    [/sax/, 'sax'], [/brass|horn|trumpet|trombone|tuba/, 'brass'], [/pluck|guitar|harp|pizz|koto|banjo|sitar/, 'pluck'],
    [/chip|square|pulse|8bit/, 'chip'], [/piano/, 'piano'], [/key|organ|rhodes|wurli|clav/, 'keys'], [/lead|synth|saw/, 'slead']];
const songVoiceFor = type =>
{
    if (type == 'none' || instrumentType(type))
        return type;
    const name = type.toLowerCase(), family = songTypeFamilies.find(([pattern]) => pattern.test(name));
    return Object.prototype.hasOwnProperty.call(songRetiredTypes, type) ? songRetiredTypes[type] : family ? family[1] : 'keys';
};

function songValidate(input)
{
    const fail = message => { throw new Error('song: ' + message); };
    const isObject = x => !!x && typeof x == 'object' && !Array.isArray(x);
    const number = (x, min, max, fallback) =>
        typeof x == 'number' && isFinite(x) ? Math.min(max, Math.max(min, x)) : fallback;
    const integer = (x, min, max, fallback) => Math.round(number(x, min, max, fallback));
    const list = (x, max) => Array.isArray(x) ? x.slice(0, max) : [];
    const text = (x, max) => typeof x == 'string' ? x.slice(0, max) : '';

    isObject(input) || fail('not an object');
    typeof input.v == 'number' || fail('no version');
    input.v > songVersion && fail('made for a newer player (version ' + input.v + ')');
    for (const k of ['instruments', 'patterns', 'sections'])
        Array.isArray(input[k]) && input[k].length || fail('no ' + k);

    const song =
    {
        v: songVersion,
        name: text(input.name, 64),
        bpm: number(input.bpm, 40, 240, 120),
        key: integer(input.key, -12, 12, 0),
        scale: songDefaultScale.slice(),
        parallel: !!input.parallel,
        beatsPerBar: integer(input.beatsPerBar, 2, 7, 4),
        stepsPerBeat: integer(input.stepsPerBeat, 2, 4, 4),
        swing: number(input.swing, 0, .5, 0),
        seed: integer(input.seed, 0, 4294967295, 0),
    };

    // the scale: whole semitones under 12, ascending from 0, at least three of them
    const scale = [...new Set(list(input.scale, 24).filter(x => Number.isInteger(x) && x >= 0 && x < 12))].sort((a, b) => a - b);
    if (scale.length > 2 && !scale[0])
        song.scale = scale;

    const barSteps = song.beatsPerBar*song.stepsPerBeat;

    song.instruments = list(input.instruments, songLimits.instruments).map(x =>
    {
        isObject(x) || (x = {});
        const vary = isObject(x.vary) ? x.vary : {};
        const knobs = list(x.knobs, songLimits.knobs).map(k => number(k, 0, 1, .5));
        while (knobs.length < 3)
            knobs.push(.5);
        const instrument =
        {
            type: songVoiceFor(text(x.type, 16) || 'none'), // (a type with no voice plays one of its family: songVoiceFor)
            knobs,
            vol: number(x.vol, 0, 2, 1),
            pan: number(x.pan, -1, 1, 0),
            octave: integer(x.octave, -4, 4, 0),
            tune: number(x.tune, -1, 1, 0),
            cutoff: number(x.cutoff, 0, 1, 1),
            sweep: number(x.sweep, 0, 1, 0),
            pump: number(x.pump, 0, 1, 0),
            echo: number(x.echo, 0, 1, 0),
            reverb: number(x.reverb, 0, 1, 0),
            vary: { drop: number(vary.drop, 0, .5, 0), vel: number(vary.vel, 0, 1, 0), time: number(vary.time, 0, 1, 0) },
        };
        // overnight 6: a gain of the voice's own in this song (the generator's balance), apart from vol
        if (typeof x.trim == 'number' && x.trim > 0 && x.trim != 1)
            instrument.trim = number(x.trim, .05, 16, 1);
        if (x.hp > 0)
            instrument.hp = number(x.hp, 0, 1, 0);
        if (x.chorus > 0)
            instrument.chorus = number(x.chorus, 0, 1, 0);
        // overnight 6: a three-voice ensemble in place of the chorus (effects.js effectChorusMixSteps)
        if (x.ensemble > 0)
            instrument.ensemble = number(x.ensemble, 0, 1, 0);
        // overnight 6: a slow phaser (effects.js effectPhaserSteps)
        if (x.phaser > 0)
            instrument.phaser = number(x.phaser, 0, 1, 0);
        // overnight 19: how much its filter rings at the cutoff (effects.js effectFilterSteps)
        if (x.peak > 0)
            instrument.peak = number(x.peak, 0, 1, 0);
        // overnight 6: soft saturation, level-matched (effects.js effectGritSteps)
        if (x.grit > 0)
            instrument.grit = number(x.grit, 0, 1, 0);
        if (x.pumpMode == 'kick')
            instrument.pumpMode = 'kick';
        // a sound that is no kick voice, in the kick's place: parts that follow the kick follow it (bake.js musicKicks)
        if (x.kick === true)
            instrument.kick = true;
        // a pump that is heard: how long the part takes to come back after a kick, in beats (0: a fifth of a second; effects.js)
        if (x.pumpBack > 0)
            instrument.pumpBack = number(x.pumpBack, 0, 2, 0);
        // Pass 3: a voice revision past the first, a shared
        // damper pedal, and the sample pack a revised piano prefers (an approved id, never a URL)
        if (typeof x.voiceRev == 'number' && x.voiceRev >= 2)
            instrument.voiceRev = 2;
        if (Number.isInteger(x.pedalGroup) && x.pedalGroup >= 1 && x.pedalGroup <= 4)
            instrument.pedalGroup = x.pedalGroup;
        // overnight 3: a constant lag in ms (-40 to 40), the feel of a part behind or ahead of the
        // beat (lo-fi's late snare); applied by layout.js
        if (typeof x.lag == 'number' && isFinite(x.lag) && x.lag)
            instrument.lag = number(x.lag, -40, 40, 0);
        // overnight 3: a held note slides from the one it follows (bake.js; only on a voice that can, its type's glides)
        if (typeof x.glide == 'number' && x.glide > 0 && (instrumentType(instrument.type) || {}).glides)
            instrument.glide = number(x.glide, 0, 1, 0);
        // overnight 3: a gated reverb on this instrument alone (effects.js effectGateSteps)
        if (typeof x.gate == 'number' && x.gate > 0)
            instrument.gate = number(x.gate, 0, 1, 0);
        // overnight 3: a choke group (closed and open hats): any hit in it cuts what rings (bake.js)
        if (Number.isInteger(x.chokeGroup) && x.chokeGroup >= 1 && x.chokeGroup <= 4)
            instrument.chokeGroup = x.chokeGroup;
        // overnight 6: movement, up to three slow waves on the mix or the filter (bake.js musicCurves)
        const moves = list(x.move, 64)
            .filter(m => isObject(m) && Object.keys(songCurveRange).includes(m.param) && songMoveShapes.includes(m.shape) && m.depth > 0)
            .slice(0, songLimits.moves)
            .map(m => ({ param: m.param, shape: m.shape, bars: number(m.bars, .25, 64, 4), depth: number(m.depth, 0, 1, 0), phase: number(m.phase, 0, 1, 0) }))
            .filter(m => m.depth);
        moves.length && (instrument.move = moves);
        // (overnight 24: or a person's own sound, by its mark, and only where that sound has been given in this tab: instruments.js musicRegisterOwn)
        if (typeof x.pack == 'string' && (musicApprovedPacks.includes(x.pack) || /^user:[0-9a-f]{8}$/.test(x.pack) && musicPackRegistry.has(x.pack)))
            instrument.pack = x.pack;
        return instrument;
    });

    song.patterns = list(input.patterns, songLimits.patterns).map(x =>
    {
        isObject(x) || (x = {});
        const inst = Number.isInteger(x.inst) && x.inst >= 0 && x.inst < song.instruments.length ? x.inst : -1;
        const bars = integer(x.bars, 1, songLimits.patternBars, 1);
        const notes = inst < 0 ? [] : list(x.notes, songLimits.notes)
            .filter(n => Array.isArray(n) && Number.isInteger(n[0]) && n[0] >= 0 && n[0] < bars*barSteps)
            .map(n =>
            {
                const note = [n[0], integer(n[1], -48, 48, 0), integer(n[2], 1, songLimits.patternBars*barSteps, 1), number(n[3], 0, 1, 1)];
                // a chromatic accidental, in semitones after the scale (kept only when there is one)
                const accidental = integer(n[4], -2, 2, 0);
                accidental && note.push(accidental);
                return note;
            });
        const pattern = { inst: Math.max(0, inst), bars, notes };
        if (x.fixed)
            pattern.fixed = true;
        // pedal-down intervals in the pattern's steps, half-open: sorted, and merged where
        // they overlap (one ending where the next begins is a lift: it damps what it held)
        if (Array.isArray(x.pedals))
        {
            const pedals = [];
            for (const [from, to] of list(x.pedals, songLimits.pedals)
                .filter(p => Array.isArray(p) && Number.isInteger(p[0]) && Number.isInteger(p[1]))
                .map(p => [Math.max(0, p[0]), Math.min(bars*barSteps, p[1])])
                .filter(p => p[0] < p[1])
                .sort((a, b) => a[0] - b[0] || a[1] - b[1]))
            {
                const last = pedals[pedals.length - 1];
                last && from < last[1] ? last[1] = Math.max(last[1], to) : pedals.push([from, to]);
            }
            pedals.length && (pattern.pedals = pedals);
        }
        return pattern;
    });

    // no single section may outlast the song limit
    const barSeconds = song.beatsPerBar*60/song.bpm,
        maxBars = Math.min(songLimits.sectionBars, Math.floor(songMaxSeconds/barSeconds));
    song.sections = list(input.sections, songLimits.sections).map(x =>
    {
        isObject(x) || (x = {});
        // a ritardando (layout.js): kept only above 0, at most 1 (the end at half the tempo). It lasts longer than its bars, and is the shorter for it where that is too long
        const ritard = number(x.ritard, 0, 1, 0);
        let most = maxBars;
        while (most > 1 && layoutRitardBars(most, ritard)*barSeconds > songMaxSeconds)
            --most;
        const bars = integer(x.bars, 1, most, 4);
        const chords = list(x.chords, songLimits.chords).map(c => integer(c, -24, 24, 0));
        const sweep = Array.isArray(x.sweep) ? [number(x.sweep[0], 0, 1, 1), number(x.sweep[1], 0, 1, 1)] : null;
        // each entry becomes [pattern, fromBar, toBar]
        const patterns = list(x.patterns, songLimits.sectionPatterns)
            .map(p => Array.isArray(p) ? p : [p])
            .filter(p => Number.isInteger(p[0]) && p[0] >= 0 && p[0] < song.patterns.length)
            .map(p =>
            {
                const from = integer(p[1], 0, bars, 0);
                return [p[0], from, integer(p[2], from, bars, bars)];
            });
        const section = { name: text(x.name, 32), bars, chords: chords.length ? chords : [0], patterns, sweep };
        // section dynamics: a gain ramped across the section (Pass 3)
        if (Array.isArray(x.gain))
            section.gain = [number(x.gain[0], 0, 2, 1), number(x.gain[1], 0, 2, 1)];
        // overnight 6: curves across the section (bake.js musicCurves), each {inst (-1 all), param,
        // points [[bar, value], ...]}, the points in order
        const auto = list(x.auto, 256)
            .filter(a => isObject(a) && Number.isInteger(a.inst) && a.inst >= -1 && a.inst < song.instruments.length && Object.keys(songCurveRange).includes(a.param))
            .map(a => ({ inst: a.inst, param: a.param, points: list(a.points, 64)
                .filter(p => Array.isArray(p) && typeof p[0] == 'number' && typeof p[1] == 'number' && isFinite(p[0]) && isFinite(p[1]))
                .slice(0, songLimits.autoPoints)
                .map(p => [number(p[0], 0, bars, 0), number(p[1], ...songCurveRange[a.param], 1)])
                .sort((p, q) => p[0] - q[0]) }))
            .filter(a => a.points.length > 1)
            .slice(0, songLimits.auto);
        auto.length && (section.auto = auto);
        // overnight 6: what kind of chord each of chords is (layout.js chordChanges), and the
        // section's own key, in semitones from the song's
        const qualities = list(x.qualities, songLimits.chords).map(q => text(q, 8));
        qualities.length && (section.qualities = qualities);
        // a bar's second chord, from its half on, as 'degree|quality' ('' in a bar of one chord): layout.js chordChanges
        const halves = list(x.halves, songLimits.chords).map(q => text(q, 12));
        halves.some(q => q) && (section.halves = halves);
        const key = integer(x.key, -7, 7, 0);
        key && (section.key = key);
        // rubato: each phrase's time warped, its ends fixed (layout.js; overnight 2). Kept
        // only with an amount above 0 (at most .15: a phrase's middle moves under 4%)
        if (x.timeMap && typeof x.timeMap == 'object')
        {
            const amount = number(x.timeMap.amount, 0, .15, 0);
            amount > 0 && (section.timeMap = { phrase: integer(x.timeMap.phrase, 1, 16, 4), amount });
        }
        ritard > 0 && (section.ritard = ritard);
        return section;
    });

    song.order = list(input.order, songLimits.order)
        .filter(s => Number.isInteger(s) && s >= 0 && s < song.sections.length);
    song.order.length || (song.order = [0]);
    const seconds = () => song.order.reduce((sum, s) => sum + layoutRitardBars(song.sections[s].bars, song.sections[s].ritard || 0), 0)*barSeconds;
    while (seconds() > songMaxSeconds)
        song.order.pop(); // (never empties: one section alone fits)
    song.loop = integer(input.loop, 0, song.order.length-1, 0);
    // the outro: the order from loopEnd on plays once, after the last time round the loop
    // (layout.js songUnroll); without one, the loop runs to the song's end
    song.loopEnd = integer(input.loopEnd, song.loop + 1, song.order.length, song.order.length);

    const master = isObject(input.master) ? input.master : {};
    song.master =
    {
        drive: number(master.drive, 0, 1, .5),
        echoSteps: integer(master.echoSteps, 1, 16, 3),
        echoFeedback: number(master.echoFeedback, 0, .8, .35),
        echoPump: number(master.echoPump, 0, 1, 0),
        reverbSize: number(master.reverbSize, 0, 1, .5),
        reverbDamp: number(master.reverbDamp, 0, 1, .5),
        tone: number(master.tone, 0, 1, 1),
        wobble: number(master.wobble, 0, 1, 0),
    };
    if (typeof master.echoTone == 'number' && isFinite(master.echoTone) && master.echoTone < .999)
        song.master.echoTone = number(master.echoTone, 0, 1, 1);
    if (master.reverbCut > 0)
        song.master.reverbCut = number(master.reverbCut, 0, 1, 0);
    if (typeof master.loudness == 'number' && master.loudness < 0)
        song.master.loudness = number(master.loudness, -12, 0, 0); // overnight 3: a quieter style (effects.js effectMasterSteps)
    if (master.dusty > 0)
        song.master.dusty = number(master.dusty, 0, 1, 0); // overnight 3: the sampler's character (effects.js)
    // (overnight 10: one master for every song, the bus's fourth revision (effects.js effectMasterSteps),
    // whatever revision a song names: no song bakes on an older one)
    song.master.mixRev = 4;
    if (master.roomPump > 0)
        song.master.roomPump = number(master.roomPump, 0, 1, 0); // how far the room goes down under each kick (effects.js effectSidechainSteps)
    if (master.glue > 0)
        song.master.glue = number(master.glue, 0, 1, 0); // overnight 4: how hard the bus compressor works
    // overnight 9: the reverb's pre-delay (s), the bus EQ (dB: low, low-mid, high; effects.js)
    master.reverbPre > 0 && (song.master.reverbPre = number(master.reverbPre, 0, .1, 0));
    Array.isArray(master.eq) && master.eq.some(v => v) && (song.master.eq = [0, 1, 2].map(k => number(master.eq[k], -12, 12, 0)));
    if (master.reverbMode == 'plate')
        song.master.reverbMode = 'plate'; // the Pass 3 plate reverb (effects.js), optional

    // the tool's own notes ride along untouched by the player
    if (isObject(input.edit))
        try { song.edit = JSON.parse(JSON.stringify(input.edit)); } catch (e) {}

    return song;
}

'use strict';

///////////////////////////////////////////////////////////////////////////////
// instruments.js - the instrument types: knobs to sound
//
// An instrument in a song is a type and about three knobs, each 0 to 1. Each type is a voice
// of its own, renderSteps(knobs, pitch, seconds, velBucket, rev, pack): a generator that
// returns a note's mono samples. The voices live in synth.js (drums, bass, leads, pads, keys)
// and piano.js (the piano), which add themselves to instrumentTypes. A type says two things
// about how it is played:
//   drum: its pitch is its own; the song's key, scale and chords do not move it
//   hold: it sounds for the note's length; without hold it is a one-shot and the note's
//         length is ignored
//   mono: (overnight 10) a one-shot played one note at a time, as a bass player's hand: each
//         note rings until the next begins (cut over 20 ms) or is damped at its own end (80 ms)
//   glides: a held voice that can slide from the note before it (instrument.glide)
// A pitched voice's pitch 0 is A3 (220 Hz). RETUNING A VOICE CHANGES HOW EVERY SONG USING IT
// SOUNDS, so change one only on purpose.
//
// knobNames: what each knob does, in a word, for tools to show.
//
// A type the player does not know plays silence here rather than failing; a song's instruments
// get a voice of the type's family first (overnight 11: validate.js songVoiceFor).
//
// Called from: layout.js (instrumentInfo), bake.js (instrumentRender).
///////////////////////////////////////////////////////////////////////////////

// filled by synth.js and piano.js
const instrumentTypes = {};

// a type by its name, or nothing: a name from a song file is never trusted to be one of
// ours (a type called toString would otherwise find Object.prototype's)
const instrumentType = name => Object.prototype.hasOwnProperty.call(instrumentTypes, name) ? instrumentTypes[name] : undefined;

// the longest a held note may sound, in seconds (a file may ask for minutes). Past the longest the generator
// writes: Ambient holds a chord for eight bars, 48 s at the slowest tempo
const instrumentMaxSeconds = 60;

// how an instrument is played: {drum, hold, damp} (and whole, mute, mono where the type has them)
//   damp: rendered once a pitch at its whole ring, and faded at each note's end (the piano)
function instrumentInfo(instrument)
{
    const type = instrumentType(instrument.type) || {};
    return { drum: !!type.drum, hold: !!type.hold, damp: !!type.damp, ...(type.whole ? { whole: true } : {}), ...(type.mute ? { mute: type.mute } : {}), ...(type.mono ? { mono: true } : {}), ...(type.stepDamp ? { stepDamp: true } : {}), ...(type.tail ? { tail: type.tail } : {}) };
}

// ---- Pass 3: voice revisions, velocity buckets, sample packs ----

// a note's velocity as one of four tiers, for a revised voice's timbre only: the bake still
// scales every note by its own velocity, once
const musicVelBucket = vel => vel < .3 ? 0 : vel < .5 ? 1 : vel < .7 ? 2 : 3;

// the sample packs registered so far, by id: {id, rev, hash, decoderRev, pack}
const musicPackRegistry = new Map;

// register a sample pack from its bytes (Node reads the file; a browser fetches it,
// musicLoadPack in playback.js). Only an approved id is taken. Returns its entry.
// A bake already started never sees a pack registered after it began (musicRenderContext).
function musicRegisterPack(bytes)
{
    const pack = samplerDecode(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
    if (!musicApprovedPacks.includes(pack.id))
        throw new Error('pack: not an approved id: ' + pack.id);
    const entry = Object.freeze({ id: pack.id, rev: pack.rev, hash: pack.hash, decoderRev: pack.decoderRev, pack });
    musicPackRegistry.set(pack.id, entry);
    return entry;
}

// register a person's own sound (overnight 24): a pack as src/own.js makes it, already samples, under the mark of its bytes (user:1234abcd). It is
// never fetched and never in a song: songValidate keeps the mark only where the sound is registered. Returns its entry.
function musicRegisterOwn(pack)
{
    if (!/^user:[0-9a-f]{8}$/.test(pack.id))
        throw new Error('pack: not a mark of an own sound: ' + pack.id);
    const entry = musicPackRegistry.get(pack.id) || Object.freeze({ id: pack.id, rev: pack.rev, hash: pack.hash, decoderRev: pack.decoderRev, pack });
    musicPackRegistry.set(pack.id, entry);
    return entry;
}

// what a bake renders with, taken once before it begins and never changed: the packs
// registered at that moment
function musicRenderContext()
{
    const packs = Object.create(null);
    for (const [id, entry] of musicPackRegistry)
        packs[id] = entry;
    return Object.freeze({ packs: Object.freeze(packs) });
}

// how an instrument sounds under a render context: 'legacy' (its first voice, as every song
// before Pass 3), 'dsp' (its revised synthesized voice; for a sampled type, the fallback
// when its pack is not registered), or 'sampled:<id>@<rev>:<hash>:d<decoder>'
function instrumentVoiceMode(instrument, renderCtx)
{
    if (instrument.voiceRev != 2)
        return 'legacy';
    const type = instrumentType(instrument.type), entry = type && type.sampled && renderCtx && renderCtx.packs[instrument.pack || type.sampled];
    return entry ? `sampled:${entry.id}@${entry.rev}:${entry.hash}:d${entry.decoderRev}` : 'dsp';
}

// the pack entry a sampled instrument plays from, or nothing (the DSP fallback)
function instrumentPack(instrument, renderCtx)
{
    const type = instrumentType(instrument.type);
    return instrument.voiceRev == 2 && type && type.sampled && renderCtx && renderCtx.packs[instrument.pack || type.sampled] || undefined;
}

// render one note: mono samples, a Float32Array.
// pitch: semitones from the instrument's own pitch (layout.js works it out)
// seconds: the note's length, used by hold types only (at most instrumentMaxSeconds)
// velBucket: the note's velocity tier (musicVelBucket); only a revised voice hears it
// renderCtx: the bake's render context (musicRenderContext); only a revised voice uses it
// A generator: it yields between pieces of work (a voice, a piano overtone), so a bake can
// spread a long render over frames. instrumentRender runs it at once.
// A voice of its own is called renderSteps(knobs, pitch, seconds, velBucket, rev, pack):
// rev is the instrument's voice revision (1 or 2), pack a sample pack entry or nothing.
// from: the pitch a gliding note slides from (overnight 3: instrument.glide; bake.js finds it)
function* instrumentRenderSteps(instrument, pitch, seconds, velBucket = 2, renderCtx, from)
{
    const type = instrumentType(instrument.type);
    if (!type)
        return new Float32Array(0);

    isFinite(pitch) || (pitch = 0);
    seconds = Math.min(instrumentMaxSeconds, Math.max(0, seconds || 0));
    // rev is the instrument's voice revision: a first-revision instrument is called as before
    return yield* (instrument.voiceRev == 2 ?
        type.renderSteps(instrument.knobs, pitch, seconds, velBucket, 2, instrumentPack(instrument, renderCtx),
            instrument.glide > 0 && isFinite(from) && from != pitch ? { from, time: .03 + .12*instrument.glide } : null) :
        type.renderSteps(instrument.knobs, pitch, seconds));
}

function instrumentRender(instrument, pitch, seconds, velBucket, renderCtx)
{
    for (const steps = instrumentRenderSteps(instrument, pitch, seconds, velBucket, renderCtx);;)
    {
        const s = steps.next();
        if (s.done)
            return s.value;
    }
}

'use strict';

///////////////////////////////////////////////////////////////////////////////
// sampler.js - the sampled piano: a sample pack (.mgpk) and the notes played from it
//
// A pack is a recorded instrument: one sample per root key and loudness layer, each
// played for the keys of its zone, about its root (the piano's: the few just above it; a
// drum's one zone: every key). The file is the magic 'MGPK', a little-endian
// uint32 manifest length, the JSON manifest, then the sample data. Each layer is stored
// either as 16-bit PCM or as 4-bit IMA-ADPCM in fixed blocks (each block restarts the
// predictor from its own 4-byte header, so an error never runs past a block).
//
// samplerDecode turns the bytes into samples once, when the pack is loaded. Its integer
// decode is exact, the same in every engine (only integer arithmetic), so a pack's notes
// are identical everywhere up to the float resampler. It checks the manifest's every
// count and length before trusting it: a pack may be hostile bytes.
//
// samplerRenderSteps plays one note: the zone holding the key, the layer the velocity
// bucket maps to, resampled from the pack's rate to the player's with a windowed-sinc
// interpolator (no aliasing on the way up), at the layer's calibrated gain, tuned by the
// zone's measured correction. It renders the note's whole natural ring; the bake fades it
// at the note's end, as a damper would (bake.js, type.damp). It is a generator that yields
// every few thousand samples, so a bake never stalls a frame. No Math.random, no clock.
//
// Called from: the pack loader and instruments.js (through the bake's render context);
// tools/build-piano-pack.js and tests/sampler.test.js. Needs musicRate (validate.js) at call time.
///////////////////////////////////////////////////////////////////////////////

const samplerDecoderRev = 1,
    samplerMaxManifest = 1 << 20,       // bytes of JSON
    samplerMaxZones = 128,
    samplerMaxLayers = 8,
    samplerMaxSeconds = 20,             // one layer's sample
    samplerMaxFrames = 1 << 26;         // every layer together (128 MB of Int16)

// IMA-ADPCM's tables (the published algorithm)
const samplerImaSteps = new Int32Array([7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45,
    50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449,
    494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024,
    3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818,
    18500, 20350, 22385, 24623, 27086, 29794, 32767]),
    samplerImaIndex = new Int32Array([-1, -1, -1, -1, 2, 4, 6, 8, -1, -1, -1, -1, 2, 4, 6, 8]);

// the bytes of one IMA-ADPCM layer's block: int16 LE predictor, uint8 step index, a zero
// byte, then blockFrames 4-bit codes, the low nibble first
const samplerImaBlockBytes = blockFrames => 4 + blockFrames/2;

// one IMA-ADPCM code applied to the state { p: predictor, i: step index }; integers only
function samplerImaStep(state, code)
{
    const step = samplerImaSteps[state.i];
    let diff = step >> 3;
    if (code & 1) diff += step >> 2;
    if (code & 2) diff += step >> 1;
    if (code & 4) diff += step;
    let p = code & 8 ? state.p - diff : state.p + diff;
    state.p = p < -32768 ? -32768 : p > 32767 ? 32767 : p;
    const i = state.i + samplerImaIndex[code];
    state.i = i < 0 ? 0 : i > 88 ? 88 : i;
    return state.p;
}

// frames of IMA-ADPCM at bytes[at...] into a new Int16Array (samplerImaStep, inlined: this
// is the whole of a pack's load time)
function samplerImaDecode(bytes, at, frames, blockFrames)
{
    const out = new Int16Array(frames), blockBytes = samplerImaBlockBytes(blockFrames);
    for (let f = 0, block = at; f < frames; f += blockFrames, block += blockBytes)
    {
        let p = (bytes[block] | bytes[block + 1] << 8) << 16 >> 16, index = bytes[block + 2];
        if (index > 88)
            throw new Error('sample pack: bad IMA-ADPCM block');
        const end = Math.min(frames, f + blockFrames);
        for (let k = f, b = block + 4; k < end; ++k)
        {
            const code = (k - f) & 1 ? bytes[b++] >> 4 : bytes[b] & 15, step = samplerImaSteps[index];
            let diff = step >> 3;
            if (code & 1) diff += step >> 2;
            if (code & 2) diff += step >> 1;
            if (code & 4) diff += step;
            p = code & 8 ? p - diff : p + diff;
            p = p < -32768 ? -32768 : p > 32767 ? 32767 : p;
            index += samplerImaIndex[code];
            index = index < 0 ? 0 : index > 88 ? 88 : index;
            out[k] = p;
        }
    }
    return out;
}

// the pack's identity: FNV-1a 32 over the whole file, as 8 hex digits
function samplerHash(bytes)
{
    let h = 0x811C9DC5;
    for (let i = 0; i < bytes.length; ++i)
        h = Math.imul(h ^ bytes[i], 0x01000193);
    return (h >>> 0).toString(16).padStart(8, '0');
}

// a pack's bytes (a Uint8Array) to { id, rev, hash, decoderRev, sampleRate, velMap, zones, manifest };
// throws an Error on anything malformed or past the limits
function samplerDecode(bytes)
{
    const fail = why => { throw new Error('sample pack: ' + why); },
        isInt = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
    if (!(bytes instanceof Uint8Array) || bytes.length < 8)
        fail('too short');
    if (bytes[0] != 77 || bytes[1] != 71 || bytes[2] != 80 || bytes[3] != 75)
        fail('not an MGPK file');
    const length = (bytes[4] | bytes[5] << 8 | bytes[6] << 16 | bytes[7] << 24) >>> 0;
    if (length > samplerMaxManifest || 8 + length > bytes.length)
        fail('bad manifest length');
    let manifest;
    try
    {
        manifest = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(8, 8 + length)));
    }
    catch (e)
    {
        fail('manifest is not JSON');
    }
    const m = manifest, dataStart = 8 + length, dataLength = bytes.length - dataStart;
    if (!m || typeof m != 'object' || m.format !== 1)
        fail('unknown format');
    if (m.codec != 'pcm16' && m.codec != 'ima4')
        fail('unknown codec');
    if (m.decoderRev !== samplerDecoderRev)
        fail('unknown decoder revision');
    if (typeof m.id != 'string' || !/^[a-z0-9-]{1,40}$/.test(m.id) || !isInt(m.rev, 0, 1e6))
        fail('bad id or revision');
    if (!isInt(m.sampleRate, 8000, 96000))
        fail('bad sample rate');
    const blockFrames = m.codec == 'ima4' ? m.blockFrames : 0;
    if (m.codec == 'ima4' && !(isInt(blockFrames, 8, 65536) && blockFrames % 2 == 0))
        fail('bad block size');
    if (!Array.isArray(m.zones) || !m.zones.length || m.zones.length > samplerMaxZones)
        fail('bad zone count');
    const layerCount = Array.isArray(m.zones[0].layers) ? m.zones[0].layers.length : 0;
    if (!isInt(layerCount, 1, samplerMaxLayers))
        fail('bad layer count');
    if (!Array.isArray(m.velMap) || m.velMap.length != 4 || !m.velMap.every(v => isInt(v, 0, layerCount - 1)))
        fail('bad velocity map');

    let total = 0, last = -Infinity;
    const zones = m.zones.map(z =>
    {
        if (!z || !isInt(z.root, -60, 72) || !isInt(z.lo, -72, 84) || !isInt(z.hi, z.lo, 84) || z.lo > z.root || z.hi < z.root)
            fail('bad zone keys');
        if (z.lo <= last)
            fail('zones overlap or are out of order');
        last = z.hi;
        if (typeof z.cents != 'number' || !(Math.abs(z.cents) <= 100))
            fail('bad tuning correction');
        if (!Array.isArray(z.layers) || z.layers.length != layerCount)
            fail('zones differ in layer count');
        const layers = z.layers.map(l =>
        {
            if (!l || !isInt(l.frames, 1, samplerMaxSeconds*m.sampleRate) || !isInt(l.offset, 0, dataLength) || l.offset % 4)
                fail('bad layer');
            const need = m.codec == 'pcm16' ? l.frames*2 : Math.ceil(l.frames/blockFrames)*samplerImaBlockBytes(blockFrames);
            if (l.bytes !== need || l.offset + need > dataLength)
                fail('layer runs past the data');
            if (typeof l.gain != 'number' || !(l.gain >= 0 && l.gain <= 64))
                fail('bad gain');
            if ((total += l.frames) > samplerMaxFrames)
                fail('too many samples');
            // overnight 4: an optional sustain loop, [loopStart, loopEnd) in frames, at least
            // two kernels long, wholly inside the layer
            if ((l.loopStart !== undefined || l.loopEnd !== undefined) &&
                !(isInt(l.loopStart, samplerTaps, l.frames - 1) && isInt(l.loopEnd, l.loopStart + 2*samplerTaps, l.frames)))
                fail('bad loop');
            return l;
        });
        return { z, layers };
    });

    // every check passed: decode
    const decoded = zones.map(({ z, layers }) => ({ root: z.root, lo: z.lo, hi: z.hi, cents: z.cents,
        layers: layers.map(l =>
        {
            const at = dataStart + l.offset;
            let data;
            if (m.codec == 'pcm16')
            {
                data = new Int16Array(l.frames);
                for (let k = 0; k < l.frames; ++k)
                    data[k] = bytes[at + 2*k] | bytes[at + 2*k + 1] << 8 << 16 >> 16;
            }
            else
                data = samplerImaDecode(bytes, at, l.frames, blockFrames);
            return l.loopEnd ? { gain: l.gain, data, loopStart: l.loopStart, loopEnd: l.loopEnd } : { gain: l.gain, data };
        })
    }));
    samplerKernelTable(); // (made now, at load, so no note's render waits for it)
    return { id: m.id, rev: m.rev, hash: samplerHash(bytes), decoderRev: samplerDecoderRev, sampleRate: m.sampleRate,
        velMap: m.velMap.slice(), zones: decoded, manifest: m };
}

// the resampler's kernel: a Kaiser-windowed sinc, samplerTaps long, tabulated at
// samplerPhases fractional positions (made once, on first use)
const samplerTaps = 32, samplerPhases = 4096;
let samplerKernel;
function samplerKernelTable()
{
    if (samplerKernel)
        return samplerKernel;
    const half = samplerTaps/2, beta = 7.5,
        bessel = x => { let s = 1, t = 1; const q = x*x/4; for (let k = 1; k < 20; ++k) s += (t *= q/(k*k)); return s; }, // (I0)
        norm = 1/bessel(beta), table = new Float32Array((samplerPhases + 1)*samplerTaps);
    for (let p = 0; p <= samplerPhases; ++p)
    {
        // taps for an output point p/samplerPhases of the way past input sample half - 1
        let sum = 0;
        const row = new Float64Array(samplerTaps);
        for (let t = 0; t < samplerTaps; ++t)
        {
            const x = t - (half - 1) - p/samplerPhases, r = x/half;
            row[t] = (x ? Math.sin(Math.PI*x)/(Math.PI*x) : 1)*(Math.abs(r) < 1 ? bessel(beta*Math.sqrt(1 - r*r))*norm : 0);
            sum += row[t];
        }
        for (let t = 0; t < samplerTaps; ++t)
            table[p*samplerTaps + t] = row[t]/sum; // (each phase sums to exactly unity gain at DC)
    }
    return samplerKernel = table;
}

// the zone that plays a key: the one holding it, else the nearest (a pack's range is clamped)
function samplerZone(pack, key)
{
    let best = pack.zones[0], distance = Infinity;
    for (const zone of pack.zones)
    {
        const d = key < zone.lo ? zone.lo - key : key > zone.hi ? key - zone.hi : 0;
        if (d < distance)
            best = zone, distance = d;
    }
    return best;
}

// the kernel at u input samples from the output point (|u| < samplerTaps/2), from the table
function samplerKernelAt(kernel, u)
{
    const w = u + samplerTaps/2 - 1, t = Math.ceil(w);
    return t >= 0 && t < samplerTaps ? kernel[Math.round((t - w)*samplerPhases)*samplerTaps + t] : 0;
}

// one note: pitch in semitones from A3 (may be fractional), velBucket 0 to 3. Yields as it
// works; returns a Float32Array at musicRate, the note's whole ring (at most 8 seconds, as the
// DSP piano: only a key far below the pack's range would ring longer)
// seconds (overnight 4): a held note's length. A layer with a sustain loop plays its attack,
// then loops for as long as the note is held, then fades over samplerRelease; a layer
// without one ignores it and rings as recorded.
const samplerRelease = .2; // seconds
// tune: semitones on top of the pitch, the recording still the pitch's own (a drum's tuning knob, a copy to beat against)
function* samplerRenderSteps(pack, pitch, velBucket, seconds = 0, tune = 0)
{
    isFinite(pitch) || (pitch = 0);
    const bucket = Math.min(3, Math.max(0, Math.round(velBucket) || 0)),
        zone = samplerZone(pack, Math.round(pitch)), layer = zone.layers[pack.velMap[bucket]] || zone.layers[0],
        data = layer.data, frames = data.length, kernel = samplerKernelTable(), half = samplerTaps/2,
        step = 2**((pitch + tune - zone.root - zone.cents/100)/12)*pack.sampleRate/musicRate, // input samples per output sample
        scale = layer.gain/32768;
    if (layer.loopEnd && seconds > 0)
        return yield* samplerLoopSteps(layer, step, seconds);
    const length = Math.max(0, Math.min(8*musicRate, Math.floor((frames - 1)/step) + 1)),
        out = new Float32Array(length);

    // stepping up through the input (the usual case: the pack's rate is the lower)
    if (step <= 1)
        for (let i = 0; i < length;)
        {
            const end = Math.min(length, i ? i + 8192 : 64); // (the first few taps reach before the data)
            for (i = samplerRun(out, i, end, data, frames, kernel, step, scale); i < end; ++i)
            {
                const position = i*step, whole = Math.floor(position),
                    row = Math.round((position - whole)*samplerPhases)*samplerTaps, first = whole - (half - 1);
                let sum = 0;
                if (first >= 0 && first + samplerTaps <= frames)
                    for (let t = 0; t < samplerTaps; ++t)
                        sum += kernel[row + t]*data[first + t];
                else
                    for (let t = 0; t < samplerTaps; ++t)
                    {
                        const k = first + t;
                        if (k >= 0 && k < frames)
                            sum += kernel[row + t]*data[k];
                    }
                out[i] = sum*scale;
            }
            yield;
        }
    // skipping through it (a key far above the pack's range): the kernel stretched by the
    // step, so its cutoff falls to the player's half rate and nothing aliases
    else
        for (let i = 0; i < length;)
        {
            for (const end = Math.min(length, i + Math.max(256, Math.floor(8192/step))); i < end; ++i)
            {
                const position = i*step, reach = half*step;
                let sum = 0;
                for (let k = Math.max(0, Math.ceil(position - reach)), last = Math.min(frames - 1, Math.floor(position + reach)); k <= last; ++k)
                    sum += samplerKernelAt(kernel, (k - position)/step)*data[k];
                out[i] = sum*scale/step;
            }
            yield;
        }

    // cut short (a far-low key): 10 ms out, no click
    if (length < Math.floor((frames - 1)/step) + 1)
        for (let i = 0, fade = Math.min(length, Math.round(.01*musicRate)); i < fade; ++i)
            out[length - 1 - i] *= i/fade;
    return out;
}

// four output samples a turn, each the sum of its own 32 taps in order (one alone waits for each
// addition before the next; four abreast fill the wait). From i, all inside the data; returns
// how far it got (what is left, at either end, is the caller's)
function samplerRun(out, i, end, data, frames, kernel, step, scale)
{
    const reach = samplerTaps/2 - 1;
    if (Math.floor(i*step) < reach)
        return i;
    for (; i + 4 <= end && Math.floor((i + 3)*step) - reach + samplerTaps <= frames; i += 4)
        samplerFour(out, i, i*step, (i + 1)*step, (i + 2)*step, (i + 3)*step, data, kernel, scale);
    return i;
}
function samplerFour(out, i, pA, pB, pC, pD, data, kernel, scale)
{
    const wA = Math.floor(pA), wB = Math.floor(pB), wC = Math.floor(pC), wD = Math.floor(pD), reach = samplerTaps/2 - 1,
        fA = wA - reach, fB = wB - reach, fC = wC - reach, fD = wD - reach,
        rA = Math.round((pA - wA)*samplerPhases)*samplerTaps, rB = Math.round((pB - wB)*samplerPhases)*samplerTaps,
        rC = Math.round((pC - wC)*samplerPhases)*samplerTaps, rD = Math.round((pD - wD)*samplerPhases)*samplerTaps;
    let a = 0, b = 0, c = 0, d = 0;
    for (let t = 0; t < samplerTaps; ++t)
    {
        a += kernel[rA + t]*data[fA + t];
        b += kernel[rB + t]*data[fB + t];
        c += kernel[rC + t]*data[fC + t];
        d += kernel[rD + t]*data[fD + t];
    }
    out[i] = a*scale;
    out[i + 1] = b*scale;
    out[i + 2] = c*scale;
    out[i + 3] = d*scale;
}
// the same in a looped layer, from i to end (a multiple of four apart), none of whose taps reach a join
function samplerLoopRun(out, i, end, data, kernel, step, scale, ls, le, span)
{
    for (; i < end; i += 4)
        samplerFour(out, i, samplerLoopAt(i, step, ls, le, span), samplerLoopAt(i + 1, step, ls, le, span),
            samplerLoopAt(i + 2, step, ls, le, span), samplerLoopAt(i + 3, step, ls, le, span), data, kernel, scale);
    return i;
}
// where a looped layer is read for an output sample
function samplerLoopAt(i, step, ls, le, span)
{
    const position = i*step;
    return position >= le ? ls + (position - ls) % span : position;
}
// one output sample of a looped layer, its taps wherever they fall
function samplerLoopSample(position, data, kernel, le, span)
{
    const whole = Math.floor(position), row = Math.round((position - whole)*samplerPhases)*samplerTaps, first = whole - (samplerTaps/2 - 1);
    let sum = 0;
    for (let t = 0; t < samplerTaps; ++t)
    {
        const k = first + t;
        k >= 0 && (sum += kernel[row + t]*data[k >= le ? k - span : k]);
    }
    return sum;
}

// a looped layer held for seconds: the read position runs through the attack into the loop
// and goes round it; a kernel tap past the loop's end reads from just past its start (the
// builder baked a crossfade into the data before loopEnd, so the join is continuous). Then
// the release: a raised-cosine fade over samplerRelease.
function* samplerLoopSteps(layer, step, seconds)
{
    const data = layer.data, frames = data.length, ls = layer.loopStart, le = layer.loopEnd, span = le - ls,
        kernel = samplerKernelTable(), half = samplerTaps/2, scale = layer.gain/32768,
        release = Math.round(samplerRelease*musicRate),
        hold = Math.min(Math.round(seconds*musicRate), samplerMaxSeconds*musicRate - release),
        length = Math.max(0, hold + release), out = new Float32Array(length),
        tap = k => data[k >= le ? k - span : k];
    for (let i = 0; i < length;)
    {
        const end = Math.min(length, i + Math.max(256, Math.floor(8192/Math.max(1, step))));
        if (step <= 1)
        {
            // straight stretches at full speed, the notes' few samples about the joins one by one
            while (i < end)
            {
                const position = samplerLoopAt(i, step, ls, le, span), first = Math.floor(position) - (half - 1),
                    run = first < 0 ? 0 : Math.min(end - i, Math.floor((le - samplerTaps - 1 - first)/step) - 1);
                if (run >= 4)
                    i = samplerLoopRun(out, i, i + (run & ~3), data, kernel, step, scale, ls, le, span);
                else
                    out[i] = samplerLoopSample(position, data, kernel, le, span)*scale, ++i;
            }
        }
        else
            for (; i < end; ++i)
            {
                const position = samplerLoopAt(i, step, ls, le, span), reach = half*step;
                let sum = 0;
                for (let k = Math.max(0, Math.ceil(position - reach)), last = Math.floor(position + reach); k <= last; ++k)
                    sum += samplerKernelAt(kernel, (k - position)/step)*tap(k >= le + span ? k - span : k); // (a stretched kernel may reach a whole loop past the end)
                out[i] = sum*scale/step;
            }
        yield;
    }
    for (let i = Math.max(0, hold); i < length; ++i)
        out[i] *= .5 + .5*Math.cos(Math.PI*(i - hold + 1)/release);
    return out;
}

// the same, at once (tools and tests)
function samplerRender(pack, pitch, velBucket, seconds)
{
    for (const steps = samplerRenderSteps(pack, pitch, velBucket, seconds);;)
    {
        const s = steps.next();
        if (s.done)
            return s.value;
    }
}

'use strict';

// piano-table.js - the CC0 upright measured, for the synthesized piano (piano.js)
// Made by tools/piano-measure.js --emit from VSCO-2 CE's "Upright Piano" (Simon Dalzell /
// Ivy Audio, Versilian Studios; CC0): do not edit. Per recorded key: [MIDI key, cents from
// equal temperament, stiffness B, then three dynamics (soft, medium, loud)], each [the early
// decay in dB a second at 0 Hz and its rise per kHz, the late decay the same, the late
// stage's level against the start in dB, then each partial's level in dB (-99: not found)].
// Each dynamic is brought to the medium one's loudness at its key.
const pianoTable = [[21,-6.33,0.00069,[12.3,0.284,2.69,4.9,-6.4,-63,-49.5,-40.5,-30,-27,-33.5,-36,-41.5,-47.5,-38,-31.5,-34.5,-39,-44.5,-39,-45,-55,-62,-58.5,-58,-59,-56,-56,-53.5,-63.5,-78,-76.5,-74,-76,-73,-73,-69.5,-81,-83,-78,-77.5,-76.5,-84,-78.5,-83.5],[10.9,6.29,2.58,6.73,-6.8,-57,-48,-40.5,-30.5,-27.5,-33.5,-36,-40.5,-48,-40,-32.5,-34,-39,-42.5,-36.5,-42.5,-50.5,-60.5,-56.5,-56.5,-54,-47,-55,-51,-56.5,-67,-69,-63,-63,-65.5,-59.5,-53,-64,-67,-73.5,-63.5,-62.5,-68,-65.5,-75.5],[9.94,12.4,2.16,7.89,-6.8,-57.5,-48,-41.5,-31,-27.5,-34.5,-36,-41.5,-49,-38.5,-31.5,-34,-39,-41.5,-35.5,-41.5,-49,-58.5,-54.5,-51.5,-50,-48.5,-46,-45,-52,-68,-60.5,-58.5,-58.5,-56,-50.5,-47.5,-52.5,-54.5,-64.5,-53,-51,-49.5,-52,-52.5]],[25,-15.79,0.000465,[7.28,0,5.03,0,-4,-64,-50.5,-38.5,-26,-34,-31.5,-32,-37.5,-44,-43.5,-44,-50,-41,-56.5,-54,-65,-69,-75.5,-73,-69,-69.5,-77,-74.5,-83.5,-82.5,-83,-86,-72,-78.5,-76.5,-81.5,-90,-85.5,-89.5,-94,-96.5,-96,-96,-97],[8.3,6.82,2.99,3.89,-4.5,-59.5,-47.5,-39,-26,-33.5,-33.5,-32.5,-39,-46,-40.5,-40.5,-47.5,-36,-53.5,-45,-57.5,-62.5,-67,-61,-56.5,-54,-57,-58.5,-65.5,-58.5,-63,-70,-52.5,-53,-52.5,-58,-73,-65,-75.5,-78,-85.5,-78.5,-69.5,-77,-81.5],[9.58,11.9,2.97,5.33,-5.4,-55.5,-47.5,-39,-27,-34,-35.5,-30,-37,-42.5,-40.5,-40,-48,-35,-52,-43,-55,-56,-63.5,-70.5,-53,-49.5,-53.5,-54,-60,-56,-56,-63,-49,-43.5,-42.5,-48.5,-54.5,-56.5,-63,-63.5,-66.5,-65.5,-50.5,-56.5,-62.5]],[29,-2.31,0.000399,[3.15,15.2,6.31,0,-4,-62,-39,-27.5,-38.5,-29.5,-34,-38.5,-46,-74.5,-64,-62,-57,-67,-73.5,-75.5,-75,-75,-86.5,-89,-85,-87,-84,-81.5,-81,-81,-83,-92.5,-96,-97.5,-97,-98.5],[7.47,0,4.27,0.982,-3.4,-53,-39.5,-28,-39.5,-30,-33,-35,-42,-65.5,-55,-53.5,-49.5,-61.5,-60,-65.5,-62,-58,-78,-72,-61,-64.5,-57.5,-55,-56.5,-57,-63,-72,-72.5,-69.5,-72.5,-76.5,-84.5,-80.5,-80.5,-90.5,-92.5,-88.5,-93,-91,-95],[8.8,1.86,5.74,0.591,-3.7,-48.5,-38.5,-27.5,-40,-31.5,-32.5,-34.5,-40.5,-61,-52,-51.5,-48.5,-56,-58.5,-52.5,-62.5,-52.5,-73.5,-70.5,-59.5,-56,-54,-46.5,-46.5,-48,-53.5,-55,-58,-58.5,-61.5,-61,-69,-67.5,-66,-75,-74.5,-72.5,-71,-65,-74]],[33,-12.77,0.000337,[3,8.84,5.97,0,-3,-62,-29,-30.5,-30,-32.5,-40,-40,-55.5,-67,-63.5,-58.5,-63.5,-67,-63.5,-68.5,-66.5,-77.5,-86,-90.5,-83.5,-87,-91,-92.5,-91,-89.5,-76,-94.5,-99,-99,-95],[3.68,2.72,5.51,0,-3.9,-51.5,-29,-30.5,-29.5,-34,-41,-37.5,-51.5,-69.5,-53,-49,-53,-64.5,-54.5,-50,-45.5,-56,-70.5,-64,-56.5,-59,-62,-64.5,-52.5,-64.5,-59.5,-68,-75.5,-66,-61.5,-70,-74.5,-68.5,-69.5,-75.5,-79,-82.5,-89,-80.5,-87],[4.65,3.5,5.87,0.429,-3,-53,-29,-30,-30,-35.5,-41.5,-38.5,-48,-66.5,-50,-46,-47.5,-52.5,-56,-52.5,-45,-52.5,-64,-61,-55.5,-57,-58.5,-60.5,-58,-53,-53.5,-58.5,-71.5,-62,-60,-65.5,-56,-55,-63.5,-74,-68,-72.5,-69.5,-72.5,-71]],[37,-11.81,0.000245,[7.51,10.6,3.97,0,-13.2,-57,-23,-20,-33.5,-40.5,-41.5,-51,-55.5,-69.5,-63.5,-70,-71,-73,-76.5,-74,-78,-84.5,-87.5,-88,-90.5,-92.5,-89,-88.5,-91,-92.5,-91.5,-89.5,-87.5,-91.5,-95,-100],[21.4,0,1.91,1.6,-5.9,-50,-23.5,-19.5,-31.5,-40.5,-38,-44.5,-46.5,-59.5,-49.5,-53.5,-56,-53.5,-56,-47,-48.5,-63,-69,-73,-77.5,-69.5,-77.5,-75.5,-68,-73.5,-80,-90.5,-68.5,-83,-83,-82,-92.5],[23.7,0,1.69,2.27,-5.8,-49,-23.5,-20,-30.5,-41.5,-37,-42.5,-45.5,-57,-44,-52.5,-55,-50,-52,-40,-43,-56,-60.5,-67,-73,-62,-67.5,-61.5,-56,-63,-72,-77,-57,-79,-77,-68,-72.5,-78,-81,-82.5,-93.5,-93.5,-93.5,-81,-80.5]],[41,-15.08,0.000234,[13.6,0,3.4,0,-6.4,-32.5,-31,-26,-31,-33.5,-41.5,-45,-54,-77.5,-62,-58.5,-58,-69.5,-60.5,-74,-76,-90,-98,-91,-85.5,-82.5,-91,-96],[12.1,0,3.18,1.04,-7.3,-33,-32,-26.5,-31,-34,-40,-39,-48.5,-72.5,-51,-45,-42.5,-48,-42.5,-50,-50,-53,-73,-64.5,-73,-63.5,-70,-65.5,-75.5,-68.5,-82.5,-78,-72,-76,-83,-95.5,-94.5,-85.5,-96.5,-94,-98,-99,-96.5,-91.5,-93],[12.9,0,3.06,1.56,-6.4,-33,-36,-26,-31,-34.5,-41,-39.5,-43.5,-66,-49.5,-44,-39,-47,-42.5,-44,-48,-50.5,-71.5,-64,-62.5,-55.5,-65,-60.5,-66.5,-60.5,-70.5,-70,-64.5,-78,-74,-80,-75.5,-71.5,-84,-86,-87,-90,-99,-75.5,-80.5]],[45,-15.74,0.000225,[3,46.3,4.84,0,-5.3,-25.5,-32,-34,-52.5,-56.5,-63.5,-64.5,-82,-90.5,-85.5,-96],[14.9,0,2.64,0,-7,-29,-30.5,-28,-38.5,-41,-49.5,-52,-55.5,-72,-65.5,-66,-76,-65,-72.5,-72,-75.5,-77.5,-97.5,-96,-91,-93,-99,-97,-88,-92,-99,-99,-100.5],[12,5.63,2.97,0.237,-5.3,-29.5,-28.5,-29.5,-39,-42,-49,-51,-55,-67,-53.5,-64,-63,-60.5,-65.5,-60,-78.5,-68,-89.5,-79,-76.5,-81.5,-83.5,-82,-77,-79,-87.5,-97,-88,-94,-96,-92,-93.5]],[49,-2.49,0.000157,[24.6,0,6.25,11.2,-11.4,-24,-27.5,-37,-46,-54.5,-58.5,-69.5,-66,-77.5,-81.5,-87.5,-94,-85,-91,-89.5,-89.5,-100],[26.1,0,4.51,0,-6.7,-26,-25.5,-34,-42,-44.5,-46.5,-49.5,-62,-65.5,-55,-72.5,-72,-76,-71.5,-79.5,-76.5,-81.5,-103,-90,-93,-100,-98.5,-99,-93.5,-95,-103],[20.3,0,3.01,1.61,-8.2,-24.5,-27,-33,-42,-39.5,-48.5,-46.5,-54,-63,-45.5,-66,-61.5,-58,-63,-64,-60.5,-64.5,-80.5,-74,-76.5,-77,-78.5,-82.5,-77.5,-74,-85,-88,-91.5,-99,-99,-91]],[53,-2.66,0.000362,[6.56,9.65,4.4,0,-12.2,-31,-35,-41.5,-58,-67.5,-60,-67.5,-77,-97.5,-99,-100],[9.75,14.5,3.92,0.577,-14.6,-33,-33,-39.5,-48,-67,-52,-50,-63.5,-73.5,-80,-80.5,-93,-101.5,-95.5,-86,-93,-100,-99,-99,-99,-99,-103,-99,-104.5],[13.7,12.7,2.97,1.7,-12.8,-33.5,-33,-38.5,-44.5,-57.5,-49,-46.5,-50.5,-60,-61.5,-69,-78,-66.5,-71.5,-74,-68,-75.5,-84.5,-95.5,-81.5,-87.5,-87,-97.5,-91,-95.5]],[57,-1,0.000319,[8.38,19,7.6,0,-9.9,-32,-32.5,-41.5,-66,-69,-74,-80.5,-99,-99,-99,-99,-83,-93,-99,-94],[11.4,18.8,6.59,0,-11.7,-34.5,-31.5,-39.5,-57,-53,-55,-61.5,-69.5,-102,-87,-89.5,-95.5,-90.5,-88.5,-92.5,-96.5],[21.9,3.24,4.6,2.15,-12.6,-35,-31.5,-38.5,-44,-54,-56,-56.5,-58.5,-82,-61.5,-73.5,-74,-61,-63.5,-77.5,-69,-92,-99,-99,-94.5]],[61,0.46,0.000395,[23.3,0,5.79,0,-9.7,-33.5,-36,-61.5,-63,-69.5,-69,-79,-86.5,-99,-97,-96.5,-99,-96.5,-99,-96],[20.6,0,0.4,3.41,-12.8,-38,-33,-47,-52,-50.5,-67,-70.5,-68,-93.5,-91,-87,-92,-98,-96,-92.5,-102.5],[17.8,8.32,0.4,3.87,-10.2,-48,-32,-48.5,-51.5,-48.5,-57.5,-60.5,-54.5,-82.5,-63,-69,-84.5,-80,-77.5,-80,-79.5]],[65,0.05,0.000486,[26.7,0,0.4,5.8,-10.8,-26,-48.5,-69,-80.5,-90.5,-83,-98.5,-101],[30.1,0,0.514,5.29,-15.7,-26,-41.5,-59.5,-59.5,-86.5,-72.5,-78.5,-77.5,-100],[28,2.53,1.78,2.15,-17.9,-26.5,-35,-46,-52,-59.5,-52.5,-65,-53.5,-81.5,-76.5,-77.5,-80,-81.5,-86,-84,-94]],[69,0.9,0.000665,[31.6,0,1.91,3.11,-18.5,-24,-54.5,-55,-82,-78,-86,-89.5],[31.1,4.67,1.81,3.15,-15.1,-24,-45.5,-43.5,-53.5,-53,-65.5,-67,-85.5],[25.1,5.97,2.01,3.09,-17.8,-25,-37,-34,-45,-41.5,-60.5,-48,-58.5,-67.5,-66,-89.5,-99,-83,-86.5]],[73,3.24,0.000879,[25,3.5,4.59,0.443,-19.3,-27,-64.5,-63.5,-79,-79,-83,-86.5,-99,-99,-99,-99,-99,-96.5],[28.6,5.98,7.87,0,-16.5,-27,-54.5,-57,-69.5,-80.5,-86.5,-98,-99,-100.5],[29.3,0.077,9,0,-19,-27,-48,-44.5,-51,-57,-65.5,-80.5,-79,-85.5]],[77,2.19,0.00127,[44.7,0,5.52,0,-17.4,-32.5,-59,-74.5,-83,-70],[42.9,0,1.18,3.01,-19.3,-32.5,-51,-78,-75,-79,-95,-95.5],[47.1,0,2.97,2.57,-19.4,-33.5,-41.5,-61,-61,-59,-74.5,-76.5,-78.5,-85,-92]],[81,5.33,0.0000876,[25.1,0,4.03,0.447,-17.1,-37,-60.5,-66.5,-82.5],[3,27.2,2.46,2.28,-13.6,-37,-65.5,-74,-94.5],[28.5,4.11,1.74,4.34,-17.3,-37,-51,-63.5,-78,-84.5,-96.5,-99.5]],[85,13.09,0.00294,[16.6,0,6.52,0,-12.5,-33,-70,-69],[3,21.1,4.92,1.96,-13.9,-33,-61,-77.5,-96],[3,19.1,5.76,2.52,-17.7,-33.5,-51.5,-59,-77,-84.5,-88.5,-100]],[89,13,0.00355,[29.3,0,6.37,0,-21.5,-39.5,-68,-78],[28.3,0.607,9.48,0,-18.9,-39.5,-69,-81.5,-92.5,-99.5],[26.4,4.69,5.97,1.92,-23.3,-39.5,-54,-66.5]],[93,12.85,0.00381,[11.9,0,6.9,0,-15.4,-36.5,-72.5],[35.8,0,8.01,0,-15.9,-36.5,-68,-93.5],[31.3,0,9.56,0,-19.2,-36.5,-67]],[97,12.74,0,[43,0,4.02,0,-30,-36.5],[41.6,0,7.88,0,-25.5,-36.5,-73],[32.5,0,8.32,0,-30,-36.5,-74]],[101,27.76,0,[41.7,0,13.7,0,-25.1,-50.5],[57.7,0,21.7,0,-21.1,-50.5],[30.3,0,18.6,0,-25.2,-50.5,-98.5]],[105,40.06,0,[59.7,0,3.61,0,-30,-49],[52.3,0,30.9,0,-21.9,-49],[31.5,0,45.7,0,-5.8,-49]],[108,55.77,0,[31.5,0,10.2,0,-12,-47],[31.5,0,18.6,0,-30,-47],[31.5,0,16.5,0,-30,-47]]];

'use strict';

///////////////////////////////////////////////////////////////////////////////
// piano.js - the piano: its own voice
//
// Stacked harmonics (additive synthesis). A struck piano string rings at its fundamental
// and at overtones a little sharp of whole multiples (a stiff string's inharmonicity);
// the hammer's place on the string shapes how loud each overtone is; each overtone dies
// at its own rate, the high ones first, in two stages (a quick fall, then a long ring);
// and each note is three strings a hair out of tune with each other, which is the slow
// beating that makes a piano sound like a piano. A short burst of filtered noise is the
// hammer's thump.
//
// Knobs: brightness (how much of the overtones), hardness (the hammer: a harder one is
// louder in the highs and thumps more), sustain (how long it rings; low notes always
// ring longer than high ones).
//
// A note is rendered once per pitch at its whole ring (at most 8 seconds) and the bake
// fades it at the note's end, as a damper would (type.damp; bake.js). Everything is
// repeatable: the thump's noise comes from a fixed generator, not Math.random.
//
// Called from: instruments.js instrumentRender (through instrumentTypes.piano).
///////////////////////////////////////////////////////////////////////////////

// the note's fundamental in Hz, how long it rings (seconds to -60 dB), and its samples
function pianoNote(knobs, pitch)
{
    isFinite(pitch) || (pitch = 0);
    const f0 = Math.min(4186, Math.max(27.5, 220*2**(pitch/12))),
        ring = Math.min(8, Math.max(.6, (1.2 + 6*knobs[2])*Math.sqrt(220/f0)));
    return { f0, ring, length: Math.round(ring*musicRate) };
}

// the hammer's thump: noise, darker for a soft hammer, gone in a few milliseconds
function pianoThump(out, hardness, level)
{
    let seed = 12345, lo = 0;
    const smooth = .15 + .6*hardness, count = Math.min(out.length, Math.round(.03*musicRate));
    for (let i = 0; i < count; ++i)
    {
        seed = Math.imul(seed, 1103515245) + 12345 | 0;
        lo += smooth*((seed >>> 16)/32768 - 1 - lo);
        out[i] += lo*level*Math.exp(-i/(.004*musicRate));
    }
}

// the attack's first 1.5 ms ramp in (no click), then the whole note to a peak of .3
function pianoFinish(out)
{
    const ramp = Math.round(.0015*musicRate);
    for (let i = 0; i < ramp && i < out.length; ++i)
        out[i] *= i/ramp;
    let peak = 0;
    for (const x of out)
        peak = Math.max(peak, Math.abs(x));
    const gain = peak ? .3/peak : 0;
    for (let i = 0; i < out.length; ++i)
        out[i] *= gain;
    return out;
}

// the piano as the player uses it: stacked harmonics. A generator that yields after each
// overtone (a whole note is 20 to 70 ms of work: too much for one slice of a bake)
function* pianoRenderSteps(knobs, pitch)
{
    const [bright, hard, sustain] = knobs, { f0, ring, length } = pianoNote(knobs, pitch), out = new Float32Array(length),
        stiffness = .00004 + .00012*Math.sqrt(220/f0),   // low strings are stiffer: their overtones run sharper
        rolloff = 1.9 - 1.1*bright,                      // how fast the overtones fall away
        base = 6.91/ring,                                // the fundamental's decay rate, to -60 dB at ring
        cents = .5 + .7*(1 - sustain),                   // how far apart the three strings are
        strings = [-cents, 0, cents].map(c => 2**(c/1200));

    for (let n = 1; n < 40; ++n)
    {
        const fn = f0*n*Math.sqrt(1 + stiffness*n*n);
        if (fn > musicRate*.42)
            break; // (above that it would alias)

        // the hammer strikes an eighth of the way along: its overtones there are quiet;
        // a hard hammer lifts the highs
        const amp = (.15 + Math.abs(Math.sin(n*Math.PI/8)))/n**rolloff*(1 + 2.5*hard*(n - 1)/(n + 6)),
            rate = base*(1 + (n - 1)*(.18 + .25*(1 - sustain))),
            fast = Math.exp(-3.5*rate/musicRate), slow = Math.exp(-rate/musicRate);

        for (const detune of strings)
        {
            // a sine by recurrence (y' = k*y - y''): far quicker than Math.sin per sample
            const w = 2*Math.PI*fn*detune/musicRate, k = 2*Math.cos(w), phase = n*1.7 + detune*9;
            let y1 = Math.sin(phase), y2 = Math.sin(phase - w), e1 = .65*amp/3, e2 = .35*amp/3;
            for (let i = 0; i < length; ++i)
            {
                out[i] += (e1 + e2)*y1;
                const y = k*y1 - y2;
                y2 = y1;
                y1 = y;
                e1 *= fast;
                e2 *= slow;
                if (!(i & 1023) && e1 + e2 < 1e-6*amp)
                    break; // this overtone has died away
            }
            yield;
        }
    }
    pianoThump(out, hard, .02 + .1*hard);
    return pianoFinish(out);
}

// the same, at once (tests)
function pianoRender(knobs, pitch)
{
    for (const steps = pianoRenderSteps(knobs, pitch);;)
    {
        const s = steps.next();
        if (s.done)
            return s.value;
    }
}

// ---- Pass 3: the piano's second revision (instrument.voiceRev = 2) ----
// With a sample pack registered (sampler.js) a revised piano plays the recorded piano; without
// one, this revised synthesis is the fallback. What it changes from the first revision:
//   - REGISTER LOUDNESS: no note is normalised to a peak of .3 any more (that made a high
//     note as loud as a low one and flattened the register's balance). One fixed gain, so a
//     note's own physics sets its level: more strings' energy low, a gentler roll-off high.
//   - VELOCITY: a soft key strikes with a softer hammer, so it is darker, not only quieter
//     (the bake still scales it by its velocity once). velBucket 0..3 lowers the hammer's
//     hardness and steepens the overtones' fall.
//   - THE HAMMER: felt, not a click. The overtones swell in over a few milliseconds, the high
//     ones a little later than the low (a felt hammer stays on the string a moment), and the
//     thump is quieter and darker.
// The pedal and its damper are the bake's (bake.js THE PEDAL).
const pianoVelHard = [-.4, -.25, -.1, .05], pianoVelRoll = [.5, .3, .12, 0];
// the fixed gain, semitones from A3. Measured (Checkpoint 1): with it, a note's RMS over
// its first second falls about 1.25 dB an octave up the keyboard, and the middle of the
// keyboard matches the first revision's level, so the two hands' balance in a song holds.
const pianoRegisterGain = pitch => .175*(pitch < -24 ? 1 + Math.min(24, -24 - pitch)/48 : 1);

// THE MEASURED PIANO (Overnight 4, workstream 5): the revised piano's synthesized voice, made
// from the CC0 upright's own measurements (piano-table.js, tools/piano-measure.js): every
// partial at its measured, stretched frequency (the key's tuning and stiffness B), its
// measured level for the dynamic, and two decays, the prompt sound and the aftersound
// (Bank, Zambon and Fontana, "A Modal-Based Real-Time Piano Synthesizer", IEEE TASLP 2010:
// the two-stage decay of coupled strings), each partial on two strings a fraction of a cent
// apart, so it beats. Keys and dynamics between the recorded ones are interpolated (levels as
// amplitudes, decays and tuning linearly). The knobs: brightness tilts the partials; hardness
// moves the dynamic (with the velocity); sustain stretches the aftersound. A felt thump at the
// attack. The damper is the bake's (bake.js THE PEDAL).
const pianoSynthGain = 8.2; // (the table is the recordings at their own level, about 18 dB under the sampled pack's calibrated level at every register: measured at A1 to A6, the middle velocity tier)
const pianoVelDynamic = [0, .7, 1.3, 2];

// EVEN KEYS (review of 2026-12-30): the recordings, and the table measured from them, have each key as loud as it was played and
// as the room had it: 7.4 dB up from C#4 to A4, then 14.5 down by A5, the same at every strike. Both pianos are brought four fifths of the
// way to one straight fall, .35 dB a semitone (level below A1), so the register's own balance and a fifth of each key's own
// difference stay. How hard a note is struck, and how that varies from note to note, is the song's (its velocities), and not touched.
// pianoEven: the gain for a key that is at a level (dB RMS over its first half second), 8 dB either way at the most. a3: the
// fall's level at A3, set for each piano so that a baked Piano song is as loud as it was
const pianoEven = (level, pitch, a3) => 10**(Math.max(-8, Math.min(8, .8*(a3 - .35*Math.max(-24, pitch) - level)))/20);
// the table's keys' own levels: the mean of the four touches with the knobs in the middle, before this
const pianoTableLevel = [-14.6, -14.5, -15.6, -14.9, -10.1, -14.4, -16, -14.9, -22.1, -22.5, -26, -20.4, -19.3, -22.7, -29.4, -33.6, -28.7, -37.1, -32.9, -34.5, -49.3, -47.6, -44.3];
// a recorded key's, measured the first time it is played (its zone's other keys play it a little higher, as loud but for .2 dB a key)
const pianoLayerLevels = new WeakMap;
function pianoLayerLevel(layer, rate)
{
    let level = pianoLayerLevels.get(layer);
    if (level === undefined)
    {
        const half = Math.round(.5*rate);
        let e = 0;
        for (let i = 0; i < half && i < layer.data.length; ++i)
            e += layer.data[i]**2;
        pianoLayerLevels.set(layer, level = 10*Math.log10(e/half*(layer.gain/32768)**2 + 1e-12));
    }
    return level;
}

function* pianoMeasuredSteps(knobs, pitch, velBucket)
{
    const T = pianoTable, b = Math.min(3, Math.max(0, velBucket|0)), [bright, hard0, sustain] = knobs,
        midi = Math.min(T[T.length - 1][0], Math.max(T[0][0], 57 + pitch));
    let i = 0;
    while (i < T.length - 2 && T[i + 1][0] < midi)
        ++i;
    const wk = Math.min(1, Math.max(0, (midi - T[i][0])/(T[i + 1][0] - T[i][0]))),
        dyn = Math.min(2, Math.max(0, pianoVelDynamic[b] + (hard0 - .5)*1.2)), d0 = Math.min(1, Math.floor(dyn)), wd = dyn - d0;
    // the four sources and their weights
    const sources = [[T[i], 1 - wk], [T[i + 1], wk]].flatMap(([row, w]) => [[row, row[3 + d0], w*(1 - wd)], [row, row[4 + d0], w*wd]]).filter(x => x[2] > 0);
    const mix = get => sources.reduce((sum, [row, dy, w]) => sum + w*get(row, dy), 0);
    // (overnight 5: the fundamental in equal temperament, as the sample pack plays its recordings,
    // corrected zone by zone: the table's own cents, the recordings' raw tuning, ran -16 to +56, and
    // this piano read 20 cents off the sampled one at both ends; the measured stiffness still
    // stretches the overtones)
    const cents = 0, B = Math.exp(mix(row => Math.log(Math.max(1e-5, row[2])))),
        f0 = 440*2**((57 + pitch - 69 + cents/100)/12);
    const top = Math.max(...sources.map(([, dy]) => dy.length - 5)), np = Math.LN10/20;
    const parts = [];
    for (let n = 1; n <= top; ++n)
    {
        const fn = f0*n*Math.sqrt(1 + B*n*n);
        if (fn > musicRate*.42)
            break;
        let amp = mix((row, dy) => n + 4 < dy.length && dy[n + 4] > -98 ? 10**(dy[n + 4]/20) : 0);
        if (amp <= 0)
            continue;
        amp *= 10**((bright - .5)*8*Math.log2(n)/20); // (brightness: about 4 dB an octave of partials either way)
        const k = fn/1000, r1 = mix((row, dy) => dy[0] + dy[1]*k)*(1.2 - .4*sustain), r2 = mix((row, dy) => dy[2] + dy[3]*k)*(1.5 - sustain),
            late = 10**(mix((row, dy) => dy[4])/20);
        parts.push({ n, fn, amp, d1: Math.exp(-r1*np/musicRate), d2: Math.exp(-r2*np/musicRate), late, r2 });
    }
    if (!parts.length)
        return new Float32Array(0); // (a key so far over a piano's top that nothing of it can be heard)
    // how long it rings: the partials' aftersound to -70 dB, the longest of the strong ones, at most 8 s
    const strongest = Math.max(...parts.map(p => p.amp)),
        ring = Math.min(8, Math.max(.6, ...parts.filter(p => p.amp > .05*strongest).map(p => 70/(p.r2 || 1)))),
        length = Math.round(ring*musicRate), out = new Float32Array(length);
    // two strings a fraction of a cent apart (by the key, the same every time), the attack's
    // rise a little slower for a softer hammer
    const spread = .25 + .35*Math.abs(Math.sin(57 + Math.round(pitch)*12.9898)%1), hard = Math.min(1, Math.max(0, hard0 + (b - 2)*.15));
    for (const p of parts)
    {
        const rise = Math.round(musicRate*(.0015 + .0004*Math.min(p.n, 12)*(1.4 - hard)));
        for (const sign of [-1, 1])
        {
            const w = 2*Math.PI*p.fn*2**(sign*spread/1200)/musicRate, k = 2*Math.cos(w), phase = p.n*1.7 + sign*.9;
            let y1 = Math.sin(phase), y2 = Math.sin(phase - w), e1 = (1 - p.late)*p.amp/2, e2 = p.late*p.amp/2;
            for (let t = 0; t < length; ++t)
            {
                out[t] += (e1 + e2)*y1*(t < rise ? .5 - .5*Math.cos(Math.PI*t/rise) : 1);
                const y = k*y1 - y2;
                y2 = y1, y1 = y;
                e1 *= p.d1, e2 *= p.d2;
                if (!(t & 1023) && e1 + e2 < 1e-5*strongest)
                    break;
            }
            yield;
        }
    }
    // the felt thump
    let seed = 12345, lo = 0;
    const smooth = .06 + .25*hard, count = Math.min(length, Math.round(.025*musicRate)), level = (.02 + .05*hard)*strongest;
    for (let t = 0; t < count; ++t)
    {
        seed = Math.imul(seed, 1103515245) + 12345 | 0;
        lo += smooth*((seed >>> 16)/32768 - 1 - lo);
        out[t] += lo*level*Math.exp(-t/(.005*musicRate))*(t < 44 ? t/44 : 1);
    }
    const gain = pianoSynthGain*pianoEven(pianoTableLevel[i]*(1 - wk) + pianoTableLevel[i + 1]*wk, pitch, -19.1);
    for (let t = 0; t < length; ++t)
        out[t] *= gain;
    return out;
}

// the revised piano: the sampled upright with its pack, else Pass 3's synthesized voice.
// (The measured piano is its own type for now, mpiano, below: making it this fallback moves a
// pinned seam residual (tests/pass3.test.js, the first reverb at size 1), the owner's call.)
function* pianoRenderSteps2(knobs, pitch, seconds, velBucket = 2, rev = 2, pack)
{
    if (pack)
    {
        const out = yield* synthShapedSteps(synthShapes.piano, knobs, pitch, pack.pack, velBucket, 0), zone = samplerZone(pack.pack, Math.round(pitch)),
            gain = pianoEven(pianoLayerLevel(zone.layers[pack.pack.velMap[velBucket]] || zone.layers[0], pack.pack.sampleRate), pitch, -20.4);
        for (let i = 0; i < out.length; ++i)
            out[i] *= gain;
        return out;
    }
    return yield* pianoRenderStepsPass3(knobs, pitch, seconds, velBucket);
}

// Pass 3's synthesized voice
function* pianoRenderStepsPass3(knobs, pitch, seconds, velBucket = 2)
{
    const b = Math.min(3, Math.max(0, velBucket|0)), [bright, hard0, sustain] = knobs,
        hard = Math.min(1, Math.max(0, hard0 + pianoVelHard[b])),
        { f0, ring, length } = pianoNote(knobs, pitch), out = new Float32Array(length),
        stiffness = .00004 + .00012*Math.sqrt(220/f0),
        rolloff = 1.9 - 1.1*bright + pianoVelRoll[b],
        base = 6.91/ring,
        cents = .5 + .7*(1 - sustain),
        strings = [-cents, 0, cents].map(c => 2**(c/1200));

    for (let n = 1; n < 40; ++n)
    {
        const fn = f0*n*Math.sqrt(1 + stiffness*n*n);
        if (fn > Math.min(musicRate*.42, 9000 + 3000*hard))
            break; // (the felt keeps a piano's highs below this; above .42 of the rate it would alias)

        const amp = (.15 + Math.abs(Math.sin(n*Math.PI/8)))/n**rolloff*(1 + 1.6*hard*(n - 1)/(n + 6)),
            rate = base*(1 + (n - 1)*(.18 + .25*(1 - sustain))),
            fast = Math.exp(-3.5*rate/musicRate), slow = Math.exp(-rate/musicRate),
            // the overtone swells in: 2 ms for the fundamental, longer up the series and for
            // a softer hammer
            rise = Math.round(musicRate*(.002 + .0006*Math.min(n, 12)*(1.4 - hard)));

        for (const detune of strings)
        {
            const w = 2*Math.PI*fn*detune/musicRate, k = 2*Math.cos(w), phase = n*1.7 + detune*9;
            let y1 = Math.sin(phase), y2 = Math.sin(phase - w), e1 = .65*amp/3, e2 = .35*amp/3;
            for (let i = 0; i < length; ++i)
            {
                out[i] += (e1 + e2)*y1*(i < rise ? .5 - .5*Math.cos(Math.PI*i/rise) : 1);
                const y = k*y1 - y2;
                y2 = y1;
                y1 = y;
                e1 *= fast;
                e2 *= slow;
                if (!(i & 1023) && e1 + e2 < 1e-6*amp)
                    break;
            }
            yield;
        }
    }
    // a felt thump: quieter and darker than the first revision's
    let seed = 12345, lo = 0;
    const smooth = .06 + .25*hard, count = Math.min(length, Math.round(.025*musicRate)), level = .008 + .03*hard;
    for (let i = 0; i < count; ++i)
    {
        seed = Math.imul(seed, 1103515245) + 12345 | 0;
        lo += smooth*((seed >>> 16)/32768 - 1 - lo);
        out[i] += lo*level*Math.exp(-i/(.005*musicRate))*(i < 44 ? i/44 : 1);
    }
    // one fixed gain for every note, by register: no per-note normalising
    const gain = pianoRegisterGain(pitch);
    for (let i = 0; i < length; ++i)
        out[i] *= gain;
    return out;
}

// the voice the player calls: the first revision unchanged, or the second (instruments.js
// calls with velBucket, rev and pack only for a voiceRev 2 instrument)
function* pianoVoiceSteps(knobs, pitch, seconds, velBucket, rev, pack)
{
    return yield* (rev == 2 ? pianoRenderSteps2(knobs, pitch, seconds, velBucket, rev, pack) : pianoRenderSteps(knobs, pitch));
}

instrumentTypes.piano = { damp: 1, sampled: 'upright', knobNames: ['brightness', 'hardness', 'sustain'], renderSteps: pianoVoiceSteps };
// overnight 4: the measured piano, synthesized, no samples (THE MEASURED PIANO, above); it hears
// velocity at either voice revision
instrumentTypes.mpiano = { damp: 1, knobNames: ['brightness', 'hardness', 'sustain'],
    renderSteps: (knobs, pitch, seconds, velBucket = 2) => pianoMeasuredSteps(knobs, pitch, velBucket) };

'use strict';

///////////////////////////////////////////////////////////////////////////////
// synth.js - dedicated lightweight DSP instrument voices
//
// Rich, deterministic, band-limited voices that run directly in the player without
// external dependencies:
//   Drums:  akick, asnare, ahat, clap, tom, shaker, cymbal, crackle
//   Bass:   sbass (analog subtractive + sub), sub (warm sine sub), dbass's fallback (a woody upright pluck)
//   Leads:  slead (unison polyBLEP + filter env + vibrato), brass, chip (console)
//   Keys:   keys (FM electric piano), bell (FM bell/celesta), pluck (Karplus-Strong)
//   Pads:   spad (5-voice stereo-friendly ensemble pad)
//
// Every voice is a generator (*renderSteps(knobs, pitch, seconds)) yielding every
// synthYield samples so a bake stays responsive. All randomness is seeded per voice so
// bakes are bit-repeatable.
//
// Called from: instruments.js (through instrumentTypes).
///////////////////////////////////////////////////////////////////////////////

const synthYield = 4096; // samples between generator yields

// pitch in semitones from A3 (220 Hz), clamped to audible range
const synthHz = pitch => Math.min(8000, Math.max(20, 220 * 2 ** ((isFinite(pitch) ? pitch : 0) / 12)));

// ---- Pass 3, voice revision 2 (instrument.voiceRev = 2) ----
// A revised voice is called with the note's velocity tier (0 soft .. 3 hard) and rev = 2.
// What changes, and only for rev 2:
//   - velocity opens the filter: a soft note is darker, not only quieter (synthVelCut).
//     The top tier is the first revision's brightness; the bake still sets the loudness.
//   - saturation moves before the filter (or goes), so the harmonics it makes are filtered
//     rather than added after the filter on top of everything (sbass, slead, brass)
//   - high notes' filters track the key less steeply and are capped lower (slead, brass, spad)
// A rev-1 call (no tier, no rev) takes exactly the first revision's path.
const synthVelCut = velBucket => [.6, .76, .9, 1][velBucket] ?? .9;

// VIBRATO (overnight 6, revised voices): a held note's own, in .27 s and full by .65 s, about 5 Hz
// (a little different from pitch to pitch, so a chord's notes do not swing as one), cents peak.
// Returns the pitch's factor at a sample, less 1. It swings evenly about the pitch.
function synthVibrato(pitch, cents)
{
    const at = isFinite(pitch) ? pitch : 0, delay = .27*musicRate, ramp = 1/(.38*musicRate), w = 2*Math.PI*(5 + .25*Math.sin(at*2.3))/musicRate, depth = 2**(.6*cents/1200) - 1; // (overnight 7: shallower, the user heard the songs as harsh)
    return i => i > delay ? Math.min(1, (i - delay)*ramp)*Math.sin((i - delay)*w)*depth : 0;
}

// PolyBLEP antialiasing correction for saw & pulse discontinuities
function synthBlep(t, dt)
{
    if (t < dt) { const x = t / dt; return x + x - x * x - 1; }
    if (t > 1 - dt) { const x = (t - 1) / dt; return x * x + x + x + 1; }
    return 0;
}

// Cytomic Topology-Preserving Transform (TPT) state-variable filter:
// unconditionally stable across all frequencies up to Nyquist and all Q > 0.
function synthSVF()
{
    return { ic1: 0, ic2: 0, g: 0, k: 1, a1: 1, a2: 0, a3: 0 };
}

function synthSVFSet(f, cutoffHz, q)
{
    const fc = Math.min(musicRate * .44, Math.max(25, cutoffHz));
    const g = Math.tan(Math.PI * fc / musicRate);
    const k = 1 / Math.max(.5, q);
    const a1 = 1 / (1 + g * (g + k));
    f.g = g;
    f.k = k;
    f.a1 = a1;
    f.a2 = g * a1;
    f.a3 = g * f.a2;
}

function synthSVFLp(f, x)
{
    const v3 = x - f.ic2;
    const v1 = f.a1 * f.ic1 + f.a2 * v3;
    const v2 = f.ic2 + f.a2 * f.ic1 + f.a3 * v3;
    f.ic1 = 2 * v1 - f.ic1;
    f.ic2 = 2 * v2 - f.ic2;
    return v2;
}

function synthSVFBp(f, x)
{
    const v3 = x - f.ic2;
    const v1 = f.a1 * f.ic1 + f.a2 * v3;
    const v2 = f.ic2 + f.a2 * f.ic1 + f.a3 * v3;
    f.ic1 = 2 * v1 - f.ic1;
    f.ic2 = 2 * v2 - f.ic2;
    return v1;
}

function synthSVFHp(f, x)
{
    const v3 = x - f.ic2;
    const v1 = f.a1 * f.ic1 + f.a2 * v3;
    const v2 = f.ic2 + f.a2 * f.ic1 + f.a3 * v3;
    f.ic1 = 2 * v1 - f.ic1;
    f.ic2 = 2 * v2 - f.ic2;
    return x - f.k * v1 - v2;
}

// THE TABLES (the overnight 6 performance pass): a curve of the place in a note alone (an
// envelope, an ensemble's sweep: the same for every note of an instrument whatever its pitch)
// is worked out once and read by them all. The values are the function's own, so a note made
// from a table is the note made without it. Filled a block at a time, as far as a note reads;
// kept up to synthTableKeep values and a hundred tables in all, the ones used last longest. key: everything the
// function reads
const synthTableKeep = 2e6, synthTables = new Map;
function synthTable(key, fn, n)
{
    let t = synthTables.get(key);
    if (t)
    {
        synthTables.delete(key), synthTables.set(key, t); // (the newest last)
        n <= t.data.length || (t = null); // (longer than it holds: made again, below)
    }
    if (!t)
    {
        const old = synthTables.get(key);
        t = { fn, filled: 0, data: new Float64Array(n) };
        old && (t.data.set(old.data.subarray(0, old.filled)), t.filled = old.filled);
        synthTables.set(key, t);
        let total = 0;
        for (const o of synthTables.values())
            total += o.data.length;
        for (const [k, o] of synthTables)
        {
            if (total <= synthTableKeep && synthTables.size <= 100)
                break;
            synthTables.delete(k), total -= o.data.length; // (a note under way keeps its own hold of it)
        }
    }
    return t;
}
// a table's values, good up to a place
function synthTableTo(t, end)
{
    const { fn, data } = t;
    end = Math.min(end, data.length);
    for (let i = t.filled; i < end; ++i)
        data[i] = fn(i);
    t.filled < end && (t.filled = end);
    return data;
}
// a release: 1 falling to 0 over a count of samples, to a power
const synthFall = (count, power) => synthTable('fall' + count + '|' + power, i => Math.max(0, 1 - i / count) ** power, count);

// THE LOOPS (the same pass): a voice's generator yields between blocks, each block a plain
// function (synthXRun) that carries on from the state it is handed: a generator resumed after a
// yield runs its slow code until its loop is entered again. A voice of several oscillators
// runs each over a short block in turn, into a scratch (synthScratch), which is quicker than
// all of them for each sample and adds up in the same order.
const synthScratch = [new Float64Array(256), new Float64Array(256)]; // (nothing is kept in them past a block)

// a saw over a block, its phase's step fixed (dt): added to sum at a level. Returns the phase
function synthSawBlock(sum, count, p, dt, level)
{
    for (let j = 0; j < count; ++j)
    {
        p += dt;
        if (p >= 1) p -= 1;
        let b = 0;
        if (p < dt) { const x = p / dt; b = x + x - x * x - 1; }
        else if (p > 1 - dt) { const x = (p - 1) / dt; b = x * x + x + x + 1; }
        sum[j] += (2 * p - 1 - b) * level;
    }
    return p;
}
// the same with the frequency moving (f: one a sample, times ratio)
function synthSawMovingBlock(sum, f, count, p, ratio, level)
{
    for (let j = 0; j < count; ++j)
    {
        const dt = f[j] * ratio / musicRate;
        p += dt;
        if (p >= 1) p -= 1;
        let b = 0;
        if (p < dt) { const x = p / dt; b = x + x - x * x - 1; }
        else if (p > 1 - dt) { const x = (p - 1) / dt; b = x * x + x + x + 1; }
        sum[j] += (2 * p - 1 - b) * level;
    }
    return p;
}
// a low-pass, then a high-pass, over a block
function synthLpHpBlock(sum, from, count, lp, hp)
{
    const { a1, a2, a3 } = lp, { a1: b1, a2: b2, a3: b3, k } = hp;
    let l1 = lp.ic1, l2 = lp.ic2, h1 = hp.ic1, h2 = hp.ic2;
    for (let j = from, end = from + count; j < end; ++j)
    {
        let v3 = sum[j] - l2, v1 = a1 * l1 + a2 * v3;
        const x = l2 + a2 * l1 + a3 * v3;
        l1 = 2 * v1 - l1, l2 = 2 * x - l2;
        v3 = x - h2, v1 = b1 * h1 + b2 * v3;
        const v2 = h2 + b2 * h1 + b3 * v3;
        h1 = 2 * v1 - h1, h2 = 2 * v2 - h2;
        sum[j] = x - k * v1 - v2;
    }
    lp.ic1 = l1, lp.ic2 = l2, hp.ic1 = h1, hp.ic2 = h2;
}

// soft safety clamp & tiny click-free fade-in
function synthFinish(out, fadeMs = 1.2)
{
    const ramp = Math.min(out.length, Math.max(8, Math.round(fadeMs * .001 * musicRate)));
    for (let i = 0; i < ramp; ++i)
        out[i] *= i / ramp;
    const tail = Math.min(out.length, Math.round(.003 * musicRate));
    for (let i = 0; i < tail; ++i)
        out[out.length - 1 - i] *= i / tail;
    return out;
}

// ============================================================================
// DRUMS
// ============================================================================

// akick: punchy analog kick with exponential pitch drop, sub body and beater click
function* synthKickSteps(k, pitch)
{
    const [punch, len, tone] = k;
    const shift = 2 ** ((isFinite(pitch) ? pitch : 0) / 12);
    const fBase = Math.min(180, Math.max(28, (38 + 34 * tone) * shift));
    const fDrop = (95 + 250 * punch) * shift;
    const tauPitch = (.016 + .026 * (1 - punch * .4)) * musicRate;
    const dur = .15 + .38 * len;
    const n = Math.round(dur * musicRate);
    const out = new Float32Array(n);
    const ampDecay = Math.exp(-4.8 / n);
    const clickDecay = Math.exp(-1 / (.0028 * musicRate));
    const lp = synthSVF();
    synthSVFSet(lp, 2600 + 3000 * punch, .8);

    let phase = 0, env = 1, clickEnv = .18 + .35 * punch, seed = 13579;
    const pi2 = 2 * Math.PI / musicRate;
    for (let i = 0; i < n; ++i)
    {
        const f = fBase + fDrop * Math.exp(-i / tauPitch);
        phase += f * pi2;
        seed = Math.imul(seed, 1664525) + 1013904223 | 0;
        const noise = ((seed >>> 8) / 8388608) - 1;
        const click = synthSVFLp(lp, noise) * clickEnv;
        const body = Math.sin(phase) * env;
        out[i] = Math.tanh(1.45 * (body + click)) * .62;
        env *= ampDecay;
        clickEnv *= clickDecay;
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, .6);
}

// asnare: layered pitched drum body + filtered white-noise snare wires + stick crack
function* synthSnareSteps(k, pitch)
{
    const [snap, len, wire] = k;
    const shift = 2 ** ((isFinite(pitch) ? pitch : 0) / 12);
    const fBase = Math.min(480, Math.max(90, (140 + 95 * snap) * shift));
    const dur = .09 + .26 * len;
    const n = Math.round(dur * musicRate);
    const out = new Float32Array(n);

    const bp = synthSVF(), hp = synthSVF();
    synthSVFSet(bp, 1400 + 2800 * snap, 1.1);
    synthSVFSet(hp, 850 + 1100 * snap, .75);

    const bodyTau = (.022 + .055 * len) * musicRate;
    const pitchTau = .012 * musicRate;
    const wireTau = (.026 + .095 * len) * musicRate;
    const snapTau = .003 * musicRate;
    const wireLevel = .28 + .85 * wire;
    const bodyLevel = .75 - .2 * wire;
    const pi2 = 2 * Math.PI / musicRate;

    let phase = 0, seed = 24681;
    for (let i = 0; i < n; ++i)
    {
        const f = fBase * (1 + .9 * Math.exp(-i / pitchTau));
        phase += f * pi2;
        const bodyEnv = Math.exp(-i / bodyTau);
        const body = (Math.sin(phase) + .22 * Math.sin(phase * 1.58)) * bodyEnv * bodyLevel;

        seed = Math.imul(seed, 1664525) + 1013904223 | 0;
        const raw = ((seed >>> 8) / 8388608) - 1;
        const wireEnv = Math.exp(-i / wireTau);
        const wires = (synthSVFBp(bp, raw) * .6 + synthSVFHp(hp, raw) * .45) * wireEnv * wireLevel;
        const crack = raw * Math.exp(-i / snapTau) * (.25 + .35 * snap);

        out[i] = Math.tanh(1.35 * (body + wires + crack)) * .46;
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, .4);
}

// ahat: TR-808 metallic 6-oscillator bank + filtered noise, closed tick to open wash
const synthMetalRatios = [1, 1.342, 1.231, 1.653, 1.952, 2.152];
// Overnight 3: the squares are band-limited (PolyBLEP), and a revised instrument's velocity
// opens the filters (a soft hit is darker, not only quieter)
function* synthHatSteps(k, pitch, seconds, velBucket, rev)
{
    const [open, bright, metal] = k, v = rev == 2 ? synthVelHard(velBucket) : 1;
    const shift = 2 ** ((isFinite(pitch) ? pitch : 0) / 12);
    const f0 = Math.min(1200, Math.max(140, (270 + 210 * bright) * shift));
    const dur = .028 + .42 * open * open + .04 * open;
    const n = Math.round(dur * musicRate);
    const out = new Float32Array(n);

    const hp = synthSVF(), bp = synthSVF();
    synthSVFSet(hp, (4600 + 3600 * bright) * (.8 + .2 * v), .8);
    synthSVFSet(bp, (7800 + 2600 * bright) * (.82 + .18 * v), 1.4);

    const freqs = synthMetalRatios.map(r => f0 * r / musicRate);
    const phases = new Float64Array(6);
    const tau = (.008 + .13 * open * open + .018 * open) * musicRate;
    let seed = 97531;
    const metalMix = .2 + .65 * metal, noiseMix = .8 - .45 * metal;

    for (let i = 0; i < n; ++i)
    {
        let m = 0;
        for (let o = 0; o < 6; ++o)
        {
            const dt = freqs[o];
            phases[o] += dt;
            if (phases[o] >= 1) phases[o] -= 1;
            const t = phases[o], half = t < .5 ? t + .5 : t - .5;
            m += (t < .5 ? 1 : -1) + synthBlep(t, dt) - synthBlep(half, dt);
        }
        m *= 1 / 6;
        seed = Math.imul(seed, 1664525) + 1013904223 | 0;
        const noise = ((seed >>> 8) / 8388608) - 1;
        const src = m * metalMix + noise * noiseMix;
        const env = Math.exp(-i / tau);
        out[i] = (synthSVFHp(hp, src) * .7 + synthSVFBp(bp, src) * .45) * env * .28;
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, .4);
}

// ---- Overnight 3: the kit voices ----
// Circuit-informed approximations of two classic analog drum machines, not emulations: the
// "boom" voices follow the 808-style bass drum and snare (a bridged-T resonator rung by a
// trigger pulse: a near-sine that rings at its tuned pitch, after a short upward pitch bump),
// after Werner, Abel and Smith, "A Physically-Informed, Circuit-Bendable, Digital Model of
// the Roland TR-808 Bass Drum Circuit", DAFx 2014 (the simple resonator here is ours, not the
// paper's model). The "punch" voices follow the 909-style: a fast downward pitch sweep through
// a shaped oscillator, a click, and drive. Velocity (tier 0..3, revised voices) hardens the
// attack and opens the noise, as well as the bake's loudness.
// The noise generator, the DC blocker and the soft clip are shared.
const synthVelHard = velBucket => [.55, .72, .88, 1][velBucket] ?? .88;
function synthNoise(seed)
{
    let s = seed | 0;
    return () => ((s = Math.imul(s, 1664525) + 1013904223 | 0) >>> 8)/8388608 - 1;
}
// a one-pole DC blocker (about 20 Hz): asymmetric drive leaves no offset
function synthDCBlock(hz = 20)
{
    const r = Math.exp(-2*Math.PI*hz/musicRate);
    let x1 = 0, y1 = 0;
    return x => (y1 = x - x1 + r*y1, x1 = x, y1);
}

// boomkick: the long, round kick. knobs: tune (about 41-64 Hz at pitch 0), decay (.12 s to
// 3 s to -60 dB: from a thud to a boom that can carry a bass line), punch (the attack's
// pitch bump and click, and drive)
function* synthBoomKickSteps(k, pitch, seconds, velBucket = 2)
{
    const [tune, decay, punch] = k, hard = synthVelHard(velBucket);
    const shift = 2 ** ((isFinite(pitch) ? pitch : 0)/12);
    const f0 = Math.min(160, Math.max(25, (41 + 23*tune)*shift));
    const t60 = .12*25**decay, n = Math.round((t60 + .01)*musicRate), out = new Float32Array(n);
    const bump = (.18 + .55*punch)*hard, bumpTau = .009*musicRate, ampK = 6.91/(t60*musicRate);
    const clickTau = .0012*musicRate, clickLevel = (.05 + .3*punch)*hard, drive = 1.2 + 1.8*punch*hard;
    const lp = synthSVF(), noise = synthNoise(31337), dc = synthDCBlock(18);
    synthSVFSet(lp, 900 + 2200*punch, .7);
    let phase = 0;
    const pi2 = 2*Math.PI/musicRate, norm = .62/Math.tanh(drive);
    for (let i = 0; i < n; ++i)
    {
        phase += f0*(1 + bump*Math.exp(-i/bumpTau))*pi2;
        const env = Math.exp(-i*ampK), click = synthSVFLp(lp, noise())*Math.exp(-i/clickTau)*clickLevel;
        // the resonator's ring is nearly a sine; the trigger pulse leaves a little second harmonic
        const body = (Math.sin(phase) + .06*punch*Math.sin(2*phase))*env;
        out[i] = dc(Math.tanh(drive*(body + click))*norm);
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, .5);
}

// punchkick: the hard, short kick. knobs: tune (about 46-64 Hz), decay (.18-.8 s), punch
// (the sweep's start, the click, the drive)
function* synthPunchKickSteps(k, pitch, seconds, velBucket = 2)
{
    const [tune, decay, punch] = k, hard = synthVelHard(velBucket);
    const shift = 2 ** ((isFinite(pitch) ? pitch : 0)/12);
    const f0 = Math.min(170, Math.max(28, (46 + 18*tune)*shift));
    const t60 = .18 + .62*decay, n = Math.round((t60 + .01)*musicRate), out = new Float32Array(n);
    const sweep = (2.5 + 4.5*punch)*hard, sweepTau = (.018 + .02*(1 - punch))*musicRate, ampK = 6.91/(t60*musicRate);
    const clickTau = .0025*musicRate, clickLevel = (.15 + .45*punch)*hard, drive = 1.8 + 2.4*punch;
    const hp = synthSVF(), noise = synthNoise(4242), dc = synthDCBlock(20);
    synthSVFSet(hp, 2500, .7);
    let phase = 0;
    const norm = .64/Math.tanh(drive);
    for (let i = 0; i < n; ++i)
    {
        phase += f0*(1 + sweep*Math.exp(-i/sweepTau))/musicRate;
        phase -= Math.floor(phase);
        // a triangle rounded by the drive towards a sine with a harder shoulder
        const tri = 1 - 4*Math.abs(phase - .5), env = Math.exp(-i*ampK);
        const click = synthSVFHp(hp, noise())*Math.exp(-i/clickTau)*clickLevel + (i < 40 ? clickLevel*.6*(1 - i/40) : 0);
        out[i] = dc(Math.tanh(drive*(tri*env + click))*norm);
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, .5);
}

// boomsnare: two tuned modes (about 180 and 330 Hz at pitch 0) and the "snappy" noise.
// knobs: tone (the modes' pitch and balance), snappy (the noise's level and length), decay
function* synthBoomSnareSteps(k, pitch, seconds, velBucket = 2)
{
    const [tone, snappy, decay] = k, hard = synthVelHard(velBucket);
    const shift = 2 ** ((isFinite(pitch) ? pitch : 0)/12);
    const f1 = Math.min(700, Math.max(80, (160 + 50*tone)*shift)), f2 = f1*1.84;
    const bodyT = .05 + .12*decay, noiseT = (.06 + .22*snappy)*(.7 + .6*decay), n = Math.round((Math.max(bodyT, noiseT) + .02)*musicRate);
    const out = new Float32Array(n), noise = synthNoise(8080), hp = synthSVF(), lp = synthSVF();
    synthSVFSet(hp, 1700, .7);
    synthSVFSet(lp, 7000 + 4000*hard, .7);
    const k1 = 6.91/(bodyT*musicRate), k2 = 6.91/(bodyT*.65*musicRate), kn = 6.91/(noiseT*musicRate);
    const m1 = .7 - .25*tone, m2 = .3 + .25*tone, nl = (.25 + .7*snappy)*(.75 + .25*hard), pi2 = 2*Math.PI/musicRate;
    for (let i = 0; i < n; ++i)
    {
        const body = m1*Math.sin(f1*pi2*i)*Math.exp(-i*k1) + m2*Math.sin(f2*pi2*i)*Math.exp(-i*k2);
        const wires = synthSVFLp(lp, synthSVFHp(hp, noise()))*Math.exp(-i*kn)*nl;
        out[i] = Math.tanh(1.2*(body*.8 + wires))*.5;
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, .3);
}

// punchsnare: a body that drops in pitch, and bright, longer noise. knobs: tone (the body's
// pitch), snap (the noise's brightness and level), decay
function* synthPunchSnareSteps(k, pitch, seconds, velBucket = 2)
{
    const [tone, snap, decay] = k, hard = synthVelHard(velBucket);
    const shift = 2 ** ((isFinite(pitch) ? pitch : 0)/12);
    const f = Math.min(800, Math.max(90, (175 + 60*tone)*shift));
    const bodyT = .06 + .08*decay, noiseT = .1 + .3*decay, n = Math.round((noiseT + .02)*musicRate);
    const out = new Float32Array(n), noise = synthNoise(9090), bp = synthSVF(), lp = synthSVF(), dc = synthDCBlock(30);
    synthSVFSet(bp, 3200 + 2600*snap, .9);
    synthSVFSet(lp, 6000 + 7000*snap*hard, .6);
    const kb = 6.91/(bodyT*musicRate), kn = 6.91/(noiseT*musicRate), dropTau = .01*musicRate;
    const nl = (.35 + .6*snap)*(.7 + .3*hard), pi2 = 2*Math.PI/musicRate;
    let phase = 0, phase2 = 0;
    for (let i = 0; i < n; ++i)
    {
        const bend = 1 + .7*hard*Math.exp(-i/dropTau);
        phase += f*bend*pi2, phase2 += f*1.6*bend*pi2;
        const body = (Math.sin(phase) + .35*Math.sin(phase2))*Math.exp(-i*kb);
        const raw = noise(), wires = (synthSVFLp(lp, raw)*.5 + synthSVFBp(bp, raw)*.8)*Math.exp(-i*kn)*nl;
        // the stick: a few samples of crack
        const crack = i < 90 ? raw*(1 - i/90)*.4*hard : 0;
        out[i] = dc(Math.tanh(1.5*(body*.55 + wires + crack))*.48);
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, .3);
}

// THE WOOD KIT (overnight 3): acoustic drums by their modes. A struck circular membrane rings
// at ratios 1, 1.59, 2.14, 2.30, 2.65, 2.92 of its lowest mode (J. O. Smith, Physical Audio
// Signal Processing: the ideal membrane's Bessel zeros), each higher mode dying sooner; a felt
// beater's thump excites them, and the head's tension falls a little as it rings (the pitch
// sags). synthWoodSteps makes each voice, from how low and high it is tuned, how long it rings and whether it has wires.
const synthMembrane = [[1, 1], [1.59, .55], [2.14, .38], [2.30, .28], [2.65, .2], [2.92, .14]];
function* synthWoodSteps(k, pitch, velBucket, lo, hi, decLo, decHi, wires)
{
    const [tune, decay, snap] = k, hard = synthVelHard(velBucket), shift = 2 ** ((isFinite(pitch) ? pitch : 0)/12);
    const f0 = Math.min(900, Math.max(30, (lo + (hi - lo)*tune)*shift)), t60 = decLo + (decHi - decLo)*decay;
    const wireT = wires ? .08 + .22*decay : 0, n = Math.round((Math.max(t60, wireT) + .02)*musicRate), out = new Float32Array(n);
    const noise = synthNoise(7373), beater = synthSVF(), wire = synthSVF(), brush = synthSVF(), pi2 = 2*Math.PI/musicRate;
    synthSVFSet(beater, 600 + 2400*hard*(.5 + .5*snap), .6);
    synthSVFSet(wire, 3500 + 2500*snap, .8);
    synthSVFSet(brush, 6000, .5);
    // (running multipliers in place of an exponential per sample and mode)
    // (each mode a rotating phasor: one complex multiply a sample, the rotation refreshed every
    // 32 samples as the pitch sags, and renormalised so it cannot drift)
    const modes = synthMembrane.map(([r, a], m) => ({ f: f0*r*pi2, env: a*(m ? .4 + .6*snap*hard : 1), mul: Math.exp(-6.91*(1 + 1.3*m)/(t60*musicRate)), x: 1, y: 0, c: 1, s: 0 }));
    const sagMul = Math.exp(-1/(.05*musicRate)), thumpMul = Math.exp(-1/(.0025*musicRate)), wireMul = wireT ? Math.exp(-6.91/(wireT*musicRate)*(snap > .5 ? 1 : .8)) : 0;
    let sag = .06*hard, thumpEnv = .6*hard, wireEnv = 1;
    const brushIn = 1/(.012*musicRate);
    for (let i = 0; i < n; ++i)
    {
        if ((i & 31) === 0)
            for (const m of modes)
            {
                const w = m.f*(1 + sag), r = 1/Math.hypot(m.x, m.y);
                m.c = Math.cos(w), m.s = Math.sin(w), m.x *= r, m.y *= r;
            }
        sag *= sagMul;
        let s = 0;
        for (const m of modes)
        {
            const x = m.x*m.c - m.y*m.s;
            m.y = m.x*m.s + m.y*m.c, m.x = x;
            s += m.y*m.env, m.env *= m.mul;
        }
        const x = noise(), thump = synthSVFLp(beater, x)*thumpEnv;
        thumpEnv *= thumpMul;
        // the wires: a stick's crack (snap) or a brush's swish (no snap: slower, softer, darker)
        const w = wires ? (snap > .5 ? synthSVFBp(wire, x)*wireEnv : synthSVFLp(brush, x)*Math.min(1, i*brushIn)*wireEnv*.7)*(.5 + .4*hard) : 0;
        wireEnv *= wireMul;
        out[i] = Math.tanh(1.1*(s*.4 + thump + w*wires))*.5;
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, .4);
}
// woodkick: a felt-beaten bass drum, about 48-72 Hz. knobs: tune, decay, snap (the beater's hardness)
const synthWoodKickSteps = (k, pitch, seconds, velBucket = 2) => synthWoodSteps(k, pitch, velBucket, 48, 72, .18, .7, 0);
// woodsnare: a snare drum, about 170-240 Hz, its wires a stick's crack or (snap under half) a brush
const synthWoodSnareSteps = (k, pitch, seconds, velBucket = 2) => synthWoodSteps(k, pitch, velBucket, 170, 240, .08, .25, 1);
// woodtom: a tom or timpani-like drum, about 90-200 Hz, ringing
const synthWoodTomSteps = (k, pitch, seconds, velBucket = 2) => synthWoodSteps(k, pitch, velBucket, 90, 200, .25, .9, 0);

// riser (overnight 3, movement): a transition into a peak. Noise through a band-pass whose
// centre sweeps up (exponentially, 250 Hz to 3-12 kHz) as the level swells, with a quiet sine
// rising three octaves under it; it lasts the note's length and stops with a short fade (the
// downbeat it leads into takes over). knobs: bright (the sweep's top), tone (the sine and the
// band's narrowing), swell (how late the level comes)
function* synthRiserSteps(k, pitch, seconds, velBucket = 2)
{
    const [bright, tone, swell] = k, n = Math.max(64, Math.round(Math.max(.1, seconds)*musicRate)), out = new Float32Array(n);
    const top = 3000 + 9000*bright, bp = synthSVF(), noise = synthNoise(5150), power = 1.4 + 2*swell, pi2 = 2*Math.PI/musicRate;
    let phase = 0;
    for (let i = 0; i < n; ++i)
    {
        const u = i/n;
        if ((i & 31) === 0)
            synthSVFSet(bp, 250*(top/250)**(u**1.5), 1.1 + 2.2*tone*u);
        phase += 80*2**(3*u)*pi2;
        out[i] = (synthSVFBp(bp, noise())*.9 + Math.sin(phase)*.25*tone)*u**power*.32;
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, 1);
}

// ---- overnight 6: the event voices ----
// What marks the seams of a song, each about as loud as the riser at the same volume. The first
// three and the air bed are drums (no key moves them); the drone is pitched.

// revswell: a reversed cymbal's shape. A noise and two ringing bands growing exponentially over
// the note's length, cut at its end (the downbeat it leads to takes over). knobs: bright (the
// noise's top), tone (how much the bands ring), swell (how late it comes)
function* synthRevSwellSteps(k, pitch, seconds, velBucket = 2)
{
    const [bright, tone, swell] = k, n = Math.max(64, Math.round(Math.max(.1, seconds)*musicRate)), out = new Float32Array(n);
    const shift = Math.min(2, 2**((isFinite(pitch) ? pitch : 0)/12)), noise = synthNoise(6161), lp = synthSVF(), hp = synthSVF(), a = synthSVF(), b = synthSVF(),
        top = (2500 + 8500*bright)*(.8 + .2*synthVelHard(velBucket)), rate = 3 + 5*swell, base = Math.exp(-rate), norm = 1/(1 - base);
    synthSVFSet(hp, 300, .7);
    synthSVFSet(a, 880*shift, 14);
    synthSVFSet(b, 1318*shift, 14);
    for (let i = 0; i < n; ++i)
    {
        const u = i/n;
        if ((i & 31) === 0)
            synthSVFSet(lp, 500*(top/500)**(u**.8), .8);
        const x = noise(), ring = (synthSVFBp(a, x) + synthSVFBp(b, x))*tone*.46;
        out[i] = (synthSVFHp(hp, synthSVFLp(lp, x))*(1 - .4*tone)*.62 + ring)*(Math.exp(rate*(u - 1)) - base)*norm*.5;
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, 1);
}

// downlifter: a riser turned round, after a peak. A noise band falling from the top to 160 Hz
// and a quiet sine falling three octaves under it, dying away over the note's length. knobs:
// bright (where it starts), tone (the sine, and the band's narrowing), fall (how soon it falls
// away)
function* synthDownlifterSteps(k, pitch, seconds, velBucket = 2)
{
    const [bright, tone, fall] = k, n = Math.max(64, Math.round(Math.max(.1, seconds)*musicRate)), out = new Float32Array(n);
    const top = (3000 + 8000*bright)*(.8 + .2*synthVelHard(velBucket)), bp = synthSVF(), noise = synthNoise(2727), power = 1.2 + 2*fall, pi2 = 2*Math.PI/musicRate;
    let phase = 0;
    for (let i = 0; i < n; ++i)
    {
        const u = i/n;
        if ((i & 31) === 0)
            synthSVFSet(bp, 160*(top/160)**((1 - u)**(1.2 + fall)), 1 + 2*tone*u);
        phase += 640*2**(-3*u)*pi2;
        out[i] = (synthSVFBp(bp, noise())*.95 + Math.sin(phase)*.25*tone)*(1 - u)**power*.5;
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, 8);
}

// impact: a low boom and its air: a sine dropping into 36 to 60 Hz, a thump, and a dark noise
// that opens and dies after it. A one-shot. knobs: weight (the boom's depth and length), air
// (the noise's level and brightness), length
function* synthImpactSteps(k, pitch, seconds, velBucket = 2)
{
    const [weight, air, len] = k, hard = synthVelHard(velBucket), shift = 2**((isFinite(pitch) ? pitch : 0)/12),
        f0 = Math.min(120, Math.max(28, (60 - 24*weight)*shift)), t60 = .7 + 2.6*len, n = Math.round((t60 + .05)*musicRate), out = new Float32Array(n);
    const noise = synthNoise(9119), lp = synthSVF(), hp = synthSVF(), pi2 = 2*Math.PI/musicRate, boomMul = Math.exp(-6.91/(t60*(.45 + .4*weight)*musicRate)), airMul = Math.exp(-6.91/(t60*musicRate)),
        dropMul = Math.exp(-1/(.035*musicRate)), thumpMul = Math.exp(-1/(.006*musicRate)), dc = synthDCBlock(16);
    synthSVFSet(hp, 180, .7);
    let phase = 0, boom = 1, airEnv = 1, drop = 1.6 + hard, thump = .5*hard;
    for (let i = 0; i < n; ++i)
    {
        if ((i & 31) === 0)
            synthSVFSet(lp, 220 + (1200 + 5200*air*hard)*airEnv*Math.min(1, i/(.02*musicRate)), .7);
        phase += f0*(1 + drop)*pi2;
        const x = noise(), low = Math.tanh(1.6*Math.sin(phase))*boom, a = synthSVFHp(hp, synthSVFLp(lp, x))*airEnv;
        out[i] = dc(Math.tanh(low*.6 + x*thump*.3 + a*(.42 + 1.2*air)))*.88*Math.min(1, i/60);
        drop *= dropMul, boom *= boomMul, airEnv *= airMul, thump *= thumpMul;
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, .5);
}

// airbed: air under a part: soft noise, coloured and slowly moving, for the note's length. It
// fades in and out over .6 s, the fade out past the note's end, at equal power: one note after
// another is one bed. The pitch only picks another stretch of noise. knobs: tone (dark to
// bright), movement (how far the colour drifts), warmth (the low part of it)
function* synthAirBedSteps(k, pitch, seconds, velBucket = 2)
{
    const [tone, movement, warmth] = k, fade = Math.round(.6*musicRate), hold = Math.max(fade, Math.round(seconds*musicRate)), n = hold + fade, out = new Float32Array(n);
    const noise = synthNoise(40503 + Math.imul(Math.round(isFinite(pitch) ? pitch : 0), 7919)), bp = synthSVF(), lp = synthSVF(), low = synthSVF(), centre = 500*9**tone,
        w1 = 2*Math.PI*.13/musicRate, w2 = 2*Math.PI*.31/musicRate, turn = (isFinite(pitch) ? pitch : 0)*1.7;
    synthSVFSet(low, 260, .7);
    let level = 1;
    for (let i = 0; i < n; ++i)
    {
        if ((i & 63) === 0)
        {
            const drift = .6*Math.sin(i*w1 + turn) + .4*Math.sin(i*w2 + 2*turn);
            synthSVFSet(bp, centre*2**(movement*1.1*drift), .7);
            synthSVFSet(lp, 1.6*centre, .6);
            level = 1 - .3*movement*(.5 - .5*Math.sin(i*w2 + turn + 1));
        }
        const x = noise(), a = synthSVFLp(lp, synthSVFBp(bp, x)), b = synthSVFLp(low, x),
            env = i < fade ? Math.sin(Math.PI/2*i/fade) : i < hold ? 1 : Math.cos(Math.PI/2*(i - hold)/fade);
        out[i] = (a*(1 - .35*warmth)*Math.sqrt(1500/(centre + 400)) + b*warmth*1.4)*level*env*1.75;
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, 1);
}

// drone: a low, slowly turning tone: six harmonics, each coming and going at its own slow pace,
// two soft saws a few cents either side through a low-pass that breathes, and the octave under.
// It comes in over .9 s and leaves over 1.6. knobs: tone (the harmonics and the filter),
// movement (how far they come and go), depth (the octave under)
function* synthDroneSteps(k, pitch, seconds, velBucket = 2)
{
    const [tone, movement, depth] = k, f0 = synthHz(pitch), vc = synthVelCut(velBucket), rel = 1.6, hold = Math.max(.1, seconds),
        n = Math.round((hold + rel)*musicRate), holdSamples = Math.round(hold*musicRate), atk = Math.round(.9*musicRate), out = new Float32Array(n);
    const partials = [1, 2, 3, 4, 5, 6].map(h => ({ c: 1, s: 0, rc: Math.cos(2*Math.PI*f0*h/musicRate), rs: Math.sin(2*Math.PI*f0*h/musicRate),
        level: f0*h > 6000 ? 0 : (h == 1 ? 1 : (.25 + .6*tone)/h**1.2), rate: 2*Math.PI*(.05 + .037*h)/musicRate, a: 0, from: 0, to: 0 }));
    const lp = synthSVF(), phases = [.2, .7], ratios = [2**(-3/1200), 2**(3/1200)], w = 2*Math.PI*.09/musicRate, cut = Math.min(3500, (200 + 900*tone + f0*2.5)*(.7 + .3*vc)), pi2 = 2*Math.PI/musicRate;
    const size = p => p.level*(1 - movement*(.5 - .5*Math.sin(p.i*p.rate + p.h)));
    partials.forEach((p, h) => { p.h = h*1.9; p.i = 0; p.to = size(p); });
    for (let i = 0; i < n; ++i)
    {
        if ((i & 63) === 0)
        {
            synthSVFSet(lp, cut*2**(movement*.8*Math.sin(i*w)), .8);
            for (const p of partials)
            {
                const r = 1/Math.hypot(p.c, p.s);
                p.c *= r, p.s *= r, p.i = i + 64, p.a = p.to, p.to = size(p), p.from = (p.to - p.a)/64;
            }
        }
        let s = 0, saw = 0;
        for (const p of partials)
        {
            const c = p.c*p.rc - p.s*p.rs;
            p.s = p.c*p.rs + p.s*p.rc, p.c = c;
            s += p.s*p.a, p.a += p.from;
        }
        for (let v = 0; v < 2; ++v)
        {
            const dt = f0*ratios[v]/musicRate;
            let p = phases[v] + dt;
            p >= 1 && (p -= 1);
            phases[v] = p;
            saw += 2*p - 1 - synthBlep(p, dt);
        }
        const env = i < atk ? .5 - .5*Math.cos(Math.PI*i/atk) : 1, gone = i < holdSamples ? 1 : Math.max(0, 1 - (i - holdSamples)/(n - holdSamples))**2;
        out[i] = (s*.5 + synthSVFLp(lp, saw)*.28 + Math.sin(pi2*f0*.5*i)*depth*.45)*env*gone*.36;
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, 1);
}

// clap: four micro-flammed resonant noise bursts + decaying room tail
function* synthClapSteps(k, pitch)
{
    const [tone, len, spread] = k;
    const shift = 2 ** ((isFinite(pitch) ? pitch : 0) / 12);
    const gap = Math.round((.006 + .011 * spread) * musicRate);
    const hits = [0, gap, gap * 2, Math.round(gap * 3.15)];
    const dur = .12 + .28 * len + hits[3] / musicRate;
    const n = Math.round(dur * musicRate);
    const out = new Float32Array(n);

    const bp = synthSVF(), hp = synthSVF();
    synthSVFSet(bp, Math.min(4500, (950 + 1450 * tone) * shift), 1.7);
    synthSVFSet(hp, 550, .7);

    const burstTau = .0055 * musicRate;
    const tailTau = (.035 + .095 * len) * musicRate;
    let seed = 44117;

    for (let i = 0; i < n; ++i)
    {
        let env = 0;
        for (let h = 0; h < 3; ++h)
            if (i >= hits[h]) env += Math.exp(-(i - hits[h]) / burstTau) * .65;
        if (i >= hits[3]) env += Math.exp(-(i - hits[3]) / tailTau);

        seed = Math.imul(seed, 1664525) + 1013904223 | 0;
        const raw = ((seed >>> 8) / 8388608) - 1;
        const filt = synthSVFBp(bp, raw) * .85 + synthSVFHp(hp, raw) * .25;
        out[i] = Math.tanh(1.2 * filt * env) * .42;
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, .4);
}

// tom: resonant drum membrane with exponential bend and 1.58x membrane overtone
function* synthTomSteps(k, pitch)
{
    const [pKnob, len, drop] = k;
    const shift = 2 ** ((isFinite(pitch) ? pitch : 0) / 12);
    const fBase = Math.min(500, Math.max(45, (65 + 165 * pKnob) * shift));
    const dur = .16 + .42 * len;
    const n = Math.round(dur * musicRate);
    const out = new Float32Array(n);
    const pitchTau = (.022 + .028 * drop) * musicRate;
    const bodyTau = (.055 + .14 * len) * musicRate;
    const overTau = bodyTau * .32;
    const pi2 = 2 * Math.PI / musicRate;

    let ph1 = 0, ph2 = 0, seed = 31415;
    for (let i = 0; i < n; ++i)
    {
        const f = fBase * (1 + (.25 + 1.35 * drop) * Math.exp(-i / pitchTau));
        ph1 += f * pi2;
        ph2 += f * 1.58 * pi2;
        seed = Math.imul(seed, 1664525) + 1013904223 | 0;
        const click = (((seed >>> 8) / 8388608) - 1) * Math.exp(-i / (.003 * musicRate)) * .2;
        const s = Math.sin(ph1) * Math.exp(-i / bodyTau) + .24 * Math.sin(ph2) * Math.exp(-i / overTau) + click;
        out[i] = Math.tanh(1.25 * s) * .5;
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, .6);
}

// tick: a small dry click, a stick on wood (tone 0), a muted rim, a glass tapped with a nail (tone 1). Two or three partials that are gone in
// 10 to 90 ms, rounded in over a millisecond and dark at the top, so that it is felt more than heard (overnight 22, Ambient's pulse)
function* synthTickSteps(k, pitch)
{
    const [pKnob, len, tone] = k, shift = 2 ** ((isFinite(pitch) ? pitch : 0) / 12);
    const f = Math.min(3200, 620 * 2 ** (1.7 * pKnob) * shift), body = (.004 + .012 * len) * (1 + 3.5 * tone) * musicRate;
    const n = Math.round(Math.min(.5, 7 * body / musicRate + .01) * musicRate), out = new Float32Array(n), pi2 = 2 * Math.PI / musicRate;
    const parts = [[1, 1, 1], [2.57 + .19 * tone, .38 - .1 * tone, .5], [4.95 + .45 * tone, .1 * (1 - tone), .3]].filter(([r]) => f * r < 9000);
    const lp = 1 - Math.exp(-pi2 * 5200), rise = .001 * musicRate;
    let low = 0;
    for (let i = 0; i < n; ++i)
    {
        let s = 0;
        for (const [r, level, stay] of parts)
            s += level * Math.sin(i * f * r * pi2) * Math.exp(-i / (body * stay));
        low += lp * (s * Math.min(1, i / rise) - low);
        out[i] = low * .55;
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, .6);
}

// shaker: soft-attack granular bandpassed noise
function* synthShakerSteps(k, pitch)
{
    const [len, bright, grain] = k;
    const shift = 2 ** ((isFinite(pitch) ? pitch : 0) / 12);
    const atk = Math.round((.008 + .024 * len) * musicRate);
    const rel = Math.round((.032 + .11 * len) * musicRate);
    const n = atk + rel;
    const out = new Float32Array(n);
    const bp = synthSVF();
    synthSVFSet(bp, Math.min(11000, (3600 + 4400 * bright) * shift), 1.3);
    const rippleW = 2 * Math.PI * (35 + 65 * grain) / musicRate;
    let seed = 55123;

    for (let i = 0; i < n; ++i)
    {
        const env = i < atk ? (i / atk) ** 1.4 : Math.exp(-(i - atk) / (rel * .32));
        const mod = 1 - .38 * grain * (.5 + .5 * Math.sin(i * rippleW));
        seed = Math.imul(seed, 1664525) + 1013904223 | 0;
        const raw = ((seed >>> 8) / 8388608) - 1;
        out[i] = synthSVFBp(bp, raw) * env * mod * .22;
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, 1);
}

// cymbal: metallic 6-oscillator crash/ride with shimmering dual-stage decay
function* synthCymbalSteps(k, pitch)
{
    const [len, bright, metal] = k;
    const shift = 2 ** ((isFinite(pitch) ? pitch : 0) / 12);
    const f0 = Math.min(900, Math.max(180, (300 + 180 * bright) * shift));
    const dur = .35 + 2.0 * len;
    const n = Math.round(dur * musicRate);
    const out = new Float32Array(n);

    const hp = synthSVF(), bp = synthSVF();
    synthSVFSet(hp, 3000 + 3200 * bright, .75);
    synthSVFSet(bp, 6200 + 3000 * bright, 1.1);

    const freqs = synthMetalRatios.map(r => f0 * r / musicRate);
    const phases = new Float64Array(6);
    const fastTau = (.06 + .16 * len) * musicRate;
    const slowTau = (.16 + .62 * len) * musicRate;
    let seed = 88241;
    const metalMix = .28 + .55 * metal, noiseMix = .72 - .35 * metal;

    for (let i = 0; i < n; ++i)
    {
        let m = 0;
        for (let o = 0; o < 6; ++o)
        {
            phases[o] += freqs[o];
            if (phases[o] >= 1) phases[o] -= 1;
            m += phases[o] < .5 ? 1 : -1;
        }
        m *= 1 / 6;
        seed = Math.imul(seed, 1664525) + 1013904223 | 0;
        const noise = ((seed >>> 8) / 8388608) - 1;
        const src = m * metalMix + noise * noiseMix;
        const env = .55 * Math.exp(-i / fastTau) + .45 * Math.exp(-i / slowTau);
        out[i] = (synthSVFHp(hp, src) * .65 + synthSVFBp(bp, src) * .45) * env * .24;
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, 1.2);
}

// crackle: authentic soft vinyl dust pop + subtle warm surface hiss
function* synthCrackleSteps(k, pitch)
{
    const [tone, len, grit] = k;
    const dur = .006 + .02 * len;
    const n = Math.max(80, Math.round(dur * musicRate));
    const out = new Float32Array(n);
    const bp = synthSVF();
    // (2026-11-27: the pitch moves the pop's colour, up to 3.5 semitones either way of its tone from A3 up and
    // 3.5 to 10.5 under it below A3, so a bed of pops on several pitches is several pops, not one repeated)
    const colour = 2 ** (((isFinite(pitch) ? Math.round(pitch) : 0) % 8 - 3.5) / 12);
    synthSVFSet(bp, Math.min(9000, (1800 + 3600 * tone) * colour), 1.8);
    const popTau = (.0007 + .0014 * grit) * musicRate;
    const hissTau = (.002 + .007 * len) * musicRate;
    let seed = 7193 + (Math.round(pitch) * 131 | 0);

    for (let i = 0; i < n; ++i)
    {
        seed = Math.imul(seed, 1664525) + 1013904223 | 0;
        const raw = ((seed >>> 8) / 8388608) - 1;
        const pop = synthSVFBp(bp, raw) * Math.exp(-i / popTau) * (.55 + .45 * grit);
        const hiss = raw * Math.exp(-i / hissTau) * .12;
        out[i] = (pop + hiss) * .14;
    }
    return synthFinish(out, .5); // (2026-11-27: a softer start, .5 ms where .2 ms snapped)
}

// ============================================================================
// BASSES
// ============================================================================

// sbass: analog subtractive bass — polyBLEP dual-saw + clean sub + snappy filter envelope
function* synthBassSteps(k, pitch, seconds, velBucket, rev)
{
    const [grit, bite, relK] = k, r2 = rev == 2, vc = r2 ? synthVelCut(velBucket) : 1;
    const f0 = synthHz(pitch);
    const atk = .003;
    const rel = .035 + .28 * relK;
    const hold = Math.max(.02, seconds);
    const n = Math.round((hold + rel) * musicRate);
    const holdSamples = Math.round(hold * musicRate);
    const out = new Float32Array(n);

    const lp = synthSVF();
    const dt1 = f0 / musicRate;
    const dt2 = f0 * 2 ** ((4 + 10 * grit) / 1200) / musicRate;
    const dtSub = (f0 * .5) / musicRate;
    const fBase = Math.min(2600, Math.max(110, f0 * (1.6 + 4.8 * grit))) * (r2 ? .85 + .15 * vc : 1);
    const fPeak = r2 ? Math.min(5000, fBase + f0 * (2.5 + 14 * bite) * vc) : Math.min(9000, fBase + f0 * (2.5 + 14 * bite));
    const filtTau = (.045 + .15 * (1 - bite * .5)) * musicRate;
    const q = .85 + 1.8 * bite;
    const atkSamples = Math.max(12, Math.round(atk * musicRate));
    const relSamples = Math.max(32, n - holdSamples);
    const drive = 1.05 + 1.4 * grit;
    // rev 2: the saws saturate before the filter, the sub stays clean and is added after
    const preDrive = .9 + .9 * grit, preNorm = 1 / Math.tanh(preDrive * .75);

    const state = { lp, p1: 0, p2: .37, pSub: 0 }, sag = synthTable('sag', i => Math.exp(-i / (.12 * musicRate)), n), fall = synthFall(relSamples, 1.6);
    const voice = { r2, dt1, dt2, dtSub, fBase, fPeak, filtTau, q, grit, bite, drive, preDrive, preNorm, atkSamples, holdSamples };
    for (let at = 0; at < n; at += synthYield)
    {
        const stop = Math.min(n, at + synthYield);
        synthBassRun(out, at, stop, voice, state, synthTableTo(sag, stop), synthTableTo(fall, stop - holdSamples));
        if (stop < n) yield;
    }
    return out;
}
function synthBassRun(out, from, stop, voice, state, sag, fall)
{
    const { r2, dt1, dt2, dtSub, fBase, fPeak, filtTau, q, grit, bite, drive, preDrive, preNorm, atkSamples, holdSamples } = voice, { lp } = state, saws = synthScratch[0],
        mix2 = .2 + .3 * grit;
    let { pSub } = state;
    for (let b = from; b < stop; b += 16)
    {
        const count = Math.min(stop, b + 16) - b;
        synthSVFSet(lp, fBase + (fPeak - fBase) * Math.exp(-b / filtTau), q);
        saws.fill(0, 0, count);
        state.p1 = synthSawBlock(saws, count, state.p1, dt1, .55);
        state.p2 = synthSawBlock(saws, count, state.p2, dt2, mix2);
        const { a1, a2, a3 } = lp;
        let l1 = lp.ic1, l2 = lp.ic2;
        for (let j = 0; j < count; ++j)
        {
            const i = b + j;
            pSub += dtSub; if (pSub >= 1) pSub -= 1;
            const sub = Math.sin(2 * Math.PI * pSub), x = r2 ? Math.tanh(preDrive * saws[j]) * preNorm * .75 : saws[j];
            const v3 = x - l2, v1 = a1 * l1 + a2 * v3, filtered = l2 + a2 * l1 + a3 * v3;
            l1 = 2 * v1 - l1, l2 = 2 * filtered - l2;
            // (the attack and the sag go on under the release, so it falls from the level the note had: the leads and pads below too)
            const amp = (i < atkSamples ? i / atkSamples : 1 - .18 * bite * (1 - sag[i - atkSamples])) * (i < holdSamples ? 1 : fall[i - holdSamples]);
            out[i] = r2 ? (filtered * .62 + sub * .5) * amp * .3 :
                Math.tanh(drive * (filtered * .72 + sub * .42)) * amp * .28;
        }
        lp.ic1 = l1, lp.ic2 = l2;
    }
    state.pSub = pSub;
}

// sub: deep clean fundamental sine with warm harmonic drive and subtle punch attack
// (rev 2, overnight 6: a soft note has less of the drive)
function* synthSubSteps(k, pitch, seconds, velBucket, rev)
{
    const [knobDrive, punch, relK] = k, drive = rev == 2 ? knobDrive * synthVelCut(velBucket) ** 2 : knobDrive;
    const f0 = synthHz(pitch);
    const rel = .045 + .26 * relK;
    const hold = Math.max(.025, seconds);
    const n = Math.round((hold + rel) * musicRate);
    const holdSamples = Math.round(hold * musicRate);
    const relSamples = Math.max(32, n - holdSamples);
    const atkSamples = Math.round(.005 * musicRate);
    const punchTau = .018 * musicRate;
    const pi2 = 2 * Math.PI / musicRate;
    const sat = 1 + 1.8 * drive;
    const out = new Float32Array(n);

    // (past punchEnd the punch is too small to change the pitch by the least bit)
    const punchEnd = Math.min(n, Math.ceil(punchTau * 38)), punchTable = synthTable('punch', i => Math.exp(-i / punchTau), Math.ceil(punchTau * 38)), fall = synthFall(relSamples, 1.5);
    for (let at = 0, phase = 0; at < n; at += synthYield)
    {
        const stop = Math.min(n, at + synthYield);
        phase = synthSubRun(out, at, stop, phase, f0, punch, synthTableTo(punchTable, stop), punchEnd, drive, sat, pi2, atkSamples, holdSamples, synthTableTo(fall, stop - holdSamples));
        if (stop < n) yield;
    }
    return out;
}
function synthSubRun(out, from, stop, phase, f0, punch, punchTable, punchEnd, drive, sat, pi2, atkSamples, holdSamples, fall)
{
    const norm = Math.tanh(sat), steady = f0 * pi2;
    for (let i = from; i < stop; ++i)
    {
        phase += i < punchEnd ? f0 * (1 + .45 * punch * punchTable[i]) * pi2 : steady;
        const s = drive ? Math.sin(phase) + .18 * drive * Math.sin(phase * 2) : Math.sin(phase);
        const amp = i < atkSamples ? i / atkSamples : i < holdSamples ? 1 : fall[i - holdSamples];
        out[i] = Math.tanh(sat * s) / norm * amp * .26;
    }
    return phase;
}

// dbass (overnight 10): the upright (double) bass's DSP voice, what dbass plays until its pack
// (packs/dbass.mgpk, a sampled pizzicato contrabass) is registered. A warm, round, woody pluck,
// not a twangy string: modal, each harmonic its own decaying sine (no delay line ringing its
// highs on), plucked a fifth of the way along (sin(h.pi.beta)/h^1.8), through a gentle low-pass
// that the tone knob and the velocity open; the highs die first. The body: a broad bump round
// 100 Hz (the box's air and wood). The attack: the finger, a short, dark thump of noise.
//   tone: the low-pass (dark to round); length: how long it rings; pluck: the finger's thump
// Each note is set to one loudness over its first quarter second (the pack's: .09 RMS), so a
// song sounds the same level before and after the pack arrives.
function* synthUprightSteps(k, pitch, seconds, velBucket, rev)
{
    const [tone, len, pluck] = k, vc = rev == 2 ? synthVelCut(velBucket) : .9, f0 = synthHz(pitch);
    const tau = (.2 + .5 * len) * (110 / f0) ** .3 * musicRate; // (the fundamental's e-fold, in samples)
    const n = Math.min(Math.round(4 * musicRate), Math.round(tau * 6.2)); // (-54 dB)
    const out = new Float32Array(n), cut = (500 + 1400 * tone) * (.55 + .45 * vc) + 2 * f0, beta = .2 - .05 * pluck;
    const partials = [];
    for (let h = 1; h * f0 < Math.min(4000, cut * 4); ++h)
    {
        const f = h * f0 * Math.sqrt(1 + 2e-5 * h * h), // (a little stiffness: the upper partials a hair sharp)
            body = 1 + .7 * Math.exp(-((Math.log2(f / 100)) ** 2) / .6),
            a = Math.abs(Math.sin(h * Math.PI * beta)) / h ** 1.5 * body / Math.sqrt(1 + (f / cut) ** 4),
            r = Math.exp(-(1 + (f / (300 + 500 * tone)) ** 1.3) / tau);
        a > 1e-4 && partials.push({ w: 2 * Math.PI * f / musicRate, a, r });
    }
    for (let at = 0; at < n; at += synthYield)
    {
        const stop = Math.min(n, at + synthYield);
        for (const p of partials)
            synthUprightRun(out, at, stop, p);
        if (stop < n) yield;
    }
    // the finger: noise through two one-pole low-passes (~500 Hz), gone in a few ms, and a
    // shorter, quieter edge of it to 2.5 kHz (the skin leaving the string)
    const thump = .35 * (.3 + .7 * pluck) * (.6 + .4 * vc), tauT = .006 * musicRate, aT = 1 - Math.exp(-2 * Math.PI * 500 / musicRate),
        edge = .05 * (.3 + .7 * pluck) * vc, tauE = .0025 * musicRate, aE = 1 - Math.exp(-2 * Math.PI * 2500 / musicRate);
    let seed = 90210, l1 = 0, l2 = 0, e1 = 0, e2 = 0;
    for (let i = 0; i < Math.min(n, tauT * 8); ++i)
    {
        seed = Math.imul(seed, 1664525) + 1013904223 | 0;
        const white = (seed >>> 8) / 8388608 - 1;
        l1 += aT * (white - l1), l2 += aT * (l1 - l2), e1 += aE * (white - e1), e2 += aE * (e1 - e2);
        out[i] += thump * l2 * Math.exp(-i / tauT) + edge * e2 * Math.exp(-i / tauE);
    }
    // one loudness: the first quarter second at .09 RMS
    let e = 0;
    const w = Math.min(n, Math.round(.25 * musicRate));
    for (let i = 0; i < w; ++i) e += out[i] * out[i];
    const gain = e ? .09 / Math.sqrt(e / w) : 0;
    for (let i = 0; i < n; ++i) out[i] *= gain;
    return synthFinish(out, 1.5);
}
// one partial over a block, a phasor turned and shrunk each sample (its state kept on p)
function synthUprightRun(out, from, stop, p)
{
    const c = Math.cos(p.w) * p.r, s = Math.sin(p.w) * p.r;
    let re = p.re ?? p.a, im = p.im ?? 0;
    for (let i = from; i < stop; ++i)
    {
        out[i] += im;
        const t = re * c - im * s;
        im = re * s + im * c, re = t;
    }
    p.re = re, p.im = im;
}

// ============================================================================
// LEADS, PADS, BRASS, CHIP
// ============================================================================

// slead: expressive 3-voice unison lead with per-note filter envelope and delayed vibrato
// glide (overnight 10, as the reese's): { from, time }: the note starts at the pitch it follows and slides
function* synthLeadSteps(k, pitch, seconds, velBucket, rev, pack, glide)
{
    const [tone, soft, detune] = k, r2 = rev == 2, vc = r2 ? synthVelCut(velBucket) : 1;
    const f0 = synthHz(pitch);
    const atk = .006 + .11 * soft;
    const rel = .09 + .36 * soft;
    const hold = Math.max(.02, seconds);
    const n = Math.round((hold + rel) * musicRate);
    const holdSamples = Math.round(hold * musicRate);
    const atkSamples = Math.max(16, Math.round(atk * musicRate));
    const relSamples = Math.max(32, n - holdSamples);
    const out = new Float32Array(n);

    // (overnight 3, rev 2: the unison, chorus and vibrato together moved the pitch enough to
    // read as out of tune: a narrower unison, a later and shallower vibrato, a darker default)
    const spread = r2 ? 1 + 6 * detune : 2 + 13 * detune;
    const ratios = [2 ** (-spread / 1200), 1, 2 ** (spread / 1200)];
    const phases = [0, .31, .68];
    const lp = synthSVF();
    // (rev 2: the key tracks the filter by the square root of the pitch above A3, capped lower)
    const track = r2 && f0 > 220 ? Math.sqrt(220 * f0) : f0;
    const fBase = r2 ? Math.min(3600, Math.max(350, track * (1.6 + 3.8 * tone))) * (.8 + .2 * vc) : Math.min(7500, Math.max(350, f0 * (1.8 + 4.5 * tone)));
    const fPeak = r2 ? Math.min(7000, fBase + track * (2 + 7 * tone) * vc) : Math.min(11000, fBase + f0 * (2 + 7 * tone));
    const filtTau = (.06 + .16 * soft) * musicRate;
    const q = r2 ? .75 + .6 * tone : .85 + .9 * tone;
    const pw = .25 + .25 * tone;
    const vibDelay = .16 * musicRate, vibRamp = .28 * musicRate;
    const vibW = 2 * Math.PI * 5.2 / musicRate;
    const vibDepth = (.0025 + .0045 * (.4 + soft)) * (detune > .05 ? 1 : .6), vibrato = r2 && synthVibrato(pitch, 12 + 4 * soft);

    const state = { lp, phases, x1: 0, y1: 0, off: glide ? glide.from - pitch : 0 }, dcR = Math.exp(-2 * Math.PI * 12 / musicRate), bloom = synthTable('bloom', i => Math.exp(-i / (.18 * musicRate)), n), fall = synthFall(relSamples, 1.6);
    const voice = { r2, f0, ratios, tone, pw, fBase, fPeak, filtTau, q, vibrato, vibDelay, vibRamp, vibW, vibDepth, dcR, atkSamples, holdSamples, offMul: glide ? Math.exp(-16/(glide.time*musicRate)) : 0 };
    for (let at = 0; at < n; at += synthYield)
    {
        const stop = Math.min(n, at + synthYield);
        synthLeadRun(out, at, stop, voice, state, synthTableTo(bloom, stop), synthTableTo(fall, stop - holdSamples));
        if (stop < n) yield;
    }
    return out;
}
// one of the lead's oscillators over a block
function synthLeadOsc(sum, f, count, p, ratio, tone, pw, level)
{
    const edge = 1 - pw, low = tone < .5, a = low ? 1 - 2 * tone : 2 - 2 * tone, b = low ? 2 * tone : 2 * tone - 1;
    for (let j = 0; j < count; ++j)
    {
        const dt = f[j] * ratio;
        p += dt;
        if (p >= 1) p -= 1;
        let blep = 0, blep2 = 0, t = p + 1 - pw;
        t >= 1 && (t -= 1);
        if (p < dt) { const x = p / dt; blep = x + x - x * x - 1; }
        else if (p > 1 - dt) { const x = (p - 1) / dt; blep = x * x + x + x + 1; }
        if (t < dt) { const x = t / dt; blep2 = x + x - x * x - 1; }
        else if (t > 1 - dt) { const x = (t - 1) / dt; blep2 = x * x + x + x + 1; }
        const sq = (p < pw ? 1 : -1) + blep - blep2;
        const osc = low ? (1 - 4 * Math.abs(p - .5)) * a + sq * b : sq * a + (2 * p - 1 - blep) * b;
        sum[j] += osc * level;
    }
    return p;
}
function synthLeadRun(out, from, stop, voice, state, bloom, fall)
{
    const { r2, f0, ratios, tone, pw, fBase, fPeak, filtTau, q, vibrato, vibDelay, vibRamp, vibW, vibDepth, dcR, atkSamples, holdSamples, offMul } = voice,
        { lp, phases } = state, [sum, f] = synthScratch;
    let { x1, y1 } = state;
    for (let b = from; b < stop; b += 16)
    {
        const count = Math.min(stop, b + 16) - b;
        synthSVFSet(lp, fBase + (fPeak - fBase) * Math.exp(-b / filtTau), q);
        // (a glide: the pitch still away from the note's own, closing every 16 samples)
        const slid = state.off ? 2 ** (state.off / 12) : 1;
        state.off && (state.off *= offMul, Math.abs(state.off) < .01 && (state.off = 0));
        for (let j = 0; j < count; ++j)
        {
            const i = b + j, vib = r2 ? vibrato(i) : i > vibDelay ? Math.min(1, (i - vibDelay) / vibRamp) * Math.sin((i - vibDelay) * vibW) * vibDepth : 0;
            f[j] = f0 * slid * (1 + vib) / musicRate;
            sum[j] = 0;
        }
        for (let v = 0; v < 3; ++v)
            phases[v] = synthLeadOsc(sum, f, count, phases[v], ratios[v], tone, pw, v == 1 ? .46 : .27);
        const { a1, a2, a3 } = lp;
        let l1 = lp.ic1, l2 = lp.ic2;
        for (let j = 0; j < count; ++j)
        {
            const i = b + j, amp = (i < atkSamples ? i / atkSamples : .78 + .22 * bloom[i - atkSamples]) * (i < holdSamples ? 1 : fall[i - holdSamples]);
            const x = r2 ? Math.tanh(.7 * sum[j]) * 1.5 : sum[j], v3 = x - l2, v1 = a1 * l1 + a2 * v3, y = l2 + a2 * l1 + a3 * v3;
            l1 = 2 * v1 - l1, l2 = 2 * y - l2;
            // (rev 2: a pulse narrower than half has an offset; the blocker takes it out)
            if (r2)
            {
                y1 = y - x1 + dcR * y1, x1 = y;
                out[i] = y1 * amp * .2;
            }
            else
                out[i] = Math.tanh(1.15 * y) * amp * .2;
        }
        lp.ic1 = l1, lp.ic2 = l2;
    }
    state.x1 = x1, state.y1 = y1;
}

// brass: warm swelling analog synth brass with characteristic pitch scoop and filter bloom
function* synthBrassSteps(k, pitch, seconds, velBucket, rev)
{
    const [bright, swell, detune] = k, r2 = rev == 2, vc = r2 ? synthVelCut(velBucket) : 1;
    const f0 = synthHz(pitch);
    const atk = .018 + .09 * swell;
    const rel = .12 + .34 * swell;
    const hold = Math.max(.03, seconds);
    const n = Math.round((hold + rel) * musicRate);
    const holdSamples = Math.round(hold * musicRate);
    const atkSamples = Math.max(16, Math.round(atk * musicRate));
    const relSamples = Math.max(32, n - holdSamples);
    const out = new Float32Array(n);

    // (overnight 3, rev 2: a narrower unison and a smaller scoop, so a short note settles in tune)
    const spread = r2 ? 2 + 6 * detune : 4 + 14 * detune;
    const ratios = [2 ** (-spread / 1200), 1, 2 ** (spread / 1200)];
    const phases = [.02, .13, .27]; // (overnight 6: near each other, where [.11, .47, .83] all but cancelled the fundamental at low detune)
    const lp = synthSVF();
    const track = r2 && f0 > 220 ? Math.sqrt(220 * f0) : f0;
    const fMin = Math.min(2400, f0 * 1.4);
    const fPeak = r2 ? Math.max(fMin, Math.min(6500, track * (3.5 + 9 * bright) * vc)) : Math.min(10000, f0 * (3.5 + 9 * bright));
    const fSus = r2 ? Math.max(fMin, Math.min(4500, track * (2.2 + 5.2 * bright) * (.75 + .25 * vc))) : Math.min(7000, f0 * (2.2 + 5.2 * bright));
    const bloomSamples = Math.round((.035 + .11 * swell) * musicRate);
    const settleTau = .22 * musicRate;
    const scoopTau = (r2 ? .014 : .022) * musicRate, scoopDepth = r2 ? .004 : .009;
    const q = 1.1 + 1.1 * bright, vibrato = r2 && synthVibrato(pitch, 12);

    for (let i = 0; i < n; ++i)
    {
        if ((i & 15) === 0)
        {
            const fc = i < bloomSamples ? fMin + (fPeak - fMin) * (i / bloomSamples) ** .7 :
                fSus + (fPeak - fSus) * Math.exp(-(i - bloomSamples) / settleTau);
            synthSVFSet(lp, fc, q);
        }
        const scoop = 1 - scoopDepth * Math.exp(-i / scoopTau);
        const baseDt = f0 * (r2 ? scoop + vibrato(i) : scoop) / musicRate;
        let s = 0;
        for (let v = 0; v < 3; ++v)
        {
            const dt = baseDt * ratios[v];
            let p = phases[v] + dt;
            if (p >= 1) p -= 1;
            phases[v] = p;
            s += (2 * p - 1 - synthBlep(p, dt)) * (v == 1 ? .42 : .29);
        }
        const amp = (i < atkSamples ? i / atkSamples : 1) * (i < holdSamples ? 1 : Math.max(0, 1 - (i - holdSamples) / relSamples) ** 1.5);

        out[i] = r2 ? synthSVFLp(lp, Math.tanh(.7 * s) * 1.5) * amp * .2 : Math.tanh(1.25 * synthSVFLp(lp, s)) * amp * .2;
        if ((i & 4095) === 4095) yield;
    }
    return out;
}

// spad: lush 5-voice detuned ensemble pad with slow filter movement and gentle low-cut
function* synthPadSteps(k, pitch, seconds, velBucket, rev)
{
    const [bright, swell, detune] = k, r2 = rev == 2, vc = r2 ? synthVelCut(velBucket) : 1;
    const f0 = synthHz(pitch);
    const atk = .06 + .85 * swell;
    const rel = .32 + 2.0 * swell;
    const hold = Math.max(.04, seconds);
    const n = Math.round((hold + rel) * musicRate);
    const holdSamples = Math.round(hold * musicRate);
    const atkSamples = Math.max(32, Math.round(atk * musicRate));
    const relSamples = Math.max(64, n - holdSamples);
    const out = new Float32Array(n);

    const spread = 4 + 18 * detune;
    const cents = [-spread, -spread * .45, 0, spread * .48, spread * 1.03];
    const ratios = cents.map(c => 2 ** (c / 1200));
    const phases = [.07, .29, .51, .73, .91];
    const lp = synthSVF(), hp = synthSVF();
    synthSVFSet(hp, 130, .7);
    const fCenter = r2 ? Math.min(4200, Math.max(360, (420 + 2200 * bright + f0 * .9) * (.7 + .3 * vc))) :
        Math.min(6200, Math.max(360, 420 + 2600 * bright + f0 * 1.2));
    const state = { lp, hp, phases }, rise = synthTable('rise' + atkSamples + '|1.3', i => (i / atkSamples) ** 1.3, atkSamples), fall = synthFall(relSamples, 1.8);
    const voice = { ratios, baseDt: f0 / musicRate, bright, fCenter, lfoW: 2 * Math.PI * .38 / musicRate, atkSamples, holdSamples };
    for (let at = 0; at < n; at += synthYield)
    {
        const stop = Math.min(n, at + synthYield);
        synthPadRun(out, at, stop, voice, state, synthTableTo(rise, stop), synthTableTo(fall, stop - holdSamples));
        if (stop < n) yield;
    }
    return out;
}
// one of the pad's oscillators (a triangle and a saw) over a block
function synthPadOsc(sum, count, p, dt, triLevel, sawLevel)
{
    for (let j = 0; j < count; ++j)
    {
        p += dt;
        if (p >= 1) p -= 1;
        let b = 0;
        if (p < dt) { const x = p / dt; b = x + x - x * x - 1; }
        else if (p > 1 - dt) { const x = (p - 1) / dt; b = x * x + x + x + 1; }
        sum[j] += ((1 - 4 * Math.abs(p - .5)) * triLevel + (2 * p - 1 - b) * sawLevel);
    }
    return p;
}
function synthPadRun(out, from, stop, voice, state, rise, fall)
{
    const { ratios, baseDt, bright, fCenter, lfoW, atkSamples, holdSamples } = voice, { lp, hp, phases } = state, sum = synthScratch[0],
        triLevel = 1 - bright * .8, sawLevel = .2 + bright * .8;
    for (let b = from; b < stop; b += 256)
    {
        const count = Math.min(stop, b + 256) - b;
        sum.fill(0, 0, count);
        for (let v = 0; v < 5; ++v)
            phases[v] = synthPadOsc(sum, count, phases[v], baseDt * ratios[v], triLevel, sawLevel);
        for (let j = 0; j < count; ++j)
            sum[j] *= .2;
        for (let g = 0; g < count; g += 32)
        {
            synthSVFSet(lp, fCenter * (1 + .22 * Math.sin((b + g) * lfoW)), .75 + .35 * bright);
            synthLpHpBlock(sum, g, Math.min(32, count - g), lp, hp);
        }
        for (let j = 0; j < count; ++j)
        {
            const i = b + j, amp = (i < atkSamples ? rise[i] : 1) * (i < holdSamples ? 1 : fall[i - holdSamples]);
            out[i] = sum[j] * amp * .14;
        }
    }
}

// reese (overnight 3): drum and bass's bass. Two saws detuned against each other (8 to 30
// cents) so they beat, a sine an octave under for the weight, a low-pass that drifts slowly
// (the "moving" reese), soft drive, a DC blocker. knobs: detune, bright, grit
// glide (overnight 3): { from, time }: the note starts at the pitch it follows and slides
// exponentially to its own, time the slide's time constant in seconds
function* synthReeseSteps(k, pitch, seconds, velBucket = 2, rev, pack, glide)
{
    const [detune, bright, grit] = k, vc = rev == 2 ? synthVelCut(velBucket) : 1, f0 = synthHz(pitch);
    const slide = glide ? glide.from - pitch : 0, slideMul = glide ? Math.exp(-32/(glide.time*musicRate)) : 0;
    let off = slide, fNow = synthHz(pitch + off);
    const rel = .06, hold = Math.max(.03, seconds), n = Math.round((hold + rel)*musicRate), holdSamples = Math.round(hold*musicRate);
    const atkSamples = Math.round(.004*musicRate), relSamples = Math.max(16, n - holdSamples), out = new Float32Array(n);
    const spread = 8 + 22*detune, ratios = [2 ** (-spread/2400), 2 ** (spread/2400)], phases = [0, .5];
    const lp = synthSVF(), dc = synthDCBlock(18), drive = 1 + 2.5*grit, norm = .22/Math.tanh(drive); // (peaks near sbass)
    const cut = Math.min(3200, (180 + 1400*bright)*(.75 + .25*vc) + f0*2), lfo = 2*Math.PI*.35/musicRate;
    let sub = 0;
    for (let i = 0; i < n; ++i)
    {
        if ((i & 31) === 0)
        {
            synthSVFSet(lp, cut*(1 + .35*Math.sin(i*lfo)), .9 + .6*grit);
            off && (fNow = synthHz(pitch + off), off *= slideMul, Math.abs(off) < .01 && (off = 0, fNow = f0));
        }
        let s = 0;
        for (let v = 0; v < 2; ++v)
        {
            const dt = fNow*ratios[v]/musicRate;
            let p = phases[v] + dt;
            p >= 1 && (p -= 1);
            phases[v] = p;
            s += (2*p - 1 - synthBlep(p, dt))*.5;
        }
        sub += fNow*.5*2*Math.PI/musicRate;
        const amp = i < atkSamples ? i/atkSamples : i < holdSamples ? 1 : Math.max(0, 1 - (i - holdSamples)/relSamples);
        out[i] = dc(Math.tanh(drive*(synthSVFLp(lp, s)*.8 + Math.sin(sub)*.55))*norm)*amp;
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, .5);
}

// strings (overnight 3): the string machine. Per note two saws a few cents apart, and an
// octave above blended in (the "violins and violas" registers), through a low-pass, then the
// ensemble that made the sound: three delay taps each swept by a slow (.6 Hz) and a fast
// (5.8 Hz) wave a third of a turn apart, summed. knobs: bright (the filter, the upper
// octave), swell (attack and release), ensemble (the sweep's depth)
function* synthStringsSteps(k, pitch, seconds, velBucket = 2, rev)
{
    const [bright, swell, ensemble] = k, vc = rev == 2 ? synthVelCut(velBucket) : 1, f0 = synthHz(pitch);
    const atk = .04 + .7*swell, rel = .25 + 1.6*swell, hold = Math.max(.04, seconds);
    const n = Math.round((hold + rel)*musicRate), holdSamples = Math.round(hold*musicRate);
    const atkSamples = Math.max(32, Math.round(atk*musicRate)), relSamples = Math.max(64, n - holdSamples), out = new Float32Array(n);
    const ratios = [2 ** (-4/1200), 2 ** (5/1200), 2 ** (1198/1200)], phases = [.13, .61, .37], mixes = [.42, .42, .16 + .3*bright];
    const lp = synthSVF(), hp = synthSVF();
    synthSVFSet(lp, Math.min(7000, (900 + 3800*bright + f0*.8)*(.75 + .25*vc)), .7);
    synthSVFSet(hp, 150, .7);
    // the ensemble: a short delay line, three taps around 7 ms, their delays the same for every note
    const base = .007*musicRate, slow = 2*Math.PI*.6/musicRate, fast = 2*Math.PI*5.8/musicRate;
    const depthSlow = (.6 + 2.6*ensemble)*.001*musicRate, depthFast = (.08 + .3*ensemble)*.001*musicRate;
    const delays = [0, 1, 2].map(tap =>
    {
        const turn = tap*2*Math.PI/3;
        return synthTable('ensemble' + tap + '|' + ensemble, i => base + depthSlow*Math.sin(i*slow + turn) + depthFast*Math.sin(i*fast + turn), n);
    });
    const rise = synthTable('rise' + atkSamples + '|1.2', i => (i/atkSamples) ** 1.2, atkSamples), fall = synthFall(relSamples, 1.7);
    const voice = { f0, ratios, mixes, lp, hp, vibrato: rev == 2 && synthVibrato(pitch, 12), line: new Float32Array(synthStringsLine), dcR: Math.exp(-2*Math.PI*15/musicRate), atkSamples, holdSamples },
        state = { phases, w: 0, x1: 0, y1: 0 };
    for (let at = 0; at < n; at += synthYield)
    {
        const stop = Math.min(n, at + synthYield);
        synthStringsRun(out, at, stop, voice, state, synthTableTo(delays[0], stop), synthTableTo(delays[1], stop), synthTableTo(delays[2], stop), synthTableTo(rise, stop), synthTableTo(fall, stop - holdSamples));
        if (stop < n) yield;
    }
    return synthFinish(out, 1);
}
const synthStringsLine = 1024; // (the ensemble's delay line, a power of two)
function synthStringsRun(out, from, stop, voice, state, d0, d1, d2, rise, fall)
{
    const { f0, ratios, mixes, lp, hp, vibrato, line, dcR, atkSamples, holdSamples } = voice, { phases } = state, [sum, f] = synthScratch, size = synthStringsLine, mask = size - 1;
    let { w, x1, y1 } = state;
    for (let b = from; b < stop; b += 256)
    {
        const count = Math.min(stop, b + 256) - b;
        for (let j = 0; j < count; ++j)
            f[j] = vibrato ? f0*(1 + vibrato(b + j)) : f0, sum[j] = 0;
        for (let v = 0; v < 3; ++v)
            phases[v] = synthSawMovingBlock(sum, f, count, phases[v], ratios[v], mixes[v]);
        synthLpHpBlock(sum, 0, count, lp, hp);
        for (let j = 0; j < count; ++j)
        {
            const i = b + j, dry = sum[j], p0 = w - d0[i] + size, p1 = w - d1[i] + size, p2 = w - d2[i] + size,
                k0 = p0 | 0, k1 = p1 | 0, k2 = p2 | 0, t0 = p0 - k0, t1 = p1 - k1, t2 = p2 - k2;
            line[w] = dry;
            let wet = line[k0 & mask]*(1 - t0) + line[(k0 + 1) & mask]*t0;
            wet += line[k1 & mask]*(1 - t1) + line[(k1 + 1) & mask]*t1;
            wet += line[k2 & mask]*(1 - t2) + line[(k2 + 1) & mask]*t2;
            w = (w + 1) & mask;
            const amp = (i < atkSamples ? rise[i] : 1) * (i < holdSamples ? 1 : fall[i - holdSamples]), x = dry*.35 + wet*.33;
            y1 = x - x1 + dcR*y1, x1 = x;
            out[i] = y1*amp*.2;
        }
    }
    state.w = w, state.x1 = x1, state.y1 = y1;
}

// chip: authentic NES/GameBoy console pulse (12.5%, 25%, 50%) or stepped 4-bit triangle
function* synthChipSteps(k, pitch, seconds)
{
    const [duty, crush, decK] = k;
    const f0 = synthHz(pitch);
    const rel = .025 + .06 * decK;
    const hold = Math.max(.02, seconds);
    const n = Math.round((hold + rel) * musicRate);
    const holdSamples = Math.round(hold * musicRate);
    const relSamples = Math.max(16, n - holdSamples);
    const out = new Float32Array(n);

    const isTri = duty > .82;
    const pw = duty < .28 ? .125 : duty < .58 ? .25 : .5;
    const sus = 1 - .62 * decK;
    const decTau = (.045 + .22 * decK) * musicRate;
    // the crush's sample-hold, a whole number of holds to the cycle, taken where the phase crosses
    // each slot (overnight 5: a hold of a fixed 2 to 9 samples re-timed the pulse's edges onto its
    // own grid, and the note sounded up to 33 cents off in the top octave; locked to the phase, the
    // hold keeps its grit and the note its pitch, through the vibrato too)
    const holds = Math.max(2, Math.round(musicRate / f0 / (1 + Math.round(crush * 8)))); // (two at least: one a cycle never changes, and the note fell silent)
    const vibDelay = .18 * musicRate, vibW = 2 * Math.PI * 6.2 / musicRate;

    // (overnight 3: a narrow pulse sits off zero; a console's output is AC-coupled, so here too)
    let phase = 0, held = 0, slot = -1;
    const dc = synthDCBlock(12);
    for (let i = 0; i < n; ++i)
    {
        const vib = i > vibDelay ? Math.sin((i - vibDelay) * vibW) * .005 : 0;
        const dt = f0 * (1 + vib) / musicRate;
        phase += dt;
        if (phase >= 1) phase -= 1;

        if (Math.floor(phase * holds) !== slot)
        {
            slot = Math.floor(phase * holds);
            if (isTri)
                held = Math.round((1 - 4 * Math.abs(phase - .5)) * 7) / 7;
            else
                held = (phase < pw ? 1 : -1) + synthBlep(phase, dt) - synthBlep((phase + 1 - pw) % 1, dt);
            if (crush > .05)
            {
                const q = 4 + Math.round((1 - crush) * 28);
                held = Math.round(held * q) / q;
            }
        }
        const env = i < holdSamples ? sus + (1 - sus) * Math.exp(-i / decTau) :
            (sus + (1 - sus) * Math.exp(-holdSamples / decTau)) * Math.max(0, 1 - (i - holdSamples) / relSamples);

        out[i] = dc(held * env) * (isTri ? .18 : .12);
        if ((i & 4095) === 4095) yield;
    }
    return synthFinish(out, .6);
}

// ============================================================================
// PLUCK, BELL, ELECTRIC PIANO KEYS
// ============================================================================

function synthPluckRun(out, from, stop, voice, state)
{
    const { excite, line, whole, pickDelay, pick, loss, blend, c } = voice, size = line.length; // (whole + 2)
    let { at, apIn, apOut } = state;
    for (let i = from; i < stop; ++i)
    {
        let x = 0;
        if (i < whole)
            x = excite[i] - (i >= pickDelay ? excite[i - pickDelay] * pick : 0);
        // (the line a whole period ago, and one sample before that: two and one places on)
        let p = at + 2, q = at + 1;
        p >= size && (p -= size);
        q >= size && (q -= size);
        const filtered = loss * (blend * line[p] + (1 - blend) * line[q]);
        const tuned = c * filtered + apIn - c * apOut;
        apIn = filtered;
        apOut = tuned;
        line[at] = x + tuned;
        out[i] = line[at];
        ++at == size && (at = 0);
    }
    state.at = at, state.apIn = apIn, state.apOut = apOut;
}

// pluck: Karplus-Strong physical plucked string with pick-position comb & exact tuning
function* synthPluckSteps(k, pitch, seconds, velBucket, rev)
{
    const [tone, len, rawBright] = k, bright = rev == 2 ? rawBright * (.55 + .45 * synthVelCut(velBucket)) : rawBright;
    const f0 = synthHz(pitch);
    const ring = Math.min(3.4, Math.max(.22, (.28 + 1.8 * len) * Math.sqrt(220 / f0)));
    const n = Math.round(ring * musicRate);
    const out = new Float32Array(n);

    // (rev 2: a darker loop and pick, so the string is not mostly noise above 3 kHz)
    const blend = rev == 2 ? .5 + .32 * bright : .42 + .52 * bright;
    const period = musicRate / f0;
    const whole = Math.max(2, Math.floor(period - (1 - blend) - .1));
    const frac = Math.max(.02, Math.min(.98, period - (1 - blend) - whole));
    const c = (1 - frac) / (1 + frac);
    const loss = Math.min(.9992, 10 ** (-2.8 / (ring * f0)));
    const line = new Float32Array(whole + 2);
    const pickDelay = Math.max(1, Math.min(whole - 1, Math.round(whole * (.12 + .36 * tone))));
    const smooth = rev == 2 ? .07 + .45 * bright : .2 + .72 * bright;

    // burst of filtered noise shaped by pick-position comb
    const excite = new Float32Array(whole);
    let seed = 42424, lo = 0;
    for (let i = 0; i < whole; ++i)
    {
        seed = Math.imul(seed, 1664525) + 1013904223 | 0;
        lo += smooth * ((((seed >>> 8) / 8388608) - 1) - lo);
        excite[i] = lo;
    }
    const state = { at: 0, apIn: 0, apOut: 0 }, voice = { excite, line, whole, pickDelay, pick: .65 - .35 * tone, loss, blend, c };
    for (let from = 0; from < n; from += synthYield)
    {
        const stop = Math.min(n, from + synthYield);
        synthPluckRun(out, from, stop, voice, state);
        if (stop < n) yield;
    }

    // rev 2: a gentle lowpass that follows the key and the velocity (the string's own loop
    // keeps its highs ringing too long for a counter-line under a lead)
    if (rev == 2)
    {
        const lp = synthSVF();
        synthSVFSet(lp, Math.min(4500, 900 + f0 * 6) * (.6 + .4 * synthVelCut(velBucket)), .7);
        for (let i = 0; i < n; ++i)
            out[i] = synthSVFLp(lp, out[i]);
        yield;
    }

    // normalize gently to musical level
    let peak = 0;
    for (let i = 0; i < n; ++i) peak = Math.max(peak, Math.abs(out[i]));
    const gain = peak ? .24 / peak : 0;
    for (let i = 0; i < n; ++i) out[i] *= gain;
    return synthFinish(out, 1);
}

// bell: 2-operator FM bell / celesta / crystal with inharmonic partials and shimmer detune
function* synthBellSteps(k, pitch, seconds, velBucket, rev)
{
    const [tone, len, shimmer] = k;
    const f0 = synthHz(pitch);
    const ring = Math.min(4.0, Math.max(.45, (.55 + 2.6 * len) * Math.sqrt(220 / Math.max(110, f0))));
    const n = Math.round(ring * musicRate);
    const out = new Float32Array(n);

    // (overnight 5: whole-number ratios only, so every partial is a harmonic: the 3.5 of before put
    // a major tenth and a ninth into every note, against a minor chord's third. Dark to bright:
    // 2 (odd partials, hollow), 3, 4, 5 (a bright glassy bell))
    const ratio = tone < .3 ? 2 : tone < .55 ? 3 : tone < .8 ? 4 : 5;
    // (rev 2: a softer strike drives the modulator less: a darker bell)
    const modPeak = (.8 + 3.2 * tone) * (rev == 2 ? synthVelCut(velBucket) : 1);
    const carTau = ring * .33 * musicRate;
    const modTau = ring * (.08 + .07 * tone) * musicRate;
    const detune = 2 ** ((1.5 + 8 * shimmer) / 1200);
    const wC1 = 2 * Math.PI * f0 / musicRate, wM1 = wC1 * ratio;
    const wC2 = wC1 * detune, wM2 = wM1 * detune;
    // (the strike's ping on a harmonic too: the 8th, else the highest under 9.5 kHz; it was 6.23)
    const pingW = 2 * Math.PI * f0 * Math.max(1, Math.min(8, Math.floor(9500 / f0))) / musicRate;
    const pingTau = .012 * musicRate;

    const voice = { carTau, modTau, modPeak, wC1, wM1, wC2, wM2, pingW, pingTau, tone, shimmer };
    for (let at = 0; at < n; at += synthYield)
    {
        const stop = Math.min(n, at + synthYield);
        synthBellRun(out, at, stop, voice);
        if (stop < n) yield;
    }
    return synthFinish(out, .8);
}
function synthBellRun(out, from, stop, voice)
{
    const { carTau, modTau, modPeak, wC1, wM1, wC2, wM2, pingW, pingTau, tone, shimmer } = voice, second = .35 + .65 * shimmer;
    for (let i = from; i < stop; ++i)
    {
        const envC = Math.exp(-i / carTau);
        const envM = modPeak * Math.exp(-i / modTau);
        const v1 = Math.sin(wC1 * i + envM * Math.sin(wM1 * i));
        const v2 = Math.sin(wC2 * i + envM * Math.sin(wM2 * i));
        // (past 50 time constants the ping is 1e-22: under any float's least bit)
        const ping = i < 50 * pingTau ? Math.sin(pingW * i) * Math.exp(-i / pingTau) * .18 * tone : 0;
        out[i] = ((v1 + v2 * second) * .55 * envC + ping) * .2;
    }
}

// keys: warm FM electric piano (Rhodes / Wurlitzer) with tine bell attack and smooth tremolo
// (rev 2, overnight 6: a soft touch rings the tine and the body less and barks less)
function* synthKeysSteps(k, pitch, seconds, velBucket, rev)
{
    const [tone, len, wobble] = k, vc = rev == 2 ? synthVelCut(velBucket) : 1;
    const f0 = synthHz(pitch);
    const rel = .18 + .72 * len;
    const hold = Math.max(.03, seconds);
    const n = Math.round((hold + rel) * musicRate);
    const holdSamples = Math.round(hold * musicRate);
    const relSamples = Math.max(32, n - holdSamples);
    const out = new Float32Array(n);

    const tineRatio = tone < .5 ? 7 : 14;
    const tineIdx = (.35 + 1.6 * tone) * vc;
    const bodyIdx = (.22 + .55 * tone) * vc;
    const tineTau = (.04 + .09 * (1 - tone * .4)) * musicRate;
    const bodyTau = (.45 + 1.2 * len) * musicRate;
    const tremW = 2 * Math.PI * (3.6 + 2.8 * wobble) / musicRate;
    const w0 = 2 * Math.PI * f0 / musicRate;
    const wTine = w0 * tineRatio;
    const wWarm = w0 * 2;
    const bark = 1.05 + .85 * tone * vc;

    const voice = { tineIdx, bodyIdx, w0, wTine, wWarm, bark, holdSamples }, fall = synthFall(relSamples, 1.6),
        body = synthTable('body' + bodyTau, i => .35 + .65 * Math.exp(-i / bodyTau), n), tine = synthTable('tine' + tineTau, i => Math.exp(-i / tineTau), n),
        warm = synthTable('warm', i => Math.exp(-i / (.22 * musicRate)), n), trem = synthTable('trem' + tremW + '|' + wobble, i => 1 - .38 * wobble * (.5 - .5 * Math.cos(i * tremW)), n);
    for (let at = 0; at < n; at += synthYield)
    {
        const stop = Math.min(n, at + synthYield);
        synthKeysRun(out, at, stop, voice, synthTableTo(body, stop), synthTableTo(tine, stop), synthTableTo(warm, stop), synthTableTo(trem, stop), synthTableTo(fall, stop - holdSamples));
        if (stop < n) yield;
    }
    return synthFinish(out, 1.5);
}
function synthKeysRun(out, from, stop, voice, body, tineEnv, warmEnv, trem, fall)
{
    const { tineIdx, bodyIdx, w0, wTine, wWarm, bark, holdSamples } = voice;
    for (let i = from; i < stop; ++i)
    {
        const x = w0 * i, tine = Math.sin(x + tineIdx * tineEnv[i] * Math.sin(wTine * i)), warm = Math.sin(x + bodyIdx * warmEnv[i] * Math.sin(wWarm * i));
        const gate = i < holdSamples ? 1 : fall[i - holdSamples];
        out[i] = Math.tanh(bark * ((warm * .72 + tine * .36) * body[i])) * trem[i] * gate * .22;
    }
}

// ---- overnight 4: sampled types and their fallbacks ----

// THE KNOBS OF A RECORDING (synthShapes): what a sampled type's three knobs do to its recording, once it is rendered. plain: where
// the generator sets them, and there and a little about it (a quarter of the way to either end, synthTurn) the recording plays exactly
// as it is: the generator's knobs differ a little from sound to sound, and those songs keep the recording's own sound. does, one for
// each knob:
//   tune     its pitch, up to 7 semitones either way
//   ring     how long it rings: its own fall up to eight times as deep (or shorter times), or a longer-th of it (synthRingSteps)
//   tone     its highs, over hz: 20 dB less, up to 15 more (more than that is the recording's hiss)
//   strike   its highs in its first moments (fade, in seconds): the stick, the finger, the hammer
//   metal    more: its highs ring on six bands tuned as a cymbal's plate; less: smeared to a hiss
//   shimmer  more: beats against a copy of itself a little sharp; less: its highs are gone after the strike
//   wobble   its level swings, 6 dB at the most, up to 6.4 times a second
// up: only what lies past plain is done here. (The electric piano under it: its tone is synthFmSoftHz's, its length the type's
// tail's, and the recording has no wobble to take away.)
// Whatever is done to its highs, it stays as strong, its peak and its loudest moment near the recording's own.
const synthShapes = {
    kitsnare:  { plain: [.5, .45, .55], does: ['tune', 'ring', 'strike'], hz: 1500, fade: .015, longer: 3 },
    kithat:    { plain: [.05, .5, .5], does: ['ring', 'tone', 'metal'], hz: 5000, longer: 6 },
    vibes:     { plain: [.4, .5, .4], does: ['tone', 'ring', 'shimmer'], longer: 3 },
    marimba:   { plain: [.4, .5, .4], does: ['tone', 'ring', 'shimmer'], longer: 3 },
    kalimba:   { plain: [.5, .5, .5], does: ['tone', 'ring', 'shimmer'], longer: 3 },
    suscymbal: { plain: [.5, .4, .5], does: ['ring', 'tone', 'metal'], hz: 4000, longer: 3 },
    dbass:     { plain: [.5, .5, .5], does: ['tone', 'ring', 'strike'], fade: .03, longer: 3 },
    fmpiano:   { plain: [.5, .5, .4], up: 1, does: ['tone', 'ring', 'wobble'], longer: 2 },
    piano:     { plain: [.38, .3, .8], does: ['tone', 'strike', 'ring'], fade: .08, longer: 2, shorter: 5 },
};
// how far a knob is turned from where the recording is plain, -1 to 1: nothing for the first quarter of the way, then faster and faster
const synthTurn = (k = .5, plain) => { const x = k < plain ? (k - plain)/plain : (k - plain)/(1 - plain || 1); return Math.sign(x)*Math.max(0, (Math.abs(x) - .26)/.74)**1.5; };

function* synthShapedSteps(shape, k, pitch, pack, velBucket, seconds)
{
    const turn = { tune: 0, ring: 0, tone: 0, strike: 0, metal: 0, shimmer: 0, wobble: 0 };
    shape.does.forEach((what, i) => turn[what] = Math.max(shape.up ? 0 : -1, synthTurn(k[i], shape.plain[i])));
    // where its highs begin: a drum's as its table says, a pitched voice's over its second partial (its strike's an octave up)
    const hz = shape.hz || Math.min(7000, Math.max(400, 2.2*synthHz(pitch))), fallIn = time => Math.exp(-1/(time*musicRate));
    let out = yield* samplerRenderSteps(pack, pitch, velBucket, seconds, 7*turn.tune);
    if (!shape.does.some(what => turn[what]))
        return out;

    const [, peak] = synthPower(out, out.length);
    if (turn.shimmer > 0)
    {
        // (sharp enough to beat four times a second, an eighth of a semitone at the most. In step at the start, so it only ever dips)
        const copy = yield* samplerRenderSteps(pack, pitch, velBucket, seconds, Math.min(.125, 12*Math.log2(1 + 4/synthHz(pitch)))), level = .8*turn.shimmer;
        for (let i = 0; i < out.length; ++i)
            out[i] = (out[i] + level*(copy[i] || 0))/(1 + level);
        yield;
    }
    // (before its highs are turned: a louder strike would read as a faster fall)
    if (turn.ring)
        out = yield* synthRingSteps(out, turn.ring > 0 ? shape.longer**turn.ring : (shape.shorter || 8)**turn.ring);
    const n = out.length;
    if (turn.tone || turn.strike || turn.metal || turn.shimmer < 0)
    {
        const [was, , most] = synthPower(out, n);
        if (turn.tone)
            yield* synthShelfSteps(out, hz, turn.tone > 0 ? 15*turn.tone : 20*turn.tone, 1, 1, 0);
        if (turn.strike)
            yield* synthShelfSteps(out, shape.hz || 2*hz, (turn.strike > 0 ? 15 : 20)*turn.strike, 1, fallIn(shape.fade), 0);
        if (turn.shimmer < 0)
            yield* synthShelfSteps(out, hz, 24*turn.shimmer, -1, fallIn(.02), 1);
        if (turn.metal)
            yield* synthMetalSteps(out, turn.metal);
        const [is, high, loudest] = synthPower(out, n), gain = is > 0 ? Math.min(Math.sqrt(was/is), 1.4*peak/high, 1.25*Math.sqrt(most/loudest)) : 1;
        for (let i = 0; i < n; ++i)
            out[i] *= gain;
        yield;
    }
    if (turn.wobble)
    {
        const w = 2*Math.PI*(3.6 + 2.8*k[2])/musicRate, depth = .5*turn.wobble;
        for (let i = 0; i < n; ++i)
            out[i] *= 1 - depth*(.5 - .5*Math.cos(i*w));
        yield;
    }
    return out;
}
// its power, its peak and the power of its loudest 20 ms, over a count of samples
function synthPower(x, count)
{
    const block = Math.round(.02*musicRate);
    let all = 0, peak = 0, most = 0;
    for (let at = 0; at < count; at += block)
    {
        let e = 0;
        for (let i = at, stop = Math.min(count, at + block); i < stop; ++i)
            e += x[i]*x[i], peak = Math.max(peak, Math.abs(x[i]));
        all += e, most = Math.max(most, e);
    }
    return [all, peak, most];
}
// what is over hz, louder or softer by db: a high shelf, from + by*fall**i of it at sample i
function* synthShelfSteps(x, hz, db, by, fall, from)
{
    const A = 10**(db/40), w = 2*Math.PI*hz/musicRate, c = Math.cos(w), al = Math.sin(w)/Math.SQRT2, r = 2*Math.sqrt(A)*al, a0 = A + 1 - (A - 1)*c + r,
        filter = { b0: A*(A + 1 + (A - 1)*c + r)/a0, b1: -2*A*(A - 1 + (A + 1)*c)/a0, b2: A*(A + 1 + (A - 1)*c - r)/a0, a1: 2*(A - 1 - (A + 1)*c)/a0, a2: (A + 1 - (A - 1)*c - r)/a0,
            z1: 0, z2: 0, level: by, fall, from };
    for (let at = 0; at < x.length; at += 4*synthYield)
    {
        synthShelfRun(x, at, Math.min(x.length, at + 4*synthYield), filter);
        yield;
    }
}
function synthShelfRun(x, at, stop, filter)
{
    const { b0, b1, b2, a1, a2, fall, from } = filter;
    let { z1, z2, level } = filter;
    for (let i = at; i < stop; ++i)
    {
        const v = x[i], y = b0*v + z1;
        z1 = b1*v - a1*y + z2, z2 = b2*v - a2*y;
        x[i] = v + (y - v)*(from + level);
        level *= fall;
    }
    filter.z1 = z1, filter.z2 = z2, filter.level = level;
}
// a hat's or a cymbal's metal: the recording against its own ring on six narrow bands (more), or against itself times a slow
// noise, which spreads each of its partials into a hiss (less). Both as strong as the recording, so only the character turns
function* synthMetalSteps(x, turn)
{
    const n = x.length, other = new Float32Array(n), noise = synthNoise(6060), smooth = 1 - Math.exp(-2*Math.PI*1500/musicRate);
    if (turn > 0)
        for (const ratio of synthMetalRatios)
        {
            const band = synthSVF();
            synthSVFSet(band, 3300*ratio, 90*ratio);
            for (let i = 0; i < n; ++i)
                other[i] += synthSVFBp(band, x[i]);
            yield;
        }
    else
    {
        for (let i = 0, slow = 0; i < n; ++i)
            slow += smooth*(noise() - slow), other[i] = x[i]*slow;
        yield;
    }
    const count = Math.min(n, Math.round(.5*musicRate)), [own] = synthPower(x, count), [its] = synthPower(other, count), angle = Math.PI/2*.9*Math.abs(turn), a = Math.cos(angle), b = its > 0 ? Math.sin(angle)*Math.sqrt(own/its) : 0;
    for (let i = 0; i < n; ++i)
        x[i] = a*x[i] + b*other[i];
    yield;
}
// how long it rings, times over: how far it has fallen from its loudest moment, in dB (each 10 ms by the loudest still to come, evened
// over the 90 before), made that many times less or more. Longer: 24 dB louder at the most, and from where the recording is 40 dB down (its own
// hiss from there) it falls on at the pace it had
function* synthRingSteps(x, times)
{
    const block = Math.round(.01*musicRate), count = Math.ceil(x.length/block) + 1, fallen = new Float64Array(count + 1), even = new Float64Array(count + 1);
    for (let b = 0; b < count; ++b)
        fallen[b] = 10*Math.log10(synthPower(x.subarray(b*block, (b + 1)*block), Math.min(block, Math.max(0, x.length - b*block)))[0]/block + 1e-12);
    fallen[count] = -120;
    for (let b = count - 1; b >= 0; --b)
        fallen[b] = Math.max(fallen[b], fallen[b + 1]);
    const top = fallen[0];
    for (let b = 0; b <= count; ++b)
    {
        let sum = 0;
        for (let i = b - 8; i <= b; ++i)
            sum += top - fallen[Math.max(0, i)];
        even[b] = sum/9;
    }
    yield;
    const hiss = Math.max(1, even.findIndex(v => v > 40)), more = 1/times - 1, // (even ends far under 40)
        gainAt = b => more > 0 ? -more*even[b] : 24*(1 - Math.exp(more*Math.min(40, even[b])/24)) - 40/times/hiss*Math.max(0, b - hiss);
    // (shorter: it ends where it is 75 dB down, over its last 5 ms)
    const cut = more > 0 ? even.findIndex(v => v/times > 75)*block : 0, end = cut > 0 ? Math.min(x.length, cut) : x.length, out = end < x.length ? x.slice(0, end) : x;
    for (let b = 0; b*block < end; ++b)
    {
        const g = 10**(gainAt(b)/20), step = (10**(gainAt(b + 1)/20) - g)/block;
        for (let i = 0, at = b*block, n = Math.min(block, end - at); i < n; ++i)
            out[at + i] *= g + step*i;
        b % 64 || (yield);
    }
    if (end < x.length)
        for (let i = 0, fade = Math.min(end, Math.round(.005*musicRate)); i < fade; ++i)
            out[end - 1 - i] *= i/fade;
    return out;
}

// a sampled type: its pack (instruments.js hands the entry), shaped by the knobs, or its fallback voice
const synthSampledSteps = (type, fallback) => function* (k, pitch, seconds, velBucket = 2, rev, pack)
{
    return yield* (pack ? synthShapedSteps(synthShapes[type], k, pitch, pack.pack, velBucket, seconds) : fallback(k, pitch, seconds, velBucket, rev));
};

// OVERNIGHT 24: A PERSON'S OWN SOUND (own.js; its pack is registered by musicRegisterOwn, without it a voice of ours stands in). Its knobs: start, how far
// in it begins, up to half of it; ring, how long it goes on past the note's end, up to 1.5 s (a drum's: how much of it is heard); soft, how slowly it
// comes in, up to .3 s; and a fourth, its tuning, two octaves either way (.5: as it was tuned)
const synthOwnSteps = (drum, fallback) => function* (k, pitch, seconds, velBucket = 2, rev, pack)
{
    if (!pack)
        return yield* fallback(k, pitch, seconds, velBucket, rev);
    const p = pitch + ((k[3] ?? .5) - .5)*48, zone = samplerZone(pack.pack, Math.round(p)), layer = zone.layers[0], step = 2**((p - zone.root - zone.cents/100)/12)*pack.pack.sampleRate/musicRate,
        // (of what can be heard of it: a note without a loop is eight seconds at most, sampler.js)
        skip = Math.floor(.5*k[0]*Math.min(8*musicRate, (layer.loopStart || layer.data.length)/step)), ring = drum ? 0 : .03 + 1.47*k[1]*k[1], held = drum ? 0 : seconds + ring,
        whole = yield* samplerRenderSteps(pack.pack, p, velBucket, held ? held + skip/musicRate : 0),
        length = Math.min(whole.length - skip, drum ? k[1] < 1 ? Math.round((.03 + 2*k[1]*k[1])*musicRate) : Infinity : Math.round(held*musicRate)), out = whole.slice(skip, skip + Math.max(0, length));
    // in: 2 ms where it begins past its start, more if soft; out: over the ring (a drum's: its last third), and the last 5 ms whatever it is
    const up = Math.round(((skip ? .002 : 0) + .3*k[2]*k[2])*musicRate), from = drum ? k[1] < 1 ? Math.round(out.length*.67) : out.length : Math.round(seconds*musicRate), last = Math.round(.005*musicRate);
    for (let i = 0; i < up && i < out.length; ++i)
        out[i] *= .5 - .5*Math.cos(Math.PI*i/up);
    for (let i = from, n = out.length - from; i < out.length; ++i)
        out[i] *= .5 + .5*Math.cos(Math.PI*(i - from + 1)/n);
    for (let i = Math.max(0, out.length - last); i < out.length; ++i)
        out[i] *= (out.length - i)/last;
    return out;
};

// (overnight 9) a revised voice's top softened: its finished note through a fixed low-pass at hz,
// two 2-pole sections (24 dB an octave; -6 dB at hz), as a speaker or a body would. The user rated these voices harsh
// "in the higher treble area"; tools/brilliance.js measures each (the 6-12 kHz share)
const synthSoftened = (steps, hz) => function* (k, pitch, seconds, velBucket, rev, pack, glide)
{
    const out = yield* steps(k, pitch, seconds, velBucket, rev, pack, glide);
    if (rev != 2 || !out)
        return out;
    // (hz may be a function of the knobs and the note's pitch: the slead's, synthLeadSoftHz)
    const w = 2*Math.PI*(typeof hz == 'function' ? hz(k, pitch, velBucket) : hz)/musicRate, c = Math.cos(w), al = Math.sin(w)/Math.SQRT2, a0 = 1 + al,
        b0 = (1 - c)/2/a0, b1 = (1 - c)/a0, a1 = -2*c/a0, a2 = (1 - al)/a0;
    for (let pass = 0; pass < 2; ++pass)
    {
        let z1 = 0, z2 = 0;
        for (let i = 0; i < out.length; ++i)
        {
            const x = out[i], y = b0*x + z1;
            z1 = b1*x - a1*y + z2, z2 = b0*x - a2*y;
            out[i] = y;
        }
    }
    return out;
};

// the slead's softening corner. Overnight 10: the tone past .6 opens it, 5000*(1 + 5*(tone - .6)), to 15 kHz
// (the Synthwave lead was dull, -59 dB brilliance). Overnight 11: so opened, Techno's bare saw (tone 1, a song
// in three) read -17 to -33 dB and the Synthwave chorus lead, an octave up, -25: harsh. Now it opens no
// higher than the note's register allows, 9500*(440/f0)**.8 (6500*... at tone 1, the saw, whose top is the
// brightest); the 5 kHz under tone .6 is as it was (fading to the cap by tone .8). tests/slead.test.js
const synthLeadSoftHz = (k, pitch) =>
{
    const o = Math.max(0, k[0] - .6), saw = Math.max(0, (k[0] - .95)/.05), cap = (9500 - 3000*saw)*(440/synthHz(pitch))**.8;
    return Math.min(5000*(1 + 5*o), Math.max(5000*(1 - 5*o), cap));
};

// the FM piano's softening corner (overnight 12): its tone knob moves it, an octave a half turn: 2650 Hz at 0, 5300 at .5 (4000 until
// overnight 19) and no higher over it, where synthShapes lifts the highs instead. Every style plays it under .5: heard harsh, brighter
// (overnight 19: a harder touch opens it, as the recording's own hard layer did, without that layer's bark: see synthFmSteps)
const synthFmTouch = [.75, .87, 1, 1.12], synthFmSoftHz = (k, pitch, velBucket = 2) => 5300*2**(2*Math.min(.5, (k && k[0] != null ? k[0] : .5)) - 1)*synthFmTouch[velBucket];

// the FM piano (overnight 19): its warm recording at every touch. The pack's hard layer, which every note over half strength
// played, has a second, third and fifth partial louder than the note itself, for as long as it rings: the edge heard in
// Jazz-hop, Techno and Ambient, which no setting could take away. tests/voices19.test.js
const synthFmSteps = function* (k, pitch, seconds, velBucket = 2, rev, pack)
{
    return yield* (pack ? synthShapedSteps(synthShapes.fmpiano, k, pitch, pack.pack, 0, seconds) : synthKeysSteps(k, pitch, seconds, velBucket, rev));
};

// the brass's softening corner (overnight 11, Synthwave #1): the Synthwave chorus brass, an octave over its
// phrase, read -28 dB brilliance (dry chorus stems -31 to -33), harsh. The corner falls with the register,
// 12000*(440/f0) (A4 12 kHz, A5 6 kHz), so its own register keeps its top (a flat 5 kHz dulled it, -49 dB);
// under about 330 Hz it is over 16 kHz and all but open. tests/slead.test.js
const synthBrassSoftHz = (k, pitch) => Math.min(16000, 12000*440/synthHz(pitch));

// ============================================================================
// REGISTER VOICES IN instrumentTypes
// ============================================================================

Object.assign(instrumentTypes, {
    akick:  { drum: 1, knobNames: ['punch', 'length', 'tone'],    renderSteps: synthKickSteps },
    asnare: { drum: 1, knobNames: ['snap', 'length', 'wire'],     renderSteps: synthSnareSteps },
    ahat:   { drum: 1, knobNames: ['open', 'bright', 'metal'],    renderSteps: synthHatSteps },
    // overnight 3: the kit voices (boom: 808-style; punch: 909-style)
    boomkick:   { drum: 1, knobNames: ['tune', 'decay', 'punch'],  renderSteps: synthBoomKickSteps },
    punchkick:  { drum: 1, knobNames: ['tune', 'decay', 'punch'],  renderSteps: synthPunchKickSteps },
    boomsnare:  { drum: 1, knobNames: ['tone', 'snappy', 'decay'], renderSteps: synthBoomSnareSteps },
    punchsnare: { drum: 1, knobNames: ['tone', 'snap', 'decay'],   renderSteps: synthPunchSnareSteps },
    // (overnight 9: the generator no longer writes the riser, swells, downlifter, impact, air bed or
    // drone below: the user rated them bad in every style. They stay playable for a song that
    // names them, and the effect tests use the air bed as a noise source.)
    riser:      { drum: 1, hold: 1, whole: 1, knobNames: ['bright', 'tone', 'swell'], renderSteps: synthRiserSteps },
    // overnight 6: the event voices
    revswell:   { drum: 1, hold: 1, whole: 1, knobNames: ['bright', 'tone', 'swell'], renderSteps: synthRevSwellSteps },
    downlifter: { drum: 1, hold: 1, whole: 1, knobNames: ['bright', 'tone', 'fall'], renderSteps: synthDownlifterSteps },
    impact:     { drum: 1, knobNames: ['weight', 'air', 'length'], renderSteps: synthImpactSteps },
    airbed:     { drum: 1, hold: 1, knobNames: ['tone', 'movement', 'warmth'], renderSteps: synthAirBedSteps },
    drone:      { hold: 1, knobNames: ['tone', 'movement', 'depth'], renderSteps: synthDroneSteps },
    strings:    { hold: 1, knobNames: ['bright', 'swell', 'ensemble'], renderSteps: synthSoftened(synthStringsSteps, 5500) }, // (overnight 9: the tops softened, synthSoftened)
    reese:      { hold: 1, glides: 1, knobNames: ['detune', 'bright', 'grit'], renderSteps: synthReeseSteps },
    woodkick:   { drum: 1, knobNames: ['tune', 'decay', 'snap'], renderSteps: synthWoodKickSteps },
    woodsnare:  { drum: 1, knobNames: ['tune', 'decay', 'snap'], renderSteps: synthWoodSnareSteps },
    woodtom:    { drum: 1, knobNames: ['tune', 'decay', 'snap'], renderSteps: synthWoodTomSteps },
    // overnight 4: a kit's sampled snare and closed hats (packs/kitsnare.mgpk, kithat.mgpk; CC0 VCSL)
    kitsnare:    { drum: 1, sampled: 'kitsnare', knobNames: ['tune', 'decay', 'snap'], renderSteps: synthSampledSteps('kitsnare', synthWoodSnareSteps) },
    kithat:      { drum: 1, sampled: 'kithat', knobNames: ['open', 'bright', 'metal'], renderSteps: synthSampledSteps('kithat', synthHatSteps) },
    // overnight 9: sampled mallets, a kalimba, an FM electric piano and a suspended cymbal (packs/
    // vibes, marimba, kalimba, fmpiano, cymbal .mgpk; CC0 VCSL; the glock, never drawn, removed overnight 10): soft tops for the voices
    // the user rated harsh. The mallets ring until the chord changes, as the bell (overnight 11: or are damped where
    // their voice next strikes a second away, stepDamp, bake.js)
    vibes:     { mute: 'chord', stepDamp: 1, sampled: 'vibes', knobNames: ['tone', 'length', 'shimmer'], renderSteps: synthSampledSteps('vibes', synthBellSteps) },
    marimba:   { mute: 'chord', stepDamp: 1, sampled: 'marimba', knobNames: ['tone', 'length', 'shimmer'], renderSteps: synthSampledSteps('marimba', synthBellSteps) },
    kalimba:   { mute: 'chord', stepDamp: 1, sampled: 'kalimba', knobNames: ['tone', 'length', 'shimmer'], renderSteps: synthSoftened(synthSampledSteps('kalimba', synthBellSteps), 3500) }, // (its tines buzz: softened)
    // (overnight 20: the recording is one whole ring, and nothing ended it at its note's end: it rings as the mallets do)
    // (its length knob, under .45: damped that soon after a note's end)
    fmpiano:   { hold: 1, mute: 'chord', stepDamp: 1, tail: k => k[1] < .45 ? .5*k[1] : Infinity, sampled: 'fmpiano', knobNames: ['tone', 'length', 'wobble'], renderSteps: synthSoftened(synthFmSteps, synthFmSoftHz) }, // (bright FM: softened)
    suscymbal: { drum: 1, sampled: 'cymbal', knobNames: ['length', 'bright', 'metal'], renderSteps: synthSampledSteps('suscymbal', synthCymbalSteps) },
    // overnight 10: the upright (double) bass, plucked (packs/dbass.mgpk, CC0 VSCO 2 CE), for Jazz-hop;
    // a warm woody pluck (synthUprightSteps) until its pack is registered. Monophonic: a note is
    // cut where the next begins, and damped at its own end (bake.js, mono)
    own:       { hold: 1, own: 1, sampled: 'own', knobNames: ['start', 'ring', 'soft'], renderSteps: synthOwnSteps(false, synthBellSteps) },
    ownhit:    { drum: 1, own: 1, sampled: 'own', knobNames: ['start', 'length', 'soft'], renderSteps: synthOwnSteps(true, synthWoodSnareSteps) },
    dbass:     { mono: 1, sampled: 'dbass', knobNames: ['tone', 'length', 'pluck'], renderSteps: synthSampledSteps('dbass', synthUprightSteps) },
    sbass:  { hold: 1, knobNames: ['grit', 'bite', 'release'],    renderSteps: synthBassSteps },
    slead:  { hold: 1, glides: 1, glideSpan: 5, knobNames: ['tone', 'softness', 'detune'], renderSteps: synthSoftened(synthLeadSteps, synthLeadSoftHz) },
    spad:   { hold: 1, knobNames: ['bright', 'swell', 'detune'],  renderSteps: synthPadSteps },
    brass:  { hold: 1, knobNames: ['bright', 'swell', 'detune'],  renderSteps: synthSoftened(synthBrassSteps, synthBrassSoftHz) },

    clap:    { drum: 1, knobNames: ['tone', 'length', 'spread'],   renderSteps: synthClapSteps },
    tom:     { drum: 1, knobNames: ['pitch', 'length', 'drop'],    renderSteps: synthTomSteps },
    shaker:  { drum: 1, knobNames: ['length', 'bright', 'grain'],  renderSteps: synthShakerSteps },
    tick:    { drum: 1, knobNames: ['pitch', 'length', 'tone'],    renderSteps: synthTickSteps },
    cymbal:  { drum: 1, knobNames: ['length', 'bright', 'metal'],  renderSteps: synthCymbalSteps },
    crackle: { drum: 1, knobNames: ['tone', 'length', 'grit'],     renderSteps: synthCrackleSteps },
    // (overnight 5: a plucked string and a struck bell ring on until the chord changes, then are
    // muted there, as a player stops the strings: bake.js, mute 'chord')
    pluck:   { mute: 'chord', knobNames: ['tone', 'length', 'bright'],            renderSteps: synthSoftened(synthPluckSteps, 4500) },
    bell:    { mute: 'chord', knobNames: ['tone', 'length', 'shimmer'],           renderSteps: synthSoftened(synthBellSteps, 4500) },
    chip:    { hold: 1, knobNames: ['duty', 'crush', 'decay'],     renderSteps: synthSoftened(synthChipSteps, 3500) }, // (overnight 9: rated "harsh", the counter "very harsh")
    sub:     { hold: 1, knobNames: ['drive', 'punch', 'release'],  renderSteps: synthSubSteps },
    keys:    { hold: 1, knobNames: ['tone', 'length', 'wobble'],   renderSteps: synthKeysSteps },
});

'use strict';

///////////////////////////////////////////////////////////////////////////////
// waves.js - voices of layered waves, and a mono synth with a ladder filter
//
// Adapted from drip by Dotan J. Nahum, https://github.com/jondot/dripsynth (core/waves.blood, core/mono.blood):
//   MIT License. Copyright (c) 2026 Dotan J. Nahum. The whole notice: THIRD-PARTY.md
//
// THE WAVES (sax, altosax, horns, trumpet, flugelhorn, clarinet, cello, fingerbass). Each is a formula, no recording: how loud each harmonic is as a note begins and how loud later on, with the horn's
// own body staying where it is in hertz while the notes move; a knock at the start; a breath that stays. A note's two waves are worked out
// for its own pitch (waveTable) and one turns into the other.
// A VOICE is up to four of them, each with a level and an envelope of its own, through one low-pass and one envelope (waveVoices).
//
// THE MONO SYNTH (fatbass, growlbass, acidbass, rubberbass, hollowbass, fatlead, softlead, filterpluck, dubstab, warmpoly, polybrass, stringer). Three oscillators that wander a little, driven into a ladder of four stages that give way as they are
// pushed. It runs at twice the rate, as its bends make overtones.
//
// Called from: instruments.js (through instrumentTypes).
///////////////////////////////////////////////////////////////////////////////

// a random function of a text's own, 0 up to 1: a note is the same each time it is made
function waveRandom(text)
{
    let seed = 0;
    for (const c of text)
        seed = Math.imul(seed ^ c.charCodeAt(0), 0x5BD1E995) + 0x6D2B79F5 | 0;
    return () =>
    {
        seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0)/4294967296;
    };
}

const waveHump = (hz, middle, width) => 1/(1 + ((hz - middle)/width)**2);
const waveUnder = (hz, corner) => 1/(1 + (hz/corner)**2); // (12 dB an octave above the corner)

// how loud harmonic n is, at hz: as the note begins, and late in it
const waveTones =
{
    brass: (n, hz, late) => late ? n**-.55*waveUnder(hz, 2600)*(.6 + .8*waveHump(hz, 1200, 600)) : n**-1.8*waveUnder(hz, 900),
    sax: (n, hz, late) => late ? n**-.65*(.12 + waveHump(hz, 600, 220) + .7*waveHump(hz, 1350, 350) + .1*waveHump(hz, 2900, 700)) : n**-1.4*waveUnder(hz, 1100),
    muted: (n, hz, late) => late ? n**-.5*waveUnder(hz, 2600)*(.12 + waveHump(hz, 1500, 420) + .35*waveHump(hz, 700, 300)) : n**-1.5*waveUnder(hz, 1200),
    // (a clarinet's tube sounds the odd harmonics, and the even ones only high up)
    clarinet: (n, hz) => (n%2 ? 1 : .06 + .3*Math.min(1, n/12))/n**1.05*waveUnder(hz, 2200)*(.7 + .5*waveHump(hz, 1400, 500)),
    finger: (n, hz, late) => late ? n**-1.7*waveUnder(hz, 600) : n**-.9*waveUnder(hz, 1500),
    flugel: (n, hz, late) => late ? n**-1*waveUnder(hz, 1500)*(.5 + waveHump(hz, 650, 350)) : n**-1.9*waveUnder(hz, 800),
    alto: (n, hz, late) => late ? n**-.8*waveUnder(hz, 2400)*(.18 + waveHump(hz, 750, 260) + .55*waveHump(hz, 1500, 380)) : n**-1.5*waveUnder(hz, 1100),
    bowed: (n, hz) => n**-.95*waveUnder(hz, 2000)*(.35 + waveHump(hz, 280, 120) + .7*waveHump(hz, 600, 220) + .35*waveHump(hz, 1300, 400)),
};
// morph: seconds from the first wave to the second; knock: how loud, how long, how high; air: how loud, how high
const waveKinds =
{
    brass: { morph: .055, knock: [.1, .03, 1200] },
    sax: { morph: .04, knock: [.25, .03, 1600], air: [.02, 2400] },
    muted: { morph: .05, knock: [.12, .03, 1500], air: [.012, 2400] },
    clarinet: { knock: [.1, .03, 1300], air: [.012, 2000] },
    finger: { morph: .14, knock: [.35, .025, 900] },
    flugel: { morph: .07, knock: [.06, .03, 1000], air: [.014, 1900] },
    alto: { morph: .035, knock: [.2, .03, 1500], air: [.016, 2200] },
    bowed: { air: [.01, 2200] },
    breath: { air: [1, 1800] },
};

// a wave's two tables at a pitch, a turn of 2048 samples each (and the first again, to read between the last two)
const waveTurn = 2048, waveTables = new Map;
function waveTable(wave, hz)
{
    const key = wave + '|' + hz.toFixed(3), old = waveTables.get(key);
    if (old)
        return old;
    const tone = waveTones[wave], most = Math.max(1, Math.min(220, Math.floor(Math.min(16000, musicRate*.45)/hz))), tables = [false, true].map(late =>
    {
        const t = new Float64Array(waveTurn + 1);
        let power = 0;
        for (let n = 1; n <= most; ++n)
        {
            const a = tone(n, n*hz, late);
            if (!a)
                continue;
            power += a*a;
            // (scattered phases, so no wave has one tall peak; both waves' the same, so one turns into the other without a dip)
            const turn = 2*Math.PI*n*n*.38196601, w = 2*Math.PI*n/waveTurn, c = Math.cos(w), s = Math.sin(w);
            let x = a*Math.sin(turn), y = a*Math.cos(turn);
            for (let i = 0; i < waveTurn; ++i)
            {
                t[i] += x;
                const next = x*c + y*s;
                y = y*c - x*s, x = next;
            }
        }
        const gain = .5/Math.sqrt(Math.max(power, 1e-9));
        for (let i = 0; i < waveTurn; ++i)
            t[i] *= gain;
        t[waveTurn] = t[0];
        return t;
    });
    waveTables.size > 200 && waveTables.delete(waveTables.keys().next().value);
    waveTables.set(key, tables);
    return tables;
}

const waveFall = Math.log(100); // (a fall's time is to a hundredth)

// The voices. layers: [wave, level, { tune: semitones, a: seconds in, d: seconds to fall, s: what stays, wide: how far three copies lean apart, late: seconds }].
// a, d, s, r: the envelope of them all. cut: the low-pass, in octaves over 18 Hz (it follows the keys by half); env: octaves the envelope opens it by.
// vib: cents. Knobs: tone (the low-pass, an octave and a half either way), soft (slower in, longer out), blend (every layer but the first)
const waveVoices =
{
    sax: { layers: [['sax', .85, {}], ['breath', .08, { d: .3, s: .2 }]], a: .025, d: 2.5, s: .85, r: .12, cut: 6.4, env: .5, vib: 15, gain: .5 },
    horns: { layers: [['brass', .8, { wide: .24, a: .05 }], ['brass', .3, { tune: -12, wide: .2, a: .1 }]], a: .04, d: 2.5, s: .8, r: .22, cut: 5.9, env: .7, gain: .55 },
    trumpet: { layers: [['muted', .85, {}]], a: .025, d: 2.5, s: .85, r: .12, cut: 6.7, env: .4, vib: 12, gain: .5 },
    clarinet: { layers: [['clarinet', .85, {}]], a: .035, d: 3, s: .9, r: .12, cut: 6.9, env: .2, vib: 6, gain: .5 },
    fingerbass: { layers: [['finger', .95, { d: 2.2, s: .12 }]], a: .003, d: 3, s: .8, r: .09, cut: 6.4, env: .5, gain: .75 },
    flugelhorn: { layers: [['flugel', .85, {}]], a: .04, d: 3, s: .88, r: .16, cut: 6.4, env: .4, vib: 10, gain: .5 },
    altosax: { layers: [['alto', .85, {}], ['breath', .06, { d: .3, s: .2 }]], a: .025, d: 2.5, s: .85, r: .12, cut: 6.5, env: .4, vib: 14, gain: .5 },
    cello: { layers: [['bowed', .8, { wide: .12 }]], a: .09, d: 3, s: .9, r: .3, cut: 7.3, env: .3, vib: 11, gain: .5 },
};
const waveSteps = name => function* (k, pitch, seconds)
{
    const v = waveVoices[name], [tone, soft, blend] = k, ease = 4**(soft - .5), rel = Math.max(.02, v.r*4**(soft - .5)), attack = Math.max(.0015, v.a*8**(soft - .5)), hold = Math.max(.03, seconds),
        n = Math.round((hold + rel)*musicRate), holdSamples = Math.round(hold*musicRate), out = new Float32Array(n), sum = new Float64Array(n), vibrato = v.vib ? synthVibrato(pitch, v.vib) : null, semis = pitch + 57;
    for (const [at, [wave, level, l]] of v.layers.entries())
    {
        const kind = waveKinds[wave], hz = synthHz(pitch + (l.tune || 0)), g = level*level*(at ? 2*blend : 1), a = 1/(((l.a || 0)*ease + .001)*musicRate), d = l.d ? Math.exp(-waveFall/(l.d*musicRate)) : 1, stays = l.s ?? 1;
        if (g <= 0 || hz > musicRate*.45)
            continue;
        const random = waveRandom(name + at + pitch), env = new Float64Array(n); // (its envelope, for all that follows)
        for (let i = 0, e = 0, up = true; i < n; ++i)
            up ? (e += a) >= 1 && (e = 1, up = false) : l.d && (e = stays + (e - stays)*d), env[i] = e*g;
        if (waveTones[wave])
        {
            const [first, second] = waveTable(wave, hz), copies = l.wide ? 3 : 1, lean = l.wide ? l.wide*l.wide*.018 + .0006 : 0, morph = kind.morph || 0, fade = morph ? Math.exp(-1/(morph*musicRate)) : 0;
            for (let c = 0; c < copies; ++c)
            {
                const inc = hz/musicRate*waveTurn*(1 + [0, lean, -lean*.91][c]), gain = copies > 1 ? .6 : 1;
                let p = random()*waveTurn, m = morph ? 1 : 0, step = inc;
                for (let from = 0; from < n; from += synthYield)
                {
                    for (let i = from, stop = Math.min(n, from + synthYield); i < stop; ++i)
                    {
                        vibrato && i%16 == 0 && (step = inc*(1 + vibrato(i)));
                        p += step;
                        p >= waveTurn && (p -= waveTurn);
                        const j = p | 0, f = p - j, y1 = second[j] + (second[j + 1] - second[j])*f;
                        m *= fade;
                        sum[i] += (m > 1e-4 ? y1 + (first[j] + (first[j + 1] - first[j])*f - y1)*m : y1)*env[i]*gain;
                    }
                    yield;
                }
            }
        }
        // the knock, and the breath
        for (const [[loud, time, high], stays] of [kind.knock && [kind.knock, false], kind.air && [kind.air, true]].filter(Boolean))
        {
            const f = Math.min(.9, 2*Math.sin(Math.PI*Math.min(.2, (stays ? time : high)*2**((semis + (l.tune || 0) - 60)/(stays ? 30 : 36))/musicRate))), damp = stays ? .5 : .9, sink = stays ? 1 : Math.exp(-waveFall/(time*2*musicRate));
            let n1 = 0, n2 = 0, level = stays ? 1 : loud;
            for (let i = 0; i < n && level > 1e-4; ++i)
            {
                const x = (random()*2 - 1)*level;
                n1 += f*n2, n2 += f*(x - n1 - n2*damp), level *= sink;
                sum[i] += n2*(stays ? env[i]*loud*1.5 : g*.9);
            }
        }
        yield;
    }
    // all of it through one envelope and one low-pass
    const lp = synthSVF(), up = 1/(attack*musicRate), down = Math.exp(-waveFall/(v.d*musicRate)), off = Math.exp(-waveFall/(rel*musicRate));
    for (let i = 0, e = 0, rising = true; i < n; ++i)
    {
        i >= holdSamples ? e *= off : rising ? (e += up) >= 1 && (e = 1, rising = false) : e = v.s + (e - v.s)*down;
        i%16 || synthSVFSet(lp, Math.min(16000, 18*2**(v.cut + 3*(tone - .5) + (v.env || 0)*e + (semis - 48)/24)), .7);
        out[i] = synthSVFLp(lp, sum[i])*e*v.gain;
        if (i%synthYield == 0)
            yield;
    }
    for (let i = 0, fade = Math.min(n, 256); i < fade; ++i) // (from a hundredth to nothing)
        out[n - 1 - i] *= i/fade;
    return out;
};

// The mono voices. osc: [shape (saw, pulse), semitones, level]; cut: the ladder's corner in octaves over 10 Hz, env: octaves its contour adds, falling to s of
// that in d seconds; reso: 4 sings; push: into the ladder. Knobs: tone (the corner), bite (the contour), push
const monoVoices =
{
    fatbass: { osc: [['saw', 0, .8], ['saw', .07, .65], ['pulse', -12, .7]], cut: 4, env: 3.2, d: .5, s: .18, a: .002, reso: 1.3, push: 1.5, r: .06, gain: .5 },
    fatlead: { osc: [['saw', 0, .75], ['saw', -.05, .65], ['pulse', -12, .4]], cut: 5, env: 1.6, d: .9, s: .45, a: .012, reso: 1.2, push: 1.2, r: .16, vib: 10, gain: .42 },
    growlbass: { osc: [['saw', 0, .8], ['saw', .22, .75], ['saw', -.19, .6]], cut: 5.3, env: 1, d: 1.2, s: .4, a: .004, reso: 1.7, push: 1.8, r: .08, gain: .42 },
    acidbass: { osc: [['saw', 0, .95]], cut: 3.9, env: 3.6, d: .3, s: .06, a: .002, reso: 3.1, push: 1.7, r: .05, gain: .6 },
    rubberbass: { osc: [['pulse', 0, .8], ['pulse', -12, .45]], cut: 3.2, env: 2.4, d: .2, s: .12, a: .003, reso: 1, push: 1.2, r: .07, gain: .65 },
    filterpluck: { osc: [['saw', 0, .8], ['pulse', .05, .5]], cut: 3.2, env: 4, d: .32, s: 0, a: .002, reso: 1.5, push: 1, r: .25, gain: .45 },
    warmpoly: { osc: [['saw', 0, .75], ['saw', .09, .65], ['pulse', -12, .3]], cut: 5.3, env: 1.5, d: 1.6, s: .45, a: .09, reso: .7, push: .8, r: .6, gain: .36 },
    hollowbass: { osc: [['pulse', 0, .8], ['pulse', .11, .7], ['pulse', -12, .35]], cut: 4.9, env: 1.9, d: .45, s: .35, a: .003, reso: .9, push: 1, r: .08, gain: .5 },
    softlead: { osc: [['saw', 0, .6], ['pulse', -12, .5]], cut: 5.5, env: 1.6, d: .8, s: .5, a: .02, reso: .6, push: .8, r: .2, vib: 12, gain: .5 },
    dubstab: { osc: [['saw', 0, .8], ['saw', .08, .6], ['pulse', -12, .25]], cut: 4.9, env: 2.9, d: .38, s: .04, a: .003, reso: 1.7, push: 1.1, r: .22, gain: .42 },
    polybrass: { osc: [['saw', 0, .8], ['saw', -.08, .7]], cut: 5.1, env: 2.5, d: 1.1, s: .5, a: .035, reso: .7, push: .9, r: .28, gain: .38 },
    stringer: { osc: [['saw', 0, .6], ['saw', .13, .55], ['saw', -.12, .55]], cut: 6.6, env: .5, d: 2, s: .7, a: .22, reso: .4, push: .6, r: .8, gain: .42 },
};
const monoGive = x => { const a = Math.min(x*x, 90); return ((a + 105)*a + 945)/((15*a + 420)*a + 945); }; // (tanh(x)/x: what a stage passes of a small change when it is pushed to x)
const monoHalf = [.311051, -.08622, .035115, -.013235, .003719, -.00043]; // (a low-pass at half the rate, every second tap but the middle)
const monoSteps = name => function* (k, pitch, seconds, velBucket, rev, pack, glide)
{
    const v = monoVoices[name], [tone, bite, pushed] = k, sr = 2*musicRate, hold = Math.max(.03, seconds), n = Math.round((hold + v.r)*musicRate), holdSamples = Math.round(hold*musicRate), out = new Float32Array(n), random = waveRandom(name + pitch),
        phase = v.osc.map(() => random()), lean = v.osc.map(() => 0), vibrato = v.vib ? synthVibrato(pitch, v.vib) : null, push = v.push*4**(pushed - .5), line = new Float64Array(24), reso = v.reso, inc = [0, 0, 0],
        up = 1/(v.a*musicRate), off = Math.exp(-waveFall/(v.r*musicRate)), down = Math.exp(-waveFall/(v.d*musicRate)), loopBy = 2*Math.PI*28/sr, blockBy = 2*Math.PI*8/sr, restBy = 2*Math.PI*5/musicRate, off2 = glide ? Math.exp(-1/(glide.time*musicRate)) : 0;
    let s1 = 0, s2 = 0, s3 = 0, s4 = 0, low = 0, block = 0, e = 0, contour = 1, g = 0, slid = glide ? glide.from - pitch : 0, w = 0, rest = 0;
    for (let i = 0; i < n; ++i)
    {
        i >= holdSamples ? e *= off : e < 1 && (e = Math.min(1, e + up));
        contour = v.s + (contour - v.s)*down;
        if (i%16 == 0)
        {
            // (warm parts wander, some cents)
            const bend = (slid ? slid : 0)/12 + (vibrato ? vibrato(i)*1.44 : 0);
            for (let o = 0; o < v.osc.length; ++o)
                lean[o] += (random() - .5)*.0005 - lean[o]*.004, inc[o] = Math.min(.4, 220*2**((pitch + v.osc[o][1])/12 + bend + lean[o])/sr);
            const open = v.cut + 3*(tone - .5) + v.env*(.3 + 1.4*bite)*contour + (pitch + 21)/24;
            g = Math.tan(Math.min(1.1, Math.PI*10*2**Math.min(open, 10.6)/sr));
        }
        slid && (slid *= off2, Math.abs(slid) < .01 && (slid = 0));
        for (let j = 0; j < 2; ++j)
        {
            let x = 0;
            for (let o = 0; o < v.osc.length; ++o)
            {
                const [shape, , level] = v.osc[o], d = inc[o];
                let p = phase[o] + d;
                p >= 1 && (p -= 1);
                phase[o] = p;
                if (shape == 'saw')
                    x += (2*p - 1 - synthBlep(p, d))*level;
                else
                {
                    const q = p + .52 >= 1 ? p - .48 : p + .52;
                    x += ((p < .48 ? 1 : -1) + synthBlep(p, d) - synthBlep(q, d) + .04)*level;
                }
            }
            x *= push, block += (x - block)*blockBy, x -= block;
            // the ladder: for one sample at a time its stages are taken as straight, then all four and the way back are solved at once
            const t0 = monoGive(x - reso*(s4 - low)), t1 = monoGive(s1), t2 = monoGive(s2), t3 = monoGive(s3), t4 = monoGive(s4), d1 = 1/(1 + g*t1), d2 = 1/(1 + g*t2), d3 = 1/(1 + g*t3), d4 = 1/(1 + g*t4),
                a4 = d4*g*t3, a3 = d3*g*t2, a2 = d2*g*t1, a1 = d1*g*t0, rest = d4*s4 + a4*(d3*s3 + a3*d2*s2),
                y1 = (d1*s1 + a1*(x + reso*(low - rest)))/(1 + a1*reso*a2*a3*a4), y2 = d2*s2 + a2*y1, y3 = d3*s3 + a3*y2, y4 = d4*s4 + a4*y3;
            s1 = 2*y1 - s1, s2 = 2*y2 - s2, s3 = 2*y3 - s3, s4 = 2*y4 - s4, low += (y4 - low)*loopBy;
            line[w = (w + 1)%24] = y4;
        }
        let y = line[(w + 24 - 11)%24]*.5;
        for (let t = 0; t < 6; ++t)
            y += monoHalf[t]*(line[(w + 24 - 10 + 2*t)%24] + line[(w + 24 - 12 - 2*t)%24]);
        // (stages pushed harder to one side than the other leave the whole wave standing off the middle: brought back, from under 5 Hz, before the envelope)
        rest += (y - rest)*restBy;
        out[i] = (y - rest)*e*v.gain;
        if (i%synthYield == 0)
            yield;
    }
    for (let i = 0, fade = Math.min(n, 128); i < fade; ++i)
        out[n - 1 - i] *= i/fade;
    return out;
};

for (const name of Object.keys(waveVoices))
    instrumentTypes[name] = { hold: 1, knobNames: ['tone', 'soft', 'blend'], renderSteps: waveSteps(name) };
for (const name of Object.keys(monoVoices))
    instrumentTypes[name] = { hold: 1, glides: 1, glideSpan: 5, knobNames: ['tone', 'bite', 'push'], renderSteps: monoSteps(name) };

'use strict';

///////////////////////////////////////////////////////////////////////////////
// layout.js - a song laid out as one list of notes in time
//
// songLayout walks the order, its sections and their patterns and returns every note that
// sounds, sorted by time, with the seed's subtle variation applied. No audio is made
// here: the list is exact and testable, the bake renders from it, and a visualiser or a
// game reads the same list to follow the music.
//
// Time is in samples. A step is a whole number of samples, so every step lands on one.
//
// RUBATO (section.timeMap { phrase, amount }, overnight 2): time inside each phrase of a section
// (phrase bars, the last one ending at the section's end) is warped by f(x) = x - amount*x*(1 - x):
// a little ahead early in the phrase, broadening into its end, the phrase's ends fixed, so every
// bar line between phrases, every section and the loop keep their exact samples. Note-on,
// note-off and pedal times all pass through the same map (a held note and its pedal stay
// together). Without a timeMap, time is steps times stepSamples, exactly as before.
//
// RITARDANDO (section.ritard r, 0 to 1; an outro's): the section slows as it goes, a step's
// length growing evenly from one step at its start to 1 + r steps at its end (local time
// w -> w + r*w*w/(2N) over its N steps, after any rubato), so its notes span N*(1 + r/2) steps'
// time; the section is that padded up to the next quarter bar (layoutRitardBars), so an ending
// lasts a round length, the pad a moment more of its ring. Past its notes (a held note) time
// runs at the slowest tempo. Sections after it start later by
// what it added; sections before it are as they were.
//
// THE SECTION'S KEY (section.key, overnight 6): every pitched part (the timpani too; a drum is
// not) moves by that many semitones in that section.
//
// CHORD CHANGES (layout.chordChanges, overnight 5): the sample times of the bar lines where the
// chord changes (its root, its quality in section.qualities, or the section's key), and of the half of a bar that has a second one (section.halves), through each section's own warp, and the song's end when the loop's first chord
// differs from the last (the wrap). A plucked or struck voice is muted there (bake.js).
//
// Pitch is in semitones from the instrument's own pitch (A3 for a pitched instrument).
// For a pitched note: the chord in force when the note starts, then the scale.
//   in scale (the default): the note's degree is counted from the chord's, in the scale
//   parallel (song.parallel): the whole pattern moves by the chord's root in semitones,
//     as SP13KTRA's harmony does, so its notes may leave the scale
// A drum's degree is a plain semitone offset: key, scale and chord do not move it.
//
// songLayout takes a song from songValidate and trusts it.
//
// Called from: bake.js musicBakeSteps.
///////////////////////////////////////////////////////////////////////////////

// a ritardando's section in bars: its slowed bars, bars*(1 + r/2), up to the next quarter bar
// (the 1e-9: a product that should be whole, such as 2*1.25, is not padded a quarter)
const layoutRitardBars = (bars, r) => Math.ceil(bars*(1 + r/2)*4 - 1e-9)/4;

function songLayout(song)
{
    const stepSamples = Math.round(musicRate*60/song.bpm/song.stepsPerBeat),
        barSteps = song.beatsPerBar*song.stepsPerBeat,
        count = song.scale.length,
        // a scale degree in semitones: any degree, below the root too
        semitones = d => song.scale[(d%count + count)%count] + 12*Math.floor(d/count),
        infos = song.instruments.map(instrumentInfo),
        notes = [], sections = [], pedalSteps = {}, maps = [],
        chordChanges = [], // (overnight 5: where the chord changes, in samples)
        // a section's chord in a bar: its root, its quality and its key, as one value
        chordOf = (section, b) =>
        {
            const at = b%section.chords.length;
            return section.chords[at] + '|' + (section.qualities && section.qualities[at] || '') + '|' + (section.key || 0);
        };
    let lastChord = null;

    let startStep = 0;   // the section's first step, counted from the song's start
    let startSample = 0; // and its first sample (startStep*stepSamples until a ritardando)
    song.order.forEach((sectionIndex, position) =>
    {
        const section = song.sections[sectionIndex], sectionSteps = section.bars*barSteps, map = section.timeMap, sectionStart = startStep,
            r = section.ritard || 0, firstSample = startSample, extra = startSample - startStep*stepSamples,
            sectionSamples = r ? Math.round(layoutRitardBars(section.bars, r)*barSteps*stepSamples) : sectionSteps*stepSamples;
        // rubato: a step of the section in the section's own (warped) steps
        const phrase = s =>
        {
            if (!map || s <= 0 || s >= sectionSteps)
                return s;
            const P = map.phrase*barSteps, at = Math.floor(s/P)*P, span = Math.min(P, sectionSteps - at), x = (s - at)/span;
            return at + (x - map.amount*x*(1 - x))*span;
        };
        // a step of this section (any, fractional too) in samples from the song's start
        const warp = r ? s =>
        {
            const w = phrase(s), N = sectionSteps;
            return firstSample + (w <= N ? w + r*w*w/(2*N) : N*(1 + r/2) + (w - N)*(1 + r))*stepSamples;
        } : s =>
        {
            if (!map || s <= 0 || s >= sectionSteps)
                return (sectionStart + s)*stepSamples + extra;
            const P = map.phrase*barSteps, at = Math.floor(s/P)*P, span = Math.min(P, sectionSteps - at), x = (s - at)/span;
            return (sectionStart + at + (x - map.amount*x*(1 - x))*span)*stepSamples + extra;
        };
        for (const [patternIndex, from, to] of notes.length < songLimits.songNotes ? section.patterns : [])
        {
            const pattern = song.patterns[patternIndex], inst = pattern.inst,
                instrument = song.instruments[inst], vary = instrument.vary, group = instrument.pedalGroup;
            // the pattern starts at fromBar and repeats until toBar cuts it
            for (let first = from; first < to && notes.length < songLimits.songNotes; first += pattern.bars)
            {
                // its pedal, each repeat's own, cut where the placement is cut
                if (group && pattern.pedals)
                    for (const [a, b] of pattern.pedals)
                    {
                        const start = first*barSteps + a, end = Math.min(to*barSteps, first*barSteps + b);
                        start < end && (pedalSteps[group] ||= []).push([Math.round(warp(start)), Math.round(warp(end))]);
                    }
                for (const [step, degree, length, velocity, accidental = 0] of pattern.notes)
                {
                    if (notes.length >= songLimits.songNotes)
                        break; // a song past the limit plays its first notes only
                    const bar = first + (step/barSteps|0);
                    if (bar >= to)
                        continue;

                    const sectionStep = first*barSteps + step, songStep = startStep + sectionStep;
                    if (hashRandom(song.seed, inst, songStep, hashDrop) < vary.drop)
                        continue;

                    const chord = pattern.fixed ? 0 : section.chords[bar%section.chords.length];
                    const pitch = instrument.tune + (infos[inst].drum ? degree :
                        song.key + (section.key || 0) + 12*instrument.octave + accidental +
                        (song.parallel ? semitones(chord) + semitones(degree) : semitones(chord + degree)));

                    // swing delays every second step; the timing variation is up to 20 ms either way
                    const onset = warp(sectionStep);
                    const time = onset
                        + (instrument.lag ? instrument.lag*.001*musicRate : 0) // (overnight 3: a part's own feel)
                        + (songStep&1 ? song.swing*stepSamples : 0)
                        + (hashRandom(song.seed, inst, songStep, hashTime)*2 - 1)*vary.time*.02*musicRate;

                    const note = {
                        time: Math.max(0, Math.round(time)),
                        inst, pitch,
                        length: map || r ? Math.round(warp(sectionStep + length)) - Math.round(onset) : length*stepSamples,
                        vel: velocity*(1 - vary.vel*hashRandom(song.seed, inst, songStep, hashVelocity)),
                        step: songStep, position };
                    // section dynamics: a gain at the note's onset, apart from its velocity
                    if (section.gain)
                        note.gain = section.gain[0] + (section.gain[1] - section.gain[0])*sectionStep/(section.bars*barSteps);
                    notes.push(note);
                }
            }
        }
        // the bar lines where the chord changes, and a bar's half (through the same warp as the notes)
        for (let b = 0; b < section.bars; ++b)
        {
            const c = chordOf(section, b);
            lastChord !== null && c !== lastChord && chordChanges.push(Math.round(warp(b*barSteps)));
            lastChord = c;
            const half = section.halves && section.halves[b%section.chords.length];
            if (half && half + '|' + (section.key || 0) !== c)
                chordChanges.push(Math.round(warp((b + .5)*barSteps))), lastChord = half + '|' + (section.key || 0);
        }
        const steps = sectionSteps;
        sections.push({ section: sectionIndex, start: startSample, end: startSample + sectionSamples });
        maps.push({ startStep, steps, warp, startSample, samples: sectionSamples, straight: !map && !r });
        startStep += steps;
        startSample += sectionSamples;
    });

    // by time; notes at the same moment keep a fixed order
    notes.sort((a, b) => a.time - b.time || a.inst - b.inst || a.pitch - b.pitch);

    // each pedal group's intervals (in samples already, through the section's time map): sorted, half-open, merged where they overlap
    // (touching is a lift and a press again, which damps what was held)
    const pedals = {};
    for (const group in pedalSteps)
    {
        const merged = pedals[group] = [];
        for (const [a, b] of pedalSteps[group].sort((x, y) => x[0] - y[0] || x[1] - y[1]))
        {
            const last = merged[merged.length - 1];
            last && a < last[1] ? last[1] = Math.max(last[1], b) : merged.push([a, b]);
        }
    }

    // the inverse of the time map: a sample's song step (fractional); in straight time, sample /
    // stepSamples. For readers that count in steps (tools/score-print.js, tools/writing.js)
    const stepAt = sample =>
    {
        const m = maps.find(m => sample < m.startSample + m.samples) || maps[maps.length - 1];
        if (!m)
            return sample/stepSamples;
        if (m.straight || sample <= m.startSample || sample >= m.startSample + m.samples)
        {
            // (straight time, as before a ritardando; past the last section's end, at its pace)
            const pace = sample >= m.startSample + m.samples && !m.straight ? m.samples/m.steps : stepSamples,
                base = sample >= m.startSample + m.samples ? m.startStep + m.steps : m.startStep,
                from = sample >= m.startSample + m.samples ? m.startSample + m.samples : m.startSample;
            return m.startSample == m.startStep*stepSamples && m.straight ? sample/stepSamples : base + (sample - from)/pace;
        }
        let lo = 0, hi = m.steps;
        for (let k = 0; k < 40; ++k)
        {
            const mid = (lo + hi)/2;
            m.warp(mid) < sample ? lo = mid : hi = mid;
        }
        return m.startStep + (lo + hi)/2;
    };

    // the loop's wrap: the last chord back to the loop's first
    const loopSection = song.sections[song.order[song.loop]];
    loopSection && lastChord !== null && chordOf(loopSection, 0) !== lastChord && chordChanges.push(startSample);

    const layout = {
        notes, sections, pedals, chordChanges,
        stepSamples, barSteps,
        beatSamples: stepSamples*song.stepsPerBeat,
        length: startSample,                      // the whole song, in samples
        loopStart: sections[song.loop].start,     // where playback returns to
        // where the outro starts (the song's end without one)
        loopEnd: song.loopEnd < sections.length ? sections[song.loopEnd].start : startSample };
    // (not enumerable: a layout stays plain data, compared and serialised as before)
    // timeAt(position, bar): the sample of a bar (fractional too) of the section at a position in
    // the order, through its warp (bake.js musicCurves)
    Object.defineProperty(layout, 'timeAt', { value: (position, bar) => maps[position].warp(bar*barSteps) });
    return Object.defineProperty(layout, 'stepAt', { value: stepAt });
}

// THE LOOP BY ITSELF (overnight 24; a file that repeats without a gap): the song up to its loop's end, laid out with the notes before the loop left out.
// Baked round the loop (no ending) and cut at layout.loopStart, it starts with the echo and the room of its own end. (Not the loop's sections as a song of
// their own: a note's small differences are drawn from its place in the song, so those would be other notes than the ones heard.)
// song: validated. Returns { song, layout }, as musicBake's option laid takes them
function songLoopOnly(song)
{
    const cut = { ...song, order: song.order.slice(0, song.loopEnd) }, layout = songLayout(cut);
    // (by the section they are in: a first note played a little early is the loop's too, and begins with it)
    layout.notes = layout.notes.filter(n => n.position >= song.loop).map(n => n.time < layout.loopStart ? { ...n, time: layout.loopStart } : n);
    return { song: cut, layout };
}

// THE SONG AS HEARD ONCE THROUGH (a file, the tool's playing): the intro, the loop (the order
// from song.loop up to song.loopEnd) played loops more times, then the outro. Returns a new
// song whose order is written out; its loop and loopEnd mark the first time round and the
// outro. Fewer loops than asked if more would pass songMaxSeconds or the order's limit.
// fill: then, if the whole loop no longer fits, the most of the loop's end that does (its last
// sections, often the last chorus, played again just before the outro: what leads into the
// outro stays as written). song: validated.
function songUnroll(song, loops = 0, fill = false)
{
    const head = song.order.slice(0, song.loopEnd), body = song.order.slice(song.loop, song.loopEnd),
        tail = song.order.slice(song.loopEnd),
        barSeconds = 60/song.bpm*song.beatsPerBar,
        // a section with a ritardando lasts longer (songLayout)
        seconds = list => list.reduce((sum, s) => sum + (song.sections[s].ritard ? layoutRitardBars(song.sections[s].bars, song.sections[s].ritard) : song.sections[s].bars), 0)*barSeconds,
        fits = next => seconds(next.concat(tail)) <= songMaxSeconds && next.length + tail.length <= songLimits.order;
    let order = head;
    for (let k = 0; k < loops && fits(order.concat(body)); ++k)
        order = order.concat(body);
    for (let from = 1; fill && from < body.length; ++from)
        if (fits(order.concat(body.slice(from))))
        {
            order = order.concat(body.slice(from));
            break;
        }
    return { ...song, order: order.concat(tail), loop: song.loop, loopEnd: order.length };
}

'use strict';

///////////////////////////////////////////////////////////////////////////////
// effects.js - what makes a bake sound produced
//
// Passes over whole-song buffers (Float32Array), each in place. The filter and the pump
// are SP13KTRA's post pass (music.js), split up so each instrument has its own; the echo
// is its echo as a shared stereo send; the reverb and the master bus are new.
//
// Each effect is a generator (effectXSteps) that yields every effectSlice samples, so a
// bake can be spread over frames, and a plain function of the same name without Steps
// that runs it at once. The yields sit between chunks, never inside a sample loop: a
// yield there made the whole bake 40% slower.
// The loops themselves are plain functions (effectXRun, effectXBlock), given the state they
// carry on from: a generator resumed after a yield runs its slow code until its loop is
// entered again, a plain function its fast code from the first sample.
//
// Called from: bake.js musicBakeSteps.
///////////////////////////////////////////////////////////////////////////////

const effectSlice = 16384; // samples of work between yields

// is a stretch of a buffer all zero? (most of an instrument's buffer is silence: the
// passes below skip it, which halves a bake)
function effectSilent(buffer, from, to)
{
    for (let i = from; i < to; ++i)
        if (buffer[i])
            return false;
    return true;
}

// run a generator to its end
function effectRun(steps)
{
    while (!steps.next().done);
}

// the filter's cutoff in Hz, 0 to 1: exponential, 70 Hz to 18 kHz
const effectFilterHz = c => 70*(18000/70)**c;

// a lowpass (overnight 6: the trapezoidal state variable filter Andrew Simper published,
// stable however fast it moves; a Chamberlin filter before, which could not open past 3 kHz).
// cutoff: a curve, or segments. A curve is a function of the sample position (called with
// positions that only grow). Segments are [{start, end, from, to}], in samples, each a ramp.
// The cutoff is 0 to 1 (effectFilterHz); from .98 the dry sound crossfades in, and at 1 the
// output is the input. It is read every effectFilterGrid samples, at positions counted from the
// buffer's start (so a shorter buffer is the same sound), the coefficients a line between.
// peak: 0 to 1, how much it rings at its cutoff: none at 0 (a smooth slope, -3 dB there), +8 dB at 1. (Until overnight 19 every
// filter had all of it, and closing one made a sound harder, not softer: it is a sound's own choice now, instrument.peak)
const effectFilterGrid = 32, effectFilterDamp = peak => Math.SQRT2 + (.4 - Math.SQRT2)*peak;
function* effectFilterSteps(buffer, cutoff, peak = 0)
{
    const curve = typeof cutoff == 'function' ? cutoff : effectSegmentCurve(cutoff), k = effectFilterDamp(peak);
    // the coefficients at a position, into an object
    const read = (i, o) =>
    {
        const c = Math.min(1, Math.max(0, curve(i)));
        if (c == o.c)
            return o;
        const g = Math.tan(Math.PI*effectFilterHz(c)/musicRate);
        o.c = c;
        o.dry = c >= 1 ? 1 : c > .98 ? (c - .98)/.02 : 0;
        o.a1 = 1/(1 + g*(g + k)), o.a2 = g*o.a1, o.a3 = g*o.a2;
        return o;
    };
    const state = new Float64Array(2); // (the filter's two integrators)
    let p = {}, q = {}, have = false; // (p, q: the coefficients at a block's ends)
    for (let at = 0; at < buffer.length; at += effectSlice)
    {
        const stop = Math.min(buffer.length, at + effectSlice);
        // silence in and a filter at rest is silence out
        if (Math.abs(state[0]) + Math.abs(state[1]) < 1e-9 && effectSilent(buffer, at, stop))
        {
            state[0] = state[1] = 0, have = false;
            continue;
        }
        have || read(at, p), have = true;
        for (let b = at; b < stop; b += effectFilterGrid)
        {
            read(b + effectFilterGrid, q);
            const end = Math.min(stop, b + effectFilterGrid);
            if (p.dry == 1 && q.dry == 1)
            {
                // open: the input; the filter, at rest on it, will start from here
                state[0] = 0, state[1] = buffer[end - 1];
            }
            else
                effectFilterBlock(buffer, b, end, p, q, state);
            const t = p;
            p = q, q = t;
        }
        yield;
    }
}

// one block of the filter, its coefficients a line from p's to q's
function effectFilterBlock(buffer, from, end, p, q, state)
{
    const s1 = (q.a1 - p.a1)/effectFilterGrid, s2 = (q.a2 - p.a2)/effectFilterGrid, s3 = (q.a3 - p.a3)/effectFilterGrid, sd = (q.dry - p.dry)/effectFilterGrid;
    let a1 = p.a1, a2 = p.a2, a3 = p.a3, dry = p.dry, ic1 = state[0], ic2 = state[1];
    for (let i = from; i < end; ++i, a1 += s1, a2 += s2, a3 += s3, dry += sd)
    {
        const x = buffer[i], v3 = x - ic2, v1 = a1*ic1 + a2*v3, v2 = ic2 + a2*ic1 + a3*v3;
        ic1 = 2*v1 - ic1;
        ic2 = 2*v2 - ic2;
        buffer[i] = v2 + (x - v2)*dry;
    }
    state[0] = ic1, state[1] = ic2;
}

// segments ([{start, end, from, to}]) as a curve: held before the first and after the last
function effectSegmentCurve(segments)
{
    let j = 0;
    return i =>
    {
        while (j < segments.length - 1 && i >= segments[j].end)
            ++j;
        const s = segments[j];
        return s.from + (s.to - s.from)*Math.min(1, Math.max(0, (i - s.start)/(s.end - s.start)));
    };
}
const effectFilter = (...a) => effectRun(effectFilterSteps(...a));

// GRIT (overnight 6; instrument.grit 0..1, 0 off): soft saturation of one instrument, at its own
// level. What drives the curve (a tanh) is the sound against its own peak, followed (up at once,
// down over 150 ms), so a quiet part is as gritty as a loud one and no peak ever passes the
// peak it had; what comes out is brought back to the level that went in, by the two powers
// followed over 120 ms. The harmonics added are rolled off from 6 kHz. Causal, nothing measured
// over the song, so a preview is its song's.
function* effectGritSteps(buffer, grit)
{
    const drive = .4 + 5*grit, norm = 1/Math.tanh(drive), release = Math.exp(-1/(.15*musicRate)), follow = Math.exp(-1/(.12*musicRate)), roll = 1 - Math.exp(-2*Math.PI*6000/musicRate);
    const state = new Float64Array([0, 0, 0, 0, 1, 1]); // (the peak, the roll-off's low-pass, the two powers, the gain's ramp)
    for (let at = 0; at < buffer.length; at += effectSlice)
    {
        const stop = Math.min(buffer.length, at + effectSlice);
        if (state[0] < 1e-7 && effectSilent(buffer, at, stop))
        {
            state.fill(0, 0, 4).fill(1, 4);
            continue;
        }
        effectGritRun(buffer, at, stop, state, drive, norm, release, follow, roll);
        yield;
    }
}

function effectGritRun(buffer, start, stop, state, drive, norm, release, follow, roll)
{
    let [peak, low, pIn, pOut, from, to] = state;
    for (let i = start; i < stop; ++i)
    {
        const j = i & 31;
        if (!j)
            from = to, to = pOut > 1e-14 ? Math.min(1.5, Math.sqrt(pIn/pOut)) : 1;
        const x = buffer[i], a = Math.abs(x);
        peak = a > peak ? a : peak*release;
        const s = peak > 1e-9 ? peak*Math.tanh(drive*x/peak)*norm : x;
        low += roll*(s - x - low);
        const y = x + low;
        pIn = follow*pIn + (1 - follow)*x*x;
        pOut = follow*pOut + (1 - follow)*y*y;
        buffer[i] = y*(from + (to - from)*j/32);
    }
    state[0] = peak, state[1] = low, state[2] = pIn, state[3] = pOut, state[4] = from, state[5] = to;
}

// PHASER (overnight 6; instrument.phaser 0..1, 0 off): four allpass stages swept together between
// about 250 Hz and 2.2 kHz, mixed with the dry sound, so two notches travel through it, and brought
// back to the level that went in (the two powers followed over 200 ms). The sweep takes about
// period samples, fitted so whole sweeps fill the loop, and is counted from the loop's start.
function* effectPhaserSteps(buffer, amount, period, loopStart, loopEnd)
{
    const loop = Math.max(1, loopEnd - loopStart), w = 2*Math.PI*Math.max(1, Math.round(loop/period))/loop, depth = .9*amount,
        follow = Math.exp(-1/(.2*musicRate)), coefficient = i => { const g = Math.tan(Math.PI*740*3**Math.sin(w*(i - loopStart))/musicRate); return (g - 1)/(g + 1); };
    let s1 = 0, s2 = 0, s3 = 0, s4 = 0, pIn = 0, pOut = 0, a = 0, step = 0, from = 1, to = 1;
    for (let at = 0; at < buffer.length; at += effectSlice)
    {
        const stop = Math.min(buffer.length, at + effectSlice);
        if (Math.abs(s1) + Math.abs(s2) + Math.abs(s3) + Math.abs(s4) < 1e-9 && effectSilent(buffer, at, stop))
        {
            s1 = s2 = s3 = s4 = pIn = pOut = 0, from = to = 1;
            continue;
        }
        for (let i = at; i < stop; ++i)
        {
            const j = i & 31;
            if (!j)
            {
                a = coefficient(i), step = (coefficient(i + 32) - a)/32;
                from = to, to = pOut > 1e-14 ? Math.min(1.6, Math.max(.6, Math.sqrt(pIn/pOut))) : 1;
            }
            // (each stage: y = a*x + s, s = x - a*y)
            const c = a + step*j, x = buffer[i];
            let y = c*x + s1, z;
            s1 = x - c*y;
            z = c*y + s2, s2 = y - c*z;
            y = c*z + s3, s3 = z - c*y;
            z = c*y + s4, s4 = y - c*z;
            const mixed = x + depth*z;
            pIn = follow*pIn + (1 - follow)*x*x;
            pOut = follow*pOut + (1 - follow)*mixed*mixed;
            buffer[i] = mixed*(from + (to - from)*j/32);
        }
        yield;
    }
}

// the pump's gain at a sample: out over the last 10 ms before a beat, in over 50 ms after
// (a cut to zero at the beat clicks on anything still sounding there)
function effectPumpGain(i, beatSamples)
{
    const p = i%beatSamples;
    return Math.min(1, p/2205, (beatSamples - p)/441);
}

// duck a buffer on every beat; depth 1 is the whole pump, 0 none
function* effectPumpSteps(buffer, beatSamples, depth)
{
    for (let at = 0; at < buffer.length; at += effectSlice)
    {
        const stop = Math.min(buffer.length, at + effectSlice);
        if (effectSilent(buffer, at, stop))
            continue;
        effectPumpRun(buffer, at, stop, beatSamples, depth);
        yield;
    }
}
function effectPumpRun(buffer, from, stop, beatSamples, depth)
{
    for (let i = from; i < stop; ++i)
        buffer[i] *= 1 - depth + depth*effectPumpGain(i, beatSamples);
}
const effectPump = (...a) => effectRun(effectPumpSteps(...a));

// the echo: what was sent comes back `delay` samples later at `feedback`, again and
// again, each repeat crossing to the other side (a ping-pong; anything centred stays
// centred). The repeats are added to left and right. The send buffers are used as the
// echo's memory and are not the sends afterwards.
// pump: how far the repeats duck on the beat, as the instruments do
// mono: pass the same buffer as sendLeft and sendRight, and as left and right, and
// feedback lands once (the ping-pong has nowhere to go)
function* effectEchoSteps(sendLeft, sendRight, left, right, delay, feedback, beatSamples, pump, tone = 1)
{
    const mono = sendLeft == sendRight, warm = tone < .999;
    const lpA = warm ? Math.exp(-2*Math.PI*900*2**(tone*3.5)/musicRate) : 0, lpB = 1 - lpA;
    const hpA = warm ? Math.exp(-2*Math.PI*150/musicRate) : 0;
    const state = new Float64Array(6); // (each side's low-pass, high-pass and the high-pass's last input)
    for (let at = delay; at < left.length; at += effectSlice)
    {
        const stop = Math.min(left.length, at + effectSlice);
        if (mono)
            effectEchoMonoRun(sendLeft, left, at, stop, delay, feedback, beatSamples, pump, warm, lpA, lpB, hpA, state);
        else
            effectEchoStereoRun(sendLeft, sendRight, left, right, at, stop, delay, feedback, beatSamples, pump, warm, lpA, lpB, hpA, state);
        yield;
    }
}
function effectEchoMonoRun(send, out, from, stop, delay, feedback, beatSamples, pump, warm, lpA, lpB, hpA, state)
{
    let lp = state[0], hp = state[2], prev = state[4];
    for (let i = from; i < stop; ++i)
    {
        const g = pump ? feedback*(1 - pump + pump*effectPumpGain(i, beatSamples)) : feedback;
        let l = g*send[i - delay];
        if (warm)
        {
            lp = lpB*l + lpA*lp;
            hp = hpA*(hp + lp - prev);
            prev = lp;
            l = hp;
        }
        send[i] += l;
        out[i] += l;
    }
    state[0] = lp, state[2] = hp, state[4] = prev;
}
function effectEchoStereoRun(sendLeft, sendRight, left, right, from, stop, delay, feedback, beatSamples, pump, warm, lpA, lpB, hpA, state)
{
    // nothing sent and nothing ringing: nothing comes back
    if (!state[0] && !state[1] && !state[2] && !state[3] && effectSilent(sendLeft, from - delay, stop - delay) && effectSilent(sendRight, from - delay, stop - delay))
        return;
    let lpL = state[0], lpR = state[1], hpL = state[2], hpR = state[3], prevL = state[4], prevR = state[5];
    for (let i = from; i < stop; ++i)
    {
        const g = pump ? feedback*(1 - pump + pump*effectPumpGain(i, beatSamples)) : feedback;
        let l = g*sendRight[i - delay], r = g*sendLeft[i - delay];
        if (warm)
        {
            lpL = lpB*l + lpA*lpL; hpL = hpA*(hpL + lpL - prevL); prevL = lpL; l = hpL;
            lpR = lpB*r + lpA*lpR; hpR = hpA*(hpR + lpR - prevR); prevR = lpR; r = hpR;
        }
        sendLeft[i] += l;
        sendRight[i] += r;
        left[i] += l;
        right[i] += r;
    }
    state[0] = lpL, state[1] = lpR, state[2] = hpL, state[3] = hpR, state[4] = prevL, state[5] = prevR;
}
const effectEcho = (...a) => effectRun(effectEchoSteps(...a));

// THE MASTER BUS (overnight 4; its fourth revision,
// master.mixRev = 4, overnight 9; every song's since overnight 10, the older ones gone):
// needing no look at the whole song, so a preview is its song's opening sample for sample.
// In order:
//   1. one fixed gain (effectMasterGain, calibrated once for every style: no measurement);
//   2. drive (0..1): a soft knee rounding the peaks (linear up to 1 - drive, then rounding
//      off towards 1);
//   2b. the EQ (opts.eq: [low, lowMid, high] dB): a low shelf (100 Hz), a low-mid bell (280 Hz)
//       and a high shelf (6 kHz); and the bass made mono: the side (L-R) high-passed at 120 Hz,
//       24 dB an octave (a kick or a bass never wanders off the middle);
//   3. the glue compressor (glue 0..1, 0 off): a stereo-linked RMS detector, a soft knee, a
//      gentle ratio, attack about 20 ms, release about 250 ms; its makeup is the gain it
//      takes at the target level, fixed, so a typical song keeps its loudness; its detector
//      listens through a high-pass at 100 Hz (a kick's sub never pumps the whole mix);
//   4. the loudness trim (master.loudness, dB), after the compressor, so it moves the level
//      by exactly what it says;
//   4b. a soft clip after the trim, just under the ceiling: a short peak is rounded, not
//       limited (the limiter's hold ducked what followed it); the limiter stays, a guard;
//   5. the limiter: a 3 ms lookahead, a ceiling of -1 dBFS. Its gain at a sample is the mean
//      over the last L+1 positions of a held minimum, each of whose windows covers that
//      sample, so no sample passes the ceiling; the hold releases over about 80 ms.
// LOOPING (loop = {start, end}): both are stateful, so the loop is processed in its steady
// state (the detectors run over the loop first, discarded) and the limiter reads past the
// loop's end into its start; the intro's last 100 ms blend into the compressor's gain at
// the loop point. A looping bake's preview matches it up to that blend. The EQ's filters are
// causal (a preview is still its opening); a loop's are primed over its last half second, so
// its seam meets, and the intro's last 10 ms ease into that state (inside the same 100 ms).
// The buffers are processed in place (mono: the same buffer twice). Returns the fixed gain.
const effectMasterGain = 1.3, effectLimitCeiling = .891; // (calibrated: every style's median active-span level at the starting commit's, -16.97 dBFS over seeds 1001-1040; 1.5 measured -16.09, 1.36 -16.59 (40 seeds), 1.3 -16.73 against -16.97 (seeds 1001-1010): stopped there)
const effectEqBands = [100, 280, 6000], effectMonoBelow = 120, effectGlueListen = 100, effectClipKnee = .8;
function* effectMasterSteps(left, right, drive = 0, glue = 0, loudness = 0, loop = null, opts = null)
{
    const n = left.length, mono = left == right, R = musicRate, gain = effectMasterGain,
        knee = drive > 0 ? Math.min(.9, Math.max(.5, 1 - drive)) : 0,
        looping = !!loop && loop.end > loop.start && loop.end <= n, start = looping ? loop.start : 0, end = looping ? loop.end : n;

    // 1, 2: the fixed gain, the drive
    for (let at = 0; at < n; at += effectSlice)
    {
        const stop = Math.min(n, at + effectSlice);
        effectDriveRun(left, at, stop, gain, knee);
        mono || effectDriveRun(right, at, stop, gain, knee);
        yield;
    }

    // 2b: the EQ, the mono bass
    {
        const eq = opts && opts.eq || [0, 0, 0], make = () => effectEqState(eq, !mono), run = function* (s, from, to, write)
        {
            for (let at = from; at < to; at += effectSlice)
            {
                effectEqRun(s, left, mono ? null : right, at, Math.min(to, at + effectSlice), write);
                yield;
            }
        };
        if (!looping)
            yield* run(make(), 0, n, true);
        else
        {
            // (overnight 10: the intro's state at the loop's top differs from the loop end's, which the loop is
            // run from so it meets itself: on the first pass that was a step. The intro's own filters run one
            // sample on, onto the loop's top, unwritten; the difference from what the loop starts on is eased
            // into the intro's last 10 ms, so the intro meets the loop and the loop still meets itself)
            const intro = make();
            start && (yield* run(intro, 0, start, true));
            const one = [Float32Array.of(left[start]), mono ? null : Float32Array.of(right[start])];
            start && effectEqRun({ ...intro, mid: intro.mid.slice(), sideEq: intro.sideEq.slice(), sideHp: intro.sideHp.slice() }, one[0], one[1], 0, 1, true);
            const warm = make();
            yield* run(warm, Math.max(start, end - Math.round(.5*R)), end, false);
            yield* run(warm, start, n, true);
            const ease = Math.min(start, Math.round(.01*R));
            for (const [ch, k] of mono ? [[left, 0]] : [[left, 0], [right, 1]])
            {
                const step = ch[start] - one[k][0];
                for (let j = 1; j <= ease; ++j)
                    ch[start - j] += step*(.5 + .5*Math.cos(Math.PI*j/(ease + 1)));
            }
        }
    }

    // 3, 4: the compressor and the trim
    const trim = 10**(loudness/20);
    if (glue > 0)
    {
        const target = -17, threshold = target + 4 - 6*glue, ratio = 1.5 + 1.5*glue, width = 6,
            curve = db => db < threshold - width/2 ? 0 : db > threshold + width/2 ? (db - threshold)*(1 - 1/ratio) :
                (1 - 1/ratio)*(db - threshold + width/2)**2/(2*width),
            makeup = curve(target),
            detect = Math.exp(-1/(.005*R)), attack = Math.exp(-1/(.02*R)), release = Math.exp(-1/(.25*R));
        // (effectGlueRun) a sample through the detector: the state {power, reduction in dB, the gain ramp}.
        // The power follows every sample; the gain is worked out every 16 samples (at positions
        // counted from the song's top, so a preview's are its song's) and ramps linearly to it
        // over the next 16: the log and the power once a block, not once a sample (the bus took
        // a third of a long song's bake)
        const block = effectGlueBlock, attackB = attack**block, releaseB = release**block;
        const listen = effectBiquad('hp', effectGlueListen, .7071);
        const glueState = s => ({ ...s, left, right: mono ? null : right, curve, makeup, detect, attackB, releaseB, trim, listen, l1: 0, l2: 0, r1: 0, r2: 0 });
        const apply = function* (s, from, to, keep)
        {
            const write = keep ? to - keep.length : to; // (from here the gains are kept: applied after, blended)
            for (let at = from; at < to; at += effectSlice)
            {
                const stop = Math.min(to, at + effectSlice);
                effectGlueRun(s, at, Math.min(stop, write), 1, null, 0);
                effectGlueRun(s, Math.max(at, write), stop, 0, keep, write);
                yield;
            }
        };
        const g0 = 10**(makeup/20), s = glueState({ power: 0, reduction: 0, from: g0, to: g0 });
        if (!looping)
            yield* apply(s, 0, n);
        else
        {
            const blend = Math.min(start, Math.round(.1*R)), tailGains = new Float32Array(blend);
            yield* apply(s, 0, start, blend ? tailGains : null);
            // the loop's steady state: twice over the loop, nothing written
            const w = { ...s };
            for (let pass = 0; pass < 2; ++pass)
                for (let at = start; at < end; at += effectSlice)
                {
                    effectGlueRun(w, at, Math.min(end, at + effectSlice), 0, null, 0);
                    yield;
                }
            const first = { ...w }, atLoop = effectGlueRun(first, start, start + 1, 0, null, 0); // the gain the loop starts on
            yield* apply(w, start, end);
            for (let k = 0; k < blend; ++k)
            {
                const i = start - blend + k, f = .5 - .5*Math.cos(Math.PI*(k + 1)/(blend + 1)), g = tailGains[k]*(1 - f) + atLoop*f;
                left[i] *= g*trim;
                mono || (right[i] *= g*trim);
            }
            for (let i = end; i < n; ++i) // (past a loop's end: nothing plays it; kept level)
            {
                left[i] *= trim;
                mono || (right[i] *= trim);
            }
        }
    }
    else if (trim != 1)
        for (let at = 0; at < n; at += effectSlice)
        {
            for (let i = at, stop = Math.min(n, at + effectSlice); i < stop; ++i)
            {
                left[i] *= trim;
                mono || (right[i] *= trim);
            }
            yield;
        }

    // 4b: the soft clip
    for (let at = 0; at < n; at += effectSlice)
    {
        const stop = Math.min(n, at + effectSlice);
        effectClipRun(left, at, stop, effectLimitCeiling);
        mono || effectClipRun(right, at, stop, effectLimitCeiling);
        yield;
    }

    // 5: the limiter
    const L =Math.max(1, Math.round(.003*R)), ceiling = effectLimitCeiling, hold = Math.exp(-1/(.08*R)),
        need = i => { const a = mono ? Math.abs(left[i]) : Math.max(Math.abs(left[i]), Math.abs(right[i])); return a > ceiling ? ceiling/a : 1; };
    // what the loop's top needs, before anything is limited (read when the loop's end looks ahead)
    const wrap = new Float32Array(L + 1).fill(1);
    if (looping)
        for (let k = 0; k <= L && start + k < end; ++k)
            wrap[k] = need(start + k);
    const needAt = p => p < end ? need(p) : looping ? wrap[p - end] : 1;
    // a stream: fed the need at each position, it gives the gain for the position L behind
    const limiter = () => ({ L, hold, dq: new Float64Array(L + 2), di: new Float64Array(L + 2), ring: new Float64Array(L + 1).fill(1), head: 0, tail: 0, fed: 0, held: 1, sum: L + 1, slot: 0, gains: new Float64Array(effectLimitBlock), needs: new Float64Array(effectLimitBlock) });
    // the needs of count positions from p, fed
    const feedAt = (feed, p, count) =>
    {
        if (p + count <= end)
            effectLimitNeeds(feed.needs, left, mono ? null : right, p, count, ceiling);
        else
            for (let j = 0; j < count; ++j)
                feed.needs[j] = needAt(p + j);
        effectLimitFeed(feed, count);
    };
    const limit = function* (feed, from, to)
    {
        for (let at = from; at < to; at += effectSlice)
        {
            for (let b = at, stop = Math.min(to, at + effectSlice); b < stop; b += effectLimitBlock)
            {
                const count = Math.min(stop, b + effectLimitBlock) - b;
                feedAt(feed, b + L, count);
                effectLimitApply(feed, left, mono ? null : right, b, count);
            }
            yield;
        }
    };
    const primed = (from, to) => { const f = limiter(); for (let p = from; p < to; p += effectLimitBlock) feedAt(f, p, Math.min(to, p + effectLimitBlock) - p); return f; };
    if (!looping)
        yield* limit(primed(0, L), 0, n);
    else
    {
        start && (yield* limit(primed(0, L), 0, start));
        // the loop's state: primed over its last half second and into its top
        const warm = limiter(), from = Math.max(start, end - Math.round(.5*R));
        for (let p = from; p < end + L; p += effectLimitBlock)
            feedAt(warm, p, Math.min(end + L, p + effectLimitBlock) - p);
        // (fed to end + L - 1: the next gain is for position end - 1 + 1 = the loop's top)
        // re-aim: the stream gives the gain for the position L behind the last fed, so the
        // first gain of the loop comes from feeding position start + L
        yield* limit(warm, start, end);
        for (let i = end; i < n; ++i) // (past a loop's end: nothing plays it, but never over)
        {
            const g = need(i);
            left[i] *= g;
            mono || (right[i] *= g);
        }
    }
    return gain;
}

// the fixed gain and the drive's soft knee; what is not finite is silence
function effectDriveRun(buffer, from, stop, gain, knee)
{
    for (let i = from; i < stop; ++i)
    {
        const v = buffer[i];
        let x = isFinite(v) ? v*gain : 0;
        if (knee)
        {
            const a = Math.abs(x);
            a <= knee || (x = Math.sign(x)*(knee + (1 - knee)*Math.tanh((a - knee)/(1 - knee))));
        }
        buffer[i] = x;
    }
}

// the glue compressor over a stretch: the gains written into the mix (write), or kept (keep, its
// first at keepFrom), or neither. Returns the last sample's gain
const effectGlueBlock = 16;
function effectGlueRun(s, from, stop, write, keep, keepFrom)
{
    const { left, right, curve, makeup, detect, attackB, releaseB, trim, listen } = s, block = effectGlueBlock;
    let { power, reduction, l1, l2, r1, r2 } = s, ramp = s.from, to = s.to, g = 0;
    for (let i = from; i < stop; ++i)
    {
        const l = left[i], r = right ? right[i] : 0;
        // (the detector hears above the bass; a direct-form-2 transposed high-pass)
        const { b0, b1, b2, a1, a2 } = listen, hl = b0*l + l1, hr = b0*r + r1;
        l1 = b1*l - a1*hl + l2, l2 = b2*l - a2*hl;
        r1 = b1*r - a1*hr + r2, r2 = b2*r - a2*hr;
        const p = right ? (hl*hl + hr*hr)/2 : hl*hl;
        power = detect*power + (1 - detect)*p;
        const j = i % block;
        if (!j)
        {
            const want = curve(10*Math.log10(power + 1e-12)), a = want > reduction ? attackB : releaseB;
            reduction = a*reduction + (1 - a)*want;
            ramp = to, to = 10**((makeup - reduction)/20);
        }
        g = ramp + (to - ramp)*(j + 1)/block;
        if (write)
        {
            left[i] = l*(g*trim);
            right && (right[i] = r*(g*trim));
        }
        else if (keep)
            keep[i - keepFrom] = g;
    }
    s.power = power, s.reduction = reduction, s.from = ramp, s.to = to;
    s.l1 = l1, s.l2 = l2, s.r1 = r1, s.r2 = r2;
    return g;
}

// a biquad's coefficients (RBJ's cookbook), normalized: 'hp' (q), 'low'/'high' shelf (db, slope 1),
// 'bell' (db, q)
function effectBiquad(kind, hz, q, db = 0)
{
    const w = 2*Math.PI*hz/musicRate, c = Math.cos(w), sn = Math.sin(w), A = 10**(db/40);
    let b0, b1, b2, a0, a1, a2;
    if (kind == 'hp')
    {
        const al = sn/(2*q);
        b0 = (1 + c)/2, b1 = -(1 + c), b2 = (1 + c)/2, a0 = 1 + al, a1 = -2*c, a2 = 1 - al;
    }
    else if (kind == 'bell')
    {
        const al = sn/(2*q);
        b0 = 1 + al*A, b1 = -2*c, b2 = 1 - al*A, a0 = 1 + al/A, a1 = -2*c, a2 = 1 - al/A;
    }
    else
    {
        const al = sn/2*Math.SQRT2, s = 2*Math.sqrt(A)*al, k = kind == 'low' ? 1 : -1;
        b0 = A*((A + 1) - k*(A - 1)*c + s), b1 = 2*k*A*((A - 1) - k*(A + 1)*c), b2 = A*((A + 1) - k*(A - 1)*c - s);
        a0 = (A + 1) + k*(A - 1)*c + s, a1 = -2*k*((A - 1) + k*(A + 1)*c), a2 = (A + 1) + k*(A - 1)*c - s;
    }
    return { b0: b0/a0, b1: b1/a0, b2: b2/a0, a1: a1/a0, a2: a2/a0 };
}
// the master's EQ and mono bass: its filters and their states. The EQ's bands at 0 dB are left out
function effectEqState(eq, stereo)
{
    const bands = [['low', effectEqBands[0], 0, eq[0]], ['bell', effectEqBands[1], 1.2, eq[1]], ['high', effectEqBands[2], 0, eq[2]]]
        .filter(b => b[3]).map(b => effectBiquad(...b));
    // (a 4th-order Butterworth: two sections, q .541 and 1.307)
    const side = stereo ? [effectBiquad('hp', effectMonoBelow, .5412), effectBiquad('hp', effectMonoBelow, 1.3066)] : [];
    return { bands, side, mid: new Float64Array(2*bands.length), sideEq: new Float64Array(2*bands.length), sideHp: new Float64Array(4) };
}
function effectBiquadRun(f, z, k, x)
{
    const y = f.b0*x + z[k];
    z[k] = f.b1*x - f.a1*y + z[k + 1], z[k + 1] = f.b2*x - f.a2*y;
    return y;
}
// a stretch through the EQ and the mono bass (in mid/side: the same EQ on both is the EQ on
// each side); written, or only the states moved
function effectEqRun(s, left, right, from, stop, write)
{
    const { bands, side, mid, sideEq, sideHp } = s, nb = bands.length;
    for (let i = from; i < stop; ++i)
    {
        let m = right ? (left[i] + right[i])/2 : left[i], d = right ? (left[i] - right[i])/2 : 0;
        for (let b = 0; b < nb; ++b)
            m = effectBiquadRun(bands[b], mid, 2*b, m);
        if (right)
        {
            d = effectBiquadRun(side[0], sideHp, 0, d), d = effectBiquadRun(side[1], sideHp, 2, d);
            for (let b = 0; b < nb; ++b)
                d = effectBiquadRun(bands[b], sideEq, 2*b, d);
        }
        if (write)
        {
            left[i] = m + d;
            right && (right[i] = m - d);
        }
    }
}
// the master's soft clip: below knee*ceiling untouched, above it rounded toward the ceiling, never past it
function effectClipRun(buffer, from, stop, ceiling)
{
    const k = effectClipKnee*ceiling, span = ceiling - k;
    for (let i = from; i < stop; ++i)
    {
        const v = buffer[i], a = Math.abs(v);
        a > k && (buffer[i] = Math.sign(v)*(k + span*Math.tanh((a - k)/span)));
    }
}

// the limiter, a block at a time: what each position needs (1, no limiting, or less)
const effectLimitBlock = 256;
function effectLimitNeeds(needs, left, right, from, count, ceiling)
{
    for (let j = 0; j < count; ++j)
    {
        let a = Math.abs(left[from + j]);
        if (right)
        {
            const r = Math.abs(right[from + j]);
            r > a && (a = r);
        }
        needs[j] = a > ceiling ? ceiling/a : 1;
    }
}
// the stream fed a block's needs, its gains into s.gains.
// (a need of 1, no limiting, is never a window's least: only needs under 1 are kept, and
// an empty window's least is 1; with nothing kept, nothing held and the ring all 1, the
// gain is 1 at once: the usual case, most of a song)
function effectLimitFeed(s, count)
{
    const { L, hold, dq, di, ring, gains, needs } = s, size = L + 2;
    let { head, tail, fed, held, sum, slot } = s;
    for (let k = 0; k < count; ++k)
    {
        const x = needs[k];
        if (x < 1)
        {
            while (tail > head && dq[(tail - 1)%size] >= x)
                --tail;
            dq[tail%size] = x, di[tail%size] = fed, ++tail;
        }
        const i = fed++ - L;
        while (tail > head && di[head%size] < i)
            ++head;
        if (i < 0 || (tail == head && held == 1 && sum == L + 1))
        {
            gains[k] = 1;
            continue;
        }
        const m = tail > head ? dq[head%size] : 1, v = held + (1 - held)*(1 - hold);
        held = m < v ? m : v;
        sum += held - ring[slot];
        ring[slot] = held;
        ++slot > L && (slot = 0);
        gains[k] = sum/(L + 1);
    }
    s.head = head, s.tail = tail, s.fed = fed, s.held = held, s.sum = sum, s.slot = slot;
}
function effectLimitApply(s, left, right, from, count)
{
    const { gains } = s;
    for (let j = 0; j < count; ++j)
        left[from + j] *= gains[j];
    if (right)
        for (let j = 0; j < count; ++j)
            right[from + j] *= gains[j];
}

// THE PLATE (Pass 3, optional: master.reverbMode = 'plate'): the plate reverb topology Jon
// Dattorro published ("Effect Design, Part 1", J. Audio Eng. Soc., 1997), implemented here
// independently. The input is band-limited and smeared by four allpasses, then circulates in
// a figure-eight "tank" of two branches (a modulated allpass, a delay, a damping lowpass and
// the decay, an allpass, a delay), each feeding the other; left and right are read from
// seven taps across the tank. The delays are the paper's (at 29761 Hz), scaled to our rate.
// LOOP-SAFE MODULATION: the tank's two allpasses wander (an LFO), which smooths the metallic
// ring of a static tank. The LFO makes a whole number of cycles per loop and is phased from
// the loop point, so the reverb at the loop point after the song's end is exactly the reverb
// at the loop point the first time round: the folded tail (bake.js THE LOOP) continues it
// seamlessly, and a preview and its whole song (the same loopStart and end) agree.
// size: 0 to 1 (the tank's decay .25 to .55: about 1.5 to 4 s to -60 dB, inside the bake's tail),
// damp: 0 to 1 (how fast the highs die)
const effectPlateScale = musicRate/29761,
    effectPlateDiffusers = [[142, .75], [107, .75], [379, .625], [277, .625]],
    // (each side reads mostly the other branch: [line, samples ago at 29761 Hz, sign])
    effectPlateTaps = { left: [[3, 266, 1], [3, 2974, 1], [4, 1913, -1], [5, 1996, 1], [0, 1990, -1], [1, 187, -1], [2, 1066, -1]],
        right: [[0, 353, 1], [0, 3627, 1], [1, 1228, -1], [2, 2673, 1], [3, 2111, -1], [4, 335, -1], [5, 121, -1]] };
// (overnight 6: worked a chunk at a time, every line of the tank being longer than a chunk: the
// same samples as one at a time, several times quicker)
const effectPlateChunk = 256;
function* effectPlateSteps(sendLeft, sendRight, left, right, size, damp, loopStart = 0, end = left.length)
{
    const mono = left == right, s = n => Math.round(n*effectPlateScale), line = n => ({ buffer: new Float32Array(n + 1), at: 0 }),
        decay = .25 + .3*size, damping = .12 + .6*damp, bandwidth = .72, excursion = 16*effectPlateScale,
        diffusers = effectPlateDiffusers.map(([n, g]) => ({ ...line(s(n)), g })),
        // the tank: [modulated allpass, delay, allpass, delay] for each branch
        mod = [line(s(672) + Math.ceil(excursion) + 2), line(s(908) + Math.ceil(excursion) + 2)],
        modLength = [s(672), s(908)],
        delays = [line(s(4453)), line(s(3720)), line(s(4217)), line(s(3163))],
        ap = [line(s(1800)), line(s(2656))], apGain = Math.min(.5, Math.max(.25, decay + .15)),
        // the taps read the branch-1 delay (0), allpass (1), delay (2), branch-2 delay (3), allpass (4), delay (5)
        lines = [delays[0], ap[0], delays[1], delays[2], ap[1], delays[3]],
        sides = [[left, effectPlateTaps.left], [right, effectPlateTaps.right]].slice(0, mono ? 1 : 2)
            .map(([out, taps]) => [out, taps.map(([t, ago, sign]) => [lines[t], s(ago), sign*.6])]),
        // the LFO: a whole number of cycles in the loop, about one a second
        loop = Math.max(1, end - loopStart), cycles = Math.max(1, Math.round(loop/musicRate)), w = 2*Math.PI*cycles/loop,
        x = new Float64Array(effectPlateChunk), back = [new Float64Array(effectPlateChunk), new Float64Array(effectPlateChunk)], feed = new Float64Array(effectPlateChunk),
        damped = [0, 0];
    let band = 0, lastBack = 0; // (lastBack: the second branch's last output, feeding the first)

    for (let at = 0; at < left.length; at += effectSlice/4)
    {
        const stop = Math.min(left.length, at + effectSlice/4);
        for (let c = at; c < stop; c += effectPlateChunk)
        {
            const count = Math.min(stop, c + effectPlateChunk) - c;
            // the input, band-limited and diffused
            for (let j = 0; j < count; ++j)
                x[j] = band += bandwidth*((sendLeft[c + j] + (mono ? 0 : sendRight[c + j]))*.5 - band);
            for (const d of diffusers)
            {
                const { buffer, g } = d, n = buffer.length;
                let p = d.at;
                for (let j = 0; j < count; ++j)
                {
                    const o = buffer[p], v = x[j] + g*o;
                    buffer[p] = v;
                    ++p == n && (p = 0);
                    x[j] = o - g*v;
                }
                d.at = p;
            }

            for (let b = 0; b < 2; ++b)
            {
                // what the other branch feeds in: the second's output a sample before, the first's now
                if (b)
                    feed.set(back[0]);
                else
                {
                    const { buffer, at: q } = delays[3], n = buffer.length;
                    for (let j = 0; j < count; ++j)
                        feed[j] = j ? buffer[(q + j)%n] : lastBack;
                }
                const M = mod[b].buffer, nM = M.length, A = ap[b].buffer, nA = A.length, D1 = delays[2*b].buffer, n1 = D1.length, D2 = delays[2*b + 1].buffer, n2 = D2.length, out = back[b],
                    turn = b*Math.PI/2, base = modLength[b];
                let pM = mod[b].at, pA = ap[b].at, p1 = delays[2*b].at, p2 = delays[2*b + 1].at, low = damped[b], delay = 0, step = 0;
                for (let j = 0; j < count; ++j)
                {
                    // the modulated allpass (coefficient -.7): its delay wanders by `excursion`
                    // (read every 32 samples, a line between)
                    if ((j & 31) == 0)
                    {
                        delay = base + excursion*(1 + Math.sin(w*(c + j - loopStart) + turn))/2;
                        step = (base + excursion*(1 + Math.sin(w*(c + j + 32 - loopStart) + turn))/2 - delay)/32;
                    }
                    const far = delay + step*(j & 31), whole = Math.floor(far), frac = far - whole;
                    let q = pM - whole;
                    q < 0 && (q += nM);
                    const d = M[q]*(1 - frac) + M[q ? q - 1 : nM - 1]*frac, win = x[j] + decay*feed[j] - .7*d;
                    M[pM] = win;
                    ++pM == nM && (pM = 0);
                    // the delay, the damping and the decay, the second allpass, the last delay
                    const next1 = p1 + 1 == n1 ? 0 : p1 + 1, z = D1[next1];
                    D1[p1] = d + .7*win;
                    p1 = next1;
                    low += (1 - damping)*(z - low);
                    const o = A[pA], v = low*decay - apGain*o;
                    A[pA] = v;
                    ++pA == nA && (pA = 0);
                    const next2 = p2 + 1 == n2 ? 0 : p2 + 1;
                    out[j] = D2[next2];
                    D2[p2] = o + apGain*v;
                    p2 = next2;
                }
                mod[b].at = pM, ap[b].at = pA, delays[2*b].at = p1, delays[2*b + 1].at = p2, damped[b] = low;
            }
            lastBack = back[1][count - 1];

            // the taps, each over the chunk
            for (const [out, taps] of sides)
                for (const [l, ago, gain] of taps)
                {
                    const buffer = l.buffer, n = buffer.length;
                    let p = l.at - count + 1 - ago;
                    p < 0 && (p += n);
                    for (let j = 0; j < count; ++j)
                    {
                        out[c + j] += buffer[p]*gain;
                        ++p == n && (p = 0);
                    }
                }
        }
        yield;
    }
}

// the reverb: Freeverb's design (Jezar at Dreampoint, public domain), eight damped comb
// filters into four allpasses a side, the right side's delays 23 samples longer so a
// centred sound spreads wide. Both sends are summed into one input, as Freeverb does; the
// wet sound alone is added to left and right. Mono: pass the same buffer as left and
// right, and the left side alone runs.
// size: 0 to 1, how long it rings (comb feedback .7 to .98)
// damp: 0 to 1, how fast the highs die away
const effectReverbCombs = [1116,1188,1277,1356,1422,1491,1557,1617], effectReverbAllpasses = [556,441,341,225];
function* effectReverbSteps(sendLeft, sendRight, left, right, size, damp)
{
    const feedback = .7 + .28*size, d1 = .4*damp, d2 = 1 - d1, mono = left == right,
        slice = effectSlice/4, // (24 filters a sample: a quarter of the usual slice is still more work)
        input = new Float32Array(slice), sum = new Float32Array(slice),
        sides = (mono ? [0] : [0, 23]).map(spread => ({
            out: spread ? right : left,
            combs: effectReverbCombs.map(n => ({ buffer: new Float32Array(n + spread), at: 0, store: 0 })),
            allpasses: effectReverbAllpasses.map(n => ({ buffer: new Float32Array(n + spread), at: 0 })) }));

    // a chunk at a time, each filter over the whole chunk in turn (one filter's loop is
    // far quicker than every filter for every sample)
    for (let at = 0; at < left.length; at += slice)
    {
        const count = Math.min(left.length, at + slice) - at;
        effectReverbInput(input, sendLeft, mono ? null : sendRight, at, count);

        for (const { out, combs, allpasses } of sides)
        {
            sum.fill(0);
            for (let c = 0; c < combs.length; c += 4)
                effectReverbFour(combs[c], combs[c + 1], combs[c + 2], combs[c + 3], input, sum, count, feedback, d1, d2);
            for (const a of allpasses)
                effectReverbAllpass(a, sum, count);
            effectAddRun(out, at, sum, count);
        }
        yield;
    }
}
function effectReverbInput(input, sendLeft, sendRight, at, count)
{
    if (sendRight)
        for (let i = 0; i < count; ++i)
            input[i] = (sendLeft[at + i] + sendRight[at + i])*.015;
    else
        for (let i = 0; i < count; ++i)
            input[i] = (sendLeft[at + i] + 0)*.015;
}
function effectAddRun(out, at, sum, count)
{
    for (let i = 0; i < count; ++i)
        out[at + i] += sum[i];
}
// four combs abreast (a comb's own loop waits on its store from sample to sample: four
// interleaved wait together), between the places one of them wraps. The sum is rounded to a
// float after each, as adding them in turn rounds it
function effectReverbFour(A, B, C, D, input, sum, count, feedback, d1, d2)
{
    const a = A.buffer, b = B.buffer, c = C.buffer, d = D.buffer;
    let pA = A.at, pB = B.at, pC = C.at, pD = D.at, sA = A.store, sB = B.store, sC = C.store, sD = D.store;
    for (let i = 0; i < count;)
    {
        const stop = Math.min(count, i + Math.min(a.length - pA, b.length - pB, c.length - pC, d.length - pD));
        for (; i < stop; ++i)
        {
            const x = input[i], yA = a[pA], yB = b[pB], yC = c[pC], yD = d[pD];
            sA = yA*d2 + sA*d1;
            sB = yB*d2 + sB*d1;
            sC = yC*d2 + sC*d1;
            sD = yD*d2 + sD*d1;
            a[pA++] = x + sA*feedback;
            b[pB++] = x + sB*feedback;
            c[pC++] = x + sC*feedback;
            d[pD++] = x + sD*feedback;
            sum[i] = Math.fround(Math.fround(Math.fround(sum[i] + yA) + yB) + yC) + yD;
        }
        pA == a.length && (pA = 0);
        pB == b.length && (pB = 0);
        pC == c.length && (pC = 0);
        pD == d.length && (pD = 0);
    }
    A.at = pA, B.at = pB, C.at = pC, D.at = pD;
    A.store = sA, B.store = sB, C.store = sC, D.store = sD;
}
function effectReverbAllpass(a, sum, count)
{
    const buffer = a.buffer, n = buffer.length;
    let p = a.at;
    for (let i = 0; i < count;)
    {
        const stop = Math.min(count, i + n - p);
        for (; i < stop; ++i, ++p)
        {
            const y = buffer[p], x = sum[i];
            buffer[p] = x + y*.5;
            sum[i] = y - x;
        }
        p == n && (p = 0);
    }
    a.at = p;
}
const effectReverb = (...a) => effectRun(effectReverbSteps(...a));

// A CAUSAL STAGE ROUND THE LOOP: a stage over the whole mix that remembers (the tone, the dust), run so a
// loop meets itself. loop: {start, end} for a looping bake, else null and the stage runs from the top. The
// loop starts in the state its own last `warm` samples leave (run first, on a copy), not in silence's or
// the intro's; the step that makes where the intro meets it is eased into the intro's last 10 ms, as the
// master's EQ does (effectMasterSteps).
// make(): a fresh state; run(state, left, right, from, stop): a stretch in place, right null in mono;
// join(state, intro): what the loop's state takes from the intro's (where the dust's holds fall)
function* effectRoundSteps(left, right, loop, warm, make, run, join)
{
    const mono = left == right, n = left.length, start = loop ? loop.start : 0, all = function* (state, from, to)
    {
        for (let at = from; at < to; at += effectSlice)
        {
            run(state, left, mono ? null : right, at, Math.min(to, at + effectSlice));
            yield;
        }
    };
    const state = make();
    if (!loop || loop.end <= start)
        return yield* all(state, 0, n);
    const from = Math.max(start, loop.end - warm), endLeft = left.slice(from, loop.end), endRight = mono ? null : right.slice(from, loop.end), round = make();
    for (let at = 0; at < endLeft.length; at += effectSlice)
    {
        run(round, endLeft, endRight, at, Math.min(endLeft.length, at + effectSlice));
        yield;
    }
    yield* all(state, 0, start);
    join && join(round, state);
    // (the intro's own state run one sample on, onto the loop's top: what the intro was heading for)
    const nextLeft = left.slice(start, start + 1), nextRight = mono ? null : right.slice(start, start + 1), ease = Math.min(start, Math.round(.01*musicRate));
    start && run(state, nextLeft, nextRight, 0, 1);
    yield* all(round, start, n);
    for (const [b, next] of mono ? [[left, nextLeft]] : [[left, nextLeft], [right, nextRight]])
        for (let j = 1, step = b[start] - next[0]; j <= ease; ++j)
            b[start - j] += step*(.5 + .5*Math.cos(Math.PI*j/(ease + 1)));
}

// the master tone: a gentle lowpass over the whole mix, for a dull, warm, worn sound.
// tone 1 is open (skipped), 0 about 1.2 kHz. Mono: pass the same buffer twice. loop: a looping bake's (effectRoundSteps)
function* effectToneSteps(left, right, tone, loop = null)
{
    if (tone >= .999)
        return;
    const a = Math.exp(-2*Math.PI*1200*2**(tone*4)/musicRate);
    yield* effectRoundSteps(left, right, loop, Math.round(.1*musicRate), () => ({ l: 0, r: 0 }), (s, l, r, from, stop) =>
    {
        s.l = effectToneRun(l, from, stop, a, s.l);
        r && (s.r = effectToneRun(r, from, stop, a, s.r));
    });
}

function effectToneRun(buffer, from, stop, a, y)
{
    const b = 1 - a;
    for (let i = from; i < stop; ++i)
        buffer[i] = y = b*buffer[i] + a*y;
    return y;
}

// THE GATED REVERB (overnight 3; instrument.gate 0..1, 0 off): the 80s snare. A dense room
// (four damped combs, two allpasses: Schroeder's network) on one instrument alone, so the
// pads and lead are not chopped, opened by each of its hits and shut hard after a hold of
// .22 to .42 s (closing over 15 ms). Causal, on the instrument's own note onsets.
// work: the instrument's dry sound (changed in place); onsets: its notes' times, sorted
function* effectGateSteps(work, onsets, gate)
{
    if (!(gate > 0) || !onsets.length)
        return;
    const combs = [1116, 1188, 1277, 1356].map(n => ({ line: new Float32Array(n), at: 0, low: 0 }));
    const passes = [556, 441].map(n => ({ line: new Float32Array(n), at: 0 }));
    const hold = Math.round((.22 + .2*gate)*musicRate), close = Math.round(.015*musicRate), wet = .55 + .35*gate;
    const state = { next: 0, since: Infinity };
    for (let at = 0; at < work.length; at += effectSlice)
    {
        effectGateRun(work, at, Math.min(work.length, at + effectSlice), onsets, state, combs, passes, hold, close, wet);
        yield;
    }
}

function effectGateRun(work, from, stop, onsets, state, combs, passes, hold, close, wet)
{
    const [A, B, C, D] = combs, [P, Q] = passes, a = A.line, b = B.line, c = C.line, d = D.line, e = P.line, f = Q.line;
    let { next, since } = state, pA = A.at, pB = B.at, pC = C.at, pD = D.at, pE = P.at, pF = Q.at, lA = A.low, lB = B.low, lC = C.low, lD = D.low;
    for (let i = from; i < stop; ++i)
    {
        while (next < onsets.length && onsets[next] <= i)
            since = i - onsets[next++];
        const x = work[i]*.25, yA = a[pA], yB = b[pB], yC = c[pC], yD = d[pD];
        lA = yA*.7 + lA*.3, a[pA] = x + lA*.82, ++pA == a.length && (pA = 0);
        lB = yB*.7 + lB*.3, b[pB] = x + lB*.82, ++pB == b.length && (pB = 0);
        lC = yC*.7 + lC*.3, c[pC] = x + lC*.82, ++pC == c.length && (pC = 0);
        lD = yD*.7 + lD*.3, d[pD] = x + lD*.82, ++pD == d.length && (pD = 0);
        let y = yA + yB + yC + yD;
        const g = e[pE], v = y + g*.5;
        e[pE] = v, ++pE == e.length && (pE = 0);
        y = g - v*.5;
        const h = f[pF], u = y + h*.5;
        f[pF] = u, ++pF == f.length && (pF = 0);
        y = h - u*.5;
        const open = since < hold ? 1 : since < hold + close ? 1 - (since - hold)/close : 0;
        work[i] += y*wet*open;
        ++since;
    }
    state.next = next, state.since = since;
    A.at = pA, B.at = pB, C.at = pC, D.at = pD, P.at = pE, Q.at = pF, A.low = lA, B.low = lB, C.low = lC, D.low = lD;
}

// DUSTY (overnight 3; master.dusty 0..1, 0 off): a sampler's character over the whole mix, in
// the manner of the small hardware samplers lo-fi was made on. Four stages, every one causal
// and on fixed levels (none measured from the song), so a preview and its whole song still
// differ only by the finish's gain:
//   - held samples: the mix read at a lower rate (32 to 22 kHz), each held until the next, so
//     a little aliasing comes through, as from a sampler without a good filter
//   - fewer bits: 14 down to 10, quantised against full scale
//   - a two-pole low-pass, 12 down to 7 kHz (the converter's filter)
//   - a slow compressor (10 ms attack, 250 ms release, from about -14 dB, ratio up to 3): the
//     glue that makes the drums breathe with the rest
// start: where the buffers start in the song (a window's, bake.js A WINDOW). The hold's phase is the song's there:
// counted up from the song's top as the whole bake counts it, sample by sample (the same sums, so the same holds,
// bit for bit), not from the window's start. (Overnight 11's review: counted from the window, every held sample of
// a Lo-fi song's window was another one than the whole bake's, about -15 dBFS of difference all through it.)
// loop: a looping bake's (effectRoundSteps), primed over two seconds, eight of the compressor's releases; the
// holds are counted from the song's top through it, so a preview's are its song's
function* effectDustySteps(left, right, amount, start = 0, loop = null)
{
    if (!(amount > 0))
        return;
    const rate = (32000 - 10000*amount)/musicRate, levels = 2**(13 - 4*amount);
    const att = Math.exp(-1/(.01*musicRate)), rel = Math.exp(-1/(.25*musicRate)), threshold = .2, ratio = 1 + 2*amount;
    let phase = 1; // (the hold's, at the buffers' start)
    for (let at = 0; at < start; at += 1 << 20)
    {
        for (let i = at, stop = Math.min(start, at + (1 << 20)); i < stop; ++i)
            (phase += rate) >= 1 && (phase -= 1);
        yield;
    }
    const make = () =>
    {
        const lp = [synthSVF(), synthSVF()];
        lp.forEach(f => synthSVFSet(f, 12000 - 5000*amount, .6));
        return { lp, held: new Float64Array([phase, 0, 0, 0]) }; // (the hold's phase, what it holds left and right, the level)
    };
    yield* effectRoundSteps(left, right, loop, 2*musicRate, make,
        (s, l, r, from, stop) => effectDustyRun(l, r || l, from, stop, s.held, rate, levels, s.lp[0], s.lp[1], att, rel, threshold, ratio),
        (round, intro) => round.held[0] = intro.held[0]);
}

function effectDustyRun(left, right, from, stop, state, rate, levels, lpL, lpR, att, rel, threshold, ratio)
{
    const mono = left == right, { a1, a2, a3 } = lpL; // (both sides' filters are set the same)
    let [phase, heldL, heldR, env] = state, l1 = lpL.ic1, l2 = lpL.ic2, r1 = lpR.ic1, r2 = lpR.ic2;
    for (let i = from; i < stop; ++i)
    {
        if ((phase += rate) >= 1)
        {
            phase -= 1;
            heldL = Math.round(left[i]*levels)/levels;
            mono || (heldR = Math.round(right[i]*levels)/levels);
        }
        // (synthSVFLp)
        let v3 = heldL - l2, v1 = a1*l1 + a2*v3;
        const l = l2 + a2*l1 + a3*v3;
        l1 = 2*v1 - l1, l2 = 2*l - l2;
        let r = l;
        if (!mono)
        {
            v3 = heldR - r2, v1 = a1*r1 + a2*v3;
            r = r2 + a2*r1 + a3*v3;
            r1 = 2*v1 - r1, r2 = 2*r - r2;
        }
        const level = Math.max(Math.abs(l), Math.abs(r));
        env = level > env ? att*env + (1 - att)*level : rel*env + (1 - rel)*level;
        const gain = env > threshold ? (threshold*(env/threshold)**(1/ratio))/env : 1;
        left[i] = l*gain;
        mono || (right[i] = r*gain);
    }
    state[0] = phase, state[1] = heldL, state[2] = heldR, state[3] = env;
    lpL.ic1 = l1, lpL.ic2 = l2, lpR.ic1 = r1, lpR.ic2 = r2;
}

// tape wobble: the mix read through a short delay that drifts slowly (wow) and quickly
// (flutter), bending its pitch. depth 0 is off (skipped), 1 a worn tape.
// THE LOOP stays seamless: both drifts turn a whole number of times over the loop, timed
// from the loop point, so the delay at the end meets the delay at the loop point; and a
// sample just after the loop point, whose delay reaches back before it, reads the loop's
// own end (as it will hear when the loop goes round), not the intro or silence.
// Done from the end backwards, in place: every sample read is earlier, so not yet changed
// (the loop's end is copied aside first, since it is changed before it is needed).
// end: where the song ends (the buffer's end; a preview, cut short, passes the song's so
// its drifts are timed as the whole song's are, and reads before its start plainly)
function* effectWobbleSteps(left, right, depth, loopStart, end = left.length)
{
    if (depth <= 0)
        return;
    const n = left.length, loop = Math.max(1, end - loopStart), mono = left == right,
        wow = depth*.0025*musicRate, flutter = depth*.0003*musicRate,
        w1 = 2*Math.PI*Math.max(1, Math.round(loop/(2*musicRate)))/loop,
        w2 = 2*Math.PI*Math.max(1, Math.round(7*loop/musicRate))/loop,
        k1 = 2*Math.cos(w1), k2 = 2*Math.cos(w2),
        reach = Math.min(loop, Math.ceil(2 + wow + 2*flutter) + 2),
        endLeft = left.slice(n - reach), endRight = mono ? endLeft : right.slice(n - reach);
    // a sample at k, for a sample after the loop point reaching back before it
    const wrap = (s, end, k) => k >= loopStart ? s[k] : k - loopStart + reach >= 0 ? end[k - loopStart + reach] : 0;
    // (chunks on fixed boundaries, multiples of effectSlice from the top, so a buffer of any
    // length restarts its recurrences at the same samples: a preview matches its song exactly)
    for (let at = n; at > 0; at = Math.floor((at - 1)/effectSlice)*effectSlice)
    {
        // the two drifts as sines by recurrence (sin(x - w) = 2 cos(w) sin(x) - sin(x + w)),
        // run backwards; each chunk starts again from Math.sin so errors never build
        let a1 = Math.sin(w1*(at - loopStart)), b1 = Math.sin(w1*(at - 1 - loopStart)),
            a2 = Math.sin(w2*(at - loopStart)), b2 = Math.sin(w2*(at - 1 - loopStart));
        effectWobbleRun(left, right, at, Math.floor((at - 1)/effectSlice)*effectSlice, a1, b1, a2, b2, k1, k2, wow, flutter, n == end ? loopStart : n, wrap, endLeft, endRight);
        yield;
    }
}

// one chunk, backwards (loopStart: where reads before it wrap, the buffer's end if none does)
function effectWobbleRun(left, right, at, stop, a1, b1, a2, b2, k1, k2, wow, flutter, loopStart, wrap, endLeft, endRight)
{
    const mono = left == right;
    for (let i = at - 1; i >= stop; --i)
    {
        const d = 2 + wow*(.5 + .5*b1) + flutter*(1 + b2), p = i - d, k = Math.floor(p), f = p - k;
        if (i >= loopStart && k < loopStart)
        {
            left[i] = wrap(left, endLeft, k)*(1 - f) + wrap(left, endLeft, k + 1)*f;
            mono || (right[i] = wrap(right, endRight, k)*(1 - f) + wrap(right, endRight, k + 1)*f);
        }
        else if (k < 0)
            left[i] = 0, mono || (right[i] = 0);
        else
        {
            left[i] = left[k]*(1 - f) + left[k + 1]*f;
            mono || (right[i] = right[k]*(1 - f) + right[k + 1]*f);
        }
        const c1 = k1*b1 - a1, c2 = k2*b2 - a2;
        a1 = b1; b1 = c1; a2 = b2; b2 = c2;
    }
}

// gentle 2-pole high-pass cleanup on an instrument or reverb bus (amount 0..1 -> 45..760 Hz)
// (amount a curve, a function of the sample, overnight 23: the bass thinning out before a drop. Where it is 0 the sound is untouched, bit for bit; the
// first .05 of it fades from the sound as it is to the filtered one, in 6 ms or more, so nothing clicks as it leaves 0 or comes back)
function* effectHighpassSteps(buffer, amount)
{
    if (typeof amount == 'function')
    {
        const state = new Float64Array(5); // (and how much of the filtered sound is heard)
        state[4] = Math.min(1, amount(0)*20);
        for (let at = 0; at < buffer.length; at += effectSlice)
        {
            const stop = Math.min(buffer.length, at + effectSlice);
            if (Math.abs(state[0]) + Math.abs(state[2]) < 1e-9 && effectSilent(buffer, at, stop))
                state.fill(0), state[4] = Math.min(1, amount(stop)*20);
            else
                effectHighpassMoving(buffer, at, stop, amount, state), yield;
        }
        return;
    }
    if (amount <= 0)
        return;
    const fc = 45*2**(amount*4.1), a = Math.exp(-2*Math.PI*fc/musicRate);
    const state = new Float64Array(4); // (y1, x1, y2, x2)
    for (let at = 0; at < buffer.length; at += effectSlice)
    {
        const stop = Math.min(buffer.length, at + effectSlice);
        if (Math.abs(state[0]) + Math.abs(state[2]) < 1e-9 && effectSilent(buffer, at, stop))
        {
            state.fill(0);
            continue;
        }
        effectHighpassRun(buffer, at, stop, a, state);
        yield;
    }
}

function effectHighpassMoving(buffer, from, stop, amount, state)
{
    let y1 = state[0], x1 = state[1], y2 = state[2], x2 = state[3], m0 = state[4];
    for (let at = from; at < stop; at += 64)
    {
        const end = Math.min(stop, at + 64), v = amount(end), m1 = Math.max(m0 - .25, Math.min(m0 + .25, 1, v*20)), a = Math.exp(-2*Math.PI*45*2**(v*4.1)/musicRate), step = (m1 - m0)/(end - at);
        for (let i = at, m = m0; i < end; ++i, m += step)
        {
            const s = buffer[i];
            y1 = a*(y1 + s - x1); x1 = s;
            y2 = a*(y2 + y1 - x2); x2 = y1;
            m0 == 1 && m1 == 1 ? buffer[i] = y2 : (m0 || m1) && (buffer[i] = s + (y2 - s)*m);
        }
        m0 = m1;
    }
    state[0] = y1, state[1] = x1, state[2] = y2, state[3] = x2, state[4] = m0;
}

function effectHighpassRun(buffer, from, stop, a, state)
{
    let y1 = state[0], x1 = state[1], y2 = state[2], x2 = state[3];
    for (let i = from; i < stop; ++i)
    {
        const s = buffer[i];
        y1 = a*(y1 + s - x1); x1 = s;
        y2 = a*(y2 + y1 - x2); x2 = y1;
        buffer[i] = y2;
    }
    state[0] = y1, state[1] = x1, state[2] = y2, state[3] = x2;
}

// kick-triggered sidechain ducking: ducks smoothly on actual kick hit times rather than
// blindly on every beat, so syncopated grooves (breakbeat, boom-bap, half-time) breathe cleanly.
// back: none, and the part is there again within a fifth of a second: room for the kick, not heard as a pump.
// Else how many beats it takes, slowly at first: the pump. A kick before it is back takes it down from where it is.
// levels: how far down each kick takes it, 0 to 1 of depth (none: all of them all the way; bake.js musicKicks)
function* effectSidechainSteps(buffer, kickTimes, depth, beatSamples, back, levels)
{
    if (!kickTimes.length || depth <= 0)
        return;
    const pre = 132, // ~3 ms pre-fade to avoid click
        slow = back > 0, release = back > 0 ? Math.round(beatSamples*back) : Math.min(Math.round(beatSamples*.62), Math.round(.2*musicRate));
    if (levels && levels.some(l => l < 1))
    {
        // (a soft kick while the part is still further down than it would take it: nothing to hear of it)
        const kept = [];
        kickTimes.forEach((t, i) =>
        {
            const j = kept[kept.length - 1], x = j === undefined ? 1 : (t - kickTimes[j])/release;
            (x >= 1 || levels[i] >= levels[j]*(1 - effectSidechainBack(x, slow))) && kept.push(i);
        });
        kickTimes = kept.map(i => kickTimes[i]), levels = kept.map(i => levels[i]);
    }
    else
        levels = kickTimes.map(() => 1);
    let k = 0;
    for (let at = 0; at < buffer.length; at += effectSlice)
    {
        const stop = Math.min(buffer.length, at + effectSlice);
        if (effectSilent(buffer, at, stop))
            continue;
        while (k < kickTimes.length && kickTimes[k] + release < at) ++k;
        k = effectSidechainRun(buffer, at, stop, kickTimes, levels, k, pre, release, depth, slow);
        yield;
    }
}

// how far back a part is, 0 to 1, t of the way: slowly at first, or quickly
const effectSidechainBack = (t, slow) => slow ? t*t*(3 - 2*t) : t*(2 - t);

// (the kick before i is kickTimes[k], if there is one. Returns which kick it got to)
function effectSidechainRun(buffer, from, stop, kickTimes, levels, k, pre, release, depth, slow)
{
    for (let i = from; i < stop; ++i)
    {
        while (k + 1 < kickTimes.length && kickTimes[k + 1] <= i) ++k;
        const d = i - kickTimes[k], t = d/release, to = d < 0 ? k : k + 1, next = kickTimes[to] - i;
        let down = d < 0 || t >= 1 ? 0 : levels[k]*(1 - effectSidechainBack(t, slow));
        if (next < pre)
            down += (levels[to] - down)*(1 - next/pre); // (from wherever it had got back to)
        if (down > 0)
            buffer[i] *= 1 - depth*down;
    }
    return k;
}

// seamless stereo chorus/widener: adds a gently modulated stereo spread (opposite L/R
// phases, whole number of LFO turns over the loop) directly into the mix & sends
// ENSEMBLE (overnight 6; instrument.ensemble 0..1, then the chorus is off): three voices, each a
// short delay swept by a slow (.5 Hz) and a small fast (5.5 Hz) wave a third of a turn from the
// next, so one is sharp as another is flat and the pitch stays centred; one sits left, one right,
// one in the centre. Each voice's pitch moves under 10 cents. The sweeps turn whole times in the
// loop. The dry part falls as the voices come in, so the power stays.
// gains: the curves of a moving mix (bake.js musicMixGains), or nothing; with them lGain and
// rGain are 1, and send and room are ignored
function* effectChorusMixSteps(work, left, right, sendLeft, sendRight, roomLeft, roomRight, lGain, rGain, send, room, depth, loopStart, end, gains, ensemble = 0)
{
    const n = work.length, loop = Math.max(1, end - loopStart);
    const center = Math.round(.011 * musicRate); // ~11 ms base delay
    const mod = .0045 * musicRate * depth;       // up to ±4.5 ms modulation
    const cycles = Math.max(1, Math.round(loop / (2.6 * musicRate)));
    const w = 2 * Math.PI * cycles / loop;
    const wet = .35 + .35 * depth, dry = 1 - .2 * depth;
    const wetL = lGain * wet, wetR = rGain * wet, dryL = lGain * dry, dryR = rGain * dry;

    const slice = effectSlice/2, outL = new Float64Array(musicMixGrid), outR = new Float64Array(musicMixGrid); // (a block of what goes in the mix)
    if (ensemble > 0)
    {
        const eDry = 1 - .3*ensemble, eSide = Math.sqrt((1 - eDry*eDry)/1.25), eMid = eSide/2, turns = hz => 2*Math.PI*Math.max(1, Math.round(loop*hz/musicRate))/loop,
            wSlow = turns(.5), wFast = turns(5.5), reach = Math.ceil(.016*musicRate),
            delayOf = (v, i) => musicRate*([.0093, .0131, .0117][v] + ensemble*(.0011*Math.sin(wSlow*(i - loopStart) + v*2*Math.PI/3) + .00006*Math.sin(wFast*(i - loopStart) + v*2*Math.PI/3))),
            d0 = [0, 0, 0], d1 = [0, 0, 0]; // (the delays at a block's ends, 32 samples apart: a line between)
        const taps = { eDry, eMid, eSide, lGain, rGain, d0, d1, delayOf };
        for (let at = 0; at < n; at += slice)
        {
            const stop = Math.min(n, at + slice);
            if (effectSilent(work, Math.max(0, at - reach), stop))
                continue;
            for (let b = at; b < stop; b += musicMixGrid)
            {
                const end = Math.min(stop, b + musicMixGrid);
                effectEnsembleBlock(work, b, end, taps, outL, outR);
                effectMixBlock(b, end, outL, outR, gains, left, right, sendLeft, sendRight, roomLeft, roomRight, send, room);
            }
            yield;
        }
        return;
    }

    for (let at = 0; at < n; at += slice)
    {
        const stop = Math.min(n, at + slice);
        // check slightly earlier window too for delay taps
        if (effectSilent(work, Math.max(0, at - center - Math.ceil(mod) - 4), stop))
            continue;
        for (let b = at; b < stop; b += musicMixGrid)
        {
            const end = Math.min(stop, b + musicMixGrid);
            effectChorusBlock(work, b, end, center, mod, w, loopStart, dryL, dryR, wetL, wetR, outL, outR);
            effectMixBlock(b, end, outL, outR, gains, left, right, sendLeft, sendRight, roomLeft, roomRight, send, room);
        }
        yield;
    }
}

// a block of the chorus (at most musicMixGrid samples), both sides
function effectChorusBlock(work, from, end, center, mod, w, loopStart, dryL, dryR, wetL, wetR, outL, outR)
{
    for (let i = from, j = 0; i < end; ++i, ++j)
    {
        const s = Math.sin(w * (i - loopStart)), pL = i - (center + mod * s), pR = i - (center - mod * s), x = work[i];
        // (both taps are behind i, so never past the end; before the start is silence)
        let tapL = 0, tapR = 0;
        if (pL >= 0)
        {
            const k = pL | 0, f = pL - k;
            tapL = work[k] * (1 - f) + work[k + 1] * f;
        }
        if (pR >= 0)
        {
            const k = pR | 0, f = pR - k;
            tapR = work[k] * (1 - f) + work[k + 1] * f;
        }
        outL[j] = x * dryL + tapL * wetL;
        outR[j] = x * dryR + tapR * wetR;
    }
}

// a block of the ensemble: the three voices' delays are lines across 32 samples
function effectEnsembleBlock(work, from, end, taps, outL, outR)
{
    const { eDry, eMid, eSide, lGain, rGain, d0, d1, delayOf } = taps;
    for (let b = from; b < end; b += 32)
    {
        for (let v = 0; v < 3; ++v)
            d0[v] = delayOf(v, b), d1[v] = delayOf(v, b + 32);
        const a0 = d0[0], a1 = d0[1], a2 = d0[2], s0 = d1[0] - a0, s1 = d1[1] - a1, s2 = d1[2] - a2;
        for (let i = b, stop = Math.min(end, b + 32); i < stop; ++i)
        {
            const t = (i - b)/32, p0 = i - (a0 + s0*t), p1 = i - (a1 + s1*t), p2 = i - (a2 + s2*t);
            let v0 = 0, v1 = 0, v2 = 0;
            if (p0 >= 0)
            {
                const k = p0 | 0, f = p0 - k;
                v0 = work[k]*(1 - f) + work[k + 1]*f;
            }
            if (p1 >= 0)
            {
                const k = p1 | 0, f = p1 - k;
                v1 = work[k]*(1 - f) + work[k + 1]*f;
            }
            if (p2 >= 0)
            {
                const k = p2 | 0, f = p2 - k;
                v2 = work[k]*(1 - f) + work[k + 1]*f;
            }
            const x = work[i]*eDry + v2*eMid;
            outL[i - from] = (x + v0*eSide)*lGain;
            outR[i - from] = (x + v1*eSide)*rGain;
        }
    }
}

// a block of both sides into the mix and the sends, at the moving gains if there are any
// (the block is then one of theirs)
function effectMixBlock(from, end, outL, outR, gains, left, right, sendLeft, sendRight, roomLeft, roomRight, send, room)
{
    const count = end - from;
    if (gains)
    {
        gains.read(from);
        const { l0, r0, s0, v0, grid } = gains, dl = gains.l1 - l0, dr = gains.r1 - r0, ds = gains.s1 - s0, dv = gains.v1 - v0,
            sent = s0 || gains.s1, wet = roomLeft && (v0 || gains.v1);
        for (let j = 0; j < count; ++j)
        {
            const t = j / grid, l = outL[j] * (l0 + dl * t), r = outR[j] * (r0 + dr * t);
            outL[j] = l, outR[j] = r;
            left[from + j] += l;
            right[from + j] += r;
        }
        if (sent)
            for (let j = 0; j < count; ++j)
            {
                const g = s0 + ds * (j / grid);
                sendLeft[from + j] += outL[j] * g;
                sendRight[from + j] += outR[j] * g;
            }
        if (wet)
            for (let j = 0; j < count; ++j)
            {
                const g = v0 + dv * (j / grid);
                roomLeft[from + j] += outL[j] * g;
                roomRight[from + j] += outR[j] * g;
            }
        return;
    }
    for (let j = 0; j < count; ++j)
    {
        left[from + j] += outL[j];
        right[from + j] += outR[j];
    }
    if (send)
        for (let j = 0; j < count; ++j)
        {
            sendLeft[from + j] += outL[j] * send;
            sendRight[from + j] += outR[j] * send;
        }
    if (room)
        for (let j = 0; j < count; ++j)
        {
            roomLeft[from + j] += outL[j] * room;
            roomRight[from + j] += outR[j] * room;
        }
}

'use strict';

///////////////////////////////////////////////////////////////////////////////
// bake.js - a song baked into one stereo buffer
//
// Never a live scheduler: baking makes timing sample exact with no lookahead code, and a
// baked song is one buffer to loop. The bake lays the song out (layout.js), then takes
// the instruments one at a time through a single work buffer: its notes rendered and
// added in, its filter and pump, then into the mix at its volume and pan and into the
// echo and the reverb at their sends. The echo, the reverb and the finish run over the
// whole mix (effects.js). The reverb's buffers are made only when something is sent to it.
//
// Each distinct note of an instrument is rendered once and reused.
// A pan p is (1-p) of the sound on the left and (1+p) on the right, as SP13KTRA's.
//
// THE LOOP: the buffers run on past the song's end by a tail (four seconds, more in a
// large room) so notes, echoes and the reverb ring out; then the tail is folded back onto
// the loop, from the loop point on, round and round if the loop is shorter than the tail.
// Playing the song on a loop is then seamless. The price: the very first pass through the
// loop point already carries the tail of an ending that has not played yet.
//
// musicBakeSteps is a generator that yields between slices of work, so a caller can spread
// a bake over frames; musicBake runs it to the end at once.
//
// Called from: playback.js musicLoad, and tools.
///////////////////////////////////////////////////////////////////////////////

// MONO (options.mono): one channel. Pan is ignored, the echo cannot ping-pong and the
// reverb runs one side, so a mono bake is also the quicker one. A mono buffer stands in
// for both sides below (left == right), and the effects check for that.

// A PREVIEW (options.until, in samples): only the song's first stretch, baked quickly so it
// can start playing while the whole song bakes. It is the same sound as the whole bake,
// sample for sample, up to where it stops: the same layout, the same effects timed the same
// way. What differs: no tail is folded back (so near a loop point at the top it lacks the
// ending's ring), and notes are cut where it stops. The master bus needs no look at the
// whole song (effects.js effectMasterSteps), so the gain it returns is the whole bake's.

// AN ENDING (options.ending): the song once through for a file, not a loop. The tail is kept
// after the end instead of folded onto the loop, so the last notes, echoes and the reverb
// ring out; the ring-out is measured out of the loudness (the song plays as loud as its
// loop), faded over its last second and trimmed where it falls silent. Up to the song's
// end it is the loop's sound but for the fold (no ring of the ending at the loop point).

// SILENCE (options.silence, overnight 11: the bench's mute and solo): instruments left out of what is
// heard, and of nothing else. Whatever they drive is as in the whole song: a silent kick still pumps the
// parts that duck on it, a silent hat still chokes the open one, a silent piano still holds the pedal, and
// the tail is as long. So the bake is the whole song's mix less those parts, every other track the same (read
// from the instrument cache: a mute renders nothing), through the same master. (Only a song past its work
// budgets can differ more, as a silent part spends none: a made-up file, never a song the generator writes. See
// THE WORK BUDGETS.)

// A WINDOW (options.from, with options.until and an ending, overnight 11): the whole bake's samples from
// `from` to `until` alone, quickly, for the bench to hear a mute at once wherever the song is playing
// (playback.js A WINDOW). Every track is read from the instrument cache (one not there is made whole, and
// kept); only the window is mixed, echoed, reverberated and mastered, from options.warm seconds before it
// (musicWindowWarm by default)
// (on a boundary of musicWindowGrid samples, where every effect's blocks and waves fall as the whole bake's do:
// the glue's 16, the mix's 64, the limiter's and the plate's 256).
// Its error is the warm-up's: the echo, the plate and the master start from silence there, so what rang on
// from before is missing, the plate's tail most, falling the further the window goes: about -80 dB of the
// song's peak with 3 s, -36 dB at its start with 1 s and -60 dB a second in (tests/mute.test.js bounds both). Returns {samples, layout, song, gain, from}.
// (Not for a looping bake: its tail is folded onto the loop.)
const musicWindowWarm = 3, musicWindowGrid = 256;

// A WINDOW FROM A MIX (options.mix, a whole bake's {mix, silence} kept with options.keepMix): the window is that
// bake's mix before the master, with the parts that differ in what is silent added or taken away (their tracks
// mixed, echoed and reverberated alone, signed: all of it is linear before the master), then mastered. A mute
// works one part instead of every part, and only that part's echo and reverb from before the warm-up are missing.
// The mix must be of the same song (the bench checks), heard with the same options.

// PREMASTER (options.premaster, for zzfxm.js and tests): the mix before the master's work on it (musicFinishSteps), with
// an ending's tail (a looping bake's is folded onto its loop by then).
// KEEPMIX (options.keepMix, a whole bake's): the result also holds mix, a copy of that, and silence.

// returns {samples, layout, song, gain, dropped}: the audio ([left, right], or [mono]), the note
// list it was made from, the validated song, the finish's gain, and how many notes the work budgets
// left out (0 but for a hostile file: musicBakeSteps, THE WORK BUDGETS)
// options.renders: a Map to keep note renders in from one bake to the next (a preview's,
// then its whole song's; a song, then the song with new drums), up to musicRenderKeep
// samples (or the Map's own keep_). A render taken from it is the one this bake would have made.
const musicRenderKeep = 8e6;

// the most samples a bake mixes, note by note, and the part of each work budget no other instrument
// can take from one (musicBakeSteps, THE WORK BUDGETS)
const musicMixBudget = 1e9, musicBudgetShare = 1/32;

// THE INSTRUMENT CACHE (overnight 4): options.stems, a
// Map that keeps each instrument's finished track (its notes rendered and its own effects run:
// filter, high-pass, gate, pump; before its volume, pan, chorus and sends) from one full bake
// to the next, up to musicStemKeep samples, the oldest out first. A track is known by
// everything that made it (musicStemKey), so a bake with it is the bake without it, sample for
// sample: a change to one instrument renders that one again, and a change to its volume, pan,
// chorus, echo or reverb send renders none. Only a full bake keeps or reads tracks (a preview
// stops part way). The bake's work budgets are kept exact: a track remembers what it spent,
// and is taken only if the budget left would have covered it.
// MEMORY: a track is the song's length in Float32, about 53 MB for five minutes. Over the cap,
// tracks no bake has used lately go first, and never one this bake has used (else a song with
// more tracks than fit would push out, every bake, what the next one needs); a new track that
// still does not fit is not kept. (Overnight 11: a Map may set its own cap, stems.keep_, in samples: the bench's
// fast mute needs every track of a song at hand, and a three-minute song's nine or ten are 80 million samples.
// A window, or a mute, missing one renders it whole, as long as a whole bake's render of it.)
const musicStemKeep = 6e7; // (240 MB of Float32)
const musicStemMix = ['vol', 'pan', 'chorus', 'ensemble', 'echo', 'reverb', 'move', 'trim']; // (fields read after the track; a moving cutoff has its own place in the key)

// CURVES AND MOVEMENT (overnight 6). A section's curves (section.auto) and an instrument's slow
// waves (instrument.move) both move five things: its cutoff, vol, pan, echo and reverb.
//   section.auto, {inst (-1 all), param, points [[bar, value], ...]}: a line through the points,
//     held before the first and after the last, its bars through the section's own warped time.
//     A cutoff replaces the instrument's (and its sweep) in that section, a pan its pan (the last
//     entry wins); a vol, echo or reverb multiplies its own (several multiply together), but the
//     send of an instrument that has none is the value itself (at most 1): a throw on a dry part.
//     Where the section's curve ends or jumps, the value changes over the 8 ms before (so a hit
//     on the beat is already in the new place; a block early, as the mix reads it in blocks).
//   instrument.move, {param, shape, bars, depth, phase}: a wave of -1 to 1 times depth, added to
//     the pan and the cutoff, multiplying the rest by 1 + depth*wave. Its period is fitted so a
//     whole number of cycles fills the loop (loopStart to loopEnd), and it is a function of the
//     place in the layout, from the loop's start, so it runs on through the intro and the ending,
//     and a preview's is its song's. drift: three sines of different whole cycles, their phases
//     from the song's seed and the instrument's number.
// Returns { hp, cutoff, vol, pan, echo, reverb }, each a function of the sample giving the value
// itself (vol in place of instrument.vol, and so on), or null for a thing that never moves (the
// cutoff's is null only where there is nothing to filter); and cutoffKey, what makes the cutoff
// what it is, for the instrument cache. looping: past the song's end is the loop's start again.
const musicCurveRamp = Math.round(.008*musicRate), musicMixGrid = 64;
function musicCurves(song, layout, k, looping = false)
{
    const instrument = song.instruments[k], sections = layout.sections, last = sections.length - 1, loop = Math.max(1, layout.length - layout.loopStart),
        moveLoop = Math.max(1, layout.loopEnd - layout.loopStart), barSamples = layout.barSteps*layout.stepSamples, curves = {};

    // a wave: -1 to 1
    const wave = m =>
    {
        const cycles = Math.max(1, Math.round(moveLoop/(m.bars*barSamples))), turn = 1/moveLoop;
        if (m.shape != 'drift')
        {
            const at = i => cycles*turn*(i - layout.loopStart) + m.phase;
            return m.shape == 'sine' ? i => Math.sin(2*Math.PI*at(i)) :
                i => { const x = at(i) + .25; return 1 - 4*Math.abs(x - Math.floor(x) - .5); };
        }
        const second = Math.max(cycles + 1, Math.round(cycles*1.618)), third = Math.max(second + 1, Math.round(cycles*2.618)),
            parts = [[cycles, .5], [second, .3], [third, .2]].map(([c, level], j) =>
                [2*Math.PI*c*turn, level, 2*Math.PI*(m.phase + hashRandom(song.seed, k, j, hashDrift))]);
        return i =>
        {
            let s = 0;
            for (const [w, level, phase] of parts)
                s += level*Math.sin(w*(i - layout.loopStart) + phase);
            return s;
        };
    };

    for (const param of Object.keys(songCurveRange))
    {
        const low = param == 'hp', own = low ? instrument.hp || 0 : instrument[param], cutoff = param == 'cutoff', pan = param == 'pan', product = !cutoff && !pan && !low, moves = (instrument.move || []).filter(m => m.param == param);

        // each section's entries for this: [times, values]
        const places = sections.map(({ section }, position) =>
        {
            const entries = (song.sections[section].auto || []).filter(a => a.param == param && (a.inst < 0 || a.inst == k)).map(a =>
            {
                const times = a.points.map(p => layout.timeAt(position, p[0])), values = a.points.map(p => p[1]);
                for (let j = times.length - 2; j >= 0; --j)
                    times[j] = Math.min(times[j], times[j + 1] - musicCurveRamp); // (a jump takes 8 ms)
                return [times, values];
            });
            return product ? entries : entries.slice(-1); // (the last wins)
        });
        const entered = places.some(p => p.length), filtered = cutoff && (instrument.sweep > 0 || instrument.cutoff < 1);
        curves[param] = null;
        cutoff && (curves.cutoffKey = null);
        if (!entered && !moves.length && !filtered)
            continue;

        const line = ([times, values], i) =>
        {
            let j = 0;
            while (j < times.length && times[j] <= i)
                ++j;
            return j == 0 ? values[0] : j == times.length ? values[j - 1] :
                values[j - 1] + (values[j] - values[j - 1])*(i - times[j - 1])/(times[j] - times[j - 1]);
        };
        // the value a section asks for at a sample
        const local = (p, i) =>
        {
            const entries = places[p];
            if (product)
            {
                let f = 1;
                for (const e of entries)
                    f *= line(e, i);
                f = Math.min(4, f);
                return own || param == 'vol' ? own*f : entries.length ? Math.min(1, f) : 0;
            }
            if (entries.length)
                return line(entries[0], i);
            if (pan || low)
                return own;
            const { section, start, end } = sections[p], sweep = song.sections[section].sweep,
                a = sweep ? sweep[0] + (sweep[1] - sweep[0])*Math.min(1, Math.max(0, (i - start)/(end - start))) : 1;
            return own*(1 - instrument.sweep + instrument.sweep*a);
        };
        // the value each section starts with, and what the one before ramps to
        const starts = sections.map((s, p) => local(p, s.start)), next = p => p < last ? starts[p + 1] : looping ? starts[song.loop] : null;
        let p = 0;
        const base = !entered && !filtered ? () => own : i =>
        {
            looping && i >= layout.length && (i = layout.loopStart + (i - layout.length)%loop);
            while (p < last && i >= sections[p].end)
                ++p;
            while (p > 0 && i < sections[p].start)
                --p;
            const x = local(p, i), from = sections[p].end - musicCurveRamp - musicMixGrid, to = i > from ? next(p) : null;
            return to === null ? x : x + (to - x)*Math.min(1, (i - from)/musicCurveRamp);
        };
        const waves = moves.map(m => [m.depth, wave(m)]);
        curves[param] = i =>
        {
            let x = base(i);
            for (const [depth, w] of waves)
                product ? x *= Math.max(0, 1 + depth*w(i)) : x += depth*w(i);
            return cutoff || low ? Math.min(1, Math.max(0, x)) : pan ? Math.min(1, Math.max(-1, x)) : x;
        };
        if (low)
            curves.hpKey = [sections.map((s, p) => [s.start, s.end, places[p]]), moves, [layout.loopStart, layout.loopEnd], moves.length ? [song.seed, k] : null, looping, song.loop];
        if (cutoff)
            curves.cutoffKey = [sections.map((s, p) => [s.start, s.end, song.sections[s.section].sweep || null, places[p]]), moves,
                moves.length ? [layout.loopStart, layout.loopEnd] : null, moves.some(m => m.shape == 'drift') ? [song.seed, k] : null, looping, song.loop];
    }
    return curves;
}

// a moving mix: the four gains (left, right, the echo's and the reverb's send) at a block's start
// (l0, r0, s0, v0) and end (l1 ...), from the curves where there are any. read(i): the block
// starting at i (a multiple of grid). Null when nothing moves. offset: what i is counted from (a window's start)
function musicMixGains(curves, instrument, mono, offset = 0, sign = 1)
{
    const { vol, pan, echo, reverb } = curves;
    if (!vol && !pan && !echo && !reverb)
        return null;
    const gains = { grid: musicMixGrid, l0: 0, r0: 0, s0: 0, v0: 0, l1: 0, r1: 0, s1: 0, v1: 0 };
    let have = -1; // the block end already read
    const end = at =>
    {
        const i = at + offset, v = (vol ? vol(i) : instrument.vol)*(instrument.trim || 1)*sign, p = pan ? pan(i) : instrument.pan;
        gains.l1 = v*(mono ? 1 : 1 - p), gains.r1 = v*(1 + p);
        gains.s1 = echo ? echo(i) : instrument.echo, gains.v1 = reverb ? reverb(i) : instrument.reverb;
        have = at;
    };
    gains.read = i =>
    {
        have == i || end(i);
        gains.l0 = gains.l1, gains.r0 = gains.r1, gains.s0 = gains.s1, gains.v0 = gains.v1;
        end(i + musicMixGrid);
    };
    return gains;
}

// THE PEDAL (Pass 3): when a damped note of an instrument in a
// pedal group lets go, as a Map from layout note to sample. Key-off under a pedal already
// down (start < off < end) holds until the pedal lifts at end; a later strike of the same
// pitch in the group ends it there. Notes not in the map let go at their own end.
// song: validated; layout: its songLayout. (Also read by tools/score-print.js, so the score
// shows what the bake plays.)
function musicPedalReleases(song, layout)
{
    const release = new Map, groups = {};
    for (const note of layout.notes)
    {
        const inst = song.instruments[note.inst];
        inst.pedalGroup && inst.vol && instrumentInfo(inst).damp && (groups[inst.pedalGroup] ||= []).push(note);
    }
    // the first entry of a sorted list past x (binary search)
    const firstAfter = (list, x, key) =>
    {
        let lo = 0, hi = list.length;
        while (lo < hi)
        {
            const mid = lo + hi >> 1;
            key(list[mid]) > x ? hi = mid : lo = mid + 1;
        }
        return list[lo];
    };
    for (const group in groups)
    {
        const pedals = layout.pedals[group] || [], strikes = new Map;
        for (const note of groups[group])
            strikes.has(note.pitch) ? strikes.get(note.pitch).push(note.time) : strikes.set(note.pitch, [note.time]);
        for (const note of groups[group])
        {
            const off = note.time + note.length, pedal = firstAfter(pedals, off, p => p[1]);
            let at = pedal && pedal[0] < off ? pedal[1] : off;
            const next = firstAfter(strikes.get(note.pitch), note.time, t => t);
            next !== undefined && next < at && (at = next);
            release.set(note, at);
        }
    }
    return release;
}

// a render's second shade (musicBakeSteps, SHADES): above about 1.8 kHz some 1.5 dB less
const musicShadeDrums = ['ahat', 'kithat', 'shaker'];
function musicShade(samples)
{
    const out = new Float32Array(samples.length), a = 1 - Math.exp(-2*Math.PI*1800/musicRate);
    let low = 0;
    for (let i = 0; i < out.length; ++i)
    {
        low += a*(samples[i] - low);
        out[i] = samples[i] + .18*(low - samples[i]);
    }
    return out;
}

// the kick voices: their hits drive the kick-triggered sidechain (pumpMode 'kick'), as do those of any other sound in a kick's place (instrument.kick)
const musicKickTypes = ['akick', 'boomkick', 'punchkick', 'woodkick'];

// THE KICKS as they are heard, which is what a part goes down under: { times, levels }, a hit's level how loud its curves and waves have the kick there,
// beside its own volume (1 at most). One at 0, as where a big build stops the kick for its last beat, is none at all, nor is any with the kick's own volume at
// 0. (Silenced from outside, options.silence, it is still one: see SILENCE.) looping: the loop's kicks again past the song's end, over the tail, so what rings
// over the wrap ducks on them, and the song's last moment eases out for the first
function musicKicks(song, layout, looping, tail)
{
    const hits = new Map, loop = layout.length - layout.loopStart;
    song.instruments.forEach((x, k) =>
    {
        if (!x.vol || !x.kick && !musicKickTypes.includes(x.type))
            return;
        const { vol } = musicCurves(song, layout, k, looping);
        for (const note of layout.notes)
        {
            // (just after it is struck: one played a little before its bar line is the new section's, and a curve that jumps there has arrived)
            const level = note.inst != k ? 0 : vol ? Math.min(1, vol(note.time + musicCurveRamp + musicMixGrid)/x.vol) : 1;
            level > .01 && hits.set(note.time, Math.max(level, hits.get(note.time) || 0));
        }
    });
    const once = [...hits], all = once.slice();
    for (let round = loop; looping && once.length && round < loop + tail; round += loop)
        all.push(...once.filter(([t]) => t >= layout.loopStart).map(([t, level]) => [t + round, level]));
    all.sort((a, b) => a[0] - b[0]);
    return { times: all.map(x => x[0]), levels: all.map(x => x[1]) };
}

// a track's key: the instrument but for its mix fields, its voice mode (which names a pack's
// hash), its notes as laid out (time, pitch, length, velocity, section gain), when each lets
// go under the pedal, where each is choked, the kicks it pumps on and how loud each is, what its cutoff follows
// (musicCurves), and the buffer's length and timing. Anything else that reaches the track belongs here.
function musicStemKey(instrument, renderCtx, notes, release, nextChoke, kicks, layout, length, changes, cutoffKey, nextMono, hpKey)
{
    const own = {};
    for (const k of Object.keys(instrument).sort())
        musicStemMix.includes(k) || (own[k] = instrument[k]);
    return JSON.stringify([own, instrumentVoiceMode(instrument, renderCtx), length, musicRate, layout.beatSamples, layout.stepSamples, layout.barSteps, // (the bar: shades and moving cutoffs count in bars)
        notes.map(n => [n.time, n.pitch, n.length, n.vel, n.gain, release.has(n) ? release.get(n) : null,
            instrument.chokeGroup ? nextChoke(instrument.chokeGroup, n.time) : nextMono ? nextMono(n.time) : null]),
        instrument.pump && instrument.pumpMode == 'kick' ? [kicks.times, kicks.levels] : null,
        cutoffKey, instrument.phaser ? [layout.loopStart, layout.loopEnd] : null,
        instrumentInfo(instrument).mute == 'chord' ? changes : null, hpKey || null]);
}

// THE SAMPLE LOOPS (the overnight 6 performance pass): plain functions, not loops inside
// musicBakeSteps. A generator that yields is resumed in its slow code and its loops must be
// entered again; a plain function runs at full speed from its first sample.

// (each returns how many samples it mixed, which is what the note costs the bake's mix budget)

// one buffer's stretch onto another
function musicAddAll(from, to, at, end)
{
    for (let i = at; i < end; ++i)
        to[i] += from[i];
}

// a render's stretch (from to end, counted from the note) into a track at a level. What falls
// past the track's end is dropped
function musicAdd(work, time, samples, amp, from, end)
{
    end = Math.min(end, work.length - time);
    for (let i = from; i < end; ++i)
        work[time + i] += samples[i]*amp;
    return Math.max(0, end - from);
}

// the same under the revised damper (a table of its fall, read at speed from sustain)
function musicAddDamped(work, time, samples, amp, from, end, sustain, speed, damper)
{
    end = Math.min(end, work.length - time);
    for (let i = from; i < end; ++i)
        work[time + i] += samples[i]*amp*damper[Math.round((i - sustain)*speed)];
    return Math.max(0, end - from);
}

// a mono voice's note (overnight 10): whole until its end (damped over endFade) or the next
// note (cut over nextFade), whichever silences it first
function musicAddMono(work, time, samples, amp, end, endFade, next, nextFade)
{
    const stop = Math.min(samples.length, end + endFade, next + nextFade, work.length - time), whole = Math.min(stop, end, next);
    let i = 0;
    for (; i < whole; ++i)
        work[time + i] += samples[i]*amp;
    for (; i < stop; ++i)
        work[time + i] += samples[i]*amp*Math.min(i < end ? 1 : 1 - (i - end)/endFade, i < next ? 1 : 1 - (i - next)/nextFade);
    return i;
}

// a render cut off: whole up to cut, then faded out in a line over fade
function musicAddCut(work, time, samples, amp, cut, fade)
{
    const end = Math.min(samples.length, cut + fade, work.length - time), whole = Math.min(end, cut);
    let i = 0;
    for (; i < whole; ++i)
        work[time + i] += samples[i]*amp;
    for (; i < end; ++i)
        work[time + i] += samples[i]*amp*(1 - (i - cut)/fade);
    return i;
}

// a track's stretch into the mix and the sends (right: null in mono; roomLeft: null with no reverb)
function musicMixStill(work, from, stop, l, r, send, left, right, sendLeft, sendRight, room, roomLeft, roomRight)
{
    if (!room && !send && right)
        for (let i = from; i < stop; ++i)
        {
            left[i] += work[i]*l;
            right[i] += work[i]*r;
        }
    else for (let i = from; i < stop; ++i)
    {
        const x = work[i];
        if (x)
        {
            left[i] += x*l;
            sendLeft[i] += x*l*send;
            room && (roomLeft[i] += x*l*room);
            if (right)
            {
                right[i] += x*r;
                sendRight[i] += x*r*send;
                room && (roomRight[i] += x*r*room);
            }
        }
    }
}

// the same, the gains moving (musicMixGains; from is at a multiple of its grid)
function musicMixMoving(work, from, stop, gains, left, right, sendLeft, sendRight, roomLeft, roomRight)
{
    for (let b = from; b < stop; b += musicMixGrid)
    {
        gains.read(b);
        const { l0, r0, s0, v0 } = gains, dl = (gains.l1 - l0)/musicMixGrid, dr = (gains.r1 - r0)/musicMixGrid,
            ds = (gains.s1 - s0)/musicMixGrid, dv = (gains.v1 - v0)/musicMixGrid, wet = roomLeft && (v0 || gains.v1), sent = s0 || gains.s1;
        // (each bus its own loop: a few places in memory at a time)
        const count = Math.min(stop, b + musicMixGrid) - b;
        for (let j = 0; j < count; ++j)
            left[b + j] += work[b + j]*(l0 + dl*j);
        if (sent)
            for (let j = 0; j < count; ++j)
                sendLeft[b + j] += work[b + j]*(l0 + dl*j)*(s0 + ds*j);
        if (wet)
            for (let j = 0; j < count; ++j)
                roomLeft[b + j] += work[b + j]*(l0 + dl*j)*(v0 + dv*j);
        if (!right)
            continue;
        for (let j = 0; j < count; ++j)
            right[b + j] += work[b + j]*(r0 + dr*j);
        if (sent)
            for (let j = 0; j < count; ++j)
                sendRight[b + j] += work[b + j]*(r0 + dr*j)*(s0 + ds*j);
        if (wet)
            for (let j = 0; j < count; ++j)
                roomRight[b + j] += work[b + j]*(r0 + dr*j)*(v0 + dv*j);
    }
}

function* musicBakeSteps(input, options = {})
{
    const mono = !!options.mono, shared = options.renders instanceof Map && options.renders,
        stemsOption = options.stems instanceof Map && options.stems,
        // what revised voices render with, fixed for the whole bake (a preview and its whole
        // song are handed the same one by musicLoad)
        renderCtx = options.renderCtx || musicRenderContext();
    // (options.laid: the song validated and laid out already, by musicLoad: once for every bake it starts)
    const song = options.laid ? options.laid.song : songValidate(input), layout = options.laid ? options.laid.layout : songLayout(song),
        windowed = options.from != null && !!options.ending && options.until > options.from, // (A WINDOW)
        until = !windowed && options.until > 0 ? Math.min(layout.length, Math.ceil(options.until)) : 0,
        ending = !!options.ending && !until,
        stems = !until && stemsOption, // (a preview stops part way: it neither keeps nor reads tracks)
        silence = new Set(options.silence || []),
        // (a window from a mix: each instrument's sign, +1 heard now and silent in the mix, -1 the other way, 0 the same)
        mixFrom = windowed && options.mix && options.mix.mix, was = mixFrom && new Set(options.mix.silence || []),
        signOf = k => !mixFrom ? (silence.has(k) ? 0 : 1) : silence.has(k) == was.has(k) ? 0 : silence.has(k) ? -1 : 1,
        bakeMark = stems ? (stems.bakes_ = (stems.bakes_ || 0) + 1) : 0, // (which bake used a track last)
        // (a section's curve can open a reverb send that starts at 0)
        reverb = song.instruments.some((i, k) => i.vol && (i.reverb || layout.sections.some(s => (song.sections[s.section].auto || []).some(a =>
            a.param == 'reverb' && (a.inst < 0 || a.inst == k) && a.points.some(p => p[1] > 0))))),
        // (a preview renders the master bus's limiter lookahead past its end, and drops it)
        tail = until ? Math.round(.003*musicRate) + 1 : Math.round(musicRate*(4 + (reverb ? 8*song.master.reverbSize : 0))),
        length = (until || layout.length) + tail; // (the song's own length is layout.length)
    // the stretch worked: the whole buffer, or a window's [from, to) from base (its warm-up) to stop (past to by
    // the limiter's lookahead; never the song's end, which a wobble would take for the loop's)
    const windowFrom = windowed ? Math.min(layout.length, Math.max(0, Math.floor(options.from))) : 0,
        windowTo = windowed ? Math.min(layout.length, Math.max(windowFrom, Math.ceil(options.until))) : 0,
        base = windowed ? Math.max(0, Math.floor((windowFrom - (options.warm ?? musicWindowWarm)*musicRate)/musicWindowGrid)*musicWindowGrid) : 0,
        worked = (!windowed ? length : windowTo + 2048 == layout.length ? windowTo + 2049 : Math.min(length, windowTo + 2048)) - base;
    yield;

    const channel = () => new Float32Array(worked);
    const left = channel(); yield;
    const right = mono ? left : channel(); if (!mono) yield;
    const sendLeft = channel(); yield;
    const sendRight = mono ? sendLeft : channel(); if (!mono) yield;
    // (the instrument's track, the song's length: a window makes one only for a track not in the cache)
    let work = windowed ? null : channel(); yield;
    const roomLeft = reverb && channel(); if (reverb) yield;
    const roomRight = reverb && (mono ? roomLeft : channel()); if (reverb && !mono) yield;

    // the kicks the kick-triggered ducking follows (a preview's are its song's)
    const kicks = musicKicks(song, layout, !ending, tail);

    // the pedal: when each pedalled note lets go (musicPedalReleases)
    const release = musicPedalReleases(song, layout);

    // CHOKE GROUPS (overnight 3): every hit in a group (instrument.chokeGroup: closed and open
    // hats, say) cuts whatever of the group still rings, the dry sound fading over 10 ms from
    // the next hit; hits at the same moment do not cut each other, and what has already
    // reached the echo or the reverb rings on. A looping bake also hears the next time round:
    // a hit ringing past the song's end is cut by the loop's first hits, where the fold puts it.
    const chokeFade = Math.round(.01*musicRate), chokeOnsets = [], muteFade = Math.round(.2*musicRate),
        // where a plucked or struck voice is muted (overnight 5): the chord changes; the loop's wrap
        // (a change at the song's end) only where the song loops: an ending rings out, a preview stops
        muteChanges = ending || until ? layout.chordChanges.filter(t => t < layout.length) : layout.chordChanges.slice(), round = layout.length - layout.loopStart;
    // (and the changes of the next time round, over the tail: what is struck before the seam rings up to the first of them)
    for (let by = round; !ending && !until && by < round + tail; by += round)
        muteChanges.push(...layout.chordChanges.filter(t => t > layout.loopStart).map(t => t + by));
    for (const note of layout.notes)
    {
        const g = song.instruments[note.inst].chokeGroup;
        g && song.instruments[note.inst].vol && (chokeOnsets[g] ||= []).push(note.time);
    }
    for (const list of chokeOnsets)
        if (list)
        {
            list.sort((a, b) => a - b);
            if (!ending && !until)
                list.push(...list.filter(t => t >= layout.loopStart).map(t => t + layout.length - layout.loopStart));
        }
    // the next hit in a group after a time, or Infinity (a binary search)
    const nextChoke = (g, time) =>
    {
        const list = chokeOnsets[g];
        let lo = 0, hi = list ? list.length : 0;
        while (lo < hi)
        {
            const mid = (lo + hi) >> 1;
            list[mid] <= time ? lo = mid + 1 : hi = mid;
        }
        return lo < (list ? list.length : 0) ? list[lo] : Infinity;
    };

    // MONO VOICES (overnight 10: instrumentInfo mono, the upright bass): a note rings until the
    // instrument's next onset, cut over 20 ms (as the hand stops the string to pluck again;
    // notes struck together do not cut each other), or is damped at its own end over 80 ms. A
    // looping bake hears the loop's first notes as the next after the song's end, as a choke.
    const monoFade = Math.round(.02*musicRate), monoRelease = Math.round(.08*musicRate), monoOnsets = new Map;
    for (const note of layout.notes)
        instrumentInfo(song.instruments[note.inst]).mono && (monoOnsets.get(note.inst) || monoOnsets.set(note.inst, []).get(note.inst)).push(note.time);
    for (const list of monoOnsets.values())
    {
        list.sort((a, b) => a - b);
        if (!ending && !until)
            list.push(...list.filter(t => t >= layout.loopStart).map(t => t + layout.length - layout.loopStart));
    }
    // the instrument's next onset after a time, or Infinity
    const nextMono = (k, time) =>
    {
        const list = monoOnsets.get(k) || [];
        let lo = 0, hi = list.length;
        while (lo < hi)
        {
            const mid = (lo + hi) >> 1;
            list[mid] <= time ? lo = mid + 1 : hi = mid;
        }
        return lo < list.length ? list[lo] : Infinity;
    };
    // STEP DAMPING (overnight 11: instrumentInfo stepDamp, the mallets): a note is damped where its
    // instrument next strikes a note a second from it (one or two semitones), over 80 ms, as a
    // vibes player damps a run's passing tones; a leap away, or the same note, lets it ring
    // (overnight 12: each instrument's strikes by pitch, each pitch's times in order, so a note looks only at the
    // pitches a second from it and finds the first strike after it in each by halving. Walking every later note up
    // to the next chord change was n² where no chord changes and no note a second away comes: a hostile mallet song)
    const stepFade = Math.round(.08*musicRate), stepNotes = new Map;
    for (const note of layout.notes)
        if (instrumentInfo(song.instruments[note.inst]).stepDamp)
        {
            const by = stepNotes.get(note.inst) || stepNotes.set(note.inst, new Map).get(note.inst);
            (by.get(note.pitch) || by.set(note.pitch, []).get(note.pitch)).push(note.time);
        }
    for (const [k, by] of stepNotes)
    {
        by.forEach(times => times.sort((a, b) => a - b));
        stepNotes.set(k, { pitches: [...by.keys()].sort((a, b) => a - b), by });
    }
    // the time of the instrument's first strike after a note a second from it, before a time, or Infinity
    const nextStep = (k, note, before) =>
    {
        const { pitches, by } = stepNotes.get(k) || { pitches: [] }, pitch = note.pitch;
        let first = Infinity, lo = 0, hi = pitches.length;
        while (lo < hi)
        {
            const mid = (lo + hi) >> 1;
            pitches[mid] < pitch - 3 ? lo = mid + 1 : hi = mid;
        }
        // (the pitches a little past a second each way, then a second exactly as it was: one or two semitones)
        for (; lo < pitches.length && pitches[lo] <= pitch + 3; ++lo)
        {
            if (!(Math.abs(pitches[lo] - pitch) >= .5 && Math.abs(pitches[lo] - pitch) <= 2.5))
                continue;
            const times = by.get(pitches[lo]);
            let a = 0, z = times.length;
            while (a < z)
            {
                const mid = (a + z) >> 1;
                times[mid] <= note.time ? a = mid + 1 : z = mid;
            }
            a < times.length && times[a] < first && (first = times[a]);
        }
        return first < before ? first : Infinity;
    };

    // THE WORK BUDGETS: the most rendering and mixing a bake does, in samples, so a small hostile file
    // cannot hold a machine for minutes. The render budget is spent by each new sound's whole length, the mix
    // budget (musicMixBudget) by what each note really mixes, up to where it is cut or damped. Both are past
    // any song the generator writes, at any tempo and extended to five minutes. (The most measured: 70 million
    // rendered, Ambient at 40 bpm, of 120; 340 million mixed, Lo-fi at 240 bpm, of a billion. The renders of a
    // short song are nearly a long one's: a Piano song of under two minutes makes 38 million, of 60.)
    // An instrument may spend all that is left but a share (musicBudgetShare of the whole) for each one
    // still to come, and always its own share: a song over a budget loses the later notes of its
    // hungriest parts, never the parts that happen to be baked last. How many notes were left out is
    // the result's dropped.
    const renderAll = Math.max(Math.min(12*length, 1.2e8), 48e6), renderShare = renderAll*musicBudgetShare, mixShare = musicMixBudget*musicBudgetShare;
    let renderBudget = renderAll, mixBudget = musicMixBudget, dropped = 0;
    const all = song.instruments.map((instrument, k) => ({ k, instrument, sign: signOf(k), notes: [] }));
    for (const note of layout.notes)
        note.time < length && all[note.inst].notes.push(note);
    const parts = all.filter(({ notes, instrument, sign }) => notes.length && instrument.vol && sign);
    for (const [turn, { k, instrument, sign, notes }] of parts.entries())
    {
        // the notes. A held note is rendered no longer than the buffer has room for; each
        // render is kept only until its last note, and the bake as a whole renders and mixes
        // no more than its budgets (a small hostile file can ask for hours of sound)
        const { drum, hold, damp, mute, whole, mono: monoVoice, stepDamp, tail: ringOut } = instrumentInfo(instrument), renders = new Map, uses = new Map, fade = Math.round(.12*musicRate),
            // (a sound shaped over its whole length (whole: a riser) is rendered whole even where a preview cuts it)
            held = note => whole ? note.length : Math.min(note.length, length - note.time),
            // a revised voice's render depends on the note's velocity tier as well
            rev2 = instrument.voiceRev == 2, bucket = note => rev2 ? musicVelBucket(note.vel) : 2,
            keyOf = note => (hold && !damp ? note.pitch + '/' + held(note) : note.pitch) + (rev2 ? '|' + bucket(note) : ''),
            // the revised damper: a raised-cosine fall, longer for a lower string (the felt
            // stops a thin high string at once, a heavy bass string over a moment): 100 ms at
            // A5 and above, 350 ms at A1 and below. One table, read at each note's own speed.
            damperMax = Math.round(.35*musicRate),
            damper = rev2 && damp ? Float32Array.from({ length: damperMax + 1 }, (_, i) => .5 + .5*Math.cos(Math.PI*i/damperMax)) : null,
            damperOf = pitch => Math.round(musicRate*(.1 + .25*Math.min(1, Math.max(0, (24 - pitch)/48))));
        // GLIDE (overnight 3; instrument.glide, a held voice that glides): a note that starts while
        // the instrument's previous note still sounds (or within half a step of its end) slides
        // from that note's pitch; its render is known by that pitch as well
        // (a voice may glide only across a step, its type's glideSpan in semitones: the slead's 5; a leap is struck)
        const glideFrom = new Map, glideSpan = (instrumentType(instrument.type) || {}).glideSpan ?? Infinity;
        if (instrument.glide > 0 && hold && rev2)
            notes.forEach((note, i) =>
            {
                const prev = notes[i - 1];
                prev && prev.time < note.time && prev.time + prev.length >= note.time - layout.stepSamples/2 && prev.pitch != note.pitch && Math.abs(prev.pitch - note.pitch) <= glideSpan && glideFrom.set(note, prev.pitch);
            });
        // SHADES (overnight 6): a revised voice's note struck again at the same pitch within two bars
        // takes the other of two shades, so a repeated note is not one sample stamped twice: the
        // render itself, or a copy of it a little darker (musicShade), made once
        const shaded = new Set;
        if (rev2 && !damp && (!drum || musicShadeDrums.includes(instrument.type)))
        {
            const before = new Map; // by pitch: the last strike's time, and its shade
            for (const note of notes)
            {
                const b = before.get(note.pitch), again = b && note.time - b[0] <= 2*layout.barSteps*layout.stepSamples;
                const shade = !again ? 0 : b[0] == note.time ? b[1] : 1 - b[1];
                shade && shaded.add(note);
                before.set(note.pitch, [note.time, shade]);
            }
        }
        const glideKey = note => glideFrom.has(note) ? '|g' + glideFrom.get(note) : '';
        for (const note of notes)
            for (const key of [keyOf(note) + glideKey(note), ...(shaded.has(note) ? [keyOf(note) + glideKey(note) + '|s'] : [])])
                uses.set(key, (uses.get(key) || 0) + 1);

        // what moves (the cutoff's curve is part of the track; the rest is mixed below)
        const curves = musicCurves(song, layout, k, !ending), gains = musicMixGains(curves, instrument, mono, base, sign);

        // the instrument cache: this track's key, and the track if it is kept (see musicStemKeep)
        const stemKey = stems && musicStemKey(instrument, renderCtx, notes, release, nextChoke, kicks, layout, length, muteChanges, curves.cutoffKey,
            monoVoice ? time => nextMono(k, time) : null, curves.hpKey);
        let stem = stemKey && stems.get(stemKey);
        // (what this instrument may spend: down to these the budgets may fall)
        const later = parts.length - 1 - turn, renderStop = Math.min(renderBudget - renderShare, later*renderShare),
            mixStop = Math.min(mixBudget - mixShare, later*mixShare);
        if (stem && (stem.render >= renderBudget - renderStop || stem.mix >= mixBudget - mixStop))
            stem = undefined; // (a fresh bake would have run out part way: render it as one)
        const budgetBefore = [renderBudget, mixBudget], droppedBefore = dropped;
        if (stem)
        {
            stems.delete(stemKey), stems.set(stemKey, stem); // (the newest last)
            stem.bake = bakeMark;
            renderBudget -= stem.render, mixBudget -= stem.mix;
            yield;
        }
        else
            for (let at = 0, made = work ||= new Float32Array(length); at < length; at += 262144)
            {
                made.fill(0, at, Math.min(length, at + 262144));
                yield;
            }
        let done = 0; // samples of work since the last yield
        // (a render kept between bakes is known by everything that made it)
        // a revised voice's renders are known also by its revision and resolved voice mode
        // (which names the sample pack's id, revision, content hash and decoder), never by a
        // requested pack id alone: a fallback render and a sampled one never share a key
        const sound = shared && instrument.type + '|' + instrument.knobs +
            (rev2 ? '|r2|' + instrumentVoiceMode(instrument, renderCtx) : '') + (instrument.glide ? '|gl' + instrument.glide : '');
        for (const note of stem ? [] : notes)
        {
            if (mixBudget <= mixStop)
            {
                ++dropped; // past the budget (see THE WORK BUDGETS)
                continue;
            }
            const key = keyOf(note) + glideKey(note);
            let samples = renders.get(key);
            if (!samples)
            {
                if (renderBudget <= renderStop)
                {
                    ++dropped; // past the budget: this instrument's new sounds are silent from here
                    continue;
                }
                const kept = shared && sound + '|' + note.pitch + '|' + held(note) + (rev2 ? '|' + bucket(note) : '') + glideKey(note);
                samples = shared && shared.get(kept);
                if (samples)
                    shared.delete(kept), shared.set(kept, samples); // (the newest last: the oldest go first)
                else
                {
                    samples = yield* instrumentRenderSteps(instrument, note.pitch, held(note)/musicRate, bucket(note), renderCtx, glideFrom.get(note));
                    if (shared)
                    {
                        // (another bake running between this one's slices may have kept the same render: it is replaced, and counted once)
                        shared.size_ = (shared.size_ || 0) - (shared.get(kept) || []).length + samples.length;
                        shared.delete(kept), shared.set(kept, samples);
                        for (const [k, s] of shared)
                        {
                            if (shared.size_ <= (shared.keep_ || musicRenderKeep))
                                break;
                            shared.delete(k);
                            shared.size_ -= s.length;
                        }
                    }
                }
                renderBudget -= samples.length;
                renders.set(key, samples);
                yield;
            }
            uses.set(key, uses.get(key) - 1);
            uses.get(key) || renders.delete(key);
            if (shaded.has(note))
            {
                const dark = key + '|s', plain = samples;
                samples = renders.get(dark);
                if (!samples)
                    samples = musicShade(plain), renderBudget -= samples.length; // (a copy costs what a render does)
                renders.set(dark, samples);
                uses.set(dark, uses.get(dark) - 1);
                uses.get(dark) || renders.delete(dark);
            }
            // the note's amplitude: its velocity, and its section's dynamics (if any)
            const amp = note.gain === undefined ? note.vel : note.vel*note.gain;
            let mixed; // how many samples of it were mixed
            if (damper)
            {
                // the revised damper: held until the key (or the pedal) lets go, then a
                // raised-cosine fall
                const sustain = release.has(note) ? release.get(note) - note.time : note.length, fall = damperOf(note.pitch),
                    end = Math.min(samples.length, sustain + fall), hold = Math.min(end, sustain), speed = damperMax/fall;
                mixed = musicAdd(work, note.time, samples, amp, 0, hold) +
                    musicAddDamped(work, note.time, samples, amp, hold, end, sustain, speed, damper);
            }
            else if (damp)
            {
                // the damper: the whole ring, faded out over 120 ms from the note's end (or
                // where the pedal lets it go)
                const sustain = release.has(note) ? release.get(note) - note.time : note.length;
                mixed = musicAddCut(work, note.time, samples, amp, sustain, fade);
            }
            else if (monoVoice)
                mixed = musicAddMono(work, note.time, samples, amp, note.length, monoRelease, nextMono(k, note.time) - note.time, monoFade);
            else if (mute == 'chord' && (muteChanges.length || stepDamp))
            {
                // overnight 5: rings until the first chord change half a beat or more after its
                // start (a pickup rings into the new chord), then is muted over 200 ms
                // (a voice whose notes are held is never muted before a note's written end: a tune may tie over the change)
                const changes = muteChanges, after = note.time + layout.beatSamples/2;
                let lo = 0, hi = changes.length;
                while (lo < hi) { const mid = (lo + hi) >> 1; changes[mid] < after ? lo = mid + 1 : hi = mid; }
                const change = lo < changes.length ? Math.max(changes[lo], hold ? note.time + note.length : 0) : Infinity, step = Math.min(stepDamp ? nextStep(k, note, change) : Infinity, ringOut ? note.time + note.length + ringOut(instrument.knobs || [])*musicRate : Infinity);
                // (overnight 11: or damped sooner, where its voice next strikes a second away)
                mixed = step < change ? musicAddCut(work, note.time, samples, amp, step - note.time, stepFade) : musicAddCut(work, note.time, samples, amp, change - note.time, muteFade);
            }
            else if (instrument.chokeGroup)
            {
                // choked: cut at the group's next hit, over chokeFade
                mixed = musicAddCut(work, note.time, samples, amp, nextChoke(instrument.chokeGroup, note.time) - note.time, chokeFade);
            }
            else
                mixed = musicAdd(work, note.time, samples, amp, 0, samples.length);
            mixBudget -= mixed;
            if ((done += mixed) > effectSlice)
            {
                done = 0;
                yield;
            }
        }
        yield;

        // the grit, before the filter (which then shapes the harmonics it makes)
        if (!stem && instrument.grit > 0)
            yield* effectGritSteps(work, instrument.grit);

        // the filter: one, on whatever moves the cutoff (a curve, a movement, the section's sweep)
        if (!stem && curves.cutoff)
        {
            yield* effectFilterSteps(work, curves.cutoff, instrument.peak);
            yield;
        }

        // the phaser, after the filter: a sweep every two bars
        if (!stem && instrument.phaser > 0)
            yield* effectPhaserSteps(work, instrument.phaser, 2*layout.barSteps*layout.stepSamples, layout.loopStart, layout.loopEnd);

        if (!stem && (curves.hp || instrument.hp > 0))
            yield* effectHighpassSteps(work, curves.hp || instrument.hp);

        // the gated reverb (overnight 3), on this instrument's own hits
        !stem && instrument.gate > 0 && (yield* effectGateSteps(work, notes.map(n => n.time).sort((a, b) => a - b), instrument.gate));

        // (a part that follows the kick stays up where there is none)
        if (!stem && instrument.pump)
            yield* (instrument.pumpMode == 'kick'
                ? effectSidechainSteps(work, kicks.times, instrument.pump, layout.beatSamples, instrument.pumpBack, kicks.levels)
                : effectPumpSteps(work, layout.beatSamples, instrument.pump));

        // the track kept for the next bake, if it was made whole (no budget ran out on it)
        if (stemKey && !stem && dropped == droppedBefore)
        {
            const entry = { track: work.slice(0, length), render: budgetBefore[0] - renderBudget, mix: budgetBefore[1] - mixBudget, bake: bakeMark };
            // (a track another bake kept meanwhile is replaced, and counted once)
            stems.size_ = (stems.size_ || 0) - (stems.has(stemKey) ? length : 0) + length;
            stems.delete(stemKey), stems.set(stemKey, entry);
            for (const [k, v] of stems)
            {
                if (stems.size_ <= (stems.keep_ || musicStemKeep))
                    break;
                if (v.bake == bakeMark)
                    continue; // (this bake's own tracks stay)
                stems.delete(k);
                stems.size_ -= v.track.length;
            }
            stems.size_ > (stems.keep_ || musicStemKeep) && (stems.delete(stemKey), stems.size_ -= length); // (it does not fit)
            yield;
        }

        // into the mix and the echo (with optional seamless stereo chorus; gains: the mix moves). The track as
        // worked (a window's stretch of it: every place in it counted from base, and the waves timed to match)
        const track = (stem ? stem.track : work).subarray(base, base + worked), loopStart = layout.loopStart - base,
            level = instrument.vol*(instrument.trim || 1)*sign, // (trim: the voice's own level, apart from the volume a person sets)
            l = level*(mono ? 1 : 1 - instrument.pan), r = level*(1 + instrument.pan),
            send = instrument.echo, room = instrument.reverb;
        if (!mono && (instrument.chorus > 0 || instrument.ensemble > 0))
            yield* effectChorusMixSteps(track, left, right, sendLeft, sendRight, roomLeft, roomRight,
                gains ? 1 : l, gains ? 1 : r, send, room, instrument.chorus, loopStart, layout.length - base, gains, instrument.ensemble);
        else if (gains)
            for (let at = 0; at < worked; at += effectSlice)
            {
                const stop = Math.min(worked, at + effectSlice);
                if (effectSilent(track, at, stop))
                    continue;
                musicMixMoving(track, at, stop, gains, left, mono ? null : right, sendLeft, sendRight, reverb ? roomLeft : null, roomRight);
                yield;
            }
        else
            for (let at = 0; at < worked; at += effectSlice)
            {
                const stop = Math.min(worked, at + effectSlice);
                if (effectSilent(track, at, stop))
                    continue;
                musicMixStill(track, at, stop, l, r, send, left, mono ? null : right, sendLeft, sendRight, room, roomLeft, roomRight);
                yield;
            }
    }

    // the echo (a window's from its first beat, so the repeats duck on the song's beats)
    const beat = Math.ceil(base/layout.beatSamples)*layout.beatSamples - base, onBeat = b => beat ? b.subarray(beat) : b,
        echoLeft = onBeat(left), echoSendLeft = onBeat(sendLeft);
    yield* effectEchoSteps(echoSendLeft, mono ? echoSendLeft : onBeat(sendRight), echoLeft, mono ? echoLeft : onBeat(right), song.master.echoSteps*layout.stepSamples,
        song.master.echoFeedback, layout.beatSamples, song.master.echoPump, song.master.echoTone ?? 1);
    // (a window with nothing sent to the room: none)
    if (reverb && !(windowed && effectSilent(roomLeft, 0, worked) && (mono || effectSilent(roomRight, 0, worked))))
    {
        // (overnight 9: the room answers reverbPre seconds after the hit, its attack clear of the room)
        const pre = Math.round((song.master.reverbPre || 0)*musicRate);
        if (pre > 0)
            for (const room of mono ? [roomLeft] : [roomLeft, roomRight])
            {
                room.copyWithin(pre, 0, room.length - pre), room.fill(0, 0, pre);
                yield;
            }
        if (song.master.reverbCut > 0)
        {
            yield* effectHighpassSteps(roomLeft, song.master.reverbCut);
            if (!mono)
                yield* effectHighpassSteps(roomRight, song.master.reverbCut);
        }
        // (a room that pumps is made by itself, goes down under each kick, and then joins the mix)
        const pumps = song.master.roomPump > 0 && kicks.times.length, wetLeft = pumps ? new Float32Array(left.length) : left, wetRight = !pumps ? right : mono ? wetLeft : new Float32Array(right.length);
        yield* (song.master.reverbMode == 'plate' ?
            effectPlateSteps(roomLeft, roomRight, wetLeft, wetRight, song.master.reverbSize, song.master.reverbDamp, layout.loopStart - base, layout.length - base) :
            effectReverbSteps(roomLeft, roomRight, wetLeft, wetRight, song.master.reverbSize, song.master.reverbDamp));
        if (pumps)
            for (const [wet, out] of mono ? [[wetLeft, left]] : [[wetLeft, left], [wetRight, right]])
            {
                yield* effectSidechainSteps(wet, kicks.times.map(t => t - base), song.master.roomPump, layout.beatSamples, .85, kicks.levels);
                for (let at = 0; at < out.length; at += effectSlice)
                {
                    musicAddAll(wet, out, at, Math.min(out.length, at + effectSlice));
                    yield;
                }
            }
    }

    // fold the tail onto the loop (in slices so large reverb tails never stall a frame;
    // a preview has none)
    const end = until || layout.length, loopLength = end - layout.loopStart;
    for (let at = 0; !ending && !until && at < tail; at += effectSlice)
    {
        const stop = Math.min(tail, at + effectSlice);
        for (let i = at; i < stop; ++i)
        {
            const to = layout.loopStart + i%loopLength;
            left[to] += left[end + i];
            mono || (right[to] += right[end + i]);
        }
        yield;
    }

    // (the master bus's preview is processed with its lookahead, then cut back to until)
    const keep = ending ? worked : end, span = until ? length : keep,
        processed = mono ? [left.subarray(0, span)] : [left.subarray(0, span), right.subarray(0, span)],
        both = [processed[0], processed[mono ? 0 : 1]];
    // (a window from a mix: that mix added)
    for (let c = 0; mixFrom && c < processed.length; ++c)
    {
        const mine = processed[c], theirs = mixFrom[c];
        for (let i = 0; i < worked; ++i)
            mine[i] += theirs[base + i];
        yield;
    }
    if (options.premaster)
        return { samples: processed, layout, song, dropped };
    const kept = options.keepMix && !windowed && !until ? { mix: processed.map(x => x.slice()), silence: [...silence] } : {};
    const gain = yield* musicFinishSteps(...both, song, layout, !ending && !until ? { start: layout.loopStart, end } : null, base);
    if (windowed)
        return { samples: processed.map(s => s.subarray(windowFrom - base, windowTo - base)), layout, song, gain, dropped, from: windowFrom };
    const samples = processed.map(s => s.subarray(0, keep));
    if (!ending)
        return { samples, layout, song, gain, dropped, ...kept };

    // the ring-out: trimmed where it falls under -80 dB, the last second of it faded
    let last = keep;
    while (last > end && Math.abs(both[0][last - 1]) < 1e-4 && Math.abs(both[1][last - 1]) < 1e-4)
        --last;
    const fade = Math.min(musicRate, last - end), out = samples.map(s => s.subarray(0, last));
    for (const s of out)
        for (let i = 0; i < fade; ++i)
            s[last - fade + i] *= .5 + .5*Math.cos(Math.PI*(i + 1)/fade);
    return { samples: out, layout, song, gain, dropped, ...kept };
}

// the master's work on a mix (in place; mono: the same buffer twice): the tone, the wobble, the dust and the master
// bus (effects.js effectMasterSteps: overnight 4's, in its fourth revision, overnight 9's). loop: {start, end} for a
// looping bake, else null; base: where the buffers start in the song (a window's). Returns the master's gain.
function* musicFinishSteps(left, right, song, layout, loop = null, base = 0)
{
    yield* effectToneSteps(left, right, song.master.tone, loop);
    yield* effectWobbleSteps(left, right, song.master.wobble, layout.loopStart - base, layout.length - base);
    yield* effectDustySteps(left, right, song.master.dusty, base, loop);
    return yield* effectMasterSteps(left, right, song.master.drive, song.master.glue || 0, song.master.loudness || 0, loop, { eq: song.master.eq });
}

// bake a song at once
function musicBake(input, options)
{
    for (const steps = musicBakeSteps(input, options);;)
    {
        const s = steps.next();
        if (s.done)
            return s.value;
    }
}

'use strict';

///////////////////////////////////////////////////////////////////////////////
// playback.js - a baked song playing through Web Audio
//
// musicLoad starts baking a song and returns at once with the object a game holds: play,
// stop, volume, where the music is now, and (once baked) the notes and samples it was
// made from. The bake runs a few milliseconds at a time so it never holds up a frame:
// on its own by default, or from the game's loop with options.manual. One looping buffer
// source plays the whole song; after the end it returns to the song's loop point.
//
// QUICK START (options.quick): a whole bake takes seconds. Quick, the song's opening is
// baked first (a preview, bake.js) and a play starts on that within a fraction of a
// second while the rest bakes; then the whole song takes over at the same place,
// crossfaded over a moment. The two are the same sound in step to the sample, so the
// crossfade only glides the preview's loudness (it measured its own) to the song's. A
// play from past the preview's end waits for the whole song.
// (overnight 10: on a busy machine the whole bake can outlast the preview. Then the preview
// fades out at its last bar line, and the whole song resumes FROM THAT BAR when it is ready:
// a pause, never a jump past what was not heard. The user heard a song "just stop right in the
// middle of the verse". The preview is sized with a margin, from the rate this machine baked the
// last preview at.)
//
// A WINDOW (options.window, with quick and ending; overnight 11, the bench's mute and solo): the preview is not
// the song's opening but a few seconds from quickBeat on (bake.js A WINDOW: the whole bake's samples there, its
// tracks from the instrument cache), so a change that keeps the place is heard at once wherever the song is: a
// short window with a short warm-up first (musicWindowFirst), then, if the whole bake will take longer than
// that lasts, a longer and closer one from a second before the first one's end (as the longer preview above;
// the two meet in a crossfade there, a little ahead if it comes early), then the whole song. A window that runs
// out holds at its end (a few seconds hold no bar line to wait for). A play from before the window waits for the
// whole song. music.previewFrom: where the preview starts (0 but for a window).

// A stop fades out over 15 ms: a cut to silence clicks.
//
// FROM ANOTHER LOAD (music.play(beat, other); overnight 11's review): other, a load of the same song playing on the
// same context (the bench's mute, the song before it), hands over to this one where it is, as the preview does to the
// song: a moment ahead (musicLead), so the two are in step to the sample, and crossfaded over musicFollowFade, the
// one falling as the other rises, so they never add up past full level. (The bench stopped the old one, a 15 ms
// fade, and started the new one at full level at a time already past: for those 15 ms the two near-identical mixes
// sounded together, up to twice the level, and the new one ran late.) If this one cannot play there yet, other
// stops and this one starts when it can, as from a play.
//
// The audio context is the player's own, made on the first play, or the game's
// (options.context), so music and sound effects can share one. Browsers keep a context
// suspended until the page has had a click or a key: a play before that waits for the
// first one and starts then.
//
// The only file of the player that needs a browser; the rest runs anywhere.
//
// Called from: games and the tool's pages.
///////////////////////////////////////////////////////////////////////////////

let musicContext;         // the player's own audio context, shared by every song
let musicBakeRate = 60;   // milliseconds a whole bake has taken a second of song, lately
const musicWindowFirst = { seconds: 2.5, warm: 1 }; // the first window (A WINDOW): its length and warm-up, in seconds
const musicLead = .05, musicFollowFade = .1; // (FROM ANOTHER LOAD: how far ahead it is scheduled, and its crossfade, in seconds)

// fetch a sample pack (a .mgpk file, from this page's own server: never a URL a song names)
// and register it. Resolves to its entry; rejects on a failed fetch, a bad pack or a timeout,
// and a pack that arrives after its timeout is not registered. Songs already loading are never
// changed by it (musicLoad's VOICES). options: timeout (ms, default 15000), signal (an
// AbortSignal to give up early).
function musicLoadPack(url, options = {})
{
    const controller = typeof AbortController == 'function' ? new AbortController : null;
    let timedOut = false, timer;
    options.signal && options.signal.addEventListener('abort', () => controller && controller.abort(), { once: true });
    const timeout = new Promise((_, reject) => timer = setTimeout(() =>
    {
        timedOut = true;
        controller && controller.abort();
        reject(new Error('pack: timed out: ' + url));
    }, options.timeout || 15000));
    const load = fetch(url, controller ? { signal: controller.signal } : {})
        .then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error('pack: ' + r.status + ' ' + url)))
        .then(bytes =>
        {
            if (timedOut || options.signal && options.signal.aborted)
                throw new Error('pack: arrived too late: ' + url);
            return musicRegisterPack(new Uint8Array(bytes));
        });
    return Promise.race([load, timeout]).finally(() => clearTimeout(timer));
}

// OVERNIGHT 4: the packs a song's sampled instruments play from, fetched the first time a
// song needs one (from base, this page's own folder of packs; the file is the pack's id, but
// for the piano's). Returns the promises of the loads it started (one per pack, ever: a pack
// already registered or loading is not fetched again). The song bakes on each pack's DSP
// fallback until the pack is registered; a caller rebakes then if it wants the samples.
const musicPackFiles = { upright: 'piano-upright' }, musicPackLoads = new Map;
function musicWantPacks(song, base = 'packs/')
{
    const started = [];
    for (const instrument of song && Array.isArray(song.instruments) ? song.instruments : [])
    {
        // (overnight 12: the voice the bake plays, songValidate's: a retired type its stand-in, the glock the vibes)
        const name = instrument && typeof instrument.type == 'string' && instrument.type.slice(0, 16) || 'none';
        const type = instrumentType(songVoiceFor(name)), id = type && type.sampled && (instrument.pack || type.sampled);
        if (!id || !musicApprovedPacks.includes(id) || musicPackRegistry.has(id) || musicPackLoads.has(id))
            continue;
        const load = musicLoadPack(base + (musicPackFiles[id] || id) + '.mgpk');
        load.catch(e => (musicPackLoads.delete(id), console.warn(e.message))); // (a failed load may be tried again later)
        musicPackLoads.set(id, load);
        started.push(load);
    }
    return started;
}

// song: a song object (from a song file's JSON)
// options:
//   context  an AudioContext to play through, instead of the player's own
//   destination  an audio node of that context to play into (a game's music bus, a
//            tool's analyser), instead of the speakers
//   mono     bake one channel (quicker; some platforms want it)
//   manual   do not bake on its own: the game calls music.bakeStep(ms) every frame
//   quick    bake the opening first and play that while the rest bakes (above)
//   quickBeat  with quick: a beat the preview must reach well past (where a play will start)
//   window   with quick and ending: the preview is a window from quickBeat (A WINDOW above); a number: its first piece so many seconds long (a change that
//            touches every track takes longer to go on from there)
//   silence  instruments left out of what is heard (bake.js SILENCE)
//   keepMix  keep the whole bake's mix before the master (music.mix, music.silence: bake.js KEEPMIX)
//   mix      a window's: an earlier load of this song (its mix and silence) to work from (bake.js A WINDOW FROM A MIX)
//   laid     {song, layout}: the song as songValidate and songLayout made it, if the caller has them (no need to again)
//   stems    a Map to keep each instrument's finished track in between bakes (bake.js, the
//            instrument cache, overnight 4): a change to one instrument renders only that one
//   renders  a Map to keep note renders in between bakes (bake.js), so a song changed a
//            little bakes quicker after the one before
//   hold     asked before each slice of the bake: true puts it off a moment (several songs baking, one before another: dj.js)
//   onpreview  called once, quick, when the preview is baked and can play
//   onready  called once, when the bake is done
//   onerror  called once if the bake fails part way (music.error holds why; nothing plays)
//   ending   play the song once through and ring out (bake.js AN ENDING), never round the
//            loop: music.ended says when it has finished (a page plays songUnroll's song so)
// Throws what songValidate throws when there is no song to play.
// THE VOICES (Pass 3): the sample packs registered when musicLoad is called are what this
// song renders with, its preview and its whole bake alike; a pack that arrives later is
// heard from the next musicLoad. music.voiceModes says, per instrument, what it renders with
// ('legacy', 'dsp' or 'sampled:<pack>...'), so a tool can show it.
function musicLoad(input, options = {})
{
    // the preview runs past quickBeat by as long as the whole bake should take (at the
    // rate bakes have gone lately), and a margin
    const validated = options.laid ? options.laid.song : songValidate(input), plan = options.laid ? options.laid.layout : songLayout(validated), seconds = plan.length/musicRate, loopSeconds = plan.loopStart/musicRate,
        ending = !!options.ending,
        // (a window: from the beat, if there is room for one before the end)
        windowFrom = Math.max(0, (options.quickBeat || 0)*plan.beatSamples/musicRate),
        windowed = !!options.quick && !!options.window && ending && windowFrom < seconds - 2,
        quickSeconds = windowed ? Math.min(seconds, windowFrom + (+options.window > 1 ? +options.window : musicWindowFirst.seconds)) : options.quick && !options.window ? (options.quickBeat || 0)*plan.beatSamples/musicRate +
            Math.min(24, Math.max(6, 3 + 2*musicBakeRate*seconds/1e3)) : 0,
        quick = windowed || quickSeconds > 0 && quickSeconds < seconds,
        renderCtx = musicRenderContext(),
        bakeOptions = { mono: options.mono, renders: options.renders, stems: options.stems, renderCtx, ending, silence: options.silence, keepMix: options.keepMix,
            laid: { song: validated, layout: plan } },
        windowOf = (at, warm) => windowed ? { from: Math.round(at*musicRate), warm, mix: options.mix } : {};
    let steps = musicBakeSteps(input, quick ? { ...bakeOptions, until: quickSeconds*musicRate, ...windowOf(windowFrom, musicWindowFirst.warm) } : bakeOptions);
    steps.next(); // the first slice validates, so a bad song throws here and now

    let context, gain, whole, opening, preview, voices = [], volume = 1, wanted = 0, from = 0,
        startTime = 0, started = 0, cancelled = 0,
        round = null, // an ending's loop to go round (music.around): { from, to } in seconds
        around = null, // it, for a play that goes round it (one started past its end goes on to the song's end)
        held = null, // a preview that runs out first: { at: the song second it fades out at, time: the context time it does }
        resuming = null, // a hold being left: { at, time (as held's), until: the context time the song resumes, a moment ahead }
        stall = 0, // seconds this play has waited, held, for the song (music.stalled)
        longer = false; // a second, longer preview is baking (a slow machine)
    const bakeStarted = performance.now();
    let putOff = 0; // ms the bake waited its turn (options.hold): no part of how fast it goes

    const music =
    {
        ready: false,
        error: undefined,
        preview: 0, // quick: seconds from the top that can play before the song is ready
        previewFrom: 0, // (a window: where the preview starts)
        samples: undefined, song: undefined, layout: undefined, notes: undefined,
        voiceModes: validated.instruments.map(i => instrumentVoiceMode(i, renderCtx)),

        // bake for up to `ms` milliseconds; returns ready
        bakeStep(ms = 4)
        {
            for (const end = performance.now() + ms; !music.ready && !cancelled && !music.error && performance.now() < end;)
            {
                let s;
                try
                {
                    s = steps.next();
                }
                catch (e)
                {
                    // a bake that fails stops here, once: it is never stepped again
                    failed(e);
                    break;
                }
                if (s.done)
                    longer ? previewedLonger(s.value) : quick && !preview ? previewed(s.value) : finish(s.value);
            }
            return music.ready;
        },

        // play from a beat of the song (the top by default); a song already playing
        // restarts. Before the bake is done, it starts when it is, or quick, at once on
        // the preview if that reaches the beat. other: a load of this song playing on this
        // context, to take over from where it is (FROM ANOTHER LOAD; the beat is then its), so many beats further on (shift: its sections have moved)
        play(beat = 0, other = null, shift = 0)
        {
            music.stop();
            wanted = 1;
            from = beat;
            if (other && other.playing && audio() && context.state == 'running' && (music.ready || preview))
            {
                buffered();
                const at = context.currentTime + musicLead;
                let offset = Math.max(0, other.timeAt(at) + shift*plan.beatSamples/musicRate);
                // (it goes round its loop if the other did, which may be past the loop's end for now: songTime)
                other.goesRound && (around = round);
                music.ready && (offset = wrapped(offset));
                from = offset*musicRate/plan.beatSamples;
                if (music.ready || canPreview())
                    return other.stop(musicFollowFade, at), follow(at, offsetOf(from));
            }
            other && other.stop();
            (music.ready || canPreview()) && start();
        },

        // (fade: over how long, in seconds; at: from when, a time of the context, now by default)
        stop(fade = .015, at)
        {
            wanted = started = 0;
            held = resuming = around = null;
            waitForContext(false);
            fadeOut(fade, at ?? (context && context.currentTime));
        },

        // give up a bake still in progress (the song is not wanted any more); a baked
        // song is only stopped. playOn: what is sounding plays on, only the bake is given up (a
        // preview or a window plays to its end and holds there, for another load to take over:
        // the bench's next mute, overnight 11's review)
        cancel(playOn = false)
        {
            playOn || music.stop();
            cancelled = 1;
        },

        // (from a play until a stop, sounding or waiting on a gesture; an ending's, until it ends)
        get playing() { return !!started && !music.ended; },
        // (overnight 24) an ending's song goes round its loop as it plays, for a tool where the loop is being chosen: [from, to] in beats, or null, and it goes
        // on to its end. Heard at once, and it may be moved while it plays. What rings at the loop's end is cut there (a bake round the loop, a file of it by
        // itself, carries it over: layout.js songLoopOnly)
        get around() { return round && [round.from, round.to].map(s => s*musicRate/plan.beatSamples); },
        set around(beats)
        {
            const next = beats && beats[1] > beats[0] ? { from: beats[0]*plan.beatSamples/musicRate, to: Math.min(seconds, beats[1]*plan.beatSamples/musicRate) } : null;
            if (!ending || (next && next.from + ' ' + next.to) == (round && round.from + ' ' + round.to))
                return;
            round = next;
            // (a play on the whole song goes on from where it is, on a voice that knows the loop; one on a preview, when the song takes over)
            if (started && music.ready)
            {
                buffered();
                const at = context.currentTime + musicLead, offset = songTime(at);
                fadeOut(musicFollowFade, at), follow(at, offset);
            }
            else if (started)
            {
                const t = songTime(context.currentTime);
                around && t >= around.to ? around = round : goRound(t); // (past the old loop's end for now, it goes round the new one too)
            }
        },

        // whether this play goes round its loop
        get goesRound() { return !!around; },

        // an ending played to its last sample
        get ended() { return ending && !around && !!started && music.ready && context.currentTime - startTime >= music.samples[0].length/musicRate; },

        get volume() { return volume; },
        set volume(v)
        {
            volume = Math.min(4, Math.max(0, +v || 0));
            gain && (gain.gain.value = volume);
        },

        // when what is baked of this play runs out and it goes silent (a preview's last bar line, a time of the context), if the
        // rest is never baked (a page playing one song after another goes on to the next: dj.js); undefined with the whole song baked
        get runsOutAt() { return started && held ? held.time : undefined; },

        // where the music is, in seconds from the song's top and in beats; 0 when stopped
        get time() { return started ? songTime(context.currentTime) : 0; },
        // where the music will be at a time of the context (a moment ahead), in seconds; 0 when stopped
        timeAt(when) { return started ? songTime(when) : 0; },
        // seconds this play has waited in silence, held at a preview's bar line for the song to bake (a
        // player timing the song by the clock adds them: dj.js)
        // (a resume is scheduled a moment ahead: stall counts to that moment, and until it comes the part still
        // to wait is taken off, so the stall never runs ahead of the clock)
        get stalled()
        {
            const now = context && context.currentTime;
            return stall + (started && held && now > held.time ? now - held.time : 0) -
                (started && resuming && now < resuming.until ? resuming.until - Math.max(now, resuming.time) : 0);
        },
        get position() { return music.time*musicRate/plan.beatSamples; },
    };

    // the song's time at a time of the context: after the end, round the loop
    const songTime = at =>
    {
        // (held at a preview's bar line: the time holds there until the song takes over, and, that scheduled
        // a moment ahead, until the moment it does (resuming): the time never runs backwards)
        const r = resuming && at < resuming.until ? resuming : null,
            t = r ? Math.max(0, r.at - Math.max(0, r.time - at)) : held && at >= held.time ? held.at : Math.max(0, at - startTime);
        // (a preview cannot go round a loop, as it may not hold the loop's start: it sounds on past the loop's end, and the time with it, until the whole song
        // takes over, in the loop, where it would be by then. The time alone went back at the loop's end)
        return ending ? music.ready ? wrapped(t) : t : t < seconds ? t : loopSeconds + (t - loopSeconds)%(seconds - loopSeconds);
    };
    // the loop a play goes round from a place on (seconds), and a place past its end, round it
    const goRound = at => around = round && at < round.to - .02 ? round : null;
    const wrapped = t => around && t >= around.to ? around.from + (t - around.from)%(around.to - around.from) : t;
    // where a play from a beat starts, in seconds, and whether the preview reaches it (an ending's whole song: up to its
    // ring-out's end, so a load taking over in the ring-out carries on there. Overnight 11's final review: it was the
    // song's end, the ring-out's start, and a mute clicked while it rang out played the ring-out again)
    const offsetOf = beat => Math.min(Math.max(0, beat*plan.beatSamples/musicRate || 0), (ending && music.ready ? music.samples[0].length/musicRate : seconds) - .001);
    const canPreview = () => !!preview && offsetOf(from) >= music.previewFrom && offsetOf(from) < music.preview - 1;

    const failed = e =>
    {
        music.error = e;
        options.onerror ? options.onerror(e) : console.warn(e); // (never lost without a word)
    };
    // what is baked taken up by the play there is; false if it cannot be (no memory for its sound): a failure too
    const takenUp = f =>
    {
        try
        {
            f();
            return true;
        }
        catch (e)
        {
            failed(e);
        }
        return false;
    };

    // the preview is baked: a play waiting starts on it, and the whole song bakes next; or, if
    // this machine is baking too slowly for the whole song to be ready before the preview runs
    // out, first a longer preview, sized from the rate the first was baked at so that it outlasts
    // the whole bake after it (each bake starts from the top: the cost of never going silent)
    const previewed = baked =>
    {
        preview = baked;
        music.previewFrom = windowed ? baked.from/musicRate : 0;
        music.preview = music.previewFrom + baked.samples[0].length/musicRate;
        const took = (performance.now() - bakeStarted - putOff)/1e3, rate = took/(music.preview - music.previewFrom); // (seconds of baking a second of song, now)
        // (a window's rate is no whole bake's: it reads every track from the cache, and is mostly warm-up. The
        // window plays on from where it starts as the clock goes, so it must last as long as the bakes after it
        // take, and a little)
        windowed || (musicBakeRate = (musicBakeRate + 1e3*rate)/2); // (for sizing the next song's preview)
        const bakeAll = 1.15*(windowed ? musicBakeRate/1e3 : rate)*seconds + 1,
            more = windowed ? Math.min(seconds, windowFrom + (took + bakeAll + 3)/(1 - Math.min(.85, 2*rate))) :
                rate < .85 ? (bakeAll + 3)/(1 - rate) : seconds;
        // (not manual: a game paces that bake by its frames, so the time it took says nothing of the machine; a
        // preview that runs out still holds at its last bar line)
        longer = !options.manual && (windowed ? more > music.preview + .5 : bakeAll > music.preview - 2 && more < seconds - 2);
        steps = musicBakeSteps(input, longer ? { ...bakeOptions, until: more*musicRate, ...windowOf(music.preview - 1) } : bakeOptions);
        options.onpreview && options.onpreview(music);
        takenUp(() => wanted && !started && canPreview() && start());
    };

    // the longer preview is baked: one playing takes it over where it is, and the whole song
    // bakes next
    const previewedLonger = baked =>
    {
        const was = music.preview;
        longer = false;
        preview = baked;
        opening = 0; // (its buffer is made anew)
        music.previewFrom = windowed ? baked.from/musicRate : 0;
        music.preview = music.previewFrom + baked.samples[0].length/musicRate;
        steps = musicBakeSteps(input, bakeOptions);
        takenUp(() => started ? handOver(was) : wanted && canPreview() && start());
    };

    // the whole song is baked: one playing on the preview hands over to it where it is
    const finish = baked =>
    {
        Object.assign(music, baked, { notes: baked.layout.notes, ready: true });
        musicBakeRate = (musicBakeRate + (performance.now() - bakeStarted - putOff)/seconds)/2;
        if (!takenUp(() => started ? handOver() : wanted && start()))
            return;
        preview = opening = 0; // (let go)
        options.onready && options.onready(music);
    };

    // an AudioBuffer of the song or the preview, made once
    const bufferOf = samples =>
    {
        const buffer = context.createBuffer(samples.length, samples[0].length, musicRate);
        samples.forEach((s, c) => buffer.getChannelData(c).set(s));
        return buffer;
    };

    // the buffer the next voice plays: made before a time is read to start it at (a whole song's takes a while to
    // fill, a tenth of a second or more on a loaded machine: started after it, the start time had passed, and the one
    // it took over from had already faded out at it, a moment's silence)
    // (a song going round a loop: a buffer of its own for that loop, the moment before the loop's end faded into the one before its start, so that what comes
    // round is in step with what it goes on to. Never the buffer being played: a browser may have taken a copy of it)
    const buffered = () =>
    {
        if (!music.ready)
            return opening ||= bufferOf(preview.samples);
        if (whole && seam == round)
            return whole;
        whole = bufferOf(music.samples), seam = round;
        if (round)
            for (let c = 0, n = Math.round(.012*musicRate), from = Math.round(round.from*musicRate), to = Math.round(round.to*musicRate); c < whole.numberOfChannels; ++c)
                for (let i = 0, d = whole.getChannelData(c); i < n; ++i)
                    d[to - n + i] = d[to - n + i]*(1 - (i + 1)/n) + (d[from - n + i] || 0)*(i + 1)/n;
        return whole;
    };
    let seam = null; // (the loop the whole song's buffer was made for)

    // a buffer playing from an offset, through a gain of its own for fading; the whole
    // song loops, the preview plays once
    const voice = (when, offset, level) =>
    {
        const source = context.createBufferSource(), fader = context.createGain();
        around && around == round || goRound(offset); // (one going round it already goes on doing so)
        if (music.ready)
        {
            source.buffer = buffered();
            source.loop = !ending || !!around;
            source.loopStart = around ? around.from : loopSeconds;
            source.loopEnd = around ? around.to : seconds;
        }
        else
        {
            source.buffer = buffered();
            offset -= music.previewFrom; // (a window's buffer starts where it does)
        }
        fader.gain.value = level;
        source.connect(fader);
        fader.connect(gain);
        source.start(when, offset);
        const v = { source, fader, level, ramps: [] };
        source.onended = () => voices = voices.filter(x => x != v);
        voices.push(v);
        return v;
    };
    // a voice's fader goes from one level (at t0) to another (at t1) in a straight line; kept, so the level it has at
    // any time is known without asking Web Audio (which reports only the level now)
    const ramp = (v, from, t0, to, t1) =>
    {
        v.fader.gain.setValueAtTime(from, t0);
        v.fader.gain.linearRampToValueAtTime(to, t1);
        v.ramps.push([from, t0, to, t1]);
    };
    const levelAt = (v, t) =>
    {
        let level = v.level;
        for (const [from, t0, to, t1] of [...v.ramps].sort((a, b) => a[1] - b[1]))
            t >= t1 ? level = to : t >= t0 && (level = from + (to - from)*(t - t0)/(t1 - t0));
        return level;
    };
    // (from the level it has then: a fade in or out under way at that moment goes on to it as it was, then falls from
    // there. Overnight 11's review: the level now was set at that time, a jump if a fade was under way then; and
    // cancelAndHoldAtTime, in Chrome, held nothing at a time ahead past the last ramp, so the fade out began at that
    // ramp's end, seconds early)
    const fadeOut = (time, at = context && context.currentTime) =>
    {
        for (const v of voices.splice(0))
        {
            const level = levelAt(v, at);
            v.fader.gain.cancelScheduledValues(at);
            // (a ramp under way then, cut there: it runs on to that level; else the level is set there)
            v.ramps.some(r => r[1] < at && at < r[3]) ? v.fader.gain.linearRampToValueAtTime(level, at) : v.fader.gain.setValueAtTime(level, at);
            v.fader.gain.linearRampToValueAtTime(0, at + time);
            v.ramps = [...v.ramps.filter(r => r[3] <= at), [level, at, 0, at + time]];
            v.source.stop(at + time);
        }
    };

    // start a play, on the song or the preview, if one is wanted and can, none is
    // sounding and the context is running
    const begin = () =>
    {
        context.state == 'running' && waitForContext(false);
        if (!wanted || started || context.state != 'running' || !music.ready && !canPreview())
            return;
        buffered();
        const offset = music.ready ? wrapped(offsetOf(from)) : offsetOf(from), at = context.currentTime;
        started = 1, stall = 0, resuming = null;
        startTime = at - offset;
        const v = voice(at, offset, 1);
        music.ready || holdAtEnd(v, at, offset);
    };

    // a preview playing: if the whole song is not ready by then, it fades out at its last bar
    // line (handOver resumes the song from there)
    const holdAtEnd = (v, when, offset) =>
    {
        const bar = plan.stepSamples*plan.barSteps/musicRate, end = music.preview - .3;
        let at = windowed ? end : Math.floor(end/bar)*bar;
        at <= offset + .5 && (at = end); // (no bar line left in the preview: its end)
        const time = when + at - offset;
        held = { at, time };
        ramp(v, 1, Math.max(when, time - .04), 0, time);
    };

    // the whole song (or a longer preview) takes over from the preview where it is: scheduled a
    // moment ahead, so the two are in step to the sample, and crossfaded (was: the length of the
    // preview playing)
    const handOver = (was = music.preview) =>
    {
        // (a moment ahead; a window that starts later than that, where it starts, if the one playing is not held by then)
        buffered();
        let at = context.currentTime + .05;
        music.ready || held && at >= held.time || (at = Math.max(at, startTime + music.previewFrom + .01));
        // the preview ran out and faded at a bar line: the song picks up from that bar
        if (held && at >= held.time)
        {
            const from = music.ready ? wrapped(held.at) : held.at;
            stall += at - held.time; // (counted to the resume moment: music.stalled takes off what is still to come)
            resuming = { at: from, time: held.time, until: at };
            fadeOut(.015, at);
            startTime = at - from;
            const v = voice(at, from, 1);
            held = null;
            music.ready || holdAtEnd(v, at, from);
            return;
        }
        held = null;
        const fade = .3, running = at - startTime < was - fade;
        fadeOut(running ? fade : .015, at);
        const offset = songTime(at), v = voice(at, offset, running ? 0 : 1);
        music.ready || holdAtEnd(v, at, offset);
        if (running)
        {
            ramp(v, 0, at, 1, at + fade);
        }
    };

    // a play taking over from another load at a time of the context (at), from a place (offset, seconds), fading in
    // as that one fades out (FROM ANOTHER LOAD)
    const follow = (at, offset) =>
    {
        started = 1, stall = 0;
        startTime = at - offset;
        const v = voice(at, offset, 0);
        ramp(v, 0, at, 1, at + musicFollowFade);
        music.ready || holdAtEnd(v, at, offset);
    };

    const unlock = () => context.resume().then(begin, () => {}); // (a refused resume waits for the next gesture)

    // a play on a context not running yet waits for a gesture, or for whatever else sets it running; and lets go of the
    // page's clicks and keys as soon as it runs, or the play is stopped (left behind, they answered a key long after:
    // the one that paused the page's context set it running again)
    let waiting = false;
    const waitForContext = on =>
    {
        if (on == waiting)
            return;
        waiting = on;
        for (const e of ['pointerdown', 'keydown'])
            on ? addEventListener(e, unlock) : removeEventListener(e, unlock);
        on ? context.addEventListener('statechange', begin) : context.removeEventListener('statechange', begin);
    };

    // the audio objects, made once (true)
    const audio = () =>
    {
        if (!gain)
        {
            context = options.context || (musicContext ||= new AudioContext);
            gain = context.createGain(); // createGain is more widely supported than the GainNode constructor
            gain.gain.value = volume;
            gain.connect(options.destination || context.destination);
        }
        return true;
    };

    // the first start makes the audio objects; a suspended context waits for a gesture
    const start = () =>
    {
        audio();
        if (context.state == 'running')
            begin();
        else
        {
            waitForContext(true);
            unlock();
        }
    };

    // bake on our own: a slice at a time, handing the thread back between slices (a
    // MessageChannel message is not throttled the way a zero-delay setTimeout is)
    if (!options.manual)
    {
        const channel = typeof MessageChannel == 'function' && new MessageChannel,
            next = () => channel ? channel.port2.postMessage(0) : setTimeout(run, 0),
            // (a window in longer slices, the first longest: heard sooner, while the page draws a few frames late)
            wait = (from = performance.now()) => setTimeout(() => (putOff += performance.now() - from, run()), 20),
            run = () => !cancelled && options.hold && options.hold() ? wait() : music.bakeStep(windowed && !preview ? 100 : windowed && longer ? 25 : 8) || cancelled || music.error ? channel && channel.port1.close() : next();
        channel && (channel.port1.onmessage = run);
        next();
    }

    return music;
}
