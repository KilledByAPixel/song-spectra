'use strict';
// Overnight 21: two readers of finished songs found the tune hidden: its long notes stood on the very key the pads held.
// That voice of the chord goes an octave down, or leaves the tone to the tune. And Piano's last chord is a chord.
const test = require('node:test'), assert = require('node:assert/strict');
const { loadAll, seeded } = require('./load.js'), habit = require('../tools/studio/habits.js');
const G = loadAll(['generate', 'musicBuild', 'musicStyles', 'studioLibrary', 'songValidate', 'songLayout', 'arrangeLast', 'studioClean']);
const songs = (style, n) => Array.from({ length: n }, (_, k) => habit.read(G.generate(style, {}, seeded(k + 1))));

for (const [style, most] of [['synthwave', .05], ['dnb', .05], ['lofi', .04], ['ambient', .07]])
    test(`${style}: the tune's long notes are seldom on a key the pads hold`, () =>
    {
        let on = 0, all = 0;
        for (const song of songs(style, 50))
            for (const s of song)
                for (const n of s.of(5).filter(n => n.len >= 3))
                    ++all, on += s.of(6).some(p => p.p == n.p && Math.min(p.at + p.len, n.at + n.len) - Math.max(p.at, n.at) >= Math.min(3, n.len*.5));
        assert(all > 500 && on/all < most, `${on} of ${all}`);
    });

test('a chord voice on the tune\'s own key goes an octave down, or out where three others stay; a short touch changes nothing', () =>
{
    const chord = { root: 0, intervals: [0, 4, 7], tones: [0, 4, 7], pad: [0, 4, 7] }, pad = list => list.map(pitch => ({ step: 0, len: 16, vel: .7, pitch }));
    const clean = (chords, lead) =>
    {
        const parts = { kick: [], snare: [], hat: [], perc: [], bass: [], chords: pad(chords), lead, arp: [], second: [] };
        G.studioClean(parts, () => chord, 0, () => false);
        return parts.chords.filter(x => x.step == 0).map(x => x.pitch).sort((a, b) => a - b).join(' ');
    };
    const note = len => [{ step: 0, len, vel: .8, pitch: 16 }];
    assert.equal(clean([0, 7, 16], note(8)), '0 4 7', 'room an octave down');
    assert.equal(clean([0, 4, 7, 16], note(8)), '0 4 7', 'no room, and three others carry the chord');
    assert.equal(clean([0, 4, 16], note(8)), '0 4 16', 'no room, and too few others: it stays');
    assert.equal(clean([0, 7, 16], note(2)), '0 7 16', 'a short note only touches it');
    // (B2 as a break's root, the tune on E flat 4: an E flat 3 would stand a third over that root, which is mud down there)
    const e = [{ step: 0, len: 8, vel: .8, pitch: 6 }];
    assert.equal(clean([-10, -3, 1, 6], e), '-10 -3 1', 'not to within a third of a root under C3');
    assert.equal(clean([-6, 1, 6], [{ ...e[0], pitch: 6 }]), '-6 1 6', 'no room over its own octave');
});

test('Piano ends on a chord, however high the last word was sung', () =>
{
    let thin = 0;
    for (const song of songs('piano', 150))
    {
        const s = song[song.length - 1], end = s.bars*16 - 8;
        thin += new Set([4, 5, 6].flatMap(x => s.of(x)).filter(n => n.at + n.len >= end).map(n => (n.p%12 + 12)%12)).size < 3;
    }
    assert(thin <= 3, thin + ' of 150 end on fewer than three tones');
});
