'use strict';
// Overnight 22: the sound opens and closes (src/generator/studio-moves.js)
const test = require('node:test'), assert = require('assert'), { P, seeded } = require('../tools/studio/studio-check.js');
const styles = Object.keys(P.studioLibrary).filter(k => P.studioLibrary[k].moves), slots = { bass: 4, lead: 5, chords: 6, arp: 7, second: 9 };
const twin = (style, song, sMove = 0) => P.musicBuild(P.musicStyles[style], { ...song.edit.draws, sMove }, song.edit.pinned), curve = (s, i, param = 'cutoff') => (s.auto || []).filter(a => a.inst == i && a.param == param);
const each = (style, n, f) => { for (let seed = 301001; seed < 301001 + n; ++seed) { const song = P.generate(style, {}, seeded(seed)); f(song, P.arrangeLast(), seed); } };

test('eight styles move, a piano does not', () =>
{
    assert.equal(styles.length, 8), assert(!styles.includes('piano'));
    assert.equal(P.generate('piano', {}, seeded(1)).edit.draws.sMove, undefined);
});

for (const style of styles)
{
    const m = P.studioLibrary[style].moves;
    test(`${style}: movement changes no note, no section and no drum`, () => each(style, 12, (song, t, seed) =>
    {
        const still = twin(style, song), bare = s => JSON.stringify([s.name, s.bpm, s.key, s.scale, s.swing, s.patterns, s.sections.map(({ auto, ...x }) => x), s.instruments.slice(0, 4), s.instruments.map(({ move, cutoff, phaser, peak, ...x }) => x), s.master]);
        assert.equal(bare(song), bare(still), 'seed ' + seed);
        assert.notDeepEqual(song.sections.map(s => s.auto), still.sections.map(s => s.auto), 'and it moves');
        assert.deepEqual(twin(style, song, song.edit.draws.sMove), song, 'the same draw is the same song');
    }));
    test(`${style}: nothing is brighter than its sound was made, waves counted`, () => each(style, 25, (song, t, seed) =>
    {
        const set = P.studioLibrary[style].palettes.find(p => p.name == song.edit.draws.palette);
        for (const [slot, i] of Object.entries(slots))
        {
            const x = song.instruments[i], was = set[slot]; if (!was || x.type == 'none') continue;
            const wave = l => (l || []).filter(w => w.param == 'cutoff').reduce((a, w) => a + w.depth, 0), made = Math.min(1, (was.cutoff ?? 1) + wave(was.move)), high = Math.max(x.cutoff ?? 1, ...song.sections.flatMap(s => curve(s, i).flatMap(a => a.points.map(p => p[1]))));
            assert(Math.min(1, high + wave(x.move)) <= made + .003, `${seed} ${slot}: ${high} + ${wave(x.move)}, made ${made}`);
        }
        for (const i of [0, 1, 4, 5]) assert(!(song.instruments[i].move || []).some(w => w.param == 'pan') || (set[Object.keys(slots).find(k => slots[k] == i)] || {}).move, 'the middle stays in the middle');
    }));
    test(`${style}: every song has a big opening before its second chorus, and no tune is closed to nothing`, () => each(style, 25, (song, t, seed) =>
    {
        const v = P.songValidate(song), peaks = t.map((x, k) => x.peak ? k : -1).filter(k => k >= 0);
        song.sections.forEach((s, k) => assert.equal((v.sections[k].auto || []).length, (s.auto || []).length, 'the player takes every curve'));
        const wide = song.sections.slice(0, peaks[1] ?? peaks[0] + 1).some(s => [6, 5, 4].some(i => curve(s, i).some(a => Math.max(...a.points.map(p => p[1])) - Math.min(...a.points.map(p => p[1])) >= .2)));
        assert(wide || t.studio.moved == 'long', `${seed}: ${t.studio.moved}`);
        const sung = P.studioLibrary[style].hooks.find(h => h.id == song.edit.draws.sHook).strategy != 'groove' && !m.riff;
        song.sections.forEach((s, k) => curve(s, 5).forEach(a => a.points.forEach(([, y]) => assert(y >= Math.min(song.instruments[5].cutoff ?? 1, sung ? .27 : .19), `${seed} ${s.name}: ${y}`))));
    }));
}

test('no plan has most of a style\'s songs', () =>
{
    for (const style of styles)
    {
        // (Lo-fi's intros are two bars long, too short for an opening of their own: it has two plans)
        const n = {}; each(style, 80, (song, t) => n[t.studio.moved] = (n[t.studio.moved] || 0) + 1);
        assert(Object.keys(n).length > 1 && Math.max(...Object.values(n)) < 52, style + JSON.stringify(n));
    }
});
