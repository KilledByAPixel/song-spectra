'use strict';
// Overnight 21: a band that stops dead before a chorus needs a tune that comes straight in. One that starts late in its
// chorus is never drawn with a stop: the bar before it and its own first bar were nearly two empty bars in a row.
const test = require('node:test'), assert = require('node:assert/strict');
const { loadAll, seeded } = require('./load.js'), habit = require('../tools/studio/habits.js');
const P = loadAll(['studioLibrary', 'studioParse']);

const starts = h => P.studioParse('line', h.chorus).notes[0]?.at ?? 99;
const G = loadAll(['generate', 'reroll', 'musicBuild', 'musicStyles', 'studioLibrary', 'songValidate', 'songLayout', 'arrangeLast']);

for (const style of ['house', 'synthwave', 'lofi', 'dnb', 'techno'])
    test(`${style}: the stop before a chorus is drawn only with a tune that comes straight in, and a new tune changes no drum`, () =>
    {
        const lib = P.studioLibrary[style], n = lib.ways.length, first = lib.ways.findIndex(w => w.stop); let late = 0, soon = 0, stops = 0;
        assert(first >= 0);
        for (let seed = 1; seed <= 240; ++seed)
        {
            const d = G.generate(style, {}, seeded(seed)).edit.draws, at = lib.ways.findIndex(w => w.id == d.sWay), near = at == first || (at + 1)%n == first;
            if (starts(lib.hooks.find(h => h.id == d.sHook)) >= 8)
                ++late, assert(!near, `${style} ${seed}: ${d.sHook} after ${d.sWay}`);
            else
                ++soon, stops += near;
        }
        // (the others still have it: two ways of the list in ${n} lead to it)
        assert(late > 2 && stops > soon/n, `${late} late tunes; ${stops} of ${soon} others with the stop`);
        const song = G.generate(style, {}, seeded(7)), drums = s => JSON.stringify(habit.read(s).map(x => [0, 1, 2, 3].map(k => x.of(k).map(n => n.at))));
        for (let k = 0; k < 6; ++k)
            assert.equal(drums(G.reroll(song, 'melody', seeded(100 + k))), drums(song), style + ': another tune, the same drums');
    });

test('no bass or left hand steps under the lowest string: a walk that would is an octave up there', () =>
{
    for (const style of ['piano', 'jazzhop'])
    {
        const lo = P.studioLibrary[style].registers.bass[0] - 3; let notes = 0;
        for (const seed of [16, 41, 47, 78, 177, 178, 1, 2, 3, 4, 5, 6, 7, 8])
            for (const s of habit.read(G.generate(style, {}, seeded(seed))))
                for (const x of s.of(4))
                    ++notes, assert(x.p === undefined || x.p >= lo, `${style} ${seed}, ${s.name}, step ${x.at}: ${x.p}`);
        assert(notes > 800, notes + ' notes');
    }
});
