'use strict';

// The Pass 3 Run A blind sound reel (plan §4): about 180 seconds the owner listens to once,
// marking each pair. Everything about what plays is fixed here, before rendering, so the run
// cannot pick flattering moments.
//   node tools/reel.js
// Writes to renders/pass-3/ (git-ignored):
//   reel-run-a.wav     the reel: 0.5 s of silence between excerpts
//   pairs/NN-first.wav, NN-second.wav   each excerpt alone
//   full/              whole songs, baseline and candidate, for follow-up listening
//   score-sheet.md     the owner's sheet (no answers on it)
//   manifest.json      THE KEY: which of each pair is the candidate, every hash, seed,
//                      voice mode, pack SHA-256, excerpt bound and gain (open it after marking)
//
// THE REEL
//   40 s   4 diagnostic phrases (tools/phrases.js): 5 s baseline + 5 s candidate each
//   100 s  5 seeds x 2 styles: 5 s baseline + 5 s candidate each
//   40 s   2 x 20 s candidate passages (one Piano, one Synthwave): the loop return
// Baseline: the same notes rendered by the first revision (tools/strip-rev.js stripRev: no
// voiceRev, no pedal, the first mix), what the player made before Pass 3. Candidate: the song as the generator writes it now, rendered with the
// sample pack in packs/ (if any) or the DSP fallback (the manifest says which).
//
// RULES FIXED BEFORE RENDERING
//   - seeds: 301..305 for both styles, generate(style, {}, seeded(seed)), never re-drawn
//   - a sound pair's window: 5 s from the song's loop start (its first section after any
//     intro) in both, the same notes at the same tempo
//   - a phrase's window: its first 5 s
//   - a passage: the 10 s before the song's end, then the 10 s after its loop point, as a
//     looping game hears it (the loop return)
//   - order inside a pair: a seeded shuffle (seed 'run-a'), recorded in the manifest
//   - LOUDNESS: each excerpt gets one constant gain bringing its stereo RMS to -20 dBFS; if
//     either member of a pair would then peak past .95, both are lowered by the same amount
//     (no limiting); passages likewise alone. Production WAVs in full/ keep the mix's own gain.
//   - 15 ms fades at each excerpt's edges (a cut clicks)

const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { loadAll, seeded } = require('../tests/load.js');
const P = loadAll(['generate', 'musicBake', 'musicRegisterPack', 'musicRenderContext', 'instrumentVoiceMode', 'songValidate', 'musicRate']);
const { wavBytes } = require('../src/wav.js');
const { stripRev, addRev } = require('./strip-rev.js');
const { phrases } = require('./phrases.js');
const { measure } = require('./scorecard.js');

const R = P.musicRate, out = path.join(__dirname, '../renders/pass-3'), seeds = [301, 302, 303, 304, 305];
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

// the pack, if there is one
const packFile = path.join(__dirname, '../packs/piano-upright.mgpk');
let pack = null;
if (fs.existsSync(packFile))
{
    const bytes = fs.readFileSync(packFile), entry = P.musicRegisterPack(bytes);
    pack = { file: 'packs/piano-upright.mgpk', sha256: sha(bytes), id: entry.id, rev: entry.rev, hash: entry.hash };
}

const rms = ([l, r]) => { let e = 0; for (let i = 0; i < l.length; ++i) e += l[i]*l[i] + r[i]*r[i]; return Math.sqrt(e/(2*l.length)); };
const peakOf = ([l, r]) => { let p = 0; for (let i = 0; i < l.length; ++i) p = Math.max(p, Math.abs(l[i]), Math.abs(r[i])); return p; };
const scaled = (x, g) => x.map(c => c.map(v => v*g));
function faded(x)
{
    const n = Math.round(.015*R);
    for (const c of x)
        for (let i = 0; i < n && i < c.length; ++i)
            c[i] *= i/n, c[c.length - 1 - i] *= i/n;
    return x;
}
const cut = (samples, from, seconds) => samples.map(c => Float32Array.from(c.subarray(from, from + Math.round(seconds*R))));

// one constant gain per member to -20 dBFS RMS; both lowered alike if either would peak past .95
function match(members)
{
    const target = .1, gains = members.map(x => target/(rms(x) || 1)),
        over = Math.max(...members.map((x, k) => peakOf(x)*gains[k]/.95), 1);
    return gains.map(g => g/over);
}

// a deterministic shuffle of [0, 1] per pair (mulberry32 from a fixed seed)
const coin = (() => { const r = seeded(0x52554e41); return () => r() < .5; })();

const bake = song => P.musicBake(song);
const json = s => sha(Buffer.from(JSON.stringify(s)));
const modes = s => [...new Set(P.songValidate(s).instruments.map(i => P.instrumentVoiceMode(i, P.musicRenderContext())))];

function main()
{
    fs.mkdirSync(path.join(out, 'pairs'), { recursive: true });
    fs.mkdirSync(path.join(out, 'full'), { recursive: true });
    const items = [], manifest = { made: new Date().toISOString(), run: 'A', pack, fallbacks: [], items },
        silence = [new Float32Array(Math.round(.5*R)), new Float32Array(Math.round(.5*R))], reel = [];
    const push = x => { reel.push(x, silence); };

    const pair = (label, kind, baseline, candidate, from, seconds, extra) =>
    {
        const b = bake(baseline), c = bake(candidate);
        const xb = cut(b.samples, from(b), seconds), xc = cut(c.samples, from(c), seconds);
        const [gb, gc] = match([xb, xc]), flip = coin(), order = flip ? ['candidate', 'baseline'] : ['baseline', 'candidate'];
        const audio = { baseline: faded(scaled(xb, gb)), candidate: faded(scaled(xc, gc)) };
        const n = String(items.length + 1).padStart(2, '0');
        order.forEach((who, k) => fs.writeFileSync(path.join(out, 'pairs', `${n}-${k ? 'second' : 'first'}.wav`), wavBytes(audio[who])));
        push(audio[order[0]]);
        push(audio[order[1]]);
        const cm = modes(candidate);
        cm.includes('dsp') && P.songValidate(candidate).instruments.some(i => i.type == 'piano') && manifest.fallbacks.push(`${label}: piano on its DSP fallback`);
        items.push({ n: +n, kind, label, first: order[0], second: order[1],
            window: { fromSeconds: +(from(c)/R).toFixed(3), seconds },
            gains: { baseline: +gb.toFixed(4), candidate: +gc.toFixed(4) },
            baseline: { json: json(baseline), voices: modes(baseline), metrics: measure(xb, 1) },
            candidate: { json: json(candidate), voices: cm, metrics: measure(xc, 1) }, ...extra });
        return { b, c };
    };

    // 1. the phrases
    for (const ph of phrases)
    {
        const base = ph.song(), cand = addRev(base, { pedals: ph.pedals });
        pair(ph.name, 'phrase', base, cand, () => 0, 5);
    }
    // 2. the seeds
    for (const style of ['piano', 'synthwave'])
        for (const seed of seeds)
        {
            const cand = P.generate(style, {}, seeded(seed)), base = stripRev(cand);
            const { b, c } = pair(`${style} ${seed}`, 'sound', base, cand, x => x.layout.loopStart, 5, { style, seed });
            if (seed <= 302)
            {
                fs.writeFileSync(path.join(out, 'full', `${style}-${seed}-baseline.wav`), wavBytes(b.samples));
                fs.writeFileSync(path.join(out, 'full', `${style}-${seed}-candidate.wav`), wavBytes(c.samples));
                fs.writeFileSync(path.join(out, 'full', `${style}-${seed}-candidate.json`), JSON.stringify(cand));
            }
        }
    // 3. the passages: the loop return of seed 301 in each style, candidate only
    for (const style of ['piano', 'synthwave'])
    {
        const song = P.generate(style, {}, seeded(301)), c = bake(song), end = c.samples[0].length, loop = c.layout.loopStart;
        const before = cut(c.samples, Math.max(0, end - 10*R), 10), after = cut(c.samples, loop, 10);
        const x = [0, 1].map(ch => { const a = new Float32Array(before[ch].length + after[ch].length); a.set(before[ch]); a.set(after[ch], before[ch].length); return a; });
        const [g] = match([x]), audio = faded(scaled(x, g)), n = String(items.length + 1).padStart(2, '0');
        fs.writeFileSync(path.join(out, 'pairs', `${n}-passage.wav`), wavBytes(audio));
        push(audio);
        items.push({ n: +n, kind: 'passage', label: `${style} 301 loop return`, style, seed: 301,
            window: { fromSeconds: +((end - 10*R)/R).toFixed(3), seconds: 10, thenFromSeconds: +(loop/R).toFixed(3), thenSeconds: 10 },
            gain: +g.toFixed(4), candidate: { json: json(song), voices: modes(song), metrics: measure(x, 1) } });
    }

    const total = [0, 1].map(ch => { const len = reel.reduce((s, x) => s + x[ch].length, 0), a = new Float32Array(len); let at = 0; for (const x of reel) a.set(x[ch], at), at += x[ch].length; return a; });
    fs.writeFileSync(path.join(out, 'reel-run-a.wav'), wavBytes(total));
    manifest.reelSeconds = +(total[0].length/R).toFixed(1);
    manifest.reelSha256 = sha(fs.readFileSync(path.join(out, 'reel-run-a.wav')));
    fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));

    // the owner's sheet: no answers on it
    const lines = ['# Run A blind sound reel: score sheet', '',
        `Play \`reel-run-a.wav\` (${manifest.reelSeconds} s), or the files in \`pairs/\` one by one. Every pair is the same notes twice,`,
        'loudness-matched; one is the old sound, one the new, in a random order. Mark each pair before opening',
        '`manifest.json` (it holds the answers).', '',
        '| # | What | Sound: first better / second better / tie | Notes |', '|---|---|---|---|'];
    for (const it of items.filter(i => i.kind != 'passage'))
        lines.push(`| ${it.n} | ${it.kind == 'phrase' ? 'phrase: ' + it.label : it.label + ' (5 s)'} | | |`);
    lines.push('', '| # | Passage (new sound only, the loop return) | Phrase: coherent / unclear | Usable: yes / not yet | Notes |', '|---|---|---|---|---|');
    for (const it of items.filter(i => i.kind == 'passage'))
        lines.push(`| ${it.n} | ${it.label} | | | |`);
    lines.push('', 'Full songs for follow-up listening: `full/` (baseline and candidate of seeds 301 and 302).');
    fs.writeFileSync(path.join(out, 'score-sheet.md'), lines.join('\n') + '\n');

    console.log(`reel: ${manifest.reelSeconds} s, ${items.length} items, pack: ${pack ? pack.id + ' ' + pack.sha256.slice(0, 12) : 'none (DSP fallback)'}`);
    manifest.fallbacks.length && console.log('fallbacks:', manifest.fallbacks.join('; '));
}

// SUPPLEMENTARY, NOT BLIND: the piano decisions waiting on the owner, side by side and named.
// The same notes as (a) the default now (revised DSP piano), (b)/(c) each sampled upright
// candidate (both failed the predeclared noise check: docs/gates/pass-3-piano-samples.md), and
// (d)/(e) with the optional plate reverb. Each clip loudness-matched to -20 dBFS RMS alone.
// Writes renders/pass-3/supplementary/ and its README.md.
function supplementary()
{
    const dir = path.join(out, 'supplementary'), cache = path.join(__dirname, '.cache/packs');
    fs.mkdirSync(dir, { recursive: true });
    const none = P.musicRenderContext(), packs = {};
    for (const id of ['upright', 'upright-nr1'])
    {
        const f = path.join(cache, `piano-${id}-ima4.mgpk`);
        fs.existsSync(f) && (packs[id] = sha(fs.readFileSync(f)), P.musicRegisterPack(fs.readFileSync(f)));
    }
    const all = P.musicRenderContext();
    const variants = [
        ['a-dsp', s => s, none],
        ...Object.keys(packs).map((id, k) => [`${'bc'[k]}-sampled-${id}`, s => (s.instruments.forEach(i => i.type == 'piano' && (i.pack = id)), s), all]),
        ['d-dsp-plate', s => (s.master.reverbMode = 'plate', s), none],
        ...(packs.upright ? [['e-sampled-upright-plate', s => (s.instruments.forEach(i => i.type == 'piano' && (i.pack = 'upright')), s.master.reverbMode = 'plate', s), all]] : []),
    ];
    const items = [
        ...phrases.filter(p => p.name.startsWith('piano')).map(p => ({ name: p.name, song: addRev(p.song(), { pedals: p.pedals }), from: () => 0, seconds: 6 })),
        ...[301, 302].map(seed => ({ name: `piano-${seed}`, song: P.generate('piano', {}, seeded(seed)), from: b => b.layout.loopStart, seconds: 12 })),
    ];
    const lines = ['# Supplementary piano A/B (not blind)', '',
        'The piano decisions that wait on you, by name. Same notes in every file of a row; each clip is',
        'loudness-matched to -20 dBFS RMS on its own.', '',
        '- **a-dsp**: the revised DSP piano, the default tonight (no pack ships)',
        '- **b-sampled-upright / c-sampled-upright-nr1**: the two VSCO-2 CE uprights. Both **failed the predeclared noise check**',
        '  on their soft layers (docs/gates/pass-3-piano-samples.md); listen for hiss on the quiet notes',
        '- **d-dsp-plate / e-sampled-upright-plate**: the same with the optional plate reverb in place of the first reverb', '',
        `Packs: ${Object.entries(packs).map(([id, h]) => `${id} sha256 ${h.slice(0, 16)}…`).join(', ') || 'none built'}`, '',
        '| Item | Files |', '|---|---|'];
    for (const it of items)
    {
        const names = [];
        for (const [name, apply, ctx] of variants)
        {
            const s = apply(JSON.parse(JSON.stringify(it.song))), b = P.musicBake(s, { renderCtx: ctx }), x = faded(cut(b.samples, it.from(b), it.seconds));
            const [g] = match([x]), file = `${it.name}-${name}.wav`;
            fs.writeFileSync(path.join(dir, file), wavBytes(scaled(x, g)));
            names.push(file);
        }
        lines.push(`| ${it.name} | ${names.map(n => '`' + n + '`').join(', ')} |`);
    }
    fs.writeFileSync(path.join(dir, 'README.md'), lines.join('\n') + '\n');
    console.log(`supplementary: ${items.length} items x ${variants.length} variants in ${dir}`);
}

main();
supplementary();
