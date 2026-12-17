'use strict';
// Overnight 4, workstream 1: the master bus's one calibration and its loudness gauge
// (docs/plan-overnight-4.md; the definitions fixed before measuring).
//   node tools/master-calibrate.js base|here [--seeds 1001-1040] [style ...]
// For each style, seeds generate(style, {}, seeded(seed)), baked as the bench exports them
// (ending: true), by the baseline worktree's code (base) or this tree's (here). The measure:
// ACTIVE-SPAN RMS (the RMS over samples above -50 dBFS, both channels; as in
// tools/overnight3-renders.js), in dBFS, over the song before its ring-out.
// THE CALIBRATION: effectMasterGain is set once so that the median over every style's songs
// here matches the median over base. Not per style, and not to win a comparison.
// THE GAUGE (reported, never tuned to): per style, the spread of the songs' levels (the
// interquartile range and the full range, in dB), base against here.
// Writes renders/overnight-4/loudness-<side>.json.
const fs = require('fs'), path = require('path');
const side = process.argv[2];
if (side != 'base' && side != 'here')
    throw new Error('usage: master-calibrate.js base|here [--seeds a-b] [style ...]');
const root = side == 'base' ? path.join(__dirname, '../.superpowers/baseline-overnight-4') : path.join(__dirname, '..');
const { loadAll, seeded } = require(path.join(root, 'tests/load.js'));
const P = loadAll(['generate', 'musicBake', 'musicRate']);
const args = process.argv.slice(3), at = args.indexOf('--seeds');
const [s0, s1] = (at >= 0 ? args[at + 1] : '1001-1040').split('-').map(Number);
const named = args.filter((a, i) => !a.startsWith('--') && args[i - 1] != '--seeds');
const styles = named.length ? named : ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'techno', 'piano', 'house', 'jazzhop'];

const level = (samples, to) =>
{
    let e = 0, n = 0;
    for (const ch of samples)
        for (let i = 0; i < to; ++i)
            Math.abs(ch[i]) > .00316 && (e += ch[i]*ch[i], ++n);
    return n ? 20*Math.log10(Math.sqrt(e/n)) : -Infinity;
};
const quantile = (xs, q) => { const s = [...xs].sort((a, b) => a - b), k = (s.length - 1)*q, lo = Math.floor(k); return s[lo] + (s[Math.ceil(k)] - s[lo])*(k - lo); };

const out = { side, root, seeds: [s0, s1], styles: {}, made: new Date().toISOString() }, all = [];
for (const style of styles)
{
    const levels = [];
    for (let seed = s0; seed <= s1; ++seed)
    {
        const b = P.musicBake(P.generate(style, {}, seeded(seed)), { ending: true });
        levels.push(+level(b.samples, b.layout.length).toFixed(2));
    }
    all.push(...levels);
    const r = { levels, median: +quantile(levels, .5).toFixed(2), iqr: +(quantile(levels, .75) - quantile(levels, .25)).toFixed(2),
        range: +(Math.max(...levels) - Math.min(...levels)).toFixed(2) };
    out.styles[style] = r;
    console.log(`${style.padEnd(10)} median ${r.median} dBFS  IQR ${r.iqr} dB  range ${r.range} dB`);
}
out.median = +quantile(all, .5).toFixed(2);
console.log(`all        median ${out.median} dBFS`);
const dir = path.join(__dirname, '../renders/overnight-4');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, `loudness-${side}.json`), JSON.stringify(out, null, 1));
