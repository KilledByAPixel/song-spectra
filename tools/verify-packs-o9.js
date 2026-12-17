'use strict';

///////////////////////////////////////////////////////////////////////////////
// verify-packs-o9.js - checks Overnight 9's packs (packs/<id>.mgpk, built by
// tools/build-packs-o9.js) through the player's own decoder and sampler, loaded as the tests
// load them (tests/load.js), and writes an audition strip per pack to
// renders/overnight-9/packs/<id>.wav
//
// Per zone and layer, on the decoded data: every sample finite; the mean (DC) under 0.1% of
// the peak; the first and last samples within 1% of the peak, the last 10 ms 50 dB under it;
// the level after gain (RMS of the pack's window; a swell's loudest 0.5 s) within 1 dB of
// the pack's level unless the build held it at the peak cap; the peak after gain at most 0.62 (the build's cap, 0.6, and the codec's error).
// Per key, every key of every zone at the soft and the loud bucket rendered: finite, sounding,
// under full scale; pitched packs: the fundamental of the zone roots and of each zone's ends
// measured and within 10 cents of the key: the strongest spectral peak within 100 cents of
// the key, 20 ms to 0.4 s into the rendered note (Hann, zero-padded to 2^17). Autocorrelation
// (tests/pitch.js measureF0) is reported too, but is not the check: it locks onto the
// inharmonic upper modes of a bar (vibes, glockenspiel) and the sympathetic ringing of a
// kalimba's other tines, and reads those notes up to a semitone off.
//   node tools/verify-packs-o9.js [id ...]
///////////////////////////////////////////////////////////////////////////////

const fs = require('fs'), path = require('path');
const { loadAll } = require('../tests/load.js');
const { measureF0 } = require('../tests/pitch.js');
const { wavBytes } = require('../src/wav.js');
const B = require('./build-piano-pack.js');
const P = loadAll(['samplerDecode', 'samplerRender', 'samplerHash', 'musicRate']);
const root = path.join(__dirname, '..'), R = P.musicRate;
const reports = path.join(__dirname, '.cache', 'samples-o9');
const db = x => 20*Math.log10(Math.max(x, 1e-12));
const rms = (x, a, b) => { let e = 0; a = Math.max(0, a); b = Math.min(x.length, b); for (let i = a; i < b; ++i) e += x[i]*x[i]; return Math.sqrt(e/Math.max(1, b - a)); };
const peakOf = x => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); return m; };
const unpitched = new Set(['cymbal']);
// the strongest bin of mag between lo and hi Hz, parabola-refined
function peakIn(mag, size, lo, hi)
{
    const binHz = R/size, a = Math.max(2, Math.floor(lo/binHz)), b = Math.min(mag.length - 3, Math.ceil(hi/binHz));
    let best = a;
    for (let i = a; i <= b; ++i)
        mag[i] > mag[best] && (best = i);
    const y0 = Math.log(mag[best - 1] + 1e-20), y1 = Math.log(mag[best] + 1e-20), y2 = Math.log(mag[best + 1] + 1e-20),
        d = (y0 - 2*y1 + y2) ? .5*(y0 - y2)/(y0 - 2*y1 + y2) : 0;
    return { hz: (best + d)*binHz, mag: mag[best] };
}

function verify(id)
{
    const bytes = new Uint8Array(fs.readFileSync(path.join(root, 'packs', id + '.mgpk'))), pack = P.samplerDecode(bytes),
        rep = JSON.parse(fs.readFileSync(path.join(reports, id + '-report.json'), 'utf8')), fails = [], lines = [];
    const fail = why => fails.push(why);
    const levels = [];
    pack.zones.forEach((z, zi) => z.layers.forEach((L, li) =>
    {
        const d = L.data, n = d.length, pk = peakOf(d), where = `zone ${zi} (root ${z.root + 57}) layer ${li}`;
        let mean = 0;
        for (const v of d) { if (!Number.isFinite(v)) return fail(where + ': not finite'); mean += v; }
        mean /= n;
        const dc = Math.abs(mean)/pk, first = Math.abs(d[0])/pk, last = Math.abs(d[n - 1])/pk, tail = db(rms(d, n - Math.round(.01*pack.sampleRate), n)/pk);
        dc > 1e-3 && fail(`${where}: DC ${dc.toExponential(2)} of peak`);
        (first > .01 || last > .01) && fail(`${where}: ends ${first.toFixed(4)}, ${last.toFixed(4)} of peak`);
        tail > -50 && fail(`${where}: last 10 ms only ${tail.toFixed(1)} dB under the peak`);
        const scale = L.gain/32768, swell = rep.zones[zi].layers[li].levelAt !== undefined;
        let level = rms(d, 0, Math.round(rep.window*pack.sampleRate))*scale;
        if (swell)
            for (let i = 0, w = Math.round(.5*pack.sampleRate); i + w <= n; i += Math.round(.05*pack.sampleRate))
                level = Math.max(level, rms(d, i, i + w)*scale);
        const capped = rep.zones[zi].layers[li].cappedDb, off = db(level/rep.level), peakAfter = pk*scale;
        !capped && Math.abs(off) > 1 && fail(`${where}: level ${off.toFixed(2)} dB from the pack's`);
        peakAfter > .62 && fail(`${where}: peaks at ${peakAfter.toFixed(3)} after gain`);
        levels.push({ off, capped });
        lines.push(`  ${where}: ${(n/pack.sampleRate).toFixed(2)} s, DC ${dc.toExponential(1)}, ends ${first.toFixed(4)}/${last.toFixed(4)}, tail ${tail.toFixed(0)} dB, level ${off >= 0 ? '+' : ''}${off.toFixed(2)} dB${capped ? ` (capped ${capped} dB)` : ''}, peak ${peakAfter.toFixed(3)}`);
    }));

    // every key, soft and loud
    const lo = pack.zones[0].lo, hi = pack.zones[pack.zones.length - 1].hi, pitchErr = [];
    let rendered = 0, loudest = 0;
    for (let key = lo; key <= hi; ++key)
        for (const b of [0, 3])
        {
            const x = P.samplerRender(pack, key, b, 0), pk = peakOf(x);
            ++rendered;
            if (!x.every(Number.isFinite)) fail(`key ${key + 57} bucket ${b}: not finite`);
            if (!(pk > .01)) fail(`key ${key + 57} bucket ${b}: silent (${pk})`);
            loudest = Math.max(loudest, pk);
        }
    loudest >= 1 && fail(`a note reaches full scale (${loudest.toFixed(3)})`);
    // the pitch of each zone's root and ends
    if (!unpitched.has(id))
        for (const z of pack.zones)
            for (const key of [...new Set([z.lo, z.root, z.hi])])
                for (const b of [0, 3])
                {
                    const hz = 440*2**((key + 57 - 69)/12), x = P.samplerRender(pack, key, b, 0),
                        m = measureF0(x, R, .03*R, Math.min(x.length, .4*R), hz), auto = 1200*Math.log2(m.hz/hz),
                        size = 1 << 17, mag = B.spectrum(x, Math.round(.02*R), Math.min(x.length - Math.round(.02*R), Math.round(.38*R)), size),
                        own = peakIn(mag, size, hz*2**(-1/12), hz*2**(1/12)), top = peakIn(mag, size, 40, 10000),
                        cents = 1200*Math.log2(own.hz/hz), relDb = db(own.mag/top.mag);
                    pitchErr.push({ key: key + 57, b, cents: +cents.toFixed(1), relDb: +relDb.toFixed(1), auto: +auto.toFixed(1) });
                    Math.abs(cents) > 10 && fail(`key ${key + 57} bucket ${b}: sounds ${cents.toFixed(1)} cents off`);
                    relDb < -30 && fail(`key ${key + 57} bucket ${b}: its fundamental is ${relDb.toFixed(1)} dB under the strongest peak`);
                }
    // the largest distance from a key to its zone's root
    const reach = Math.max(...pack.zones.map(z => Math.max(z.root - z.lo, z.hi - z.root)));
    const plain = levels.filter(l => !l.capped).map(l => l.off), spread = Math.max(...plain) - Math.min(...plain);
    return { id, bytes: bytes.length, fnv: P.samplerHash(bytes), rate: pack.sampleRate, zones: pack.zones.length, layers: pack.zones[0].layers.length, velMap: pack.velMap,
        range: [lo + 57, hi + 57], roots: pack.zones.map(z => z.root + 57), reach, rendered, loudest: +loudest.toFixed(3), levelSpreadDb: +spread.toFixed(2),
        worstPitch: pitchErr.length ? pitchErr.reduce((w, p) => Math.abs(p.cents) > Math.abs(w.cents) ? p : w) : null, pitchErr, fails, lines, pack };
}

// the audition strip: pitched, a major scale over the range soft then loud (each note cut at
// 1.2 s), then an arpeggiated chord left to ring, soft and loud; the cymbal: each hit, then
// each swell
function strip(v)
{
    const { pack } = v, parts = [], at = [];
    let t = 0;
    const place = (x, when) => { parts.push(x); at.push(Math.round(when*R)); };
    const cut = (x, s) => { const n = Math.min(x.length, Math.round(s*R)), y = x.slice(0, n), f = Math.min(n, Math.round(.15*R)); for (let i = 0; i < f; ++i) y[n - 1 - i] *= i/f; return y; };
    if (unpitched.has(v.id))
    {
        for (const [key, b, len] of [[0, 0, 4], [0, 3, 4], [12, 0, 5], [12, 3, 7]])
            place(P.samplerRender(pack, key, b, 0), t), t += len;
    }
    else
    {
        const lo = v.range[0], hi = v.range[1], major = [0, 2, 4, 5, 7, 9, 11];
        let c = Math.ceil(lo/12)*12;
        const scale = [];
        for (let k = c; k <= hi; ++k) major.includes(k % 12) && scale.push(k);
        for (const b of [0, 3])
        {
            for (const k of scale)
                place(cut(P.samplerRender(pack, k - 57, b, 0), 1.2), t), t += .22;
            t += 1.2;
        }
        const mid = scale[Math.floor(scale.length/3)] - scale[Math.floor(scale.length/3)] % 12, chord = [0, 4, 7, 11, 14].map(i => mid + i).filter(k => k <= hi);
        for (const b of [0, 3])
        {
            chord.forEach((k, i) => place(P.samplerRender(pack, k - 57, b, 0), t + .09*i));
            t += 3.2;
        }
    }
    const total = Math.max(...parts.map((x, i) => at[i] + x.length)), out = new Float32Array(total);
    parts.forEach((x, i) => { for (let j = 0; j < x.length; ++j) out[at[i] + j] += x[j]; });
    return out;
}

const names = process.argv.slice(2).length ? process.argv.slice(2) : ['vibes', 'marimba', 'glock', 'kalimba', 'fmpiano', 'cymbal'];
fs.mkdirSync(path.join(root, 'renders/overnight-9/packs'), { recursive: true });
let total = 0, bad = 0;
for (const id of names)
{
    const v = verify(id);
    total += v.bytes;
    const s = strip(v), pk = peakOf(s);
    fs.writeFileSync(path.join(root, 'renders/overnight-9/packs', id + '.wav'), wavBytes([s], R));
    console.log(`${id}: ${v.bytes} bytes (fnv ${v.fnv}), ${v.rate} Hz, ${v.zones} zones x ${v.layers} layers, velMap ${v.velMap}, keys ${v.range[0]}..${v.range[1]}, roots ${v.roots}, farthest ${v.reach} from a root, ${v.rendered} notes rendered, loudest ${v.loudest}, level spread ${v.levelSpreadDb} dB (uncapped layers)` +
        (v.worstPitch ? `, worst pitch ${v.worstPitch.cents} c at ${v.worstPitch.key}/${v.worstPitch.b} (fundamental within ${Math.min(...v.pitchErr.map(p => p.relDb))} dB of the strongest peak; autocorrelation worst ${Math.max(...v.pitchErr.map(p => Math.abs(p.auto)))} c)` : '') + `; strip ${(s.length/R).toFixed(1)} s, peak ${pk.toFixed(2)}`);
    for (const l of v.lines) console.log(l);
    console.log(v.fails.length ? `  FAIL:\n    ${v.fails.join('\n    ')}` : '  PASS');
    v.fails.length && ++bad;
}
console.log(`total ${total} bytes (${(total/1048576).toFixed(2)} MiB); ${bad ? bad + ' pack(s) failed' : 'all passed'}`);
process.exitCode = bad ? 1 : 0;
