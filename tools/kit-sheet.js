'use strict';
// Overnight 3: a kit sheet per kit, for listening: each voice at three knob settings (the
// kit's low, middle and high corner of its ranges), soft then hard, then a two-bar groove
// at 120 bpm (kick, snare, closed hats on eighths, an open hat on the off-beat, choked).
//   node tools/kit-sheet.js        writes renders/overnight-3/kits/<kit>.wav
const fs = require('fs'), path = require('path');
const { loadAll } = require('../tests/load.js');
const P = loadAll(['instrumentRender', 'songValidate', 'musicBake', 'musicRate', 'bandKits']);
const { wavBytes } = require('../src/wav.js');
const out = path.join(__dirname, '../renders/overnight-3/kits');
fs.mkdirSync(out, { recursive: true });
const R = P.musicRate, gap = Math.round(.45*R);
for (let [name, kit] of Object.entries(P.bandKits))
{
    const parts = [];
    kit = { hat: { type: 'ahat', knobs: [[.02, .14], [.45, .7], [.5, .7]] }, ...kit }; // (a kit without hats: a plain one)
    for (const slot of ['kick', 'snare', 'hat', 'perc'].filter(s => kit[s]))
        for (const at of [0, .5, 1])
            for (const vel of [1, 3])
            {
                const knobs = kit[slot].knobs.map(([lo, hi]) => lo + (hi - lo)*at);
                const inst = P.songValidate({ v: 1, instruments: [{ type: kit[slot].type, knobs, voiceRev: 2 }], patterns: [{ inst: 0 }], sections: [{ bars: 1 }] }).instruments[0];
                const s = P.instrumentRender(inst, 0, .25, vel);
                parts.push(s.map(x => x*(vel == 1 ? .45 : .9)), new Float32Array(gap));
            }
    const mid = slot => kit[slot].knobs.map(([lo, hi]) => (lo + hi)/2);
    const groove = P.musicBake({ v: 1, bpm: 120, master: { drive: 0, mixRev: 2 },
        instruments: [{ type: kit.kick.type, knobs: mid('kick'), voiceRev: 2 }, { type: kit.snare.type, knobs: mid('snare'), voiceRev: 2 },
            { type: 'ahat', knobs: mid('hat'), voiceRev: 2, chokeGroup: 1, vol: .7 }, { type: 'ahat', knobs: [.62, mid('hat')[1], .55], voiceRev: 2, chokeGroup: 1, vol: .6 }],
        patterns: [{ inst: 0, notes: [[0], [7, 0, 1, .7], [8], [10, 0, 1, .6]] }, { inst: 1, notes: [[4], [12], [15, 0, 1, .4]] },
            { inst: 2, notes: [[0, 0, 1, .8], [4, 0, 1, .5], [8, 0, 1, .8], [12, 0, 1, .5], [14, 0, 1, .4]] }, { inst: 3, notes: [[2], [6], [10]] }],
        sections: [{ bars: 2, patterns: [0, 1, 2, 3] }], order: [0] }, { ending: true });
    parts.push(groove.samples[0].map(x => x*.9));
    const mono = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) mono.set(p, at), at += p.length;
    fs.writeFileSync(path.join(out, name + '.wav'), wavBytes([mono, mono]));
    console.log(name, (mono.length/R).toFixed(1) + ' s');
}
