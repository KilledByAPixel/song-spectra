'use strict';
// Overnight 11 (Task 4, Lo-fi #3: .superpowers/overnight-11/critics/lofi.md): lo-fi spent a median
// 27 s (17% of the song, ritard counted) after its last chorus winding down. The 'beats' journey's
// 4-bar outro (kick and snare out half way) was followed by an 8-bar fade with no drums at all: 12
// bars, 36-46 s, the last 8 without a beat. The fix: a form that already wound down in an outro gets
// a short fade (two bars then home, the hats through them), and lo-fi's plain fade is 4, 6 or 8 bars
// (t.ending.fadeBars). The ending still resolves (tools/development.js: tonic chord, tonic bass, the
// lead held a beat), and ambient's own 8-bar fade is as it was.
const test = require('node:test'), assert = require('node:assert');
const D = require('../tools/development.js');
const { loadAll, seeded } = require('./load.js');
const G = loadAll(['generate', 'songValidate', 'songLayout', 'musicRate', 'musicStyleNamed']);

const tails = style =>
{
    const out = [];
    for (let seed = 1001; seed <= 1040; ++seed)
    {
        const raw = G.generate(style, {}, seeded(seed)), song = G.songValidate(JSON.parse(JSON.stringify(raw))), l = G.songLayout(song);
        const secs = song.order.map(o => song.sections[o]), barSteps = song.beatsPerBar*song.stepsPerBeat;
        let lastPeak = -1;
        secs.forEach((s, i) => /chorus|drop/.test(s.name) && (lastPeak = i));
        const bars = secs.reduce((a, s) => a + s.bars, 0), tailBars = secs.slice(lastPeak + 1).reduce((a, s) => a + s.bars, 0);
        const total = l.length/G.musicRate, from = lastPeak + 1 < l.sections.length ? l.sections[lastPeak + 1].start/G.musicRate : total;
        // (the beat: kick, snare and hat, slots 0-2; the crackle in slot 3 is a bed, not the beat)
        const beatBars = new Set(l.notes.filter(n => n.inst <= 2).map(n => Math.floor(n.step/barSteps)));
        let dry = 0;
        for (let b = bars - 1; b >= 0 && !beatBars.has(b); --b)
            ++dry;
        out.push({ seed, tailBars, share: (total - from)/total, dry, names: secs.slice(lastPeak + 1).map(s => s.name + s.bars).join('+'), ending: D.measure(raw, G.musicStyleNamed(style)).ending });
    }
    return out;
};
const lofi = tails('lofi');
const median = list => { const s = [...list].sort((a, b) => a - b); return s.length % 2 ? s[s.length >> 1] : (s[s.length/2 - 1] + s[s.length/2])/2; };

test('lo-fi: no more than 8 bars after the last chorus (an outro and a long fade no longer stack)', () =>
{
    const long = lofi.filter(r => r.tailBars > 8).map(r => `${r.seed} ${r.names}`);
    assert.deepStrictEqual(long, []);
});

test('lo-fi: the beat drops out late: at most 4 bars at the end without kick, snare or hat', () =>
{
    const dry = lofi.filter(r => r.dry > 4).map(r => `${r.seed} ${r.names}: ${r.dry} bars`);
    assert.deepStrictEqual(dry, []);
});

test('lo-fi: the tail is a median 15% of the song or less (it was 17%), and varies in length', () =>
{
    const m = median(lofi.map(r => r.share));
    assert.ok(m <= .15, `median tail share ${m.toFixed(3)}`);
    assert.ok(new Set(lofi.map(r => r.tailBars)).size >= 3, `tail lengths ${[...new Set(lofi.map(r => r.tailBars))]}`);
});

test('lo-fi: every ending still resolves (tonic chord, tonic bass, the lead held a beat)', () =>
{
    const open = lofi.filter(r => !(r.ending.tonicChord && r.ending.tonicBass && r.ending.leadHeld)).map(r => `${r.seed} ${JSON.stringify(r.ending)}`);
    assert.deepStrictEqual(open, []);
});

test("ambient keeps its own ending: an 8-bar fade", () =>
{
    const other = tails('ambient').filter(r => !/ending8$/.test(r.names)).map(r => `${r.seed} ${r.names}`);
    assert.deepStrictEqual(other, []);
});
