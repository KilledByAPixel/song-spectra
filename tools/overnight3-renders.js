'use strict';

// Overnight 3: the morning's listening renders (docs/plan-overnight-3.md, evidence protocol).
//   node tools/overnight3-renders.js [style ...]     writes renders/overnight-3/
// RULES FIXED BEFORE RENDERING: seeds 1001 and 1002 of each style, generate(style, {},
// seeded(seed)), never re-drawn; Loops 0 with the written ending, as the bench exports.
//   pairs/<style>-<seed>-before.wav  the starting commit's generator and player (the baseline
//                                    worktree, .superpowers/baseline-overnight-3)
//   pairs/<style>-<seed>-after.wav   this tree's
// A pair is a COMBINED change (tonight changed both the writing and the sound of every style):
// the notes differ as well as the voices. Level: each file carries the bake's own finish
// (every song to the same RMS); the matched copies (pairs/matched/) then take one fixed gain
// per file so both files of a pair have the same active-span RMS (the RMS over samples above
// -50 dBFS, both channels), lowered together if a peak would pass -1 dBFS. That is
// active-span RMS matching, not LUFS.
//   tones/synthwave-lead-before.wav / -after.wav   the same phrase on Synthwave's lead
//                                    (slead at its draws' middle knobs) by each tree's voices
// manifest.json: commits, seeds, JSON hashes, lengths, gains.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const root = path.join(__dirname, '..'), baseRoot = path.join(root, '.superpowers/baseline-overnight-3');
const here = require('../tests/load.js'), base = require(path.join(baseRoot, 'tests/load.js'));
const names = ['generate', 'songValidate', 'musicBake', 'musicRegisterPack', 'musicRate'];
const A = here.loadAll(names), B = base.loadAll(names);
const pack = fs.readFileSync(path.join(root, 'packs/piano-upright.mgpk'));
A.musicRegisterPack(pack), B.musicRegisterPack(pack);
const { wavBytes } = require('../src/wav.js');
const out = path.join(root, 'renders/overnight-3'), R = A.musicRate;
for (const d of ['pairs', 'pairs/matched', 'tones'])
    fs.mkdirSync(path.join(out, d), { recursive: true });
const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; ++i) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h.toString(16).padStart(8, '0'); };
const active = samples => { let e = 0, n = 0; for (const ch of samples) for (const x of ch) Math.abs(x) > .00316 && (e += x*x, ++n); return n ? Math.sqrt(e/n) : 0; };
const peakOf = samples => samples.reduce((p, ch) => ch.reduce((q, x) => Math.max(q, Math.abs(x)), p), 0);
const commit = dir => execSync('git rev-parse --short HEAD', { cwd: dir }).toString().trim();
const manifest = { made: new Date().toISOString(), after: commit(root) + (execSync('git status --porcelain src', { cwd: root }).toString().trim() ? '+uncommitted' : ''),
    before: commit(baseRoot), rule: 'seeds 1001-1002, generate(style, {}, seeded(seed)), Loops 0 with the ending', pairs: [], tones: [] };

const styles = process.argv.slice(2).length ? process.argv.slice(2) : ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'adventure', 'action', 'techno'];
for (const style of styles)
    for (const seed of [1001, 1002])
    {
        const sides = {};
        for (const [side, P, L] of [['before', B, base], ['after', A, here]])
        {
            const song = P.songValidate(P.generate(style, {}, L.seeded(seed))), t = performance.now(), b = P.musicBake(song, { ending: true });
            const file = `${style}-${seed}-${side}.wav`;
            fs.writeFileSync(path.join(out, 'pairs', file), wavBytes(b.samples));
            sides[side] = { file, samples: b.samples, json: fnv(JSON.stringify(song)), seconds: +(b.samples[0].length/R).toFixed(1), bakeSeconds: +((performance.now() - t)/1000).toFixed(1), finishGain: +b.gain.toFixed(4) };
        }
        // matched copies: one gain per file, the pair at the same active-span RMS, under -1 dBFS
        const target = Math.min(active(sides.before.samples), active(sides.after.samples)), ceiling = .891;
        let gains = ['before', 'after'].map(s => target/active(sides[s].samples));
        const over = Math.max(...['before', 'after'].map((s, k) => peakOf(sides[s].samples)*gains[k]/ceiling));
        over > 1 && (gains = gains.map(g => g/over));
        ['before', 'after'].forEach((s, k) =>
        {
            fs.writeFileSync(path.join(out, 'pairs/matched', sides[s].file), wavBytes(sides[s].samples.map(ch => ch.map(x => x*gains[k]))));
            sides[s].matchedGain = +gains[k].toFixed(4);
            delete sides[s].samples;
        });
        manifest.pairs.push({ style, seed, kind: 'combined (writing and sound)', ...sides });
        console.log(style, seed, 'before', sides.before.seconds + ' s', 'after', sides.after.seconds + ' s', 'gains', gains.map(g => g.toFixed(3)).join('/'));
    }

// the Synthwave lead's tone, the same phrase by each tree's voice (a minor arpeggio and a held note)
if (styles.includes('synthwave'))
    for (const [side, P] of [['before', B], ['after', A]])
    {
        const song = { v: 1, bpm: 104, key: -3, scale: [0, 2, 3, 5, 7, 8, 10], master: { drive: 0, mixRev: 2 },
            instruments: [{ type: 'slead', knobs: [.72, .23, .55], voiceRev: 2, chorus: side == 'before' ? .45 : .22, reverb: .3, echo: .42 }],
            patterns: [{ inst: 0, bars: 4, notes: [[0, 7, 2], [2, 9, 2], [4, 11, 4], [8, 9, 2], [10, 7, 2], [12, 6, 4], [16, 7, 16], [32, 4, 4], [36, 6, 4], [40, 7, 8], [48, 11, 16]] }],
            sections: [{ bars: 4, patterns: [0] }] };
        const b = P.musicBake(song, { ending: true }), file = `synthwave-lead-${side}.wav`;
        fs.writeFileSync(path.join(out, 'tones', file), wavBytes(b.samples));
        manifest.tones.push({ file, note: side == 'before' ? 'the voice and lead chorus of the starting commit' : 'tonight\'s voice and chorus (knobs the same: the draws\' middle)' });
    }
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log('manifest:', path.join(out, 'manifest.json'));
