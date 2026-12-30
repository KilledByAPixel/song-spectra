'use strict';
// The code review of 2026-12-30, the generator's part: what a dial, a switch or a small change does to a song.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'reroll', 'repin', 'setEuclid', 'setFilter', 'setArrange', 'musicStyles', 'musicScales', 'studioLibrary', 'studioResolve', 'studioBar', 'studioMod', 'songValidate', 'songLayout', 'arrangeLast']);

const notesOf = (song, inst) => P.songLayout(P.songValidate(song)).notes.filter(n => n.inst == inst);
const songs = (style, count, from, pinned = {}) => [...Array(count).keys()].map(k => P.generate(style, pinned, seeded(from + k)));

test('Ambient\'s snare dial plays its hits where the pulse was, from the first verse on', () =>
{
    for (const song of songs('ambient', 12, 700))
    {
        const dialled = P.setEuclid(song, 'snare', [3, 16, 0]), hits = notesOf(dialled, 1);
        assert.ok(hits.length, 'the row went silent');
        assert.deepStrictEqual([...new Set(hits.map(n => n.step%16))].sort((a, b) => a - b), [0, 6, 11]);
        // (as many bars as before, where it had a pulse, and nothing in the last chord)
        const sections = song => new Set(notesOf(song, 1).map(n => n.position)), had = sections(song);
        had.size && assert.deepStrictEqual([...sections(dialled)], [...had]);
        assert.deepStrictEqual(P.setEuclid(dialled, 'snare', null).patterns, song.patterns);
    }
});

test('with its filter kept still, the bass still stops before the chorus it stopped before', () =>
{
    let stops = 0;
    for (const style of ['house', 'techno', 'dnb', 'synthwave'])
        for (const song of songs(style, 12, 400))
        {
            const volume = (s, i) => s.sections.map(x => (x.auto || []).filter(a => a.inst == i && a.param == 'vol')), was = volume(song, 4);
            const still = P.setFilter(song, 4, { still: true });
            stops += was.flat().length;
            assert.deepStrictEqual(volume(still, 4), was, style);
            assert.ok(!still.sections.some(x => (x.auto || []).some(a => a.inst == 4 && a.param == 'cutoff')), style + ': its filter moves');
            // (the tune's own lift was there for its closed filter, and goes with it)
            assert.ok(!volume(P.setFilter(song, 5, { still: true }), 5).flat().length, style + ': the tune is still lifted');
        }
    assert.ok(stops > 5, 'only ' + stops + ' stops to look at');
});

test('Space puts both hands of a piano in the same room, and leaves a band\'s low end dry', () =>
{
    for (const space of [0, 2])
    {
        for (const song of songs('piano', 4, 50))
        {
            const made = song.instruments, moved = P.repin(song, { space }).instruments, share = i => moved[i].reverb/made[i].reverb;
            assert.ok(Math.abs(moved[4].reverb - made[4].reverb) > .05, 'the left hand stays where it was');
            assert.ok(space ? share(4) > 1 : Math.abs(share(4) - share(5)) < .02);
        }
        for (const song of songs('house', 4, 50))
            for (const i of [0, 4])
                assert.strictEqual(P.repin(song, { space }).instruments[i].reverb, song.instruments[i].reverb);
    }
});
