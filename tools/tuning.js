'use strict';
// Overnight 5 (written in the design review): each pitched voice's sounding pitch against its
// target, in cents, across the range. A gauge, not a gate: an inharmonic voice (timpani, a
// bell with a non-integer ratio) reads as '!' and needs its own method. A stair-stepped wave (a
// crushed chip) can read several cents off when it is not: confirm a doubtful reading by zero
// crossings (tests/consonance.test.js, crossingHz) before believing it.
//   node tools/tuning.js [type ...]     KNOBS='[[.3,.1,.3]]' sets the knob rows
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const { loadPlayer } = require(path.join(root, 'tests/load.js'));
const P = loadPlayer(['instrumentTypes', 'instrumentInfo', 'instrumentRenderSteps', 'songValidate', 'musicRate', 'musicRegisterPack', 'musicRenderContext', 'synthHz']);
for (const p of ['piano-upright', 'strings', 'timpani', 'horn'])
{
    const f = path.join(root, 'packs', p + '.mgpk');
    fs.existsSync(f) && P.musicRegisterPack(fs.readFileSync(f));
}
const ctx = P.musicRenderContext();
const rate = P.musicRate;

// the fundamental: tests/pitch.js (shared with the tests)
const { measureF0 } = require(path.join(root, 'tests/pitch.js'));
const f0Of = (s, from, to, expect) => measureF0(s, rate, from, to, expect);

const run = gen => { let r; do r = gen.next(); while (!r.done); return r.value; };
const types = process.argv.slice(2).length ? process.argv.slice(2) :
    ['pluck', 'bell', 'slead', 'brass', 'spad', 'strings', 'keys', 'sub', 'sbass', 'chip', 'reese', 'piano', 'mpiano', 'orchstrings', 'horn', 'timpani'];
const pitches = [-24, -17, -12, -5, 0, 4, 7, 12, 16, 19, 24, 28, 31, 36];
for (const type of types)
{
    if (!P.instrumentTypes[type]) { console.log(type, 'missing'); continue; }
    for (const knobs of (process.env.KNOBS ? JSON.parse(process.env.KNOBS) : [[.2, .5, .3], [.5, .5, .5], [.8, .5, .8]]))
    {
        const inst = P.songValidate({ v: 1, instruments: [{ type, knobs, voiceRev: 2 }], patterns: [{ inst: 0 }], sections: [{ bars: 1 }] }).instruments[0];
        const row = [];
        for (const pitch of pitches)
            for (const vel of [3])
            {
                const s = run(P.instrumentRenderSteps(inst, pitch, 1.2, vel, ctx));
                const hz = P.synthHz(pitch);
                // a steady window after the attack: 0.15 s .. 0.75 s (or what the note has)
                const m = f0Of(s, .15*rate, Math.min(s.length, .75*rate), hz);
                row.push(isNaN(m.hz) ? '   --' : ((1200*Math.log2(m.hz/hz)).toFixed(0) + (m.edge ? '!' : m.conf < .8 ? '?' : '')).padStart(5));
            }
        console.log(type.padEnd(12), knobs.join(','.padEnd(1)).padEnd(12), row.join(' '));
    }
}
console.log('pitches (semitones from A3):'.padEnd(25), pitches.map(p => String(p).padStart(5)).join(' '));
console.log('! = at the search edge (off by 100 cents or more, or unpitched); ? = weak periodicity');
