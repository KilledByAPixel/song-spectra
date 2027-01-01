'use strict';

///////////////////////////////////////////////////////////////////////////////
// piano-measure.js - measures the CC0 upright (VSCO-2 CE "Upright Piano", the samples of
// packs/piano-upright.mgpk) for the synthesized piano (Overnight 4, workstream 5)
//
// For every recorded key and dynamic (Player_dyn{1,2,3}_rr1_NNN.wav, MappingChart.txt's
// file-number-to-MIDI map), from the mono note ((L + R delayed to its correlation peak)/2):
//   - the fundamental and the stiffness B (build-piano-pack.js's partial tracker);
//   - each partial n (up to 40, below 10 kHz): its frequency n*f0*sqrt(1 + B*n^2), its level
//     envelope (the strongest bin within +-15 cents of it, 4096-point Hann frames every
//     1024 samples, as amplitude), and from that:
//       L0   its level at the start (the loudest of the first four frames), dB;
//       r1   its early decay (dB a second; a line fitted over 50-400 ms);
//       r2   its late decay (a line over 0.8-4 s, only where it stands 8 dB over the floor);
//       knee its late line's level at the onset, against L0, dB (the aftersound's share:
//            the two-stage decay a piano's coupled strings give);
//     a partial that never stands 15 dB over the floor near the start is left out.
// The floor: each frame's median bin level from 50 Hz to 10 kHz (what is not a partial).
//
// Writes tools/.cache/piano-measure.json (the full table) and prints a summary. The table the
// player uses (src/player/piano-table.js) is made from it by --emit: per key and dynamic,
// rounded (levels to 0.5 dB, rates to 2 significant figures).
//   node tools/piano-measure.js [--emit]
///////////////////////////////////////////////////////////////////////////////

const fs = require('fs'), path = require('path');
const B = require('./build-piano-pack.js');
const folder = path.join(__dirname, '.cache/vsco2/Keys/Upright Piano');
const chartFile = path.join(folder, 'MappingChart.txt'), chart = {};
if (!fs.existsSync(chartFile))
    console.error('no samples yet: run node tools/fetch-piano-sources.js first'), process.exit(1);
for (const line of fs.readFileSync(chartFile, 'utf8').split(/\r?\n/))
{
    const m = /^(\d{3})=(\d+)$/.exec(line.trim());
    m && (chart[m[1]] = +m[2]);
}

const N = 4096, hop = 1024, db = x => 20*Math.log10(Math.max(x, 1e-12));
function measureNote(file, key)
{
    const w = B.readWav(file), [l, r = l] = w.channels, rate = w.rate;
    const plain = l.map((v, i) => .5*(v + r[i])), first = B.measure(plain, rate, key);
    const lag = B.stereoLag(l, r, first.onset, rate, rate), x = l.map((v, i) => .5*(v + (r[i + lag] || 0)));
    const m = B.measure(x, rate, key), onset = m.onset, f0 = 440*2**((key - 69 + m.pitch.cents/100)/12), Bk = m.pitch.B;
    // the frames
    const frames = [], winSum = N/2; // (Hann: sum of the window, for amplitude)
    for (let at = onset; at + N <= x.length && at - onset < 6*rate; at += hop)
    {
        const re = new Float64Array(N), im = new Float64Array(N);
        for (let i = 0; i < N; ++i)
            re[i] = x[at + i]*(.5 - .5*Math.cos(2*Math.PI*i/(N - 1)));
        B.fft(re, im);
        const mag = new Float64Array(N/2);
        for (let i = 0; i < N/2; ++i)
            mag[i] = 2*Math.hypot(re[i], im[i])/winSum;
        const band = Array.from(mag.subarray(Math.floor(50*N/rate), Math.ceil(10000*N/rate))).sort((a, b) => a - b);
        frames.push({ t: (at - onset)/rate, mag, floor: band[band.length >> 1] });
    }
    const partials = [];
    for (let n = 1; n <= 40; ++n)
    {
        const fn = n*f0*Math.sqrt(1 + Bk*n*n);
        if (fn > 10000)
            break;
        const lo = Math.max(1, Math.floor(fn*2**(-15/1200)*N/rate) - 1), hi = Math.ceil(fn*2**(15/1200)*N/rate) + 1;
        const env = frames.map(f => { let v = 0; for (let i = lo; i <= hi; ++i) v = Math.max(v, f.mag[i]); return { t: f.t, L: db(v), floor: db(f.floor) }; });
        const L0 = Math.max(...env.slice(0, 4).map(e => e.L));
        if (L0 - env[0].floor < 15)
            continue;
        const fit = (t0, t1, margin) =>
        {
            const pts = env.filter(e => e.t >= t0 && e.t <= t1 && e.L > e.floor + margin);
            if (pts.length < 4)
                return null;
            const mt = pts.reduce((s, e) => s + e.t, 0)/pts.length, mL = pts.reduce((s, e) => s + e.L, 0)/pts.length;
            const sxy = pts.reduce((s, e) => s + (e.t - mt)*(e.L - mL), 0), sxx = pts.reduce((s, e) => s + (e.t - mt)**2, 0);
            const slope = sxy/sxx;
            return { slope, at0: mL - slope*mt };
        };
        const early = fit(.05, .4, 6), late = fit(.8, 4, 8);
        const r1 = early ? Math.max(.5, -early.slope) : 60, r2 = late ? Math.max(.3, -late.slope) : r1;
        const knee = late ? Math.min(0, late.at0 - L0) : 0;
        partials.push({ n, hz: +fn.toFixed(2), L0: +L0.toFixed(1), r1: +r1.toPrecision(3), r2: +r2.toPrecision(3), knee: +knee.toFixed(1) });
    }
    return { key, rate, cents: +m.pitch.cents.toFixed(2), B: Bk, verified: m.pitch.verified, partials };
}

const files = fs.readdirSync(folder).filter(f => /^Player_dyn[123]_rr1_\d{3}\.wav$/.test(f)).sort();
const table = {};
for (const f of files)
{
    const [, dyn, num] = /dyn(\d)_rr1_(\d{3})/.exec(f), key = chart[num];
    const r = measureNote(path.join(folder, f), key);
    (table[key] ||= {})[dyn - 1] = r;
    const p1 = r.partials.find(p => p.n == 1);
    console.log(`MIDI ${key} dyn${dyn}: ${r.partials.length} partials, B ${r.B.toExponential(2)}, ${r.cents}c, p1 ${p1 ? `${p1.L0} dB r1 ${p1.r1} r2 ${p1.r2} knee ${p1.knee}` : 'none'}`);
}
fs.writeFileSync(path.join(__dirname, '.cache/piano-measure.json'), JSON.stringify(table, null, 1));

// --emit: the player's table (src/player/piano-table.js). Per key: [MIDI key, cents, B, then
// three dynamics], each dynamic [r1 at 0 Hz, r1's slope per kHz, r2 at 0 Hz, r2's slope per kHz,
// knee, then the levels of partials 1, 2, ... (dB; -99 where a partial was not found)].
// THE DECAYS are smoothed: a partial's own fitted rates swing with its strings' beating (some
// rise for a while), so each key and dynamic gets a line in frequency, weighted by level, over
// its partials' rates that did not hit a fit's limit, and the median knee. THE LEVELS: each
// dynamic brought to the middle one's loudness at that key (summed partial power), so the
// dynamics differ in tone and the bake's velocity sets the level, as the sampled piano's
// layers do; the middle dynamic keeps the recording's level, so the register's balance is the
// recording's.
if (process.argv.includes('--emit'))
{
    const power = parts => 10*Math.log10(parts.reduce((s, p) => s + 10**(p.L0/10), 0) || 1e-12);
    const line = (pts, lo, hi) =>
    {
        // weighted least squares of rate on kHz; a flat line if too few points
        const w = pts.map(p => 10**(p.L/20)), sw = w.reduce((a, b) => a + b, 0);
        if (pts.length < 3 || !sw)
            return [pts.length ? pts.reduce((a, p) => a + p.r, 0)/pts.length : (lo + hi)/2, 0];
        const mx = pts.reduce((a, p, i) => a + w[i]*p.k, 0)/sw, my = pts.reduce((a, p, i) => a + w[i]*p.r, 0)/sw;
        const sxx = pts.reduce((a, p, i) => a + w[i]*(p.k - mx)**2, 0), sxy = pts.reduce((a, p, i) => a + w[i]*(p.k - mx)*(p.r - my), 0);
        const slope = sxx ? Math.max(0, sxy/sxx) : 0; // (higher partials never decay slower)
        return [Math.min(hi, Math.max(lo, my - slope*mx)), slope];
    };
    const rows = Object.keys(table).map(Number).sort((a, b) => a - b).filter(k => table[k][0] && table[k][1] && table[k][2]).map(k =>
    {
        const ref = power(table[k][1].partials), mid = table[k][1];
        return [k, mid.cents, +mid.B.toPrecision(3), ...[0, 1, 2].map(d =>
        {
            const parts = table[k][d].partials, shift = ref - power(parts);
            const early = parts.filter(p => p.r1 > .5 && p.r1 < 60).map(p => ({ k: p.hz/1000, r: p.r1, L: p.L0 }));
            const late = parts.filter(p => p.r2 > .3 && p.r2 != p.r1).map(p => ({ k: p.hz/1000, r: p.r2, L: p.L0 }));
            const [a1, b1] = line(early, 3, 60), [a2, b2] = line(late, .4, 20);
            const knees = parts.filter(p => p.knee < 0).map(p => p.knee).sort((a, b) => a - b);
            const knee = knees.length ? Math.min(-3, Math.max(-30, knees[knees.length >> 1])) : -12;
            const top = Math.max(0, ...parts.map(p => p.n)), levels = Array(top).fill(-99);
            for (const p of parts)
                levels[p.n - 1] = Math.round(2*(p.L0 + shift))/2;
            return [+a1.toPrecision(3), +b1.toPrecision(3), +a2.toPrecision(3), +b2.toPrecision(3), knee, ...levels];
        })];
    });
    const text = `'use strict';

// piano-table.js - the CC0 upright measured, for the synthesized piano (piano.js)
// Made by tools/piano-measure.js --emit from VSCO-2 CE's "Upright Piano" (Simon Dalzell /
// Ivy Audio, Versilian Studios; CC0): do not edit. Per recorded key: [MIDI key, cents from
// equal temperament, stiffness B, then three dynamics (soft, medium, loud)], each [the early
// decay in dB a second at 0 Hz and its rise per kHz, the late decay the same, the late
// stage's level against the start in dB, then each partial's level in dB (-99: not found)].
// Each dynamic is brought to the medium one's loudness at its key.
const pianoTable = ${JSON.stringify(rows)};
`;
    fs.writeFileSync(path.join(__dirname, '../src/player/piano-table.js'), text);
    console.log('emitted src/player/piano-table.js', (text.length/1024).toFixed(1) + ' KB', rows.length + ' keys');
    for (const r of rows.filter((r, i) => i % 4 == 0))
        console.log(`  MIDI ${r[0]}: ${r.slice(3).map(d => `r1 ${d[0]}+${d[1]}/kHz r2 ${d[2]}+${d[3]}/kHz knee ${d[4]} (${d.length - 5} partials)`).join(' | ')}`);
}
