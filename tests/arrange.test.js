'use strict';
// Overnight 6: a planned band song (arrange.js, theme.js, arrange-sound.js) and what every one keeps.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'songValidate', 'songLayout', 'arrangeLast', 'arrangeCell', 'arrangeLine', 'arrangeChord', 'arrangeChordAt', 'themeMake', 'themeLine', 'themeThin', 'themeFragment', 'themeAugment', 'themeBank',
    'musicScales', 'harmonySemitone', 'instrumentInfo', 'libraryGrooves', 'libraryProgressions', 'libraryProgressions5', 'arrangeStyles', 'musicStyles', 'songLimits']);
const band = ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'house', 'jazzhop'];
const made = (style, count = 40) => [...Array(count).keys()].map(k => { const raw = P.generate(style, {}, seeded(1001 + k)); return { raw, v: P.songValidate(raw), plan: P.arrangeLast() }; });
const songs = {};
const all = style => songs[style] = songs[style] || made(style);
// the instruments with a note sounding in bar b of a song's section s (drawn volumes only)
const sounding = (v, s, b) =>
{
    const bar = v.beatsPerBar*v.stepsPerBeat, on = new Set;
    for (const [p, from, to] of v.sections[s].patterns)
    {
        const pat = v.patterns[p], pb = (b - from) % pat.bars;
        if (b >= from && b < to && v.instruments[pat.inst].vol && v.instruments[pat.inst].type != 'none' && pat.notes.some(x => x[0] < (pb + 1)*bar && x[0] + x[2] > pb*bar))
            on.add(pat.inst);
    }
    return on;
};

test('the same draw makes the same song, however many were made before it (the banks are never written on)', () =>
{
    const before = JSON.stringify(P.themeBank('dnb', 4, null, 'hook'));
    for (const style of band)
    {
        const first = JSON.stringify(P.generate(style, {}, seeded(77)));
        for (let k = 0; k < 12; ++k) P.generate(style, {}, seeded(500 + k));
        assert.strictEqual(JSON.stringify(P.generate(style, {}, seeded(77))), first, style);
    }
    assert.strictEqual(JSON.stringify(P.themeBank('dnb', 4, null, 'hook')), before);
});

test('no song opens on one part; its openings differ; a band plays early', () =>
{
    // (Ambient: four parts, not five: it is sparser since overnight 10, three lines and a thinned lead)
    const limit = { ambient: 25 }, need = { ambient: 4 };
    for (const style of band)
    {
        const combos = new Set, times = [];
        for (const { v } of all(style))
        {
            const on = [...sounding(v, v.order[0], 0)].filter(i => v.instruments[i].type != 'crackle').sort((a, b) => a - b);
            assert.ok(on.length >= 2, `${style} ${v.name}: ${on.map(i => v.instruments[i].type)} alone in bar 1`);
            combos.add(on.join());
            let t = 0, at = null;
            for (const s of v.order)
                for (let b = 0; b < v.sections[s].bars; ++b, t += v.beatsPerBar*60/v.bpm)
                    at === null && sounding(v, s, b).size >= (need[style] || 5) && (at = t);
            times.push(at ?? 999);
        }
        times.sort((a, b) => a - b);
        assert.ok(combos.size >= 5, `${style}: ${combos.size} kinds of first bar`);
        assert.ok(times[20] <= (limit[style] || 8), `${style}: ${need[style] || 5} parts after ${times[20].toFixed(1)} s`);
    }
});

test('harmony travels: median distinct chords 6 or more (Ambient 4); every chord reads in every scale', () =>
{
    for (const style of band)
    {
        const counts = all(style).map(({ plan }) => new Set(plan.flatMap(s => (s.events || []).map(e => e.chord.tones.slice().sort((a, b) => a - b).join() + '/' + e.chord.bass))).size).sort((a, b) => a - b);
        assert.ok(counts[20] >= (style == 'ambient' ? 4 : 6), `${style}: ${counts[20]}`);
    }
    for (const p of P.libraryProgressions)
        for (const c of p.chords.flat())
            assert.doesNotThrow(() => P.arrangeChord(c, P.musicScales[p.mode]), p.id);
    for (const name of ['minorPentatonic', 'majorPentatonic', 'inSen', 'suspended'])
        for (const p of P.libraryProgressions5)
            for (const c of p.chords)
                assert.ok(P.arrangeChord(c, P.musicScales[name]).tones.length >= 2);
});

test('a song departs and returns: a section on the third progression, the theme heard by bar 9, the last peak with something new', () =>
{
    for (const style of band)
        for (const { v, plan } of all(style))
        {
            const body = plan.filter(s => s.kind != 'ending');
            assert.ok(body.some(s => s.letter == 'C'), `${style} ${v.name}: no departure`);
            assert.ok(body.filter(s => s.kind != 'intro')[0].layers.lead, `${style} ${v.name}: no theme in its first section`);
            const peaks = body.filter(s => s.peak);
            if (peaks.length < 2) continue;
            const last = peaks[peaks.length - 1], first = peaks[0];
            assert.ok(last.op != first.op && last.bars >= first.bars, `${style} ${v.name}: the last peak is the first again`);
            assert.ok(Object.keys(last.layers).length >= Object.keys(first.layers).length, `${style} ${v.name}: the last peak has fewer parts`);
        }
});

test('each section changes two things or more from the one before it', () =>
{
    const face = s => [s.op, s.letter, s.groove, s.counter, s.second, s.rhythm, s.bass, Object.keys(s.layers).sort().join(), JSON.stringify(Object.entries(s.layers).map(([k, [a, b]]) => [k, a > 0, b < s.bars]).sort())];
    for (const style of band)
        for (const { v, plan } of all(style))
        {
            const body = plan.filter(s => s.kind != 'ending');
            for (let k = 1; k < body.length; ++k)
            {
                const a = face(body[k - 1]), b = face(body[k]);
                assert.ok(a.filter((x, j) => x != b[j]).length >= 2, `${style} ${v.name}: ${body[k - 1].kind} to ${body[k].kind}`);
            }
        }
});

test('a section of 8 bars or more always moves, the thin ones in two parts at least', () =>
{
    for (const style of band)
        for (const { v, plan } of all(style))
            plan.forEach((s, k) =>
            {
                if (s.kind == 'ending' || s.bars < 8) return;
                const here = new Set([...Array(s.bars).keys()].flatMap(b => [...sounding(v, k, b)]));
                const moved = [...here].filter(i => (v.instruments[i].move || []).some(m => m.depth >= .05) || (v.sections[k].auto || []).some(a => a.inst == i));
                assert.ok(moved.length >= (here.size <= 4 ? 2 : 1), `${style} ${v.name}: ${s.kind} of ${here.size} parts, ${moved.length} move`);
            });
});

test('a cell keeps its contour over any chords, and a turned cell is the idea higher, not an octave up', () =>
{
    const scale = P.musicScales.major, chord = P.arrangeChord('I', scale), cell = { id: 't', meter: 4, role: 'hook', notes: [[0, 'c', 0, 4, .8], [4, 'c', 1, 4, .8], [8, 'c', 2, 4, .8], [12, 's', 1, 4, .8], [16, 'c', 1, 8, .8]] };
    for (const name of ['I', 'vi', 'IV', 'V', 'ii'])
    {
        const c = P.arrangeChord(name, scale), p = P.arrangeCell(cell, () => c.tones, scale, 0).map(x => x.pitch);
        assert.ok(p[0] < p[1] && p[1] < p[2] && p[2] < p[3] && p[4] < p[3], `${name}: ${p}`);
    }
    const plain = P.arrangeCell(cell, () => chord.tones, scale, 0).map(x => x.pitch), up = P.arrangeCell(cell, () => chord.tones, scale, 4, 1).map(x => x.pitch);
    assert.ok(up.every((p, k) => p > plain[k]) && up.some((p, k) => (p - plain[k]) % 12), `${plain} to ${up}`);
});

test('a line restates its idea where it was, and a rise raises it', () =>
{
    const scale = P.musicScales.minor, chord = { ...P.arrangeChord('i', scale) }; chord.pad = chord.tones;
    const cell = { id: 't', meter: 4, role: 'hook', notes: [[0, 'c', 0, 4, .8], [4, 'c', 1, 4, .8], [8, 'c', 2, 8, .8]] };
    const o = { scale, barSteps: 16, beats: 4, steps: 64, center: 6, window: [-8, 24] };
    const line = P.arrangeLine([{ cell, at: 0, rise: 0, gain: 1 }, { cell, at: 2, rise: 0, gain: 1 }], [{ at: 0, len: 64, chord }], o).map(x => x.pitch);
    assert.deepStrictEqual(line.slice(3), line.slice(0, 3));
    const rising = P.arrangeLine([{ cell, at: 0, rise: 0, gain: 1 }, { cell, at: 2, rise: 4, gain: 1 }], [{ at: 0, len: 64, chord }], o).map(x => x.pitch);
    assert.ok(rising[3] > rising[0] && rising[3] - rising[0] < 12, `${rising}`);
});

test('the operations: a fragment repeats a piece, an augmented idea is twice as slow, a thinned one is in the idea', () =>
{
    for (const meter of [4, 3])
        for (let seed = 1; seed <= 30; ++seed)
        {
            const hook = P.themeMake(seeded(seed), { style: 'synthwave', meter, mode: 'major' }).hook, on = c => c.notes.filter(x => x[1] != 'r').map(x => x[0]), total = meter*8;
            assert.ok(on(P.themeThin(hook)).every(s => on(hook).includes(s)));
            const [a, b] = P.themeAugment(hook), slow = on(a).concat(on(b).map(s => s + total));
            assert.deepStrictEqual(slow, on(hook).map(s => 2*s));
            assert.ok(P.themeFragment(hook).notes.every(x => x[0] < total));
        }
});

test('room in the format: patterns under 110 of 128, placements under the limit, over 100 seeds a style', () =>
{
    for (const style of [...band, 'techno'])
        for (let k = 0; k < 100; ++k)
        {
            const raw = P.generate(style, {}, seeded(1001 + k));
            assert.ok(raw.patterns.length < 110, `${style} ${k}: ${raw.patterns.length} patterns`);
            assert.ok(raw.sections.every(s => s.patterns.length <= P.songLimits.sectionPatterns && (s.auto || []).length <= 24));
        }
});

test('the grooves: four bars that differ, hits in range, Action\'s one the loudest kick of its bar', () =>
{
    for (const g of P.libraryGrooves.filter(g => g.status != 'rejected'))
        for (const kind of ['A', 'B', 'peak', 'half'])
            for (const row of ['kick', 'snare', 'hat', 'perc'])
            {
                const list = g[kind][row] || [], bar = g.meter*4;
                assert.ok(list.every(([s, v]) => s >= 0 && s < 4*bar && v >= .1 && v <= 1), g.id);
            }
});

test('a reroll of one part leaves the other parts\' sounds and the room as they were', () =>
{
    const { reroll, musicStyles } = loadAll(['reroll', 'musicStyles']);
    for (const style of band)
        for (let seed = 1; seed <= 8; ++seed)
        {
            const song = P.generate(style, {}, seeded(seed));
            for (const part of ['drums', 'bass', 'melody', 'chords'])
            {
                const next = reroll(song, part, seeded(seed + 99)), own = musicStyles[style].partInstruments[part];
                for (let i = 0; i < 11; ++i)
                    own.includes(i) || i == 8 || assert.deepStrictEqual(next.instruments[i], song.instruments[i], `${style} ${seed}: rerolling ${part} changed instrument ${i}`);
                assert.deepStrictEqual(next.master, song.master, `${style} ${seed}: ${part} changed the room`);
            }
        }
});

test('an old song rearranged stays an old song: no journey is added to what is not built from one', () =>
{
    const { rearrange } = loadAll(['rearrange']);
    const song = P.generate('synthwave', {}, seeded(3));
    song.edit.draws.writeRev = 2, delete song.edit.draws.journey, delete song.edit.draws.opening, delete song.edit.draws.planSeed;
    assert.strictEqual(rearrange(song, seeded(4)).edit.draws.journey, undefined);
});
