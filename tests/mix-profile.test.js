'use strict';

// The mix profiler (tools/judge/mix-profile.js): first that it catches faults
// injected into a synthetic reference, then that its harshness measure agrees
// with the user's own instrument ratings (renders/instruments, if rendered).

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const MP = require('../tools/judge/mix-profile.js');

const SR = 44100, SECONDS = 8, N = SR*SECONDS;
const ROOT = path.join(__dirname, '..');

// a seeded random, so every run hears the same noise
function rng(seed)
{
    let s = seed >>> 0;
    return () => { s = (s*1664525 + 1013904223) >>> 0; return s/4294967296*2 - 1; };
}

// pink-ish noise (Paul Kellet's economy filter)
function pink(seed)
{
    const r = rng(seed), out = new Float32Array(N);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < N; ++i)
    {
        const w = r();
        b0 = 0.99765*b0 + w*0.0990460;
        b1 = 0.96300*b1 + w*0.2965164;
        b2 = 0.57000*b2 + w*1.0526913;
        out[i] = (b0 + b1 + b2 + w*0.1848)*0.05;
    }
    return out;
}

// an RBJ biquad, run in place on a copy
function biquad(x, kind, f0, gainDb, q = 0.9)
{
    const A = Math.pow(10, gainDb/40), w = 2*Math.PI*f0/SR, cs = Math.cos(w), sn = Math.sin(w),
        alpha = sn/(2*q);
    let b0, b1, b2, a0, a1, a2;
    if (kind == 'peak')
    {
        b0 = 1 + alpha*A; b1 = -2*cs; b2 = 1 - alpha*A;
        a0 = 1 + alpha/A; a1 = -2*cs; a2 = 1 - alpha/A;
    }
    else if (kind == 'lowshelf')
    {
        const s = 2*Math.sqrt(A)*alpha;
        b0 = A*((A + 1) - (A - 1)*cs + s); b1 = 2*A*((A - 1) - (A + 1)*cs); b2 = A*((A + 1) - (A - 1)*cs - s);
        a0 = (A + 1) + (A - 1)*cs + s; a1 = -2*((A - 1) + (A + 1)*cs); a2 = (A + 1) + (A - 1)*cs - s;
    }
    else // lowpass
    {
        b0 = (1 - cs)/2; b1 = 1 - cs; b2 = (1 - cs)/2;
        a0 = 1 + alpha; a1 = -2*cs; a2 = 1 - alpha;
    }
    const y = new Float32Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; ++i)
    {
        const v = (b0*x[i] + b1*x1 + b2*x2 - a1*y1 - a2*y2)/a0;
        x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
    }
    return y;
}

// the clean reference: pink noise (wider above 300 Hz) and a few tones, low end in mono
function reference()
{
    const common = pink(1), sideL = pink(2), sideR = pink(3), L = new Float32Array(N), R = new Float32Array(N);
    for (let i = 0; i < N; ++i)
    {
        const t = i/SR;
        let tone = 0;
        for (const [f, a] of [[55, 0.12], [110, 0.08], [220, 0.05], [440, 0.04], [880, 0.03], [1760, 0.015]])
            tone += a*Math.sin(2*Math.PI*f*t);
        L[i] = common[i] + tone;
        R[i] = common[i] + tone;
    }
    // stereo width above 300 Hz only: high-passed independent noise, a little
    const lowL = biquad(biquad(sideL, 'lowpass', 300, 0, 0.7), 'lowpass', 300, 0, 0.7),
        lowR = biquad(biquad(sideR, 'lowpass', 300, 0, 0.7), 'lowpass', 300, 0, 0.7);
    const hl = sideL.map((v, i) => v - lowL[i]), hr = sideR.map((v, i) => v - lowR[i]);
    for (let i = 0; i < N; ++i) { L[i] += 0.3*hl[i]; R[i] += 0.3*hr[i]; }
    return [L, R];
}

const both = (chs, f) => chs.map(f);
const db = v => 10*Math.log10(v);
const lowShare = p => db(Math.pow(10, p.bands.sub/10) + Math.pow(10, p.bands.bass/10));

test('mix profile catches injected faults', ctx =>
{
    const ref = reference(), base = MP.profile(ref, SR);

    const harsh = MP.profile(both(ref, c => biquad(c, 'peak', 4000, 6, 1)), SR);
    assert.ok(harsh.harshPresence - base.harshPresence >= 3,
        `+6 dB at 4 kHz: presence harshness ${base.harshPresence.toFixed(2)} -> ${harsh.harshPresence.toFixed(2)}`);

    const mud = MP.profile(both(ref, c => biquad(c, 'peak', 250, 6, 1)), SR);
    assert.ok(mud.mud - base.mud >= 1.5, `+6 dB at 250 Hz: mud ${base.mud.toFixed(2)} -> ${mud.mud.toFixed(2)}`);

    const peak = Math.max(...ref.map(c => c.reduce((m, v) => Math.max(m, Math.abs(v)), 0))), t = 0.25*peak;
    const clipped = MP.profile(both(ref, c => c.map(v => Math.max(-t, Math.min(t, v)))), SR);
    assert.ok(base.crest - clipped.crest >= 3, `clipping: crest ${base.crest.toFixed(2)} -> ${clipped.crest.toFixed(2)}`);

    const r1 = rng(7), r2 = rng(8), nl = new Float32Array(N), nr = new Float32Array(N);
    for (let i = 0; i < N; ++i) { nl[i] = r1(); nr[i] = r2(); }
    const lowL = biquad(biquad(nl, 'lowpass', 90, 0, 0.7), 'lowpass', 90, 0, 0.7),
        lowR = biquad(biquad(nr, 'lowpass', 90, 0, 0.7), 'lowpass', 90, 0, 0.7);
    const wide = MP.profile([ref[0].map((v, i) => v + 6*lowL[i]), ref[1].map((v, i) => v + 6*lowR[i])], SR);
    assert.ok(base.corrLow >= 0.95, `the reference's low end is mono: ${base.corrLow}`);
    assert.ok(wide.corrLow < 0.5, `decorrelated lows: sub correlation ${wide.corrLow}`);

    const thin = MP.profile(both(ref, c => biquad(c, 'lowshelf', 120, -8, 0.7)), SR);
    assert.ok(lowShare(base) - lowShare(thin) >= 3,
        `-8 dB shelf below 120 Hz: sub+bass share ${lowShare(base).toFixed(2)} -> ${lowShare(thin).toFixed(2)}`);
    ctx.diagnostic(`harshPresence +${(harsh.harshPresence - base.harshPresence).toFixed(2)} dB, ` +
        `mud +${(mud.mud - base.mud).toFixed(2)} dB, crest -${(base.crest - clipped.crest).toFixed(2)} dB, ` +
        `corrLow ${base.corrLow.toFixed(3)} -> ${wide.corrLow.toFixed(3)}, ` +
        `sub+bass -${(lowShare(base) - lowShare(thin)).toFixed(2)} dB`);
});

test('loudness: known BS.1770 readings for 1 kHz sines', () =>
{
    // a 0 dBFS 1 kHz sine in one channel reads -3.01 LUFS; at -20 dB RMS in both channels, -16.99
    const mono = MP.profile([new Float32Array(N).map((_, i) => Math.sin(2*Math.PI*1000*i/SR))], SR);
    assert.ok(Math.abs(mono.lufs - -3.01) < 0.1, `0 dBFS 1 kHz sine, one channel: ${mono.lufs}`);
    const a = 0.1*Math.SQRT2, s = new Float32Array(N).map((_, i) => a*Math.sin(2*Math.PI*1000*i/SR));
    const st = MP.profile([s, s], SR);
    assert.ok(Math.abs(st.lufs - -16.99) < 0.1, `stereo -20 dB RMS: ${st.lufs}`);
    assert.ok(st.lra < 0.5, `a steady tone has no loudness range: ${st.lra}`);
});

test('a WAV round-trips through the reader', () =>
{
    const { wavBytes } = require('../src/wav.js');
    const s = new Float32Array(1000).map((_, i) => Math.sin(i/10)*0.5);
    const file = path.join(require('os').tmpdir(), 'mix-profile-test.wav');
    fs.writeFileSync(file, wavBytes([s, s], SR));
    const w = MP.readWav(file);
    fs.unlinkSync(file);
    assert.strictEqual(w.sampleRate, SR);
    assert.strictEqual(w.channels.length, 2);
    assert.ok(Math.abs(w.channels[1][37] - s[37]) < 1e-4);
});

const INDEX = path.join(ROOT, 'renders', 'instruments', 'index.html');

test('harshness agrees with the user\'s instrument ratings', { skip: fs.existsSync(INDEX) ? false :
    'renders/instruments/index.html is absent (renders/ is git-ignored): render the instrument audition first' }, ctx =>
{
    const cal = MP.calibrate();
    ctx.diagnostic(`${MP.HARSH_RULE.name}: AUC ${cal.rule.auc.toFixed(3)} (${cal.harsh.length} harsh vs ` +
        `${cal.good.length} good melodic rows), ${cal.ruleNoBass.auc.toFixed(3)} against the good rows that are not bass; ` +
        `threshold accuracy ${cal.rule.accuracy.toFixed(2)} in-sample, ${cal.rule.looAccuracy.toFixed(2)} leave-one-out`);
    assert.ok(cal.harsh.length >= 8, `harsh rows found: ${cal.harsh.length}`);
    assert.ok(cal.good.length >= 15, `good melodic rows found: ${cal.good.length}`);
    // the fixed, documented rule (MP.HARSH_RULE) must keep at least the AUC it had when it
    // was chosen; this is a regression floor, set from the measured number, not a target
    assert.ok(cal.rule.auc >= MP.HARSH_RULE.aucFloor,
        `${MP.HARSH_RULE.name}: AUC ${cal.rule.auc.toFixed(3)} below the floor ${MP.HARSH_RULE.aucFloor}`);
    // and against the melodic good rows that are not bass (the harder comparison)
    assert.ok(cal.ruleNoBass.auc >= MP.HARSH_RULE.aucFloorNoBass,
        `${MP.HARSH_RULE.name} vs non-bass good: AUC ${cal.ruleNoBass.auc.toFixed(3)} below ${MP.HARSH_RULE.aucFloorNoBass}`);
});
