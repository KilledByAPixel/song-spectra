'use strict';

// Overnight 5, task 1: the pre-reference catalogue. Every two-bar drum pattern and two-bar riff
// the generator writes for seeds 1001-1040 in every style, as hashed keys, committed before any
// reference data was downloaded: proof of what we wrote ourselves, and the copy check's
// exemption list (tools/copy-check.js).
//   node tools/catalogue.js      writes docs/reference/pre-reference-catalogue.json
// KEYS (frozen with this file):
//   drums: a two-bar window at a bar line, every drum note in it as [step in the window, row,
//     velocity bucket (musicVelBucket)], row by the voice's type (catalogueRow), sorted
//   riff: per pitched part that is monophonic (no two notes start together), a two-bar window
//     with at least 3 notes, as [step in the window, semitones from the previous note (0 for the
//     first), length in steps]
//   key = the first 16 hex digits of SHA-256 over the cells' JSON
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execSync } = require('child_process');

const catalogueRow = type => /kick/.test(type) ? 'kick' : /snare|clap/.test(type) ? 'snare' : /hat|shaker/.test(type) ? 'hat' : 'perc';
const catalogueKey = (kind, cells) => crypto.createHash('sha256').update(kind + JSON.stringify(cells)).digest('hex').slice(0, 16);

// the windows of one validated song and its layout: { drums: [cells], riffs: [cells] }
function catalogueWindows(P, v, l)
{
    const bar = l.barSteps, span = 2*bar, drums = [], riffs = [];
    const info = v.instruments.map(i => P.instrumentInfo(i));
    const bars = Math.ceil((l.notes.reduce((m, n) => Math.max(m, n.step), 0) + 1)/bar);
    const parts = new Map;
    for (const n of l.notes)
        v.instruments[n.inst].type != 'none' && (parts.get(n.inst) || parts.set(n.inst, []).get(n.inst)).push(n);
    for (let b = 0; b + 2 <= bars; ++b)
    {
        const from = b*bar, inWindow = n => n.step >= from && n.step < from + span;
        const d = l.notes.filter(n => inWindow(n) && info[n.inst].drum && v.instruments[n.inst].type != 'none')
            .map(n => [n.step - from, catalogueRow(v.instruments[n.inst].type), P.musicVelBucket(n.vel)])
            .sort((x, y) => x[0] - y[0] || (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : x[2] - y[2]));
        d.length && drums.push(d);
        for (const [inst, notes] of parts)
        {
            if (info[inst].drum)
                continue;
            const w = notes.filter(inWindow).sort((x, y) => x.step - y.step);
            if (w.length < 3 || w.some((n, i) => i && n.step == w[i - 1].step))
                continue;
            riffs.push(w.map((n, i) => [n.step - from, i ? Math.round(n.pitch - w[i - 1].pitch) : 0, Math.max(1, Math.round(n.length/l.stepSamples))]));
        }
    }
    return { drums, riffs };
}

if (require.main === module)
{
    const root = path.join(__dirname, '..');
    const { loadAll, seeded } = require(path.join(root, 'tests/load.js'));
    const P = loadAll(['generate', 'songValidate', 'songLayout', 'instrumentInfo', 'musicVelBucket']);
    const styles = ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'techno', 'piano', 'house', 'jazzhop'];
    const drums = new Set, riffs = new Set;
    for (const style of styles)
        for (let k = 0; k < 40; ++k)
        {
            const v = P.songValidate(P.generate(style, {}, seeded(1001 + k))), w = catalogueWindows(P, v, P.songLayout(v));
            w.drums.forEach(c => drums.add(catalogueKey('drums', c)));
            w.riffs.forEach(c => riffs.add(catalogueKey('riff', c)));
        }
    const out = { commit: execSync('git rev-parse HEAD', { cwd: root }).toString().trim(), seeds: '1001-1040', styles,
        note: 'written before any reference data was downloaded (overnight 5, task 1)', drums: [...drums].sort(), riffs: [...riffs].sort() };
    fs.mkdirSync(path.join(root, 'docs/reference'), { recursive: true });
    fs.writeFileSync(path.join(root, 'docs/reference/pre-reference-catalogue.json'), JSON.stringify(out, null, 0) + '\n');
    console.log(`catalogue at ${out.commit.slice(0, 7)}: ${drums.size} drum patterns, ${riffs.size} riffs`);
}

module.exports = { catalogueKey, catalogueRow, catalogueWindows };
