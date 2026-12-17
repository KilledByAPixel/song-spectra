'use strict';

// Pass 3 sound diagnostics: defect detectors and regression gauges, never a taste oracle.
// A number here can say a mix clips, is hot before its finish, piles energy into 2-6 kHz or
// folds badly to mono. It cannot say the music sounds good: that is the owner's ear.
//
//   node tools/scorecard.js synthwave 11 23      generated songs (style, seeds)
//   node tools/scorecard.js file.json            a saved song
//   add --stems for each instrument's raw peak and RMS before the finish
//
// Metrics (per song):
//   raw peak / raw RMS  the mix before the finish's gain (out / gain): how hot the sum is
//   crest               peak over RMS of the output, dB
//   gain                the finish's normalising gain
//   bands               share of energy per band, dB relative to the whole (Hann FFT frames)
//   harsh               2-6 kHz energy over 250 Hz-2 kHz energy, dB (higher is brighter/harsher)
//   corr                stereo correlation (1 mono, 0 unrelated); monoLoss: dB lost summing to mono
//   overs               samples at or past .999 (clipping risk)

const fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('../tests/load.js');
const P = loadAll(['generate', 'musicBake', 'musicRegisterPack', 'musicRate']);

const bands = [[20, 120], [120, 500], [500, 2000], [2000, 6000], [6000, 12000], [12000, 22050]];

// in-place radix-2 FFT of re/im (length a power of two)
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
            [re[i], re[j]] = [re[j], re[i]], [im[i], im[j]] = [im[j], im[i]];
    }
    for (let len = 2; len <= n; len <<= 1)
    {
        const ang = -2*Math.PI/len, wr = Math.cos(ang), wi = Math.sin(ang);
        for (let i = 0; i < n; i += len)
        {
            let cr = 1, ci = 0;
            for (let k = 0; k < len/2; ++k)
            {
                const a = i + k, b = a + len/2, tr = re[b]*cr - im[b]*ci, ti = re[b]*ci + im[b]*cr;
                re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
                const nr = cr*wr - ci*wi; ci = cr*wi + ci*wr; cr = nr;
            }
        }
    }
}

// energy per band of a mono signal, averaged over Hann frames (every 4th frame: enough)
function spectrum(x, rate = 44100, size = 4096)
{
    const window = Float64Array.from({ length: size }, (_, i) => .5 - .5*Math.cos(2*Math.PI*i/size)),
        power = new Float64Array(size/2);
    for (let at = 0; at + size <= x.length; at += size*4)
    {
        const re = new Float64Array(size), im = new Float64Array(size);
        for (let i = 0; i < size; ++i)
            re[i] = x[at + i]*window[i];
        fft(re, im);
        for (let k = 0; k < size/2; ++k)
            power[k] += re[k]*re[k] + im[k]*im[k];
    }
    const band = ([lo, hi]) => { let e = 0; for (let k = Math.ceil(lo*size/rate); k < Math.min(size/2, hi*size/rate); ++k) e += power[k]; return e; };
    return { power, band, size, rate };
}

const db = x => 10*Math.log10(Math.max(1e-20, x));

function measure(samples, gain)
{
    const [l, r = l] = samples, n = l.length;
    let peak = 0, el = 0, er = 0, lr = 0, overs = 0;
    const mid = new Float32Array(n);
    for (let i = 0; i < n; ++i)
    {
        const a = l[i], b = r[i];
        peak = Math.max(peak, Math.abs(a), Math.abs(b));
        (Math.abs(a) >= .999 || Math.abs(b) >= .999) && ++overs;
        el += a*a; er += b*b; lr += a*b;
        mid[i] = (a + b)/2;
    }
    const rms = Math.sqrt((el + er)/(2*n)), s = spectrum(mid), total = bands.reduce((t, b) => t + s.band(b), 0);
    let em = 0;
    for (const x of mid) em += x*x;
    return {
        peak: +peak.toFixed(3), rms: +rms.toFixed(4), crest: +(20*Math.log10(peak/rms)).toFixed(1),
        gain: +gain.toFixed(3), rawPeak: +(peak/gain).toFixed(3), rawRms: +(rms/gain).toFixed(4),
        bands: bands.map(b => +(db(s.band(b)/total)).toFixed(1)),
        harsh: +(db(s.band([2000, 6000])/s.band([250, 2000]))).toFixed(1),
        corr: +(lr/Math.sqrt(el*er || 1)).toFixed(3), monoLoss: +(db((el + er)/2/(em || 1e-20))).toFixed(2),
        overs,
    };
}

// each instrument alone, before the finish (out / gain), with every other muted
function stems(song)
{
    return song.instruments.map((inst, k) =>
    {
        if (!inst.vol || inst.type == 'none')
            return null;
        const solo = JSON.parse(JSON.stringify(song));
        solo.instruments.forEach((x, j) => j != k && (x.vol = 0));
        solo.master.drive = 0;
        delete solo.master.mixRev;
        const b = P.musicBake(solo), m = measure(b.samples, b.gain);
        return { k, type: inst.type, rawPeak: m.rawPeak, rawRms: m.rawRms, harsh: m.harsh };
    }).filter(Boolean);
}

function loadPacks()
{
    const dir = path.join(__dirname, '../packs');
    if (fs.existsSync(dir))
        for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.mgpk')))
            try { P.musicRegisterPack(fs.readFileSync(path.join(dir, f))); } catch (e) { console.error('pack', f, e.message); }
}

module.exports = { measure, spectrum, stems, fft, bands, loadPacks };

if (require.main == module)
{
    const args = process.argv.slice(2).filter(a => !a.startsWith('--')), withStems = process.argv.includes('--stems');
    process.argv.includes('--packs') && loadPacks();
    const songs = args[0].endsWith('.json') ? args.map(f => [f, JSON.parse(fs.readFileSync(f, 'utf8'))]) :
        args.slice(1).map(seed => [args[0] + '-' + seed, P.generate(args[0], {}, seeded(+seed))]);
    for (const [name, song] of songs)
    {
        const b = P.musicBake(song);
        console.log(name, JSON.stringify(measure(b.samples, b.gain)));
        if (withStems)
            for (const s of stems(song))
                console.log('   ', JSON.stringify(s));
    }
}
