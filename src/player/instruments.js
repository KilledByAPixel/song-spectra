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
