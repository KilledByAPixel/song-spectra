'use strict';
// Overnight 23: how much a song moves (pinned.move), another movement for the same song, and an instrument's own filter
const test = require('node:test'), assert = require('assert'), { loadAll, seeded } = require('./load.js');
const g = loadAll(['studioLibrary', 'musicStyles', 'musicBuild', 'generate', 'generateFresh', 'reroll', 'rearrange', 'mutate', 'repin', 'newMovement', 'setFilter', 'setVolume', 'songValidate', 'songLayout']);
const styles = Object.keys(g.studioLibrary).filter(k => g.studioLibrary[k].moves), slots = [4, 5, 6, 7, 9];
const at = (song, move) => g.musicBuild(g.musicStyles[song.edit.style], song.edit.draws, move === undefined ? {} : { move });
const cuts = (song, i) => song.sections.map(s => (s.auto || []).filter(a => a.inst == i && a.param == 'cutoff').flatMap(a => a.points.map(p => p[1])));
const waves = x => (x.move || []).filter(w => w.param == 'cutoff'), deep = x => waves(x).reduce((a, w) => a + w.depth, 0);
const high = (song, i) => Math.max(song.instruments[i].cutoff ?? 1, ...cuts(song, i).flat()) + deep(song.instruments[i]), low = (song, i) => Math.min(song.instruments[i].cutoff ?? 1, ...cuts(song, i).flat()) - deep(song.instruments[i]);
// everything but the sound's movement
const bare = s => JSON.stringify([s.name, s.bpm, s.key, s.scale, s.swing, s.seed, s.patterns, s.order, s.sections.map(({ auto, ...x }) => x), s.instruments.map(({ move, cutoff, phaser, peak, ...x }) => x), s.master]);
const each = (style, n, f) => { for (let seed = 1; seed <= n; ++seed) f(g.generate(style, {}, seeded(231500 + seed)), style + ' ' + seed); };

for (const style of styles)
{
    test(`${style}: no setting is Normal, and no amount changes a note`, () => each(style, 12, (song, who) =>
    {
        const normal = at(song, 1);
        assert.deepEqual({ ...normal, edit: 0 }, { ...song, edit: 0 }, who);
        for (const move of [0, .5, 1.5, 2])
            assert.equal(bare(at(song, move)), bare(song), who + ' at ' + move);
    }));
    test(`${style}: Still stands still`, () => each(style, 12, (song, who) =>
    {
        const still = at(song, 0);
        assert(still.instruments.every(x => !x.move && !x.phaser), who), assert(still.sections.every(s => (s.auto || []).every(a => a.param == 'pan' || a.param == 'vol')), who);
        assert.equal(still.edit.moves, true, 'and can be asked to move again');
    }));
    test(`${style}: Dramatic goes lower, and never brighter than Normal`, () =>
    {
        let lower = 0, n = 0;
        each(style, 25, (song, who) =>
        {
            const more = at(song, 2);
            for (const i of slots.filter(i => song.instruments[i] && song.instruments[i].type != 'none'))
                assert(high(more, i) <= high(song, i) + .0021, `${who}: part ${i} opens to ${high(more, i)}, not ${high(song, i)}`), assert(low(more, i) <= low(song, i) + .0021, `${who}: part ${i} closes to ${low(more, i)}, not ${low(song, i)}`);
            ++n, lower += low(more, 6) < low(song, 6) - .03;
            assert.doesNotThrow(() => g.songLayout(g.songValidate(more)));
            assert.deepEqual(g.songValidate(more).sections.map(s => s.auto), g.songValidate(g.songValidate(more)).sections.map(s => s.auto));
        });
        assert(lower > n*.8, `the chords go lower in ${lower} of ${n}`);
    });
    test(`${style}: the amount stays through every change, and a new song`, () => each(style, 3, song =>
    {
        const more = g.repin(song, { move: 2 }), rng = seeded(7);
        assert.deepEqual(more, at(song, 2));
        for (const next of [g.reroll(more, 'melody', rng), g.rearrange(more, rng), g.mutate(more, rng), g.newMovement(more, rng), g.setVolume(more, 5, .4), g.generateFresh(style, more.edit.pinned, [more.edit.draws], rng)])
            assert.equal(next.edit.pinned.move, 2);
    }));
    test(`${style}: New movement is another movement of the same notes`, () => each(style, 12, (song, who) =>
    {
        const next = g.newMovement(song, seeded(3));
        assert.equal(bare(next), bare(song), who), assert.notDeepEqual([next.sections, next.instruments], [song.sections, song.instruments], who);
    }));
    test(`${style}: an instrument's own filter`, () => each(style, 12, (song, who) =>
    {
        for (const i of slots.filter(i => song.instruments[i] && song.instruments[i].type != 'none'))
        {
            const rest = s => JSON.stringify([s.instruments.filter((x, k) => k != i), s.sections.map(x => (x.auto || []).filter(a => a.inst != i || !/^(cutoff|vol|hp)$/.test(a.param)))]);
            const dark = g.setFilter(song, i, { offset: -1 }), some = g.setFilter(song, i, { offset: -.4 }), light = g.setFilter(song, i, { offset: 1 }), still = g.setFilter(song, i, { still: true });
            for (const x of [dark, some, light, still])
                assert.equal(bare(x), bare(song), who), assert.equal(rest(x), rest(song), who + ': another part changed');
            assert(high(dark, i) < high(some, i) && high(some, i) < high(song, i), who);
            assert(high(light, i) <= Math.min(1.35, high(song, i)*1.35) && (![5, 7, 9].includes(i) || high(light, i) <= high(song, i) + .001), `${who}: part ${i} opened to ${high(light, i)} from ${high(song, i)}`);
            // still: one place, as open as it ever was
            assert(!cuts(still, i).flat().length && !waves(still.instruments[i]).length && !still.instruments[i].phaser, who);
            assert(Math.abs((still.instruments[i].cutoff ?? 1) - Math.min(1, (song.instruments[i].cutoff ?? 1) + Math.max(0, ...waves(song.instruments[i]).map(w => w.depth)))) < .0011, who);
            assert(i != 5 || !still.sections.some(s => (s.auto || []).some(a => a.inst == 5 && a.param == 'vol')), who + ': the lift under a closed filter goes with it');
            assert.deepEqual(g.setFilter(still, i, {}).instruments, song.instruments, 'given back');
        }
        // kept through other parts' changes
        const mine = g.setFilter(g.setFilter(song, 6, { offset: -.5 }), 4, { still: true });
        assert.deepEqual(g.reroll(mine, 'melody', seeded(5)).edit.draws.filter, { 6: { offset: -.5 }, 4: { offset: 0, still: true } });
    }));
}

test('a piano has nothing to move, and says so', () =>
{
    const song = g.generate('piano', { move: 2 }, seeded(5));
    assert.equal(song.edit.moves, undefined), assert.deepEqual({ ...song, edit: 0 }, { ...g.generate('piano', {}, seeded(5)), edit: 0 });
    assert.throws(() => g.newMovement(song), /moves/);
    assert(g.setFilter(song, 5, { offset: -.5 }).instruments[5].cutoff < .8, 'but may be made darker');
});

test('odd settings do no harm', () =>
{
    const song = g.generate('techno', {}, seeded(9));
    for (const move of [NaN, 'x', null, {}, -5, 99])
        assert.equal(bare(at(song, move)), bare(song)), g.songLayout(g.songValidate(at(song, move)));
    for (const filter of [null, 'x', 7, { 6: null }, { 6: { offset: 'x' } }, { 99: { offset: 1 } }, { x: { still: 1 } }, { 6: { offset: 1e9 } }])
        g.songLayout(g.songValidate(g.musicBuild(g.musicStyles.techno, { ...song.edit.draws, filter }, {})));
});
