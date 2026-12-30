'use strict';

///////////////////////////////////////////////////////////////////////////////
// sampler.js - the sampled piano: a sample pack (.mgpk) and the notes played from it
//
// A pack is a recorded instrument: one sample per root key and loudness layer, each
// played for the few keys just above its root (only upward transposition) and for the
// root itself. The file (docs/pass-3-contracts.md §6) is the magic 'MGPK', a little-endian
// uint32 manifest length, the JSON manifest, then the sample data. Each layer is stored
// either as 16-bit PCM or as 4-bit IMA-ADPCM in fixed blocks (each block restarts the
// predictor from its own 4-byte header, so an error never runs past a block).
//
// samplerDecode turns the bytes into samples once, when the pack is loaded. Its integer
// decode is exact, the same in every engine (only integer arithmetic), so a pack's notes
// are identical everywhere up to the float resampler. It checks the manifest's every
// count and length before trusting it: a pack may be hostile bytes.
//
// samplerRenderSteps plays one note: the zone holding the key, the layer the velocity
// bucket maps to, resampled from the pack's rate to the player's with a windowed-sinc
// interpolator (no aliasing on the way up), at the layer's calibrated gain, tuned by the
// zone's measured correction. It renders the note's whole natural ring; the bake fades it
// at the note's end, as a damper would (bake.js, type.damp). It is a generator that yields
// every few thousand samples, so a bake never stalls a frame. No Math.random, no clock.
//
// Called from: the pack loader and instruments.js (through the bake's render context);
// tools/build-piano-pack.js and tests/sampler.test.js. Needs musicRate (validate.js) at call time.
///////////////////////////////////////////////////////////////////////////////

const samplerDecoderRev = 1,
    samplerMaxManifest = 1 << 20,       // bytes of JSON
    samplerMaxZones = 128,
    samplerMaxLayers = 8,
    samplerMaxSeconds = 20,             // one layer's sample
    samplerMaxFrames = 1 << 26;         // every layer together (128 MB of Int16)

// IMA-ADPCM's tables (the published algorithm)
const samplerImaSteps = new Int32Array([7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45,
    50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449,
    494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024,
    3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818,
    18500, 20350, 22385, 24623, 27086, 29794, 32767]),
    samplerImaIndex = new Int32Array([-1, -1, -1, -1, 2, 4, 6, 8, -1, -1, -1, -1, 2, 4, 6, 8]);

// the bytes of one IMA-ADPCM layer's block: int16 LE predictor, uint8 step index, a zero
// byte, then blockFrames 4-bit codes, the low nibble first
const samplerImaBlockBytes = blockFrames => 4 + blockFrames/2;

// one IMA-ADPCM code applied to the state { p: predictor, i: step index }; integers only
function samplerImaStep(state, code)
{
    const step = samplerImaSteps[state.i];
    let diff = step >> 3;
    if (code & 1) diff += step >> 2;
    if (code & 2) diff += step >> 1;
    if (code & 4) diff += step;
    let p = code & 8 ? state.p - diff : state.p + diff;
    state.p = p < -32768 ? -32768 : p > 32767 ? 32767 : p;
    const i = state.i + samplerImaIndex[code];
    state.i = i < 0 ? 0 : i > 88 ? 88 : i;
    return state.p;
}

// frames of IMA-ADPCM at bytes[at...] into a new Int16Array (samplerImaStep, inlined: this
// is the whole of a pack's load time)
function samplerImaDecode(bytes, at, frames, blockFrames)
{
    const out = new Int16Array(frames), blockBytes = samplerImaBlockBytes(blockFrames);
    for (let f = 0, block = at; f < frames; f += blockFrames, block += blockBytes)
    {
        let p = (bytes[block] | bytes[block + 1] << 8) << 16 >> 16, index = bytes[block + 2];
        if (index > 88)
            throw new Error('sample pack: bad IMA-ADPCM block');
        const end = Math.min(frames, f + blockFrames);
        for (let k = f, b = block + 4; k < end; ++k)
        {
            const code = (k - f) & 1 ? bytes[b++] >> 4 : bytes[b] & 15, step = samplerImaSteps[index];
            let diff = step >> 3;
            if (code & 1) diff += step >> 2;
            if (code & 2) diff += step >> 1;
            if (code & 4) diff += step;
            p = code & 8 ? p - diff : p + diff;
            p = p < -32768 ? -32768 : p > 32767 ? 32767 : p;
            index += samplerImaIndex[code];
            index = index < 0 ? 0 : index > 88 ? 88 : index;
            out[k] = p;
        }
    }
    return out;
}

// the pack's identity: FNV-1a 32 over the whole file, as 8 hex digits
function samplerHash(bytes)
{
    let h = 0x811C9DC5;
    for (let i = 0; i < bytes.length; ++i)
        h = Math.imul(h ^ bytes[i], 0x01000193);
    return (h >>> 0).toString(16).padStart(8, '0');
}

// a pack's bytes (a Uint8Array) to { id, rev, hash, decoderRev, sampleRate, velMap, zones, manifest };
// throws an Error on anything malformed or past the limits
function samplerDecode(bytes)
{
    const fail = why => { throw new Error('sample pack: ' + why); },
        isInt = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
    if (!(bytes instanceof Uint8Array) || bytes.length < 8)
        fail('too short');
    if (bytes[0] != 77 || bytes[1] != 71 || bytes[2] != 80 || bytes[3] != 75)
        fail('not an MGPK file');
    const length = (bytes[4] | bytes[5] << 8 | bytes[6] << 16 | bytes[7] << 24) >>> 0;
    if (length > samplerMaxManifest || 8 + length > bytes.length)
        fail('bad manifest length');
    let manifest;
    try
    {
        manifest = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(8, 8 + length)));
    }
    catch (e)
    {
        fail('manifest is not JSON');
    }
    const m = manifest, dataStart = 8 + length, dataLength = bytes.length - dataStart;
    if (!m || typeof m != 'object' || m.format !== 1)
        fail('unknown format');
    if (m.codec != 'pcm16' && m.codec != 'ima4')
        fail('unknown codec');
    if (m.decoderRev !== samplerDecoderRev)
        fail('unknown decoder revision');
    if (typeof m.id != 'string' || !/^[a-z0-9-]{1,40}$/.test(m.id) || !isInt(m.rev, 0, 1e6))
        fail('bad id or revision');
    if (!isInt(m.sampleRate, 8000, 96000))
        fail('bad sample rate');
    const blockFrames = m.codec == 'ima4' ? m.blockFrames : 0;
    if (m.codec == 'ima4' && !(isInt(blockFrames, 8, 65536) && blockFrames % 2 == 0))
        fail('bad block size');
    if (!Array.isArray(m.zones) || !m.zones.length || m.zones.length > samplerMaxZones)
        fail('bad zone count');
    const layerCount = Array.isArray(m.zones[0].layers) ? m.zones[0].layers.length : 0;
    if (!isInt(layerCount, 1, samplerMaxLayers))
        fail('bad layer count');
    if (!Array.isArray(m.velMap) || m.velMap.length != 4 || !m.velMap.every(v => isInt(v, 0, layerCount - 1)))
        fail('bad velocity map');

    let total = 0, last = -Infinity;
    const zones = m.zones.map(z =>
    {
        if (!z || !isInt(z.root, -60, 72) || !isInt(z.lo, -72, 84) || !isInt(z.hi, z.lo, 84) || z.lo > z.root || z.hi < z.root)
            fail('bad zone keys');
        if (z.lo <= last)
            fail('zones overlap or are out of order');
        last = z.hi;
        if (typeof z.cents != 'number' || !(Math.abs(z.cents) <= 100))
            fail('bad tuning correction');
        if (!Array.isArray(z.layers) || z.layers.length != layerCount)
            fail('zones differ in layer count');
        const layers = z.layers.map(l =>
        {
            if (!l || !isInt(l.frames, 1, samplerMaxSeconds*m.sampleRate) || !isInt(l.offset, 0, dataLength) || l.offset % 4)
                fail('bad layer');
            const need = m.codec == 'pcm16' ? l.frames*2 : Math.ceil(l.frames/blockFrames)*samplerImaBlockBytes(blockFrames);
            if (l.bytes !== need || l.offset + need > dataLength)
                fail('layer runs past the data');
            if (typeof l.gain != 'number' || !(l.gain >= 0 && l.gain <= 64))
                fail('bad gain');
            if ((total += l.frames) > samplerMaxFrames)
                fail('too many samples');
            // overnight 4: an optional sustain loop, [loopStart, loopEnd) in frames, at least
            // two kernels long, wholly inside the layer
            if ((l.loopStart !== undefined || l.loopEnd !== undefined) &&
                !(isInt(l.loopStart, samplerTaps, l.frames - 1) && isInt(l.loopEnd, l.loopStart + 2*samplerTaps, l.frames)))
                fail('bad loop');
            return l;
        });
        return { z, layers };
    });

    // every check passed: decode
    const decoded = zones.map(({ z, layers }) => ({ root: z.root, lo: z.lo, hi: z.hi, cents: z.cents,
        layers: layers.map(l =>
        {
            const at = dataStart + l.offset;
            let data;
            if (m.codec == 'pcm16')
            {
                data = new Int16Array(l.frames);
                for (let k = 0; k < l.frames; ++k)
                    data[k] = bytes[at + 2*k] | bytes[at + 2*k + 1] << 8 << 16 >> 16;
            }
            else
                data = samplerImaDecode(bytes, at, l.frames, blockFrames);
            return l.loopEnd ? { gain: l.gain, data, loopStart: l.loopStart, loopEnd: l.loopEnd } : { gain: l.gain, data };
        })
    }));
    samplerKernelTable(); // (made now, at load, so no note's render waits for it)
    return { id: m.id, rev: m.rev, hash: samplerHash(bytes), decoderRev: samplerDecoderRev, sampleRate: m.sampleRate,
        velMap: m.velMap.slice(), zones: decoded, manifest: m };
}

// the resampler's kernel: a Kaiser-windowed sinc, samplerTaps long, tabulated at
// samplerPhases fractional positions (made once, on first use)
const samplerTaps = 32, samplerPhases = 4096;
let samplerKernel;
function samplerKernelTable()
{
    if (samplerKernel)
        return samplerKernel;
    const half = samplerTaps/2, beta = 7.5,
        bessel = x => { let s = 1, t = 1; const q = x*x/4; for (let k = 1; k < 20; ++k) s += (t *= q/(k*k)); return s; }, // (I0)
        norm = 1/bessel(beta), table = new Float32Array((samplerPhases + 1)*samplerTaps);
    for (let p = 0; p <= samplerPhases; ++p)
    {
        // taps for an output point p/samplerPhases of the way past input sample half - 1
        let sum = 0;
        const row = new Float64Array(samplerTaps);
        for (let t = 0; t < samplerTaps; ++t)
        {
            const x = t - (half - 1) - p/samplerPhases, r = x/half;
            row[t] = (x ? Math.sin(Math.PI*x)/(Math.PI*x) : 1)*(Math.abs(r) < 1 ? bessel(beta*Math.sqrt(1 - r*r))*norm : 0);
            sum += row[t];
        }
        for (let t = 0; t < samplerTaps; ++t)
            table[p*samplerTaps + t] = row[t]/sum; // (each phase sums to exactly unity gain at DC)
    }
    return samplerKernel = table;
}

// the zone that plays a key: the one holding it, else the nearest (a pack's range is clamped)
function samplerZone(pack, key)
{
    let best = pack.zones[0], distance = Infinity;
    for (const zone of pack.zones)
    {
        const d = key < zone.lo ? zone.lo - key : key > zone.hi ? key - zone.hi : 0;
        if (d < distance)
            best = zone, distance = d;
    }
    return best;
}

// the kernel at u input samples from the output point (|u| < samplerTaps/2), from the table
function samplerKernelAt(kernel, u)
{
    const w = u + samplerTaps/2 - 1, t = Math.ceil(w);
    return t >= 0 && t < samplerTaps ? kernel[Math.round((t - w)*samplerPhases)*samplerTaps + t] : 0;
}

// one note: pitch in semitones from A3 (may be fractional), velBucket 0 to 3. Yields as it
// works; returns a Float32Array at musicRate, the note's whole ring (at most 8 seconds, as the
// DSP piano: only a key far below the pack's range would ring longer)
// seconds (overnight 4): a held note's length. A layer with a sustain loop plays its attack,
// then loops for as long as the note is held, then fades over samplerRelease; a layer
// without one ignores it and rings as recorded.
const samplerRelease = .2; // seconds
// tune: semitones on top of the pitch, the recording still the pitch's own (a drum's tuning knob, a copy to beat against)
function* samplerRenderSteps(pack, pitch, velBucket, seconds = 0, tune = 0)
{
    isFinite(pitch) || (pitch = 0);
    const bucket = Math.min(3, Math.max(0, Math.round(velBucket) || 0)),
        zone = samplerZone(pack, Math.round(pitch)), layer = zone.layers[pack.velMap[bucket]] || zone.layers[0],
        data = layer.data, frames = data.length, kernel = samplerKernelTable(), half = samplerTaps/2,
        step = 2**((pitch + tune - zone.root - zone.cents/100)/12)*pack.sampleRate/musicRate, // input samples per output sample
        scale = layer.gain/32768;
    if (layer.loopEnd && seconds > 0)
        return yield* samplerLoopSteps(layer, step, seconds);
    const length = Math.max(0, Math.min(8*musicRate, Math.floor((frames - 1)/step) + 1)),
        out = new Float32Array(length);

    // stepping up through the input (the usual case: the pack's rate is the lower)
    if (step <= 1)
        for (let i = 0; i < length;)
        {
            const end = Math.min(length, i ? i + 8192 : 64); // (the first few taps reach before the data)
            for (i = samplerRun(out, i, end, data, frames, kernel, step, scale); i < end; ++i)
            {
                const position = i*step, whole = Math.floor(position),
                    row = Math.round((position - whole)*samplerPhases)*samplerTaps, first = whole - (half - 1);
                let sum = 0;
                if (first >= 0 && first + samplerTaps <= frames)
                    for (let t = 0; t < samplerTaps; ++t)
                        sum += kernel[row + t]*data[first + t];
                else
                    for (let t = 0; t < samplerTaps; ++t)
                    {
                        const k = first + t;
                        if (k >= 0 && k < frames)
                            sum += kernel[row + t]*data[k];
                    }
                out[i] = sum*scale;
            }
            yield;
        }
    // skipping through it (a key far above the pack's range): the kernel stretched by the
    // step, so its cutoff falls to the player's half rate and nothing aliases
    else
        for (let i = 0; i < length;)
        {
            for (const end = Math.min(length, i + Math.max(256, Math.floor(8192/step))); i < end; ++i)
            {
                const position = i*step, reach = half*step;
                let sum = 0;
                for (let k = Math.max(0, Math.ceil(position - reach)), last = Math.min(frames - 1, Math.floor(position + reach)); k <= last; ++k)
                    sum += samplerKernelAt(kernel, (k - position)/step)*data[k];
                out[i] = sum*scale/step;
            }
            yield;
        }

    // cut short (a far-low key): 10 ms out, no click
    if (length < Math.floor((frames - 1)/step) + 1)
        for (let i = 0, fade = Math.min(length, Math.round(.01*musicRate)); i < fade; ++i)
            out[length - 1 - i] *= i/fade;
    return out;
}

// four output samples a turn, each the sum of its own 32 taps in order (one alone waits for each
// addition before the next; four abreast fill the wait). From i, all inside the data; returns
// how far it got (what is left, at either end, is the caller's)
function samplerRun(out, i, end, data, frames, kernel, step, scale)
{
    const reach = samplerTaps/2 - 1;
    if (Math.floor(i*step) < reach)
        return i;
    for (; i + 4 <= end && Math.floor((i + 3)*step) - reach + samplerTaps <= frames; i += 4)
        samplerFour(out, i, i*step, (i + 1)*step, (i + 2)*step, (i + 3)*step, data, kernel, scale);
    return i;
}
function samplerFour(out, i, pA, pB, pC, pD, data, kernel, scale)
{
    const wA = Math.floor(pA), wB = Math.floor(pB), wC = Math.floor(pC), wD = Math.floor(pD), reach = samplerTaps/2 - 1,
        fA = wA - reach, fB = wB - reach, fC = wC - reach, fD = wD - reach,
        rA = Math.round((pA - wA)*samplerPhases)*samplerTaps, rB = Math.round((pB - wB)*samplerPhases)*samplerTaps,
        rC = Math.round((pC - wC)*samplerPhases)*samplerTaps, rD = Math.round((pD - wD)*samplerPhases)*samplerTaps;
    let a = 0, b = 0, c = 0, d = 0;
    for (let t = 0; t < samplerTaps; ++t)
    {
        a += kernel[rA + t]*data[fA + t];
        b += kernel[rB + t]*data[fB + t];
        c += kernel[rC + t]*data[fC + t];
        d += kernel[rD + t]*data[fD + t];
    }
    out[i] = a*scale;
    out[i + 1] = b*scale;
    out[i + 2] = c*scale;
    out[i + 3] = d*scale;
}
// the same in a looped layer, from i to end (a multiple of four apart), none of whose taps reach a join
function samplerLoopRun(out, i, end, data, kernel, step, scale, ls, le, span)
{
    for (; i < end; i += 4)
        samplerFour(out, i, samplerLoopAt(i, step, ls, le, span), samplerLoopAt(i + 1, step, ls, le, span),
            samplerLoopAt(i + 2, step, ls, le, span), samplerLoopAt(i + 3, step, ls, le, span), data, kernel, scale);
    return i;
}
// where a looped layer is read for an output sample
function samplerLoopAt(i, step, ls, le, span)
{
    const position = i*step;
    return position >= le ? ls + (position - ls) % span : position;
}
// one output sample of a looped layer, its taps wherever they fall
function samplerLoopSample(position, data, kernel, le, span)
{
    const whole = Math.floor(position), row = Math.round((position - whole)*samplerPhases)*samplerTaps, first = whole - (samplerTaps/2 - 1);
    let sum = 0;
    for (let t = 0; t < samplerTaps; ++t)
    {
        const k = first + t;
        k >= 0 && (sum += kernel[row + t]*data[k >= le ? k - span : k]);
    }
    return sum;
}

// a looped layer held for seconds: the read position runs through the attack into the loop
// and goes round it; a kernel tap past the loop's end reads from just past its start (the
// builder baked a crossfade into the data before loopEnd, so the join is continuous). Then
// the release: a raised-cosine fade over samplerRelease.
function* samplerLoopSteps(layer, step, seconds)
{
    const data = layer.data, frames = data.length, ls = layer.loopStart, le = layer.loopEnd, span = le - ls,
        kernel = samplerKernelTable(), half = samplerTaps/2, scale = layer.gain/32768,
        release = Math.round(samplerRelease*musicRate),
        hold = Math.min(Math.round(seconds*musicRate), samplerMaxSeconds*musicRate - release),
        length = Math.max(0, hold + release), out = new Float32Array(length),
        tap = k => data[k >= le ? k - span : k];
    for (let i = 0; i < length;)
    {
        const end = Math.min(length, i + Math.max(256, Math.floor(8192/Math.max(1, step))));
        if (step <= 1)
        {
            // straight stretches at full speed, the notes' few samples about the joins one by one
            while (i < end)
            {
                const position = samplerLoopAt(i, step, ls, le, span), first = Math.floor(position) - (half - 1),
                    run = first < 0 ? 0 : Math.min(end - i, Math.floor((le - samplerTaps - 1 - first)/step) - 1);
                if (run >= 4)
                    i = samplerLoopRun(out, i, i + (run & ~3), data, kernel, step, scale, ls, le, span);
                else
                    out[i] = samplerLoopSample(position, data, kernel, le, span)*scale, ++i;
            }
        }
        else
            for (; i < end; ++i)
            {
                const position = samplerLoopAt(i, step, ls, le, span), reach = half*step;
                let sum = 0;
                for (let k = Math.max(0, Math.ceil(position - reach)), last = Math.floor(position + reach); k <= last; ++k)
                    sum += samplerKernelAt(kernel, (k - position)/step)*tap(k >= le + span ? k - span : k); // (a stretched kernel may reach a whole loop past the end)
                out[i] = sum*scale/step;
            }
        yield;
    }
    for (let i = Math.max(0, hold); i < length; ++i)
        out[i] *= .5 + .5*Math.cos(Math.PI*(i - hold + 1)/release);
    return out;
}

// the same, at once (tools and tests)
function samplerRender(pack, pitch, velBucket, seconds)
{
    for (const steps = samplerRenderSteps(pack, pitch, velBucket, seconds);;)
    {
        const s = steps.next();
        if (s.done)
            return s.value;
    }
}
