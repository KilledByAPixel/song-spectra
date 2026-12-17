'use strict';

// sampler.js: the .mgpk decoder (exact, bounded against hostile bytes) and the note renderer
// (finite, the right length, repeatable, in tune at roots, transposed keys and zone edges).
// Most tests use small synthetic packs written by the pack builder's own writer, so they need
// no download; the built piano pack is checked too when it is present.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');

// the player's validate.js (for musicRate) and sampler.js joined into one scope, as tests/load.js does
// (load.js does not list sampler yet)
const P = new Function(['validate', 'sampler'].map(f => fs.readFileSync(path.join(__dirname, '../src/player', f + '.js'), 'utf8')).join('\n') +
    '\nreturn { musicRate, samplerDecode, samplerRenderSteps, samplerRender, samplerHash, samplerImaStep, samplerImaBlockBytes };')();
const { packBytes, imaEncode } = require('../tools/build-piano-pack.js');
const { seeded } = require('./load.js');

const rate = 24000;

// a decaying tone of a few harmonics at hz (24 kHz), as Int16
function tone(hz, seconds, level = .5)
{
    const out = new Int16Array(Math.round(seconds*rate));
    for (let i = 0; i < out.length; ++i)
    {
        const t = i/rate;
        let v = 0;
        for (let n = 1; n <= 4; ++n)
            n*hz < 10000 && (v += Math.sin(2*Math.PI*n*hz*t)/n**1.5);
        out[i] = Math.round(32767*level*.6*v*Math.exp(-t*1.5)*Math.min(1, i/48));
    }
    return out;
}

// two zones whose recordings are mistuned by known amounts (the pack's cents undo it)
const tuning = [7, -12];
function synthetic(codec)
{
    const zones = [{ root: 0, lo: -4, hi: 3 }, { root: 4, lo: 4, hi: 12 }].map((z, zi) => ({ ...z, cents: tuning[zi],
        layers: [.4, .8].map((level, li) => ({ gain: [1.5, .75][li], pcm: tone(220*2**((z.root + tuning[zi]/100)/12), 1.5, level) })) }));
    return packBytes({ id: 'test', rev: 3, codec, velMap: [0, 0, 1, 1], sampleRate: rate, zones, source: { note: 'synthetic' } });
}

// the fundamental of x (44.1 kHz) near hz, in cents from hz: a Hann-windowed DFT scanned over
// +-60 cents, refined by a parabola
function centsOff(x, hz)
{
    const from = Math.round(.05*P.musicRate), length = Math.min(x.length - from, Math.round(.5*P.musicRate)), mag = c =>
    {
        const f = hz*2**(c/1200);
        let re = 0, im = 0;
        for (let i = 0; i < length; ++i)
        {
            const w = .5 - .5*Math.cos(2*Math.PI*i/(length - 1)), a = 2*Math.PI*f*i/P.musicRate;
            re += w*x[from + i]*Math.cos(a);
            im += w*x[from + i]*Math.sin(a);
        }
        return Math.hypot(re, im);
    };
    let best = -60, bestMag = 0;
    for (let c = -60; c <= 60; c += 2)
    {
        const m = mag(c);
        if (m > bestMag)
            best = c, bestMag = m;
    }
    for (let stepSize = 1; stepSize > .01; stepSize /= 2)
    {
        const lo = mag(best - stepSize), hi = mag(best + stepSize);
        best = hi > bestMag ? (bestMag = hi, best + stepSize) : lo > bestMag ? (bestMag = lo, best - stepSize) : best;
    }
    return best;
}

test('pcm16 decodes to exactly the integers written', () =>
{
    const { bytes, layers } = synthetic('pcm16'), pack = P.samplerDecode(bytes);
    assert.strictEqual(pack.id, 'test');
    assert.strictEqual(pack.rev, 3);
    assert.strictEqual(pack.sampleRate, rate);
    assert.deepStrictEqual(pack.velMap, [0, 0, 1, 1]);
    assert.match(pack.hash, /^[0-9a-f]{8}$/);
    assert.strictEqual(pack.hash, P.samplerHash(bytes));
    assert.strictEqual(pack.manifest.codec, 'pcm16');
    pack.zones.forEach((z, zi) =>
    {
        assert.strictEqual(z.cents, tuning[zi]);
        z.layers.forEach((l, li) =>
        {
            assert.ok(l.data instanceof Int16Array);
            assert.deepStrictEqual(l.data, layers[zi][li].pcm);
        });
    });
});

test('ima4 decodes to exactly the encoder\'s own reconstruction, and close to the source', () =>
{
    const { bytes, layers } = synthetic('ima4'), pack = P.samplerDecode(bytes);
    assert.strictEqual(pack.manifest.codec, 'ima4');
    pack.zones.forEach((z, zi) => z.layers.forEach((l, li) =>
    {
        const { pcm, recon } = layers[zi][li];
        assert.deepStrictEqual(l.data, recon);
        let s = 0, e = 0;
        for (let i = 0; i < pcm.length; ++i)
            s += pcm[i]**2, e += (pcm[i] - l.data[i])**2;
        assert.ok(10*Math.log10(s/e) > 20, 'ima4 SNR ' + 10*Math.log10(s/e));
    }));
    // the encoder alone: a block's frames, a partial last block, silence, full scale
    for (const pcm of [new Int16Array(1), new Int16Array(1025), Int16Array.from({ length: 3000 }, (_, i) => i % 2 ? 32767 : -32768)])
    {
        const { bytes: b, recon } = imaEncode(pcm), state = { p: 0, i: 0 }, out = new Int16Array(pcm.length), bf = 1024;
        for (let f = 0; f < pcm.length; ++f)
        {
            const block = Math.floor(f/bf)*P.samplerImaBlockBytes(bf);
            if (f % bf == 0)
                state.p = (b[block] | b[block + 1] << 8) << 16 >> 16, state.i = b[block + 2];
            const byte = b[block + 4 + ((f % bf) >> 1)];
            out[f] = P.samplerImaStep(state, f % 2 ? byte >> 4 : byte & 15);
        }
        assert.deepStrictEqual(out, recon);
    }
});

test('hostile bytes throw an Error, never anything worse', () =>
{
    const good = synthetic('ima4').bytes, json = JSON.parse(new TextDecoder().decode(good.subarray(8, 8 + new DataView(good.buffer).getUint32(4, true))));
    const withManifest = (m, data = good.subarray(8 + new DataView(good.buffer).getUint32(4, true))) =>
    {
        const text = new TextEncoder().encode(JSON.stringify(m)), out = new Uint8Array(8 + text.length + data.length);
        out.set([77, 71, 80, 75]);
        new DataView(out.buffer).setUint32(4, text.length, true);
        out.set(text, 8);
        out.set(data, 8 + text.length);
        return out;
    };
    const bad = [
        new Uint8Array(0), new Uint8Array(7), good.subarray(0, 12), Uint8Array.from('RIFF....', c => c.charCodeAt()),
        Uint8Array.from([77, 71, 80, 75, 255, 255, 255, 255]),           // manifest longer than the file
        withManifest(null), withManifest([]), withManifest({ ...json, format: 2 }), withManifest({ ...json, codec: 'mp3' }),
        withManifest({ ...json, decoderRev: 9 }), withManifest({ ...json, id: '../x' }), withManifest({ ...json, sampleRate: 1e9 }),
        withManifest({ ...json, blockFrames: 7 }), withManifest({ ...json, velMap: [0, 1, 2, 3] }), withManifest({ ...json, velMap: [0] }),
        withManifest({ ...json, zones: [] }), withManifest({ ...json, zones: Array(1e4).fill(json.zones[0]) }),
        withManifest({ ...json, zones: [json.zones[1], json.zones[0]] }),
        withManifest({ ...json, zones: [{ ...json.zones[0], layers: json.zones[0].layers.slice(1) }, json.zones[1]] }),
        withManifest({ ...json, zones: [{ ...json.zones[0], root: 99 }, json.zones[1]] }),
        withManifest({ ...json, zones: [{ ...json.zones[0], cents: 'x' }, json.zones[1]] }),
        ...['frames', 'offset', 'bytes', 'gain'].flatMap(k => [-1, 1e12, k == 'gain' ? 65 : 1.5, 'x', null].map(v =>
            withManifest({ ...json, zones: [{ ...json.zones[0], layers: [{ ...json.zones[0].layers[0], [k]: v }, json.zones[0].layers[1]] }, json.zones[1]] }))),
        withManifest(json, new Uint8Array(16)),                         // data cut short
        withManifest(json, new Uint8Array(good.length).fill(255)),       // step index 255 in every block header
    ];
    const text = new Uint8Array(12);
    text.set([77, 71, 80, 75, 4, 0, 0, 0, 0xff, 0xfe, 0xfd, 0xfc]);  // not UTF-8
    bad.push(text);
    bad.forEach((bytes, i) => assert.throws(() => P.samplerDecode(bytes), e => e instanceof Error && /^sample pack: /.test(e.message), 'case ' + i));
    assert.throws(() => P.samplerDecode('MGPK'), /sample pack/);

    // random damage to a good pack: decodes or throws an Error; never hangs or crashes otherwise
    const random = seeded(99);
    for (let trial = 0; trial < 300; ++trial)
    {
        const bytes = good.slice(0, trial % 3 ? good.length : Math.floor(random()*good.length));
        for (let k = 0; k < 1 + trial % 5; ++k)
            bytes[Math.floor(random()*Math.min(bytes.length, trial % 2 ? 400 : bytes.length))] = Math.floor(random()*256);
        try
        {
            const pack = P.samplerDecode(bytes);
            assert.ok(pack.zones.length);
        }
        catch (e)
        {
            assert.ok(e instanceof Error && /^sample pack: /.test(e.message), String(e));
        }
    }
});

test('renders are finite, the right length, repeatable and yield as they go', () =>
{
    const pack = P.samplerDecode(synthetic('ima4').bytes);
    for (const [pitch, bucket] of [[0, 0], [3, 3], [2.5, 2], [4, 1], [12, 3], [-30, 0], [60, 3], [NaN, 2], [0, 9], [0, -1]])
    {
        const steps = P.samplerRenderSteps(pack, pitch, bucket);
        let yields = 0, s;
        while (!(s = steps.next()).done)
            ++yields;
        const x = s.value, again = P.samplerRender(pack, pitch, bucket);
        assert.ok(x instanceof Float32Array && x.length > 0);
        assert.ok(yields >= Math.floor(x.length/8192), `${pitch}: ${yields} yields for ${x.length} samples`);
        assert.ok(x.every(Number.isFinite));
        assert.deepStrictEqual(x, again);
        const p = isFinite(pitch) ? pitch : 0, zone = Math.round(p) >= 4 ? pack.zones[1] : pack.zones[0],
            step = 2**((p - zone.root - zone.cents/100)/12)*rate/P.musicRate,
            layer = zone.layers[pack.velMap[Math.min(3, Math.max(0, bucket))]];
        assert.strictEqual(x.length, Math.min(8*P.musicRate, Math.floor((layer.data.length - 1)/step) + 1), 'length at ' + pitch);
    }
    // the layers: velBucket picks one, at its gain
    const soft = P.samplerRender(pack, 0, 0), loud = P.samplerRender(pack, 0, 3), peak = x => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    assert.ok(Math.abs(peak(loud)/peak(soft) - (.8*.75)/(.4*1.5)) < .02);
});

test('renders are in tune: roots, transposed keys, zone edges, fractional and clamped pitches', () =>
{
    for (const codec of ['pcm16', 'ima4'])
    {
        const pack = P.samplerDecode(synthetic(codec).bytes);
        for (const pitch of [-4, -1, 0, 1, 2.5, 3, 3.49, 4, 7, 12, 13.2, 20, -9])
        {
            const x = P.samplerRender(pack, pitch, 2), off = centsOff(x, 220*2**(pitch/12));
            assert.ok(Math.abs(off) < 1, `${codec} pitch ${pitch}: ${off.toFixed(2)} cents`);
        }
    }
});

test('the built piano pack, if present, decodes and renders at its calibrated level', { skip: !packFile() && 'no pack built' }, () =>
{
    const bytes = new Uint8Array(fs.readFileSync(packFile())), pack = P.samplerDecode(bytes);
    assert.strictEqual(pack.manifest.codec, 'ima4');
    assert.ok(pack.zones.length >= 12);
    for (let i = 1; i < pack.zones.length; ++i)
        assert.strictEqual(pack.zones[i].lo, pack.zones[i - 1].hi + 1, 'zones are contiguous');
    const a4 = P.samplerRender(pack, 12, 2), peak = a4.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    assert.ok(peak > .25 && peak < .36, 'A4 mf peak ' + peak);
    for (const pitch of [-24, -12, 0, 12, 24, 36])
        for (const bucket of [0, 1, 2, 3])
        {
            const x = P.samplerRender(pack, pitch, bucket);
            assert.ok(x.length > .4*P.musicRate && x.every(Number.isFinite));
        }
});

function packFile()
{
    return [path.join(__dirname, '../packs/piano-upright.mgpk'), path.join(__dirname, '../tools/.cache/packs/piano-upright-ima4.mgpk')].find(f => fs.existsSync(f));
}

// OVERNIGHT 4: the sustain loop. A sine of exactly 100 periods between loopStart and loopEnd
// (so the join is continuous without a crossfade): held for 3 s it keeps its level and shape
// through every wrap, then fades out over the release; a bad loop is refused.
test('a looped layer sustains through its loop, at its level, without a click, then releases', () =>
{
    const period = 64, f = rate/period, ls = 8000, le = ls + 100*period;
    const pcm = Int16Array.from({ length: 16000 }, (_, i) => Math.round(.5*32767*Math.sin(2*Math.PI*i/period)*Math.min(1, i/400)));
    const layer = { pcm, gain: 1, loopStart: ls, loopEnd: le };
    const bytes = packBytes({ id: 'test-loop', codec: 'pcm16', velMap: [0, 0, 0, 0], sampleRate: rate,
        zones: [{ root: 0, lo: -24, hi: 24, cents: 0, layers: [layer] }], source: {} }).bytes;
    const pack = P.samplerDecode(bytes), R = P.musicRate;
    assert.strictEqual(pack.zones[0].layers[0].loopEnd, le);
    for (const pitch of [0, 3.5, -7])
    {
        const out = P.samplerRender(pack, pitch, 2, 3), hz = f*2**(pitch/12);
        assert.strictEqual(out.length, 3*R + Math.round(.2*R), 'held 3 s, plus the release');
        // the level, in 50 ms windows from 0.3 s to the release: within 1% of its mean
        const win = Math.round(.05*R), levels = [];
        for (let at = Math.round(.3*R); at + win <= 3*R; at += win)
        {
            let e = 0;
            for (let i = at; i < at + win; ++i) e += out[i]*out[i];
            levels.push(Math.sqrt(e/win));
        }
        const mean = levels.reduce((a, b) => a + b)/levels.length;
        assert.ok(Math.abs(mean - .5/Math.SQRT2) < .01, `pitch ${pitch}: level ${mean}`);
        assert.ok(levels.every(l => Math.abs(l/mean - 1) < .01), `pitch ${pitch}: the level moves`);
        // no click: no step between samples larger than the sine's own steepest
        const steepest = .5*2*Math.PI*hz/R;
        let worst = 0;
        for (let i = Math.round(.3*R); i < 3*R; ++i) worst = Math.max(worst, Math.abs(out[i] - out[i - 1]));
        assert.ok(worst < 1.02*steepest, `pitch ${pitch}: a step of ${worst} (the sine's steepest ${steepest})`);
        assert.ok(Math.abs(out[out.length - 1]) < 1e-3, 'released to silence');
    }
    // without seconds (or with 0) the layer rings as recorded
    assert.ok(P.samplerRender(pack, 0, 2).length < 2*R);
    // a bad loop is refused
    for (const bad of [{ loopStart: 5, loopEnd: le }, { loopStart: ls, loopEnd: ls + 10 }, { loopStart: ls, loopEnd: 99999 }, { loopStart: ls }])
    {
        const b = packBytes({ id: 'test-loop', codec: 'pcm16', velMap: [0, 0, 0, 0], sampleRate: rate,
            zones: [{ root: 0, lo: -24, hi: 24, cents: 0, layers: [{ pcm, gain: 1, loopEnd: 1, ...bad }] }], source: {} }).bytes;
        assert.throws(() => P.samplerDecode(b), /bad loop|bad layer/, JSON.stringify(bad));
    }
});
