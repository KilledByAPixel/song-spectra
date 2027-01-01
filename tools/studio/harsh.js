'use strict';
// Overnight 18: which pitched sounds are harsh, in the songs themselves (no judge, no ear: a ranking to check against a listener's).
//   node tools/studio/harsh.js [STYLE...] [--palettes | --seeds A,B,...] [--root WORKTREE] [--out FILE.json]
// Each pitched part alone over the loudest-tuned chorus that plays it, its effects and filter curves on, against the whole mix there:
//   ring   the loudest third-octave band between 1.6 and 6.3 kHz, 95th percentile of its 93 ms frames, dB against the mix's RMS:
//          one hard partial where the ear is keenest (a bell's, a tine's, a saw's edge)
//   edge   all of 2 to 6.3 kHz in those frames, dB against the part's own body (200 Hz to 1 kHz): how bright the sound itself is
//   fizz   6 to 12 kHz share of the part, dB (tools/brilliance.js; over -35 matched the ratings of overnight 9)
//   body   its level between 200 Hz and 1.6 kHz, dB against the mix: a softer sound must keep it, or the tune sinks
//   bite   the same loudest band in the 50 ms after a note's start against 200 ms later, dB: how hard it speaks
const fs = require('fs'), path = require('path');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const root = path.resolve(arg('root', path.join(__dirname, '../..')));
const { songWith, seeded } = require(path.join(root, 'tools/studio/studio-check.js')), { heard, Q } = require(path.join(root, 'tools/studio/mix-check.js')), { profile } = require(path.join(root, 'tools/judge/mix-profile.js'));
const db = x => 10*Math.log10(Math.max(1e-18, x)), rate = Q.musicRate, N = 4096, hop = 2048;
const hann = Float64Array.from({ length: N }, (_, i) => .5 - .5*Math.cos(2*Math.PI*i/N));
function fft(re, im)
{
    const n = re.length;
    for (let i = 1, j = 0; i < n; ++i) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let s = 2; s <= n; s <<= 1)
        for (let k = 0, h = s >> 1; k < h; ++k)
        {
            const c = Math.cos(-2*Math.PI*k/s), d = Math.sin(-2*Math.PI*k/s);
            for (let i = k; i < n; i += s) { const a = re[i + h]*c - im[i + h]*d, b = re[i + h]*d + im[i + h]*c; re[i + h] = re[i] - a, im[i + h] = im[i] - b, re[i] += a, im[i] += b; }
        }
}
const power = (ch, at) => { const out = new Float64Array(N/2); for (const c of ch) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; ++i) re[i] = (c[at + i] || 0)*hann[i]; fft(re, im); for (let k = 0; k < N/2; ++k) out[k] += 2*(re[k]*re[k] + im[k]*im[k])/(N*N*.375)/ch.length; } return out; };
const band = (p, lo, hi) => { let s = 0; for (let k = Math.max(1, Math.round(lo*N/rate)); k < Math.min(N/2, Math.round(hi*N/rate)); ++k) s += p[k]; return s; };
const thirds = [2000, 2500, 3150, 4000, 5000].map(f => [f*2**(-1/6), f*2**(1/6)]), hard = p => Math.max(...thirds.map(([a, b]) => band(p, a, b)));
const at = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q*s.length))]; };
const names = { 5: 'lead', 6: 'chords', 7: 'arp', 9: 'second', 10: 'pad' }; // (the pad: a pumping song's)

// only: the parts to measure (all). where: the sections (the last of them that plays the part). mixLevel: a mix power measured before, to hold several versions of a part against one mix
function measure(song, only, mixLevel, where = /chorus|drop/)
{
    const v = heard(song), l = Q.songLayout(v), peaks = v.sections.map((x, k) => where.test(x.name) ? k : -1).filter(k => k >= 0), rows = [], mixes = new Map;
    const alone = (k, i) => { const one = Q.musicClone(v); one.order = [k], one.loop = 0, one.loopEnd = 1; i !== undefined && (one.master = { ...one.master, drive: 0, glue: 0 }, one.instruments.forEach((x, j) => j != i && (x.vol = 0))); return Q.musicBake(Q.songValidate(one), { ending: true }).samples; };
    for (const i of Object.keys(names).map(Number))
    {
        const inst = v.instruments[i];
        if (!inst || inst.type == 'none' || only && !only.includes(names[i]))
            continue;
        const mine = peaks.filter(k => v.sections[k].patterns.some(([p]) => v.patterns[p].inst == i && v.patterns[p].notes.length)), k = mine[mine.length - 1];
        if (k === undefined)
            continue;
        if (mixLevel !== undefined)
            mixes.set(k, mixLevel);
        if (!mixes.has(k)) { const m = alone(k); let s = 0, n = 0; for (const c of m) for (const x of c) s += x*x, ++n; mixes.set(k, s/n); }
        const ch = alone(k, i), frames = []; for (let a = 0; a + N < ch[0].length; a += hop) frames.push(power(ch, a));
        const total = frames.map(p => band(p, 60, 16000)), top = Math.max(...total), on = frames.filter((p, j) => total[j] > top*1e-3), hards = on.map(hard);
        const pos = l.sections.findIndex(s => s.section == k), base = l.sections[pos].start, starts = [...new Set(l.notes.filter(n => n.position == pos && n.inst == i).map(n => n.time - base))];
        const bites = starts.map(s => db(hard(power(ch, s))) - db(hard(power(ch, s + Math.round(.2*rate))))), pitches = l.notes.filter(n => n.position == pos && n.inst == i).map(n => n.pitch);
        rows.push({ part: names[i], type: inst.type, mix: mixes.get(k), body: db(on.reduce((t, p) => t + band(p, 200, 1600), 0)/on.length) - db(mixes.get(k)), ring: db(at(hards, .95)) - db(mixes.get(k)), edge: db(at(on.map(p => band(p, 2000, 6300)/Math.max(1e-15, band(p, 200, 1000))), .9)), fizz: profile(ch.length > 1 ? ch : [ch[0], ch[0]], rate).bands.brilliance, bite: at(bites, .5), high: Math.round(Math.max(...pitches)),
            // (what the filter at c would leave of it, from this one render: the player's lowpass is second order, -3 dB at its cutoff)
            under: c => { const wc = Math.tan(Math.PI*70*(18000/70)**c/rate), g = Float64Array.from({ length: N/2 }, (_, k) => 1/(1 + (Math.tan(Math.PI*k/N)/wc)**4)), f = on.map(p => p.map((x, k) => x*g[k])); return { ring: db(at(f.map(hard), .95)) - db(mixes.get(k)), body: db(f.reduce((t, p) => t + band(p, 200, 1600), 0)/f.length) - db(mixes.get(k)) }; } });
    }
    return rows;
}
module.exports = { measure };
if (require.main == module)
{
    const all = Object.keys(Q.studioLibrary), styles = process.argv.slice(2).filter(s => all.includes(s)), rows = [], sealed = arg('seeds') == 'page' && JSON.parse(fs.readFileSync(arg('file'))).showcase;
    const print = r => console.log(`${r.style.padEnd(10)}${String(r.job).padEnd(20)}${r.part.padEnd(7)}${r.type.padEnd(9)} ring ${r.ring.toFixed(1).padStart(6)}  edge ${r.edge.toFixed(1).padStart(6)}  fizz ${r.fizz.toFixed(1).padStart(6)}  bite ${r.bite.toFixed(1).padStart(5)}  top ${r.high}`);
    for (const style of styles.length ? styles : all)
    {
        const lib = Q.studioLibrary[style], hook = (lib.hooks.find(h => h.strategy == 'cell') || lib.hooks[0]).id;
        const jobs = sealed ? sealed[style].map(s => [s, () => Q.generate(style, {}, seeded(s))]) : arg('seeds') ? arg('seeds').split(',').map(s => [s, () => Q.generate(style, {}, seeded(+s))]) : lib.palettes.map(p => [p.name, () => songWith(style, { palette: p.name, sHook: hook }, 1001).song]);
        // (the pad is the same in every sound set but for what plays beside it: heard once, in the first, pumping)
        sealed || arg('seeds') || !lib.pump || jobs.push(['pumping', () => songWith(style, { palette: lib.palettes[0].name, sHook: hook }, 1001, { pump: 1 }).song]);
        for (const [job, make] of jobs)
            for (const r of measure(make())) rows.push({ style, job, ...r }), print(rows[rows.length - 1]);
    }
    console.log('\nhardest first (ring)'), rows.slice().sort((a, b) => b.ring - a.ring).slice(0, 40).forEach(print);
    arg('out') && fs.writeFileSync(arg('out'), JSON.stringify(rows));
}
