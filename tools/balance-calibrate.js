'use strict';

// Each voice of each slot of each band style set to a written level (overnight 6): writes
// src/generator/balance-table.js, gains per style, slot and voice that band.js multiplies into vol.
//   node tools/balance-calibrate.js measure STYLE [seeds]   readings as JSON lines to stdout (with the table as it is)
//   node tools/balance-calibrate.js write FILE...           the table, from those readings
// TARGETS, dB against the lead (pitched parts by LUFS, drums by their hits: tools/balance.js), written as a
// starting balance, not a truth: a clear lead, kick and snare of a size, the bass solid, pads and
// counters audible under it, hats on top. (The hats' and the electronic snares' targets lowered by 1 to 3.5 dB after the spectra were
// compared with the old songs': the top had risen by 3 to 9 dB.) The lead itself is set to leadLufs before the master.
// (overnight 10: Jazz-hop's targets, a starting balance by analogy with Lo-fi's: drums crisper, snare up front)
// (overnight 9, from the user's ratings: Lo-fi's crackle up 3 dB ("a bit too quiet"), Ambient's kick and sub up 2 ("quiet", "weak"))
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const leadLufs = { synthwave: -20, chiptune: -20, dnb: -20.5, ambient: -22, lofi: -21, house: -20.5, jazzhop: -20.5 };
const targets = { // kick snare hat perc bass lead chords counter . second
    synthwave: { 0: 7, 1: 5, 2: -8, 3: 0, 4: -1, 5: 0, 6: -5, 7: -6, 9: -6 },
    dnb:       { 0: 8, 1: 4.5, 2: -8.5, 3: -7, 4: 2, 5: 0, 6: -5, 7: -5, 9: -6 },
    lofi:      { 0: 4, 1: 4, 2: -8, 3: -23, 4: 1, 5: 0, 6: -1.5, 7: -6, 9: -5 },
    chiptune:  { 0: 6, 1: 5, 2: -10, 3: 0, 4: -2, 5: 0, 6: -7, 7: -7, 9: -7 },
    ambient:   { 0: 2, 2: -11.5, 3: -5, 4: 2, 5: 0, 6: -1, 7: -5, 9: -4 },
    // (overnight 10: deep house: the floor big, the stabs nearly beside the tune, the open hat (perc) just over the closed)
    house:     { 0: 8, 1: 4, 2: -9, 3: -8, 4: 2, 5: 0, 6: -2.5, 7: -6, 9: -6 },
    // (overnight 10: Jazz-hop's drums crisp and up front, the snare a little over Lo-fi's; the upright solid; the lead up
    // front, the comp under it; a light shaker)
    jazzhop:   { 0: 5, 1: 5, 2: -8, 3: -14, 4: 1.5, 5: 0, 6: -2.5, 7: -6, 9: -5 },
};
const [mode, ...args] = process.argv.slice(2);
if (mode == 'measure')
{
    const { balanceStems } = require('./balance.js'), L = require('../tests/load.js');
    const P = L.loadAll(['generate', 'songValidate', 'songLayout', 'musicBake', 'musicRegisterPack', 'instrumentInfo']);
    for (const f of fs.readdirSync(path.join(root, 'packs')).filter(f => f.endsWith('.mgpk')))
        P.musicRegisterPack(fs.readFileSync(path.join(root, 'packs', f)));
    const style = args[0], seeds = +args[1] || 14, first = +args[2] || 1001;
    for (let s = 0; s < seeds; ++s)
        for (const x of balanceStems(P.generate(style, {}, L.seeded(first + s)), P))
            console.log(JSON.stringify({ style, k: x.k, type: x.type, db: x.drum ? x.hit : x.lufs }));
}
else if (mode == 'write')
{
    const rows = args.flatMap(f => fs.readFileSync(f, 'utf8').split('\n').filter(l => l[0] == '{').map(l => JSON.parse(l)));
    const file = path.join(root, 'src/generator/balance-table.js');
    // (readings were taken with the table as it was: the new gain is the old one times the correction)
    const old = fs.existsSync(file) ? new Function(fs.readFileSync(file, 'utf8') + '\nreturn bandBalance;')() : {};
    const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length % 2 ? s[s.length >> 1] : (s[s.length/2 - 1] + s[s.length/2])/2; };
    const table = {}, by = {};
    for (const r of rows)
        Number.isFinite(r.db) && targets[r.style] && targets[r.style][r.k] !== undefined && ((by[r.style + '|' + r.k + '|' + r.type] = by[r.style + '|' + r.k + '|' + r.type] || []).push(r.db));
    for (const style in old) table[style] = JSON.parse(JSON.stringify(old[style]));
    for (const key of Object.keys(by).sort())
    {
        const [style, k, type] = key.split('|'), want = leadLufs[style] + targets[style][k], was = old[style]?.[k]?.[type] ?? 1, now = med(by[key]);
        const gain = Math.max(.15, Math.min(12, was*10**((want - now)/20)));
        ((table[style] = table[style] || {})[k] = table[style][k] || {})[type] = +gain.toFixed(2);
        console.log(key.padEnd(28), 'x' + by[key].length, 'reads', now.toFixed(1), 'wants', want.toFixed(1), 'gain', was, '->', gain.toFixed(2));
    }
    fs.writeFileSync(file, `'use strict';\n\n// Gains by style, slot and voice (tools/balance-calibrate.js write; its targets are there). band.js\n// multiplies them into an instrument's vol.\nconst bandBalance =\n{\n` +
        Object.entries(table).map(([s, slots]) => `    ${s}: {\n` + Object.entries(slots).map(([k, v]) => `        ${k}: { ${Object.entries(v).map(([t, g]) => `${t}: ${g}`).join(', ')} },`).join('\n') + '\n    },').join('\n') + '\n};\n');
}
