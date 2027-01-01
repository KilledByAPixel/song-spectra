'use strict';

// An audio roughness gauge (sensory dissonance, after Plomp and Levelt 1965
// and Sethares 1993/2005). A GAUGE, NOT A GOAL: it reads how much beating between partials a
// sound has. It rises with every note added, so never compare songs or sections of different
// density with it, and never tune to it.
// DEFINITION (frozen before the first reading, 2026-11-27 01:40):
//   - frames: 16384-point Hann-windowed FFT (2.7 Hz bins: a semitone apart at A3 resolves), hop 4096, over [from, to) of a mono signal
//   - peaks: per frame, local maxima of the magnitude spectrum above -50 dB of the frame's
//     largest, at most the 24 largest, frequency and magnitude by parabolic interpolation of
//     the log magnitude; below 20 Hz ignored
//   - a pair of peaks (f1 < f2, magnitudes a1, a2): min(a1, a2)*(exp(-3.5*s*d) - exp(-5.75*s*d)),
//     d = f2 - f1, s = 0.24/(0.0207*f1 + 18.96)
//   - a frame: the sum over pairs divided by the sum of its peak magnitudes
//     (level-free); silent frames (no peak) are skipped
//   - a window: the mean over its frames (NaN if none)
// VALIDATED (tests/roughness.test.js) for intervals and chords of harmonic tones, like with like;
// NOT validated for telling an inharmonic voice from a harmonic one of the same brightness (it
// cannot: see that file).
//   roughnessReport adds:
//   - overall: the mix (left + right) over the song's active span
//   - perStem: each instrument's cached track (options.stems) alone
//   - transitions: windows of the first two beats after each chord change; midBar: beats 3-4 of
//     the same bars (layout.chordChanges if the player has it, else the bar lines where
//     section.chords changes), both on the mix
//   node tools/roughness.js [--root DIR] style ... [--seeds 1001-1010]   prints a JSON report
const N = 16384, HOP = 4096;
const hann = Float64Array.from({ length: N }, (_, i) => .5 - .5*Math.cos(2*Math.PI*i/N));

// an in-place radix-2 FFT of re/im (length N)
function fft(re, im)
{
    for (let i = 1, j = 0; i < N; ++i)
    {
        let bit = N >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
    }
    for (let len = 2; len <= N; len <<= 1)
    {
        const a = -2*Math.PI/len, wr = Math.cos(a), wi = Math.sin(a);
        for (let i = 0; i < N; i += len)
        {
            let cr = 1, ci = 0;
            for (let k = 0; k < len/2; ++k)
            {
                const p = i + k, q = p + len/2, tr = re[q]*cr - im[q]*ci, ti = re[q]*ci + im[q]*cr;
                re[q] = re[p] - tr, im[q] = im[p] - ti, re[p] += tr, im[p] += ti;
                const nr = cr*wr - ci*wi; ci = cr*wi + ci*wr; cr = nr;
            }
        }
    }
}

// a frame's peaks: [{ f, a }]
function framePeaks(x, at, rate)
{
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; ++i) re[i] = (x[at + i] || 0)*hann[i];
    fft(re, im);
    const mag = new Float64Array(N/2);
    let top = 0;
    for (let k = 0; k < N/2; ++k) top = Math.max(top, mag[k] = Math.hypot(re[k], im[k]));
    if (top < 1e-9) return [];
    const floor = top*10**(-50/20), peaks = [];
    for (let k = 2; k < N/2 - 1; ++k)
        if (mag[k] > floor && mag[k] >= mag[k - 1] && mag[k] > mag[k + 1])
        {
            const y0 = Math.log(mag[k - 1] + 1e-30), y1 = Math.log(mag[k]), y2 = Math.log(mag[k + 1] + 1e-30);
            const den = y0 - 2*y1 + y2, d = den ? .5*(y0 - y2)/den : 0, f = (k + d)*rate/N;
            f >= 20 && peaks.push({ f, a: Math.exp(y1 - .25*(y0 - y2)*d) });
        }
    return peaks.sort((p, q) => q.a - p.a).slice(0, 24).sort((p, q) => p.f - q.f);
}

// the roughness of one frame's peaks, level-free
function peaksRoughness(peaks)
{
    let sum = 0, total = 0;
    for (const p of peaks) total += p.a;
    for (let i = 0; i < peaks.length; ++i)
        for (let j = i + 1; j < peaks.length; ++j)
        {
            const d = peaks[j].f - peaks[i].f, s = .24/(.0207*peaks[i].f + 18.96);
            sum += Math.min(peaks[i].a, peaks[j].a)*(Math.exp(-3.5*s*d) - Math.exp(-5.75*s*d));
        }
    return total ? sum/total : NaN;
}

// the gauge over [from, to) of a mono signal
function roughnessOf(samples, rate, from = 0, to = samples.length)
{
    let sum = 0, count = 0;
    for (let at = Math.max(0, Math.floor(from)); at + N <= Math.min(samples.length, to) || (count == 0 && at < to && at + N/2 <= samples.length); at += HOP)
    {
        const v = peaksRoughness(framePeaks(samples, at, rate));
        if (!isNaN(v)) sum += v, ++count;
        if (at + N > to) break;
    }
    return count ? sum/count : NaN;
}

// the chord changes of a validated song's layout, in samples (the player's own list when it has one)
function chordChangesOf(v, l)
{
    if (Array.isArray(l.chordChanges)) return l.chordChanges;
    const out = [], bar = l.stepSamples*l.barSteps;
    let prev = null;
    l.sections.forEach(s =>
    {
        const sec = v.sections[s.section], bars = sec.bars, len = (s.end - s.start)/bars;
        for (let b = 0; b < bars; ++b)
        {
            const c = sec.chords[b % sec.chords.length];
            prev !== null && c !== prev && out.push(Math.round(s.start + b*len));
            prev = c;
        }
    });
    return out;
}

// a song's report: P (the player's functions), a validated song
function roughnessReport(P, v, options = {})
{
    const stems = new Map, l = P.songLayout(v);
    const baked = P.musicBake(v, { ending: true, stems });
    const [left, right] = baked.samples, rate = P.musicRate;
    const mono = new Float32Array(left.length);
    for (let i = 0; i < mono.length; ++i) mono[i] = left[i] + (right ? right[i] : 0);
    const end = Math.min(mono.length, l.length);
    const beat = l.beatSamples, changes = chordChangesOf(v, l).filter(t => t + 4*beat <= end);
    const mean = list => list.length ? list.reduce((a, b) => a + b, 0)/list.length : NaN;
    // (the cache keeps one track per sounding instrument, in instrument order: they are labelled
    // by that order, and left out if the counts disagree)
    const perStem = {}, sounding = [...new Set(l.notes.map(n => n.inst))].filter(i => v.instruments[i].type != 'none').sort((a, b) => a - b);
    const tracks = [...stems.values()].map(e => e.track);
    if (options.stems !== false && tracks.length == sounding.length)
        tracks.forEach((t, k) => perStem[`${sounding[k]}:${v.instruments[sounding[k]].type}`] = roughnessOf(t, rate, 0, Math.min(t.length, end)));
    return {
        overall: roughnessOf(mono, rate, 0, end),
        perStem,
        transitions: mean(changes.map(t => roughnessOf(mono, rate, t, t + 2*beat)).filter(x => !isNaN(x))),
        midBar: mean(changes.map(t => roughnessOf(mono, rate, t + 2*beat, t + 4*beat)).filter(x => !isNaN(x))),
        changes: changes.length };
}

if (require.main === module)
{
    const path = require('path'), args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
    const root = path.resolve(opt('--root') || path.join(__dirname, '..')), [s0, s1] = (opt('--seeds') || '1001-1010').split('-').map(Number);
    const styles = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
    const { loadAll, seeded } = require(path.join(root, 'tests/load.js'));
    const P = loadAll(['generate', 'songValidate', 'songLayout', 'musicBake', 'musicRate', 'musicStyles']);
    if (!styles.length || styles.some(s => !P.musicStyles[s]))
        console.error(`usage: node tools/roughness.js [--root DIR] style ... [--seeds 1001-1010]\nstyles: ${Object.keys(P.musicStyles).join(', ')}`), process.exit(1);
    const out = {};
    for (const style of styles)
    {
        out[style] = {};
        for (let seed = s0; seed <= s1; ++seed)
        {
            const r = roughnessReport(P, P.songValidate(P.generate(style, {}, seeded(seed))));
            out[style][seed] = r;
            console.error(`${style} ${seed}: overall ${r.overall.toFixed(4)} transitions ${r.transitions.toFixed(4)} midBar ${r.midBar.toFixed(4)}`);
        }
    }
    console.log(JSON.stringify(out));
}

module.exports = { roughnessOf, roughnessReport, chordChangesOf, framePeaks };
