'use strict';

// How loud each part is against the lead, as heard: a balance gauge (overnight 6).
//   node tools/balance.js [style,...] [seeds, 8] [--tree DIR]
// Defined before its first reading, 2026-11-30:
//   Each instrument is soloed as tools/song-sheet.js does (its sends, chorus, pan and curves kept; the
//   limiter, glue, drive and dust off, the finish's gain divided out: levels before the master).
//   Window: the song's peak sections (chorus, drop), else its loudest section by parts; the piano swapped
//   for the synth piano as the bench hears it.
//   lufs: ITU-R BS.1770-4 K-weighting, 400 ms blocks overlapped 75%, gates at -70 LUFS and -10 LU.
//   hit: for drums, the mean over onsets of the K-weighted level of the 80 ms from each onset (dB), since
//   an integrated loudness averages the silence between hits.
//   A part that does not play in the window reads -Infinity and is left out of medians.
const path = require('path');
const rate = 44100, root = path.join(__dirname, '..');

// K-weighting (BS.1770-4 annex 1, the filters re-derived for 44.1 kHz): a high shelf, then a high-pass
function biquad(x, [b0, b1, b2, a1, a2])
{
    const y = new Float64Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; ++i)
    {
        const v = b0*x[i] + b1*x1 + b2*x2 - a1*y1 - a2*y2;
        x2 = x1, x1 = x[i], y2 = y1, y1 = v, y[i] = v;
    }
    return y;
}
function shelf()
{
    const f0 = 1681.974450955533, G = 3.999843853973347, Q = .7071752369554196, K = Math.tan(Math.PI*f0/rate), Vh = 10**(G/20), Vb = Vh**.4996667741545416, a0 = 1 + K/Q + K*K;
    return [(Vh + Vb*K/Q + K*K)/a0, 2*(K*K - Vh)/a0, (Vh - Vb*K/Q + K*K)/a0, 2*(K*K - 1)/a0, (1 - K/Q + K*K)/a0];
}
function high()
{
    const f0 = 38.13547087602444, Q = .5003270373238773, K = Math.tan(Math.PI*f0/rate), a0 = 1 + K/Q + K*K;
    return [1, -2, 1, 2*(K*K - 1)/a0, (1 - K/Q + K*K)/a0];
}
const kWeight = x => biquad(biquad(x, shelf()), high());
const db = p => p > 0 ? -.691 + 10*Math.log10(p) : -Infinity;

// the gated loudness of weighted channels (already K-weighted) over [from, to)
function balanceLoudness(channels, from = 0, to = channels[0].length)
{
    const size = Math.round(.4*rate), hop = size >> 2, powers = [];
    for (let at = from; at + size <= to; at += hop)
    {
        let p = 0;
        for (const c of channels)
        {
            let e = 0;
            for (let i = at; i < at + size; ++i) e += c[i]*c[i];
            p += e/size;
        }
        powers.push(p);
    }
    const mean = list => list.reduce((s, x) => s + x, 0)/list.length, over = (list, lim) => list.filter(p => db(p) > lim);
    const a = over(powers, -70);
    if (!a.length) return -Infinity;
    return db(mean(over(a, db(mean(a)) - 10)));
}
// the mean level of the 80 ms after each onset
function balanceHits(channels, onsets)
{
    const size = Math.round(.08*rate), list = [];
    for (const at of onsets)
        if (at + size <= channels[0].length)
            list.push(channels.reduce((p, c) => { let e = 0; for (let i = at; i < at + size; ++i) e += c[i]*c[i]; return p + e/size; }, 0));
    return list.length ? db(list.reduce((s, x) => s + x, 0)/list.length) : -Infinity;
}

const loudSections = v => { const peak = v.sections.map((s, i) => /chorus|drop/.test(s.name) ? i : -1).filter(i => i >= 0); return peak.length ? peak : [v.sections.reduce((m, s, i) => s.name != 'ending' && s.patterns.length > v.sections[m].patterns.length ? i : m, 0)]; };

function balanceStems(song, P)
{
    const v = P.songValidate(song);
    v.instruments.forEach(i => i.type == 'piano' && (i.type = 'mpiano', delete i.pack));
    const l = P.songLayout(v), stems = Object.defineProperty(new Map, 'size_', { get: () => 0, set() {} });
    P.musicBake(v, { ending: true, stems });
    const peaks = loudSections(v), windows = l.sections.filter(s => peaks.includes(s.section)).map(s => [s.start, s.end]);
    const roomK = v.instruments.findIndex(i => i.reverb && i.vol), out = [];
    v.instruments.forEach((inst, k) =>
    {
        if (inst.type == 'none' || !inst.vol || !l.notes.some(n => n.inst == k)) return;
        const matters = (x, j) => j == roomK || /kick/.test(x.type) || x.chokeGroup || x.pedalGroup;
        const one = { ...v, instruments: v.instruments.map((x, j) => j == k || !x.vol ? x : { ...x, vol: matters(x, j) ? x.vol*1e-9 : 0, chorus: 0 }),
            master: { ...v.master, drive: 0, mixRev: 3, loudness: -12, wobble: 0, glue: 0, dusty: 0 } };
        const solo = P.musicBake(one, { ending: true, stems }), g = 10**(12/20)/solo.gain;
        const ch = solo.samples.map(c => kWeight(c.map(x => x*g)));
        const pieces = windows.map(([a, b]) => [a, Math.min(b, ch[0].length)]).filter(([a, b]) => b > a), hits = [];
        let mid = 0, side = 0;
        // the windows end to end
        const joined = ch.map(c =>
        {
            const y = new Float64Array(pieces.reduce((s, [a, b]) => s + b - a, 0));
            let at = 0;
            for (const [a, b] of pieces) y.set(c.subarray(a, b), at), at += b - a;
            return y;
        });
        for (const [a, b] of pieces) hits.push(...l.notes.filter(n => n.inst == k && n.time >= a && n.time < b).map(n => Math.round(n.time)));
        const [L, R] = joined;
        for (let i = 0; i < L.length; ++i) { const m = (L[i] + R[i])/2, s = (L[i] - R[i])/2; mid += m*m, side += s*s; }
        out.push({ k, type: inst.type, drum: !!P.instrumentInfo(inst).drum, lufs: balanceLoudness(joined), hit: balanceHits(ch, hits), sideMid: mid ? Math.sqrt(side/mid) : 0, vol: inst.vol });
    });
    return out;
}

module.exports = { kWeight, balanceLoudness, balanceHits, balanceStems };

if (require.main == module)
{
    const args = process.argv.slice(2), t = args.indexOf('--tree'), tree = t >= 0 ? args.splice(t, 2)[1] : root;
    const L = require(path.join(path.resolve(tree), 'tests/load.js'));
    const P = L.loadAll(['generate', 'songValidate', 'songLayout', 'musicBake', 'musicRegisterPack', 'instrumentInfo']), seeded = L.seeded, fs = require('fs');
    for (const f of fs.readdirSync(path.join(root, 'packs')).filter(f => f.endsWith('.mgpk')))
        P.musicRegisterPack(fs.readFileSync(path.join(root, 'packs', f)));
    const list = (args[0] || 'synthwave,chiptune,dnb,ambient,lofi,adventure,action,techno').split(','), seeds = +args[1] || 8;
    const med = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
    for (const style of list)
    {
        const rows = {}, byType = {}, width = {};
        for (let s = 0; s < seeds; ++s)
        {
            const stems = balanceStems(P.generate(style, {}, seeded(1001 + s)), P), lead = stems.find(x => x.k == (style == 'techno' ? 4 : 5)), ref = lead ? lead.lufs : NaN;
            for (const x of stems)
            {
                const rel = (x.drum ? x.hit : x.lufs) - (Number.isFinite(ref) ? ref : 0);
                (rows[x.k] = rows[x.k] || []).push(rel), (width[x.k] = width[x.k] || []).push(x.sideMid);
                (byType[x.k + ':' + x.type] = byType[x.k + ':' + x.type] || []).push(rel);
            }
        }
        console.log(style + '  (dB against the lead; drums by hit)');
        for (const k in rows)
            console.log('  ' + k.padEnd(3), med(rows[k]).toFixed(1).padStart(6), ' range', Math.min(...rows[k].filter(Number.isFinite)).toFixed(0), Math.max(...rows[k].filter(Number.isFinite)).toFixed(0), ' s/m', med(width[k]).toFixed(2), '  ',
                Object.entries(byType).filter(([n]) => n.split(':')[0] == k).map(([n, a]) => n.split(':')[1] + ' ' + med(a).toFixed(1) + ' x' + a.length).join(', '));
    }
}
