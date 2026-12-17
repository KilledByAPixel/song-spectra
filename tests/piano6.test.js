'use strict';

// Overnight 6's piano lane: the lyrical Piano songs develop (docs/plan-overnight-6.md): a climax
// over A, a left hand that changes, answers at phrase ends, harmony that travels, fuller returns.

const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'reroll', 'songValidate', 'harmonyParse']);
const songs = [...Array(200).keys()].map(k => P.generate('piano', {}, seeded(1001 + k)));

// a song's sections in order, each hand's notes as { step, pitch (semitones from the tonic), len, vel }
function read(song)
{
    const scale = song.scale, n = scale.length, pitch = ([, d, , , a = 0]) => scale[(d%n + n)%n] + 12*Math.floor(d/n) + a;
    return song.order.map(i => song.sections[i]).map(s =>
    {
        const patterns = s.patterns.map(p => song.patterns[Array.isArray(p) ? p[0] : p]);
        const hand = inst => patterns.filter(p => p.inst == inst).flatMap(p => p.notes.map(t => ({ step: t[0], len: t[2], vel: t[3], pitch: pitch(t) })))
            .sort((a, b) => a.step - b.step || b.pitch - a.pitch);
        return { name: s.name, bars: s.bars, chords: s.chords, gain: s.gain, left: hand(0), right: hand(1) };
    });
}
const barOf = song => song.beatsPerBar*4;
const within = (notes, bar, from, to) => notes.filter(x => x.step >= from*bar && x.step < to*bar);
const top = notes => Math.max(-99, ...notes.map(x => x.pitch));

// ---- 1: a climax that climaxes ----
test('Piano: the climax of A" tops A, and is the loudest place of its section', () =>
{
    let topped = 0, loudest = 0;
    for (const song of songs)
    {
        const list = read(song), bar = barOf(song), A = list.find(s => s.name == 'A'), A3 = list.find(s => s.name == "A''");
        top(within(A3.right, bar, 4, 6)) >= top(A.right) + 2 && ++topped;
        // (the right hand's loudest note, its velocity with the section's gain)
        const level = (from, to) => Math.max(0, ...within(A3.right, bar, from, to).map(q => q.vel*(A3.gain[0] + (A3.gain[1] - A3.gain[0])*q.step/(A3.bars*bar))));
        level(4, 6) > level(0, 4) && level(4, 6) > level(6, 10) && ++loudest;
    }
    assert.ok(topped >= 185, `A" tops A in ${topped} of 200`);
    assert.ok(loudest >= 150, `A" is loudest at its climax in ${loudest} of 200`);
});
test('Piano: B climbs over A (but for a low B)', () =>
{
    let all = 0, over = 0;
    for (const song of songs)
    {
        if (song.edit.draws.plan == 'rondo')
            continue;
        const list = read(song), bar = barOf(song);
        ++all, top(within(list.find(s => s.name == 'B').right, bar, 2, 4)) >= top(list.find(s => s.name == 'A').right) + 2 && ++over;
    }
    assert.ok(over >= .9*all, `${over} of ${all}`);
});

// ---- 2: the left hand develops ----
const rhythm = (notes, bar, b) => [...new Set(within(notes, bar, b, b + 1).map(x => x.step - b*bar))].join();
// (a bar's figure: its rhythm and the order of its pitches, whatever the chord)
const figure = (notes, bar, b) => { const x = within(notes, bar, b, b + 1), p = [...new Set(x.map(n => n.pitch))].sort((a, c) => a - c); return x.map(n => n.step - b*bar + ':' + p.indexOf(n.pitch)).join(); };
test('Piano: the left hand repeats under 45% of its bars, and not in B what it played in A', () =>
{
    let bars = 0, repeats = 0, same = 0, second = 0, all = 0;
    for (const song of songs)
    {
        const list = read(song), bar = barOf(song), seen = new Set, A = list.find(s => s.name == 'A'), B = list.find(s => s.name == 'B');
        for (const s of list)
            for (let b = 0; b < s.bars; ++b)
            {
                const key = within(s.left, bar, b, b + 1).map(x => [x.step - b*bar, x.pitch, x.len].join()).join(' ');
                key && (++bars, seen.has(key) && ++repeats, seen.add(key));
            }
        const still = song.edit.draws.feel == 'still';
        // (bar 3 of each: bar 4 walks, and some plans start A without the left hand)
        !still && rhythm(A.left, bar, 2) == rhythm(B.left, bar, 2) && within(A.left, bar, 2, 3).length == within(B.left, bar, 2, 3).length && ++same;
        if (!still)
            ++all, figure(B.left, bar, 2) != figure(B.left, bar, 4) && ++second;
    }
    assert.ok(repeats < .45*bars, `${repeats} of ${bars}`);
    assert.ok(same <= 8, `${same} songs play A's pattern in B`);
    assert.ok(second >= .8*all, `a second pattern in ${second} of ${all} B sections`);
});
test('Piano: outside still songs, A walks into its second phrase, a step from the next bass', () =>
{
    let all = 0, walks = 0;
    for (const song of songs.filter(s => s.edit.draws.feel != 'still'))
    {
        const bar = barOf(song), A = read(song).find(s => s.name == 'A'), at = step => Math.min(99, ...A.left.filter(x => x.step == step).map(x => x.pitch));
        ++all, Math.abs(at(4*bar - 4) - at(4*bar)) <= 2 && at(4*bar - 4) != at(4*bar) && at(4*bar - 8) != at(4*bar - 4) && ++walks;
    }
    assert.ok(walks >= .9*all, `${walks} of ${all}`);
});

// ---- 3: an answer at a phrase's end ----
const sounding = (list, x) => list.filter(n => n !== x && n.step < x.step + x.len && n.step + n.len > x.step);
test('Piano: a phrase of A that ends on a long note is answered under it (not in still songs), without a second', () =>
{
    let ends = 0, answered = 0, seconds = 0;
    for (const song of songs.filter(s => s.edit.draws.feel != 'still'))
    {
        const bar = barOf(song), list = read(song), A = list.find(s => s.name == 'A');
        for (let b = 0; b < A.bars; ++b)
        {
            const here = within(A.right, bar, b, b + 1), held = here.find(x => x.len >= 8 && x.pitch >= top(here.filter(y => y.step >= x.step)));
            if (held && here.some(x => x.step == b*bar && x.len >= bar - 4) )
                ++ends, here.some(x => x.step > held.step) && ++answered;
        }
        for (const s of list)
            for (const x of s.right)
                seconds += sounding(s.right, x).filter(y => y.pitch != x.pitch && Math.abs(y.pitch - x.pitch) <= 2).length/2;
    }
    assert.ok(answered >= .85*ends, `${answered} of ${ends}`);
    assert.ok(seconds <= 1, `${seconds} seconds inside the right hand`);
});

// ---- 4: harmony that travels ----
test('Piano: A" never has A\'s harmony, and six in ten A" lead into a chord by its own dominant', () =>
{
    let same = 0, led = 0, moving = 0;
    for (const song of songs)
    {
        const list = read(song), bar = barOf(song), A = list.find(s => s.name == 'A'), A3 = list.find(s => s.name == "A''"), scale = song.scale;
        const raised = s => within(s.left, bar, 1, 6).filter(x => { const pc = ((x.pitch%12) + 12)%12; return !scale.includes(pc) && !(song.edit.draws.scale == 'minor' && pc == 11); }).length;
        A3.chords.slice(0, 6).join() == A.chords.slice(0, 6).join() && raised(A3) == raised(A) && ++same;
        if (song.edit.draws.feel != 'still')
            ++moving, raised(A3) > 0 && ++led;
    }
    assert.ok(same <= 2, `${same} A" sections with A's harmony`);
    assert.ok(led >= .5*moving && led <= .8*moving, `${led} of ${moving}`);
});
test('Piano: a full close sounds its dominant\'s seventh in the left hand', () =>
{
    let all = 0, sounded = 0;
    for (const song of songs.filter(s => s.edit.draws.scale == 'major'))
    {
        const bar = barOf(song), A = read(song).find(s => s.name == 'A');
        // bar 7 of A: V (its fourth degree, the key's fourth, pitch class 5)
        if (A.chords[6] == 4)
            ++all, within(A.left, bar, 6, 7).some(x => ((x.pitch%12) + 12)%12 == 5) && ++sounded;
    }
    assert.ok(all > 50 && sounded >= .75*all, `${sounded} of ${all}`);
});

// ---- 5: fuller B and returns ----
test('Piano: in B, B\' and A" at most one bar in ten is a bare line', () =>
{
    let bars = 0, bare = 0;
    for (const song of songs)
        for (const s of read(song).filter(s => ['B', "B'", "A''"].includes(s.name)))
            for (let b = 0, bar = barOf(song); b < s.bars; ++b)
            {
                const here = within(s.right, bar, b, b + 1);
                here.length && (++bars, here.some(x => sounding(s.right, x).length) || ++bare);
            }
    assert.ok(bare <= .1*bars, `${bare} of ${bars}`);
});

// ---- 6: the details ----
test('Piano: A\' and A" close in their own bars; no two left-hand notes on one key at once; no hook\'s head hangs on its approach', () =>
{
    let same = 0, doubles = 0;
    for (const song of songs)
    {
        const bar = barOf(song), list = read(song), A = list.find(s => s.name == 'A'), close = s => JSON.stringify(within(s.right, bar, 6, 8).map(x => [x.step, x.pitch]));
        for (const s of list)
        {
            ["A'", "A''"].includes(s.name) && close(s) == close(A) && ++same;
            doubles += s.left.length - new Set(s.left.map(x => x.step + '|' + x.pitch)).size;
        }
    }
    assert.strictEqual(same, 0);
    assert.strictEqual(doubles, 0);
});
test('Piano: a new melody leaves the left hand, its lengths and its loudness as they were', () =>
{
    const hand = song => JSON.stringify(read(song).map(s => s.left));
    const rng = seeded(7);
    for (const song of songs.slice(0, 30))
        assert.strictEqual(hand(P.reroll(song, 'melody', rng)), hand(song));
});
