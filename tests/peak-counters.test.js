'use strict';

// Overnight 11, Task 4: the chorus or drop counter is a line you hear (the critics: house #2, lofi #1, ambient #1).
// Over seeds 1001-1040 each peak's counter (slot 7) and second voice (slot 9) as they sound (the layout, after the
// voice cap), with the arranger's plan: which extra the form featured there and the counter's role.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'songValidate', 'songLayout', 'arrangeLast']);

const cache = {};
function peaksOf(style)
{
    if (cache[style])
        return cache[style];
    const out = { peaks: [], songs: [] };
    for (let seed = 1001; seed <= 1040; ++seed)
    {
        const song = P.generate(style, {}, seeded(seed)), plan = P.arrangeLast(), v = P.songValidate(song), l = P.songLayout(v);
        const at = (pos, inst) => l.notes.filter(x => x.position == pos && x.inst == inst && v.instruments[inst].type != 'none');
        const onsets = (pos, inst) => new Set(at(pos, inst).map(x => Math.round(x.step))).size;
        const sections = v.order.map((_, pos) => ({ seed, pos, ...plan[pos], counterNpb: at(pos, 7).length/plan[pos].bars, secondNpb: at(pos, 9).length/plan[pos].bars,
            chordOnsets: onsets(pos, 6)/plan[pos].bars }));
        out.songs.push({ seed, sections });
        out.peaks.push(...sections.filter(s => s.peak));
    }
    return cache[style] = out;
}
const mean = a => a.reduce((x, y) => x + y, 0)/a.length;

// House #2: the first drop barely outgrew the verse: its counter a sparse 'answer' (0 notes in most of its drops) or a
// slow guide tone, and its chords no busier than the verse's (an off-beat comp went to a thinner one)
test('house: a drop that features the counter has a moving line: 3+ notes a bar on average, under 1.5 in no more than 10%', () =>
{
    const featured = peaksOf('house').peaks.filter(s => s.featured == 'counter'), npb = featured.map(s => s.counterNpb);
    assert.ok(featured.length >= 20, `${featured.length} drops feature the counter`);
    assert.ok(mean(npb) >= 3, `the featured drop counter plays ${mean(npb).toFixed(2)} notes a bar`);
    const thin = featured.filter(s => s.counterNpb < 1.5);
    assert.ok(thin.length <= .1*featured.length, `${thin.length}/${featured.length} thin: ${thin.map(s => s.seed + ':' + s.counter + ':' + s.counterNpb.toFixed(2)).join(' ')}`);
});

test('house: the first drop\'s chords strike at least as often as the first verse\'s, in every song', () =>
{
    const thinner = [];
    for (const { seed, sections } of peaksOf('house').songs)
    {
        const verse = sections.find(s => s.kind == 'verse'), drop = sections.find(s => s.peak);
        verse && drop && drop.chordOnsets < verse.chordOnsets - .05 && thinner.push(`${seed}: ${verse.rhythm} ${verse.chordOnsets.toFixed(2)} -> ${drop.rhythm} ${drop.chordOnsets.toFixed(2)}`);
    }
    assert.deepStrictEqual(thinner, []);
});

// Lo-fi #1: a chorus's counter was near-silent, about one note a bar: a sparse 'answer' or one held guide tone a chord
// (its kalimba and piano are struck, but the plucked figures went only to a 'pluck' counter), and its extra line (counter
// or second voice) under 1.5 notes a bar in a quarter of the choruses
test('lofi: a chorus that features the counter has a moving line: 3+ notes a bar on average, under 1.5 in no more than 10%, in more than one shape', () =>
{
    const featured = peaksOf('lofi').peaks.filter(s => s.featured == 'counter'), npb = featured.map(s => s.counterNpb);
    assert.ok(featured.length >= 20, `${featured.length} choruses feature the counter`);
    assert.ok(mean(npb) >= 3, `the featured chorus counter plays ${mean(npb).toFixed(2)} notes a bar`);
    const thin = featured.filter(s => s.counterNpb < 1.5);
    assert.ok(thin.length <= .1*featured.length, `${thin.length}/${featured.length} thin: ${thin.map(s => s.seed + ':' + s.counter + ':' + s.counterNpb.toFixed(2)).join(' ')}`);
    const shapes = {};
    featured.forEach(s => shapes[s.counter] = (shapes[s.counter] || 0) + 1);
    assert.ok(Object.values(shapes).filter(k => k >= .15*featured.length).length >= 2, 'a menu, not one recipe: ' + JSON.stringify(shapes));
});

test('lofi: a chorus\'s extra line (counter or second voice) is under 1.5 notes a bar in no more than 10% of choruses', () =>
{
    const peaks = peaksOf('lofi').peaks, thin = peaks.filter(s => s.counterNpb + s.secondNpb < 1.5);
    assert.ok(thin.length <= .1*peaks.length, `${thin.length}/${peaks.length}: ${thin.map(s => s.seed + ':' + s.featured).join(' ')}`);
});
