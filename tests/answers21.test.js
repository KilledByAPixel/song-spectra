'use strict';
// Overnight 21: where the arpeggio is an answer and no motor, it used to be gone from the last chorus, whose second voice took its line: the
// fullest chorus had one part fewer than the one before. finalArp brings it back; finalAnswers keeps it out of the second voice's own words.
const test = require('node:test'), assert = require('node:assert/strict');
const { P, seeded, songWith } = require('../tools/studio/studio-check.js'), habit = require('../tools/studio/habits.js');
const words = list => list.map(n => ({ at: n.at, end: n.at + n.len })).sort((a, b) => a.at - b.at).reduce((w, n) => { const l = w[w.length - 1]; l && n.at - l.last < 6 ? (l.last = n.at, l.end = Math.max(l.end, n.end)) : w.push({ at: n.at, last: n.at, end: n.end }); return w; }, []);

for (const style of ['house', 'lofi', 'dnb', 'jazzhop'])
    test(`${style}: the last chorus has its answers too, and none of them talks over a second voice that moves`, () =>
    {
        assert(P.studioLibrary[style].finalArp && P.studioLibrary[style].finalAnswers);
        let songs = 0, told = 0;
        for (let seed = 1; seed <= 40; ++seed)
        {
            const last = habit.read(P.generate(style, {}, seeded(seed))).filter(s => /chorus|drop/.test(s.name)).pop(), second = [...new Set(last.of(9).map(n => n.at))];
            if (!second.length) continue;
            const said = words(last.of(7)); ++songs, told += said.length > 0;
            for (const w of said)
                assert(second.filter(at => at >= w.at - 2 && at < w.end + 2).length < 2, `${style} ${seed}: an answer at step ${w.at} of the last chorus, over the second voice`);
        }
        assert(songs >= 25 && told >= songs*.4, `${told} of ${songs} last choruses with an answer`);
    });

test('Techno: the arpeggio does not fall in the cracks of the riff', () =>
{
    // (a note of it a sixteenth beside one of the riff, in the same octave, bar after bar: two lines that blur into one that stumbles)
    const songs = [...Array(60).keys()].map(i => habit.read(P.generate('techno', {}, seeded(i + 1)))), share = song =>
    {
        let beside = 0, all = 0;
        for (const z of song.filter(s => /chorus|drop/.test(s.name)))
        {
            const riff = new Map(z.of(5).map(n => [n.at, n.p])), at = new Set(z.of(7).map(n => n.at)), arp = riff.size ? z.of(7).filter(n => !(at.has(n.at - 1) && at.has(n.at + 1))) : [];
            all += arp.length, beside += arp.filter(n => !riff.has(n.at) && [n.at - 1, n.at + 1].some(t => riff.has(t) && Math.abs(riff.get(t) - n.p) < 12)).length;
        }
        return all < 12 ? 0 : beside/all;
    };
    const shares = songs.map(share), crowded = shares.filter(s => s > .5).length;
    assert(crowded <= 1, `${crowded} of 60 songs with more than half of it beside the riff: ${shares.filter(s => s > .5).map(s => s.toFixed(2)).join(' ')}`);
});

test('Drum and bass, Techno: no form keeps the tune back for more than six bars', () =>
{
    // (one form of each made a listener wait eight bars, twelve and sixteen seconds, for the first word of it)
    for (const style of ['dnb', 'techno'])
        for (const form of P.studioLibrary[style].forms)
        {
            const waits = [];
            for (let seed = 1; waits.length < 4; ++seed)
            {
                const song = habit.read(songWith(style, { sForm: form.id }, seed).song); let bars = 0, at = null;
                for (const s of song) { if (s.of(5).length) { at = bars + Math.min(...s.of(5).map(n => n.at))/16; break; } bars += s.bars; }
                at === null || waits.push(at);
            }
            assert(Math.max(...waits) <= 6, `${style} ${form.id}: the tune comes after ${waits.map(w => w.toFixed(1)).join(', ')} bars`);
        }
});

test('Chiptune: where a chorus has chords of its own, they are the ones its tunes spell', () =>
{
    // (chi-l4's fourth bar went home under three tunes that all spell its dominant, leading tone and all)
    const lib = P.studioLibrary.chiptune, mod = (a, n) => ((a % n) + n) % n;
    for (const l of lib.loops.filter(l => l.chorus))
        for (const h of lib.hooks.filter(h => h.strategy != 'groove' && h.loops && h.loops.includes(l.id)))
        {
            const m = songWith('chiptune', { sHook: h.id, sLoop: l.id }, 5), all = habit.read(m.song), k = all.findIndex(s => /chorus/.test(s.name)), z = all[k];
            for (let b = 0; b < z.bars; ++b)
            {
                const c = m.trace[k].events.filter(e => e.at <= b*16).pop().chord, tones = c.tones.slice(0, 4).map(x => mod(x, 12)), notes = z.of(5).filter(n => n.at >> 4 == b && (n.len >= 3 || n.at%4 == 0)), time = notes.reduce((s, n) => s + n.len, 0);
                const pc = n => mod(n.p - m.song.key, 12), away = notes.filter(n => !tones.includes(pc(n))), off = away.reduce((s, n) => s + n.len, 0), rubs = away.some(n => tones.some(x => [1, 11].includes(mod(pc(n) - x, 12)))); // (a sixth or a ninth held over a chord is colour)
                assert(time < 5 || off < time*.8 || !rubs, `${l.id} ${h.id}: bar ${b + 1} of the chorus, ${off} of ${time} steps of the tune off its chord`);
            }
        }
});
