'use strict';
// The knobs of the sampled voices: each of the three does to the recording what its name says, at both ends, for every sampled
// type with its pack loaded; where the generator sets them, the recording plays as it is. And the dice are heard.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { loadPlayer, seeded } = require('./load.js');
const P = loadPlayer(['instrumentRender', 'instrumentTypes', 'musicRegisterPack', 'musicRenderContext', 'samplerRender', 'musicPackRegistry', 'musicRate']), R = P.musicRate;
for (const f of ['kitsnare', 'kithat', 'vibes', 'marimba', 'kalimba', 'fmpiano', 'cymbal', 'dbass', 'piano-upright'])
    P.musicRegisterPack(new Uint8Array(fs.readFileSync(path.join(__dirname, '../packs', f + '.mgpk'))));
const ctx = P.musicRenderContext(), db = x => 10*Math.log10(x + 1e-15);
const play = (type, knobs, pitch, bucket = 2) => P.instrumentRender({ type, knobs, voiceRev: 2 }, pitch, 1, bucket, ctx);

// ---- what is measured ----
const energy = (x, a, b) => { let e = 0; for (let i = Math.max(0, Math.round(a)); i < Math.min(x.length, b); ++i) e += x[i]*x[i]; return e; };
const peakOf = x => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
// the power spectrum of a stretch (Hann)
function spectrum(x, from, n)
{
    const re = Float64Array.from({ length: n }, (_, i) => (x[from + i] || 0)*(.5 - .5*Math.cos(2*Math.PI*i/n))), im = new Float64Array(n);
    for (let i = 1, j = 0; i < n; ++i)
    {
        let b = n >> 1;
        for (; j & b; b >>= 1) j ^= b;
        j ^= b;
        i < j && ([re[i], re[j]] = [re[j], re[i]]);
    }
    for (let l = 2; l <= n; l *= 2)
        for (let k = 0; k < l/2; ++k)
            for (let i = k, c = Math.cos(2*Math.PI*k/l), s = -Math.sin(2*Math.PI*k/l); i < n; i += l)
            {
                const b = i + l/2, u = re[b]*c - im[b]*s, v = re[b]*s + im[b]*c;
                re[b] = re[i] - u, im[b] = im[i] - v, re[i] += u, im[i] += v;
            }
    return re.subarray(0, n/2).map((v, i) => v*v + im[i]*im[i]);
}
const between = (s, lo, hi) => { let e = 0; for (let i = Math.ceil(lo*2*s.length/R); i < Math.min(s.length, hi*2*s.length/R); ++i) e += s[i]; return e; };
// what a stretch has over a frequency against what it has under it, dB
const over = (x, hz, from = 0, n = 8192) => { const s = spectrum(x, Math.round(from*R), n); return db(between(s, hz, 2e4)/between(s, 20, hz)); };
// the level every 20 ms, dB
const levels = x => Array.from({ length: Math.floor(x.length/R*50) }, (_, i) => db(energy(x, i*.02*R, (i + 1)*.02*R)/(.02*R)));
// where a note has fallen 10 dB for good, its last such 20 ms (at the latest 60% of its way), and how far down another one is there
const fallenAt = x => { const l = levels(x), top = Math.max(...l); let i = l.length - 1; while (l[i] < top - 10) --i; return Math.min(i + 1, Math.floor(l.length*.6)); };
const down = (x, i) => { const l = levels(x); return (l[i] ?? -150) - Math.max(...l); };
// the pitch of the lowest strong stretch: the middle of the energy from 100 to 1200 Hz
const middle = x => { const s = spectrum(x, 0, 8192); let e = 0, m = 0; for (let i = 0; i < s.length; ++i) { const f = i*R/8192; f > 100 && f < 1200 && (e += s[i], m += s[i]*Math.log2(f)); } return 12*m/e; };
// how far a note's level swings against another's, dB, from 100 ms until the other is 30 dB down
function swing(x, y)
{
    const a = levels(x), b = levels(y), top = Math.max(...b), d = a.map((v, i) => v - b[i]).filter((_, i) => i >= 5 && i < 60 && b[i] > top - 30);
    return Math.max(...d) - Math.min(...d);
}
// how much of its energy 2 to 10 kHz has in its strongest few frequencies: a ring of metal has much, a hiss little
const tonal = x => { const s = spectrum(x, 0, 16384), a = Array.from(s.subarray(Math.round(2000*16384/R), Math.round(10000*16384/R))).sort((p, q) => q - p); return a.slice(0, 40).reduce((p, q) => p + q, 0)/a.reduce((p, q) => p + q, 0); };

// how much of 2 to 10 kHz is on the plate's six bands, dB
const plate = x => { const s = spectrum(x, 0, 16384); return db([1, 1.342, 1.231, 1.653, 1.952, 2.152].reduce((e, r) => e + between(s, 3300*r*.985, 3300*r*1.015), 0)/between(s, 2000, 10000)); };

// ---- each type, where it plays as recorded, and what each knob is heard to do ----
const hz = p => 220*2**(p/12);
const higher = (a, b, by, what) => assert.ok(a > b + by, `${what}: ${a.toFixed(3)} against ${b.toFixed(3)}`);
const checks = {
    tune: (lo, mid, hi, p, w) => (higher(middle(mid), middle(lo), 1, w + ' down'), higher(middle(hi), middle(mid), 1, w + ' up')),
    ring: (lo, mid, hi, p, w) => (higher(down(mid, fallenAt(mid)), down(lo, fallenAt(mid)), 12, w + ' short'), higher(down(hi, fallenAt(mid)), down(mid, fallenAt(mid)), 3, w + ' long')),
    // (fmpiano: a short length damps a note at its end, in the bake: tests/epiano20.test.js)
    ringOn: (lo, mid, hi, p, w) => higher(down(hi, fallenAt(mid)), down(mid, fallenAt(mid)), 3, w + ' long'),
    tone: (lo, mid, hi, p, w, over_) => (higher(over(mid, over_, 0, 4096), over(lo, over_, 0, 4096), 4, w + ' dark'), higher(over(hi, over_, 0, 4096), over(mid, over_, 0, 4096), 3, w + ' bright')),
    strike: (lo, mid, hi, p, w, over_) => (higher(over(mid, over_, 0, 1024), over(lo, over_, 0, 1024), 3, w + ' soft'), higher(over(hi, over_, 0, 1024), over(mid, over_, 0, 1024), 3, w + ' hard')),
    metal: (lo, mid, hi, p, w) => (higher(tonal(mid), tonal(lo)*1.1, 0, w + ' less'), higher(plate(hi), plate(mid), 3, w + ' more')),
    shimmer: (lo, mid, hi, p, w) => (higher(over(mid, 2.5*hz(p), .02, 4096), over(lo, 2.5*hz(p), .02, 4096), 3, w + ' still'), higher(swing(hi, mid), 0, 3, w + ' shimmering')),
    wobble: (lo, mid, hi, p, w) => higher(swing(hi, mid), 0, 3, w + ' wobbling'),
};
const types = {
    kitsnare: { plain: [.5, .45, .55], pitches: [0], does: ['tune', 'ring', ['strike', 1500]], buckets: [0, 1, 2, 3] },
    kithat: { plain: [.05, .5, .5], pitches: [0], does: ['ring', ['tone', 5000], 'metal'], buckets: [0, 1, 2, 3] },
    vibes: { plain: [.4, .5, .4], pitches: [0, 7, 19], does: [['tone', 0], 'ring', 'shimmer'] },
    marimba: { plain: [.4, .5, .4], pitches: [-5, 2, 12], does: [['tone', 0], 'ring', 'shimmer'] },
    kalimba: { plain: [.5, .5, .5], pitches: [2, 9, 21], does: [['tone', 0], 'ring', 'shimmer'] },
    suscymbal: { plain: [.5, .4, .5], pitches: [0], does: ['ring', ['tone', 4000], 'metal'] },
    dbass: { plain: [.5, .5, .5], pitches: [-21, -12, -5], does: [['tone', 0], 'ring', ['strike', 1]] },
    fmpiano: { plain: [.5, .5, .4], pitches: [-5, 3, 12, 19], does: [['tone', 3000], 'ringOn', 'wobble'] },
    piano: { plain: [.38, .3, .8], pitches: [-24, -12, 0, 12], does: [['tone', 0], ['strike', 1], 'ring'] },
};

for (const [type, { plain, pitches, does, buckets = [0, 2] }] of Object.entries(types))
{
    does.forEach((does_, k) => test(`${type}: ${P.instrumentTypes[type].knobNames[k]} does what it says`, () =>
    {
        const [check, at] = [].concat(does_), high = p => at > 1 ? at : (at ? 2 : 1)*Math.max(500, 2.5*hz(p));
        for (const pitch of pitches)
            for (const bucket of buckets)
            {
                const turned = v => play(type, plain.map((x, i) => i == k ? v : x), pitch, bucket);
                checks[check](turned(0), turned(plain[k]), turned(1), pitch, `${type} ${pitch}, touch ${bucket}, ${P.instrumentTypes[type].knobNames[k]}`, high(pitch));
            }
    }));

    test(`${type}: plays its recording as it is where the generator sets it`, () =>
    {
        const pack = P.musicPackRegistry.get(P.instrumentTypes[type].sampled).pack;
        // (the kalimba and the electric piano go through a low-pass after this: compared with one a hair away)
        for (const pitch of pitches)
            if (type == 'kalimba' || type == 'fmpiano')
                assert.deepStrictEqual(play(type, plain, pitch), play(type, plain.map((x, k) => k == 0 && type == 'fmpiano' ? x : x + .02), pitch));
            else
            {
                const x = play(type, plain, pitch), whole = P.samplerRender(pack, pitch, 2, 1),
                    // (the piano's keys are evened out: each its recording times one gain, tests/review-voices-piano.test.js)
                    gain = type == 'piano' ? peakOf(x)/peakOf(whole) : 1;
                type == 'piano' ? assert.ok(x.length == whole.length && x.every((v, i) => Math.abs(v - whole[i]*gain) < 1e-6)) : assert.deepStrictEqual(x, whole);
            }
    });

    test(`${type}: any knobs, any key: clean, never much louder, no click, the same every time`, () =>
    {
        const rng = seeded(7);
        for (let n = 0; n < 24; ++n)
        {
            const knobs = n < 8 ? [n & 1, n >> 1 & 1, n >> 2] : [rng(), rng(), rng()], pitch = pitches[n % pitches.length], bucket = n % 4,
                x = play(type, knobs, pitch, bucket), mid = play(type, plain, pitch, bucket), w = `${type} ${pitch} ${knobs.map(k => k.toFixed(2))} touch ${bucket}`;
            assert.ok(x.length && x.every(Number.isFinite), w);
            assert.ok(peakOf(x) < 1.5*peakOf(mid) && peakOf(x) < .95, `${w}: peak ${peakOf(x)} against ${peakOf(mid)}`);
            const level = Math.max(...levels(x)) - Math.max(...levels(mid));
            assert.ok(level < 3 && level > -6, `${w}: ${level.toFixed(1)} dB`);
            assert.ok(Math.abs(x[x.length - 1]) < 1e-3, w + ': ends on a step');
        }
        assert.deepStrictEqual(play(type, [.9, .1, .8], pitches[0]), play(type, [.9, .1, .8], pitches[0]));
    });

    test(`${type}: the dice give different sounds`, () =>
    {
        // (two rolls are heard apart where an octave, in one of four stretches, is 2 dB louder in one of them; what is 45 dB
        // under the loudest is not heard at all)
        const rng = seeded(11), cells = x => [[0, 1024], [1024, 4096], [5120, 8192], [13312, 16384]].flatMap(([at, n]) =>
        {
            const s = spectrum(x, at, n);
            return [40, 120, 250, 500, 1000, 2000, 4000, 8000].map(lo => db(between(s, lo, 2*lo)/n**2));
        });
        // (a note of .3 s, let go of as the bake does: a type's tail)
        const roll = knobs => { const x = play(type, knobs, pitches[0]), { tail } = P.instrumentTypes[type]; return cells(tail ? x.subarray(0, (.3 + tail(knobs))*R) : x); };
        let before = roll(plain), apart = 0;
        for (let i = 0; i < 40; ++i)
        {
            const now = roll([rng(), rng(), rng()]), least = Math.max(...now, ...before) - 45;
            now.some((v, k) => Math.abs(Math.max(v, least) - Math.max(before[k], least)) > 2) && ++apart;
            before = now;
        }
        assert.ok(apart >= 36, `only ${apart} of 40 rolls are heard apart from the one before`);
    });
}

test('fmpiano: the generator\'s darker, shorter and stiller settings are its recording through its own low-pass alone', () =>
{
    for (const tone of [0, .1, .4])
        assert.deepStrictEqual(play('fmpiano', [tone, .2, .2], 3), play('fmpiano', [tone, .5, .5], 3));
});
