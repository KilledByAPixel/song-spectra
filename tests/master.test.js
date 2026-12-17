'use strict';
// Overnight 4, workstream 1: the master bus (effects.js effectMasterSteps; since overnight 10 every song's, in its fourth revision).
// Short synthetic fixtures; the tolerances are fixed here before the code was tuned.
const test = require('node:test'), assert = require('node:assert');
const { loadPlayer } = require('./load.js');
const P = loadPlayer(['effectMasterSteps', 'effectRun', 'effectMasterGain', 'effectLimitCeiling', 'musicRate']);
const R = P.musicRate, G = P.effectMasterGain, ceiling = P.effectLimitCeiling;
const master = (l, r, ...a) => P.effectRun(P.effectMasterSteps(l, r, ...a));
const fill = (n, f) => Float32Array.from({ length: n }, (_, i) => f(i));
const rms = (x, from = 0, to = x.length) => { let e = 0; for (let i = from; i < to; ++i) e += x[i]*x[i]; return Math.sqrt(e/(to - from)); };

test('the limiter: a full-scale square never passes the ceiling, with or without glue', () =>
{
    for (const glue of [0, .5, 1])
    {
        const n = R, sq = i => (Math.floor(i/50)%2 ? 1 : -1)*(i > R/4 ? 1 : .05);
        const l = fill(n, sq), r = fill(n, i => -sq(i));
        master(l, r, 0, glue);
        const peak = Math.max(l.reduce((p, v) => Math.max(p, Math.abs(v)), 0), r.reduce((p, v) => Math.max(p, Math.abs(v)), 0));
        assert.ok(peak <= ceiling + 1e-6, `glue ${glue}: peak ${peak}`);
        assert.ok(peak > .8*ceiling, `glue ${glue}: limited too far (${peak})`);
    }
});

// (overnight 10: centred, since the bus makes the sides' bass mono: master9.test.js has the width)
test('a quiet centred signal passes untouched but for the fixed gain (no glue, no drive, no EQ)', () =>
{
    const n = R/2, x = i => .01*Math.sin(i*.05), l = fill(n, x), r = fill(n, x);
    master(l, r);
    for (let i = 0; i < n; ++i)
    {
        assert.ok(Math.abs(l[i] - Math.fround(x(i))*G) < 1e-6);
        assert.ok(Math.abs(r[i] - Math.fround(x(i))*G) < 1e-6);
    }
});

test('the limiter\'s gain moves smoothly: no click where it takes hold or lets go', () =>
{
    // a DC level well under the ceiling, a loud stretch, then the low level again: the
    // output over the input is the gain, which ramps over the lookahead and releases slowly
    const n = R, lo = .2/G, hi = 3/G, at = i => i >= R/4 && i < R/2 ? hi : lo;
    const l = fill(n, at), r = fill(n, at);
    master(l, r);
    let worst = 0;
    for (let i = 1; i < n; ++i)
        if (at(i) == at(i - 1))
            worst = Math.max(worst, Math.abs(l[i]/(at(i)*G) - l[i - 1]/(at(i - 1)*G)));
    assert.ok(worst < .01, 'largest gain step ' + worst);
    assert.ok(l.reduce((p, v) => Math.max(p, v), 0) <= ceiling + 1e-6);
});

test('the compressor: a steady tone at the target level keeps its level; a louder one is held down', () =>
{
    const n = 2*R, tone = (level, i) => level*Math.SQRT2*Math.sin(2*Math.PI*220*i/R);
    const target = 10**(-17/20)/G;
    const out = level => { const l = fill(n, i => tone(level, i)), r = fill(n, i => tone(level, i)); master(l, r, 0, 1); return rms(l, R, n); };
    const at = 20*Math.log10(out(target)/(target*G)), loud = 20*Math.log10(out(4*target)/(4*target*G));
    assert.ok(Math.abs(at) < 1, 'at the target: ' + at.toFixed(2) + ' dB');
    assert.ok(loud < -3, '12 dB over: only ' + loud.toFixed(2) + ' dB of reduction');
});

test('a preview is its song\'s opening, sample for sample (the lookahead rendered past its end)', () =>
{
    const L = Math.round(.003*R), n = 2*R, m = Math.round(.7*R);
    const x = i => .6/G*Math.sin(i*.031)*(1 + Math.sin(i*.0007)) + (i%9000 < 40 ? 1.5/G : 0);
    for (const [drive, glue] of [[0, 0], [.3, .7]])
    {
        const wl = fill(n, x), wr = fill(n, i => x(i + 17));
        const pl = fill(m + L, x), pr = fill(m + L, i => x(i + 17));
        master(wl, wr, drive, glue, -2), master(pl, pr, drive, glue, -2);
        for (let i = 0; i < m; ++i)
            assert.ok(pl[i] === wl[i] && pr[i] === wr[i], `drive ${drive} glue ${glue}: differs at ${i}`);
    }
});

// THE PREVIEW CONTRACT, strengthened (docs/plan-overnight-4.md): with nothing measured over
// the whole song, a preview is its song's opening sample for sample, in every style.
test('every style: a preview is the exported song\'s opening, sample for sample', () =>
{
    const { loadAll, seeded } = require('./load.js');
    const Q = loadAll(['generate', 'musicBake', 'musicRate']);
    for (const style of ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'techno', 'piano', 'house', 'jazzhop'])
    {
        const song = Q.generate(style, {}, seeded(7)), until = 4*Q.musicRate;
        assert.strictEqual(song.master.mixRev, 4, style + ' is on the master bus');
        const whole = Q.musicBake(song, { ending: true }), preview = Q.musicBake(song, { until });
        assert.strictEqual(preview.samples[0].length, until);
        assert.strictEqual(preview.gain, whole.gain, style + ': one fixed gain');
        // (exact but for float rounding: a held note the preview cuts at its end renders as a
        // shorter note, rounding a hair differently before the cut; -120 dB, written before use)
        let worst = 0;
        for (let c = 0; c < 2; ++c)
            for (let i = 0; i < until; ++i)
                worst = Math.max(worst, Math.abs(preview.samples[c][i] - whole.samples[c][i]));
        assert.ok(worst < 1e-6, `${style}: the preview differs by ${worst}`);
    }
});
