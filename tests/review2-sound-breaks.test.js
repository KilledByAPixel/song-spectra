'use strict';
// No two of a style's layers of a kind are the same thing under two names; and Ambient's fourth break has pads that move, where its first has them held
const test = require('node:test'), assert = require('assert'), { loadAll, seeded } = require('./load.js');
const g = loadAll(['studioLibrary', 'musicStyles', 'generate', 'arrangeLast', 'musicBuild']);

test('a style\'s openings, breaks and chord rhythms are each a thing of its own', () =>
{
    for (const [style, lib] of Object.entries(g.studioLibrary))
        for (const kind of ['intros', 'breaks', 'comps', 'basses', 'arps', 'pockets', 'loops'])
        {
            const known = new Map;
            for (const { id, ...x } of lib[kind])
                assert(!known.has(JSON.stringify(x)), `${style}: ${id} is ${known.get(JSON.stringify(x))}`), known.set(JSON.stringify(x), id);
        }
});
test('amb-k4 is amb-k1 with other pads, and only there', () =>
{
    let heard = 0;
    for (let seed = 1; seed <= 60; ++seed)
    {
        const made = g.generate('ambient', {}, seeded(seed)), build = sBreak => g.musicBuild(g.musicStyles.ambient, { ...made.edit.draws, sBreak }, {}), [a, b] = [build('amb-k1'), build('amb-k4')], trace = g.arrangeLast(), form = g.studioLibrary.ambient.forms.find(f => f.id == trace.studio.form);
        const notes = (s, k, but) => JSON.stringify(s.sections[k].patterns.map(e => s.patterns[Array.isArray(e) ? e[0] : e]).filter(p => but ? p.inst != 6 && p.inst != 7 : p.inst == 6).map(p => [p.inst, p.notes]));
        a.sections.forEach((s, k) =>
        {
            const plain = s.name == 'break' && !(form.sections[k] || [])[2];
            assert.equal(notes(a, k, true), notes(b, k, true), `seed ${seed}, section ${k}: every other part`); // (but the arp, which keeps clear of the pads' notes)
            plain ? (++heard, assert.notEqual(notes(a, k), notes(b, k), `seed ${seed}: the pads of the break`)) : assert.equal(notes(a, k), notes(b, k), `seed ${seed}, section ${k}`);
        });
    }
    assert(heard > 5, heard + ' breaks');
});
