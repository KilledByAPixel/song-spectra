'use strict';

// Skeletons as readable text, for review by an agent that did not make them: the public-domain
// candidates (tools/.cache/pd-piano/candidates.json, from tools/pd-library.js --candidates) and
// any authored progression marked unreviewed in library/piano-lyrical.js. Progressions spelled in
// C major / A minor; each cell realized over the first two bars of three progressions of its mode
// (cells are 2 bars of the cell's metre: 16 sixteenths a bar in 4/4, 12 in 3/4); each left-hand
// pattern as step:chordTone:length.
//   node tools/pd-print.js harmony > file      progressions and patterns
//   node tools/pd-print.js cells > file        cells
const fs = require('fs'), path = require('path');
const { playerFiles } = require('../tests/load.js');
const { realize } = require('../tests/library.test.js');
const L = new Function([...playerFiles.map(f => `src/player/${f}.js`), 'src/generator/tables.js', 'src/generator/harmony.js', 'src/generator/compose.js', 'src/generator/library/piano-lyrical.js']
    .map(f => path.join(__dirname, '..', f)).filter(fs.existsSync).map(f => fs.readFileSync(f, 'utf8')).join('\n') +
    '\nreturn { harmonyParse, harmonyRealize, harmonyPitch, musicScales, libraryPianoLyrical, composeCell, composeChord, composeNearest };')();
const C = JSON.parse(fs.readFileSync(path.join(__dirname, '.cache/pd-piano/candidates.json'), 'utf8'));
// --only a,b,c: print just these entries (a re-review); the cells' progressions stay the full set
const only = process.argv.includes('--only') ? new Set(process.argv[process.argv.indexOf('--only') + 1].split(',')) : null, shown = x => !only || only.has(x.id);
const authored = L.libraryPianoLyrical.progressions.filter(p => p.status == 'unreviewed' || p.since == 2);
// authored cells and left hands that joined later (since 2): a cell shown in major and in minor
const authoredCells = L.libraryPianoLyrical.cells.filter(c => c.since == 2).flatMap(c => ['major', 'minor'].map(m => ({ ...c, modes: [m] })));
const authoredLeft = L.libraryPianoLyrical.accompaniments.filter(a => a.since == 2);
const tonics = { major: [0, 'C', 0], minor: [9, 'A', 5], dorian: [2, 'D', 1], mixolydian: [7, 'G', 4] }, names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const name = (mode, s) => names[((tonics[mode][0] + s)%12 + 12)%12] + (4 + Math.floor((tonics[mode][0] + s)/12));
const spell = (mode, numeral) => L.harmonyRealize(L.harmonyParse(numeral, L.musicScales[mode]), L.musicScales[mode]).map(([d, acc]) =>
{
    const letter = 'CDEFGAB'[((tonics[mode][2] + d)%7 + 7)%7], natural = [0, 2, 4, 5, 7, 9, 11]['CDEFGAB'.indexOf(letter)];
    const off = (((tonics[mode][0] + L.harmonyPitch(L.musicScales[mode], [d, acc]) - natural)%12 + 18)%12) - 6;
    return letter + (off > 0 ? '#'.repeat(off) : 'b'.repeat(-off));
}).join(' ');
const src = s => s ? `${s.composer}, ${s.title}, bar ${s.bar} (Mutopia ${s.mutopia})` : 'authored';
const out = [], part = process.argv[2] || 'harmony';
if (part == 'harmony')
{
    out.push('#### PROGRESSIONS (8 bars, a chord a bar; harmonic rhythm is per bar in any metre)', '');
    for (const p of [...C.progressions, ...authored].filter(shown))
    {
        const m = p.modes[0];
        out.push(`${p.id} [${p.role}${p.cadence ? ', ' + p.cadence : ''}${p.meter ? ', from ' + p.meter + '/4' : ''}] in ${tonics[m][1]} ${m}: ${p.chords.map(c => `${c}[${spell(m, c)}]`).join(' ')}` +
            (p.cadences ? `   cadences: ${Object.entries(p.cadences).map(([k, v]) => k + ' ' + v.join('-')).join(' | ')}` : '') + `   <- ${src(p.source)}`);
    }
    out.push('', '#### LEFT-HAND PATTERNS (one bar: step:chordTone:length; 16 steps a bar in 4/4, 12 in 3/4; -4 = the bass root, 0..3 root/third/fifth/seventh an octave above it, +4 per octave)', '');
    for (const a of [...C.accompaniments, ...authoredLeft].filter(shown))
        out.push(`${a.id} [${a.meter}/4, ${a.density}]: ${a.notes.map(([s, v, len]) => `${s}:${v}:${len}`).join(' ')}   <- ${src(a.source)}`);
}
else
{
    out.push('#### CELLS (2 bars, "bar:beat.sixteenth Name:length"; realized over three progressions of the cell\'s mode)', '');
    const progs = mode => [...C.progressions, ...authored].filter(p => p.modes[0] == mode && p.chords[0] != p.chords[1]);
    for (const c of [...C.cells, ...authoredCells].filter(shown))
    {
        const m = c.modes[0], list = progs(m);
        out.push(`${c.id} [${c.meter}/4, ${c.role}${c.source ? '' : ', ' + m}]   <- ${src(c.source)}`);
        for (const p of [list[0], list[Math.floor(list.length/2)], list[list.length - 1]].filter(Boolean))
        {
            // as the writer places it (composeCell) for a song in C major / A minor: the melody's
            // home, window and centre of piano.js pianoBuildLyrical (here in semitones from the tonic)
            const kk = m == 'major' ? 3 : 0, bar = 4*(c.meter || 4), scale = L.musicScales[m];
            const placed = L.composeCell(c, s => L.composeChord(p.chords[Math.min(7, Math.floor(s/bar))], scale), scale, L.composeNearest(0, 7 - kk), [4 - kk, 31 - kk], 12 - kk);
            const pitches = placed.map(x => x.pitch - (m == 'major' ? 0 : 12)); // (name() counts the minor tonic from A4; the song's is A3)
            let k = 0;
            out.push(`   over ${p.chords[0]} ${p.chords[1]} (${p.id}): ` + c.notes.map(([s, kind, , len]) => `${Math.floor(s/(c.meter*4)) + 1}:${Math.floor(s%(c.meter*4)/4) + 1}.${s%4 + 1} ${kind == 'r' ? 'r' : name(m, pitches[k++])}:${len}`).join('  '));
        }
    }
}
console.log(out.join('\n'));
