'use strict';
// The two pianos are even from key to key (review of 2026-12-30): a smooth fall up the keyboard, small differences left in, as loud on the whole as before
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const P = require('./load.js').loadPlayer(['instrumentRender', 'musicRate', 'musicRegisterPack', 'musicRenderContext']), R = P.musicRate;
P.musicRegisterPack(new Uint8Array(fs.readFileSync(path.join(__dirname, '../packs/piano-upright.mgpk'))));
const ctx = P.musicRenderContext(), half = Math.round(.5*R),
    // the first half second, dB
    level = (type, pitch, bucket) => { const x = P.instrumentRender({ type, knobs: [.42, .3, .75], voiceRev: 2 }, pitch, 1, bucket, ctx); let e = 0; for (let i = 0; i < Math.min(half, x.length); ++i) e += x[i]*x[i]; return 10*Math.log10(e/half); },
    keys = Array.from({ length: 57 }, (_, i) => i - 24);

// (before: neighbours up to 2.8 dB apart on the default piano and 13.8 on the sampled, a key up to 5.8 and 9.3 dB off a straight fall; was: the mean over the keys, which
// no song plays equally: the pianos are set by whole Piano songs, as loud as before within .5 dB)
for (const [type, a3, was, step, off] of [['mpiano', -19.1, -21.85, 1.5, 2.2], ['piano', -20.4, -21.26, 2.7, 2.2]])
    test(`${type}: no key jumps out, at any touch, and the whole is as loud as it was`, () =>
    {
        let all = 0;
        for (const bucket of [0, 1, 2, 3])
        {
            const l = keys.map(k => level(type, k, bucket));
            l.forEach((v, i) =>
            {
                i && assert.ok(Math.abs(v - l[i - 1]) < step, `touch ${bucket}, key ${keys[i]}: ${(v - l[i - 1]).toFixed(1)} dB from the key under it`);
                const line = a3 - .35*keys[i];
                assert.ok(Math.abs(v - line) < off, `touch ${bucket}, key ${keys[i]}: ${(v - line).toFixed(1)} dB off the fall`);
            });
            all += l.reduce((a, b) => a + b, 0)/l.length/4;
        }
        assert.ok(Math.abs(all - was) < 1.2, `on the whole ${all.toFixed(2)} dB, it was ${was}`);
    });

test('the table\'s own levels, which even it out, are the table\'s', () =>
{
    const Q = require('./load.js').loadPlayer(['pianoMeasuredSteps', 'pianoTable', 'pianoTableLevel', 'pianoEven']);
    assert.strictEqual(Q.pianoTableLevel.length, Q.pianoTable.length);
    Q.pianoTable.forEach(([key], i) =>
    {
        let all = 0;
        for (const bucket of [0, 1, 2, 3])
        {
            let e = 0, s;
            for (const steps = Q.pianoMeasuredSteps([.5, .5, .5], key - 57, bucket); !(s = steps.next()).done;);
            for (let t = 0; t < half; ++t)
                e += (s.value[t] || 0)**2;
            all += 10*Math.log10(e/half)/4;
        }
        const own = all - 20*Math.log10(Q.pianoEven(Q.pianoTableLevel[i], key - 57, -19.1));
        assert.ok(Math.abs(own - Q.pianoTableLevel[i]) < .1, `MIDI ${key}: ${own.toFixed(2)} dB, written ${Q.pianoTableLevel[i]}`);
    });
});
