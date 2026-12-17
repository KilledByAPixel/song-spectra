'use strict';
// Overnight 3: silent bars in generated songs (the standing rule: none). A bar is silent if no
// note sounds in it (onset to onset + length, before any release or reverb).
//   node tools/silent-bars.js [style ...] [--seeds 1001-1100]
const { loadAll, seeded } = require(process.env.ROOT ? require('path').join(process.env.ROOT, 'tests/load.js') : '../tests/load.js');
const P = loadAll(['generate', 'songValidate', 'songLayout']);
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const [s0, s1] = (opt('--seeds') || '1001-1100').split('-').map(Number);
const styles = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
let any = 0;
for (const style of styles.length ? styles : ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'techno', 'house', 'jazzhop'])
{
    let silent = 0, songs = 0;
    for (let seed = s0; seed <= s1; ++seed)
    {
        const song = P.songValidate(P.generate(style, {}, seeded(seed))), l = P.songLayout(song);
        const bar = l.barSteps*l.stepSamples, bars = Math.round(l.length/bar), sounding = new Uint8Array(bars + 1);
        for (const n of l.notes)
            if (song.instruments[n.inst].vol)
                for (let b = Math.floor(n.time/bar); b <= Math.min(bars, Math.floor((n.time + Math.max(1, n.length) - 1)/bar)); ++b)
                    sounding[b] = 1;
        let here = 0;
        for (let b = 0; b < bars; ++b)
            sounding[b] || ++here;
        here && ++songs, silent += here;
    }
    any += silent;
    console.log(`${style.padEnd(10)} silent bars ${silent} in ${songs} of ${s1 - s0 + 1} songs`);
}
process.exit(any ? 1 : 0);
