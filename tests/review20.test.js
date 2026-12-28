'use strict';
// Overnight 20's review: another palette brings its own filter moves, and an ending that runs on says its bars of two chords
const test = require('node:test'), assert = require('assert'), { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'musicBuild', 'musicStyles', 'musicSoundSections', 'studioLibrary', 'songValidate']);

test('a song put in another palette takes that palette\'s filter moves, and keeps its notes and every other move', () =>
{
    let differed = 0;
    for (const style of ['techno', 'house', 'ambient'])
        for (let s = 0; s < 6; ++s)
        {
            const song = P.generate(style, {}, seeded(5201 + s)), draws = structuredClone(song.edit.draws), list = P.musicStyles[style].palettes;
            draws.palette = list[(list.findIndex(p => p.name == draws.palette) + 1)%list.length].name;
            const built = P.musicBuild(P.musicStyles[style], draws, structuredClone(song.edit.pinned)), next = P.musicSoundSections(song.sections, built.sections);
            const moves = (secs, cut) => secs.map(x => (x.auto || []).filter(a => (a.param == 'cutoff') == cut)), bare = secs => secs.map(({ auto, ...x }) => x);
            assert.deepEqual(moves(next, true), moves(built.sections, true)), assert.deepEqual(moves(next, false), moves(song.sections, false)), assert.deepEqual(bare(next), bare(song.sections));
            differed += JSON.stringify(moves(song.sections, true)) != JSON.stringify(moves(built.sections, true));
        }
    assert(differed > 5, differed + ' of 18 needed it');
});

test('an ending that runs on says the second chord of its bars of two', () =>
{
    let two = 0;
    for (const style of ['jazzhop', 'lofi'])
        for (let s = 0; s < 240; ++s)
        {
            const song = P.generate(style, {}, seeded(5301 + s)), end = song.sections[song.sections.length - 1];
            if (end.name != 'ending' || end.chords.length < 2) continue;
            // (it says the chords of a section before it, bar for bar)
            const from = song.sections.slice(0, -1).find(x => x.halves && [0, 1].every(b => x.chords[b] === end.chords[b] && x.qualities[b] === end.qualities[b]) && x.halves.slice(0, 2).some(h => h));
            if (!from) continue;
            ++two, assert.deepEqual((end.halves || []).slice(0, 2), from.halves.slice(0, 2), `${style} ${5301 + s}`);
        }
    assert(two > 1, two + ' such endings');
});
