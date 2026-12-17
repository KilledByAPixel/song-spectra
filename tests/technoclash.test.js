'use strict';

// overnight 10, Q3 (the user: Techno "sounds like random notes"): measured, most of a Techno song's
// semitone clash was its walking bass, in a phrygian scale, stepping onto the flat second at the
// bar's end under the pad's and the stabs' held root. The bass may pass a semitone against a held
// chord tone only in passing, not as a habit.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');

test('the Techno bass is seldom a semitone against the pad or the stabs', () =>
{
    const P = loadAll(['generate', 'songValidate', 'songLayout']);
    const pc = p => ((Math.round(p) % 12) + 12) % 12;
    let bassTime = 0, clash = 0, worst = 0;
    for (let seed = 1001; seed <= 1030; ++seed)
    {
        const song = P.songValidate(P.generate('techno', {}, seeded(seed))), l = P.songLayout(song);
        const bass = l.notes.filter(n => n.inst == 3), held = l.notes.filter(n => n.inst == 6 || n.inst == 9);
        let t = 0, c = 0;
        for (const b of bass)
        {
            t += b.length;
            const spans = held.filter(h => h.time < b.time + b.length && h.time + h.length > b.time && [1, 11].includes((pc(h.pitch) - pc(b.pitch) + 12) % 12))
                .map(h => [Math.max(b.time, h.time), Math.min(b.time + b.length, h.time + h.length)]).sort((x, y) => x[0] - y[0]);
            let end = b.time;
            for (const [x, y] of spans) if (y > end) c += y - Math.max(x, end), end = y;
        }
        bassTime += t; clash += c; worst = Math.max(worst, t ? c/t : 0);
    }
    const share = clash/bassTime;
    assert.ok(share < .01 && worst < .03, `bass against pad/stabs a semitone apart: ${(100*share).toFixed(1)}% of its time, worst song ${(100*worst).toFixed(1)}%`);
});
