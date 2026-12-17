'use strict';
// After the first listen to overnight 5 (2026-11-27): the user's verdicts, as changes.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'songValidate', 'musicStyles', 'instrumentRender']);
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

// in-sen (Action, Techno): a triad on its flat second or fifth stacked a semitone, often an octave
// apart (a minor ninth, a major seventh): the clash the user disliked in Adventure
test('a triad never holds a semitone, at any octave; in-sen\'s flat second is a major triad', () =>
{
    const B = loadAll(['blockChordTones']), inSen = [0, 1, 5, 7, 8];
    const clash = (tones, scale) => { const n = scale.length, at = d => scale[((d % n) + n) % n] + 12*Math.floor(d/n);
        return tones.some((a, i) => tones.some((b, j) => j > i && [1, 11].includes(((at(b) - at(a)) % 12 + 12) % 12))); };
    for (const voicing of ['triad', 'open', 'sus'])
        for (let root = 0; root < 5; ++root)
            assert.ok(!clash(B.blockChordTones(voicing, root, inSen), inSen), `${voicing} on ${root}: ${B.blockChordTones(voicing, root, inSen)}`);
    assert.deepStrictEqual(B.blockChordTones('triad', 1, inSen), [1, 2, 4]);
    assert.deepStrictEqual(B.blockChordTones('triad', 0, [0, 2, 4, 5, 7, 9, 11]), [0, 2, 4]); // (a major scale's triads unchanged)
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
