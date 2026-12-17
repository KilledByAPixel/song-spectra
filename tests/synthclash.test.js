'use strict';

// overnight 10, Q4 (the user: Synthwave "dissonant"): measured per part, the lead rubbed most (3.2% of
// its time a semitone against another part), mostly an off-beat eighth a semitone from a held chord
// tone, repeated bar after bar (a ninth against a minor chord's third). The lead's eighths are put
// right against the chord as its longer notes are (a passing eighth by step into a chord tone stays).
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');

test('the Synthwave lead is seldom a semitone against the chords', () =>
{
    const P = loadAll(['generate', 'songValidate', 'songLayout']);
    const pc = p => ((Math.round(p) % 12) + 12) % 12;
    let time = 0, clash = 0, worst = 0;
    for (let seed = 1001; seed <= 1030; ++seed)
    {
        const song = P.songValidate(P.generate('synthwave', {}, seeded(seed))), l = P.songLayout(song);
        const lead = l.notes.filter(n => n.inst == 5), held = l.notes.filter(n => n.inst == 6);
        let t = 0, c = 0;
        for (const b of lead)
        {
            t += b.length;
            const spans = held.filter(h => h.time < b.time + b.length && h.time + h.length > b.time && [1, 11].includes((pc(h.pitch) - pc(b.pitch) + 12) % 12))
                .map(h => [Math.max(b.time, h.time), Math.min(b.time + b.length, h.time + h.length)]).sort((x, y) => x[0] - y[0]);
            let end = b.time;
            for (const [x, y] of spans) if (y > end) c += y - Math.max(x, end), end = y;
        }
        time += t; clash += c; worst = Math.max(worst, t ? c/t : 0);
    }
    // (before: 2.64%, worst song 7.7%; after: 2.31%, 6.8%. What is left is mostly passing eighths by step
    // into a chord tone and major sevenths, kept: the melody's own motion)
    assert.ok(clash/time < .0245 && worst < .072, `lead against chords a semitone apart: ${(100*clash/time).toFixed(2)}% of its time, worst song ${(100*worst).toFixed(1)}%`);
});
