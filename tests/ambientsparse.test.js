'use strict';

// overnight 10, Q5 (the user: Ambient "is still a little bit too busy"): at most 3 melodic lines sound
// in an Ambient section, and the melodic notes a bar fall by a quarter or more (before the night:
// a median of 6 a bar over seeds 1-40, the baseline tree, overnight-10 Task 0)
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');

test('Ambient: at most 3 melodic lines a section, a quarter fewer notes a bar', () =>
{
    const P = loadAll(['generate', 'songValidate', 'songLayout']), melodic = [4, 5, 6, 7, 9, 10], per = [], over = [];
    for (let seed = 1; seed <= 40; ++seed)
    {
        const song = P.songValidate(P.generate('ambient', {}, seeded(seed))), l = P.songLayout(song), bar = l.stepSamples*l.barSteps;
        song.sections.forEach((s, i) =>
        {
            const lines = new Set(s.patterns.map(e => song.patterns[Array.isArray(e) ? e[0] : e]).filter(p => p && p.notes.length && melodic.includes(p.inst) && song.instruments[p.inst].type != 'none').map(p => p.inst));
            lines.size > 3 && over.push(`${seed} section ${i}: ${lines.size}`);
        });
        const counts = new Array(Math.ceil(l.length/bar)).fill(0);
        for (const x of l.notes) melodic.includes(x.inst) && counts[Math.min(counts.length - 1, Math.floor(x.time/bar))]++;
        per.push(...counts);
    }
    per.sort((a, b) => a - b);
    assert.deepStrictEqual(over.slice(0, 5), [], over.length + ' sections over 3 lines');
    assert.ok(per[per.length >> 1] <= 4.5, 'median melodic notes a bar: ' + per[per.length >> 1] + ' (before: 6)');
});
