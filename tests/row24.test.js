'use strict';
// Overnight 24: the second row of controls: how much echo and room the parts have (pinned.space), how a song swings (pinned.swing), and new filters
// for a song whose sweeps are off
const test = require('node:test'), assert = require('assert'), { loadAll, seeded } = require('./load.js');
const g = loadAll(['studioLibrary', 'musicStyles', 'generate', 'generateFresh', 'reroll', 'rearrange', 'mutate', 'repin', 'newMovement', 'setFilter', 'setVolume', 'songValidate', 'songLayout', 'musicSwingLit']);
const styles = Object.keys(g.musicStyles), each = (style, n, f) => { for (let seed = 1; seed <= n; ++seed) f(g.generate(style, {}, seeded(241000 + seed)), style + ' ' + seed); };
const live = song => song.instruments.map((x, i) => i).filter(i => song.instruments[i].type != 'none'), sum = (song, k) => live(song).filter(i => i && i != 4).reduce((a, i) => a + (song.instruments[i][k] || 0), 0);
// everything but the echo and the room; and everything but the swing
const dry = s => JSON.stringify({ ...s, edit: 0, instruments: s.instruments.map(({ echo, reverb, ...x }) => x) }), even = s => JSON.stringify({ ...s, edit: 0, swing: 0 });

for (const style of styles)
{
    test(`${style}: Space changes echo and reverb and nothing else, never the kick's or the bass's`, () => each(style, 8, (song, who) =>
    {
        const [less, same, more] = [0, 1, 2].map(space => g.repin(song, { space })), hands = g.studioLibrary[style].hands;
        assert.deepEqual({ ...same, edit: 0 }, { ...song, edit: 0 }, who + ': Normal is as it was made');
        for (const next of [less, more])
        {
            assert.equal(dry(next), dry(song), who);
            for (const i of hands ? [0] : [0, 4]) assert.deepEqual(next.instruments[i], song.instruments[i], who + ' part ' + i);
            // (on one keyboard part 4 is the left hand, not a bass: it is in the room the right one is in)
            if (hands) assert.notEqual(next.instruments[4].reverb || 0, song.instruments[4].reverb || 0, who + ' the left hand');
            assert(next.instruments.every(x => (x.echo || 0) <= 1 && (x.reverb || 0) <= 1), who);
        }
        assert(sum(less, 'reverb') < .5*sum(song, 'reverb') && sum(more, 'reverb') > 1.3*sum(song, 'reverb'), `${who}: ${sum(less, 'reverb')} ${sum(song, 'reverb')} ${sum(more, 'reverb')}`);
    }));
    test(`${style}: Swing changes the swing and nothing else, and its three choices differ`, () => each(style, 8, (song, who) =>
    {
        const all = [0, 1, 2].map(swing => g.repin(song, { swing })), at = all.map(s => s.swing);
        all.forEach((s, k) => { assert.equal(even(s), even(song), who); assert.equal(g.musicSwingLit(s), k, who + ' lights what was chosen'); assert.equal(g.songValidate(s).swing, s.swing); });
        assert(at[0] === 0 && at[1] >= .04 && at[2] >= at[1] + .07 && at[2] <= .3, who + ' ' + at);
        // (unchosen, the one nearest to how it was made is lit, and choosing it changes next to nothing)
        assert(Math.abs(at[g.musicSwingLit(song)] - song.swing) < .04, who + ' made with ' + song.swing);
        // (the pin let go: this song keeps it, as it keeps a tempo, and the next one is free)
        assert.equal(g.repin(all[2], {}).swing, all[2].swing);
        assert(!('swung' in g.generateFresh(style, {}, [], seeded(9)).edit.draws));
    }));
    test(`${style}: both stay through every other change, and for the next songs`, () =>
    {
        const rng = seeded(7), song = g.repin(g.generate(style, {}, seeded(241100)), { space: 0, swing: 2 }), parts = Object.keys(g.musicStyles[style].parts);
        for (const next of [g.reroll(song, parts.includes('melody') ? 'melody' : parts[0], rng), g.rearrange(song, rng), g.mutate(song, rng), g.setVolume(song, 6, .5), g.setFilter(song, 6, { offset: -.3 }), g.generateFresh(style, song.edit.pinned, [], rng)])
            assert(next.swing >= .2 && next.edit.pinned.space === 0 && next.edit.pinned.swing === 2, style + ' ' + next.swing);
    });
}
test('New filters for a song whose sweeps are off: they come back, as Normal, and move', () =>
{
    for (const style of styles.filter(k => g.studioLibrary[k].moves))
    {
        const off = g.repin(g.generate(style, {}, seeded(241200)), { move: 0, bpm: 100 }), next = g.newMovement(off, seeded(5));
        assert(!('move' in next.edit.pinned) && next.edit.pinned.bpm == 100, style), assert(next.sections.some(s => (s.auto || []).some(a => a.param == 'cutoff')), style);
        assert.equal(JSON.stringify(next.patterns), JSON.stringify(off.patterns));
        assert.equal(g.newMovement(g.repin(off, { move: 2 }), seeded(5)).edit.pinned.move, 2, 'Big stays Big');
    }
});
