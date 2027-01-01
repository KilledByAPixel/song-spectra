'use strict';
// A chorus starts with its chords, its arp and the Pump pad fully open, at every filter setting, unless its song's own form asks for a filter there. They
// close only on the way into the next part (src/generator/studio.js studioBuild, studio-moves.js)
const test = require('node:test'), assert = require('assert'), { loadAll, seeded } = require('./load.js');
const g = loadAll(['studioLibrary', 'musicStyles', 'generate', 'arrangeLast']), parts = { chords: 6, arp: 7, pad: 10 };
const valueAt = (q, b) => { const j = q.findIndex(p => p[0] >= b); return j < 0 ? q[q.length - 1][1] : !j || q[j][0] == q[j - 1][0] ? q[j][1] : q[j - 1][1] + (q[j][1] - q[j - 1][1])*(b - q[j - 1][0])/(q[j][0] - q[j - 1][0]); };

for (const style of Object.keys(g.musicStyles))
    test(`${style}: a chorus's chords, arp and pad start fully open, and stay so until the way into the next part`, () =>
    {
        let choruses = 0;
        for (const move of [undefined, 0, 2])
            for (let seed = 1; seed <= 20; ++seed)
            {
                const song = g.generate(style, { pump: 1, ...(move === undefined ? {} : { move }) }, seeded(seed)), trace = g.arrangeLast(), form = g.studioLibrary[style].forms.find(f => f.id == trace.studio.form);
                song.sections.forEach((s, k) =>
                {
                    if (!trace[k].peak)
                        return;
                    const asked = ((form.sections[k] || [])[2] || {}).filter || {};
                    for (const [slot, i] of Object.entries(parts))
                    {
                        const curve = (s.auto || []).find(a => a.inst == i && a.param == 'cutoff');
                        if (!curve || asked[slot == 'pad' ? 'chords' : slot])
                            continue;
                        ++choruses;
                        const own = song.instruments[i].cutoff ?? 1, who = `${style} ${seed}, filter ${move ?? 'as made'}, section ${k} (${s.name}), ${slot}: ${JSON.stringify(curve.points)} of ${own}`;
                        for (const b of [0, ...curve.points.map(p => p[0]).filter(b => b < s.bars/2), s.bars/2])
                            assert(valueAt(curve.points, b) >= own - .002, who);
                    }
                });
            }
        ['synthwave', 'house', 'dnb'].includes(style) && assert(choruses > 10, `${choruses} choruses with a sweep to look at`);
    });
