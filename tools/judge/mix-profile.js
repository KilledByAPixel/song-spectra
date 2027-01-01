'use strict';

///////////////////////////////////////////////////////////////////////////////
// mix-profile.js - a studio-style mix and sound profiler for rendered audio
//
// We cannot hear; this measures what a mix engineer listens for, so a change
// meant to soften a harsh voice (or fix a muddy mix) can be checked in numbers.
// Of its measures, brilliance (the 6-12 kHz share) best told the instruments Frank
// rated harsh by ear from the ones he rated good; tools/brilliance.js uses that.
//
//   node tools/judge/mix-profile.js file.wav [...]      a table, one row a file
//   node tools/judge/mix-profile.js --windows file.wav  the same, a row per 10 s
//
// The measures (profile() returns them all; dB unless said):
//   bands.{sub,bass,lowmid,mid,uppermid,presence,brilliance,air}
//                    energy of 20-60, 60-150, 150-400, 400-1k, 1k-3k, 3k-6k, 6k-12k,
//                    12k-18k Hz relative to the total (20 Hz-18 kHz)
//   slope            dB per octave, least squares over 1/3-octave band energies 63 Hz-16 kHz
//                    (pink noise reads about 0, white about +3, a dark pad strongly negative)
//   harshPresence    3-6 kHz energy relative to the 200 Hz-1 kHz body
//   harshBrilliance  6-12 kHz energy relative to the same body
//   mud              180-350 Hz share of the total
//   centroid         spectral centroid, Hz
//   flatnessHF       spectral flatness (geometric / arithmetic mean) of 2-10 kHz, dB:
//                    0 is noise-like, very negative is a few clean partials
//   crest            sample peak over RMS (all channels)
//   onsetSharpness   the mean steepest 1 ms rise (dB per ms) of a 1 ms RMS envelope (floored
//                    60 dB under its peak) at detected onsets (a rise of >= 10 dB within
//                    20 ms); null if none
//   onsetRate        detected onsets per second
//   corrLow          L/R correlation below 120 Hz (4th-order Linkwitz-Riley low-pass); null if silent there
//   corrHigh         L/R correlation above 300 Hz (4th-order high-pass)
//   sideMid          side energy over mid energy (-60 floor: mono)
//   lufs             integrated loudness, ITU-R BS.1770-4: K-weighting, 400 ms blocks
//                    at 100 ms steps, -70 LUFS absolute and -10 LU relative gates
//   lra              loudness range, EBU Tech 3342 simplified: 3 s short-term blocks at
//                    100 ms steps, -70 absolute and -20 LU relative gates, p95 - p10;
//                    clips under 3 s read 0
// Spectra: Hann-windowed 4096-point FFTs at 50% overlap, power averaged over frames
// and summed over channels.
///////////////////////////////////////////////////////////////////////////////

const fs = require('fs');
const path = require('path');

const FFT_SIZE = 4096;

const BANDS = [['sub', 20, 60], ['bass', 60, 150], ['lowmid', 150, 400], ['mid', 400, 1000],
    ['uppermid', 1000, 3000], ['presence', 3000, 6000], ['brilliance', 6000, 12000], ['air', 12000, 18000]];

const dB = v => 10*Math.log10(Math.max(v, 1e-30));

///////////////////////////////////////////////////////////////////////////////
// reading a WAV (16-bit PCM, any channel count; also 24/32-bit int and 32-bit float)

function readWav(file)
{
    const buf = fs.readFileSync(file), view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const tag = at => buf.toString('latin1', at, at + 4);
    if (tag(0) != 'RIFF' || tag(8) != 'WAVE')
        throw new Error(`${file}: not a WAV file`);
    let format, count, sampleRate, bits, data, size;
    for (let at = 12; at + 8 <= buf.length; )
    {
        const id = tag(at), length = view.getUint32(at + 4, true);
        if (id == 'fmt ')
        {
            format = view.getUint16(at + 8, true); count = view.getUint16(at + 10, true);
            sampleRate = view.getUint32(at + 12, true); bits = view.getUint16(at + 22, true);
            if (format == 0xfffe) format = view.getUint16(at + 32, true);   // extensible
        }
        else if (id == 'data')
        {
            data = at + 8; size = Math.min(length, buf.length - data);
            break;
        }
        at += 8 + length + (length & 1);
    }
    if (!format || data == undefined)
        throw new Error(`${file}: no fmt or data chunk`);
    const bytes = bits/8, frames = Math.floor(size/(bytes*count)),
        channels = Array.from({length: count}, () => new Float32Array(frames));
    for (let i = 0, at = data; i < frames; ++i)
        for (let c = 0; c < count; ++c, at += bytes)
            channels[c][i] =
                format == 3 ? view.getFloat32(at, true) :
                bits == 16 ? view.getInt16(at, true)/32768 :
                bits == 24 ? ((view.getUint8(at) | view.getUint8(at + 1) << 8 | view.getInt8(at + 2) << 16))/8388608 :
                bits == 32 ? view.getInt32(at, true)/2147483648 :
                (view.getUint8(at) - 128)/128;
    return { sampleRate, channels };
}

///////////////////////////////////////////////////////////////////////////////
// a radix-2 FFT, in place

const fftTables = {};
function fftTable(n)
{
    if (fftTables[n]) return fftTables[n];
    const cos = new Float64Array(n/2), sin = new Float64Array(n/2), rev = new Uint32Array(n),
        bits = Math.log2(n);
    for (let i = 0; i < n/2; ++i) { cos[i] = Math.cos(2*Math.PI*i/n); sin[i] = -Math.sin(2*Math.PI*i/n); }
    for (let i = 0; i < n; ++i)
    {
        let r = 0;
        for (let b = 0; b < bits; ++b) r |= ((i >> b) & 1) << (bits - 1 - b);
        rev[i] = r;
    }
    return fftTables[n] = { cos, sin, rev };
}

function fft(re, im)
{
    const n = re.length, { cos, sin, rev } = fftTable(n);
    for (let i = 0; i < n; ++i)
    {
        const j = rev[i];
        if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let size = 2; size <= n; size *= 2)
    {
        const half = size/2, step = n/size;
        for (let k = 0; k < half; ++k)
        {
            const wr = cos[k*step], wi = sin[k*step];
            for (let a = k; a < n; a += size)
            {
                const b = a + half, tr = re[b]*wr - im[b]*wi, ti = re[b]*wi + im[b]*wr;
                re[b] = re[a] - tr; im[b] = im[a] - ti;
                re[a] += tr; im[a] += ti;
            }
        }
    }
}

// the average power spectrum (bins 0..n/2), summed over channels
function powerSpectrum(channels, from, to)
{
    const n = FFT_SIZE, hop = n/2, power = new Float64Array(n/2 + 1), re = new Float64Array(n),
        im = new Float64Array(n), hann = new Float64Array(n);
    for (let i = 0; i < n; ++i) hann[i] = 0.5 - 0.5*Math.cos(2*Math.PI*i/n);
    let frames = 0;
    // a clip shorter than one frame is zero-padded
    for (let start = from; start < Math.max(to - n + 1, from + 1); start += hop)
    {
        // two real channels share one complex FFT (one in re, one in im); since their
        // spectra are X(k) = (Z(k) + Z*(n-k))/2 and Y(k) = (Z(k) - Z*(n-k))/2i, the summed
        // power |X|^2 + |Y|^2 is (|Z(k)|^2 + |Z(n-k)|^2)/2
        for (let c = 0; c < channels.length; c += 2)
        {
            const a = channels[c], b = channels[c + 1];
            for (let i = 0; i < n; ++i)
            {
                const at = start + i;
                re[i] = at < to ? a[at]*hann[i] : 0;
                im[i] = b && at < to ? b[at]*hann[i] : 0;
            }
            fft(re, im);
            for (let k = 0; k <= n/2; ++k)
            {
                const m = (n - k) % n;
                power[k] += (re[k]*re[k] + im[k]*im[k] + re[m]*re[m] + im[m]*im[m])/2;
            }
        }
        ++frames;
    }
    for (let k = 0; k <= n/2; ++k) power[k] /= Math.max(frames, 1);
    return power;
}

///////////////////////////////////////////////////////////////////////////////
// filters

// RBJ low- or high-pass biquad coefficients, normalised so a0 = 1
function biquad(kind, f0, sampleRate, q)
{
    const w = 2*Math.PI*f0/sampleRate, cs = Math.cos(w), sn = Math.sin(w), alpha = sn/(2*q);
    let b0, b1, b2;
    if (kind == 'lowpass') { b0 = (1 - cs)/2; b1 = 1 - cs; b2 = b0; }
    else { b0 = (1 + cs)/2; b1 = -(1 + cs); b2 = b0; }
    const a0 = 1 + alpha, a1 = -2*cs, a2 = 1 - alpha;
    return [b0/a0, b1/a0, b2/a0, a1/a0, a2/a0];
}

// two biquads in series, in one pass (the only cascade this file needs)
function filter(x, [[b0, b1, b2, a1, a2], [c0, c1, c2, d1, d2]])
{
    const y = new Float64Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0;
    for (let i = 0; i < x.length; ++i)
    {
        const u = x[i], v = b0*u + b1*x1 + b2*x2 - a1*y1 - a2*y2, w = c0*v + c1*y1 + c2*y2 - d1*z1 - d2*z2;
        x2 = x1; x1 = u; y2 = y1; y1 = v; z2 = z1; z1 = w; y[i] = w;
    }
    return y;
}

///////////////////////////////////////////////////////////////////////////////
// loudness: BS.1770 integrated, and a simplified EBU loudness range

function loudness(channels, sampleRate)
{
    // the K-weighting at any sample rate (the BS.1770 filters re-derived per rate, after libebur128;
    // at 48 kHz these give the standard's coefficients)
    let K = Math.tan(Math.PI*1681.974450955533/sampleRate), Q = 0.7071752369554196;
    const Vh = Math.pow(10, 3.999843853973347/20), Vb = Math.pow(Vh, 0.4996667741545416);
    let a0 = 1 + K/Q + K*K;
    const shelf = [(Vh + Vb*K/Q + K*K)/a0, 2*(K*K - Vh)/a0, (Vh - Vb*K/Q + K*K)/a0, 2*(K*K - 1)/a0, (1 - K/Q + K*K)/a0];
    K = Math.tan(Math.PI*38.13547087613982/sampleRate); Q = 0.5003270373253953; a0 = 1 + K/Q + K*K;
    const k = [shelf, [1, -2, 1, 2*(K*K - 1)/a0, (1 - K/Q + K*K)/a0]];
    const length = channels[0].length, sum = new Float64Array(length + 1);
    for (const ch of channels)
    {
        const y = filter(ch, k);
        for (let i = 0; i < length; ++i) sum[i + 1] += y[i]*y[i];   // channel weights 1 (L, R, C)
    }
    for (let i = 0; i < length; ++i) sum[i + 1] += sum[i];
    const blocks = seconds =>
    {
        const size = Math.round(seconds*sampleRate), step = Math.round(0.1*sampleRate), z = [];
        if (length < size) return length ? [sum[length]/length] : [];
        for (let at = 0; at + size <= length; at += step) z.push((sum[at + size] - sum[at])/size);
        return z;
    };
    const lk = z => -0.691 + dB(z);
    const gated = (z, relative) =>
    {
        const abs = z.filter(v => lk(v) > -70);
        if (!abs.length) return [];
        const mean = abs.reduce((a, v) => a + v, 0)/abs.length;
        return abs.filter(v => lk(v) > lk(mean) + relative);
    };
    const momentary = gated(blocks(0.4), -10);
    const lufs = momentary.length ? lk(momentary.reduce((a, v) => a + v, 0)/momentary.length) : -70;
    let lra = 0;
    if (length >= 3*sampleRate)
    {
        const st = gated(blocks(3), -20).map(lk).sort((a, b) => a - b);
        if (st.length) lra = percentile(st, 0.95) - percentile(st, 0.10);
    }
    return { lufs, lra };
}

///////////////////////////////////////////////////////////////////////////////
// the profile

function correlation(a, b)
{
    let ab = 0, aa = 0, bb = 0;
    for (let i = 0; i < a.length; ++i) { ab += a[i]*b[i]; aa += a[i]*a[i]; bb += b[i]*b[i]; }
    return { corr: aa > 0 && bb > 0 ? ab/Math.sqrt(aa*bb) : null, energy: aa + bb };
}

function onsets(channels, sampleRate)
{
    const frame = Math.max(1, Math.round(sampleRate/1000)), count = Math.floor(channels[0].length/frame),
        env = new Float64Array(count);
    for (let f = 0; f < count; ++f)
    {
        let s = 0;
        for (const ch of channels)
            for (let i = f*frame; i < (f + 1)*frame; ++i) s += ch[i]*ch[i];
        env[f] = dB(s/(frame*channels.length));
    }
    let top = -Infinity;
    for (const v of env) top = Math.max(top, v);
    // floored 60 dB under the loudest millisecond, so a note out of digital silence
    // does not read as an infinitely sharp attack
    for (let f = 0; f < count; ++f) env[f] = Math.max(env[f], top - 60);
    const rise = new Float64Array(count);
    for (let f = 20; f < count; ++f)
    {
        let low = Infinity;
        for (let j = f - 20; j < f; ++j) low = Math.min(low, env[j]);
        rise[f] = env[f] - low;
    }
    const sharp = [];
    let last = -1e9;
    for (let f = 20; f < count; ++f)
    {
        if (rise[f] < 10 || env[f] < top - 40 || f - last < 50) continue;
        let isPeak = true;
        for (let j = Math.max(0, f - 30); j <= Math.min(count - 1, f + 30) && isPeak; ++j)
            if (rise[j] > rise[f] || (rise[j] == rise[f] && j < f)) isPeak = false;
        if (!isPeak) continue;
        let steepest = 0;
        for (let j = f - 19; j <= f; ++j) steepest = Math.max(steepest, env[j] - env[j - 1]);
        sharp.push(steepest);
        last = f;
    }
    return { onsetSharpness: sharp.length ? sharp.reduce((a, v) => a + v, 0)/sharp.length : null,
        onsetRate: sharp.length/(channels[0].length/sampleRate) };
}

function spectral(channels, sampleRate)
{
    const power = powerSpectrum(channels, 0, channels[0].length), binHz = sampleRate/FFT_SIZE;
    const energy = (lo, hi) =>
    {
        let s = 0;
        for (let k = Math.max(1, Math.ceil(lo/binHz)); k <= power.length - 1 && k*binHz < hi; ++k) s += power[k];
        return s;
    };
    const total = energy(20, 18000), out = { bands: {} };
    for (const [name, lo, hi] of BANDS) out.bands[name] = dB(energy(lo, hi)/total);
    const body = energy(200, 1000);
    out.harshPresence = dB(energy(3000, 6000)) - dB(body);
    out.harshBrilliance = dB(energy(6000, 12000)) - dB(body);
    out.mud = dB(energy(180, 350)/total);
    // the slope: 1/3-octave band energies, floored 120 dB under the total
    const xs = [], ys = [];
    for (let c = 63; c <= 16001; c *= Math.pow(2, 1/3))
    {
        xs.push(Math.log2(c));
        ys.push(dB(Math.max(energy(c*Math.pow(2, -1/6), c*Math.pow(2, 1/6)), total*1e-12)));
    }
    const mx = xs.reduce((a, v) => a + v, 0)/xs.length, my = ys.reduce((a, v) => a + v, 0)/ys.length;
    let sxy = 0, sxx = 0;
    for (let i = 0; i < xs.length; ++i) { sxy += (xs[i] - mx)*(ys[i] - my); sxx += (xs[i] - mx)**2; }
    out.slope = sxy/sxx;
    let w = 0, ws = 0;
    for (let k = 1; k < power.length; ++k) if (k*binHz >= 20 && k*binHz < 18000) { w += power[k]*k*binHz; ws += power[k]; }
    out.centroid = ws > 0 ? w/ws : 0;
    let logSum = 0, linSum = 0, n = 0;
    const floor = total*1e-14;
    for (let k = Math.ceil(2000/binHz); k*binHz < 10000 && k < power.length; ++k)
    { const p = Math.max(power[k], floor); logSum += Math.log(p); linSum += p; ++n; }
    out.flatnessHF = n ? dB(Math.exp(logSum/n)/(linSum/n)) : null;
    return out;
}

function stereo(channels, sampleRate)
{
    if (channels.length < 2) return { corrLow: 1, corrHigh: 1, sideMid: -60 };
    const [L, R] = channels, lp = biquad('lowpass', 120, sampleRate, Math.SQRT1_2),
        hp = biquad('highpass', 300, sampleRate, Math.SQRT1_2);
    const low = correlation(filter(L, [lp, lp]), filter(R, [lp, lp])),
        high = correlation(filter(L, [hp, hp]), filter(R, [hp, hp]));
    let mid = 0, side = 0, all = 0;
    for (let i = 0; i < L.length; ++i)
    { mid += (L[i] + R[i])**2; side += (L[i] - R[i])**2; all += L[i]*L[i] + R[i]*R[i]; }
    // a band holding less than a millionth of the energy has no meaningful correlation
    return { corrLow: low.energy > all*1e-6 ? low.corr : null, corrHigh: high.energy > all*1e-6 ? high.corr : null,
        sideMid: Math.max(-60, dB(side) - dB(mid)) };
}

// channels: an array of Float32Arrays; options.windowSeconds adds a per-window array
function profile(channels, sampleRate, options = {})
{
    let peak = 0, square = 0, count = 0;
    for (const ch of channels)
        for (let i = 0; i < ch.length; ++i) { const v = Math.abs(ch[i]); if (v > peak) peak = v; square += v*v; ++count; }
    const rms = Math.sqrt(square/Math.max(count, 1));
    const out = { seconds: channels[0].length/sampleRate, ...spectral(channels, sampleRate),
        crest: rms > 0 ? 20*Math.log10(peak/rms) : 0, ...onsets(channels, sampleRate),
        ...stereo(channels, sampleRate), ...loudness(channels, sampleRate) };
    if (options.windowSeconds)
    {
        const size = Math.round(options.windowSeconds*sampleRate);
        out.windows = [];
        for (let at = 0; at < channels[0].length; at += size)
        {
            const part = channels.map(ch => ch.subarray(at, Math.min(at + size, ch.length)));
            if (part[0].length >= sampleRate) out.windows.push({ start: at/sampleRate, ...profile(part, sampleRate) });
        }
    }
    return out;
}

function percentile(sorted, q)
{
    if (!sorted.length) return null;
    const at = (sorted.length - 1)*q, lo = Math.floor(at), hi = Math.ceil(at);
    return sorted[lo] + (sorted[hi] - sorted[lo])*(at - lo);
}

function profileFile(file, options)
{
    const { sampleRate, channels } = readWav(file);
    return profile(channels, sampleRate, options);
}

///////////////////////////////////////////////////////////////////////////////
// the command line

const fmt = (v, d = 1) => v == null ? '-' : typeof v == 'number' ? v.toFixed(d) : String(v);

function table(rows)
{
    const cols = ['file', 'sec', 'lufs', 'lra', 'crest', 'sub', 'bass', 'lowmid', 'mid', 'upmid', 'pres', 'brill', 'air',
        'slope', 'hPres', 'hBril', 'mud', 'centr', 'flatHF', 'onset', 'corLo', 'corHi', 'S/M'];
    const lines = rows.map(([name, p]) => [name, fmt(p.seconds), fmt(p.lufs), fmt(p.lra), fmt(p.crest),
        ...BANDS.map(b => fmt(p.bands[b[0]])), fmt(p.slope, 2), fmt(p.harshPresence), fmt(p.harshBrilliance),
        fmt(p.mud), fmt(p.centroid, 0), fmt(p.flatnessHF), fmt(p.onsetSharpness), fmt(p.corrLow, 2),
        fmt(p.corrHigh, 2), fmt(p.sideMid)]);
    const width = cols.map((c, i) => Math.max(c.length, ...lines.map(l => l[i].length)));
    return [cols, ...lines].map(l => l.map((v, i) => i ? v.padStart(width[i]) : v.padEnd(width[i])).join('  ')).join('\n');
}

function main(args)
{
    const windows = args.includes('--windows'), files = args.filter(a => !a.startsWith('--'));
    if (!files.length)
        console.error('usage: node tools/judge/mix-profile.js [--windows] file.wav [...]'), process.exit(1);
    const rows = [];
    for (const file of files)
    {
        const p = profileFile(file, windows ? { windowSeconds: 10 } : {});
        rows.push([path.basename(file), p]);
        if (windows) for (const w of p.windows) rows.push([`  @${w.start}s`, w]);
    }
    console.log(table(rows));
}

if (require.main === module)
    main(process.argv.slice(2));

module.exports = { profile, profileFile, readWav, BANDS };
