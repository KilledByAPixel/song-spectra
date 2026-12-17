'use strict';

///////////////////////////////////////////////////////////////////////////////
// build-packs-o9.js - builds Overnight 9's one-shot sample packs from the CC0 VCSL files
// fetched by tools/fetch-vcsl-o9.js (tools/.cache/samples-o9/vcsl/): vibes, marimba,
// glock, kalimba, fmpiano (pitched) and cymbal (an unpitched drum-style pack)
//
// Reuses tools/build-piano-pack.js's WAV reader, spectrum, stereo alignment and .mgpk
// writer; tools/build-pack.js is left as it was (its packs are untouched). Unlike those two,
// these packs are stored at 44.1 kHz, the player's own rate (musicRate), so a zone's root
// plays its sample unresampled and a glockenspiel or cymbal keeps its top octave.
//
// For each pack definition:
// 1. the pitch map (pitched packs): the key each file is named for (VCSL writes C3 = MIDI
//    60, except the TX81Z folder, which writes C4 = 60; each pack says which), checked by
//    measurement: the strongest spectral peak within 100 cents of the key, 20 ms to 0.4 s
//    after the onset, must stand within 30 dB of the strongest peak anywhere (an octave error
//    or a mislabel would leave the key's own peak missing); its offset is the zone's tuning
//    correction (the layers' mean);
// 2. mono: (L + R delayed to its cross-correlation peak with L)/2, as build-pack.js;
// 3. trimmed from `pre` before the onset (the first sample past `onset` of the peak), the
//    pre-roll faded in (a raised cosine), so the attack is whole; resampled to 44.1 kHz
//    (Kaiser-windowed sinc) where the source is at another rate;
// 4. cut to the zone's length (`seconds`, interpolated from the lowest root to the highest:
//    a low bar rings longer) or where the ring falls 70 dB below its peak, whichever comes
//    first, the last `fade` seconds faded out with a raised cosine; the mean removed (DC);
// 5. levels as build-pack.js: each layer stored at its own scale (its peak at 0.98 of full
//    scale), its gain bringing the RMS of its first `window` seconds to the pack's `level`
//    (a swell: its loudest 0.5 s), so every zone and layer plays at one loudness and the
//    layers differ in tone; the bake applies the velocity. No layer peaks past 0.6 after its
//    gain (a short, spiky high tine is held there, a little under the pack's loudness);
// 6. written as pcm16 (the reference, tools/.cache only) and ima4 (shipped).
//
// Outputs: packs/<id>.mgpk (with --ship), tools/.cache/samples-o9/packs/<id>-{pcm16,ima4}.mgpk,
// tools/.cache/samples-o9/<id>-report.json. The checks and audition strips are
// tools/verify-packs-o9.js's.
//   node tools/build-packs-o9.js [id ...] [--ship]
///////////////////////////////////////////////////////////////////////////////

const fs = require('fs'), path = require('path');
const B = require('./build-piano-pack.js');
const { player, db } = B;
const root = path.join(__dirname, '..'), source = path.join(__dirname, '.cache', 'samples-o9', 'vcsl'),
    out = path.join(__dirname, '.cache', 'samples-o9'), rate = 44100,
    peakCap = .6; // (the most a layer may peak after its gain, at full velocity)
const files = JSON.parse(fs.readFileSync(path.join(source, 'files.json'), 'utf8'));
const shaOf = p => { const f = files.files.find(f => f.path == p); if (!f) throw new Error(p + ': not fetched'); return f.sha256; };
const noteNames = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const keyOf = (note, c3) => { const m = /^([A-G]#?)(\d)$/.exec(note); return 12*(+m[2] + (c3 ? 2 : 1)) + noteNames[m[1]]; };

const V = 'Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/', M = 'Idiophones/Struck Idiophones/Marimba/',
    G = 'Idiophones/Struck Idiophones/Glockenspiel/', K = 'Idiophones/Plucked Idiophones/Kalimba, Kenya/',
    C = 'Idiophones/Struck Idiophones/Suspended Cymbal 1/', F = 'Electrophones/TX81Z/FM Piano/';

// the packs. notes: [name, [file per layer]]; c3: the folder names C3 as MIDI 60;
// seconds: [at the lowest root, at the highest]; reach: keys either side past the end roots
const packs =
{
    // vibraphone, soft mallets (the folder records no motor setting; the notes ring plain),
    // two dynamics; every other recorded key (7 apart) so each key is within 3 of a root
    vibes:
    {
        layerNames: ['v1', 'v2'], c3: 1, seconds: [3.5, 2.5], fade: 1, window: .25, level: .09, reach: 3,
        notes: [['F2', ['Vibes_soft_F2_v1_rr1_Main', 'Vibes_soft_F2_v2_rr1_Main']], ['C3', ['Vibes_soft_C3_v1_rr2_Main', 'Vibes_soft_C3_v2_rr1_Main']],
            ['G3', ['Vibes_soft_G3_v1_rr1_Main', 'Vibes_soft_G3_v2_rr1_Main']], ['D4', ['Vibes_soft_D4_v1_rr1_Main', 'Vibes_soft_D4_v2_rr1_Main']],
            ['A4', ['Vibes_soft_A4_v1_rr1_Main', 'Vibes_soft_A4_v2_rr1_Main']], ['E5', ['Vibes_soft_E5_v1_rr1_Main', 'Vibes_soft_E5_v2_rr1_Main']]]
            .map(([n, fs]) => [n, fs.map(f => V + f + '.wav')]),
    },
    // marimba (outrigger mallets), soft and loud, C3 to B5 recorded (C2..B4 in the library's naming)
    marimba:
    {
        layerNames: ['soft', 'loud'], c3: 1, seconds: [2.5, 1.2], fade: .5, window: .25, level: .09, reach: 3,
        notes: ['C2', 'G2', 'B2', 'F3', 'C4', 'G4', 'B4'].map(n => [n, ['soft', 'loud'].map(v => M + `Marimba_hit_Outrigger_${n}_${v}_01.wav`)]),
    },
    // glockenspiel, soft and medium (the loud set lacks G6)
    glock:
    {
        layerNames: ['soft', 'medium'], c3: 1, seconds: [1.8, 1], fade: .5, window: .25, level: .07, reach: 3,
        notes: [['G4', '01', '01'], ['C5', '02', '01'], ['G5', '01', '01'], ['C6', '01', '01'], ['G6', '01', '01'], ['C7', '03', '01']]
            .map(([n, s, m]) => [n, [G + `glock_soft_${n}_${s}.wav`, G + `glock_medium_${n}_${m}.wav`]]),
    },
    // kalimba (the Kenyan mbira: 15 tines, 11 pitches B3..B5 in scientific naming, within 50
    // cents of equal temperament, corrected per zone; one dynamic). Where two tines share a
    // pitch, the longer-ringing or louder one. The top tine (B4 here, k15) is left out: its
    // recording is mostly the other tines ringing in sympathy (G#3, F#4, B3 peaks as strong as
    // its own; the B4 partial 8 dB under them); A4 reaches up to C5 instead
    kalimba:
    {
        layerNames: ['vl3'], c3: 1, seconds: [1.8, 1], fade: .4, window: .25, level: .065, reach: 3,
        notes: [['B2', 'k8'], ['C#3', 'k7'], ['D#3', 'k9'], ['F#3', 'k10'], ['G#3', 'k4'], ['B3', 'k12'], ['C#4', 'k2'], ['D#4', 'k13'], ['F#4', 'k14'], ['A4', 'k1']]
            .map(([n, k]) => [n, [K + `Mbira6_Normal_MainSpirit_${n}_${k}_vl3_rr2.wav`]]),
    },
    // TX81Z FM piano (a user-made patch: Electrophones/TX81Z/Origin.txt), velocity 1 and 3 of 3;
    // E2..C6 (this folder writes C4 = MIDI 60); G#2 and G#5 left out for size (their keys
    // are 4 from a root)
    fmpiano:
    {
        layerNames: ['vl1', 'vl3'], c3: 0, seconds: [2.8, 1.8], fade: .8, window: .25, level: .09, reach: 3,
        notes: ['E2', 'C3', 'E3', 'G#3', 'C4', 'E4', 'G#4', 'C5', 'E5', 'C6'].map(n => [n, ['vl1', 'vl3'].map(v => F + `FMPiano_${n}_${v}.wav`)]),
    },
    // suspended cymbal 1: zone 0 (root A3, the drum's pitch as kitsnare) the hit, mp and fff;
    // zone 1 (root A4, 12 up) the swell, a crescendo roll: about 2 s (soft buckets) and about
    // 4 s (loud buckets) to its peak, then its wash
    cymbal:
    {
        drum: 1, layerNames: ['mp|swell 2s', 'fff|swell 4s'], fade: 1.5, window: .5, level: .045,
        zones: [{ key: 57, lo: 33, hi: 63, seconds: 4, files: ['hit_mp1', 'hit_fff1'] },
            { key: 69, lo: 64, hi: 93, seconds: [4.5, 6], swell: 1, files: ['cresc_2s', 'cresc_4s'] }]
            .map(z => ({ ...z, files: z.files.map(f => C + `susCymb1_${f}.wav`) })),
    },
};

// the polyphase Kaiser-sinc resampler of build-piano-pack.js, to 44.1 kHz: passband to 20 kHz,
// stopband from 22.05 kHz (only the 48 kHz kalimba needs it)
const gcd = (a, b) => b ? gcd(b, a % b) : a;
function bessel0(x) { let s = 1, t = 1; for (let k = 1; k < 40; ++k) s += (t *= (x/(2*k))**2); return s; }
function resample(x, from)
{
    if (from == rate)
        return x;
    const g = gcd(from, rate), up = rate/g, down = from/g, cutoff = 21000/from, transition = 2000/from, beta = 8.96,
        taps = Math.ceil((90 - 8)/(2.285*2*Math.PI*transition)) | 1, half = (taps - 1)/2, kernel = [];
    for (let p = 0; p < up; ++p)
    {
        const row = new Float64Array(taps + 1), frac = p/up;
        for (let t = 0; t <= taps; ++t)
        {
            const d = t - half - frac, r = d/(half + 1);
            row[t] = (d ? Math.sin(2*Math.PI*cutoff*d)/(Math.PI*d) : 2*cutoff)*(Math.abs(r) < 1 ? bessel0(beta*Math.sqrt(1 - r*r))/bessel0(beta) : 0);
        }
        kernel.push(row);
    }
    const length = Math.floor((x.length - 1)*up/down) + 1, y = new Float64Array(length);
    for (let n = 0; n < length; ++n)
    {
        const whole = Math.floor(n*down/up), row = kernel[n*down % up], first = whole - half;
        let sum = 0;
        for (let t = 0; t <= taps; ++t)
        {
            const k = first + t;
            k >= 0 && k < x.length && (sum += row[t]*x[k]);
        }
        y[n] = sum;
    }
    return y;
}

// the strongest bin of mag between lo and hi Hz, parabola-refined
function peakIn(mag, sr, size, lo, hi)
{
    const binHz = sr/size, a = Math.max(2, Math.floor(lo/binHz)), b = Math.min(mag.length - 3, Math.ceil(hi/binHz));
    let best = a;
    for (let i = a; i <= b; ++i)
        mag[i] > mag[best] && (best = i);
    const y0 = Math.log(mag[best - 1] + 1e-20), y1 = Math.log(mag[best] + 1e-20), y2 = Math.log(mag[best + 1] + 1e-20),
        d = (y0 - 2*y1 + y2) ? .5*(y0 - y2)/(y0 - 2*y1 + y2) : 0;
    return { hz: (best + d)*binHz, mag: mag[best], edge: best == a || best == b };
}

// one source file: mono, its onset, measured pitch (when key is given), at 44.1 kHz from `pre` before the onset
function load(p, key, def, swell)
{
    const wav = B.readWav(path.join(source, ...p.split('/'))), [l, r = l] = wav.channels;
    let peak = 0;
    for (const c of wav.channels) for (const v of c) peak = Math.max(peak, Math.abs(v));
    const threshold = (swell ? .01 : .02)*peak;
    let onset = 0;
    while (Math.abs(l[onset]) < threshold && Math.abs(r[onset]) < threshold)
        ++onset;
    const lag = wav.channels.length > 1 ? B.stereoLag(l, r, onset, wav.rate, wav.rate) : 0,
        mono = l.map((v, i) => .5*(v + (r[i + lag] || 0)));
    let pitch;
    if (key != null)
    {
        const size = 1 << 16, from = onset + Math.round(.02*wav.rate), mag = B.spectrum(mono, from, Math.min(Math.round(.38*wav.rate), mono.length - from), size),
            hz = 440*2**((key - 69)/12), own = peakIn(mag, wav.rate, size, hz*2**(-1/12), hz*2**(1/12)), top = peakIn(mag, wav.rate, size, 30, 9000),
            cents = 1200*Math.log2(own.hz/hz), relDb = db(own.mag/top.mag);
        pitch = { cents: +cents.toFixed(1), relDb: +relDb.toFixed(1), topKey: +(69 + 12*Math.log2(top.hz/440)).toFixed(2), verified: !own.edge && relDb > -30 && Math.abs(cents) < 95 };
        if (!pitch.verified)
            throw new Error(`${p}: the key's own peak is ${relDb.toFixed(1)} dB under the strongest, ${cents.toFixed(1)} cents off MIDI ${key}: the map is wrong`);
    }
    const preFrames = Math.round((swell ? .02 : .003)*wav.rate), fadeIn = Math.round((swell ? .02 : .002)*wav.rate),
        start = Math.max(0, onset - preFrames), piece = mono.slice(start);
    for (let i = 0; i < Math.min(fadeIn, piece.length); ++i)
        piece[i] *= .5 - .5*Math.cos(Math.PI*i/fadeIn);
    let clipped = 0;
    for (const c of wav.channels) for (const v of c) Math.abs(v) >= .999 && ++clipped;
    return { data: resample(piece, wav.rate), sourceRate: wav.rate, channels: wav.channels.length, bits: wav.bits, lag, clipped, pitch,
        sourcePeakDb: +db(peak).toFixed(1), sha256: shaOf(p), path: p };
}

const rmsOf = (x, a, b) => { let e = 0; a = Math.max(0, a); b = Math.min(x.length, b); for (let i = a; i < b; ++i) e += x[i]*x[i]; return Math.sqrt(e/Math.max(1, b - a)); };

// the kept piece: to `seconds` or the ring's -70 dB point, faded out, mean removed
function shape(x, seconds, fade)
{
    const win = Math.round(.01*rate);
    let peak = 0;
    for (const v of x) peak = Math.max(peak, Math.abs(v));
    let end = x.length;
    while (end > win && rmsOf(x, end - win, end) < peak*10**(-70/20))
        end -= win;
    const n = Math.min(end, Math.round(seconds*rate)), data = Float64Array.from(x.subarray(0, n)), f = Math.min(Math.round(fade*rate), n >> 1);
    let mean = 0;
    for (const v of data) mean += v;
    mean /= n;
    for (let i = 0; i < n; ++i)
        data[i] -= mean*(i < 1 ? 0 : 1); // (the faded-in first sample stays 0)
    for (let i = 0; i < f; ++i)
        data[n - 1 - i] *= .5 - .5*Math.cos(Math.PI*i/f);
    return { data, endedEarly: end < Math.round(seconds*rate), dcRemoved: +db(Math.abs(mean)/peak).toFixed(1) };
}

function build(id)
{
    const def = packs[id], report = { id, rate, layerNames: def.layerNames, level: def.level, window: def.window, zones: [] };
    let zones;
    if (def.drum)
        zones = def.zones.map(z => ({ key: z.key, lo: z.lo, hi: z.hi, cents: 0, seconds: z.seconds, swell: z.swell, paths: z.files }));
    else
    {
        const keys = def.notes.map(([n]) => keyOf(n, def.c3));
        zones = def.notes.map(([n, paths], i) => ({ name: n, key: keys[i], paths,
            lo: i ? Math.floor((keys[i - 1] + keys[i])/2) + 1 : keys[i] - def.reach,
            hi: i < keys.length - 1 ? Math.floor((keys[i] + keys[i + 1])/2) : keys[i] + def.reach,
            seconds: def.seconds[0] + (def.seconds[1] - def.seconds[0])*(keys[i] - keys[0])/Math.max(1, keys[keys.length - 1] - keys[0]) }));
    }
    for (const z of zones)
    {
        z.layers = z.paths.map((p, li) =>
        {
            const u = load(p, def.drum ? null : z.key, def, z.swell), seconds = Array.isArray(z.seconds) ? z.seconds[li] : z.seconds,
                s = shape(u.data, seconds, def.fade);
            // the level: the first `window` seconds; a swell's loudest half second
            let level = rmsOf(s.data, 0, Math.round(def.window*rate)), levelAt = 0;
            if (z.swell)
                for (let i = 0, w = Math.round(.5*rate); i + w <= s.data.length; i += Math.round(.05*rate))
                {
                    const r = rmsOf(s.data, i, i + w);
                    r > level && (level = r, levelAt = i/rate);
                }
            return { ...u, ...s, level, levelAt };
        });
        z.cents = def.drum ? 0 : +(z.layers.reduce((t, L) => t + L.pitch.cents, 0)/z.layers.length).toFixed(1);
    }
    for (const z of zones)
        for (const L of z.layers)
        {
            const maxAbs = L.data.reduce((m, v) => Math.max(m, Math.abs(v)), 0), store = .98/maxAbs;
            L.pcm = Int16Array.from(L.data, v => Math.max(-32768, Math.min(32767, Math.round(v*store*32768))));
            // (a layer whose attack is far above its early RMS, a short high tine, would peak past
            // peakCap at that loudness: its gain is held so it peaks at peakCap; the report marks it)
            const g = Math.min(def.level/L.level, peakCap/maxAbs);
            L.capped = g < def.level/L.level ? +db(g*L.level/def.level).toFixed(1) : 0;
            L.gain = +(g/store).toFixed(6);
            L.peakAfterGain = +(maxAbs*g).toFixed(3);
        }
    const velMap = def.layerNames.length == 2 ? [0, 0, 1, 1] : [0, 0, 0, 0];
    const spec = codec => ({ id, codec, velMap, sampleRate: rate,
        zones: zones.map(z => ({ root: z.key - 57, lo: z.lo - 57, hi: z.hi - 57, cents: z.cents, layers: z.layers.map(L => ({ pcm: L.pcm, gain: L.gain })) })),
        source: { repo: files.repo, commit: files.commit, licence: 'CC0 1.0 Universal (repository LICENSE)', transform: 'tools/build-packs-o9.js',
            layers: def.layerNames, files: zones.flatMap(z => z.layers.map(L => ({ path: L.path, sha256: L.sha256 }))) } });
    const pcm = B.packBytes(spec('pcm16')).bytes, ima = B.packBytes(spec('ima4')).bytes;
    player.samplerDecode(pcm), player.samplerDecode(ima); // (both must decode)
    report.velMap = velMap;
    report.zones = zones.map(z => ({ key: z.key, name: z.name, lo: z.lo, hi: z.hi, cents: z.cents,
        layers: z.layers.map(L => ({ path: L.path, sourceRate: L.sourceRate, channels: L.channels, bits: L.bits, lag: L.lag, clipped: L.clipped, sourcePeakDb: L.sourcePeakDb,
            pitch: L.pitch, frames: L.pcm.length, seconds: +(L.pcm.length/rate).toFixed(2), endedEarly: L.endedEarly, dcRemovedDb: L.dcRemoved,
            gain: L.gain, peakAfterGain: L.peakAfterGain, cappedDb: L.capped || undefined, levelAt: L.levelAt || undefined })) }));
    report.sizes = { pcm16: pcm.length, ima4: ima.length };
    report.hashes = { ima4: { fnv: player.samplerHash(ima), sha256: B.sha256(ima) } };
    return { report, pcm, ima };
}

const names = process.argv.slice(2).filter(a => !a.startsWith('--'));
fs.mkdirSync(path.join(out, 'packs'), { recursive: true });
for (const id of names.length ? names : Object.keys(packs))
{
    if (!packs[id])
        throw new Error('no pack named ' + id);
    const r = build(id);
    fs.writeFileSync(path.join(out, 'packs', `${id}-pcm16.mgpk`), r.pcm);
    fs.writeFileSync(path.join(out, 'packs', `${id}-ima4.mgpk`), r.ima);
    fs.writeFileSync(path.join(out, `${id}-report.json`), JSON.stringify(r.report, null, 1));
    console.log(`${id}: ${r.report.zones.length} zones x ${r.report.layerNames.length} layers, ima4 ${r.report.sizes.ima4} bytes, sha256 ${r.report.hashes.ima4.sha256}`);
    for (const z of r.report.zones)
        console.log(`  MIDI ${z.key}${z.name ? ' ' + z.name : ''} [${z.lo}..${z.hi}] ${z.cents}c ` + z.layers.map(L => `${L.seconds}s${L.endedEarly ? '*' : ''} pk ${L.peakAfterGain}${L.cappedDb ? ` capped ${L.cappedDb}dB` : ''}` + (L.pitch ? ` ${L.pitch.cents}c ${L.pitch.relDb}dB top ${L.pitch.topKey}` : '') + (L.clipped ? ` CLIP ${L.clipped}` : '')).join(' | '));
    if (process.argv.includes('--ship'))
    {
        fs.copyFileSync(path.join(out, 'packs', `${id}-ima4.mgpk`), path.join(root, 'packs', `${id}.mgpk`));
        console.log('  shipped packs/' + id + '.mgpk');
    }
}
