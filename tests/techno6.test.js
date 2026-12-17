'use strict';
// Techno, overnight 6: minimal, but it moves (a critic's reading of seeds 1001-1200).
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'songValidate', 'songLayout', 'reroll']);
const seeds = [...Array(200).keys()].map(k => 1001 + k), cache = new Map;
// a song, with its layout's notes by bar: { seed, song, v, l, secs, notes(inst, from, to), chordAt, sem }
const song = seed =>
{
    if (cache.has(seed))
        return cache.get(seed);
    const raw = P.generate('techno', {}, seeded(seed)), v = P.songValidate(raw), l = P.songLayout(v), n = v.scale.length;
    let at = 0;
    const secs = v.order.map(i => { const s = v.sections[i], x = { name: s.name, from: at, bars: s.bars, to: at + s.bars, s }; at += s.bars; return x; });
    const sem = d => v.scale[(d%n + n)%n] + 12*Math.floor(d/n);
    const chordAt = b => { const x = secs.find(x => b >= x.from && b < x.to); return x.s.chords[(b - x.from)%x.s.chords.length]; };
    for (const x of l.notes)
        x.bar = Math.floor(x.step/16), x.steps = Math.round(x.length/l.stepSamples), x.rel = (((x.pitch - v.key - sem(chordAt(x.bar)))%12) + 12)%12;
    const out = { seed, raw, v, l, secs, body: secs.slice(0, -1), ending: secs[secs.length - 1], bars: at, sem, chordAt,
        notes: (inst, from = 0, to = at) => l.notes.filter(x => x.inst == inst && x.bar >= from && x.bar < to) };
    cache.set(seed, out);
    return out;
};

test('the pad never holds over a chord change', () =>
{
    for (const s of seeds.map(song))
        for (const x of s.notes(6))
            for (let b = x.bar; b*16 < x.step + x.steps; ++b)
                assert.strictEqual(s.chordAt(b), s.chordAt(x.bar), `${s.seed}: a pad note of bar ${x.bar + 1} rings into bar ${b + 1}'s chord`);
});

test('the last section keeps its tune to the end (a 16-bar one to its last bar), and the ending carries its bones out', () =>
{
    for (const s of seeds.map(song))
    {
        if (!s.notes(4).length)
            continue;
        const last = s.body[s.body.length - 1], to = last.bars >= 16 ? last.to - 1 : last.to;
        last.name == 'phrase' || assert.ok(s.notes(4, to - 2, to).length, `${s.seed}: no lead in the last ${last.name}'s last two bars`);
        assert.ok(s.notes(4, s.ending.from, s.ending.from + 4).length && !s.notes(4, s.ending.from + 4).length, `${s.seed}: the ending's lead`);
        const cut = s.ending.s.auto.find(a => a.inst == 4 && a.param == 'cutoff');
        assert.ok(cut && cut.points.every(p => p[1] <= .6), `${s.seed}: the ending's lead is not low-passed`);
    }
});

test('a minor pentatonic song states its third: in its stabs and in its pad', () =>
{
    for (const s of seeds.map(song).filter(s => s.v.scale.join() == '0,3,5,7,10'))
        for (const inst of [6, 9])
        {
            const mine = s.notes(inst);
            mine.length > 8 && assert.ok(mine.some(x => x.rel == 3 && (inst == 9 || x.step % 16 == 0)), `${s.seed}: part ${inst} has no third`);
        }
});

test('in in-sen the lead leans on chord tones, never on the flat second or sixth; the pad holds neither', () =>
{
    for (const s of seeds.map(song).filter(s => s.v.scale[1] == 1))
    {
        for (const x of s.notes(4))
            (x.step % 8 == 0 && x.vel >= .8 || x.steps > 2) && assert.ok(x.rel != 1 && x.rel != 8, `${s.seed} bar ${x.bar + 1}: a leant note ${x.rel} above its chord`);
        for (const x of s.notes(6))
            assert.ok(x.rel != 1 && x.rel != 8, `${s.seed} bar ${x.bar + 1}: the pad holds ${x.rel} above its chord`);
    }
});

test('a phrase of 12 bars or more moves: its chords, its drums after eight bars, its bass every four; a tune hinted at', () =>
{
    const barOf = (s, inst, b) => s.notes(inst, b, b + 1).map(x => x.step % 16 + ':' + x.rel + ':' + x.vel).join();
    let drums = 0, bass = 0, all = 0;
    for (const s of seeds.map(song))
        for (const x of s.body.filter(x => x.name == 'phrase' && x.bars >= 12))
        {
            ++all;
            for (let b = x.from, run = 0; b < x.to; ++b)
                run = s.chordAt(b) ? 0 : run + 1, assert.ok(run <= 4, `${s.seed}: ${run} bars of home running in a phrase`);
            s.notes(4).length && assert.ok(s.notes(4, x.from + x.bars/2, x.to).length, `${s.seed}: no hint of the tune`);
            const of = (insts, from) => JSON.stringify([0, 1, 2, 3].map(k => insts.map(i => barOf(s, i, from + k))));
            of([0, 1, 2], x.from) != of([0, 1, 2], x.from + 8) && ++drums;
            of([3], x.from) != of([3], x.from + 4) && ++bass;
        }
    assert.ok(all > 40 && drums > .95*all && bass > .9*all, `${all} phrases: drums change in ${drums}, bass in ${bass}`);
});

test('twelve bars never go by without a lead, a stab or a pad', () =>
{
    for (const s of seeds.map(song))
        for (let b = 0, run = 0; b < s.bars - 1; ++b)
        {
            run = [4, 6, 9].some(i => s.notes(i, 0, b + 1).some(x => x.step + x.steps > b*16)) ? 0 : run + 1;
            assert.ok(run < 12, `${s.seed}: ${run} bars of drums and bass alone, to bar ${b + 1}`);
        }
});

test('where an eight ends inside a section the kick lets a beat go', () =>
{
    for (const s of seeds.map(song))
        for (const x of s.body.filter(x => x.bars > 8 && x.name != 'break' && x.name != 'intro'))
            assert.ok(!s.notes(0, x.from + 7, x.from + 8).some(y => y.step % 16 >= 12), `${s.seed}: the kick plays through the eighth bar of the ${x.name}`);
});

test('the drop arrives: four on the floor and more than the phrase had, a clap on two and four, the open hat on the off-beats', () =>
{
    for (const s of seeds.map(song))
    {
        const drop = s.body.find(x => x.name == 'drop'), phrase = s.body.find(x => x.name == 'phrase' && x.bars >= 4 && x.from < drop.from);
        const per = (x, inst, bars = 4) => s.notes(inst, x.from, x.from + bars).length/bars;
        for (let b = drop.from; b < drop.from + Math.min(7, drop.bars); ++b)
        {
            const at = s.notes(0, b, b + 1).map(x => x.step % 16);
            assert.ok([0, 4, 8, 12].every(x => at.includes(x)), `${s.seed} bar ${b + 1}: the drop's floor is ${at}`);
        }
        assert.ok(s.notes(14, drop.from, drop.from + 4).length >= 8 && per(drop, 7) >= 2, `${s.seed}: no clap or open hat in the drop`);
        phrase && assert.ok(per(drop, 0) >= per(phrase, 0) + .5 || per(phrase, 0) > 5, `${s.seed}: the drop's kick ${per(drop, 0)} a bar, the phrase's ${per(phrase, 0)}`);
    }
});

test('a break has a bass, and (in a song with a lead) the tune\'s bones at least', () =>
{
    for (const s of seeds.map(song))
        for (const x of s.body.filter(x => x.name == 'break'))
        {
            assert.ok(s.notes(3, x.from, x.to).length, `${s.seed}: no bass in the break`);
            s.notes(4).length && assert.ok(s.notes(4, x.from + x.bars/2, x.to).length, `${s.seed}: no tune in the break's second half`);
        }
});

test('the lead stays at or under F6', () =>
{
    for (const s of seeds.map(song))
        for (const inst of [4, 5])
            for (const x of s.notes(inst))
                assert.ok(x.pitch <= 32, `${s.seed} bar ${x.bar + 1}: the lead at ${x.pitch}`);
});

test('the percussion is not all on the beats', () =>
{
    for (const s of seeds.map(song))
    {
        const mine = s.notes(10);
        mine.length && assert.ok(mine.some(x => x.step % 4), `${s.seed}: percussion on the beats alone`);
    }
});

test('the last drop\'s second half is in two parts: the twin a third or more under the lead', () =>
{
    for (const s of seeds.map(song).filter(s => s.notes(4).length))
    {
        const x = s.body.filter(x => x.name == 'drop').pop(), half = x.from + x.bars/2, a = s.notes(4, half, x.to), b = s.notes(5, half, x.to);
        assert.deepStrictEqual(b.map(y => y.step), a.map(y => y.step));
        a.forEach((y, k) => { const d = y.pitch - b[k].pitch; assert.ok(d >= 3 && d <= 10, `${s.seed} bar ${y.bar + 1}: ${d} semitones under`); });
        assert.deepStrictEqual(s.notes(5, x.from, half).map(y => y.pitch), s.notes(4, x.from, half).map(y => y.pitch));
    }
});

test('a hook with one rhythm in both bars is answered in its first section', () =>
{
    let one = 0;
    for (const s of seeds.map(song).filter(s => s.notes(4).length))
    {
        const x = s.body.find(x => x.name == 'lead'), bar = b => s.notes(4, x.from + b, x.from + b + 1).map(y => y.step % 16).join();
        if (bar(0) != bar(1))
            continue;
        ++one;
        const first = JSON.stringify([0, 1].map(b => s.notes(4, x.from + b, x.from + b + 1).map(y => [y.step % 16, y.rel])));
        assert.notStrictEqual(JSON.stringify([2, 3].map(b => s.notes(4, x.from + b, x.from + b + 1).map(y => [y.step % 16, y.rel]))), first, `${s.seed}: stated twice, unanswered`);
    }
    assert.ok(one > 10, one + ' such hooks');
});

test('most songs hold their breath for the beat before a drop: nothing starts, nothing is held', () =>
{
    let held = 0;
    for (const s of seeds.map(song))
    {
        const breaks = s.body.filter((x, i) => x.name == 'break' && s.body[i + 1] && s.body[i + 1].name == 'drop');
        breaks.every(x => !s.l.notes.some(y => y.step >= x.to*16 - 4 && y.step < x.to*16 || y.step < x.to*16 - 4 && y.step + y.steps > x.to*16 - 4)) && ++held;
    }
    assert.ok(held > 130 && held < 195, `${held} of 200`);
});

test('the bass stays at or under E3', () =>
{
    for (const s of seeds.map(song))
        for (const x of s.notes(3))
            assert.ok(x.pitch <= -5, `${s.seed} bar ${x.bar + 1}: the bass at ${x.pitch}`);
});

// (overnight 10, the voice cap: the colour and the stabs never sound in one section, and a song past 9 parts
// lets the colour go: where it still plays and no stabs do, it replies and doubles the drop's end)
test('a second colour: it replies in a later lead section while the lead rests, and doubles the last drop\'s end', () =>
{
    let replies = 0, songs = 0;
    for (const s of seeds.map(song).filter(s => s.notes(4).length && s.notes(13).length))
    {
        ++songs;
        const drop = s.body.filter(x => x.name == 'drop').pop(), leads = s.body.filter(x => x.name == 'lead');
        s.notes(9, drop.from, drop.to).length || assert.ok(s.notes(13, drop.from + drop.bars/2, drop.to).length, `${s.seed}: the last drop has one colour`);
        for (const x of leads.slice(1).filter(x => !s.notes(9, x.from, x.to).length))
            ++replies, assert.ok(s.notes(13, x.from + 2, x.from + 4).length && !s.notes(4, x.from + 2, x.from + 4).length, `${s.seed}: no reply`);
    }
    assert.ok(songs > 5 && replies > 5, songs + ' songs, ' + replies + ' replies');
});

test('every bar sounds, patterns stay under 110, placements under 33, and nothing is lost in validation', () =>
{
    for (const s of seeds.map(song))
    {
        assert.ok(s.v.patterns.length < 110 && s.v.sections.every(x => x.patterns.length <= 32), `${s.seed}: ${s.v.patterns.length} patterns`);
        assert.deepStrictEqual(s.v.patterns.map(p => p.notes.length), s.raw.patterns.map(p => p.notes.length));
        assert.deepStrictEqual(s.v.sections.map(x => x.auto.length), s.raw.sections.map(x => x.auto.length));
        for (let b = 0; b < s.bars; ++b)
            assert.ok(s.l.notes.some(x => x.step < (b + 1)*16 && x.step + Math.max(1, x.steps) > b*16 && x.vel > 0), `${s.seed}: bar ${b + 1} is silent`);
    }
});

test('a melody reroll leaves the drums, the bass and the stabs where they were', () =>
{
    for (let seed = 1001; seed < 1031; ++seed)
    {
        const a = song(seed), v = P.songValidate(P.reroll(a.raw, 'melody', seeded(seed))), l = P.songLayout(v);
        const of = (notes, insts) => JSON.stringify(notes.filter(x => insts.includes(x.inst)).map(x => [x.time, x.inst, x.pitch]));
        assert.strictEqual(of(l.notes, [0, 1, 2, 3, 6, 7, 8, 9, 10, 14]), of(a.l.notes, [0, 1, 2, 3, 6, 7, 8, 9, 10, 14]), `${seed}`);
    }
});

test('a song\'s three chords away from home differ, and the ending\'s tune comes to rest on the root', () =>
{
    for (const s of seeds.map(song))
    {
        const lead = s.notes(4, s.ending.from), away = new Set(s.body.flatMap(x => x.s.chords.filter(Boolean)));
        lead.length && assert.strictEqual(lead[lead.length - 1].rel, 0, `${s.seed}: the ending's tune stops ${lead[lead.length - 1].rel} over the root`);
        assert.ok(away.size >= 2, `${s.seed}: ${away.size} chords away from home`);
        for (const x of s.body.filter(x => x.name == 'break' || x.name == 'lead'))
            for (let b = x.from, run = 0, was = null; b < x.to; ++b)
                run = s.chordAt(b) === was ? run + 1 : 1, was = s.chordAt(b), assert.ok(run <= 4, `${s.seed}: ${run} bars of one chord in a ${x.name}`);
    }
});
