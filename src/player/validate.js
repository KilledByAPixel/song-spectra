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
