'use strict';
// Overnight 5: voices and writing that do not clash (docs/plan-overnight-5.md, tasks 3-6).
const test = require('node:test'), assert = require('node:assert');
const { framePeaks } = require('../tools/roughness.js');
const { loadPlayer } = require('./load.js');
const P = loadPlayer(['instrumentRenderSteps', 'songValidate', 'musicRenderContext', 'synthHz']);
const rate = 44100;
const run = gen => { let x; do x = gen.next(); while (!x.done); return x.value; };
const voice = (type, knobs) => P.songValidate({ v: 1, instruments: [{ type, knobs, voiceRev: 2 }], patterns: [{ inst: 0 }], sections: [{ bars: 1 }] }).instruments[0];
const render = (type, knobs, pitch, seconds = 1, vel = 3) => run(P.instrumentRenderSteps(voice(type, knobs), pitch, seconds, vel, P.musicRenderContext()));

// the peaks of a sound's 16384 samples from 100 ms (its ring, past the strike, whose fast-falling
// modulation smears every partial for a moment), above `db` below the largest
const spectrumPeaks = (x, db) =>
{
    const peaks = framePeaks(x, Math.round(.1*rate), rate), top = Math.max(...peaks.map(p => p.a));
    return peaks.filter(p => p.a >= top*10**(db/20)).map(p => p.f);
};

test('every bell partial is harmonic, at every tone', () =>
{
    // (with the shimmer off: the shimmer is a detuned second bell, a chorus, whose beating moves a
    // single frame's peaks; within .2% of the partial's own frequency, under 3.5 cents)

    for (const tone of [0, .2, .36, .5, .69, .85, 1])
        for (const pitch of [-12, 0, 12])
        {
            const f0 = P.synthHz(pitch);
            for (const f of spectrumPeaks(render('bell', [tone, .5, 0], pitch), -40))
                assert.ok(Math.abs(f/(f0*Math.max(1, Math.round(f/f0))) - 1) < .002, `tone ${tone} pitch ${pitch}: a partial at ${(f/f0).toFixed(3)} times the fundamental`);
        }
});

// the chip (overnight 5). Its pitch was always right (by zero crossings, within 0.5 cents at every
// crush: an autocorrelation reading of up to 33 cents off was the stair-stepped wave fooling it);
// what the crush's fixed 2-9 sample hold did was jitter the pulse's edges, folding its harmonics
// into 10-15 inharmonic partials at -20 to -28 dB (2.35, 5.53, 6.53 times the note). The hold is
// now locked to the phase.
// frequency from rising zero crossings (linear interpolation), first to last, over [a, b)
const crossingHz = (x, a, b) =>
{
    let first = -1, last = -1, n = 0;
    for (let i = a + 1; i < b; ++i)
        if (x[i - 1] < 0 && x[i] >= 0) { const t = i - 1 + x[i - 1]/(x[i - 1] - x[i]); first < 0 ? first = t : (last = t, ++n); }
    return n/(last - first)*rate;
};
test('chip is in tune at every crush the styles draw', () =>
{
    // (before its vibrato starts, at 0.18 s)
    for (const crush of [0, .07, .12, .15, .25])
        for (const pitch of [-24, -12, 0, 12, 19, 24, 31, 36])
        {
            const hz = P.synthHz(pitch), cents = 1200*Math.log2(crossingHz(render('chip', [.5, crush, .3], pitch, 1.2), .02*rate, .17*rate)/hz);
            assert.ok(Math.abs(cents) <= 3, `crush ${crush} pitch ${pitch}: ${cents.toFixed(1)} cents`);
        }
});
test('the crushed chip adds no inharmonic partials', () =>
{
    // (above the fundamental; -26 dB of the largest; 2.5% of a harmonic, as the vibrato (0.5%, from
    // 0.18 s, inside the frame) smears and shifts a harmonic's peak by up to 1.5%: the aliases
    // the old hold made sat 15% or more from any harmonic)
    for (const crush of [.07, .12, .15, .25])
        for (const pitch of [0, 12, 24, 31, 36])
        {
            const f0 = P.synthHz(pitch), peaks = framePeaks(render('chip', [.5, crush, .3], pitch, 1.2), 1000, rate), top = Math.max(...peaks.map(p => p.a));
            const off = peaks.filter(p => p.f > 1.5*f0 && p.a > top*10**(-26/20) && Math.abs(p.f/(f0*Math.round(p.f/f0)) - 1) > .025);
            assert.deepStrictEqual(off.map(p => +(p.f/f0).toFixed(2)), [], `crush ${crush} pitch ${pitch}`);
        }
});

// ---- a plucked or struck voice is muted where the chord changes (overnight 5, task 5) ----
const B = require('./load.js').loadAll(['musicBake', 'songValidate']);
const BAR = 2*rate; // (120 bpm, 4/4)
const pluckSong = (chords, step, more = {}) => ({ v: 1, bpm: 120, instruments: [{ type: 'pluck', knobs: [.5, .95, .5], vol: 1, reverb: 0, echo: 0, ...more }],
    patterns: [{ inst: 0, notes: [[step, 0, 4, 1]] }], sections: [{ bars: 2, chords, patterns: [0] }], master: { reverb: 0 } });
const levelDb = (x, a, b) => { let p = 0, q = 0; for (let i = a; i < b; ++i) p = Math.max(p, Math.abs(x[i] || 0)); for (const v of x) q = Math.max(q, Math.abs(v)); return 20*Math.log10(p/q + 1e-12); };
const pluckOut = (chords, step) => B.musicBake(pluckSong(chords, step), { ending: true }).samples[0];
test('a pluck held across a chord change is silent from 250 ms after it', () =>
{
    // (a low note that would ring about 3 s, struck at 1.5 s; the chord changes at 2 s)
    const x = pluckOut([0, 3], 12);
    assert.ok(levelDb(x, BAR + .25*rate, BAR + .6*rate) < -60, `${levelDb(x, BAR + .25*rate, BAR + .6*rate).toFixed(1)} dB`);
});
test('a pluck inside one chord rings on', () =>
{
    const x = pluckOut([0, 0], 12);
    assert.ok(levelDb(x, BAR + .25*rate, BAR + .6*rate) > -40, `${levelDb(x, BAR + .25*rate, BAR + .6*rate).toFixed(1)} dB`);
});
test('a pickup, struck less than half a beat before the change, is not muted there', () =>
{
    // (step 15: an eighth... a sixteenth before the bar line, ringing into the new chord)
    const x = pluckOut([0, 3], 15);
    assert.ok(levelDb(x, BAR + .25*rate, BAR + .6*rate) > -40, `${levelDb(x, BAR + .25*rate, BAR + .6*rate).toFixed(1)} dB`);
});

// ---- a mallet damped in a run (overnight 11, dnb #1 review) ----
// (vibes, marimba and kalimba ring to the chord change, but a player damps a note where his next strike is a second
// from it: a run's passing tones are heard, not smeared. With no pack loaded a mallet plays its bell fallback)
const level = (x, hz, a, b) =>
{
    // (one frequency's amplitude over [a, b), Hann-windowed)
    let re = 0, im = 0;
    for (let i = a; i < b; ++i) { const w = .5 - .5*Math.cos(2*Math.PI*(i - a)/(b - a)), t = 2*Math.PI*hz*i/rate; re += x[i]*w*Math.cos(t), im += x[i]*w*Math.sin(t); }
    return Math.hypot(re, im);
};
const malletPair = (type, second) =>
{
    // (one chord, so no chord change mutes either note; the second struck 1 s after the first)
    const song = { v: 1, bpm: 120, scale: [0, 2, 4, 5, 7, 9, 11], instruments: [{ type, knobs: [.5, .95, 0], vol: 1, reverb: 0, echo: 0 }],
        patterns: [{ inst: 0, notes: [[0, 0, 2, 1], [8, second, 2, 1]] }], sections: [{ bars: 1, chords: [0], patterns: [0] }], master: { reverb: 0 } };
    const r = B.musicBake(song, { ending: true }), [a, b] = r.layout.notes.slice().sort((x, y) => x.time - y.time), x = r.samples[0];
    const from = b.time + Math.round(.2*rate), to = b.time + Math.round(.6*rate);
    // (the first note's fundamental against the second's, after the second is struck)
    return 20*Math.log10(level(x, P.synthHz(a.pitch), from, to)/level(x, P.synthHz(b.pitch), from, to));
};
test('a mallet note is damped where its voice next strikes a second away, and rings on under a fifth', () =>
{
    for (const type of ['vibes', 'marimba', 'kalimba'])
    {
        const step = malletPair(type, 1), fifth = malletPair(type, 4);
        assert.ok(step < fifth - 20, `${type}: the first note ${step.toFixed(1)} dB under a step, ${fifth.toFixed(1)} dB under a fifth`);
    }
});

// ---- voicings without semitone clusters (overnight 5, task 6) ----
const G = require('./load.js').loadAll(['generate', 'songValidate', 'songLayout', 'blockChordTones', 'musicScales', 'arrangeLast']);
const { seeded } = require('./load.js');
const semisOf = (scale, d) => scale[((d % scale.length) + scale.length) % scale.length] + 12*Math.floor(d/scale.length);
test('sus never stacks a semitone, in any scale on any root', () =>
{
    for (const [name, scale] of Object.entries(G.musicScales))
        for (let root = 0; root < scale.length; ++root)
        {
            const tones = G.blockChordTones('sus', root, scale).map(d => semisOf(scale, d));
            for (let i = 0; i < tones.length; ++i)
                for (let j = i + 1; j < tones.length; ++j)
                    assert.ok(![1, 11].includes(((tones[j] - tones[i]) % 12 + 12) % 12), `${name} on degree ${root}: ${tones}`);
        }
});
test('sustained chords keep seconds out of the low middle', () =>
{
    // (no two notes of a held chord on a sustained voice a semitone or a tone apart below C4)
    const sustained = ['spad', 'strings', 'brass'];
    for (const style of ['synthwave'])
        for (let k = 0; k < 40; ++k)
        {
            const v = G.songValidate(G.generate(style, {}, seeded(1001 + k))), inst = v.instruments[6];
            if (!inst || !sustained.includes(inst.type)) continue;
            const at = new Map;
            for (const n of G.songLayout(v).notes.filter(n => n.inst == 6))
                (at.get(n.time) || at.set(n.time, []).get(n.time)).push(Math.round(n.pitch));
            for (const [t, ps] of at)
            {
                ps.sort((a, b) => a - b);
                for (let i = 1; i < ps.length; ++i)
                    assert.ok(!(ps[i] - ps[i - 1] <= 2 && ps[i - 1] < 3), `${style} ${1001 + k} (${inst.type}): ${ps.join(',')} (semitones from A3) at ${t}`);
            }
        }
});

// (the final review: the loop's wrap is a chord change only where the song loops; a 2-bar pattern,
// the note at step 28 of 32)
const lastPluck = chords => ({ ...pluckSong(chords, 0), patterns: [{ inst: 0, bars: 2, notes: [[28, 0, 4, 1]] }] });

test('a pluck struck into an exported song\'s last bar rings out: the wrap is no chord change in an ending', () =>
{
    // (2 bars, chords 0 then 3, the loop's first chord 0: a wrap change; the note at step 28)
    const x = B.musicBake(lastPluck([0, 3]), { ending: true }).samples[0];
    assert.ok(levelDb(x, 2*BAR + .25*rate, 2*BAR + .6*rate) > -40, `${levelDb(x, 2*BAR + .25*rate, 2*BAR + .6*rate).toFixed(1)} dB after the end`);
});
test('in a looping bake the same pluck is muted at the wrap', () =>
{
    const looped = B.musicBake(lastPluck([0, 3]), {}).samples[0], ended = B.musicBake(lastPluck([0, 0]), {}).samples[0];
    // (the tail folds onto the loop's start: muted, the start is quieter than with no change at the wrap)
    assert.ok(levelDb(looped, .25*rate, .6*rate) < levelDb(ended, .25*rate, .6*rate) - 6, `${levelDb(looped, .25*rate, .6*rate).toFixed(1)} against ${levelDb(ended, .25*rate, .6*rate).toFixed(1)} dB`);
});

test('a chip crushed hard on a high note still sounds (the final review: one hold a cycle never updated)', () =>
{
    // (the held note's level, 0.1 to 0.4 s: the first sample's step decays through the DC filter)
    const rms = x => { let e = 0; for (let i = Math.round(.1*rate); i < Math.round(.4*rate); ++i) e += x[i]*x[i]; return Math.sqrt(e/(.3*rate)); };
    for (const [crush, pitch] of [[1, 48], [.6, 55], [1, 36]])
        assert.ok(rms(render('chip', [.5, crush, .3], pitch, .5)) > .5*rms(render('chip', [.5, 0, .3], pitch, .5)), `crush ${crush} pitch ${pitch}`);
});
