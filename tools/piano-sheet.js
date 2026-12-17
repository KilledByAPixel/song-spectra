'use strict';
// Overnight 4, workstream 5: the piano sheet, for listening. One phrase (a left-hand chord
// pattern under a right-hand line, pedalled, low to high registers, soft and loud) played by:
//   pass3.wav     the revised piano's synthesized voice (Pass 3: what plays without the pack)
//   measured.wav  the measured piano (mpiano: synthesized from the CC0 upright's measurements)
//   sampled.wav   the sampled upright (packs/piano-upright.mgpk)
// Each baked by this tree's player, no reverb; then one gain per file so the three have the
// same active-span RMS (over samples above -50 dBFS), lowered together if a peak would pass
// -1 dBFS. Writes renders/overnight-4/piano/.
//   node tools/piano-sheet.js
const fs = require('fs'), path = require('path');
const { loadAll } = require('../tests/load.js');
const P = loadAll(['musicBake', 'musicRegisterPack', 'musicRate', 'musicPackRegistry']);
const { wavBytes } = require('../src/wav.js');
const out = path.join(__dirname, '../renders/overnight-4/piano');
fs.mkdirSync(out, { recursive: true });

// C major, four bars per register (low, middle, high), the loud pass then the soft; the left
// hand a broken chord, the right a line ending on a held note; the pedal down each bar
// (pitches are scale degrees, as a fixed pattern's are: 7 an octave; shift in degrees)
const phrase = (shift, vel) => ({
    left: [[0, 0, 4], [4, 2, 4], [8, 4, 4], [12, 2, 4], [16, 3, 4], [20, 5, 4], [24, 7, 4], [28, 5, 4],
        [32, 4, 4], [36, 6, 4], [40, 8, 4], [44, 6, 4], [48, 0, 16]].map(([s, p, l]) => [s, p + shift - 7, l, vel*.8]),
    right: [[0, 9, 4], [4, 8, 2], [6, 7, 2], [8, 9, 8], [16, 10, 4], [20, 12, 4], [24, 11, 8], [32, 11, 2], [34, 10, 2],
        [36, 9, 2], [38, 8, 2], [40, 7, 8], [48, 7, 16]].map(([s, p, l]) => [s, p + shift, l, vel]),
});
function song(type, pack)
{
    const parts = [[-14, .85], [0, .85], [14, .85], [0, .35]].map(([shift, vel]) => phrase(shift, vel));
    const inst = { type, knobs: [.5, .5, .5], voiceRev: 2, pedalGroup: 1, vol: 1, ...(pack ? { pack } : {}) };
    return { v: 1, bpm: 92, key: 3, scale: [0, 2, 4, 5, 7, 9, 11],
        instruments: [{ ...inst, pan: -.15 }, { ...inst, pan: .15 }],
        patterns: parts.flatMap(p => [{ inst: 0, bars: 4, fixed: true, notes: p.left, pedals: [[0, 16], [16, 32], [32, 48], [48, 64]] },
            { inst: 1, bars: 4, fixed: true, notes: p.right }]),
        sections: parts.map((p, i) => ({ bars: 4, chords: [0], patterns: [2*i, 2*i + 1] })), order: [0, 1, 2, 3],
        master: { mixRev: 3, drive: 0, reverbSize: 0, echoFeedback: 0 } };
}
const active = s => { let e = 0, n = 0; for (const ch of s) for (const x of ch) Math.abs(x) > .00316 && (e += x*x, ++n); return Math.sqrt(e/n); };
const peakOf = s => s.reduce((p, ch) => ch.reduce((q, x) => Math.max(q, Math.abs(x)), p), 0);
const takes = {};
takes.pass3 = P.musicBake(song('piano'), { ending: true }).samples;
takes.measured = P.musicBake(song('mpiano'), { ending: true }).samples;
P.musicRegisterPack(fs.readFileSync(path.join(__dirname, '../packs/piano-upright.mgpk')));
takes.sampled = P.musicBake(song('piano', 'upright'), { ending: true }).samples;
const target = Math.min(...Object.values(takes).map(active));
let gains = Object.fromEntries(Object.entries(takes).map(([k, s]) => [k, target/active(s)]));
const over = Math.max(...Object.entries(takes).map(([k, s]) => peakOf(s)*gains[k]/.891));
over > 1 && (gains = Object.fromEntries(Object.entries(gains).map(([k, g]) => [k, g/over])));
for (const [k, s] of Object.entries(takes))
{
    fs.writeFileSync(path.join(out, k + '.wav'), wavBytes(s.map(ch => ch.map(x => x*gains[k]))));
    console.log(`${k}.wav ${(s[0].length/P.musicRate).toFixed(1)} s, gain ${gains[k].toFixed(3)}`);
}
