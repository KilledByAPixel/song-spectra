'use strict';

///////////////////////////////////////////////////////////////////////////////
// build-pack.js - builds the kit's sample packs, the snare and the closed hat, from the CC0
// VCSL folders fetched by tools/fetch-sources.js (tools/.cache/vcsl-kit/)
//
// Reuses tools/build-piano-pack.js's reading, resampling and encoding. For each pack:
//
// 1. one zone at the drum's own pitch (the root, A3), tuned a little either way, with four
//    velocity layers;
// 2. mono: (L + R delayed to its cross-correlation peak with L)/2, as the piano;
// 3. resampled to 24 kHz (Kaiser-windowed sinc), trimmed from 2 ms before the onset, cut to
//    `seconds` with a fade;
// 4. levels: each layer stored at its own scale, its gain bringing the RMS of its first
//    `window` seconds to the pack's `level`, so the layers change the tone, the bake the level;
// 5. written as pcm16 (the reference) and ima4 (shipped).
//
// Outputs: tools/.cache/packs/<id>-{pcm16,ima4}.mgpk, tools/.cache/<id>-report.json. --ship
// copies the ima4 pack to packs/<id>.mgpk.
//   node tools/build-pack.js [id ...] [--ship]
///////////////////////////////////////////////////////////////////////////////

const fs = require('fs'), path = require('path');
const B = require('./build-piano-pack.js');
const { player, outRate } = B;
const root = path.join(__dirname, '..'), cache = path.join(__dirname, '.cache'), source = path.join(cache, 'vcsl-kit');
const listFile = path.join(source, 'files.json');
if (!fs.existsSync(listFile))
    console.error('no samples yet: run node tools/fetch-sources.js vcsl-kit first'), process.exit(1);
const files = JSON.parse(fs.readFileSync(listFile, 'utf8'));
const shaOf = p => files.files.find(f => f.path == p).sha256;

// the packs
const packs =
{
    kitsnare:
    {
        layerNames: ['v3', 'v5', 'v7', 'v9'], velMap: [0, 1, 2, 3], seconds: 1.2, fade: .3, window: .15, level: .048, // (about the synthesized snare's level, its fallback)
        files: ['3', '5', '7', '9'].map(v => `Membranophones/Struck Membranophones/Snare Drum, Modern 1/Snare2_HitSN_v${v}_rr1_Mid.wav`),
    },
    kithat:
    {
        layerNames: ['v1', 'v2', 'v3', 'v4'], velMap: [0, 1, 2, 3], seconds: .6, fade: .15, window: .05, level: .045, // (about the synthesized hat's level)
        files: ['1', '2', '3', '4'].map(v => `Idiophones/Struck Idiophones/Hi-Hat Cymbal/HiHat_HitC_v${v}_rr1_Mid.wav`),
    },
};

// one source file to mono at 24 kHz from 2 ms before its onset
function load(p)
{
    const wav = B.readWav(path.join(source, ...p.split('/'))), [l, r = l] = wav.channels;
    const plain = l.map((v, i) => .5*(v + r[i])), first = B.measure(plain, wav.rate, 57);
    const lag = B.stereoLag(l, r, first.onset, wav.rate, wav.rate), mono = l.map((v, i) => .5*(v + (r[i + lag] || 0)));
    const onset = first.onset, pre = Math.round(.002*wav.rate), start = Math.max(0, onset - pre), piece = mono.slice(start);
    for (let i = 0; i < Math.min(pre, piece.length); ++i)
        piece[i] *= .5 - .5*Math.cos(Math.PI*i/pre);
    let clipped = 0;
    for (const c of wav.channels) for (const v of c) Math.abs(v) >= .999 && ++clipped;
    return { data: B.resample(piece, wav.rate).out, clipped };
}

const rmsOf = (x, a, b) => { let e = 0; for (let i = a; i < b; ++i) e += x[i]*x[i]; return Math.sqrt(e/Math.max(1, b - a)); };

function build(id)
{
    const def = packs[id], zone = { key: 57, cents: 0, lo: 57 - 24, hi: 57 + 24 };
    const layers = def.files.map(p =>
    {
        const u = load(p), n = Math.min(u.data.length, Math.round(def.seconds*outRate)), data = Float64Array.from(u.data.subarray(0, n)), fade = Math.round(def.fade*outRate);
        for (let i = 0; i < fade; ++i)
            data[n - 1 - i] *= .5 - .5*Math.cos(Math.PI*i/fade);
        // stored at its own scale (its loudest sample just under full scale: a quiet layer keeps
        // its resolution); its gain brings it to the pack's level
        const level = rmsOf(data, 0, Math.round(def.window*outRate)), store = .98/data.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
        return { path: p, sha256: shaOf(p), clipped: u.clipped, gain: +(def.level/level/store).toFixed(6),
            pcm: Int16Array.from(data, v => Math.max(-32768, Math.min(32767, Math.round(v*store*32768)))) };
    });
    const spec = codec => ({ id, codec, velMap: def.velMap,
        zones: [{ root: zone.key - 57, lo: zone.lo - 57, hi: zone.hi - 57, cents: zone.cents, layers: layers.map(L => ({ pcm: L.pcm, gain: L.gain })) }],
        source: { repo: files.repo, commit: files.commit, licence: 'CC0 1.0 Universal (repository LICENSE)', transform: 'tools/build-pack.js',
            layers: def.layerNames, files: layers.map(L => ({ path: L.path, sha256: L.sha256 })) } });
    const pcm = B.packBytes(spec('pcm16')).bytes, ima = B.packBytes(spec('ima4')).bytes;
    player.samplerDecode(pcm), player.samplerDecode(ima); // (both must decode)
    const report = { id, layerNames: def.layerNames, zone,
        layers: layers.map(L => ({ path: L.path, frames: L.pcm.length, seconds: +(L.pcm.length/outRate).toFixed(2), gain: L.gain, clipped: L.clipped })),
        sizes: { pcm16: pcm.length, ima4: ima.length }, hashes: { ima4: { fnv: player.samplerHash(ima), sha256: B.sha256(ima) } } };
    return { report, pcm, ima };
}

const names = process.argv.slice(2).filter(a => !a.startsWith('--'));
fs.mkdirSync(path.join(cache, 'packs'), { recursive: true });
for (const id of names.length ? names : Object.keys(packs))
{
    if (!packs[id])
        throw new Error('no pack named ' + id);
    const r = build(id);
    fs.writeFileSync(path.join(cache, 'packs', `${id}-pcm16.mgpk`), r.pcm);
    fs.writeFileSync(path.join(cache, 'packs', `${id}-ima4.mgpk`), r.ima);
    fs.writeFileSync(path.join(cache, `${id}-report.json`), JSON.stringify(r.report, null, 1));
    console.log(`${id}: ${r.report.layers.length} layers, ima4 ${r.report.sizes.ima4} bytes, sha256 ${r.report.hashes.ima4.sha256}`);
    if (process.argv.includes('--ship'))
    {
        fs.copyFileSync(path.join(cache, 'packs', `${id}-ima4.mgpk`), path.join(root, 'packs', `${id}.mgpk`));
        console.log('shipped packs/' + id + '.mgpk');
    }
}
