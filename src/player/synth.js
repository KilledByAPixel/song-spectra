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
