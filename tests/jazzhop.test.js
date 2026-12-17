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

test('drums from the studio kit or the style\'s own, never the wood kit', () =>
{
    const kits = new Set;
    for (const { seed, song, valid } of songs)
    {
        const kit = song.edit.draws.kit;
        kits.add(kit);
        assert.ok(['studio', 'style'].includes(kit), `${seed}: kit ${kit}`);
        assert.ok(!valid.instruments.some(i => ['woodsnare', 'woodtom'].includes(i.type)), `${seed}: a wood drum`);
    }
    assert.ok(kits.has('studio'), 'the studio kit is drawn');
});

test('unlike Lo-fi: faster (median 8 bpm or more above), no sub bass, a mallet or FM piano lead', () =>
{
    const lofi = seeds.map(seed => P.songValidate(P.generate('lofi', {}, seeded(seed))).bpm);
    const jazz = songs.map(x => x.valid.bpm);
    assert.ok(median(jazz) >= median(lofi) + 8, `Jazz-hop median ${median(jazz)} bpm, Lo-fi ${median(lofi)}`);
    for (const { seed, valid } of songs)
    {
        assert.ok(!valid.instruments.some((x, i) => i == 4 && x.type == 'sub'), `${seed}: a sub bass`);
        assert.ok(['vibes', 'fmpiano', 'marimba'].includes(valid.instruments[5].type), `${seed}: lead ${valid.instruments[5].type}`);
    }
});

test('palettes Blue Note, Corner and Mallet, each drawn', () =>
{
    const names = P.musicStyles.jazzhop.palettes.map(p => p.name).sort();
    assert.deepStrictEqual(names, ['Blue Note', 'Corner', 'Mallet']);
    assert.deepStrictEqual([...new Set(songs.map(x => x.song.edit.palette))].sort(), names);
});

// (overnight 11 critic, Jazz-hop #1: a long chorus plans its second voice half way, bar 9, but the voice cap kept one
// extra line a section, the 16-bar counter, so in 12 of 16 such choruses nothing entered for 16 bars. The counter hands
// over to the second voice at bar 9, one extra line at a time, and the planned entry is heard)
test('a 16-bar chorus that plans its second voice at bar 9 sounds it there, entering, in every song', () =>
{
    const bad = [];
    let planned = 0;
    for (const { seed, song, trace } of songs)
    {
        const barSteps = song.beatsPerBar*4;
        song.sections.forEach((s, i) =>
        {
            const t = trace[i], second = t && t.layers && t.layers.second;
            if (!t || !t.peak || t.finale || s.bars < 16 || !second || second[0] != 8)
                return;
            ++planned;
            const bars = new Set;
            for (const [p] of s.patterns)
                song.patterns[p].inst == 9 && song.patterns[p].notes.forEach(x => bars.add(Math.floor(x[0]/barSteps)));
            const early = [...bars].filter(b => b < 8).length, late = [...bars].filter(b => b >= 8).length;
            (early || !late) && bad.push(`${seed} ${s.name} ${i}: second voice in ${early} bars before bar 9, ${late} from it`);
        });
    }
    assert.ok(planned >= 8, `only ${planned} long choruses plan the entry`);
    assert.deepStrictEqual(bad, [], `${bad.length} of ${planned}`);
});

// (overnight 11 critic, Jazz-hop #3: the families' snare fills barely rose over the groove, some fell under it, so 63% of
// the boundaries into a chorus in songs with fills read as no fill. Each snare fill, with the groove it keeps before its
// first hit, has at least 3 onsets over the family's busiest B or peak bar (2 to read as a fill, 1 for a bar's turn);
// the backbeat stays hard. Fill 2 is the perc's, for a kit with toms)
test('each Jazz-hop family\'s snare fills rise at least 3 onsets over its busiest groove bar, keeping the backbeat', () =>
{
    const G = loadAll(['libraryGrooves']).libraryGrooves, bad = [];
    for (const f of G.filter(g => g.style == 'jazzhop'))
    {
        const barOf = (name, b) => f[name].snare.filter(([s]) => Math.floor(s/16) == b).map(([s, v]) => [s % 16, v]);
        const bars = ['B', 'peak'].flatMap(name => [0, 1, 2, 3].map(b => barOf(name, b))), busiest = Math.max(...bars.map(b => b.length));
        f.fills.forEach((fill, k) =>
        {
            if (!fill.snare.length)
                return;
            const from = fill.snare[0][0], kept = Math.max(...bars.map(b => b.filter(([s]) => s < from).length)), n = kept + fill.snare.length;
            n >= busiest + 3 || bad.push(`${f.id} fill ${k}: ${n} onsets against ${busiest}`);
            const at = new Map(fill.snare);
            [4, 12].every(s => s < from || at.get(s) >= .9) || bad.push(`${f.id} fill ${k}: a soft backbeat`);
        });
    }
    assert.deepStrictEqual(bad, []);
});

// (the same, as heard at the boundaries: in songs that drew fills, the share of entries into a chorus that tools/development.js
// reads as a fill, .37 before. Not all reach it: a break or intro with no snare has no fill, and the block fills' pickups
// (style fillKinds) rise by one hit)
test('in Jazz-hop songs with fills, at least 60% of the boundaries into a chorus read as a fill', () =>
{
    const D = require('../tools/development.js'), G = loadAll(['musicStyleNamed']), style = G.musicStyleNamed('jazzhop');
    let into = 0, read = 0;
    for (const { song } of songs.filter(x => x.song.edit.draws.fills))
        for (const b of D.measure(song, style).boundaries.filter(b => b.peak))
            ++into, b.devices.includes('fill') && ++read;
    assert.ok(into >= 30, `only ${into} boundaries`);
    assert.ok(read/into >= .6, `${read} of ${into} read as a fill`);
});

// (overnight 11 review of Jazz-hop #1: where the counter hands over to the second voice at bar 9, the second held a slow
// line, about 1.5 notes a bar, for a counter of 4.5 to 16: the long peaks' second halves thinned, in every drum and bass
// drop. The second voice takes the counter's figure up, in its own sound and register: as many notes a bar as the counter
// played, all told (90%), never under 60% in one section (two slow lines differ by a note here and there). A held second, a
// pad's or strings', takes nothing over: the cap chooses between the two, as before. In the band styles that hand over, 24 songs each)
test('where the counter hands over to the second voice, the second plays as many notes a bar as the counter', () =>
{
    const bad = [];
    let handed = 0, before = 0, after = 0;
    for (const style of ['jazzhop', 'house', 'dnb', 'synthwave', 'lofi'])
        for (let seed = 1001; seed <= 1024; ++seed)
        {
            const song = P.generate(style, {}, seeded(seed)), trace = P.arrangeLast(), barSteps = song.beatsPerBar*4;
            song.sections.forEach((s, i) =>
            {
                const t = trace[i], c = t && t.layers && t.layers.counter, v = t && t.layers && t.layers.second;
                if (!c || !v || c[1] >= s.bars || v[0] != c[1])
                    return;
                const count = inst => s.patterns.filter(([p]) => song.patterns[p].inst == inst).reduce((n, [p]) => n + song.patterns[p].notes.length, 0);
                const was = count(7)/(c[1] - c[0]), now = count(9)/(v[1] - v[0]);
                ++handed, before += was, after += now, now >= .6*was || bad.push(`${style} ${seed} ${s.name} ${i}: counter ${was.toFixed(1)} a bar, then the second ${now.toFixed(1)}`);
            });
        }
    assert.ok(handed >= 20, `only ${handed} hand-overs`);
    assert.deepStrictEqual(bad, [], `${bad.length} of ${handed}`);
    assert.ok(after >= .9*before, `the second ${(after/handed).toFixed(1)} notes a bar against the counter's ${(before/handed).toFixed(1)}`);
});
