'use strict';
// Overnight 24: the big filter build: before a chorus the whole band shuts within a beat, opens over 8 or 16 bars, and lands fully open on the one
const test = require('node:test'), assert = require('assert'), { loadAll, seeded } = require('./load.js');
const g = loadAll(['studioLibrary', 'generate', 'arrangeLast', 'repin', 'newMovement', 'songValidate', 'musicClone']);
const styles = Object.keys(g.studioLibrary).filter(k => g.studioLibrary[k].moves), dance = ['synthwave', 'house', 'techno', 'dnb'], COUNT = 24;
const made = {}; // (each style's songs, made once: [song, trace, the song with bigger sweeps, its trace])
const songs = style => made[style] ??= Array.from({ length: COUNT }, (_, k) => { const song = g.generate(style, {}, seeded(243000 + k)), trace = g.arrangeLast(), big = g.repin(song, { move: 2 }); return [song, trace, big, g.arrangeLast()]; });
const sounds = (song, s, i) => s.patterns.some(e => song.patterns[Array.isArray(e) ? e[0] : e].inst == i), own = (song, i) => song.instruments[i].cutoff ?? 1;
// a curve's value at a bar of the song, from the left or as a new section starts
const value = (song, i, bar, param = 'cutoff') =>
{
    let k = 0; while (bar >= song.sections[k].bars && k < song.sections.length - 1) bar -= song.sections[k++].bars;
    const a = (song.sections[k].auto || []).find(a => a.inst == i && a.param == param), base = param == 'cutoff' ? own(song, i) : param == 'hp' ? song.instruments[i].hp || 0 : 1; if (!a) return base;
    const p = a.points; let j = p.findIndex(q => q[0] > bar); return j < 0 ? p[p.length - 1][1] : !j ? p[0][1] : p[j - 1][1] + (p[j][1] - p[j - 1][1])*(bar - p[j - 1][0])/(p[j][0] - p[j - 1][0]);
};
const there0 = (song, b, i) => { let k = 0; while (b >= song.sections[k].bars) b -= song.sections[k++].bars; return sounds(song, song.sections[k], i); };
const barOf = (song, k) => song.sections.slice(0, k).reduce((a, s) => a + s.bars, 0);

for (const style of styles)
{
    const row = g.studioLibrary[style].moves.big;
    test(`${style}: as often as the style asks, in the four dance styles in nearly every song that is asked for big sweeps`, () =>
    {
        const has = k => songs(style).filter(x => (x[k].builds || []).length).length/COUNT, more = has(3), usual = has(1);
        assert(usual <= row.share + .15 && more >= usual, `${usual} ${more}`);
        dance.includes(style) && assert(usual >= .5 && more >= .85, `${usual} ${more}`);
        assert(songs(style).every(x => (x[1].builds || []).length <= (row.twice ? 2 : 1)));
    });
    test(`${style}: shut within a beat, opening all the way, open on the one`, () =>
    {
        for (const [a, ta, b, tb] of songs(style)) for (const [song, trace] of [[a, ta], [b, tb]]) for (const x of trace.builds || [])
        {
            const land = barOf(song, x.into), from = land - x.bars, who = `${style} ${song.name} build ${JSON.stringify(x)}`, chorus = song.sections[x.into], first = song.sections[x.into - 1];
            assert(trace[x.into].peak && !trace[x.into - 1].peak && [8, 16].includes(x.bars) && from >= 0, who);
            // (the band may change where a new section starts inside the build: a part is followed where it sounds)
            const going = [4, 5, 6, 7, 9].filter(i => sounds(song, first, i) && (first.auto || []).some(a => a.inst == i && a.param == 'cutoff' && a.points[a.points.length - 1][1] > a.points[0][1] + .02 || a.inst == i && a.param == 'cutoff' && a.points.some(p => p[1] < own(song, i) - .05))).length;
            for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 9])
            {
                if (!song.instruments[i] || song.instruments[i].type == 'none' || !sounds(song, first, i) || own(song, i) - .3 < 0) continue;
                const o = own(song, i), at = q => value(song, i, from + q), low = at(row.swell ? 2 : .25), end = at(x.bars - .001);
                if (i < 4 && !row.drums || !there0(song, from + .25, i) || o - low < .05) continue;
                const there = q => { let b = from + q, k = 0; while (b >= song.sections[k].bars) b -= song.sections[k++].bars; return sounds(song, song.sections[k], i); };
                const path = [.3, .5, .7, .9].filter(q => there(q*x.bars)).map(q => at(q*x.bars));
                assert(path.every((v, j) => !j || v >= path[j - 1] - .002), `${who} part ${i} rises: ${path}`);
                assert(low <= o*(row.soft || i == 5 ? .95 : .75) || row.swell, `${who} part ${i} shuts: ${o} ${low}`);
                // (lands: a jump, everything as open as it was made)
                row.swell || assert(end < o - .1*(o - low), `${who} part ${i} has something to land from: ${end} ${o}`);
                sounds(song, chorus, i) && assert(value(song, i, land) >= Math.min(o, .98) - .02, `${who} part ${i} lands open: ${value(song, i, land)} of ${o}`);
                sounds(song, chorus, i) && assert(value(song, i, land + 2) >= o*.8, `${who} part ${i} stays open`);
            }
            assert(going >= 2, who + ' moves ' + going);
            for (const i of [0, 4]) { assert(value(song, i, land - .1, 'hp') <= (song.instruments[i].hp || 0) + .001, who + ' keeps its low end'); x.hold && sounds(song, first, i) && !row.swell && assert(value(song, i, land - .1, 'vol') == 0 && value(song, i, land - x.hold - .1, 'vol') > .5 && value(song, i, land, 'vol') > .9, who + ' holds ' + i); }
        }
    });
    test(`${style}: not a note changes, and off means off`, () =>
    {
        for (const [song] of songs(style).slice(0, 10))
        {
            const off = g.repin(song, { move: 0 }), notes = s => JSON.stringify([s.patterns, s.order, s.sections.map(({ auto, ...x }) => x)]);
            assert.equal(notes(off), notes(song)); assert(!(g.arrangeLast().builds || []).length);
            const curves = s => JSON.stringify(s.sections.map(x => x.auto || [])); assert.equal(curves(g.songValidate(g.musicClone(song))), curves(song), 'as the player takes it');
        }
    });
}
test('New filters may take the build elsewhere, or bring one', () =>
{
    let moved = 0;
    for (const style of dance) for (const [song, trace] of songs(style).slice(0, 8)) { g.newMovement(song, seeded(5)); moved += JSON.stringify(g.arrangeLast().builds) != JSON.stringify(trace.builds); }
    assert(moved >= 8, 'in ' + moved + ' of 32');
});
