'use strict';
// Overnight 10, Task 4: Jazz-hop, a hip-hop beat under jazz harmony and jazz instruments
// (docs/superpowers/specs/2026-12-06-deep-house-jazz-hop-design.md). It must sound clearly unlike
// Lo-fi: cleaner, brighter, faster, the sampled upright bass, ii-V harmony, mallets and FM piano up
// front. 40 seeds each.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'musicStyles', 'songValidate', 'arrangeLast']);

const seeds = [...Array(40).keys()].map(k => 1001 + k), mod = x => ((x % 12) + 12) % 12;
// each seed's song and its plan (the trace is the last song's: read it straight after)
const songs = seeds.map(seed => { const song = P.generate('jazzhop', {}, seeded(seed)); return { seed, song, valid: P.songValidate(song), trace: P.arrangeLast() }; });
const median = list => { const s = [...list].sort((a, b) => a - b); return s[s.length >> 1]; };
// a chord's intervals above its root: what it is (its tones) and what is voiced (its pad)
const intervals = c => new Set(c.tones.concat(c.pad || []).map(x => mod(x - c.root)));
const events = trace => trace.filter(s => s.events).flatMap(s => s.events);

test('Jazz-hop is offered', () =>
{
    assert.ok(P.musicStyles.jazzhop, 'musicStyles.jazzhop');
    assert.strictEqual(P.musicStyles.jazzhop.name, 'Jazz-hop');
});

test('tempo 85 to 98; the bass is the upright, dbass, in every song', () =>
{
    for (const { seed, valid } of songs)
    {
        assert.ok(valid.bpm >= 85 && valid.bpm <= 98, `${seed}: ${valid.bpm} bpm`);
        assert.strictEqual(valid.instruments[4].type, 'dbass', `${seed}: bass ${valid.instruments[4].type}`);
    }
});

test('clean: no crackle, no dusty, no wobble', () =>
{
    for (const { seed, valid } of songs)
    {
        assert.ok(!valid.instruments.some(i => i.type == 'crackle'), `${seed}: crackle`);
        assert.ok(!(valid.master.dusty > 0), `${seed}: dusty ${valid.master.dusty}`);
        assert.ok(!(valid.master.wobble > 0), `${seed}: wobble ${valid.master.wobble}`);
    }
});

test('jazz chords: at least 60% of chord events have a seventh or a ninth', () =>
{
    let all = 0, rich = 0;
    for (const { trace } of songs)
        for (const e of events(trace))
        {
            const iv = intervals(e.chord);
            ++all, (iv.has(10) || iv.has(11) || iv.has(2)) && ++rich;
        }
    assert.ok(rich >= .6*all, `${rich} of ${all} chords (${(100*rich/all).toFixed(0)}%) have a seventh or ninth`);
});

test('ii-V: at least 60% of songs move from a minor seventh to the dominant seventh a fourth higher', () =>
{
    let have = 0;
    for (const { trace } of songs)
    {
        const list = events(trace);
        list.some((e, k) =>
        {
            const a = e.chord, b = list[k + 1] && list[k + 1].chord;
            if (!b)
                return false;
            const ia = intervals(a), ib = intervals(b);
            return ia.has(3) && !ia.has(4) && ia.has(10) && mod(b.root - a.root) == 5 && ib.has(4) && ib.has(10) && !ib.has(3);
        }) && ++have;
    }
    assert.ok(have >= .6*songs.length, `${have} of ${songs.length} songs have a ii-V`);
});

test('unlike Lo-fi: faster (median 8 bpm or more above), no sub bass', () =>
{
    const lofi = seeds.map(seed => P.songValidate(P.generate('lofi', {}, seeded(seed))).bpm);
    const jazz = songs.map(x => x.valid.bpm);
    assert.ok(median(jazz) >= median(lofi) + 8, `Jazz-hop median ${median(jazz)} bpm, Lo-fi ${median(lofi)}`);
    for (const { seed, valid } of songs)
    {
        assert.ok(!valid.instruments.some((x, i) => i == 4 && x.type == 'sub'), `${seed}: a sub bass`);
    }
});
