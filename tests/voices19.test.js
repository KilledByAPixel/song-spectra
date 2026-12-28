'use strict';
// Overnight 19: the two causes of the harshness, gone. A filter is smooth unless its sound asks for a ring (instrument.peak),
// and the electric piano plays its warm recording at every touch.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const load = require('./load.js'), L = load.loadAll(['effectFilterSteps', 'instrumentRender', 'musicRate', 'musicRegisterPack', 'musicRenderContext', 'songValidate', 'generate', 'studioLibrary']);
const packs = path.join(__dirname, '../packs');
L.musicRegisterPack(fs.readFileSync(path.join(packs, 'fmpiano.mgpk')));
const run = steps => { for (;;) { const s = steps.next(); if (s.done) return s.value; } };
const power = (x, from, n, hz) => { const c = 2*Math.cos(2*Math.PI*hz/L.musicRate); let p = 0, q = 0; for (let i = 0; i < n; ++i) { const r = (x[from + i] || 0)*(.5 - .5*Math.cos(2*Math.PI*i/n)) + c*p - q; q = p, p = r; } return p*p + q*q - c*p*q; };
const db = x => 10*Math.log10(x);

test('a filter does not boost its cutoff unless the sound asks for it', () =>
{
    const n = 32768, hz = 1200, c = Math.log(hz/70)/Math.log(18000/70), gain = (peak, at) =>
    {
        const x = Float32Array.from({ length: n }, (_, i) => .3*Math.sin(2*Math.PI*at*i/L.musicRate)), dry = power(x, 8192, 16384, at), y = x.slice();
        const out = run(L.effectFilterSteps(y, () => c, peak)) || y;
        assert.ok(dry > 0 && out.every(Number.isFinite));
        return db(power(out, 8192, 16384, at)/dry);
    };
    assert.ok(Math.abs(gain(0, hz) + 3) < .7, 'smooth: ' + gain(0, hz));
    assert.ok(Math.abs(gain(1, hz) - 8) < .7, 'full peak: ' + gain(1, hz));
    for (const at of [300, 600, 900, 1100])
        assert.ok(gain(0, at) < .3, `${at} Hz is boosted: ${gain(0, at)}`);
    assert.ok(gain(0, 4800) < -20);
});

test('a song keeps an instrument\'s peak, and a set gives it to the bass alone unless it says so', () =>
{
    for (const style of Object.keys(L.studioLibrary))
    {
        const song = L.songValidate(L.generate(style, {}, load.seeded(1001)));
        assert.ok(song.instruments[4].type == 'none' || song.instruments[4].peak > 0, style + ': the bass lost its ring');
        // (overnight 22: the chords' filter sings a little at its edge while it opens, .35 at most, in a song that moves; the tunes' and the arp's never)
        [5, 7, 9].forEach(i => assert.ok(!song.instruments[i] || !(song.instruments[i].peak > 0), `${style}: slot ${i} rings`));
        assert.ok(!song.instruments[6] || (song.instruments[6].peak || 0) <= .35, style + ': the chords ring');
        const v = L.songValidate({ ...song, instruments: song.instruments.map((x, i) => i == 5 ? { ...x, peak: 7 } : x) });
        assert.equal(v.instruments[5].peak, 1, 'clamped');
    }
});

test('the electric piano\'s own note is louder than its overtones at every touch', () =>
{
    const ctx = L.musicRenderContext();
    for (const bucket of [0, 1, 2, 3])
        for (const pitch of [0, 7, 12, 19, 24])
        {
            const x = L.instrumentRender({ type: 'fmpiano', knobs: [.3, .4, .3], voiceRev: 2 }, pitch, 1, bucket, ctx), f = 220*2**(pitch/12);
            for (const at of [.005, .3])
                for (const k of [2, 3, 5])
                    assert.ok(db(power(x, Math.round(at*L.musicRate), 2048, k*f)/power(x, Math.round(at*L.musicRate), 2048, f)) < -2, `bucket ${bucket}, ${Math.round(f)} Hz, partial ${k} at ${at} s`);
        }
});
