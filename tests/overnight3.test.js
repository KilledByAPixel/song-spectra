'use strict';
// Overnight 3: properties every generated style keeps (docs/plan-overnight-3.md).
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'songValidate', 'songLayout']);
const styles = ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'techno', 'house', 'jazzhop'];

// the bars of a song in which no note sounds (onset to its end, before release or reverb)
function silentBars(song)
{
    const l = P.songLayout(song), bar = l.barSteps*l.stepSamples, bars = Math.round(l.length/bar), on = new Uint8Array(bars + 1);
    for (const n of l.notes)
        if (song.instruments[n.inst].vol)
            for (let b = Math.floor(n.time/bar); b <= Math.min(bars, Math.floor((n.time + Math.max(1, n.length) - 1)/bar)); ++b)
                on[b] = 1;
    return [...Array(bars).keys()].filter(b => !on[b]);
}

test('no style writes a bar of silence (60 songs each)', () =>
{
    for (const style of styles)
    {
        const rng = seeded(style.length*101);
        for (let k = 0; k < 60; ++k)
        {
            const song = P.songValidate(P.generate(style, {}, rng)), quiet = silentBars(song);
            assert.deepStrictEqual(quiet, [], `${style} song ${k}: bars ${quiet.join(', ')} are silent`);
        }
    }
});

test('every style ends: a written ending after the loop', () =>
{
    for (const style of styles)
        for (let seed = 1; seed <= 20; ++seed)
        {
            const song = P.songValidate(P.generate(style, {}, seeded(seed)));
            assert.ok(song.loopEnd < song.order.length, `${style} ${seed}: no ending`);
            assert.strictEqual(song.sections[song.order[song.order.length - 1]].name, 'ending', `${style} ${seed}`);
        }
});

test('a kit\'s hats are in a choke group; a style with no kit keeps its own drums', () =>
{
    const kitTypes = ['boomkick', 'punchkick'];
    let kits = 0;
    for (const style of styles)
        for (let seed = 1; seed <= 30; ++seed)
        {
            const song = P.songValidate(P.generate(style, {}, seeded(seed))), kick = song.instruments[0].type;
            if (kitTypes.includes(kick))
            {
                ++kits;
                const hats = song.instruments.filter(i => i.type == 'ahat');
                // (a style whose hat is a shaker keeps it: only a kit's hats are choked)
                assert.ok(hats.every(h => h.chokeGroup == 1), `${style} ${seed}: hats not choked`);
            }
            style == 'chiptune' && assert.strictEqual(kick, 'akick');
        }
    assert.ok(kits > 60, kits + ' songs on a kit');
});

// LINEUP AS FORM (mc-arrangement-arch §5: in 59 of 59 real arrangements a part enters part way
// and a part leaves early): every band style, every song. A part enters late if its first note
// is a bar or more after the song's first; leaves early if its last note before the ending is
// in a bar ending a bar or more before the ending. (Overnight 4: Techno too, its intro bringing
// the bass in over the beat and its last section thinning before the outro.)
test('every song brings a part in late and takes one out early (300 songs a style)', () =>
{
    for (const style of styles)
    {
        const rng = seeded(style.length*307);
        for (let k = 0; k < 300; ++k)
        {
            const song = P.songValidate(P.generate(style, {}, rng)), l = P.songLayout(song), bar = l.barSteps*l.stepSamples;
            const endAt = song.loopEnd < song.order.length ? l.sections[song.loopEnd].start - Math.round(.025*44100) : l.length, first = Math.min(...l.notes.map(n => n.time));
            // (the ending's own notes, nudged up to 20 ms early by a part's timing variation, are the
            // ending's: hence the 25 ms)
            let late = 0, early = 0;
            for (let i = 0; i < song.instruments.length; ++i)
            {
                const mine = l.notes.filter(n => n.inst == i && n.time < endAt);
                if (!mine.length)
                    continue;
                mine[0].time - first >= bar && ++late;
                endAt - mine[mine.length - 1].time >= 2*bar && ++early;
            }
            assert.ok(late && early, `${style} song ${k}: ${late} part(s) in late, ${early} out early`);
        }
    }
});
