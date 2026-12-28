'use strict';
// Overnight 21: a tune is written bar by bar over its loop's chords, and a loop may have others for its chorus, its last chorus and its break. A line
// written over the wrong list spells another chord than the band plays: right notes in the wrong bar. Every tune over each of its loops, all of its song.
const test = require('node:test'), assert = require('node:assert/strict');
const { P, songWith } = require('../tools/studio/studio-check.js'), habit = require('../tools/studio/habits.js');
const mod = (a, n) => ((a % n) + n) % n;

// a bar's strong notes (three steps or more, or on a beat) are for most of their time no tone of its chord, and a good part of that rubs a half
// step against what the chords and the bass play meanwhile
function strays(style, lib = P.studioLibrary[style])
{
    const found = []; let bars = 0;
    for (const h of lib.hooks.filter(h => h.strategy != 'groove')) for (const l of lib.loops.filter(l => !h.loops || h.loops.includes(l.id)))
    {
        const m = songWith(style, { sHook: h.id, sLoop: l.id }, 5), t = m.trace;
        if (t.studio.hook != h.id || t.studio.loop != l.id) continue;
        habit.read(m.song).forEach((z, k) =>
        {
            for (let b = 0; b < z.bars; ++b)
            {
                const strong = z.of(5).filter(n => n.at >> 4 == b && (n.len >= 3 || n.at%4 == 0));
                let time = 0, off = 0, rub = 0;
                for (const n of strong)
                {
                    // (a note in the bar's last two steps belongs to the chord it leads into)
                    const e = t[k].events.filter(e => e.at <= n.at + (n.at%16 > 13 ? 2 : 0)).pop();
                    if (!e) continue;
                    const pc = mod(n.p - m.song.key, 12), tones = (e.chord.tones || []).slice(0, 4).map(x => mod(x, 12));
                    time += n.len;
                    if (tones.includes(pc)) continue;
                    off += n.len;
                    [6, 4].some(q => z.of(q).some(x => x.at < n.at + n.len && x.at + x.len > n.at && [1, 11].includes(mod(pc - (x.p - m.song.key), 12)))) && (rub += n.len);
                }
                bars += strong.length > 0;
                time >= 5 && off >= time*.6 && rub >= time*.3 && found.push(`${h.id} over ${l.id}, ${z.name} (section ${k}) bar ${b + 1}`);
            }
        });
    }
    return { found, bars };
}

// (a held ninth over a seventh chord is these two styles' own colour; the others have a few in passing)
for (const [style, most] of Object.entries({ synthwave: 5, house: 5, dnb: 5, chiptune: 3, techno: 5, ambient: 3, piano: 4, lofi: 9, jazzhop: 11 }))
    test(`${style}: hardly a bar of any tune spells another chord than the band plays`, () =>
    {
        const { found, bars } = strays(style);
        assert(bars > 500, `only ${bars} bars with a tune`);
        assert(found.length <= most, `${found.length} of ${bars}:\n${found.join('\n')}`);
    });

test('the measure finds tunes a bar away from their chords', () =>
{
    const loops = P.studioLibrary.chiptune.loops, right = loops.map(l => l.chorus);
    loops.forEach(l => { const c = l.chorus || l.chords; l.chorus = [...c.slice(1), c[0]]; });
    try { const { found } = strays('chiptune'); assert(found.length > 20, `only ${found.length} found`); }
    finally { loops.forEach((l, i) => right[i] ? l.chorus = right[i] : delete l.chorus); }
});
