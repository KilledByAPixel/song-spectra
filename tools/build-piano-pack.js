'use strict';

///////////////////////////////////////////////////////////////////////////////
// build-piano-pack.js - measures the two VSCO-2 CE uprights and builds .mgpk sample packs
//
// Reads tools/.cache/vsco2/ (made by tools/fetch-piano-sources.js). For each candidate:
//
// 1. the pitch map comes from the source's own metadata: Upright Piano's MappingChart.txt
//    (file number -> MIDI key), Upright Nr1's note names (C4 = MIDI 60 assumed, then
//    checked: every sample's pitch is measured and must land on its mapped key);
// 2. every sample is measured: fundamental (partial 1, FFT peak, cents from 12-TET A440),
//    a coarse pitch-class/octave check, peak, clipping, RMS of the first second, noise in
//    the last 200 ms and before the attack, time to -60 dB, and the stereo channels'
//    correlation (whether summing to mono would cancel anything);
// 3. the pack: one root about every 4 semitones over the target range, each zone played
//    only upward from its root; mono; antialiased (Kaiser-windowed sinc, polyphase)
//    resampling to 24 kHz; trimmed to the register's natural decay with a short fade;
//    one gain per velocity layer for the whole pack (no per-note normalization), layers
//    loudness-matched to each other, the mid (A4) mf layer peaking at .3; each zone's
//    measured tuning stored as a correction;
// 4. written twice: pcm16 (the quality reference) and ima4 (IMA-ADPCM, the shipping
//    candidate), and the ima4 error against pcm16 is measured;
// 5. comparison WAVs (rendered through src/player/sampler.js) to judge by ear.
//
// Outputs: packs/piano-upright.mgpk (the pack that ships, ima4; only with --ship), tools/.cache/packs/*
// (everything else), tools/.cache/piano-report.json, renders/piano-samples/ (git-ignored).
//
// Run: node tools/build-piano-pack.js [--ship]
///////////////////////////////////////////////////////////////////////////////

const fs = require('fs'), path = require('path'), crypto = require('crypto');

const root = path.join(__dirname, '..'), cache = path.join(__dirname, '.cache'), source = path.join(cache, 'vsco2'),
    outRate = 24000, blockFrames = 1024, packRev = 1,
    targetKeys = [29, 96],           // MIDI keys covered by the zones (F1..C7; A1..A6 plus margins)
    rootSpan = [33, 96];             // roots are chosen in here, about every 4 semitones
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const db = x => 20*Math.log10(Math.max(x, 1e-12));

// the player, loaded as the game gets it (validate.js for musicRate, then sampler.js)
const player = new Function(['validate', 'sampler'].map(f => fs.readFileSync(path.join(root, 'src/player', f + '.js'), 'utf8')).join('\n') +
    '\nreturn { musicRate, samplerDecode, samplerRender, samplerHash, samplerImaStep, samplerImaBlockBytes, samplerDecoderRev };')();
const { wavBytes } = require(path.join(root, 'src/wav.js'));

///////////////////////////////////////////////////////////////////////////////
// WAV in

function readWav(file)
{
    const b = fs.readFileSync(file), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    if (b.toString('latin1', 0, 4) != 'RIFF' || b.toString('latin1', 8, 12) != 'WAVE')
        throw new Error(file + ': not a WAV');
    let fmt, data;
    for (let at = 12; at + 8 <= b.length;)
    {
        const id = b.toString('latin1', at, at + 4), size = v.getUint32(at + 4, true);
        if (id == 'fmt ')
            fmt = { format: v.getUint16(at + 8, true), channels: v.getUint16(at + 10, true), rate: v.getUint32(at + 12, true), bits: v.getUint16(at + 22, true) };
        if (id == 'data')
            data = { at: at + 8, size: Math.min(size, b.length - at - 8) };
        at += 8 + size + (size & 1);
    }
    if (!fmt || !data || fmt.format != 1 || ![16, 24].includes(fmt.bits))
        throw new Error(file + ': unsupported WAV ' + JSON.stringify(fmt));
    const width = fmt.bits/8, frames = Math.floor(data.size/(width*fmt.channels)),
        channels = Array.from({ length: fmt.channels }, () => new Float64Array(frames));
    for (let i = 0; i < frames; ++i)
        for (let c = 0; c < fmt.channels; ++c)
        {
            const at = data.at + (i*fmt.channels + c)*width;
            channels[c][i] = width == 2 ? v.getInt16(at, true)/32768 : ((b[at] | b[at + 1] << 8 | b[at + 2] << 16) << 8 >> 8)/8388608;
        }
    return { rate: fmt.rate, bits: fmt.bits, channels };
}

///////////////////////////////////////////////////////////////////////////////
// analysis

// in-place radix-2 FFT of re/im (length a power of 2)
function fft(re, im)
{
    const n = re.length;
    for (let i = 1, j = 0; i < n; ++i)
    {
        let bit = n >> 1;
        for (; j & bit; bit >>= 1)
            j ^= bit;
        j ^= bit;
        if (i < j)
        {
            [re[i], re[j]] = [re[j], re[i]];
            [im[i], im[j]] = [im[j], im[i]];
        }
    }
    for (let len = 2; len <= n; len <<= 1)
    {
        const a = -2*Math.PI/len, wr = Math.cos(a), wi = Math.sin(a);
        for (let i = 0; i < n; i += len)
        {
            let cr = 1, ci = 0;
            for (let k = 0; k < len/2; ++k)
            {
                const p = i + k, q = p + len/2, tr = re[q]*cr - im[q]*ci, ti = re[q]*ci + im[q]*cr;
                re[q] = re[p] - tr; im[q] = im[p] - ti;
                re[p] += tr; im[p] += ti;
                const t = cr*wr - ci*wi;
                ci = cr*wi + ci*wr;
                cr = t;
            }
        }
    }
}

// the magnitude spectrum of x[from, from + length) (Hann window, zero-padded to size)
function spectrum(x, from, length, size)
{
    const re = new Float64Array(size), im = new Float64Array(size);
    for (let i = 0; i < length && from + i < x.length; ++i)
        re[i] = x[from + i]*(.5 - .5*Math.cos(2*Math.PI*i/(length - 1)));
    fft(re, im);
    const mag = new Float64Array(size/2);
    for (let i = 0; i < size/2; ++i)
        mag[i] = Math.hypot(re[i], im[i]);
    return mag;
}

// the strongest peak of mag between lo and hi Hz, refined by a parabola through log magnitudes;
// also the power-weighted mean frequency within 30 cents of it (centroid): a key's two or three
// unison strings beat, splitting a partial into near-equal peaks, and the strongest of those
// can flip between renders while their mean, what the ear follows, does not
function peakIn(mag, rate, size, lo, hi)
{
    const binHz = rate/size, a = Math.max(2, Math.floor(lo/binHz)), b = Math.min(mag.length - 3, Math.ceil(hi/binHz));
    let best = a;
    for (let i = a; i <= b; ++i)
        if (mag[i] > mag[best])
            best = i;
    const y0 = Math.log(mag[best - 1] + 1e-20), y1 = Math.log(mag[best] + 1e-20), y2 = Math.log(mag[best + 1] + 1e-20),
        d = (y0 - 2*y1 + y2) ? .5*(y0 - y2)/(y0 - 2*y1 + y2) : 0;
    const hz = (best + d)*binHz, c0 = Math.max(1, Math.floor(hz*2**(-30/1200)/binHz)), c1 = Math.min(mag.length - 1, Math.ceil(hz*2**(30/1200)/binHz));
    let sp = 0, sw = 0;
    for (let i = c0; i <= c1; ++i)
        sp += mag[i]*mag[i], sw += mag[i]*mag[i]*i;
    return { hz, centroid: sw/sp*binHz, mag: mag[best], edge: best == a || best == b };
}

const keyHz = key => 440*2**((key - 69)/12), centsOf = (hz, key) => 1200*Math.log2(hz/keyHz(key));

// the fundamental of x near MIDI key. Partials are tracked upward, each predicted from a
// stiff-string fit f_n = n*f0*sqrt(1 + B*n^2) of those already found ((f_n/n)^2 is linear in
// n^2), and kept if they stand >= 15 dB above the spectrum around them. The tuning is
// partial 1 itself when it is clear (>= 20 dB prominent, within 30 dB of the strongest
// partial), else the fit's f0 (a weak bass fundamental is unreliable on its own). Partial
// frequencies are the centroids (see peakIn). The map is verified if partial 1 or two odd
// partials are found and no peak at f0/2 or 3f0/2 comes within 25 dB of the strongest partial
// (an octave error would put a partial there, or leave the odd ones missing)
function measurePitch(x, rate, from, key)
{
    const length = Math.min(Math.round(2*rate), x.length - from), size = 1 << 19, binHz = rate/size,
        mag = spectrum(x, from, length, size), f = keyHz(key),
        at = (hz, cents) => peakIn(mag, rate, size, hz*2**(-cents/1200), hz*2**(cents/1200)),
        prominence = p =>
        {
            const a = Math.max(1, Math.floor(p.hz*2**(-3/12)/binHz)), b = Math.min(mag.length - 1, Math.ceil(p.hz*2**(3/12)/binHz)),
                around = Array.from(mag.subarray(a, b)).sort((u, v) => u - v);
            return db(p.mag/(around[around.length >> 1] + 1e-20));
        };
    const found = [];
    let f0 = f, B = 0;
    for (let n = 1; n <= 16; ++n)
    {
        const predicted = n*f0*Math.sqrt(1 + B*n*n);
        if (predicted > Math.min(10000, .45*rate))
            break;
        const p = at(predicted, n == 1 ? 60 : found.length ? 35 : 60), prom = prominence(p);
        if (p.edge || prom < 15)
            continue;
        found.push({ n, hz: p.centroid, mag: p.mag, prom });
        // refit: (hz/n)^2 = f0^2 + f0^2*B*n^2
        if (found.length == 1)
            f0 = p.hz/n;
        else
        {
            const xs = found.map(q => q.n*q.n), ys = found.map(q => (q.hz/q.n)**2), m = xs.length,
                mx = xs.reduce((s, v) => s + v, 0)/m, my = ys.reduce((s, v) => s + v, 0)/m,
                sxx = xs.reduce((s, v) => s + (v - mx)**2, 0), sxy = xs.reduce((s, v, i) => s + (v - mx)*(ys[i] - my), 0),
                slope = sxx ? sxy/sxx : 0, icept = my - slope*mx;
            if (icept > 0)
                f0 = Math.sqrt(icept), B = Math.max(0, slope/icept);
        }
    }
    const strongest = Math.max(...found.map(q => q.mag), 1e-20), p1 = found.find(q => q.n == 1),
        p1dB = p1 ? db(p1.mag/strongest) : -Infinity, clear = p1 && p1.prom >= 20 && p1dB >= -30,
        hz = clear ? p1.hz : f0, odd = found.filter(q => q.n % 2).length,
        sub = Math.max(...[hz/2, 1.5*hz].map(h => at(h, 40)).map(p => prominence(p) >= 15 ? db(p.mag/strongest) : -Infinity)),
        verified = (!!p1 || odd >= 2) && sub < -25 && found.length >= 2 && Math.abs(centsOf(hz, key)) < 50;
    return { cents: centsOf(hz, key), method: clear ? 'partial 1' : 'fit', cents1: p1 ? centsOf(p1.hz, key) : null,
        centsFit: centsOf(f0, key), B, partials: found.length, p1dB, p1prom: p1 ? p1.prom : null, subProm: sub, verified };
}

const rms = (x, from, to) => { let s = 0; from = Math.max(0, from); to = Math.min(x.length, to); for (let i = from; i < to; ++i) s += x[i]*x[i]; return to > from ? Math.sqrt(s/(to - from)) : 0; };

// the RMS of x[from, from + length) without its tones: the power spectrum's running median over
// a third of an octave (which steps over partial peaks) integrated, over ln 2 (the median of a
// noise bin's power is ln 2 times its mean). A supplementary figure: the brief's noise check
// uses the plain RMS, which counts a note still ringing at the file's end as noise
function nonTonalRms(x, from, length, rate)
{
    const size = 1 << Math.ceil(Math.log2(length)), mag = spectrum(x, from, length, size), binHz = rate/size;
    let w2 = 0;
    for (let i = 0; i < length; ++i)
        w2 += (.5 - .5*Math.cos(2*Math.PI*i/(length - 1)))**2;
    let total = 0;
    for (let k = 1; k < mag.length; k += 8) // (every 8th bin, weighted 8: the median moves slowly)
    {
        const hz = k*binHz, a = Math.max(1, Math.floor(hz*2**(-1/6)/binHz)), b = Math.min(mag.length - 1, Math.max(a + 4, Math.ceil(hz*2**(1/6)/binHz)));
        const band = Array.from(mag.subarray(a, b + 1), v => v*v).sort((u, v) => u - v);
        total += 8*band[band.length >> 1]/Math.LN2;
    }
    // Parseval: sum over all bins of |X|^2 = size*sum(x^2 w^2); half the bins hold half the power
    return Math.sqrt(2*total/(size*w2));
}

// a sample's measurements (x is the mono signal used for the pack)
function measure(x, rate, key)
{
    let peak = 0;
    for (const v of x)
        peak = Math.max(peak, Math.abs(v));
    let onset = 0;
    while (onset < x.length && Math.abs(x[onset]) < .1*peak)
        ++onset;
    const win = Math.round(.02*rate), env = [];
    for (let i = onset; i + win <= x.length; i += win)
        env.push(rms(x, i, i + win));
    const envPeak = Math.max(...env);
    let to60 = env.length - 1;
    while (to60 > 0 && env[to60] < envPeak*1e-3)
        --to60;
    const tail = rms(x, x.length - Math.round(.2*rate), x.length), tailBroad = nonTonalRms(x, x.length - Math.round(.2*rate), Math.round(.2*rate), rate),
        preEnd = onset - Math.round(.005*rate), pre = preEnd >= Math.round(.02*rate) ? rms(x, 0, preEnd) : null;
    return { peak, onset, onsetMs: 1000*onset/rate, seconds: x.length/rate, rms1: rms(x, onset, onset + rate),
        to60: (to60 + 1)*win/rate, reaches60: to60 < env.length - 1, envPeak, env, win,
        tailDb: db(tail), tailRel: db(tail/peak), tailBroadDb: db(tailBroad), tailBroadRel: db(tailBroad/peak), preDb: pre == null ? null : db(pre), preRel: pre == null ? null : db(pre/peak),
        pitch: measurePitch(x, rate, onset + Math.round(.1*rate), key) };
}

// what summing the channels does: (L+R)/2's energy against the channels' mean energy, in dB
// (0 = identical, -3 = uncorrelated, below -3 = cancelling), broadband and above ~3 kHz
// (lag: R is read lag samples later than L)
function stereoCheck(l, r, from, to, lag = 0)
{
    let el = 0, er = 0, es = 0, hl = 0, hr = 0, hs = 0;
    const R = i => r[i + lag] || 0;
    for (let i = Math.max(1, from); i < Math.min(l.length, to); ++i)
    {
        el += l[i]*l[i]; er += R(i)**2; es += (.5*(l[i] + R(i)))**2;
        const dl = l[i] - l[i - 1], dr = R(i) - R(i - 1); // (a first difference: a rising tilt that favours the highs)
        hl += dl*dl; hr += dr*dr; hs += (.5*(dl + dr))**2;
    }
    return { broad: 10*Math.log10(es/((el + er)/2)), high: 10*Math.log10(hs/((hl + hr)/2)), balance: 10*Math.log10(el/er) };
}

// the lag (samples, within +-5 ms) at which R best matches L over [from, from + length):
// the peak of their cross-correlation, by FFT
function stereoLag(l, r, from, length, rate)
{
    const size = 1 << Math.ceil(Math.log2(2*length)), lr = new Float64Array(size), li = new Float64Array(size),
        rr = new Float64Array(size), ri = new Float64Array(size), range = Math.round(.005*rate);
    for (let i = 0; i < length && from + i < l.length; ++i)
        lr[i] = l[from + i], rr[i] = r[from + i];
    fft(lr, li);
    fft(rr, ri);
    // conj(L)*R, then the inverse by the conjugate trick
    const cr = new Float64Array(size), ci = new Float64Array(size);
    for (let k = 0; k < size; ++k)
        cr[k] = lr[k]*rr[k] + li[k]*ri[k], ci[k] = -(lr[k]*ri[k] - li[k]*rr[k]);
    fft(cr, ci);
    let best = 0, bestValue = -Infinity;
    for (let lag = -range; lag <= range; ++lag)
    {
        const v = cr[(lag + size) % size];
        if (v > bestValue)
            bestValue = v, best = lag;
    }
    return best;
}

///////////////////////////////////////////////////////////////////////////////
// resampling: rate -> outRate with a polyphase Kaiser-windowed sinc lowpass

const gcd = (a, b) => b ? gcd(b, a % b) : a;
function bessel0(x) { let s = 1, t = 1; for (let k = 1; k < 40; ++k) s += (t *= (x/(2*k))**2); return s; }

// passband to 10.5 kHz, half-amplitude at 11.25 kHz, stopband from 12 kHz (outRate/2), ~-90 dB
function resample(x, rate)
{
    const g = gcd(rate, outRate), up = outRate/g, down = rate/g, // out[n] is at input position n*down/up
        cutoff = 11250/rate, transition = 1500/rate, beta = 8.96,
        taps = Math.ceil((90 - 8)/(2.285*2*Math.PI*transition)) | 1, half = (taps - 1)/2,
        kernel = [];
    for (let p = 0; p < up; ++p)
    {
        // the taps for fractional position p/up, over inputs whole - half .. whole + half
        const row = new Float64Array(taps + 1), frac = p/up;
        for (let t = 0; t <= taps; ++t)
        {
            const d = t - half - frac, r = d/(half + 1);
            row[t] = (d ? Math.sin(2*Math.PI*cutoff*d)/(Math.PI*d) : 2*cutoff)*(Math.abs(r) < 1 ? bessel0(beta*Math.sqrt(1 - r*r))/bessel0(beta) : 0);
        }
        kernel.push(row);
    }
    const length = Math.floor((x.length - 1)*up/down) + 1, out = new Float64Array(length);
    for (let n = 0; n < length; ++n)
    {
        const whole = Math.floor(n*down/up), row = kernel[n*down % up], first = whole - half;
        let sum = 0;
        for (let t = 0; t <= taps; ++t)
        {
            const k = first + t;
            if (k >= 0 && k < x.length)
                sum += row[t]*x[k];
        }
        out[n] = sum;
    }
    return { out, taps };
}

///////////////////////////////////////////////////////////////////////////////
// IMA-ADPCM encoder: per block, the header carries the exact previous source sample as the
// predictor and the running step index; each code is the one (of 16) nearest the source

function imaEncode(pcm)
{
    const blocks = Math.ceil(pcm.length/blockFrames), blockBytes = player.samplerImaBlockBytes(blockFrames),
        out = new Uint8Array(blocks*blockBytes), recon = new Int16Array(pcm.length);
    let index = 0;
    for (let b = 0; b < blocks; ++b)
    {
        const f0 = b*blockFrames, at = b*blockBytes, prev = f0 ? pcm[f0 - 1] : 0;
        out[at] = prev & 255; out[at + 1] = prev >> 8 & 255; out[at + 2] = index; out[at + 3] = 0;
        const state = { p: prev, i: index };
        for (let k = f0; k < Math.min(pcm.length, f0 + blockFrames); ++k)
        {
            let best = 0, bestErr = Infinity;
            for (let code = 0; code < 16; ++code)
            {
                const trial = { p: state.p, i: state.i }, err = Math.abs(player.samplerImaStep(trial, code) - pcm[k]);
                if (err < bestErr)
                    best = code, bestErr = err;
            }
            recon[k] = player.samplerImaStep(state, best);
            out[at + 4 + ((k - f0) >> 1)] |= (k - f0) & 1 ? best << 4 : best;
        }
        index = state.i;
    }
    return { bytes: out, recon };
}

///////////////////////////////////////////////////////////////////////////////
// the .mgpk writer (the format: src/player/sampler.js). spec: { id, rev, codec: 'pcm16' | 'ima4',
// velMap, sampleRate, zones: [{ root, lo, hi, cents, layers: [{ pcm: Int16Array, gain }] }],
// source }. Returns { bytes, layers: [zone][layer] { pcm, recon } } (recon: what the decoder
// will give back, the pcm itself for pcm16)

function packBytes(spec)
{
    const chunks = [], layers = [];
    let offset = 0;
    const zones = spec.zones.map(z =>
    {
        const built = z.layers.map(L =>
        {
            let data, recon = L.pcm;
            if (spec.codec == 'pcm16')
            {
                data = new Uint8Array(L.pcm.length*2);
                for (let i = 0; i < L.pcm.length; ++i)
                    data[2*i] = L.pcm[i] & 255, data[2*i + 1] = L.pcm[i] >> 8 & 255;
            }
            else
                ({ bytes: data, recon } = imaEncode(L.pcm));
            const padded = new Uint8Array(Math.ceil(data.length/4)*4);
            padded.set(data);
            chunks.push(padded);
            const entry = { offset, bytes: data.length, frames: L.pcm.length, gain: L.gain,
                ...(L.loopEnd ? { loopStart: L.loopStart, loopEnd: L.loopEnd } : {}) }; // (overnight 4: a sustain loop)
            offset += padded.length;
            return { entry, recon, pcm: L.pcm };
        });
        layers.push(built.map(({ pcm, recon }) => ({ pcm, recon })));
        return { root: z.root, lo: z.lo, hi: z.hi, cents: z.cents, layers: built.map(b => b.entry) };
    });
    const manifest = { format: 1, id: spec.id, rev: spec.rev ?? packRev, codec: spec.codec, decoderRev: player.samplerDecoderRev,
        sampleRate: spec.sampleRate ?? outRate, blockFrames: spec.codec == 'ima4' ? blockFrames : 0, velMap: spec.velMap, zones, source: spec.source };
    let json = Buffer.from(JSON.stringify(manifest), 'utf8');
    json = Buffer.concat([json, Buffer.from(' '.repeat((4 - (8 + json.length) % 4) % 4))]); // (the data starts 4-byte aligned)
    const head = Buffer.alloc(8);
    head.write('MGPK', 0, 'latin1');
    head.writeUInt32LE(json.length, 4);
    return { bytes: new Uint8Array(Buffer.concat([head, json, ...chunks.map(c => Buffer.from(c.buffer, c.byteOffset, c.length))])), layers };
}

///////////////////////////////////////////////////////////////////////////////
// the two candidates and their pitch maps

const noteNames = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
let files; // (tools/.cache/vsco2/files.json, read by main)
const shaOf = p => files.files.find(f => f.path == p).sha256;

function candidates()
{
    const list = [];

    // Upright Piano: MappingChart.txt says "Notation=KeyNumber": file number -> MIDI key
    {
        const folder = 'Keys/Upright Piano', chart = {};
        for (const line of fs.readFileSync(path.join(source, folder, 'MappingChart.txt'), 'utf8').split(/\r?\n/))
        {
            const m = /^(\d{3})=(\d+)$/.exec(line.trim());
            m && (chart[m[1]] = +m[2]);
        }
        const samples = [];
        for (const f of files.files.filter(f => f.path.startsWith(folder + '/') && f.path.endsWith('.wav')))
        {
            const m = /Player_dyn(\d)_rr(\d)_(\d{3})\.wav$/.exec(f.path);
            if (!m || !(m[3] in chart))
                throw new Error('unmapped file ' + f.path);
            samples.push({ path: f.path, layer: m[1] - 1, layerName: 'dyn' + m[1], rr: +m[2], key: chart[m[3]] });
        }
        list.push({ id: 'upright', folder, mapping: 'MappingChart.txt (file number to MIDI key)', layerNames: ['dyn1', 'dyn2', 'dyn3'], samples });
    }

    // Upright Nr1: note names in the file names (scientific pitch, C4 = MIDI 60; verified by measurement)
    {
        const folder = 'Keys/Upright Nr1', order = ['pp', 'mf', 'f'], samples = [];
        for (const f of files.files.filter(f => f.path.startsWith(folder + '/') && f.path.endsWith('.wav')))
        {
            const m = /UR1_([A-G]#?)(-?\d)_(pp|mf|f)_RR(\d)\.wav$/.exec(f.path);
            if (!m)
                throw new Error('unparsed file ' + f.path);
            samples.push({ path: f.path, layer: order.indexOf(m[3]), layerName: m[3], rr: +m[4], key: 12*(+m[2] + 1) + noteNames[m[1]] });
        }
        list.push({ id: 'upright-nr1', folder, mapping: 'note names in file names (C4 = MIDI 60), no chart shipped', layerNames: order, samples });
    }
    return list;
}

///////////////////////////////////////////////////////////////////////////////
// building

// the register's natural length (seconds): ~4 s low, ~2.5 s at A4, ~1.2 s high
function registerSeconds(key)
{
    const points = [[33, 4], [57, 3], [69, 2.5], [81, 1.8], [93, 1.2]];
    if (key <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; ++i)
        if (key <= points[i][0])
        {
            const [k0, s0] = points[i - 1], [k1, s1] = points[i];
            return s0 + (s1 - s0)*(key - k0)/(k1 - k0);
        }
    return points[points.length - 1][1];
}

// the roots: every source root in rootSpan, thinned to no closer than 4 semitones
function chooseRoots(keys)
{
    const sorted = [...new Set(keys)].filter(k => k >= rootSpan[0] - 4 && k <= rootSpan[1]).sort((a, b) => a - b), roots = [];
    // the lowest root at or below rootSpan[0] (else the lowest there is), then upward
    let start = sorted.filter(k => k <= rootSpan[0]).pop() ?? sorted[0];
    for (const k of sorted)
        if (k >= start && (!roots.length || k - roots[roots.length - 1] >= 4))
            roots.push(k);
    return roots;
}

function build(candidate)
{
    const report = { id: candidate.id, folder: candidate.folder, mapping: candidate.mapping, layerNames: candidate.layerNames, samples: [] };
    const layers = candidate.layerNames.length;

    // measure every sample in the folder (mono = (L+R)/2 unless the stereo check says otherwise)
    const loaded = new Map;
    for (const s of candidate.samples.sort((a, b) => a.key - b.key || a.layer - b.layer || a.rr - b.rr))
    {
        const wav = readWav(path.join(source, ...s.path.split('/')));
        // the channels are two spaced microphones: summed as they are, some notes cancel (see
        // the report), so R is first delay-aligned to L at their cross-correlation peak
        const [l, r = l] = wav.channels, plain = l.map((v, i) => .5*(v + r[i])), first = measure(plain, wav.rate, s.key),
            lag = stereoLag(l, r, first.onset, wav.rate, wav.rate), mono = l.map((v, i) => .5*(v + (r[i + lag] || 0)));
        const m = measure(mono, wav.rate, s.key), stereo = stereoCheck(l, r, first.onset, first.onset + wav.rate),
            aligned = stereoCheck(l, r, first.onset, first.onset + wav.rate, lag);
        let clipped = 0;
        for (const c of wav.channels)
            for (const v of c)
                Math.abs(v) >= .999 && ++clipped;
        const row = { path: s.path, key: s.key, layer: s.layer, layerName: s.layerName, rr: s.rr, rate: wav.rate, bits: wav.bits,
            channels: wav.channels.length, seconds: +m.seconds.toFixed(3), onsetMs: +m.onsetMs.toFixed(1),
            peakDb: +db(m.peak).toFixed(2), clipped, rms1Db: +db(m.rms1).toFixed(2),
            tailDb: +m.tailDb.toFixed(1), tailRel: +m.tailRel.toFixed(1), tailBroadDb: +m.tailBroadDb.toFixed(1), tailBroadRel: +m.tailBroadRel.toFixed(1), preDb: m.preDb == null ? null : +m.preDb.toFixed(1),
            preRel: m.preRel == null ? null : +m.preRel.toFixed(1), to60: +m.to60.toFixed(2), reaches60: m.reaches60,
            cents: +m.pitch.cents.toFixed(2), method: m.pitch.method, cents1: m.pitch.cents1 == null ? null : +m.pitch.cents1.toFixed(2),
            centsFit: +m.pitch.centsFit.toFixed(2), B: +m.pitch.B.toExponential(2), partials: m.pitch.partials,
            p1dB: +m.pitch.p1dB.toFixed(1), p1prom: m.pitch.p1prom == null ? null : +m.pitch.p1prom.toFixed(1), subProm: +m.pitch.subProm.toFixed(1),
            verified: m.pitch.verified, lag, lagMs: +(1000*lag/wav.rate).toFixed(3),
            stereoBroad: +stereo.broad.toFixed(2), stereoHigh: +stereo.high.toFixed(2),
            alignedBroad: +aligned.broad.toFixed(2), alignedHigh: +aligned.high.toFixed(2), balanceDb: +stereo.balance.toFixed(2) };
        report.samples.push(row);
        loaded.set(s.path, { s, mono, rate: wav.rate, m, row });
        process.stdout.write(`${candidate.id} ${s.path.split('/').pop()} key ${s.key} ${row.verified ? 'ok' : 'UNVERIFIED'} ${row.method} ${row.cents} lag ${lag} ${row.stereoBroad}->${row.alignedBroad}\n`);
    }

    // the roots: keys with every layer present (round robin 1 preferred, else the next)
    const pick = (key, layer) => candidate.samples.filter(s => s.key == key && s.layer == layer).sort((a, b) => a.rr - b.rr)[0];
    const allKeys = [...new Set(candidate.samples.map(s => s.key))];
    const complete = allKeys.filter(k => [...Array(layers).keys()].every(l => pick(k, l)));
    report.incompleteKeys = allKeys.filter(k => !complete.includes(k));
    const roots = chooseRoots(complete);
    report.roots = roots;

    // the mono decision, over the samples the pack uses
    const used = roots.flatMap(k => [...Array(layers).keys()].map(l => loaded.get(pick(k, l).path)));
    const worstOf = (a, b) => Math.min(...used.map(u => Math.min(u.row[a], u.row[b])));
    report.stereoWorstPlainDb = +worstOf('stereoBroad', 'stereoHigh').toFixed(2);
    report.stereoWorstAlignedDb = +worstOf('alignedBroad', 'alignedHigh').toFixed(2);
    report.monoRule = '(L + R delayed to its cross-correlation peak with L)/2';
    if (report.stereoWorstAlignedDb <= -3)
        throw new Error(candidate.id + ': the aligned sum still cancels in a used sample; the mono rule needs revisiting');

    // each zone: root .. the key below the next root (the lowest also a little below its root)
    const zones = roots.map((key, i) => ({ key, lo: i ? key : Math.min(key, targetKeys[0]), hi: i < roots.length - 1 ? roots[i + 1] - 1 : Math.max(key, targetKeys[1]) }));

    // resample, trim, fade (per sample), keeping float data at the source's level
    let resampleTaps;
    for (const z of zones)
    {
        z.layers = [];
        for (let l = 0; l < layers; ++l)
        {
            const u = loaded.get(pick(z.key, l).path), rate = u.rate, m = u.m;
            // start 2 ms before the onset, with those 2 ms ramped in (the pre-attack hiss is gone)
            const pre = Math.round(.002*rate), start = Math.max(0, m.onset - pre);
            // end: the register's length, or sooner where the note falls to 10 dB above the
            // file's tail noise (no hiss tail)
            const noise = 10**(m.tailDb/20), want = Math.round(registerSeconds(z.key)*rate);
            let end = Math.min(u.mono.length, start + want), quiet = m.env.findIndex((e, i) => i*m.win > .3*rate && e < noise*10**(10/20));
            if (quiet > 0)
                end = Math.min(end, m.onset + quiet*m.win);
            end = Math.max(end, Math.min(u.mono.length, start + Math.round(.5*rate)));
            const piece = u.mono.slice(start, end), fade = Math.round(Math.min(.3, Math.max(.1, .08*piece.length/rate))*rate);
            for (let i = 0; i < Math.min(pre, piece.length); ++i)
                piece[i] *= .5 - .5*Math.cos(Math.PI*i/pre);
            for (let i = 0; i < fade; ++i)
                piece[piece.length - 1 - i] *= .5 - .5*Math.cos(Math.PI*i/fade);
            const { out, taps } = resample(piece, rate);
            resampleTaps = taps;
            z.layers.push({ path: u.s.path, sha256: shaOf(u.s.path), data: out, trimSeconds: +(piece.length/rate).toFixed(3),
                endedEarly: end - start < want, noise: 10**(u.row.tailBroadDb/20), cents: u.row.cents, method: u.row.method, p1dB: u.row.p1dB, rms1: u.m.rms1 });
        }
        // the zone's correction: the median of its layers' partial-1 tuning
        const c = z.layers.map(L => L.cents).sort((a, b) => a - b);
        z.cents = +c[Math.floor(c.length/2)].toFixed(2);
    }
    report.resampleTaps = resampleTaps;

    // the gains: layers matched in mean loudness (RMS of the first second, in dB over all zones),
    // then one factor so the zone holding A4 (MIDI 69, pitch +12) peaks at .3 in the mf layer
    const loudness = [...Array(layers).keys()].map(l => zones.reduce((s, z) => s + db(z.layers[l].rms1), 0)/zones.length),
        mf = 1, a4 = zones.find(z => z.lo <= 69 && z.hi >= 69);
    let a4peak = 0;
    for (const v of a4.layers[mf].data)
        a4peak = Math.max(a4peak, Math.abs(v));
    const relative = loudness.map(L => 10**((loudness[mf] - L)/20)), scale = .3/a4peak,
        floatGains = relative.map(r => r*scale);
    // the data is stored at one shared scale (the loudest sample just under full scale); the
    // gains carry the rest
    let maxAbs = 0;
    for (const z of zones) for (const L of z.layers) for (const v of L.data) maxAbs = Math.max(maxAbs, Math.abs(v));
    const store = .98/maxAbs;
    report.layerLoudnessDb = loudness.map(x => +x.toFixed(2));
    report.layerGains = floatGains.map(g => +(g/store).toFixed(6));
    let renderPeak = 0;
    for (const z of zones) for (let l = 0; l < layers; ++l) for (const v of z.layers[l].data) renderPeak = Math.max(renderPeak, Math.abs(v*floatGains[l]));
    report.maxPeakAfterGain = +renderPeak.toFixed(3);
    for (const z of zones)
        for (const L of z.layers)
        {
            L.pcm = new Int16Array(L.data.length);
            for (let i = 0; i < L.data.length; ++i)
                L.pcm[i] = Math.max(-32768, Math.min(32767, Math.round(L.data[i]*store*32768)));
        }

    const velMap = layers == 3 ? [0, 1, 1, 2] : layers == 2 ? [0, 0, 1, 1] : [0, 0, 0, 0];
    report.velMap = velMap;
    // the loudest a layer gets at the player: its peak after gain at the top velocity of the
    // buckets that use it (contracts §3: buckets end at .3, .5, .7, 1)
    const top = [.3, .5, .7, 1], layerTop = [...Array(layers).keys()].map(l => Math.max(...velMap.map((v, b) => v == l ? top[b] : 0)));
    let playPeak = 0;
    for (const z of zones) for (let l = 0; l < layers; ++l) for (const v of z.layers[l].data) playPeak = Math.max(playPeak, Math.abs(v*floatGains[l]*layerTop[l]));
    report.maxPeakAtTopVelocity = +playPeak.toFixed(3);
    report.zones = zones.map(z => ({ key: z.key, pitch: z.key - 57, lo: z.lo - 57, hi: z.hi - 57, cents: z.cents,
        layers: z.layers.map(L => ({ path: L.path, trimSeconds: L.trimSeconds, endedEarly: L.endedEarly, frames: L.pcm.length, rawCents: L.cents, method: L.method, residualCents: +(L.cents - z.cents).toFixed(2), p1dB: L.p1dB })) }));

    // the packs
    const spec = codec => ({ id: candidate.id, codec, velMap,
        zones: zones.map(z => ({ root: z.key - 57, lo: z.lo - 57, hi: z.hi - 57, cents: z.cents, layers: z.layers.map((L, li) => ({ pcm: L.pcm, gain: report.layerGains[li] })) })),
        source: { repo: files.repo, commit: files.commit, folder: candidate.folder, licence: 'CC0 1.0 Universal (repository LICENSE)',
            mapping: candidate.mapping, layers: candidate.layerNames, mono: report.monoRule, transform: 'tools/build-piano-pack.js',
            files: zones.flatMap(z => z.layers.map(L => ({ path: L.path, sha256: L.sha256 }))) } });
    const pcmBuilt = packBytes(spec('pcm16')), imaBuilt = packBytes(spec('ima4')), pcmPack = pcmBuilt.bytes, imaPack = imaBuilt.bytes,
        ima = imaBuilt.layers;

    // exactness: pcm16 decodes to the stored integers; ima4 decodes to the encoder's own reconstruction
    const dp = player.samplerDecode(pcmPack), di = player.samplerDecode(imaPack);
    zones.forEach((z, zi) => z.layers.forEach((L, li) =>
    {
        const a = dp.zones[zi].layers[li].data, b = di.zones[zi].layers[li].data, r = ima[zi][li].recon;
        for (let i = 0; i < L.pcm.length; ++i)
            if (a[i] != L.pcm[i] || b[i] != r[i])
                throw new Error(`${candidate.id}: decode mismatch at zone ${zi} layer ${li} frame ${i}`);
    }));

    // ima4 against pcm16: SNR overall, on attacks (first 50 ms), quiet tails (the last 25% before
    // the fade) and in renders at each zone's top key (the most transposed point)
    const snr = (sig, err) => 10*Math.log10(sig/Math.max(err, 1e-30));
    let tot = [0, 0], att = [0, 0], tail = [0, 0], codecWorst = { overall: Infinity, attack: Infinity, tail: Infinity }, tailErrDb = -Infinity, noiseMargin = -Infinity;
    zones.forEach((z, zi) => z.layers.forEach((L, li) =>
    {
        const a = L.pcm, b = ima[zi][li].recon, n = a.length, fadeStart = n - Math.round(.1*outRate),
            seg = (from, to) => { let s = 0, e = 0; for (let i = from; i < to; ++i) { s += a[i]*a[i]; e += (a[i] - b[i])**2; } return [s, e]; },
            o = seg(0, n), t = seg(Math.round(.75*fadeStart), fadeStart), k = seg(0, Math.round(.05*outRate));
        tot[0] += o[0]; tot[1] += o[1]; att[0] += k[0]; att[1] += k[1]; tail[0] += t[0]; tail[1] += t[1];
        codecWorst.overall = Math.min(codecWorst.overall, snr(o[0], o[1]));
        codecWorst.attack = Math.min(codecWorst.attack, snr(k[0], k[1]));
        codecWorst.tail = Math.min(codecWorst.tail, snr(t[0], t[1]));
        // the tail's codec error as a level after gain (dBFS at the player's output)
        const errRms = Math.sqrt(t[1]/Math.max(1, fadeStart - Math.round(.75*fadeStart)))/32768*report.layerGains[li];
        tailErrDb = Math.max(tailErrDb, db(errRms));
        // and against the recording's own (non-tonal) noise floor at the same scale: below 0 dB,
        // the codec adds less than the microphones already had
        noiseMargin = Math.max(noiseMargin, db(Math.sqrt(t[1]/Math.max(1, fadeStart - Math.round(.75*fadeStart)))/(L.noise*store*32768)));
    }));
    let bnd = [0, 0], bndWorst = Infinity;
    for (const z of dp.zones)
        for (const b of [0, 1, 2, 3])
        {
            const x = player.samplerRender(dp, z.hi, b), y = player.samplerRender(di, z.hi, b);
            let s = 0, e = 0;
            for (let i = 0; i < x.length; ++i) { s += x[i]*x[i]; e += (x[i] - y[i])**2; }
            bnd[0] += s; bnd[1] += e;
            bndWorst = Math.min(bndWorst, snr(s, e));
        }
    report.codec = { overallSnr: +snr(...tot).toFixed(2), worstLayerSnr: +codecWorst.overall.toFixed(2),
        attackSnr: +snr(...att).toFixed(2), worstAttackSnr: +codecWorst.attack.toFixed(2),
        tailSnr: +snr(...tail).toFixed(2), worstTailSnr: +codecWorst.tail.toFixed(2), worstTailErrorDbfs: +tailErrDb.toFixed(1), worstTailErrorVsSourceNoiseDb: +noiseMargin.toFixed(1),
        boundarySnr: +snr(...bnd).toFixed(2), worstBoundarySnr: +bndWorst.toFixed(2) };

    // the pack's own tuning, measured on renders: each zone's root and top key, mf layer
    report.renderTuning = [];
    const ms = [];
    for (const z of dp.zones)
        for (const pitch of [z.root, z.hi])
        {
            const t0 = process.hrtime.bigint(), x = player.samplerRender(di, pitch, 2);
            ms.push(Number(process.hrtime.bigint() - t0)/1e6);
            const p = measurePitch(Float64Array.from(x), player.musicRate, Math.round(.1*player.musicRate), pitch + 57);
            report.renderTuning.push({ pitch, zoneRoot: z.root, cents: +p.cents.toFixed(2), method: p.method, verified: p.verified });
        }
    report.renderMs = { mean: +(ms.reduce((a, b) => a + b, 0)/ms.length).toFixed(2), max: +Math.max(...ms).toFixed(2) };

    // the checks, their bounds set before measuring, over the samples the pack uses
    const usedRows = zones.flatMap(z => z.layers.map(L => report.samples.find(r => r.path == L.path)));
    const inRange = [...new Set(candidate.samples.map(s => s.key))].filter(k => k >= rootSpan[0] && k <= rootSpan[1]);
    const gaps = roots.slice(1).map((r, i) => r - roots[i]);
    report.checks = {
        coverage: { pass: report.incompleteKeys.filter(k => k >= rootSpan[0] - 4 && k <= rootSpan[1]).length == 0 && roots[0] <= targetKeys[0] + 4 && roots[roots.length - 1] + 3 >= rootSpan[1],
            rootsInRange: inRange.length, incompleteInRange: report.incompleteKeys.filter(k => k >= rootSpan[0] - 4 && k <= rootSpan[1]), largestGap: Math.max(...gaps),
            mappingVerified: usedRows.filter(r => r.verified).length + '/' + usedRows.length },
        tuning: { pass: report.zones.every(z => z.layers.every(L => Math.abs(L.residualCents) <= 10)) && report.renderTuning.every(t => Math.abs(t.cents) <= 10),
            worstRawCents: Math.max(...usedRows.map(r => Math.abs(r.cents))), worstResidualCents: Math.max(...report.zones.flatMap(z => z.layers.map(L => Math.abs(L.residualCents)))),
            worstRenderCents: Math.max(...report.renderTuning.map(t => Math.abs(t.cents))) },
        noise: { pass: usedRows.every(r => r.tailRel <= -60), passing: usedRows.filter(r => r.tailRel <= -60).length + '/' + usedRows.length,
            worstRel: Math.max(...usedRows.map(r => r.tailRel)),
            byLayer: candidate.layerNames.map((n, l) => { const rs = usedRows.filter(r => r.layer == l); return { layer: n, passing: rs.filter(r => r.tailRel <= -60).length + '/' + rs.length, worstRel: Math.max(...rs.map(r => r.tailRel)), bestRel: Math.min(...rs.map(r => r.tailRel)), worstAbsDb: Math.max(...rs.map(r => r.tailDb)), worstBroadRel: Math.max(...rs.map(r => r.tailBroadRel)) }; }) },
        clipping: { pass: usedRows.every(r => r.clipped == 0) && report.maxPeakAtTopVelocity < 1, clippedSamples: usedRows.filter(r => r.clipped).length, maxPeakAtTopVelocity: report.maxPeakAtTopVelocity }
    };
    return { report, pcmPack, imaPack, dp, di };
}

///////////////////////////////////////////////////////////////////////////////
// comparison renders: low, mid and high notes, each at every layer (dry, at the layer's gain)

function sequence(pack, buckets)
{
    const pitches = [-21, 3, 27], parts = [], gap = Math.round(.3*player.musicRate);
    for (const p of pitches)
        for (const b of buckets)
            parts.push(player.samplerRender(pack, p, b), new Float32Array(gap));
    const out = new Float32Array(parts.reduce((s, x) => s + x.length, 0));
    let at = 0;
    for (const x of parts)
        out.set(x, at), at += x.length;
    return out;
}

///////////////////////////////////////////////////////////////////////////////

// node tools/build-piano-pack.js [--ship]: builds both candidates into tools/.cache/packs/ and
// the comparison WAVs; --ship also copies the 'upright' ima4 pack to packs/piano-upright.mgpk
function main()
{
    const listFile = path.join(source, 'files.json');
    if (!fs.existsSync(listFile))
        console.error('no samples yet: run node tools/fetch-piano-sources.js first'), process.exit(1);
    files = JSON.parse(fs.readFileSync(listFile, 'utf8'));
    const results = candidates().map(build);
    fs.mkdirSync(path.join(cache, 'packs'), { recursive: true });
    const renders = path.join(root, 'renders/piano-samples');
    fs.mkdirSync(renders, { recursive: true });
    const summary = { sourceCombinedSha256: files.combinedSha256, candidates: [] };
    for (const r of results)
    {
        const id = r.report.id;
        fs.writeFileSync(path.join(cache, 'packs', `piano-${id}-pcm16.mgpk`), r.pcmPack);
        fs.writeFileSync(path.join(cache, 'packs', `piano-${id}-ima4.mgpk`), r.imaPack);
        const buckets = [0, 1, 2, 3].filter((b, i, a) => a.findIndex(c => r.report.velMap[c] == r.report.velMap[b]) == i); // one per layer
        fs.writeFileSync(path.join(renders, `${id}-pcm16.wav`), wavBytes([sequence(r.dp, buckets)], player.musicRate));
        fs.writeFileSync(path.join(renders, `${id}-ima4.wav`), wavBytes([sequence(r.di, buckets)], player.musicRate));
        r.report.sizes = { pcm16: r.pcmPack.length, ima4: r.imaPack.length };
        r.report.hashes = { pcm16: { fnv: player.samplerHash(r.pcmPack), sha256: sha256(r.pcmPack) }, ima4: { fnv: player.samplerHash(r.imaPack), sha256: sha256(r.imaPack) } };
        summary.candidates.push(r.report);
    }
    fs.writeFileSync(path.join(cache, 'piano-report.json'), JSON.stringify(summary, (k, v) => k == 'env' ? undefined : v, 1));
    console.log(JSON.stringify(summary.candidates.map(c => ({ id: c.id, roots: c.roots, sizes: c.sizes, gains: c.layerGains, loud: c.layerLoudnessDb, maxPeak: c.maxPeakAfterGain, codec: c.codec, renderMs: c.renderMs, mono: c.monoRule, stereo: [c.stereoWorstPlainDb, c.stereoWorstAlignedDb], incomplete: c.incompleteKeys, peakTop: c.maxPeakAtTopVelocity, checks: c.checks })), null, 1));
    if (process.argv.includes('--ship'))
    {
        const pack = path.join(cache, 'packs', 'piano-upright-ima4.mgpk');
        fs.mkdirSync(path.join(root, 'packs'), { recursive: true });
        fs.copyFileSync(pack, path.join(root, 'packs', 'piano-upright.mgpk'));
        console.log('shipped packs/piano-upright.mgpk');
    }
}

if (require.main === module)
    main();
// (the other pack builders use these)
module.exports = { packBytes, imaEncode, readWav, fft, spectrum, measurePitch, measure, rms, db, resample, stereoLag, stereoCheck,
    keyHz, centsOf, sha256, player, outRate, blockFrames };
