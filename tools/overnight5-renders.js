'use strict';

// Overnight 5: the morning's listening renders (docs/plan-overnight-5.md, tasks 8 and 17).
//   node tools/overnight5-renders.js <group> ...     writes renders/overnight-5/<group>/
// Groups:
//   ablation   Adventure, each consonance fix alone: the starting commit's song (generated once
//              there) baked through the starting commit, through a tree with only the bell fix,
//              only the chord-change muting, and through this tree (all of them); the voicing
//              fix changes the notes, so its song is generated in its own tree. Trees:
//              .superpowers/ablation-<fix>, the starting commit plus that one fix's src/ changes.
//   chip       a Chiptune song with a crushed lead, the same notes, before and after the chip fix
//   intros     Techno, DnB, Ambient: the starting commit's song against this tree's (the intro)
//   piano-bus  Piano seeds 1001-1002, this tree's notes, the old finish (mixRev 2) and the bus
//   pairs      every style, seeds 1001-1002: the starting commit's song against this tree's
//   drums      the drums' feel alone: Lo-fi, Action, Adventure, DnB seeds 1001-1002 generated in
//              this tree and in .superpowers/nofeel (this tree with the feel's commit reverted:
//              the same song but its drums), drum-only (the other parts silent) and whole
// RULES FIXED BEFORE RENDERING: generate(style, {}, seeded(seed)), never re-drawn; baked with the
// written ending, as the bench exports; every pack registered in every tree. Level: each file
// carries its own finish; matched/ copies take one gain per file so a group's files share an
// active-span RMS (samples above -50 dBFS, both channels), lowered together if a peak would pass
// -1 dBFS (active-span RMS, not LUFS). manifest.json beside each group: trees, commits, seeds,
// JSON hashes.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const root = path.join(__dirname, '..'), start = '64a7c62';
const baseRoot = path.join(root, '.superpowers/baseline-overnight-5');
const { wavBytes } = require('../src/wav.js');
const sh = (cmd, cwd = root) => execSync(cmd, { cwd, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
const names = ['generate', 'songValidate', 'musicBake', 'musicRegisterPack', 'musicRate', 'songLayout'];
const packs = ['piano-upright', 'strings', 'timpani', 'horn', 'kitsnare', 'kithat'];
const trees = new Map;
// a tree's player and generator, its packs registered
function tree(dir)
{
    if (trees.has(dir)) return trees.get(dir);
    const L = require(path.join(dir, 'tests/load.js')), P = L.loadAll(names);
    for (const p of packs)
    {
        const f = path.join(dir, 'packs', p + '.mgpk');
        fs.existsSync(f) && P.musicRegisterPack(fs.readFileSync(f));
    }
    const t = { dir, P, seeded: L.seeded, commit: sh('git rev-parse --short HEAD', dir) + (sh('git status --porcelain -- src', dir) ? '+' + path.basename(dir) : '') };
    trees.set(dir, t);
    return t;
}
// the starting commit plus one fix's src/ changes (its commit's diff), in its own worktree
function ablationTree(name, commit)
{
    const dir = path.join(root, '.superpowers', 'ablation-' + name);
    if (!fs.existsSync(dir))
    {
        sh(`git worktree add -q --detach "${dir}" ${start}`);
        // (the diff as git writes it: trimmed, its last context line would be lost)
        fs.writeFileSync(path.join(dir, 'fix.diff'), execSync(`git diff ${commit}~1 ${commit} -- src`, { cwd: root }));
        sh('git apply fix.diff', dir);
    }
    return tree(dir);
}
const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; ++i) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h.toString(16).padStart(8, '0'); };
const active = samples => { let e = 0, n = 0; for (const ch of samples) for (const x of ch) Math.abs(x) > .00316 && (e += x*x, ++n); return n ? Math.sqrt(e/n) : 0; };
const peakOf = samples => samples.reduce((p, ch) => ch.reduce((q, x) => Math.max(q, Math.abs(x)), p), 0);
const bake = (t, song) => t.P.musicBake(song, { ending: true }).samples;
const made = (t, style, seed) => t.P.songValidate(t.P.generate(style, {}, t.seeded(seed)));

// a group of files to compare: each written, and level-matched copies
function group(dir, files)
{
    fs.mkdirSync(path.join(dir, 'matched'), { recursive: true });
    const target = Math.min(...files.map(f => active(f.samples))), ceiling = .891;
    let gains = files.map(f => target/active(f.samples));
    const over = Math.max(...files.map((f, k) => peakOf(f.samples)*gains[k]/ceiling));
    over > 1 && (gains = gains.map(g => g/over));
    return files.map((f, k) =>
    {
        fs.writeFileSync(path.join(dir, f.file), wavBytes(f.samples));
        fs.writeFileSync(path.join(dir, 'matched', f.file), wavBytes(f.samples.map(ch => ch.map(x => x*gains[k]))));
        console.log('  ' + f.file);
        return { file: f.file, tree: f.tree, json: fnv(JSON.stringify(f.song)), seconds: +(f.samples[0].length/44100).toFixed(1), matchedGain: +gains[k].toFixed(4) };
    });
}

// this tree without one commit (git revert in its own worktree), for an A/B of that commit alone
function withoutTree(name, commit)
{
    const dir = path.join(root, '.superpowers', name);
    if (!fs.existsSync(dir))
    {
        sh(`git worktree add -q --detach "${dir}" HEAD`);
        sh(`git revert --no-commit ${commit}`, dir);
    }
    return tree(dir);
}
const drumsOnly = song => { const c = JSON.parse(JSON.stringify(song)); c.instruments.forEach((i, k) => k >= 4 && (i.vol = 0)); return c; };

const groups = {
    drums()
    {
        const all = tree(root), off = withoutTree('nofeel', 'b7fb105'), rows = [];
        for (const style of ['lofi', 'action', 'adventure', 'dnb'])
            for (const seed of [1001, 1002])
            {
                const a = made(off, style, seed), b = made(all, style, seed);
                rows.push({ style, seed, drumsOnly: group(path.join(root, 'renders/overnight-5/drums'), [
                    { file: `${style}-${seed}-drums-before.wav`, tree: off.commit + '-feel', song: a, samples: bake(off, drumsOnly(a)) },
                    { file: `${style}-${seed}-drums-after.wav`, tree: all.commit, song: b, samples: bake(all, drumsOnly(b)) }]),
                    whole: group(path.join(root, 'renders/overnight-5/drums'), [
                    { file: `${style}-${seed}-song-before.wav`, tree: off.commit + '-feel', song: a, samples: bake(off, a) },
                    { file: `${style}-${seed}-song-after.wav`, tree: all.commit, song: b, samples: bake(all, b) }]) });
            }
        return rows;
    },
    ablation()
    {
        const before = tree(baseRoot), all = tree(root);
        const fix = { bell: ablationTree('bell', 'a5bca3b'), damp: ablationTree('damp', '1598f31'), voicing: ablationTree('voicing', '489718a') };
        // the songs: 1001 (Overnight 4's listening song) and the two the gauge read roughest at the
        // starting commit (renders/overnight-5/roughness-before.json: 1004, 1003); the bell's own
        // ablation needs a ratio-3.5 bell (tone .35 to .7), which only 1002 of 1001-1006 has
        const rows = [];
        for (const [seed, which] of [[1001, ['damp', 'voicing']], [1004, ['damp', 'voicing']], [1003, ['damp', 'voicing']], [1002, ['bell', 'damp']]])
        {
            const song = made(before, 'adventure', seed), files = [{ file: `adventure-${seed}-0-before.wav`, tree: before.commit, song, samples: bake(before, song) }];
            for (const k of which)
            {
                const s = k == 'voicing' ? made(fix[k], 'adventure', seed) : song;
                files.push({ file: `adventure-${seed}-${k == 'bell' ? 1 : k == 'damp' ? 2 : 3}-only-${k}.wav`, tree: fix[k].commit, song: s, samples: bake(fix[k], s) });
            }
            const now = made(all, 'adventure', seed);
            files.push({ file: `adventure-${seed}-9-all.wav`, tree: all.commit, song: now, samples: bake(all, now) });
            const causes = { bell35: song.instruments.some(i => i.type == 'bell' && i.knobs[0] >= .35 && i.knobs[0] < .7),
                plucked: song.instruments.map(i => i.type).filter(t => t == 'pluck' || t == 'bell'), chords: song.instruments[6].type, voicing: song.edit && song.edit.draws.voicing };
            rows.push({ seed, causes, files: group(path.join(root, 'renders/overnight-5/ablation'), files) });
        }
        return rows;
    },
    chip()
    {
        const before = tree(baseRoot), all = tree(root), rows = [];
        // the Chiptune song of seeds 1001-1020 whose lead (slot 5) has the most crush
        let best = null;
        for (let seed = 1001; seed <= 1020; ++seed)
        {
            const s = made(before, 'chiptune', seed), c = s.instruments[5].type == 'chip' ? s.instruments[5].knobs[1] : -1;
            (!best || c > best.c) && (best = { seed, c, s });
        }
        rows.push({ seed: best.seed, crush: best.c, files: group(path.join(root, 'renders/overnight-5/chip'), [
            { file: `chiptune-${best.seed}-before.wav`, tree: before.commit, song: best.s, samples: bake(before, best.s) },
            { file: `chiptune-${best.seed}-after.wav`, tree: all.commit, song: best.s, samples: bake(all, best.s) }]) });
        return rows;
    },
    intros()
    {
        const before = tree(baseRoot), all = tree(root), rows = [];
        for (const style of ['techno', 'dnb', 'ambient'])
            for (const seed of [1001, 1002])
            {
                const a = made(before, style, seed), b = made(all, style, seed);
                rows.push({ style, seed, files: group(path.join(root, 'renders/overnight-5/intros'), [
                    { file: `${style}-${seed}-before.wav`, tree: before.commit, song: a, samples: bake(before, a) },
                    { file: `${style}-${seed}-after.wav`, tree: all.commit, song: b, samples: bake(all, b) }]) });
            }
        return rows;
    },
    'piano-bus'()
    {
        const all = tree(root), rows = [];
        for (const seed of [1001, 1002])
        {
            const song = made(all, 'piano', seed), old = JSON.parse(JSON.stringify(song));
            old.master.mixRev = 2;
            rows.push({ seed, files: group(path.join(root, 'renders/overnight-5/piano-bus'), [
                { file: `piano-${seed}-old-finish.wav`, tree: all.commit, song: old, samples: bake(all, old) },
                { file: `piano-${seed}-bus.wav`, tree: all.commit, song, samples: bake(all, song) }]) });
        }
        return rows;
    },
    pairs()
    {
        const before = tree(baseRoot), all = tree(root), rows = [];
        for (const style of ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'adventure', 'action', 'techno', 'piano'])
            for (const seed of [1001, 1002])
            {
                const a = made(before, style, seed), b = made(all, style, seed);
                rows.push({ style, seed, files: group(path.join(root, 'renders/overnight-5/pairs'), [
                    { file: `${style}-${seed}-before.wav`, tree: before.commit, song: a, samples: bake(before, a) },
                    { file: `${style}-${seed}-after.wav`, tree: all.commit, song: b, samples: bake(all, b) }]) });
            }
        return rows;
    },
};

for (const name of process.argv.slice(2))
{
    if (!groups[name]) throw new Error('no such group: ' + name);
    console.log(name);
    const rows = groups[name](), dir = path.join(root, 'renders/overnight-5', name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ made: new Date().toISOString(), start, now: sh('git rev-parse --short HEAD'), rows }, null, 1));
}
