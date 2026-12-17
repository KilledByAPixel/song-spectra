'use strict';

// Listening renders for the endings (after overnight 2): songs as the tool plays and exports
// them, once through (Loops 0) with their ending, ringing out; a few also with Loops 1.
// RULES FIXED BEFORE RENDERING: generate(style, {}, seeded(seed)) for seeds from 2001 up, the
// first seeds of each style taken, never re-drawn.
//   node tools/ending-renders.js        writes renders/endings/ (git-ignored)
const fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('../tests/load.js');
const P = loadAll(['generate', 'songValidate', 'songUnroll', 'musicBake', 'musicRegisterPack', 'musicRate']);
const { wavBytes } = require('../src/wav.js');

const out = path.join(__dirname, '../renders/endings');
fs.mkdirSync(out, { recursive: true });
P.musicRegisterPack(fs.readFileSync(path.join(__dirname, '../packs/piano-upright.mgpk')));
const plan = [['piano', 6, [2001, 2002]], ['synthwave', 4, [2001]], ['chiptune', 2, []], ['lofi', 2, []], ['ambient', 1, []],
    ['adventure', 2, []], ['action', 1, []], ['dnb', 1, []]];
const manifest = [];
for (const [style, count, twice] of plan)
    for (let seed = 2001; seed < 2001 + count; ++seed)
        for (const loops of twice.includes(seed) ? [0, 1] : [0])
        {
            const v = P.songValidate(P.generate(style, {}, seeded(seed))), heard = P.songValidate(P.songUnroll(v, loops));
            const end = v.sections[v.order[v.loopEnd]], kind = end ? `${end.bars} bars${end.ritard ? ', ritard ' + end.ritard : ''}${end.gain && style != 'piano' ? ', fading' : ''}` : 'none';
            const name = `${style}-${seed}${loops ? '-loops1' : ''}`, b = P.musicBake(heard, { ending: true });
            fs.writeFileSync(path.join(out, name + '.wav'), wavBytes(b.samples));
            const seconds = (b.samples[0].length/P.musicRate).toFixed(0);
            manifest.push({ name, seconds: +seconds, order: heard.order.map(i => heard.sections[i].name).join(' '), ending: kind });
            console.log(name, seconds + ' s', '| ending:', kind);
        }
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
