'use strict';

// Overnight 11, Task 4 (the piano critic's fault 2): a section hands over to the next one whatever its
// length. The left hand's walk fired on b%4 == 3 only, so a 10-bar A' or A'' (its last bar b == 9)
// never walked out: 0 of 22 such boundaries over seeds 1001-1040, against 86 of 88 out of 8-bar sections.

const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate']);
const songs = [...Array(200).keys()].map(k => P.generate('piano', {}, seeded(1001 + k)));

// a section's left hand as { step, pitch (semitones from the tonic) }
function leftOf(song, s)
{
    const scale = song.scale, n = scale.length, pitch = ([, d, , , a = 0]) => scale[(d%n + n)%n] + 12*Math.floor(d/n) + a;
    return s.patterns.map(p => song.patterns[Array.isArray(p) ? p[0] : p]).filter(p => p.inst == 0)
        .flatMap(p => p.notes.map(t => ({ step: t[0], pitch: pitch(t) })));
}
const walking = ['A', "A'", 'B', "B'", "A''"];

// every boundary out of a section of 8 bars or more, in the order the song is heard once (the outro after
// the loop): walked if the left hand's lowest note on the last bar's last beat is a step (1 or 2 semitones)
// from the next section's first bass, and moved from the beat before it (the piano6 test's walk, at a seam)
function boundaries()
{
    const out = [];
    for (const [k, song] of songs.entries())
    {
        if (song.edit.draws.feel == 'still')
            continue;
        const bar = song.beatsPerBar*4, order = song.order.map(i => song.sections[i]);
        order.forEach((s, i) =>
        {
            const next = order[i + 1];
            if (!next || !walking.includes(s.name) || s.bars < 8)
                return;
            const left = leftOf(song, s), low = (list, step) => Math.min(99, ...list.filter(x => x.step == step).map(x => x.pitch));
            const end = s.bars*bar, a = low(left, end - 8), b = low(left, end - 4), first = leftOf(song, next).filter(x => x.step == 0);
            // (the next bass: its lowest note, or the one an octave over it where that doubles it, as a last A's bass in octaves)
            const to = low(first, 0), near = t => Math.abs(b - t) <= 2 && b != t;
            out.push({ seed: 1001 + k, from: s.name, bars: s.bars, to: next.name, walks: a != b && (near(to) || first.some(x => x.pitch == to + 12) && near(to + 12)) });
        });
    }
    return out;
}
const all = boundaries(), rate = list => `${list.filter(x => x.walks).length} of ${list.length}`;

test('Piano: outside still songs, every section of 8 bars or more walks into what follows it, a step from its bass', () =>
{
    const walked = all.filter(x => x.walks).length;
    assert.ok(walked >= .9*all.length, `${walked} of ${all.length}`);
});

test('Piano: a 10-bar A\' or A" walks out too, into the next section and into the ending', () =>
{
    const ten = all.filter(x => x.bars == 10), ending = ten.filter(x => x.to == 'ending'), inside = ten.filter(x => x.to != 'ending');
    const ok = list => list.filter(x => x.walks).length >= .85*list.length;
    assert.ok(inside.length >= 50 && ending.length >= 50, `${inside.length} inside, ${ending.length} into the ending`);
    assert.ok(ok(inside) && ok(ending), `into the next section ${rate(inside)}, into the ending ${rate(ending)}; misses ${ten.filter(x => !x.walks).slice(0, 12).map(x => x.seed + ' ' + x.from + '>' + x.to).join(', ')}`);
});

// (the review of this fix: the chord-tone check that keeps a 10-bar section's walk off its held cadence note
// was applied to every phrase-end walk, and barred the leading tone, the 4th under a major chord, the 2nd under a
// minor one: walks inside a section that kept one direction fell from 34% to 22% (seeds 1001-1200). It belongs
// on the new walks only: those inside a section are as they were)
test('a walk inside a section (a phrase end, not its last bar) keeps its stepwise line', () =>
{
    let walks = 0, one = 0;
    for (const song of songs)
    {
        if (song.edit.draws.feel == 'still')
            continue;
        const bar = song.beatsPerBar*4;
        for (const s of song.order.map(i => song.sections[i]).filter(s => s.bars >= 8))
        {
            const left = leftOf(song, s), low = at => { const x = left.filter(q => q.step == at); return x.length ? Math.min(...x.map(q => q.pitch)) : null; };
            for (let b = 3; b < s.bars - 1; b += 4)
            {
                const w = [b*bar, (b + 1)*bar - 8, (b + 1)*bar - 4, (b + 1)*bar].map(low);
                if (w.includes(null) || w[1] == w[2])
                    continue;
                ++walks;
                const d = [w[1] - w[0], w[2] - w[1], w[3] - w[2]].map(Math.sign);
                d[0] == d[1] && d[1] == d[2] && ++one;
            }
        }
    }
    assert.ok(walks > 800, walks + ' walks');
    assert.ok(one/walks >= .33, `${one} of ${walks} inside walks keep one direction (${(100*one/walks).toFixed(1)}%; 34% before the fix)`);
});
