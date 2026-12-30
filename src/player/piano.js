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
