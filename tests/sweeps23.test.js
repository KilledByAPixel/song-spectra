'use strict';
// Overnight 23: sweeps in the stretches that stood still, and more kinds of them (studioSweeps in src/generator/studio-moves.js)
const test = require('node:test'), assert = require('assert'), { loadAll, seeded } = require('./load.js');
const g = loadAll(['studioLibrary', 'generate', 'arrangeLast', 'songValidate']), styles = Object.keys(g.studioLibrary).filter(k => g.studioLibrary[k].moves);
const curve = (s, i, param = 'cutoff') => (s.auto || []).filter(a => a.inst == i && a.param == param), valueAt = (q, b) => { const j = q.findIndex(p => p[0] >= b); return j < 0 ? q[q.length - 1][1] : !j || q[j][0] == q[j - 1][0] ? q[j][1] : q[j - 1][1] + (q[j][1] - q[j - 1][1])*(b - q[j - 1][0])/(q[j][0] - q[j - 1][0]); };
const without = (style, f) => { const m = g.studioLibrary[style].moves, more = m.more; m.more = undefined; try { return f(); } finally { m.more = more; } };
const each = (style, n, f) => { for (let seed = 1; seed <= n; ++seed) { const song = g.generate(style, {}, seeded(231600 + seed)); f(song, g.arrangeLast(), style + ' ' + seed, () => without(style, () => g.generate(style, {}, seeded(231600 + seed)))); } };

for (const style of styles)
{
    test(`${style}: the new sweeps write curves only, and all are ones the player takes`, () => { let fresh = 0; each(style, 12, (song, t, who, plain) =>
    {
        const old = plain(), bare = s => JSON.stringify({ ...s, edit: 0, sections: s.sections.map(({ auto, ...x }) => x) });
        assert.equal(bare(song), bare(old), who), fresh += JSON.stringify(song.sections) != JSON.stringify(old.sections);
        g.songValidate(song).sections.forEach((s, k) => assert.deepEqual(s.auto || [], song.sections[k].auto || [], `${who}, section ${k}`));
        for (const s of song.sections) for (const a of s.auto || [])
            a.points.forEach((p, j) => assert(p.every(Number.isFinite) && p[0] >= 0 && p[0] <= s.bars && (!j || p[0] >= a.points[j - 1][0]), `${who}: ${JSON.stringify(a)}`));
        const keys = song.sections.map(s => (s.auto || []).map(a => a.inst + a.param)); assert(keys.every(k => new Set(k).size == k.length), who + ': one curve for a part and setting');
    }); assert(fresh >= 10, `${fresh} of 12 have new ones`); });
    test(`${style}: a chorus arrives open, and a sweep in it is over by its end or goes on into a break`, () => each(style, 25, (song, t, who, plain) =>
    {
        const old = plain();
        song.sections.forEach((s, k) =>
        {
            if (!t[k].peak) return;
            for (const i of [1, 2, 3, 4, 5, 6, 7, 9])
            {
                const own = song.instruments[i].cutoff ?? 1, a = curve(s, i)[0], b = curve(old.sections[k], i)[0]; if (!a) continue;
                const start = b ? b.points[0][1] : own;
                assert(a.points[0][1] >= Math.min(start, own) - .011 || g.studioLibrary[style].moves.more.chorus.answer && i != 4 && (i != 5 || g.studioLibrary[style].moves.riff), `${who} ${k} ${i}: starts at ${a.points[0][1]}, was ${start}`);
                (t[k + 1] || {}).kind == 'break' || (t[k + 1] || {}).kind == 'ending' || i > 4 || assert(a.points.at(-1)[1] >= own - .011 || b, `${who} ${k} ${i}: ends at ${a.points.at(-1)[1]}`);
            }
        });
    }));
    test(`${style}: never brighter than the part stands, drums included`, () => each(style, 25, (song, t, who, plain) =>
    {
        const old = plain();
        song.instruments.forEach((x, i) => { const top = Math.max(x.cutoff ?? 1, ...old.sections.flatMap(s => curve(s, i).flatMap(a => a.points.map(p => p[1])))); song.sections.forEach((s, k) => curve(s, i).forEach(a => a.points.forEach(p => assert(p[1] <= top + 1e-6, `${who} ${k} ${i}: ${p[1]} over ${top}`)))); });
        // the kick is never muffled but in a big build (overnight 24); it may only thin out, with the bass, before a chorus, and both are whole on the one
        const built = new Set((t.builds || []).flatMap(b => { const list = []; for (let k = b.into - 1, left = b.bars; left > 0; left -= song.sections[k--].bars) list.push(k); return list; }));
        song.sections.forEach((s, k) => { assert(built.has(k) || !curve(s, 0).length, who); for (const i of [0, 4]) for (const a of curve(s, i, 'hp')) assert(t[k + 1].peak && a.points.at(-1)[1] == a.points[0][1] && a.points[0][1] < .2, who + JSON.stringify(a)); });
    }));
    test(`${style}: no more than some 20 s without a sweep, in nearly every song`, () =>
    {
        let long = 0; const n = 40;
        each(style, n, (song, t) =>
        {
            const sec = 240/song.bpm*(song.beats || 4)/4; let run = 0, worst = 0;
            song.sections.forEach((s, k) => { for (let b = 0; b < s.bars; ++b) { const moves = t[k].kind == 'ending' || (s.auto || []).some(a => /cutoff|hp/.test(a.param) && (v => Math.max(...v) - Math.min(...v) >= .06)([...Array(13).keys()].map(i => valueAt(a.points, Math.max(0, Math.min(s.bars, b - 1 + i/4)))))); run = moves ? 0 : run + sec, worst = Math.max(worst, run); } });
            long += worst > 22;
        });
        assert(long <= n*.1, `${long} of ${n}`);
    });
}
test('a filter that opens in steps jumps on the bar line', () =>
{
    let stairs = 0;
    for (const style of ['techno', 'house', 'dnb'])
        each(style, 40, (song, t, who) => song.sections.forEach((s, k) => t[k].peak || t[k].kind == 'ending' || (s.auto || []).filter(a => a.param == 'cutoff').forEach(a =>
        {
            const jumps = a.points.filter((p, j) => j && p[0] - a.points[j - 1][0] <= .021 && p[1] > a.points[j - 1][1] + .02).map(p => p[0] - .02);
            jumps.length >= 2 && (++stairs, jumps.forEach(b => assert(Math.abs(b - Math.round(b)) < .002, `${who} ${s.name}: a jump at bar ${b}`)));
        })));
    assert(stairs > 20, String(stairs));
});
test('the whole band goes under in some choruses, not in all, and not the same song after song', () =>
{
    for (const style of styles)
    {
        let dips = 0, all = 0;
        each(style, 40, (song, t) => song.sections.forEach((s, k) => { if (!t[k].peak || s.bars < 8) return; ++all; const h = s.bars/2; dips += curve(s, 2).some(a => valueAt(a.points, h - .1) < valueAt(a.points, h + .1) - .03); }));
        style == 'ambient' || assert(dips > all*.3 && dips < all*.9, `${style}: ${dips} of ${all}`);
    }
});
