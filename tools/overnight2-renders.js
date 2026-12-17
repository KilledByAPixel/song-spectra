'use strict';

// Overnight 2's listening renders (docs/plan-overnight-2.md, deliverables), each with its printed
// score. RULES FIXED BEFORE RENDERING: songs are generate(style, {}, seeded(seed)) for seeds from
// 1001 up, never re-drawn; each category takes the first seeds that fall in it.
//   piano-44-<seed>     8 lyrical Piano songs in 4/4, major or minor
//   waltz-<seed>        4 lyrical Piano songs in 3/4
//   modal-<seed>        4 lyrical Piano songs in dorian or mixolydian
//   synth-<seed>-v2     6 Synthwave songs as written now (writeRev 2)
//   synth-<seed>-v1     the same draws without writeRev: the writing before tonight
//                       (each pair matched in loudness: both scaled to the same RMS)
// The Piano renders use the shipped sampled upright (packs/piano-upright.mgpk). Each is the song
// once through, ringing out at its end (musicBake's ending), not the loop.
//   node tools/overnight2-renders.js          writes renders/overnight-2/ (git-ignored)
const fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('../tests/load.js');
const P = loadAll(['generate', 'repin', 'musicBake', 'musicRegisterPack']);
const { wavBytes } = require('../src/wav.js');
const { printScore } = require('./score-print.js');

const out = path.join(__dirname, '../renders/overnight-2');
fs.mkdirSync(out, { recursive: true });
P.musicRegisterPack(fs.readFileSync(path.join(__dirname, '../packs/piano-upright.mgpk')));
const manifest = [];
const rms = s => Math.sqrt(s.reduce((a, x) => a + x*x, 0)/s.length);
const write = (name, song, gain = 1) =>
{
    const baked = P.musicBake(song, { ending: true }).samples;
    const samples = gain == 1 ? baked : (Array.isArray(baked) ? baked.map(ch => ch.map(x => x*gain)) : baked.map(x => x*gain));
    fs.writeFileSync(path.join(out, name + '.wav'), wavBytes(samples));
    fs.writeFileSync(path.join(out, name + '.txt'), printScore(song));
    const d = song.edit.draws;
    manifest.push({ name, bpm: song.bpm, beats: song.beatsPerBar, scale: d.scale, plan: d.plan || null, feel: d.feel || null, intro: d.intro || null,
        form: d.form ? d.form.map(f => f.kind + f.bars).join(' ') : null, gain: +gain.toFixed(3) });
    console.log(name, song.bpm + ' bpm', song.beatsPerBar + '/4', d.scale, d.plan || '', d.feel || '');
};
const flat = samples => Array.isArray(samples) && samples[0] && samples[0].length !== undefined ? samples.flatMap(ch => Array.from(ch)) : Array.from(samples);

const wanted = { piano44: 8, waltz: 4, modal: 4 }, got = { piano44: 0, waltz: 0, modal: 0 };
for (let seed = 1001; Object.keys(wanted).some(k => got[k] < wanted[k]) && seed < 1400; ++seed)
{
    const song = P.generate('piano', {}, seeded(seed)), d = song.edit.draws;
    const kind = ['dorian', 'mixolydian'].includes(d.scale) ? 'modal' : song.beatsPerBar == 3 ? 'waltz' : 'piano44';
    if (got[kind] >= wanted[kind])
        continue;
    ++got[kind];
    write({ piano44: 'piano-44-', waltz: 'waltz-', modal: 'modal-' }[kind] + seed, song);
}
for (let seed = 1001; seed < 1007; ++seed)
{
    const now = P.generate('synthwave', {}, seeded(seed));
    const { writeRev, ...draws } = now.edit.draws;
    const before = P.repin({ ...now, edit: { ...now.edit, draws } }, now.edit.pinned);
    const a = rms(flat(P.musicBake(now, { ending: true }).samples)), b = rms(flat(P.musicBake(before, { ending: true }).samples));
    const target = Math.min(a, b);
    write(`synth-${seed}-v2`, now, a ? target/a : 1);
    write(`synth-${seed}-v1`, before, b ? target/b : 1);
}
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
