'use strict';

///////////////////////////////////////////////////////////////////////////////
// build-dbass-o10.js - builds packs/dbass.mgpk: a plucked upright
// (contra)bass from the CC0 VSCO 2 CE files fetched by tools/fetch-sources.js
// (tools/.cache/vsco2-orch/Strings/Solo Contrabass/Pizz/), for the `dbass` voice (synth.js)
//
// The method is tools/build-packs-o9.js's, with three changes a low plucked string asks for:
//
// 1. THE PITCH MAP. VSCO names this folder an octave low: its "E0" is the open low E, standard
//    E1 (41.2 Hz, MIDI 28), measured: a name's octave n is MIDI 12*(n + 2) + its note
//    (E0 -> 28, B2 -> 59; standard E1 to B3). Each file is measured, not
//    trusted: the median of its first six harmonics' pitches (each harmonic's peak within 50
//    cents of h x the key, divided by h), 0.15 to 0.8 s after the onset, where the pluck has
//    settled. The strongest peak alone (build-packs-o9.js's measure) reads the body's
//    resonances: A1 (MIDI 45) has a 112 Hz body peak 37 cents over its own fundamental. The
//    median must be within 50 cents of the key or the build stops (a mislabel, an octave).
// 2. EACH LAYER TUNED ON ITS OWN. Two takes of one note differ by up to 10 cents here, so
//    the zone's one correction (its `cents`) would leave each layer up to 5 cents out. Each
//    layer is resampled instead as if recorded at rate x 2^(-cents/1200): in tune, `cents` 0.
// 3. STORED AT 22.05 kHz (Kaiser-windowed sinc, passband to 9.9 kHz): a bass has nothing
//    above that the player should keep (the brilliance gate measures 6-12 kHz), and it halves
//    the pack. The player resamples it to its own rate.
//
// The rest as build-packs-o9.js: mono (L + R delayed to their cross-correlation peak)/2;
// trimmed 3 ms before the onset, faded in over 2 ms; cut at the zone's `seconds` (the lowest
// root rings longest) or where the ring falls 70 dB under its peak, faded out over `fade`;
// DC removed; each layer's gain bringing the RMS of its first `window` seconds to `level`
// (one loudness across zones and layers: the layers differ in tone, the bake sets the level),
// no layer peaking past 0.6 after it; written as pcm16 (reference, tools/.cache) and ima4
// (shipped).
//
// Layers: the six lowest notes were recorded at two dynamics (v1, v3): layer 0 is v1 (soft:
// velocity buckets 0-1), layer 1 v3 (buckets 2-3). The eight upper notes have v1 only: their
// two round-robin takes (rr1, rr2) are the two layers, so a soft and a hard note are
// different plucks. E0's v1 takes have a noise floor at -56 dB, over the -60 dB bar: its two
// layers are its two v3 takes.
//
// THE CHECKS (after the ima4 decode, through the player's own sampler):
// per layer every sample finite, DC under 0.1% of the peak, the ends
// within 1% of the peak, the last 10 ms 50 dB under it, the level within 1 dB of the pack's
// (unless held at the cap), the peak after gain at most 0.62; every key from the lowest
// zone's bottom to the highest's top at buckets 0 and 3: finite, sounding, under full scale,
// and in tune: the harmonic median and the autocorrelation (tests/pitch.js, 0.15 to 0.6 s)
// both within 10 cents. The source noise floor (the quietest non-silent 50 ms, against the
// peak) at most -60 dB. The pack at most 1 MB. An audition strip:
// renders/packs/dbass.wav (git-ignored: a walking line soft then loud, each note cut by the
// next; then each zone's root left to ring).
//
// Outputs: tools/.cache/samples-o10/packs/dbass-{pcm16,ima4}.mgpk, tools/.cache/samples-o10/
// dbass-report.json; packs/dbass.mgpk with --ship.
//   node tools/build-dbass-o10.js [--ship]
///////////////////////////////////////////////////////////////////////////////

const fs = require('fs'), path = require('path');
const B = require('./build-piano-pack.js');
const { measureF0 } = require('../tests/pitch.js');
const { player, db } = B;
const root = path.join(__dirname, '..'), source = path.join(__dirname, '.cache', 'vsco2-orch'),
    out = path.join(__dirname, '.cache', 'samples-o10'), rate = 22050, peakCap = .6, maxBytes = 1 << 20;
const listFile = path.join(source, 'files.json');
if (!fs.existsSync(listFile))
    console.error('no samples yet: run node tools/fetch-sources.js vsco2-orch first'), process.exit(1);
const files = JSON.parse(fs.readFileSync(listFile, 'utf8'));
const shaOf = p => { const f = files.files.find(f => f.path == p); if (!f) throw new Error(p + ': not fetched'); return f.sha256; };
const noteNames = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const keyOf = note => { const m = /^([A-G]#?)(\d)$/.exec(note); return 12*(+m[2] + 2) + noteNames[m[1]]; }; // (VSCO's contrabass: E0 = MIDI 28)
const keyHz = key => 440*2**((key - 69)/12);

const D = 'Strings/Solo Contrabass/Pizz/', file = (n, v, rr) => D + `BKCtbss_Pizz_${n}_v${v}_rr${rr}.wav`;
const pack =
{
    id: 'dbass', layerNames: ['soft (v1) | take 1', 'loud (v3) | take 2'], seconds: [2.6, 1.6], fade: .5, window: .25, level: .09, reach: 3,
    // [name, [layer 0, layer 1]]: the cleaner take of each dynamic (the lower noise floor)
    notes: [
        ['E0', [file('E0', 3, 1), file('E0', 3, 2)]], // (v1's floor is -56 dB: both layers v3)
        ['F#0', [file('F#0', 1, 2), file('F#0', 3, 1)]],
        ['G0', [file('G0', 1, 2), file('G0', 3, 1)]],
        ['A#0', [file('A#0', 1, 1), file('A#0', 3, 1)]],
        ['C1', [file('C1', 1, 2), file('C1', 3, 1)]],
        ['D1', [file('D1', 1, 1), file('D1', 1, 2)]],
        ['E1', [file('E1', 1, 1), file('E1', 3, 1)]],
        ...['F#1', 'G#1', 'C#2', 'E2', 'G#2', 'B2'].map(n => [n, [file(n, 1, 1), file(n, 1, 2)]]),
        // (A1's takes wander up to 20 cents in their first half second, worst played 2 up: the zone
        // stops 1 up, and C#2's reaches 2 down)
        ['A1', [file('A1', 1, 1), file('A1', 1, 2)], { hi: 46 }],
    ],
};

const rmsOf = (x, a, b) => { a = Math.max(0, Math.round(a)); b = Math.min(x.length, Math.round(b)); let e = 0; for (let i = a; i < b; ++i) e += x[i]*x[i]; return Math.sqrt(e/Math.max(1, b - a)); };
const peakOf = x => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); return m; };

// the pitch of a plucked note: the median over its first six harmonics of each one's peak
// (within 50 cents of h x hz, parabola-refined) over h, in cents from hz
function harmonicCents(x, sr, from, length, hz)
{
    const size = 1 << 17, mag = B.spectrum(x, from, Math.min(length, x.length - from), size), bin = sr/size, cents = [];
    for (let h = 1; h <= 6; ++h)
    {
        const lo = Math.max(2, Math.floor(h*hz*2**(-.5/12)/bin)), hi = Math.min(mag.length - 3, Math.ceil(h*hz*2**(.5/12)/bin));
        let b = lo;
        for (let i = lo; i <= hi; ++i)
            mag[i] > mag[b] && (b = i);
        const y0 = Math.log(mag[b - 1] + 1e-20), y1 = Math.log(mag[b] + 1e-20), y2 = Math.log(mag[b + 1] + 1e-20),
            d = (y0 - 2*y1 + y2) ? .5*(y0 - y2)/(y0 - 2*y1 + y2) : 0;
        b != lo && b != hi && cents.push(1200*Math.log2((b + d)*bin/h/hz));
    }
    cents.sort((a, b) => a - b);
    const n = cents.length;
    return n ? (n & 1 ? cents[n >> 1] : (cents[n/2 - 1] + cents[n/2])/2) : NaN;
}

// any ratio, Kaiser-windowed sinc: x at `from` Hz to `to` Hz, passband to 0.45 x the lower rate
function bessel0(x) { let s = 1, t = 1; for (let k = 1; k < 40; ++k) s += (t *= (x/(2*k))**2); return s; }
function resample(x, from, to)
{
    const step = from/to, scale = Math.min(1, to/from), cutoff = .45*scale, half = Math.ceil(24/scale), beta = 8.6, norm = bessel0(beta),
        length = Math.floor((x.length - 1)/step) + 1, y = new Float64Array(length);
    for (let n = 0; n < length; ++n)
    {
        const at = n*step, c = Math.floor(at);
        let sum = 0;
        for (let k = c - half + 1; k <= c + half; ++k)
        {
            if (k < 0 || k >= x.length)
                continue;
            const d = at - k, r = d/half;
            sum += x[k]*(d ? Math.sin(2*Math.PI*cutoff*d)/(Math.PI*d) : 2*cutoff)*(Math.abs(r) < 1 ? bessel0(beta*Math.sqrt(1 - r*r))/norm : 0);
        }
        y[n] = sum;
    }
    return y;
}

// THE CLEAN: past the attack, the note kept to its own harmonics. Every take rings with the
// body's and the other strings' fixed tones (68, 104, 111 Hz, up to 7 dB under the
// fundamental): they muddy the pitch, and a zone played a tone away moves them too. From
// `cleanAt` after the onset, faded in over `cleanFade`, each sample becomes the mean of itself
// and the samples 1 and 2 periods either side (a comb, its teeth on the harmonics: 1 there,
// 0 at 2/5 and 4/5 of the way between them, -14 dB at a half); the attack, the finger's thump,
// is the take's own
const cleanAt = .06, cleanFade = .06, cleanReach = 2;
function clean(x, sr, onset, hz)
{
    const period = sr/hz, from = onset + Math.round(cleanAt*sr), fade = Math.round(cleanFade*sr), y = Float64Array.from(x),
        at = t => { const i = Math.floor(t), f = t - i; return i < 0 || i + 1 >= x.length ? 0 : x[i] + f*(x[i + 1] - x[i]); };
    for (let n = from; n < x.length; ++n)
    {
        let sum = x[n];
        for (let m = 1; m <= cleanReach; ++m)
            sum += at(n - m*period) + at(n + m*period);
        const w = Math.min(1, (n - from)/fade);
        y[n] = x[n] + w*(sum/(2*cleanReach + 1) - x[n]);
    }
    return y;
}

// one source file: mono, its onset, its measured pitch and noise floor; resampled in tune to
// 22.05 kHz from 3 ms before the onset
function load(p, key)
{
    const wav = B.readWav(path.join(source, ...p.split('/'))), [l, r = l] = wav.channels, sr = wav.rate;
    let peak = 0;
    for (const c of wav.channels) for (const v of c) peak = Math.max(peak, Math.abs(v));
    let onset = 0;
    while (Math.abs(l[onset]) < .02*peak && Math.abs(r[onset]) < .02*peak)
        ++onset;
    const lag = wav.channels.length > 1 ? B.stereoLag(l, r, onset, sr, sr) : 0,
        mono = l.map((v, i) => .5*(v + (r[i + lag] || 0)));
    const cents = harmonicCents(mono, sr, onset + Math.round(.15*sr), Math.round(.65*sr), keyHz(key));
    if (!(Math.abs(cents) < 50))
        throw new Error(`${p}: its harmonics put it ${cents.toFixed(1)} cents off MIDI ${key}: the map is wrong`);
    // the noise floor: the quietest 50 ms that is not digital silence, against the peak
    const monoPeak = peakOf(mono);
    let floor = Infinity;
    for (let i = 0, w = Math.round(.05*sr); i + w <= mono.length; i += w >> 1)
    {
        const v = rmsOf(mono, i, i + w);
        v > 1e-7 && (floor = Math.min(floor, v));
    }
    const floorDb = floor == Infinity ? -Infinity : db(floor/monoPeak);
    if (floorDb > -60)
        throw new Error(`${p}: noise floor ${floorDb.toFixed(1)} dB, over -60`);
    const cleaned = process.argv.includes('--raw') ? mono : clean(mono, sr, onset, keyHz(key)*2**(cents/1200));
    // the period, cleaned (the autocorrelation, as the tests measure it): the correction is the
    // mean of the two measures, so the note reads in tune by both
    const m = measureF0(cleaned, sr, onset + .15*sr, Math.min(cleaned.length, onset + .6*sr), keyHz(key)), auto = 1200*Math.log2(m.hz/keyHz(key)),
        tune = (cents + auto)/2;
    if (!(Math.abs(cents - auto) <= 16) || m.conf < .9)
        throw new Error(`${p}: harmonics ${cents.toFixed(1)} c, period ${auto.toFixed(1)} c (confidence ${m.conf.toFixed(2)}): the pitch is not clear`);
    const start = Math.max(0, onset - Math.round(.003*sr)), piece = cleaned.slice(start), fadeIn = Math.round(.002*sr);
    for (let i = 0; i < Math.min(fadeIn, piece.length); ++i)
        piece[i] *= .5 - .5*Math.cos(Math.PI*i/fadeIn);
    let clipped = 0;
    for (const c of wav.channels) for (const v of c) Math.abs(v) >= .999 && ++clipped;
    // (sharp by c cents: read as if recorded at a rate c cents lower, which lowers it c cents)
    return { data: resample(piece, sr*2**(-tune/1200), rate), sourceRate: sr, channels: wav.channels.length, bits: wav.bits, lag, clipped,
        sourceCents: +cents.toFixed(1), sourceAuto: +auto.toFixed(1), tune: +tune.toFixed(1), floorDb: +floorDb.toFixed(1), sourcePeakDb: +db(peak).toFixed(1), sha256: shaOf(p), path: p };
}

// the kept piece: to `seconds` or the ring's -70 dB point, faded out, mean removed
function shape(x, seconds, fade)
{
    const win = Math.round(.01*rate), peak = peakOf(x);
    let end = x.length;
    while (end > win && rmsOf(x, end - win, end) < peak*10**(-70/20))
        end -= win;
    const n = Math.min(end, Math.round(seconds*rate)), data = Float64Array.from(x.subarray(0, n)), f = Math.min(Math.round(fade*rate), n >> 1);
    let mean = 0;
    for (const v of data) mean += v;
    mean /= n;
    for (let i = 1; i < n; ++i) // (the faded-in first sample stays 0)
        data[i] -= mean;
    for (let i = 0; i < f; ++i)
        data[n - 1 - i] *= .5 - .5*Math.cos(Math.PI*i/f);
    return { data, endedEarly: end < Math.round(seconds*rate), dcRemovedDb: +db(Math.abs(mean)/peak).toFixed(1) };
}

function build()
{
    const def = pack;
    def.notes.sort((a, b) => keyOf(a[0]) - keyOf(b[0]));
    const keys = def.notes.map(([n]) => keyOf(n));
    // each zone up to the midpoint to the next root (or its own hi), from the one below's hi + 1
    const his = def.notes.map(([, , o], i) => o && o.hi || (i < keys.length - 1 ? Math.floor((keys[i] + keys[i + 1])/2) : keys[i] + def.reach));
    const zones = def.notes.map(([n, paths], i) => ({ name: n, key: keys[i], paths,
        lo: i ? his[i - 1] + 1 : keys[i] - def.reach, hi: his[i],
        seconds: def.seconds[0] + (def.seconds[1] - def.seconds[0])*(keys[i] - keys[0])/(keys[keys.length - 1] - keys[0]) }));
    for (const z of zones)
        z.layers = z.paths.map(p =>
        {
            const u = load(p, z.key), s = shape(u.data, z.seconds, def.fade);
            return { ...u, ...s, level: rmsOf(s.data, 0, def.window*rate) };
        });
    for (const z of zones)
        for (const L of z.layers)
        {
            const maxAbs = peakOf(L.data), store = .98/maxAbs, g = Math.min(def.level/L.level, peakCap/maxAbs);
            L.pcm = Int16Array.from(L.data, v => Math.max(-32768, Math.min(32767, Math.round(v*store*32768))));
            L.capped = g < def.level/L.level ? +db(g*L.level/def.level).toFixed(1) : 0;
            L.gain = +(g/store).toFixed(6);
            L.peakAfterGain = +(maxAbs*g).toFixed(3);
        }
    const velMap = [0, 0, 1, 1];
    const spec = codec => ({ id: def.id, codec, velMap, sampleRate: rate,
        zones: zones.map(z => ({ root: z.key - 57, lo: z.lo - 57, hi: z.hi - 57, cents: 0, layers: z.layers.map(L => ({ pcm: L.pcm, gain: L.gain })) })),
        source: { repo: files.repo, commit: files.commit, licence: 'CC0 1.0 Universal (repository LICENSE)', transform: 'tools/build-dbass-o10.js',
            layers: def.layerNames, files: zones.flatMap(z => z.layers.map(L => ({ path: L.path, sha256: L.sha256 }))) } });
    const pcm = B.packBytes(spec('pcm16')).bytes, ima = B.packBytes(spec('ima4')).bytes;
    player.samplerDecode(pcm);
    const report = { id: def.id, rate, layerNames: def.layerNames, level: def.level, window: def.window, velMap,
        zones: zones.map(z => ({ key: z.key, name: z.name, lo: z.lo, hi: z.hi,
            layers: z.layers.map(L => ({ path: L.path, sourceRate: L.sourceRate, channels: L.channels, bits: L.bits, lag: L.lag, clipped: L.clipped,
                sourcePeakDb: L.sourcePeakDb, sourceCents: L.sourceCents, sourceAuto: L.sourceAuto, tune: L.tune, floorDb: L.floorDb, frames: L.pcm.length, seconds: +(L.pcm.length/rate).toFixed(2),
                endedEarly: L.endedEarly, dcRemovedDb: L.dcRemovedDb, gain: L.gain, peakAfterGain: L.peakAfterGain, cappedDb: L.capped || undefined })) })),
        sizes: { pcm16: pcm.length, ima4: ima.length }, hashes: { ima4: { fnv: player.samplerHash(ima), sha256: B.sha256(ima) } } };
    return { report, pcm, ima };
}

// the checks, on the shipped (ima4) bytes through the player's decoder and sampler
function verify(bytes, rep)
{
    const p = player.samplerDecode(bytes), R = player.musicRate, fails = [], fail = why => fails.push(why), pitches = [];
    bytes.length > maxBytes && fail(`${bytes.length} bytes, over ${maxBytes}`);
    p.zones.forEach((z, zi) => z.layers.forEach((L, li) =>
    {
        const d = L.data, n = d.length, pk = peakOf(d), where = `zone ${zi} (MIDI ${z.root + 57}) layer ${li}`;
        if (!d.every(Number.isFinite))
            return fail(where + ': not finite');
        let mean = 0;
        for (const v of d) mean += v;
        mean /= n;
        Math.abs(mean)/pk > 1e-3 && fail(`${where}: DC ${(Math.abs(mean)/pk).toExponential(2)} of peak`);
        (Math.abs(d[0])/pk > .01 || Math.abs(d[n - 1])/pk > .01) && fail(`${where}: ends not near 0`);
        db(rmsOf(d, n - .01*p.sampleRate, n)/pk) > -50 && fail(`${where}: last 10 ms under 50 dB down`);
        const scale = L.gain/32768, off = db(rmsOf(d, 0, rep.window*p.sampleRate)*scale/rep.level);
        !rep.zones[zi].layers[li].cappedDb && Math.abs(off) > 1 && fail(`${where}: level ${off.toFixed(2)} dB from the pack's`);
        pk*scale > .62 && fail(`${where}: peaks at ${(pk*scale).toFixed(3)} after gain`);
    }));
    let loudest = 0;
    for (let key = p.zones[0].lo; key <= p.zones[p.zones.length - 1].hi; ++key)
        for (const b of [0, 3])
        {
            const x = player.samplerRender(p, key, b, 0), pk = peakOf(x), hz = keyHz(key + 57), where = `MIDI ${key + 57} bucket ${b}`;
            if (!x.every(Number.isFinite) || !(pk > .01))
            {
                fail(`${where}: not finite or silent`);
                continue;
            }
            loudest = Math.max(loudest, pk);
            const h = harmonicCents(x, R, Math.round(.15*R), Math.round(.65*R), hz), m = measureF0(x, R, .15*R, Math.min(x.length, .6*R), hz),
                auto = 1200*Math.log2(m.hz/hz);
            pitches.push({ key: key + 57, b, harmonic: +h.toFixed(1), auto: +auto.toFixed(1), conf: +m.conf.toFixed(2) });
            Math.abs(h) > 10 && fail(`${where}: harmonics ${h.toFixed(1)} cents off`);
            (Math.abs(auto) > 10 || m.edge) && fail(`${where}: autocorrelation ${auto.toFixed(1)} cents off`);
        }
    loudest >= 1 && fail(`a note reaches full scale (${loudest.toFixed(3)})`);
    return { pack: p, fails, pitches, loudest };
}

// the audition strip: a walking line over the range, soft then loud, each note cut by the next
// (as the voice is played: monophonic), then each zone's root left to ring
function strip(p)
{
    const R = player.musicRate, line = [28, 31, 33, 35, 36, 38, 40, 43, 45, 43, 41, 40, 38, 36, 35, 33, 31, 33, 36, 40, 43, 45, 48, 50, 52, 55, 57, 59];
    const total = Math.round((2*line.length*.4 + 2 + p.zones.length*1.6 + 2)*R), out = new Float32Array(total);
    const put = (x, at, cut) => { const fade = Math.round(.02*R), end = Math.min(x.length, cut + fade, total - at); for (let i = 0; i < end; ++i) out[at + i] += x[i]*(i < cut ? 1 : 1 - (i - cut)/fade); };
    let t = 0;
    for (const b of [0, 3])
    {
        for (const k of line)
            put(player.samplerRender(p, k - 57, b, 0), Math.round(t*R), Math.round(.4*R)), t += .4;
        t += 1;
    }
    for (const z of p.zones)
        put(player.samplerRender(p, z.root, 3, 0), Math.round(t*R), Infinity), t += 1.6;
    return out;
}

const r = build();
fs.mkdirSync(path.join(out, 'packs'), { recursive: true });
fs.writeFileSync(path.join(out, 'packs', 'dbass-pcm16.mgpk'), r.pcm);
fs.writeFileSync(path.join(out, 'packs', 'dbass-ima4.mgpk'), r.ima);
const v = verify(r.ima, r.report);
r.report.check = { fails: v.fails, loudest: +v.loudest.toFixed(3), pitches: v.pitches };
fs.writeFileSync(path.join(out, 'dbass-report.json'), JSON.stringify(r.report, null, 1));
console.log(`dbass: ${r.report.zones.length} zones x ${r.report.layerNames.length} layers at ${rate} Hz, ima4 ${r.report.sizes.ima4} bytes, sha256 ${r.report.hashes.ima4.sha256}`);
for (const z of r.report.zones)
    console.log(`  MIDI ${z.key} ${z.name} [${z.lo}..${z.hi}] ` + z.layers.map(L => `${path.basename(L.path)} ${L.sourceCents}c/${L.sourceAuto}c floor ${L.floorDb} ${L.seconds}s${L.endedEarly ? '*' : ''} pk ${L.peakAfterGain}${L.cappedDb ? ` capped ${L.cappedDb}dB` : ''}${L.clipped ? ` CLIP ${L.clipped}` : ''}`).join(' | '));
const worst = k => v.pitches.reduce((w, q) => Math.abs(q[k]) > Math.abs(w[k]) ? q : w);
console.log(`  pitch, every key at buckets 0 and 3: harmonics worst ${worst('harmonic').harmonic} c (MIDI ${worst('harmonic').key}), autocorrelation worst ${worst('auto').auto} c (MIDI ${worst('auto').key}); loudest ${v.loudest.toFixed(3)}`);
console.log(v.fails.length ? `  FAIL:\n    ${v.fails.join('\n    ')}` : '  PASS');
fs.mkdirSync(path.join(root, 'renders/packs'), { recursive: true });
fs.writeFileSync(path.join(root, 'renders/packs/dbass.wav'), require('../src/wav.js').wavBytes([strip(v.pack)], player.musicRate));
if (v.fails.length)
    process.exitCode = 1;
else if (process.argv.includes('--ship'))
{
    fs.copyFileSync(path.join(out, 'packs', 'dbass-ima4.mgpk'), path.join(root, 'packs', 'dbass.mgpk'));
    console.log('  shipped packs/dbass.mgpk');
}
