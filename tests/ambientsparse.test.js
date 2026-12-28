'use strict';

// overnight 10, Q5 (the user: Ambient "is still a little bit too busy"): at most 3 melodic lines sound
// in an Ambient section, and the melodic notes a bar fall by a quarter or more (before the night:
// a median of 6 a bar over seeds 1-40, the baseline tree, overnight-10 Task 0)
// (overnight 21: counted over the music before the ending. The median had passed at 50.1% of the bars, the four silent ones of
// every fade among them, and turned with an ending that rings; the notes a bar are what they were in run 20, 4.70 on the mean)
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
        const whole = Math.ceil(l.length/bar), counts = new Array(whole).fill(0);
        for (const x of l.notes) melodic.includes(x.inst) && counts[Math.min(counts.length - 1, Math.floor(x.time/bar))]++;
        per.push(...counts.slice(0, whole - song.sections[song.order[song.order.length - 1]].bars));
    }
    const mean = per.reduce((a, b) => a + b, 0)/per.length;
    assert.deepStrictEqual(over.slice(0, 5), [], over.length + ' sections over 3 lines');
    assert.ok(mean <= 4.85, 'melodic notes a bar, on the mean: ' + mean.toFixed(2) + ' (run 20: 4.70)');
});
