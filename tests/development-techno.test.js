'use strict';
// Overnight 11, Task 3 (Techno): development and life. The user's longest-standing complaint is that songs are
// "sparse, somewhat boring, not that interesting". Measured by tools/development.js over 40 seeds (1001-1040);
// the corrected baseline (dev-baseline-v2): returnSameness .50, returnAccSameness .59, lastPeakLift2 0,
// endLeadHeld .15, endTonicChord 1, endTonicBass 1.
const test = require('node:test'), assert = require('node:assert');
const D = require('../tools/development.js');
const { loadAll, seeded } = require('./load.js');
const G = loadAll(['generate', 'musicStyleNamed', 'setEuclid', 'blockEuclid', 'blockOnsets']);

const st = G.musicStyleNamed('techno'), seeds = [...Array(40).keys()].map(k => 1001 + k);
const songs = seeds.map(s => G.generate('techno', {}, seeded(s)));
const rows = songs.map(s => D.measure(s, st));
const mean = list => list.reduce((a, x) => a + x, 0)/list.length;
// the returns measured on one set of instruments alone (as accompaniment, so `acc` is theirs)
const only = (song, insts) => D.measure(song, { partInstruments: { drums: insts, bass: [], chords: [], melody: st.partInstruments.melody } }).returns;
const drumInsts = st.partInstruments.drums;

// ---- slice 1: a return is never a copy: its drums take a return groove, and the form picks another layer
test('returns: Techno\'s returns differ (returnSameness <= .38, returnAccSameness <= .45; baseline .50 and .59)', () =>
{
    const rets = rows.flatMap(r => r.returns);
    assert.ok(rets.length >= 30, rets.length + ' returns');
    const all = mean(rets.map(r => r.all)), acc = mean(rets.map(r => r.acc));
    assert.ok(all <= .38, 'returnSameness ' + all.toFixed(3));
    assert.ok(acc <= .45, 'returnAccSameness ' + acc.toFixed(3));
});

test('returns: no return keeps its drums (each drum-only sameness under .75)', () =>
{
    const bad = [];
    songs.forEach((s, k) => only(s, drumInsts).forEach(r => r.acc >= .75 && bad.push(`${seeds[k]} ${r.name} ${r.acc}`)));
    assert.deepStrictEqual(bad, []);
});

test('returns: the return groove is a menu, not one recipe (which drum rows change differs between songs)', () =>
{
    const kinds = new Set;
    songs.forEach(s =>
    {
        const per = [0, 1, 2, 7, 10, 14].map(i => only(s, [i]).filter(r => r.name != 'break').map(r => r.acc < .5 ? 1 : 0));
        per[0].forEach((x, j) => kinds.add(per.map(p => p[j]).join('')));
    });
    assert.ok(kinds.size >= 4, [...kinds].join(' '));
});

// (review, findings 2 and 4: the gate was a wash, only quieter; a return's pad swells its filter instead, between the
// section's own darkest and brightest, its top voice the other way round)
test('returns: the pad comes back revoiced (the fifth under the root) or swelling in some songs, never higher', () =>
{
    let wide = 0, swell = 0;
    songs.forEach(s =>
    {
        const pads = s.sections.flatMap(x => x.patterns).map(e => s.patterns[e[0]]).filter(p => p.inst == 6);
        pads.some(p => p.notes.some(x => x[1] < 0)) && ++wide;
        s.sections.some(x => (x.auto || []).some(a => a.inst == 6 && a.param == 'cutoff' && a.points.length >= 4)) && ++swell;
        assert.strictEqual(s.instruments[6].octave, -1);
    });
    assert.ok(wide >= 2 && swell >= 2, `wide ${wide}, swell ${swell}`);
});

test('returns: a Euclid dial keeps its row in every return (hat [5,16,2], kick [3,8,0])', () =>
{
    for (const [row, inst, setting] of [['hat', 2, [5, 16, 2]], ['kick', 0, [3, 8, 0]]])
    {
        const allowed = new Set(G.blockOnsets(G.blockEuclid(setting[0], setting[1], setting[2])).map(x => Math.floor(x*16/setting[1])));
        for (const seed of seeds.slice(0, 12))
        {
            const s = G.setEuclid(songs[seed - 1001], row, setting);
            for (const sec of s.sections.filter(x => ['lead', 'phrase', 'drop'].includes(x.name)))
                for (const e of sec.patterns)
                {
                    const p = s.patterns[e[0]];
                    p.inst == inst && p.notes.forEach(x => assert.ok(allowed.has(x[0] % 16), `${seed} ${sec.name}: ${row} at ${x[0] % 16}`));
                }
        }
    }
});

// ---- slice 2: the last drop lifts: its fullest groove, a drop-only lead plan (only where another drop follows), its bass rolling
const wide = [...Array(200).keys()].map(k => 1001 + k);
const twoDrops = wide.map(seed => ({ seed, song: G.generate('techno', {}, seeded(seed)) })).filter(x => x.song.sections.filter(s => s.name == 'drop').length >= 2);
const dropsOf = song => song.order.map(i => song.sections[i]).filter(s => s.name == 'drop');
// a section's notes of one instrument, section-relative: [step, degree, length, vel]
const notesOf = (song, sec, inst) => sec.patterns.flatMap(([index, from = 0, to = sec.bars]) =>
{
    const p = song.patterns[index], out = [];
    if (p.inst == inst)
        for (let bar = from; bar < to; bar += p.bars)
            p.notes.forEach(x => bar + Math.floor(x[0]/16) < to && out.push([bar*16 + x[0], ...x.slice(1)]));
    return out;
}).sort((x, y) => x[0] - y[0]);

test('lift: the last drop differs from the first in 2 or more of parts/register/density/drums/key (lastPeakLift2 >= .8 at 40 seeds, >= .9 at 200; baseline 0)', () =>
{
    const lifted = rows.filter(r => r.lift !== null);
    assert.ok(lifted.length >= 4, lifted.length + ' songs with two drops');
    assert.ok(lifted.filter(r => r.lift >= 2).length/lifted.length >= .8, lifted.map(r => r.lift).join());
    const all = twoDrops.map(x => D.measure(x.song, st)), two = all.filter(r => r.lift >= 2).length;
    assert.ok(twoDrops.length >= 20 && two/all.length >= .9, `${two} of ${all.length}`);
    assert.ok(all.every(r => !r.liftWhich.key), 'no key lift for Techno');
});

// (review, finding 5: the octave raise is gone, and its test with it: the last drop's lead stays under C6 as before; below)

test('lift: a 16-bar first drop\'s second half plays a drop-only plan, not the last drop\'s', () =>
{
    let checked = 0;
    for (const x of twoDrops.filter(x => x.song.edit.draws.leadOn))
    {
        const [first, last] = [dropsOf(x.song)[0], dropsOf(x.song).pop()];
        if (first.bars < 16 || last.bars < 8)
            continue;
        ++checked;
        const n = x.song.scale.length, words = (sec, from) => [0, 1, 2, 3].map(w => JSON.stringify(notesOf(x.song, sec, 4).filter(y => y[0] >= from + w*32 && y[0] < from + w*32 + 32).map(y => [y[0] % 32, ((y[1] % n) + n) % n])));
        const a = words(first, 128), b = words(last, 0);
        assert.ok(a.some((w, k) => w != b[k]), `${x.seed}: the first drop's second half is the last drop's plan`);
    }
    assert.ok(checked >= 3, checked + ' checked');
});

test('lift: the last drop plays its fullest groove (hats in sixteenths, the clap on the and of four)', () =>
{
    for (const x of twoDrops)
    {
        const last = dropsOf(x.song).pop(), hats = notesOf(x.song, last, 2), clap = notesOf(x.song, last, 14);
        assert.ok(hats.filter(y => y[0] < 64).length >= 60, `${x.seed}: ${hats.filter(y => y[0] < 64).length} hats in the last drop's first 4 bars`);
        x.song.instruments[14].type == 'clap' && assert.ok(clap.some(y => y[0] % 16 == 14), `${x.seed}: no clap on the and of four`);
    }
});

// ---- slice 3: the ending resolves: the lead's last note held a beat or more, on the tonic chord over the tonic
test('ending: the lead\'s last note is held a beat or more (endLeadHeld >= .95; baseline .15), on the tonic chord and bass (1, 1)', () =>
{
    const share = f => rows.filter(f).length/rows.length;
    assert.ok(share(r => r.ending.leadHeld) >= .95, 'endLeadHeld ' + share(r => r.ending.leadHeld));
    assert.strictEqual(share(r => r.ending.tonicChord), 1);
    assert.strictEqual(share(r => r.ending.tonicBass), 1);
    assert.ok(rows.every(r => !r.ending.error));
    // (200 seeds: every song with a lead)
    const bad = wide.filter(seed => { const s = G.generate('techno', {}, seeded(seed)); return s.edit.draws.leadOn && !D.measure(s, st).ending.leadHeld; });
    assert.deepStrictEqual(bad, []);
});

// ---- the reviewers' findings on this lane (overnight 11, 3)
const R = loadAll(['musicBuild', 'songValidate', 'songLayout']);
const clone = x => JSON.parse(JSON.stringify(x));
const all200 = wide.map(seed => ({ seed, song: G.generate('techno', {}, seeded(seed)) }));
const E2 = -17, C6 = 27; // (pitch 0 is A3)
// a song's notes as the player places them: { inst, pitch, step, section } (section: its place in the order)
const placed = song =>
{
    const v = R.songValidate(song), l = R.songLayout(v), ss = l.stepSamples;
    return l.notes.filter(x => v.instruments[x.inst].vol && v.instruments[x.inst].type != 'none').map(x =>
    {
        const k = l.sections.findIndex(s => x.time >= s.start - ss/2 && x.time < s.end - ss/2);
        return { inst: x.inst, pitch: x.pitch, step: Math.round((x.time - l.sections[k].start)/ss), section: k, name: v.sections[l.sections[k].section].name };
    });
};

// (findings 1 and 6: a one-drop song's only drop went on to the drop-only plan, and its climax, drop2, was never heard)
test('lift: a lone 16-bar drop goes on to its climax plan; the drop-only plan is for a drop another drop follows', () =>
{
    let lone = 0, differ = 0;
    for (const { seed, song } of all200.filter(x => x.song.edit.draws.leadOn))
    {
        const drops = song.edit.draws.form.map((f, k) => f.kind == 'drop' ? k : -1).filter(k => k >= 0);
        if (drops.length != 1 || song.sections[drops[0]].bars != 16)
            continue;
        // the same song with a second drop after it: its first drop now has one to come
        const draws = clone(song.edit.draws);
        draws.form.push({ kind: 'drop', bars: 8 });
        const more = R.musicBuild(st, draws, clone(song.edit.pinned)), k = drops[0];
        if (more.sections[k].bars != 16)
            continue;
        ++lone;
        // (to its fifteenth bar: a song's last section lets its last bar go)
        const half = (s, second) => JSON.stringify(notesOf(s, s.sections[k], 4).filter(y => y[0] < 240 && (second ? y[0] >= 128 : y[0] < 128)).map(y => y.slice(0, 2)));
        assert.strictEqual(half(song, 0), half(more, 0), `${seed}: the first half moved`);
        half(song, 1) != half(more, 1) && ++differ;
    }
    assert.ok(lone >= 10 && differ >= .8*lone, `${differ} of ${lone} lone drops differ from a first of two`);
});

// (finding 3: the wide pad put its fifth under E2, under the bass and into the pad's own high-pass)
test('returns: the pad never goes under E2 (the floor it had before the returns were varied)', () =>
{
    const low = [];
    for (const { seed, song } of all200)
        placed(song).forEach(x => x.inst == 6 && x.pitch < E2 && low.push(`${seed} ${x.name} ${x.pitch}`));
    assert.deepStrictEqual(low.slice(0, 8), []);
});

// (findings 2 and 4: a spad note swells for a third of a second or more and rings on for one or two: chopped in
// sixteenths it was a wash, only quieter. Every pad note lasts half a bar or more, as before)
test('returns: no pad note shorter than half a bar (a spad chopped shorter than its swell is a wash, not a gate)', () =>
{
    const short = [];
    for (const { seed, song } of all200)
        song.patterns.forEach(p => p.inst == 6 && p.notes.forEach(x => (x[2] || 1) < 8 && short.push(`${seed} ${x[0]}:${x[2]}`)));
    assert.deepStrictEqual(short.slice(0, 8), []);
});

// (a swell is heard: it opens and closes by .2 or more, twice, never past the section's own brightest)
test('returns: a swelling pad moves its filter by .2 or more, never brighter than the section curve before it', () =>
{
    let seen = 0;
    for (const { seed, song } of all200)
        for (const sec of song.sections)
        {
            const pad = (sec.auto || []).filter(a => a.inst == 6 && a.param == 'cutoff');
            if (!pad.some(a => a.points.length >= 4))
                continue;
            ++seen;
            const v = pad.pop().points.map(p => p[1]), top = sec.name == 'break' ? .86 : .78;
            assert.ok(Math.max(...v) <= top && Math.max(...v) - Math.min(...v) >= .2, `${seed} ${sec.name}: ${v}`);
            assert.ok(v.filter((x, k) => k && k < v.length - 1 && x < v[k - 1] && x < v[k + 1]).length >= 1, `${seed} ${sec.name}: no dip ${v}`);
        }
    assert.ok(seen >= 20, seen + ' swells');
});

// (review, findings 2 and 4: the last drop's density lift was the gated pad's sixteenths, unheard. The bass rolls instead:
// sixteenths off the kick, in a rhythm drawn per song; a bass already rolling in the first drop rolls on)
test('lift: the last of two drops rolls its bass (9 notes a bar or more, more than the first drop), its rhythm a menu', () =>
{
    const rhythms = new Set;
    for (const x of twoDrops)
    {
        const [first, last] = [dropsOf(x.song)[0], dropsOf(x.song).pop()], a = notesOf(x.song, first, 3), b = notesOf(x.song, last, 3);
        assert.ok(b.length >= 9*last.bars && (b.length/last.bars > a.length/first.bars || a.length >= 12*first.bars), `${x.seed}: bass ${a.length/first.bars} then ${b.length/last.bars} a bar`);
        rhythms.add(b.filter(y => y[0] < 16).map(y => y[0]).join());
    }
    assert.ok(rhythms.size >= 2, [...rhythms].join(' | '));
});

// (finding 5: the octave raise bunched the last drop's lead under F6, C6 and up from 8.9% to 15.9%, doubled by the
// twin, and went up and down a word at a time. The lead is not raised: its share at C6 as before; and over the colour,
// which plays the line unraised, it never goes up and back down)
test('lift: the last drop\'s lead is not raised (its share at C6 and up no more than before, 8.9%; never up and back down)', () =>
{
    let high = 0, count = 0;
    const flips = [];
    for (const { seed, song } of all200.filter(x => x.song.edit.draws.leadOn))
    {
        const order = song.order.map(i => song.sections[i].name), last = order.lastIndexOf('drop');
        if (order.filter(x => x == 'drop').length < 2)
            continue;
        const pl = placed(song), lead = pl.filter(x => x.inst == 4 && x.section == last);
        high += lead.filter(x => x.pitch >= C6).length, count += lead.length;
        // (in the second half the colour plays the line unraised: the lead over it, word by word, goes up and stays)
        const sec = song.sections[song.order[last]], colour = notesOf(song, sec, 13);
        if (!colour.length)
            continue;
        const at = new Map(lead.filter(x => x.step >= sec.bars*8).map(x => [x.step, x.pitch])), col = new Map(pl.filter(x => x.inst == 13 && x.section == last).map(x => [x.step, x.pitch]));
        const raised = [];
        at.forEach((p, step) => col.has(step) && (raised[step >> 5] = (raised[step >> 5] || 0) | (p > col.get(step) ? 1 : 0)));
        raised.forEach((r, w) => raised.slice(w + 1).some(x => x === 0) && r && flips.push(`${seed} word ${w}`));
    }
    assert.ok(count > 500, count + ' notes');
    assert.ok(high/count <= .089, `${(100*high/count).toFixed(1)}% of the last drop's lead at C6 and up`);
    assert.deepStrictEqual(flips, []);
});
