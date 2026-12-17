'use strict';

// Overnight 4: the morning's listening renders (docs/plan-overnight-4.md, "What the morning needs").
//   node tools/overnight4-renders.js [style ...]     writes renders/overnight-4/pairs/
// RULES FIXED BEFORE RENDERING: seeds 1001 and 1002 of each style, generate(style, {},
// seeded(seed)), never re-drawn; baked with the written ending, as the bench exports.
//   pairs/<style>-<seed>-before.wav  the starting commit's generator and player (the baseline
//                                    worktree, .superpowers/baseline-overnight-4, at 3e623b1)
//   pairs/<style>-<seed>-after.wav   this tree's (the packs registered: the upright, strings,
//                                    timpani)
//   pairs/bus/<style>-<seed>-{old,new}.wav  THE MASTER BUS ALONE: this tree's song, baked with
//                                    the second revision's finish (mixRev 2) and with the bus
//                                    (mixRev 3): the same notes and voices
// A before/after pair is a COMBINED change where tonight changed the style's writing as well
// (Techno, Adventure, Action): the notes differ as well as the sound. Level: each file carries
// its own finish; the matched copies (matched/) take one fixed gain per file so both of a
// pair have the same active-span RMS (over samples above -50 dBFS, both channels), lowered
// together if a peak would pass -1 dBFS. Active-span RMS matching, not LUFS.
// manifest.json: commits, seeds, JSON hashes, lengths, gains.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const root = path.join(__dirname, '..'), baseRoot = path.join(root, '.superpowers/baseline-overnight-4');
const here = require('../tests/load.js'), base = require(path.join(baseRoot, 'tests/load.js'));
const names = ['generate', 'songValidate', 'musicBake', 'musicRegisterPack', 'musicRate'];
const A = here.loadAll(names), B = base.loadAll(names);
B.musicRegisterPack(fs.readFileSync(path.join(baseRoot, 'packs/piano-upright.mgpk')));
for (const p of ['piano-upright', 'strings', 'timpani'])
    A.musicRegisterPack(fs.readFileSync(path.join(root, 'packs', p + '.mgpk')));
const { wavBytes } = require('../src/wav.js');
const out = path.join(root, 'renders/overnight-4/pairs'), R = A.musicRate;
for (const d of ['', 'matched', 'bus', 'bus/matched'])
    fs.mkdirSync(path.join(out, d), { recursive: true });
const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; ++i) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h.toString(16).padStart(8, '0'); };
const active = samples => { let e = 0, n = 0; for (const ch of samples) for (const x of ch) Math.abs(x) > .00316 && (e += x*x, ++n); return n ? Math.sqrt(e/n) : 0; };
const peakOf = samples => samples.reduce((p, ch) => ch.reduce((q, x) => Math.max(q, Math.abs(x)), p), 0);
const commit = dir => execSync('git rev-parse --short HEAD', { cwd: dir }).toString().trim();
const manifest = { made: new Date().toISOString(), after: commit(root), before: commit(baseRoot),
    rule: 'seeds 1001-1002, generate(style, {}, seeded(seed)), baked with the ending', pairs: [], bus: [] };

// a pair: write both, and level-matched copies
function pair(dir, files)
{
    const target = Math.min(...files.map(f => active(f.samples))), ceiling = .891;
    let gains = files.map(f => target/active(f.samples));
    const over = Math.max(...files.map((f, k) => peakOf(f.samples)*gains[k]/ceiling));
    over > 1 && (gains = gains.map(g => g/over));
    return files.map((f, k) =>
    {
        fs.writeFileSync(path.join(out, dir, f.file), wavBytes(f.samples));
        fs.writeFileSync(path.join(out, dir, 'matched', f.file), wavBytes(f.samples.map(ch => ch.map(x => x*gains[k]))));
        return { file: f.file, json: f.json, seconds: +(f.samples[0].length/R).toFixed(1), matchedGain: +gains[k].toFixed(4) };
    });
}

const styles = process.argv.slice(2).length ? process.argv.slice(2) : ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'adventure', 'action', 'techno', 'piano'];
for (const style of styles)
    for (const seed of [1001, 1002])
    {
        const sides = [['before', B, base], ['after', A, here]].map(([side, P, L]) =>
        {
            const song = P.songValidate(P.generate(style, {}, L.seeded(seed)));
            return { file: `${style}-${seed}-${side}.wav`, json: fnv(JSON.stringify(song)), samples: P.musicBake(song, { ending: true }).samples, song };
        });
        manifest.pairs.push({ style, seed, ...Object.fromEntries(pair('', sides).map((r, k) => [k ? 'after' : 'before', r])) });
        // the bus alone: this tree's song, the second revision's finish against the bus
        const song = sides[1].song, old = JSON.parse(JSON.stringify(song));
        old.master.mixRev = 2, delete old.master.glue;
        const bus = [{ file: `${style}-${seed}-old.wav`, json: fnv(JSON.stringify(old)), samples: A.musicBake(old, { ending: true }).samples },
            { file: `${style}-${seed}-new.wav`, json: sides[1].json, samples: sides[1].samples }];
        manifest.bus.push({ style, seed, ...Object.fromEntries(pair('bus', bus).map((r, k) => [k ? 'new' : 'old', r])) });
        console.log(style, seed, 'done');
    }
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log('manifest:', path.join(out, 'manifest.json'));
