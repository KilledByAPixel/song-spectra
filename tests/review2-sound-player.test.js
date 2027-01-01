'use strict';
// The player: a mono synth's wave stands on the middle; notes under a slowing tempo join; the longest song counts its slowing; what is struck before the loop
// comes round is muted at the chord changes after it
const test = require('node:test'), assert = require('assert'), { loadAll } = require('./load.js');
const g = loadAll(['instrumentRender', 'monoVoices', 'synthHz', 'musicRate', 'songValidate', 'songLayout', 'songMaxSeconds', 'musicBake']), R = g.musicRate;

test('every voice of the mono synth stands on the middle, its offset under 3% of its peak', () =>
{
    for (const type of Object.keys(g.monoVoices))
        for (const pitch of [-29, -24, -12, 0])
        {
            const x = g.instrumentRender({ type, knobs: [.5, .5, .5], voiceRev: 2 }, pitch, 1.5, 3), peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0), two = 2*R/g.synthHz(pitch); // (two turns: some have a part an octave under)
            for (const at of [.15, .3, .6, 1.2])
            {
                const from = Math.round(at*R), n = Math.round(two*Math.max(3, Math.round(.1*R/two))); let sum = 0;
                for (let i = from; i < from + n; ++i) sum += x[i];
                assert(Math.abs(sum/n) < .03*peak, `${type} at ${pitch}, ${at} s: ${(100*sum/n/peak).toFixed(1)}%`);
            }
        }
});
test('notes written to join do so where the tempo slows too, with rubato and without', () =>
{
    for (const more of [{ ritard: .25 }, { ritard: 1 }, { ritard: .5, timeMap: { phrase: 4, amount: .05 } }])
    {
        const layout = g.songLayout(g.songValidate({ v: 1, bpm: 80, instruments: [{ type: 'strings', voiceRev: 2 }], patterns: [{ inst: 0, bars: 1, notes: [[0, 0, 8], [8, 2, 8]] }], sections: [{ bars: 4, patterns: [[0, 0, 4]], ...more }], order: [0] }));
        layout.notes.forEach((n, i, all) => i && assert(Math.abs(all[i - 1].time + all[i - 1].length - n.time) <= 1, `${JSON.stringify(more)}: note ${i} starts ${((n.time - all[i - 1].time - all[i - 1].length)/R*1e3).toFixed(0)} ms after the one before lets go`));
        // (and the last is held to the end of the written bars)
        const last = layout.notes[7]; assert(Math.abs(last.time + last.length - layout.timeAt(0, 4)) <= 1);
    }
});
test('a song is at most five minutes long with its slowing counted', () =>
{
    const long = (bars, order, ritard = 1) => { const s = g.songValidate({ v: 1, bpm: 60, instruments: [{ type: 'sub' }], patterns: [{ inst: 0, notes: [[0]] }], sections: [{ bars, patterns: [0], ritard }, { bars, patterns: [0] }], order }), l = g.songLayout(s); return [l.length/R, s.order.length, s.sections[0].bars]; };
    for (const [bars, order] of [[25, [0, 0, 0]], [25, [0, 1, 0]], [64, [0]], [60, [0, 0]]])
        assert(long(bars, order)[0] <= g.songMaxSeconds + .01, `${bars} bars, ${order}: ${long(bars, order)[0]} s`);
    assert.equal(long(25, [0, 0, 0])[1], 2); assert.equal(long(25, [1, 1, 1])[1], 3); // (no shorter than it has to be)
});
test('over the loop\'s seam a struck note is muted at the next chord change, as it is anywhere else', () =>
{
    // (240 bpm, a bar a second. Struck in the loop's last step, where the chord goes on over the seam and changes a bar later; and the same strike and chords inside the song)
    const made = (place, chords) => ({ v: 1, bpm: 240, seed: 1, master: { drive: 0 }, instruments: [{ type: 'bell', voiceRev: 2, knobs: [.5, 1, .3] }], patterns: [{ inst: 0, notes: [[15, 0, 1]] }], sections: [{ bars: 4, chords, patterns: [place] }], order: [0] });
    const level = (x, bar) => { let s = 0; for (let i = 0; i < 2000; ++i) s += x[(Math.round(bar*R) + i)%x.length]**2; return Math.sqrt(s/2000); };
    const over = g.musicBake(made([0, 3, 4], [0, 3, 4, 0]), { premaster: true }).samples[0], inside = g.musicBake(made([0, 1, 2], [3, 0, 0, 4]), { premaster: true }).samples[0];
    assert(level(over, 4.5) > .005 && level(inside, 2.5) > .005, 'it rings on while the chord stays');
    for (const after of [1.25, 1.5]) { const a = level(over, 4 + after), b = level(inside, 2 + after); assert(b < 1e-4 && a < 1e-4, `${after} bars on: ${a.toFixed(5)}, inside the song ${b.toFixed(5)}`); }
});
