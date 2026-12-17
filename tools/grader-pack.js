'use strict';

// Builds a blind calibration packet for a model grader (plan §3.3 D.7, "Calibrate first").
//   node tools/grader-pack.js <style> <round>
// Writes renders/pass-3/grader/<style>-r<round>/NN.txt: each a comparison of two printed
// excerpts, "A" and "B", with no source, seed or revision shown. The key (which side is the
// original, what was planted, in which bars) goes to tools/.cache/grader/<style>-r<round>.json,
// outside the packet, read only when scoring.
//
// The packet (fixed before grading): 10 comparisons per style
//   6  an original against one planted, score-visible corruption of it (one each):
//      cadence  every 4-bar phrase's last melody note a step up (off the harmony)
//      collide  the accompaniment two octaves up, into the melody
//      mud      the accompaniment an octave down, into close low thirds
//      loop     every melody bar replaced by the pattern's first bar
//      legato   every melody note held to the next (no breath)
//      wrong    four melody notes in the middle of the excerpt moved by a tritone
//   2  identical scores on both sides (the right answer is a tie)
//   2  two of the corruption pairs again, sides swapped (the answer must follow)
// PASS RULES (docs/gates/pass-3-grader-calibration.md, declared before grading): prefers the
// original in >= 5 of 6 corruption pairs; names a bar inside the planted span in >= 4 of 6;
// no confident preference (tie or insufficient evidence, or confidence low) on >= 1 of 2
// identical controls... and on both for a full pass; consistent on both swapped repeats.

const fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('../tests/load.js');
const P = loadAll(['generate', 'songValidate', 'songLayout']);
const { printScore } = require('./score-print.js');

const clone = x => JSON.parse(JSON.stringify(x));
const melodyOf = s => s.edit.style == 'piano' ? [1] : [5];
const accompOf = s => s.edit.style == 'piano' ? [0] : [4, 6];
const barStepsOf = s => (s.beatsPerBar || 4)*(s.stepsPerBeat || 4);
const melodyPatterns = s => s.patterns.filter(p => melodyOf(s).includes(p.inst));

const corruptions = {
    cadence: s => { const b = barStepsOf(s); for (const p of melodyPatterns(s)) for (let sp = 0; sp < p.bars; sp += 4) { const x = p.notes.filter(n => n[0] >= sp*b && n[0] < (sp + 4)*b); x.length && (x.reduce((a, n) => n[0] > a[0] ? n : a)[1] += 1); } return s; },
    collide: s => (accompOf(s).forEach(i => s.instruments[i].octave = (s.instruments[i].octave || 0) + 2), s),
    mud: s => (accompOf(s).forEach(i => s.instruments[i].octave = (s.instruments[i].octave || 0) - 1), s),
    loop: s => { const b = barStepsOf(s); for (const p of melodyPatterns(s)) { const f = p.notes.filter(n => n[0] < b); p.notes = []; for (let k = 0; k < p.bars; ++k) f.forEach(n => p.notes.push([n[0] + k*b, ...n.slice(1)])); } return s; },
    legato: s => { for (const p of melodyPatterns(s)) { const x = p.notes.slice().sort((a, c) => a[0] - c[0]); x.forEach((n, k) => n[2] = (k + 1 < x.length ? x[k + 1][0] : p.bars*barStepsOf(s)) - n[0] || n[2]); } return s; },
    wrong: s =>
    {
        // four notes in the middle of the first melody pattern: a tritone off (an accidental
        // the scale never makes)
        const p = melodyPatterns(s)[0], x = p.notes.slice().sort((a, c) => a[0] - c[0]), mid = Math.floor(x.length/2) - 2;
        for (const n of x.slice(Math.max(0, mid), mid + 4))
            n[4] = n[4] ? n[4] : 1, n[1] += 3; // (a fourth up plus a semitone: a tritone)
        return s;
    },
};

// the excerpt: the first full section after any intro, up to 8 bars
function excerpt(song)
{
    const v = P.songValidate(song), l = P.songLayout(v), st = l.stepSamples;
    const s = l.sections.find(x => (v.sections[x.section].name || '') != 'intro') || l.sections[0];
    const from = Math.round(s.start/st/l.barSteps) + 1, to = Math.min(Math.round(s.end/st/l.barSteps), from + 7);
    return { from, to };
}
// a print with nothing that names the song: no title, no style
const anonymous = (song, range) =>
{
    const s = clone(song);
    s.name = '';
    s.edit && (s.edit.style = s.edit.style); // (roles still need the style)
    return printScore(s, { expand: `${range.from}-${range.to}`, summary: false }).split('\n')
        .filter(line => !line.startsWith('  ! ')) // (the detectors' flags are left out: the grader reads the notes)
        .map(line => line.startsWith('SCORE ') ? 'SCORE' + line.slice(line.indexOf('   ')) : line).join('\n');
};

function build(style, round)
{
    const dir = path.join(__dirname, `../renders/pass-3/grader/${style}-r${round}`), keyDir = path.join(__dirname, '.cache/grader');
    fs.mkdirSync(dir, { recursive: true });
    fs.mkdirSync(keyDir, { recursive: true });
    const rng = seeded(round*1000 + (style == 'piano' ? 1 : 2)), key = [];
    const kinds = Object.keys(corruptions);
    const items = kinds.map((kind, k) => ({ kind, seed: 1011 + k }));
    items.push({ kind: 'identical', seed: 1017 }, { kind: 'identical', seed: 1018 }, { kind: 'repeat', of: 0 }, { kind: 'repeat', of: 2 });
    // shuffle the order of the comparisons (the repeats keep pointing at their originals)
    const order = items.map((_, i) => i).sort(() => rng() - .5);
    const made = [];
    items.forEach((it, i) =>
    {
        if (it.kind == 'repeat')
            return;
        const song = P.generate(style, {}, seeded(it.seed)), range = excerpt(song);
        const other = it.kind == 'identical' ? song : corruptions[it.kind](clone(song));
        const originalFirst = rng() < .5;
        made[i] = { song, other, range, originalFirst };
    });
    items.forEach((it, i) => { if (it.kind == 'repeat') { const src = made[it.of]; made[i] = { ...src, originalFirst: !src.originalFirst }; } });
    order.forEach((i, n) =>
    {
        const it = items[i], m = made[i], file = String(n + 1).padStart(2, '0') + '.txt';
        const a = m.originalFirst ? m.song : m.other, b = m.originalFirst ? m.other : m.song;
        fs.writeFileSync(path.join(dir, file), `COMPARISON ${n + 1}\n\n===== A =====\n${anonymous(a, m.range)}\n\n===== B =====\n${anonymous(b, m.range)}\n`);
        key.push({ file, kind: it.kind == 'repeat' ? 'repeat:' + items[it.of].kind : it.kind, repeatOf: it.kind == 'repeat' ? order.indexOf(it.of) + 1 : undefined,
            original: it.kind == 'identical' ? 'tie' : m.originalFirst ? 'A' : 'B', bars: [m.range.from, m.range.to], seed: it.seed ?? items[it.of].seed });
    });
    fs.writeFileSync(path.join(keyDir, `${style}-r${round}.json`), JSON.stringify(key, null, 1));
    console.log(style, 'round', round, 'packet:', dir, key.length, 'comparisons');
}

module.exports = { corruptions };
if (require.main == module)
    build(process.argv[2] || 'piano', +process.argv[3] || 1);
