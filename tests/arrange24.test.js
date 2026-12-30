'use strict';
// Overnight 24: a song's sections moved, copied and deleted, and its loop set, by hand (setArrange, arrangeEdit); the loop by itself (songLoopOnly)
const test = require('node:test'), assert = require('assert'), { loadAll, seeded } = require('./load.js');
const g = loadAll(['musicStyles', 'generate', 'generateFresh', 'reroll', 'rearrange', 'mutate', 'repin', 'newMovement', 'setFilter', 'setVolume', 'setEuclid', 'randomizeInstrument', 'setArrange', 'arrangeEdit', 'arrangeOf', 'songValidate', 'songLayout', 'songLoopOnly', 'musicBake', 'musicClone', 'songMaxSeconds', 'songLimits']);
const styles = Object.keys(g.musicStyles), of = s => [s.order, s.loop, s.loopEnd], secs = s => s.order.reduce((a, k) => a + s.sections[k].bars, 0)*60/s.bpm*4;
const song = (style, n = 1) => g.generate(style, {}, seeded(244000 + n));

test('move, copy, delete and the loop\'s ends, on a list of blocks', () =>
{
    const a = { order: [0, 1, 2, 3, 4], loop: 1, loopEnd: 4 }, e = (what, at, to) => { const r = g.arrangeEdit(a, what, at, to); return [r.order.join(''), r.loop, r.loopEnd, r.at]; };
    // (the loop's ends stay between the blocks they were between, or go with the block they belong to)
    assert.deepEqual(e('move', 2, 3), ['01324', 1, 4, 3]);
    assert.deepEqual(e('move', 3, 1), ['03124', 1, 4, 1]);
    assert.deepEqual(e('move', 0, 4), ['12340', 0, 3, 4], 'the intro taken to the end leaves the loop');
    assert.deepEqual(e('move', 2, 0), ['20134', 2, 4, 0], 'a block taken out of the loop, over its start');
    assert.deepEqual(e('copy', 1), ['011234', 1, 5, 2]);
    assert.deepEqual(e('copy', 0), ['001234', 2, 5, 1]);
    assert.deepEqual(e('copy', 4), ['012344', 1, 4, 5]);
    assert.deepEqual(e('delete', 0), ['1234', 0, 3, 0]);
    assert.deepEqual(e('delete', 3), ['0124', 1, 3, 3]);
    assert.deepEqual(e('delete', 4), ['0123', 1, 4, 3]);
    assert.deepEqual(e('start', 2), ['01234', 2, 4, 2]);
    assert.deepEqual(e('end', 2), ['01234', 1, 3, 2]);
    assert.deepEqual(e('start', 4), ['01234', 4, 5, 4], 'a start past the end takes the end along');
    assert.deepEqual(e('end', 0), ['01234', 0, 1, 0], 'and the other way round');
    assert.throws(() => g.arrangeEdit({ order: [2], loop: 0, loopEnd: 1 }, 'delete', 0), /last/);
});
for (const style of styles)
{
    test(`${style}: 60 random edits: always a song, always a loop, the notes of each section as they were`, () =>
    {
        const rng = seeded(style.length*77 + 3); let s = song(style), refused = 0;
        const first = s, made = JSON.stringify([s.patterns, s.sections.map(({ auto, ...x }) => x)]);
        for (let n = 0; n < 60; ++n)
        {
            const what = ['move', 'move', 'copy', 'copy', 'delete', 'start', 'end'][Math.floor(rng()*7)], len = s.order.length, at = Math.floor(rng()*len), to = Math.floor(rng()*len);
            let next; try { next = g.setArrange(s, g.arrangeEdit(g.arrangeOf(s), what, at, to)); } catch (e) { assert(/last|5 minutes|64/.test(e.message), e.message), ++refused; continue; }
            const v = g.songValidate(g.musicClone(next));
            assert.deepEqual(of(v), of(next), `${what} ${at} ${to}: the player takes it as it is`);
            assert(next.loop >= 0 && next.loop < next.loopEnd && next.loopEnd <= next.order.length && secs(next) <= g.songMaxSeconds + .01);
            assert.equal(JSON.stringify([next.patterns, next.sections.map(({ auto, ...x }) => x)]), made);
            assert.deepEqual(first.order, first.sections.map((x, i) => i), 'the song before is not touched');
            s = next;
        }
        assert.deepEqual(of(g.setArrange(s, null)), of(first), 'reset');
    });
    test(`${style}: kept through every button and setting, let go by New arrangement and a new song`, () =>
    {
        const rng = seeded(11), s = song(style, 2), mine = g.setArrange(s, g.arrangeEdit(g.arrangeEdit(g.arrangeOf(s), 'copy', 1), 'move', 2, s.order.length)), parts = Object.keys(g.musicStyles[style].parts).filter(p => ['drums', 'bass', 'melody', 'chords'].includes(p));
        assert.notDeepEqual(of(mine), of(s));
        const slot = [5, 6, 4].find(i => s.instruments[i].type != 'none');
        for (const [name, next] of [...parts.map(p => [p, g.reroll(mine, p, rng)]), ['tempo', g.repin(mine, { bpm: s.bpm + 3 })], ['key', g.repin(mine, { key: 2 })], ['space', g.repin(mine, { space: 2, swing: 2, move: 0 })], ['volume', g.setVolume(mine, slot, .4)], ['filter', g.setFilter(mine, slot, { offset: -.3 })], ['dice', g.randomizeInstrument(mine, slot, rng)], ...(s.edit.moves ? [['filters', g.newMovement(mine, rng)]] : [])])
            assert.deepEqual(of(next), of(mine), name);
        const other = g.rearrange(mine, rng); assert(!other.edit.draws.arrange), assert.deepEqual(other.order, other.sections.map((x, i) => i));
        assert(!g.generateFresh(style, mine.edit.pinned, [mine.edit.draws], rng).edit.draws.arrange);
        // (one small change that draws another form lets it go; any other keeps it, an ending of another length too)
        for (let n = 0; n < 12; ++n) { const m = g.mutate(mine, rng), form = x => JSON.stringify([x.edit.draws.sForm, x.sections.map(x => x.name)]), same = form(m) == form(mine); assert.equal(!!m.edit.draws.arrange, same, 'mutate'); assert.deepEqual(of(m), same ? of(mine) : of({ order: m.sections.map((x, i) => i), loop: 1, loopEnd: m.sections.length - 1 })); }
    });
    test(`${style}: the loop by itself: the notes heard in the loop, from its start`, () =>
    {
        for (const n of [3, 4])
        {
            const s = g.songValidate(g.musicClone(song(style, n))), whole = g.songLayout(s), { song: cut, layout } = g.songLoopOnly(s), key = x => [x.time, x.inst, x.pitch, x.length, x.vel].join();
            const from = whole.sections[s.loop].start, to = s.loopEnd < whole.sections.length ? whole.sections[s.loopEnd].start : whole.length;
            assert.equal(layout.loopStart, from), assert.equal(layout.length, to), assert.equal(cut.loopEnd, cut.order.length);
            // (played a little early or late by hand, a note of the ending may come before the loop's end, and one of the loop's after it: the loop has its own only)
            // (and the loop's first notes, played a little early, begin with the file: none is missing)
            const mine = whole.notes.filter(x => x.position >= s.loop && x.position < s.loopEnd).map(x => key({ ...x, time: Math.max(from, x.time) }));
            assert.deepEqual(layout.notes.map(key), mine, style); assert(mine.length > 100 && layout.notes.every(x => x.time >= from));
        }
    });
}
