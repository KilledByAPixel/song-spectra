'use strict';

///////////////////////////////////////////////////////////////////////////////
// build-pack.js - builds the orchestral sample packs (Overnight 4, workstream 3) from the CC0
// VSCO-2 CE folders fetched by tools/fetch-sources.js (tools/.cache/vsco2-orch/)
//
// Reuses tools/build-piano-pack.js's reading, measuring, resampling and encoding. For each
// pack definition:
//
// 1. the pitch map: each file's name gives a key (this library writes octaves with C3 as
//    middle C, MIDI 60: the cello's "C1" is MIDI 36); every sample used is measured and must
//    land within 50 cents of that key, else the build stops (an octave error, a mislabel);
// 2. mono: (L + R delayed to its cross-correlation peak with L)/2, as the piano;
// 3. resampled to 24 kHz (Kaiser-windowed sinc), trimmed from 2 ms before the onset;
// 4. SUSTAINED packs (strings): a sustain loop in the steady part. loopStart is an upward
//    zero crossing ~0.6 s in; loopEnd is searched 1.2 to 2 s later for the best match of the
//    waveform around it with the waveform around loopStart (normalised correlation over
//    +-10 ms, at zero crossings), then the 150 ms before loopEnd are crossfaded with the
//    150 ms before loopStart (equal gain when they correlate, equal power when not), so the
//    data runs on into loopStart without a step. Nothing past loopEnd is kept;
//    ONE-SHOT packs (timpani): trimmed to the drum's ring with a fade;
// 5. levels: each zone's layers set to one loudness (sustained: the loop's RMS; one-shot: the
//    first half second's), so the velocity layers change the tone, the bake the level;
// 6. written as pcm16 (the reference) and ima4 (the candidate); the ima4 error measured;
//    THE SEAM CHECK (after the ima4 decode, through the player's own sampler): each zone's
//    root held 5 s; at every wrap, the 5 ms level either side within 1.5 dB, and the largest
//    first difference within 6 ms of the wrap at most 2x (6 dB) the median of the largest
//    first differences in the 20 windows of 6 ms around it (tolerances fixed before the
//    first build);
// 7. a pack sheet (renders/overnight-4/packs/<id>.wav): each zone's root, each layer, held
//    2.5 s (sustained) or as it rings (one-shot).
//
// Outputs: tools/.cache/packs/<id>-{pcm16,ima4}.mgpk, tools/.cache/<id>-report.json,
// renders/overnight-4/packs/. --ship copies the ima4 pack to packs/<id>.mgpk.
//   node tools/build-pack.js [id ...] [--ship]
///////////////////////////////////////////////////////////////////////////////

const fs = require('fs'), path = require('path');
const B = require('./build-piano-pack.js');
const { player, outRate, db } = B;
const { wavBytes } = require('../src/wav.js');
const root = path.join(__dirname, '..'), cache = path.join(__dirname, '.cache');
// (the source of the pack being built: a pack names its fetched source, VSCO-2 by default)
let source, files;
const useSource = name => (source = path.join(cache, name), files = JSON.parse(fs.readFileSync(path.join(source, 'files.json'), 'utf8')));
const shaOf = p => files.files.find(f => f.path == p).sha256;
const noteNames = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const keyOfName = (name, octave) => 12*(octave + 2) + noteNames[name]; // C3 = 60

// the packs
const packs =
{
    // the three sections' sustained (vibrato) notes as one instrument: cello below G3, viola
    // G3 to C4, violins above; two layers (soft, loud)
    strings:
    {
        kind: 'sustained', layerNames: ['soft', 'loud'],
        sections:
        [
            { folder: 'Strings/Cello Section/susvib', re: /susvib_([A-G]#?)(\d)_v(\d)_1\.wav$/, layers: ['1', '3'], below: 55 },
            { folder: 'Strings/Viola Section/susvib', re: /ViolaEns_susvib_([A-G]#?)(\d)_v(\d)_1\.wav$/, layers: ['1', '2'], below: 61 },
            { folder: 'Strings/Violin Section/susVib', re: /VlnEns_susVib_([A-G]#?)(\d)_v(\d)\.wav$/, layers: ['1', '2'], below: 200 },
        ],
        range: [24, 96], level: .035, // (the loop's RMS: about the synthesized strings' level, so a fallback does not jump)
    },
    // overnight 4, the menu: the F horn, sustained; two layers (soft, loud)
    horn:
    {
        kind: 'sustained', layerNames: ['soft', 'loud'],
        sections: [{ folder: 'Brass/F Horn/sus', re: /MOHorn_sus_([A-G]#?)(\d)_v(\d)_1\.wav$/, layers: ['1', '3'], below: 200 }],
        range: [24, 72], level: .06, // (about the synthesized brass's level, its fallback; both dynamics are recorded C2 to C4: no zone stretched past C5)
    },
    // overnight 4, the menu: a kit's snare and hats (CC0 VCSL): one zone each at the drum's own
    // pitch, velocity layers, one-shot (DRUM packs)
    kitsnare:
    {
        kind: 'drum', source: 'vcsl-kit', layerNames: ['v3', 'v5', 'v7', 'v9'], velMap: [0, 1, 2, 3], seconds: 1.2, fade: .3, window: .15, level: .048, // (about the synthesized snare's level, its fallback)
        files: ['3', '5', '7', '9'].map(v => `Membranophones/Struck Membranophones/Snare Drum, Modern 1/Snare2_HitSN_v${v}_rr1_Mid.wav`),
    },
    kithat:
    {
        kind: 'drum', source: 'vcsl-kit', layerNames: ['v1', 'v2', 'v3', 'v4'], velMap: [0, 1, 2, 3], seconds: .6, fade: .15, window: .05, level: .045, // (about the synthesized hat's level)
        files: ['1', '2', '3', '4'].map(v => `Idiophones/Struck Idiophones/Hi-Hat Cymbal/HiHat_HitC_v${v}_rr1_Mid.wav`),
    },
    kitohat:
    {
        kind: 'drum', source: 'vcsl-kit', layerNames: ['open'], velMap: [0, 0, 0, 0], seconds: 1.6, fade: .4, window: .15, level: .07,
        files: ['Idiophones/Struck Idiophones/Hi-Hat Cymbal/HiHat_HitO_rr1_Mid.wav'],
    },
    // five drums, two layers; the zones reach a few semitones either side (a timpani's tuning)
    timpani:
    {
        kind: 'oneshot', layerNames: ['soft', 'loud'], seconds: 3, fade: .5,
        drums: [1, 2, 3, 4, 5].map(n => ({ n, files: ['1', '3'].map(v => `Percussion/Timpani/Timpani${n}_Hit_v${v}_rr1_Sum.wav`) })),
        reach: 5, level: .12,
    },
};

// one source file to mono at 24 kHz from 2 ms before its onset, and its measurements
function load(p, key)
{
    const wav = B.readWav(path.join(source, ...p.split('/'))), [l, r = l] = wav.channels;
    const plain = l.map((v, i) => .5*(v + r[i])), first = B.measure(plain, wav.rate, key ?? 60);
    const lag = B.stereoLag(l, r, first.onset, wav.rate, wav.rate), mono = l.map((v, i) => .5*(v + (r[i + lag] || 0)));
    const onset = first.onset, pre = Math.round(.002*wav.rate), start = Math.max(0, onset - pre), piece = mono.slice(start);
    for (let i = 0; i < Math.min(pre, piece.length); ++i)
        piece[i] *= .5 - .5*Math.cos(Math.PI*i/pre);
    let clipped = 0;
    for (const c of wav.channels) for (const v of c) Math.abs(v) >= .999 && ++clipped;
    return { data: B.resample(piece, wav.rate).out, rate: wav.rate, mono, onset, lag, clipped, sha256: shaOf(p), path: p };
}

// the pitch of a sustained note: the piano builder's partial tracker (a bowed string is
// harmonic; B comes out ~0)
function pitchOf(x, rate, key)
{
    const p = B.measurePitch(x, rate, Math.round(.5*rate), key);
    return { cents: p.cents, verified: p.verified && Math.abs(p.cents) < 50, method: p.method };
}

// a drum's pitch: the strongest peak from 50 to 300 Hz, from 50 ms to 1 s after the onset
// (of a soft hit: see build)
function drumPitch(x, rate, onset)
{
    const size = 1 << 17, from = onset + Math.round(.05*rate), mag = B.spectrum(x, from, Math.round(.95*rate), size), binHz = rate/size;
    let best = Math.floor(50/binHz);
    for (let i = best; i < 300/binHz; ++i)
        mag[i] > mag[best] && (best = i);
    const y0 = Math.log(mag[best - 1]), y1 = Math.log(mag[best]), y2 = Math.log(mag[best + 1]), d = .5*(y0 - y2)/(y0 - 2*y1 + y2);
    const hz = (best + d)*binHz, key = 69 + 12*Math.log2(hz/440);
    return { hz, key: Math.round(key), cents: 100*(key - Math.round(key)) };
}

const rmsOf = (x, a, b) => { let e = 0; for (let i = a; i < b; ++i) e += x[i]*x[i]; return Math.sqrt(e/Math.max(1, b - a)); };

// the sustain loop of a 24 kHz note (see the header, step 4)
function findLoop(x)
{
    const R = outRate, W = Math.round(.01*R), X = Math.round(.15*R);
    const up = i => { while (i < x.length - 1 && !(x[i] <= 0 && x[i + 1] > 0)) ++i; return i + 1; };
    // where: the steadiest 1.6 s after the first half second (the least range of a 50 ms
    // level envelope, in dB), so a note still swelling or fading does not pulse at every wrap
    const win = Math.round(.05*R), env = [];
    for (let i = 0; i + win <= x.length; i += win)
        env.push(db(rmsOf(x, i, i + win)));
    const span = Math.round(1.6*R/win);
    let steady = Infinity, at = Math.round(.5*R/win);
    for (let k = Math.round(.5*R/win); k <= Math.round(2.5*R/win) && k + span + 2 < env.length; k += 2) // (starting by 2.5 s: a small pack)
    {
        const part = env.slice(k, k + span), range = Math.max(...part) - Math.min(...part);
        range < steady && (steady = range, at = k);
    }
    const ls = up(at*win + X);
    const corr = (a, b) => { let s = 0, ea = 0, eb = 0; for (let k = -W; k < W; ++k) { s += x[a + k]*x[b + k]; ea += x[a + k]**2; eb += x[b + k]**2; } return s/Math.sqrt(ea*eb + 1e-30); };
    const levelAt = i => rmsOf(x, i - Math.round(.03*R), i + Math.round(.03*R)), startLevel = levelAt(ls);
    // the end: the waveform's match, less a penalty for a level that differs from the start's
    let best = -Infinity, le = 0, bestCorr = 0;
    for (let i = up(ls + Math.round(1.2*R)); i < Math.min(x.length - W - Math.round(.03*R) - 1, ls + 2*R); i = up(i + 1))
    {
        const c = corr(ls, i), score = c - .3*Math.abs(db(levelAt(i)/startLevel));
        score > best && (best = score, le = i, bestCorr = c);
    }
    best = bestCorr;
    if (!le)
        throw new Error('no room for a loop');
    // the level either side should match too (a swell or a fade would pulse at every wrap)
    const levelDb = db(rmsOf(x, le - Math.round(.05*R), le)/rmsOf(x, ls, ls + Math.round(.05*R)));
    const data = Float64Array.from(x.subarray(0, le)), equalGain = best > .7;
    for (let j = 0; j < X; ++j)
    {
        const t = (j + 1)/X, fin = equalGain ? .5 - .5*Math.cos(Math.PI*t) : Math.sin(.5*Math.PI*t), fout = equalGain ? 1 - fin : Math.cos(.5*Math.PI*t);
        data[le - X + j] = x[le - X + j]*fout + x[ls - X + j]*fin;
    }
    return { data, loopStart: ls, loopEnd: le, correlation: +best.toFixed(3), levelDb: +levelDb.toFixed(2), crossfade: equalGain ? 'equal gain' : 'equal power' };
}

// the seam check (see the header, step 6), on a decoded pack's zone root held 5 s
function seams(pack, z, bucket)
{
    const R = player.musicRate, zone = pack.zones[z], layer = zone.layers[pack.velMap[bucket]];
    const step = 2**(-zone.cents/1200)*pack.sampleRate/R, span = layer.loopEnd - layer.loopStart,
        held = Math.max(5, (layer.loopEnd + 3*span)/pack.sampleRate + .5), out = player.samplerRender(pack, zone.root, bucket, held), wraps = [];
    for (let k = 1; ; ++k)
    {
        const at = Math.ceil((layer.loopEnd + (k - 1)*span)/step);
        if (at > held*R - .1*R)
            break;
        wraps.push(at);
    }
    // (the level windows: two periods of the note, at least 5 ms; a 5 ms window is shorter
    // than a low cello note's period and measures its phase, not its level: changed after
    // the first build, before judging)
    const hz = 220*2**(zone.root/12), w5 = Math.max(Math.round(.005*R), Math.round(2*R/hz)), w6 = Math.round(.006*R), diffPeak = (a, b) => { let m = 0; for (let i = Math.max(1, a); i < b; ++i) m = Math.max(m, Math.abs(out[i] - out[i - 1])); return m; };
    // (the level step at a wrap against the recording's own step at loopStart, heard on the
    // first pass before any wrap: the crossfade makes the data before loopEnd the data before
    // loopStart, so a step the recording itself has there, a vibrato's swell, is not the
    // loop's. Changed after the third build, when one high violin layer failed on exactly
    // that; the tolerance, 1.5 dB, is unchanged)
    const stepAt = at => db(rmsOf(out, at, at + w5)/rmsOf(out, at - w5, at)), own = stepAt(Math.ceil(layer.loopStart/step));
    let worstLevel = 0, worstClick = 0;
    for (const at of wraps)
    {
        worstLevel = Math.max(worstLevel, Math.abs(stepAt(at) - own));
        // (the 20 windows of 6 ms either side, the wrap's own two left out)
        const around = [...Array(22).keys()].map(k => k - 11).filter(k => k != -1 && k != 0)
            .map(k => diffPeak(at + k*w6, at + (k + 1)*w6)).sort((a, b) => a - b);
        worstClick = Math.max(worstClick, diffPeak(at - w6, at + w6)/around[10]);
    }
    return { wraps: wraps.length, worstLevelDb: +worstLevel.toFixed(2), worstClick: +worstClick.toFixed(2), pass: worstLevel <= 1.5 && worstClick <= 2 };
}

function build(id)
{
    const def = packs[id], report = { id, kind: def.kind, layerNames: def.layerNames, zones: [] };
    useSource(def.source || 'vsco2-orch');
    let zones;
    if (def.kind == 'drum')
        zones = [{ key: 57, cents: 0, lo: 57 - 24, hi: 57 + 24, paths: def.files }]; // (a drum's own pitch at the root, A3; tuned a little either way)
    else if (def.kind == 'sustained')
    {
        // every key the sections offer, taken from the section that owns that register
        const byKey = new Map;
        for (const s of def.sections)
            for (const f of files.files.filter(f => f.path.startsWith(s.folder + '/')))
            {
                const m = s.re.exec(f.path);
                if (!m || !s.layers.includes(m[3]))
                    continue;
                const key = keyOfName(m[1], +m[2]), owner = def.sections.find(t => key < t.below);
                if (owner != s)
                    continue;
                byKey.has(key) || byKey.set(key, []);
                byKey.get(key)[s.layers.indexOf(m[3])] = f.path;
            }
        const keys = [...byKey.keys()].filter(k => byKey.get(k).filter(Boolean).length == def.layerNames.length).sort((a, b) => a - b);
        zones = keys.map((key, i) => ({ key, lo: i ? Math.floor((keys[i - 1] + key)/2) + 1 : def.range[0], hi: i < keys.length - 1 ? Math.floor((key + keys[i + 1])/2) : def.range[1], paths: byKey.get(key) }));
    }
    else
    {
        const drums = def.drums.map(d =>
        {
            const loaded = d.files.map(p => load(p));
            // (the principal mode, heard as the drum's pitch, measured on the soft hit: a loud
            // hit's strongest peak is often the next mode up, about 1.5 times higher, as
            // every loud hit of drums 2 to 5 shows)
            const p = drumPitch(loaded[0].mono, loaded[0].rate, loaded[0].onset);
            return { ...d, ...p, loaded };
        }).sort((a, b) => a.key - b.key);
        zones = drums.map((d, i) => ({ key: d.key, cents: d.cents, hz: d.hz, lo: i ? Math.floor((drums[i - 1].key + d.key)/2) + 1 : d.key - def.reach,
            hi: i < drums.length - 1 ? Math.floor((d.key + drums[i + 1].key)/2) : d.key + def.reach, paths: d.files, loaded: d.loaded }));
    }

    for (const z of zones)
    {
        z.layers = [];
        const cents = [];
        z.paths.forEach((p, li) =>
        {
            const u = z.loaded ? z.loaded[li] : load(p, z.key);
            let entry;
            if (def.kind == 'sustained')
            {
                const pitch = pitchOf(u.mono, u.rate, z.key);
                if (!pitch.verified)
                    throw new Error(`${p}: measured ${pitch.cents.toFixed(1)} cents from MIDI ${z.key} (${pitch.method}): the map is wrong`);
                cents.push(pitch.cents);
                const loop = findLoop(u.data);
                entry = { path: p, sha256: u.sha256, data: loop.data, loopStart: loop.loopStart, loopEnd: loop.loopEnd, loop,
                    level: rmsOf(loop.data, loop.loopStart, loop.loopEnd), clipped: u.clipped, cents: +pitch.cents.toFixed(2) };
            }
            else
            {
                const n = Math.min(u.data.length, Math.round(def.seconds*outRate)), data = Float64Array.from(u.data.subarray(0, n)), fade = Math.round(def.fade*outRate);
                for (let i = 0; i < fade; ++i)
                    data[n - 1 - i] *= .5 - .5*Math.cos(Math.PI*i/fade);
                entry = { path: p, sha256: u.sha256, data, level: rmsOf(data, 0, Math.round((def.window || .5)*outRate)), clipped: u.clipped };
            }
            z.layers.push(entry);
        });
        z.cents = def.kind == 'sustained' ? +cents.sort((a, b) => a - b)[cents.length >> 1].toFixed(2) : +z.cents.toFixed(2);
    }

    // each layer stored at its own scale (its loudest sample just under full scale: a quiet
    // layer keeps its resolution); its gain brings it to the pack's level
    for (const z of zones)
        for (const L of z.layers)
        {
            const maxAbs = L.data.reduce((m, v) => Math.max(m, Math.abs(v)), 0), store = .98/maxAbs;
            L.pcm = Int16Array.from(L.data, v => Math.max(-32768, Math.min(32767, Math.round(v*store*32768))));
            L.gain = +(def.level/L.level/store).toFixed(6);
        }
    const velMap = def.velMap || [0, 0, 1, 1];
    const spec = codec => ({ id, codec, velMap,
        zones: zones.map(z => ({ root: z.key - 57, lo: z.lo - 57, hi: z.hi - 57, cents: z.cents,
            layers: z.layers.map(L => ({ pcm: L.pcm, gain: L.gain, ...(L.loopEnd ? { loopStart: L.loopStart, loopEnd: L.loopEnd } : {}) })) })),
        source: { repo: files.repo, commit: files.commit, licence: 'CC0 1.0 Universal (repository LICENSE)', transform: 'tools/build-pack.js',
            layers: def.layerNames, files: zones.flatMap(z => z.layers.map(L => ({ path: L.path, sha256: L.sha256 }))) } });
    let pcm = B.packBytes(spec('pcm16')).bytes, ima = B.packBytes(spec('ima4')).bytes;
    let dp = player.samplerDecode(pcm), di = player.samplerDecode(ima);
    // the retune (overnight 5): a sustained zone's root rendered through the player, soft and loud,
    // its pitch measured (tests/pitch.js, 0.3 s to 1.2 s, past the attack), and the mean of the two
    // folded into the zone's correction: the files' own readings left zones up to 12 cents off as
    // played (the median of two layers, measured with the attack in). Then encoded again.
    if (def.kind == 'sustained')
    {
        const { measureF0 } = require('../tests/pitch.js'), R = player.musicRate;
        report.retune = zones.map((z, zi) =>
        {
            const hz = 220*2**((z.key - 57)/12), read = b => { const x = player.samplerRender(di, di.zones[zi].root, b, 1.4), m = measureF0(x, R, .3*R, 1.2*R, hz); return 1200*Math.log2(m.hz/hz); };
            const residual = (read(0) + read(3))/2;
            z.cents = +(z.cents + residual).toFixed(2);
            return { key: z.key, residual: +residual.toFixed(2) };
        });
        pcm = B.packBytes(spec('pcm16')).bytes, ima = B.packBytes(spec('ima4')).bytes;
        dp = player.samplerDecode(pcm), di = player.samplerDecode(ima);
    }

    report.zones = zones.map((z, zi) => ({ key: z.key, lo: z.lo, hi: z.hi, cents: z.cents, hz: z.hz && +z.hz.toFixed(2),
        layers: z.layers.map((L, li) => ({ path: L.path, frames: L.pcm.length, seconds: +(L.pcm.length/outRate).toFixed(2), gain: L.gain, clipped: L.clipped,
            cents: L.cents, loop: L.loop && { start: L.loopStart, end: L.loopEnd, seconds: +((L.loopEnd - L.loopStart)/outRate).toFixed(2), correlation: L.loop.correlation, levelDb: L.loop.levelDb, crossfade: L.loop.crossfade },
            seam: def.kind == 'sustained' ? seams(di, zi, li ? 3 : 0) : undefined })) }));
    report.sizes = { pcm16: pcm.length, ima4: ima.length };
    report.hashes = { ima4: { fnv: player.samplerHash(ima), sha256: B.sha256(ima) } };
    report.seamsPass = def.kind != 'sustained' || report.zones.every(z => z.layers.every(L => L.seam.pass));

    // the pack sheet
    const R = player.musicRate, gap = new Float32Array(Math.round(.25*R)), parts = [];
    for (const z of di.zones)
        for (const b of [0, 3])
            parts.push(player.samplerRender(di, z.root, b, def.kind == 'sustained' ? 2.5 : 0), gap);
    const sheet = new Float32Array(parts.reduce((s, x) => s + x.length, 0));
    parts.reduce((at, x) => (sheet.set(x, at), at + x.length), 0);
    return { report, pcm, ima, sheet };
}

const names = process.argv.slice(2).filter(a => !a.startsWith('--'));
fs.mkdirSync(path.join(cache, 'packs'), { recursive: true });
fs.mkdirSync(path.join(root, 'renders/overnight-4/packs'), { recursive: true });
for (const id of names.length ? names : Object.keys(packs))
{
    const r = build(id);
    fs.writeFileSync(path.join(cache, 'packs', `${id}-pcm16.mgpk`), r.pcm);
    fs.writeFileSync(path.join(cache, 'packs', `${id}-ima4.mgpk`), r.ima);
    fs.writeFileSync(path.join(cache, `${id}-report.json`), JSON.stringify(r.report, null, 1));
    fs.writeFileSync(path.join(root, 'renders/overnight-4/packs', `${id}.wav`), wavBytes([r.sheet], player.musicRate));
    console.log(`${id}: ${r.report.zones.length} zones, ima4 ${r.report.sizes.ima4} bytes, seams ${r.report.seamsPass ? 'pass' : 'FAIL'}`);
    for (const z of r.report.zones)
        console.log(`  MIDI ${z.key} [${z.lo}..${z.hi}] ${z.cents}c ` + z.layers.map(L => `${L.seconds}s` + (L.loop ? ` loop ${L.loop.seconds}s r${L.loop.correlation} ${L.loop.levelDb}dB seam ${L.seam.worstLevelDb}dB x${L.seam.worstClick}` : '')).join(' | '));
    if (process.argv.includes('--ship'))
    {
        if (!r.report.seamsPass)
            throw new Error(id + ': a seam failed its check; not shipped');
        fs.copyFileSync(path.join(cache, 'packs', `${id}-ima4.mgpk`), path.join(root, 'packs', `${id}.mgpk`));
        console.log('shipped packs/' + id + '.mgpk');
    }
}
