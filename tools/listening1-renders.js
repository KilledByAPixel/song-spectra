'use strict';

// After the first listen to overnight 5 (2026-11-27): before/after renders of this round's changes.
//   node tools/listening1-renders.js     writes renders/listening-1/<group>/ (git-ignored)
// Before: 36050d0 (overnight 5's end, in .superpowers/before-listening-1); after: this tree.
// generate(style, {}, seeded(seed)), baked with the written ending as the bench exports; the
// piano parts heard as the bench hears them (the synth piano unless 'Real piano samples').
// matched/ copies share an active-span RMS (samples above -50 dBFS), lowered together under -1 dBFS.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const root = path.join(__dirname, '..'), out = path.join(root, 'renders/listening-1');
const { wavBytes } = require('../src/wav.js');
const sh = (cmd, cwd = root) => execSync(cmd, { cwd, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
const names = ['generate', 'songValidate', 'musicBake', 'musicRegisterPack'];
function tree(dir)
{
    const L = require(path.join(dir, 'tests/load.js')), P = L.loadAll(names);
    for (const f of fs.readdirSync(path.join(root, 'packs')).filter(f => f.endsWith('.mgpk')))
        P.musicRegisterPack(fs.readFileSync(fs.existsSync(path.join(dir, 'packs', f)) ? path.join(dir, 'packs', f) : path.join(root, 'packs', f)));
    return { P, seeded: L.seeded };
}
const beforeDir = path.join(root, '.superpowers/before-listening-1');
fs.existsSync(beforeDir) || sh(`git worktree add -q --detach "${beforeDir}" 36050d0`);
const before = tree(beforeDir), after = tree(root);
const made = (t, style, seed) => t.P.songValidate(t.P.generate(style, {}, t.seeded(seed)));
const synthPiano = song => { const c = JSON.parse(JSON.stringify(song)); c.instruments.forEach(i => i.type == 'piano' && (i.type = 'mpiano', delete i.pack)); return c; };
const drumsOnly = song => { const c = JSON.parse(JSON.stringify(song)); c.instruments.forEach((i, k) => k >= 4 && (i.vol = 0)); return c; };
const bake = (t, song) => t.P.musicBake(song, { ending: true }).samples;
const active = s => { let e = 0, n = 0; for (const ch of s) for (const x of ch) Math.abs(x) > .00316 && (e += x*x, ++n); return n ? Math.sqrt(e/n) : 0; };
const peakOf = s => s.reduce((p, ch) => ch.reduce((q, x) => Math.max(q, Math.abs(x)), p), 0);
function group(name, files)
{
    const dir = path.join(out, name);
    fs.mkdirSync(path.join(dir, 'matched'), { recursive: true });
    const target = Math.min(...files.map(f => active(f.samples)));
    let gains = files.map(f => target/active(f.samples));
    const over = Math.max(...files.map((f, k) => peakOf(f.samples)*gains[k]/.891));
    over > 1 && (gains = gains.map(g => g/over));
    files.forEach((f, k) =>
    {
        fs.writeFileSync(path.join(dir, f.file), wavBytes(f.samples));
        fs.writeFileSync(path.join(dir, 'matched', f.file), wavBytes(f.samples.map(ch => ch.map(x => x*gains[k]))));
        console.log(name + '/' + f.file);
    });
}
const pair = (name, style, seed, how = s => s, tag = '') =>
{
    const a = made(before, style, seed), b = made(after, style, seed);
    group(name, [{ file: `${style}-${seed}${tag}-before.wav`, samples: bake(before, how(a)) }, { file: `${style}-${seed}${tag}-after.wav`, samples: bake(after, how(b)) }]);
};
for (const style of ['action', 'lofi'])
    for (const seed of [1001, 1002])
        pair('drums', style, seed, drumsOnly, '-drums'), pair('drums', style, seed, s => s, '-song');
for (const seed of [1001, 1002])
    pair('chiptune', 'chiptune', seed);
// in-sen: the first two Action songs of seeds 1001 on drawn in it
const inSen = [];
for (let seed = 1001; inSen.length < 2; ++seed)
    made(after, 'action', seed).edit.draws.scale == 'inSen' && inSen.push(seed);
for (const seed of inSen)
    pair('insen', 'action', seed);
// the piano: the same notes on the samples and on the synth (now the default)
for (const seed of [1001, 1002])
{
    const s = made(after, 'piano', seed);
    group('piano', [{ file: `piano-${seed}-samples.wav`, samples: bake(after, s) }, { file: `piano-${seed}-synth.wav`, samples: bake(after, synthPiano(s)) }]);
}
