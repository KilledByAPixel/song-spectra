'use strict';

// The draft library (src/generator/library/, Pass 3 Run B groundwork): every entry is well
// formed and realizes cleanly against harmony.js in each mode it claims. Not wired into any
// style, so loaded here directly.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { playerFiles } = require('./load.js');

const files = [...playerFiles.map(f => `src/player/${f}.js`), 'src/generator/tables.js', 'src/generator/harmony.js',
    'src/generator/library/piano-lyrical.js', 'src/generator/library/synthwave-outrun.js'].map(f => path.join(__dirname, '..', f)).filter(fs.existsSync);
const L = new Function(files.map(f => fs.readFileSync(f, 'utf8')).join('\n') +
    '\nreturn { harmonyParse, harmonyRealize, harmonyPitch, musicScales, libraryPianoLyrical, librarySynthwaveOutrun };')();
const libraries = [L.libraryPianoLyrical, L.librarySynthwaveOutrun];

// a cell over a chord sequence (a chord a bar): its notes' semitones from the tonic
function realize(cell, chords, scale)
{
    const out = [];
    let last = null, lastDegree = null;
    cell.notes.forEach((n, k) =>
    {
        const [step, kind, value] = n, chord = L.harmonyParse(chords[Math.floor(step/(4*(cell.meter || 4)))%chords.length], scale);
        const tones = L.harmonyRealize({ ...chord, bass: 0 }, scale).map(t => L.harmonyPitch(scale, t));
        const chordTone = v => { const k4 = ((v%4) + 4)%4, oct = Math.floor(v/4); return (k4 < 3 ? tones[k4] : tones[3] ?? tones[0] + 12) + 12*oct; };
        let pitch = null;
        if (kind == 'c')
            pitch = chordTone(value);
        else if (kind == 's')
        {
            assert.ok(last != null, `${cell.id}: a step with nothing before it`);
            // the nearest scale degree to the last note, moved by value degrees
            const n7 = scale.length, deg = lastDegree + value;
            pitch = scale[(deg%n7 + n7)%n7] + 12*Math.floor(deg/n7);
        }
        else if (kind == 'a')
        {
            const next = cell.notes[k + 1];
            assert.ok(next && next[1] == 'c', `${cell.id}: an approach not followed by a chord tone`);
            const nextChord = L.harmonyParse(chords[Math.floor(next[0]/(4*(cell.meter || 4)))%chords.length], scale);
            const nt = L.harmonyRealize({ ...nextChord, bass: 0 }, scale).map(t => L.harmonyPitch(scale, t));
            const k4 = ((next[2]%4) + 4)%4;
            pitch = (k4 < 3 ? nt[k4] : nt[3] ?? nt[0] + 12) + 12*Math.floor(next[2]/4) + value;
        }
        if (pitch != null)
        {
            out.push(pitch);
            last = pitch;
            // the scale degree at or just below the pitch, for the next step
            let best = 0;
            for (let d = -14; d <= 28; ++d) { const s = scale[(d%7 + 7)%7] + 12*Math.floor(d/7); s <= pitch && (best = d); }
            lastDegree = best;
        }
    });
    return out;
}

for (const lib of libraries)
{
    test(`${lib.id}: entries are well formed, with ids, revisions and provenance`, () =>
    {
        assert.ok(lib.id && lib.rev >= 1 && lib.provenance && lib.status == 'draft');
        // a rejected entry says why; a revised one keeps its history
        for (const e of ['progressions', 'cells', 'accompaniments', 'basses', 'grooves'].flatMap(g => lib[g] || []))
        {
            e.status == 'rejected' && assert.ok(e.reason, e.id);
            e.rev > 1 && assert.ok(e.history && e.history.length == e.rev - 1, e.id);
        }
        const ids = new Set;
        for (const group of ['progressions', 'cells', 'accompaniments', 'basses', 'grooves'])
            for (const e of lib[group] || [])
            {
                assert.ok(e.id && e.rev >= 1 && !ids.has(e.id), e.id);
                ids.add(e.id);
            }
        for (const c of lib.cells)
        {
            assert.ok(['statement', 'answer', 'climax', 'build', 'cadence'].includes(c.role), c.id);
            assert.ok(c.notes.every(([s, kind, , len]) => s >= 0 && s < 32 && len > 0 && s + len <= 32 && 'csar'.includes(kind)), c.id);
            assert.ok(c.notes.every((n, k) => !k || n[0] >= c.notes[k - 1][0]), c.id + ' in order');
        }
        for (const b of lib.basses || [])
            assert.ok(b.notes.every(([s, , len]) => s >= 0 && s + len <= 16), b.id);
        for (const g of lib.grooves || [])
            for (const row of [g.kick, g.snare, g.hat, g.fill.kick, g.fill.snare, g.fill.hat])
                assert.match(row, /^[.xX]{16}$/, g.id);
    });

    test(`${lib.id}: every progression and cadence reads in each mode it claims`, () =>
    {
        for (const p of lib.progressions)
        {
            assert.strictEqual(p.chords.length, 8, p.id);
            for (const mode of p.modes)
            {
                assert.ok(lib.modes.includes(mode), p.id + ' ' + mode);
                for (const n of [...p.chords, ...Object.values(p.cadences).flat()])
                    L.harmonyParse(n, L.musicScales[mode]);
            }
            // closed comes home; open ends on a dominant-ish chord; deceptive avoids home
            assert.match(p.cadences.closed[1], /^(I|i)$/, p.id);
            assert.doesNotMatch(p.cadences.open[1], /^(I|i)$/, p.id);
            assert.doesNotMatch(p.cadences.deceptive[1], /^(I|i)$/, p.id);
        }
    });

    test(`${lib.id}: every cell realizes over every progression of its modes, within two octaves`, () =>
    {
        for (const c of lib.cells)
            for (const p of lib.progressions)
                for (const mode of p.modes)
                    for (let at = 0; at < 8; at += 2)
                    {
                        const pitches = realize(c, p.chords.slice(at).concat(p.chords), L.musicScales[mode]);
                        assert.ok(pitches.length && pitches.every(Number.isFinite), `${c.id} over ${p.id}`);
                        assert.ok(Math.max(...pitches) - Math.min(...pitches) <= 24, `${c.id} over ${p.id} ${mode}: ${pitches}`);
                    }
    });
}

module.exports = { realize };

// the public-domain skeletons (library/piano-pd.js, generated by tools/pd-library.js): every cell
// realizes over the progressions of its mode, every progression reads, every pattern's chord
// tones are in range, and every entry names its source piece
test('piano-pd: every skeleton realizes, and names its source', () =>
{
    const pdFile = path.join(__dirname, '../src/generator/library/piano-pd.js');
    const PD = new Function(fs.readFileSync(pdFile, 'utf8') + '\nreturn libraryPianoPD;')();
    for (const p of PD.progressions)
    {
        assert.strictEqual(p.chords.length, 8, p.id);
        p.chords.forEach(n => L.harmonyParse(n, L.musicScales[p.modes[0]]));
        assert.ok(p.source.mutopia && p.source.composer, p.id);
    }
    for (const c of PD.cells)
    {
        assert.ok(c.source.mutopia, c.id);
        const progs = PD.progressions.filter(p => p.modes[0] == c.modes[0]).slice(0, 12);
        for (const p of progs)
        {
            const pitches = realize(c, p.chords, L.musicScales[c.modes[0]]);
            assert.ok(pitches.length && pitches.every(Number.isFinite), `${c.id} over ${p.id}`);
        }
    }
    for (const a of PD.accompaniments)
    {
        assert.ok(a.source.mutopia, a.id);
        assert.ok(a.notes.every(([s, v, len]) => s >= 0 && s < 4*(a.meter || 4) && len > 0 && v >= -8 && v <= 12), a.id);
    }
});

// the plan's gate (overnight 2): every public-domain cell as the writer places it (composeCell,
// at the melody's home and window) over every progression of its mode: a first bar that sounds,
// and no leap wider than an octave
test('piano-pd: every cell, placed by composeCell, sounds in bar 1 and leaps at most an octave', () =>
{
    const C = new Function([...playerFiles.map(f => `src/player/${f}.js`), 'src/generator/tables.js', 'src/generator/harmony.js', 'src/generator/compose.js', 'src/generator/library/piano-pd.js', 'src/generator/library/piano-lyrical.js']
        .map(f => path.join(__dirname, '..', f)).filter(fs.existsSync).map(f => fs.readFileSync(f, 'utf8')).join('\n') +
        '\nreturn { composeCell, composeChord, composeNearest, musicScales, libraryPianoPD, libraryPianoLyrical };')();
    const progressions = [...C.libraryPianoPD.progressions, ...C.libraryPianoLyrical.progressions.filter(p => p.status != 'rejected')];
    for (const c of C.libraryPianoPD.cells)
    {
        const bar = 4*(c.meter || 4), mode = c.modes[0], scale = C.musicScales[mode];
        for (const p of progressions.filter(p => p.modes.includes(mode)))
        {
            const chordAt = step => C.composeChord(p.chords[Math.min(p.chords.length - 1, Math.floor(step/bar))], scale);
            const notes = C.composeCell(c, chordAt, scale, C.composeNearest(0, 7), [4, 31], 12);
            assert.ok(notes.some(n => n.step < bar), `${c.id}: silent bar 1`);
            for (let k = 1; k < notes.length; ++k)
                assert.ok(Math.abs(notes[k].pitch - notes[k - 1].pitch) <= 12, `${c.id} over ${p.id}: ${notes.map(n => n.pitch)}`);
        }
    }
});

// the plan's spelling gate (overnight 2, the modes): a chord written without an accidental or a
// secondary is the mode's own, every tone in its scale (dorian's VI is no B D# F#), but for the
// conventions the library uses: V and V7 in minor (the raised leading tone), iv in major (borrowed)
test('piano-lyrical: every unmarked chord of a progression is spelled in its own mode', () =>
{
    const allowed = { minor: ['V', 'V7'], major: ['iv'] };
    for (const p of L.libraryPianoLyrical.progressions)
        for (const mode of p.modes)
            for (const n of [...p.chords, ...Object.values(p.cadences).flat()])
            {
                if (/^[b#]|\//.test(n) || (allowed[mode] || []).includes(n))
                    continue;
                const tones = L.harmonyRealize(L.harmonyParse(n, L.musicScales[mode]), L.musicScales[mode]);
                assert.ok(tones.every(([, acc]) => !acc), `${p.id} ${mode}: ${n} has an accidental`);
            }
});
