'use strict';
// Overnight 3: freeze the baseline songs (JSON only) for the eight non-Piano styles.
//   node tools/overnight3-baseline.js [source root]   (default: the baseline worktree)
// Seeds: 1001-1040 (writing comparisons; 1001 and 1002 also for listening) and 2001-2010
// (confirmation), generate(style, {}, seeded(seed)), never re-drawn. Writes
// renders/overnight-3/baseline/<style>-<seed>.json and index.json (FNV-1a of each JSON).
const fs = require('fs'), path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../.superpowers/baseline-overnight-3'));
const { loadAll, seeded } = require(path.join(root, 'tests/load.js'));
const P = loadAll(['generate', 'songValidate']);
const out = path.join(__dirname, '../renders/overnight-3/baseline');
fs.mkdirSync(out, { recursive: true });
const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; ++i) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h.toString(16).padStart(8, '0'); };
const styles = ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'adventure', 'action', 'techno'];
const seeds = [...Array(40).keys()].map(i => 1001 + i).concat([...Array(10).keys()].map(i => 2001 + i));
const index = { source: root, styles, seeds, songs: {} };
for (const style of styles)
    for (const seed of seeds)
    {
        const text = JSON.stringify(P.songValidate(P.generate(style, {}, seeded(seed))));
        fs.writeFileSync(path.join(out, `${style}-${seed}.json`), text);
        index.songs[`${style}-${seed}`] = fnv(text);
    }
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index, null, 1));
console.log(Object.keys(index.songs).length, 'songs frozen in', out);
