'use strict';

// The draft library realized as readable text, for review by an agent that did not write it
// (plan §3.3 D.3). Progressions spelled in C major / A minor / D dorian; each cell realized
// over the first two bars of each progression of its modes; accompaniments and basses over
// the tonic chord.
//   node tools/library-print.js > renders/pass-3/library-review.txt
const fs = require('fs'), path = require('path');
const { playerFiles } = require('../tests/load.js');
const { realize } = require('../tests/library.test.js');

const files = [...playerFiles.map(f => `src/player/${f}.js`), 'src/generator/tables.js', 'src/generator/harmony.js',
    'src/generator/library/piano-lyrical.js', 'src/generator/library/synthwave-outrun.js'].map(f => path.join(__dirname, '..', f)).filter(fs.existsSync);
const L = new Function(files.map(f => fs.readFileSync(f, 'utf8')).join('\n') +
    '\nreturn { harmonyParse, harmonyRealize, harmonyPitch, musicScales, libraryPianoLyrical, librarySynthwaveOutrun };')();

const tonics = { major: [0, 'C', 0], minor: [9, 'A', 5], dorian: [2, 'D', 1] }, names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const name = (mode, semis) => names[((tonics[mode][0] + semis)%12 + 12)%12] + (4 + Math.floor((tonics[mode][0] + semis)/12));
// a chord spelled by letter (its tones are scale degrees with accidentals: harmony.js)
const spell = (mode, numeral) => L.harmonyRealize(L.harmonyParse(numeral, L.musicScales[mode]), L.musicScales[mode]).map(([d, acc]) =>
{
    const scale = L.musicScales[mode], letter = 'CDEFGAB'[((tonics[mode][2] + d)%7 + 7)%7], natural = [0, 2, 4, 5, 7, 9, 11]['CDEFGAB'.indexOf(letter)];
    const off = (((tonics[mode][0] + L.harmonyPitch(scale, [d, acc]) - natural)%12 + 18)%12) - 6;
    return letter + (off > 0 ? '#'.repeat(off) : 'b'.repeat(-off));
}).join(' ');

const out = [];
for (const lib of [L.libraryPianoLyrical, L.librarySynthwaveOutrun])
{
    out.push(`######## ${lib.id} — ${lib.family}  (${lib.tempo.join('-')} bpm, ${lib.meter}/4, modes ${lib.modes.join('/')})`, '');
    out.push('NOTATION: cells are 2 bars of sixteenths: "beat.16th Name:len" (len in 16ths). "r" = rest. Chord tones in [brackets].', '');
    for (const p of lib.progressions)
        for (const mode of p.modes)
            out.push(`PROGRESSION ${p.id} r${p.rev} (${p.role}) in ${tonics[mode][1]} ${mode}: ` + p.chords.map(c => `${c}[${spell(mode, c)}]`).join(' ') +
                `\n   cadences: ` + Object.entries(p.cadences).map(([k, v]) => `${k} ${v.map(c => `${c}[${spell(mode, c)}]`).join(' ')}`).join(' | '));
    out.push('');
    for (const c of lib.cells)
    {
        out.push(`CELL ${c.id} r${c.rev} (${c.role})${c.status && c.status != 'draft' ? ' [' + c.status + ']' : ''}, register ${c.register.join('..')} semitones above the tonic`);
        // over each progression's first two bars, and over each of its cadences (the last two)
        for (const p of lib.progressions.filter(p => p.status != 'rejected'))
            for (const mode of p.modes)
                for (const [label, chords] of [['bars 1-2', p.chords], ...Object.entries(p.cadences).map(([k, v]) => [k + ' cadence', v])])
                {
                    const pitches = realize(c, chords, L.musicScales[mode]);
                    let k = 0;
                    const tokens = c.notes.map(([s, kind, , len]) => `${Math.floor(s/4) + 1}.${s%4 + 1} ${kind == 'r' ? 'r' : name(mode, pitches[k++])}:${len}`);
                    out.push(`   over ${p.id} ${label} (${chords[0]} ${chords[1]}) in ${tonics[mode][1]} ${mode}: ${tokens.join('  ')}`);
                }
    }
    out.push('');
    for (const a of lib.accompaniments)
        out.push(`ACCOMPANIMENT ${a.id} r${a.rev} (${a.density}), over I in C (chord-tone index: -4 root an octave down): ` + a.notes.map(([s, v, len, vel]) => `${Math.floor(s/4) + 1}.${s%4 + 1} ct${v}:${len}@${vel}`).join('  '));
    for (const b of lib.basses || [])
        out.push(`BASS ${b.id} r${b.rev}: ` + b.notes.map(([s, v, len]) => `${s}:ct${v}:${len}`).join(' '));
    for (const g of lib.grooves || [])
        out.push(`GROOVE ${g.id} r${g.rev} ${g.name}:\n   kick  ${g.kick}\n   snare ${g.snare}\n   hat   ${g.hat}\n   fill: kick ${g.fill.kick} snare ${g.fill.snare} hat ${g.fill.hat}`);
    out.push('');
}
console.log(out.join('\n'));
