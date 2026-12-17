'use strict';
// THE FOURTH REVISION of the master bus (master.mixRev = 4, overnight 9): the compressor listens
// above the bass, the bass is mono, a three-band EQ for the tilt, a soft clip before the limiter,
// and a reverb pre-delay. (Overnight 10: every song's master; the third revision is gone.)
const test = require('node:test'), assert = require('node:assert');
const { loadPlayer, loadAll, seeded } = require('./load.js');
const P = loadPlayer(['effectMasterSteps', 'effectRun', 'effectMasterGain', 'effectLimitCeiling', 'musicRate']);
const R = P.musicRate, G = P.effectMasterGain, ceiling = P.effectLimitCeiling;
const master = (l, r, ...a) => P.effectRun(P.effectMasterSteps(l, r, ...a));
const fill = (n, f) => Float32Array.from({ length: n }, (_, i) => f(i));
const rev4 = (o = {}) => o; // (the bus's options: the EQ)
// the level of one frequency over a window (a single-bin DFT, Hann-windowed), in dB
function level(x, hz, from, to)
{
    from = Math.round(from), to = Math.round(to);
    let re = 0, im = 0, w = 0;
    for (let i = from; i < to; ++i)
    {
        const h = .5 - .5*Math.cos(2*Math.PI*(i - from)/(to - from)), a = 2*Math.PI*hz*i/R;
        re += x[i]*h*Math.cos(a), im += x[i]*h*Math.sin(a), w += h;
    }
    return 20*Math.log10(2*Math.hypot(re, im)/w + 1e-12);
}

test('the compressor listens above the bass: a kick\'s sub no longer pumps a steady tone', () =>
{
    // a steady 1 kHz tone, and a loud 45 Hz thump for 0.25 s in every 0.5 s
    const n = 3*R, x = i => (.12*Math.sin(2*Math.PI*1000*i/R) + (i % (R/2) < R/4 ? .55*Math.sin(2*Math.PI*45*i/R) : 0))/G;
    const pump = opts =>
    {
        const l = fill(n, x), r = fill(n, x);
        master(l, r, 0, .8, 0, null, opts);
        const on = level(l, 1000, 2*R + R/16, 2*R + R/4 - R/16), off = level(l, 1000, 2*R + R/4 + R/16, 2*R + R/2 - R/16);
        return off - on;
    };
    const after = pump(rev4());
    assert.ok(after < .75, `rev 4 pumps it ${after.toFixed(2)} dB`);
});

test('the bass is mono below about 120 Hz; the width above is kept', () =>
{
    // 60 Hz out of phase between the sides, and a 2 kHz tone a quarter cycle apart
    const n = 2*R, l = fill(n, i => (.2*Math.sin(2*Math.PI*60*i/R) + .1*Math.sin(2*Math.PI*2000*i/R))/G),
        r = fill(n, i => (-.2*Math.sin(2*Math.PI*60*i/R) + .1*Math.cos(2*Math.PI*2000*i/R))/G);
    const side = (a, b, hz) => level(Float32Array.from(a, (v, i) => v - b[i]), hz, R, 2*R);
    const sideIn = side(l, r, 2000);
    master(l, r, 0, 0, 0, null, rev4());
    const lowMid = level(Float32Array.from(l, (v, i) => v + r[i]), 60, R, 2*R), lowSide = side(l, r, 60);
    assert.ok(lowSide < -30, `60 Hz left in the sides: ${lowSide.toFixed(1)} dB`);
    assert.ok(Math.abs(side(l, r, 2000) - sideIn - 20*Math.log10(G)) < 1, `2 kHz width: ${(side(l, r, 2000) - sideIn - 20*Math.log10(G)).toFixed(2)} dB`);
    assert.ok(lowMid < -40, `(out of phase, the 60 Hz sums to nothing in the middle: ${lowMid.toFixed(1)} dB)`);
});

test('a soft clip before the limiter: a short peak over the ceiling no longer ducks what follows', () =>
{
    // a steady 200 Hz tone near the ceiling, and a 3 ms click 3 dB over it
    const n = 2*R, at = R, x = i => (.5*Math.sin(2*Math.PI*200*i/R) + (i >= at && i < at + .003*R ? .9 : 0))/G;
    const dip = opts =>
    {
        const l = fill(n, x), r = fill(n, x);
        master(l, r, 0, 0, 0, null, opts);
        assert.ok(l.every(v => Math.abs(v) <= ceiling + 1e-6), 'never over the ceiling');
        return level(l, 200, at - .1*R, at - .01*R) - level(l, 200, at + .01*R, at + .1*R);
    };
    const after = dip(rev4());
    assert.ok(after < .25, `rev 4 ducks it ${after.toFixed(2)} dB`);
});

test('the EQ: a low shelf, a low-mid bell and a high shelf, in dB', () =>
{
    const n = R, tones = [50, 280, 1000, 12000];
    const x = i => tones.reduce((s, f) => s + .05*Math.sin(2*Math.PI*f*i/R), 0)/G;
    const run = eq => { const l = fill(n, x), r = fill(n, x); master(l, r, 0, 0, 0, null, rev4({ eq })); return tones.map(f => level(l, f, R/4, n)); };
    const flat = run([0, 0, 0]), shaped = run([3, -3, -4]);
    const d = shaped.map((v, k) => v - flat[k]);
    assert.ok(Math.abs(d[0] - 3) < 1, `50 Hz ${d[0].toFixed(2)}`);
    assert.ok(Math.abs(d[1] + 3) < 1, `280 Hz ${d[1].toFixed(2)}`);
    assert.ok(Math.abs(d[2]) < .6, `1 kHz ${d[2].toFixed(2)}`);
    assert.ok(Math.abs(d[3] + 4) < 1, `12 kHz ${d[3].toFixed(2)}`);
});

test('rev 4 keeps the contracts: a preview is its opening, the loop\'s seam meets', () =>
{
    const L = Math.round(.003*R), n = 2*R, m = Math.round(.7*R);
    const x = i => .6/G*Math.sin(i*.031)*(1 + Math.sin(i*.0007)) + (i%9000 < 40 ? 1.5/G : 0) + .3/G*Math.sin(2*Math.PI*50*i/R);
    const wl = fill(n, x), wr = fill(n, i => x(i + 17)), pl = fill(m + L, x), pr = fill(m + L, i => x(i + 17));
    master(wl, wr, .3, .7, -2, null, rev4({ eq: [2, -2, 1] })), master(pl, pr, .3, .7, -2, null, rev4({ eq: [2, -2, 1] }));
    for (let i = 0; i < m; ++i)
        assert.ok(pl[i] === wl[i] && pr[i] === wr[i], `differs at ${i}`);
    // a loop: the sample after its end is its top; no step at the seam bigger than inside it
    // (periodic over the loop: whole cycles of 1.5 s, so the input itself has no seam)
    const start = R/2, P1 = n - start, y = i => i < start ? .05/G*Math.sin(i*.02) : (.4*Math.sin(2*Math.PI*600*(i - start)/P1) + .3*Math.sin(2*Math.PI*83*(i - start)/P1))/G;
    const l = fill(n, y), r = fill(n, i => y(i + 5));
    master(l, r, 0, .8, 0, { start, end: n }, rev4({ eq: [3, -2, 2] }));
    const steps = []; for (let i = start + 1; i < n; ++i) steps.push(Math.abs(l[i] - l[i - 1]));
    const seam = Math.abs(l[start] - l[n - 1]), typical = steps.sort((a, b) => a - b)[Math.floor(.99*steps.length)];
    assert.ok(seam <= typical*1.5, `the seam steps ${seam.toFixed(4)} (inside the loop, 99% of steps under ${typical.toFixed(4)})`);
});

// (overnight 10, 6b: the EQ's filters run the loop from a state primed over its end, so the loop meets itself;
// on the first pass the intro meets the loop, and its filters' state there differed: a small step. Now the
// difference is eased into the intro's last 10 ms)
test('the intro meets the loop with no step on the first pass', () =>
{
    // (the input is smooth across the join: the loop's pattern runs on back into the intro, which adds a low
    // tone fading out before the join, so the filters' state there differs from the loop end's)
    const start = R/2, n = 2*R, P1 = n - start, loopX = i => (.4*Math.sin(2*Math.PI*600*i/P1) + .3*Math.sin(2*Math.PI*83*i/P1))/G;
    const fade = i => i < start - R/500 ? 1 : i < start ? .5 + .5*Math.cos(Math.PI*(i - start + R/500)/(R/500)) : 0;
    const y = (i, k) => loopX(i - start + k) + .5/G*Math.sin(2*Math.PI*45*i/R + k)*fade(i);
    const run = loop => { const l = fill(n, i => y(i, 0)), r = fill(n, i => y(i, 5)); master(l, r, 0, 0, 0, loop, rev4({ eq: [4, -3, 2] })); return [l, r]; };
    // (the step the loop's state adds at the join: against the same bus run straight through, which is continuous there)
    const [l, r] = run({ start, end: n }), [sl, sr] = run(null), d = (x, i) => x[i] - x[i - 1];
    const added = Math.max(Math.abs(d(l, start) - d(sl, start)), Math.abs(d(r, start) - d(sr, start))), plain = Math.max(Math.abs(d(sl, start)), Math.abs(d(sr, start)));
    assert.ok(added <= .1*plain + 1e-5, `the join steps ${added.toFixed(5)} more than straight through (${plain.toFixed(5)})`);
});

test('reverb pre-delay: the room answers a hit 20-35 ms late', () =>
{
    const Q = loadAll(['musicBake', 'musicRate']);
    const song = (rev, pre) => ({ v: 1, bpm: 120, master: { mixRev: rev, drive: 0, reverbSize: .6, reverbPre: pre },
        instruments: [{ type: 'asnare', knobs: [.5, .3, .5], reverb: .6, voiceRev: 2 }], patterns: [{ inst: 0, notes: [[0]] }], sections: [{ bars: 1, patterns: [0] }] });
    const dry = s => ({ ...s, instruments: [{ ...s.instruments[0], reverb: 0 }] });
    const onset = s =>
    {
        const a = Q.musicBake(s, { ending: true }).samples[0], b = Q.musicBake(dry(s), { ending: true }).samples[0];
        const peak = a.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
        for (let i = 0; i < a.length; ++i)
            if (Math.abs(a[i] - b[i]) > peak*.01)
                return i/Q.musicRate*1000;
    };
    const late = onset(song(4, .03)), early = onset(song(4, 0));
    assert.ok(late - early >= 25 && late - early <= 35, `the room answers ${(late - early).toFixed(1)} ms later`);
});
