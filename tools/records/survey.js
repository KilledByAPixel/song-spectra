'use strict';
// what each style has to make albums from: its sets of sounds, tunes, chords, forms, tempos, keys, endings
const { loadAll, seeded } = require('../../tests/load.js'), g = loadAll(['musicStyles', 'studioLibrary', 'musicKeyName', 'musicBuild', 'songLayout', 'songValidate', 'musicRate']);
const count = l => Object.entries(l.reduce((o, x) => (o[x] = (o[x] || 0) + 1, o), {})).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + ':' + n).join(' ');
for (const [key, st] of Object.entries(g.musicStyles))
{
    const lib = g.studioLibrary[key], rng = seeded(7), pool = Array.from({ length: 300 }, () => st.draw({}, rng)), q = f => { const l = pool.map(f).sort((a, b) => a - b); return [l[0], l[75], l[150], l[225], l[299]].join(' '); };
    console.log(`\n== ${key} (${st.name}); fade ${lib.fade} hands ${lib.hands} endings ${lib.endings}`);
    console.log('palettes', lib.palettes.map(p => p.name).join(' | '));
    console.log('bpm quartiles', q(d => d.bpm), '| scales', count(pool.map(d => d.scale)), '| keys', count(pool.map(d => g.musicKeyName(d.key))));
    console.log('strategies', count(lib.hooks.map(h => h.strategy)), 'of', lib.hooks.length, '| loops', lib.loops.length, '| sEnd', count(pool.map(d => String(d.sEnd))));
    const songs = pool.slice(0, 24).map(d => [d, g.musicBuild(st, d, {})]);
    const sec = songs.map(([d, s]) => { const l = g.songLayout(g.songValidate(s)); return { n: l.notes.length/(l.length/g.musicRate), s: l.length/g.musicRate, form: d.sForm, secs: s.sections.map(x => x.name + x.bars).join(' ') }; });
    console.log('seconds', sec.map(x => x.s.toFixed(0)).sort((a, b) => a - b).join(' '), '| notes a second', sec.map(x => x.n.toFixed(1)).sort((a, b) => a - b).join(' '));
    for (const f of [...new Set(sec.map(x => x.form))]) console.log('   form', f, '|', sec.find(x => x.form == f).secs);
}
