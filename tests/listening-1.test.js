'use strict';
// After the first listen to overnight 5 (2026-11-27): the user's verdicts, as changes.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'songValidate', 'songLayout', 'musicStyles', 'instrumentRender']);
const songs = (style, count = 30) => [...Array(count).keys()].map(k => P.songValidate(P.generate(style, {}, seeded(1001 + k))));

test('Lo-fi is tight: the kick on time, the snare at most 5 ms behind, swing at most a tenth', () =>
{
    for (const v of songs('lofi'))
    {
        assert.ok(!v.instruments[0].lag, `${v.name}: the kick lags ${v.instruments[0].lag}`);
        assert.ok((v.instruments[1].lag || 0) <= 5, `${v.name}: the snare lags ${v.instruments[1].lag}`);
        assert.ok(v.swing <= .1, `${v.name}: swing ${v.swing}`);
    }
});

test('Lo-fi\'s crackle is several pops, not one repeated', () =>
{
    for (const v of songs('lofi', 10).filter(v => v.instruments[3].type == 'crackle'))
    {
        const pitches = new Set(v.patterns.filter(p => p.inst == 3).flatMap(p => p.notes.map(x => x[1])));
        assert.ok(pitches.size >= 4, `${v.name}: ${pitches.size} crackle pitches`);
    }
    const crackle = { type: 'crackle', knobs: [.4, .3, .4] };
    const a = P.instrumentRender(crackle, 0, .03), b = P.instrumentRender(crackle, 5, .03);
    let diff = 0;
    for (let i = 0; i < Math.min(a.length, b.length); ++i) diff += Math.abs(a[i] - b[i]);
    assert.ok(diff > .01, `two pitches render the same pop (${diff})`);
});

// Chiptune's lead was harsh (the user, 2026-11-27: the square cuts through, its highs too loud
// against the lows): no 12.5% pulse on the lead or the counter, the lead lower, the mix's top eased
test('Chiptune\'s lead and counter are 25% or 50% pulses, and the master tone eases the top', () =>
{
    for (const v of songs('chiptune', 20))
    {
        for (const k of [5, 7])
            v.instruments[k].type == 'chip' && assert.ok(v.instruments[k].knobs[0] >= .28, `${v.name}: part ${k} duty ${v.instruments[k].knobs[0]}`);
        assert.ok(v.master.tone < .9, `${v.name}: master tone ${v.master.tone}`);
    }
});

// (from the first engine's tests, overnights 5 and 11: long openings and long goodbyes were what listeners skipped)
test('no style opens with more than 8 bars of intro', () =>
{
    for (const style of Object.keys(P.musicStyles))
        for (const v of songs(style))
        {
            const first = v.sections[v.order[0]];
            assert.ok(first.name != 'intro' || first.bars <= 8, `${style} ${v.name}: ${first.bars} bars`);
        }
});

test('Lo-fi says goodbye in 8 bars at most, the last 4 at most without a beat', () =>
{
    for (const v of songs('lofi', 40))
    {
        const secs = v.order.map(o => v.sections[o]), last = secs.map(s => /chorus/.test(s.name)).lastIndexOf(true), bars = list => list.reduce((a, s) => a + s.bars, 0);
        assert.ok(last > 0 && bars(secs.slice(last + 1)) <= 8, `${v.name}: ${bars(secs.slice(last + 1))} bars after the last chorus`);
        const l = P.songLayout(v), beat = Math.max(...l.notes.filter(n => n.inst <= 2).map(n => Math.floor(n.step/l.barSteps)));
        assert.ok(bars(secs) - 1 - beat <= 4, `${v.name}: ${bars(secs) - 1 - beat} bars without a beat at the end`);
    }
});
