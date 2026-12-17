'use strict';
// Overnight 3: tone sheets for the changed and new pitched voices, for listening: each voice
// plays the same short phrase (a minor triad up, a held note, a fifth below) at three knob
// settings (low, middle, high of its range here), soft then hard.
//   node tools/tone-sheet.js     writes renders/overnight-3/tones/<type>.wav
const fs = require('fs'), path = require('path');
const { loadAll } = require('../tests/load.js');
const P = loadAll(['musicBake', 'musicRate']);
const { wavBytes } = require('../src/wav.js');
const out = path.join(__dirname, '../renders/overnight-3/tones');
fs.mkdirSync(out, { recursive: true });
const voices = { slead: 0, brass: 0, strings: -1, reese: -2, chip: 0, riser: 0 };
for (const [type, octave] of Object.entries(voices))
{
    const parts = [];
    for (const k of [.15, .5, .85])
        for (const vel of [.45, 1])
        {
            const notes = type == 'riser' ? [[0, 0, 16, vel]] : [[0, 0, 2, vel], [2, 2, 2, vel], [4, 4, 4, vel], [8, 7, 6, vel], [14, -3, 2, vel]];
            const b = P.musicBake({ v: 1, bpm: 110, key: 0, scale: [0, 2, 3, 5, 7, 8, 10], master: { drive: 0, mixRev: 2 },
                instruments: [{ type, knobs: [k, k, k], voiceRev: 2, octave, reverb: .2 }], patterns: [{ inst: 0, notes }], sections: [{ bars: 1, patterns: [0] }] }, { ending: true });
            parts.push(b.samples[0].map(x => x*.8), new Float32Array(Math.round(.3*P.musicRate)));
        }
    const mono = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) mono.set(p, at), at += p.length;
    fs.writeFileSync(path.join(out, type + '.wav'), wavBytes([mono, mono]));
    console.log(type, (mono.length/P.musicRate).toFixed(1) + ' s');
}
