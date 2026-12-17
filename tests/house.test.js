'use strict';

// Overnight 10, Task 3: Deep house, a band style (docs/superpowers/specs/2026-12-06-deep-house-jazz-hop-design.md).
// Forty songs held to what makes it house: the tempo, the kick on every beat where it peaks, the open hat on
// the off-beats of its choruses and drops, the chords and bass ducking to the kick, its palettes, minor-ninth
// country (minor or dorian mostly), and nothing the user rejected (no dusty, wobble or FX events).
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'musicStyles', 'musicScales', 'songValidate', 'songLayout', 'arrangeLast', 'musicBake']);

// each song with its plan (the trace is the last song's, so it is read right after generating)
const songs = [...Array(40).keys()].map(k =>
{
    const song = P.generate('house', {}, seeded(1 + k));
    return { song, trace: P.arrangeLast() };
});

// the steps (song-wide) where an instrument strikes, and each section's span in steps with its plan
function read({ song, trace })
{
    const v = P.songValidate(song), l = P.songLayout(v), bar = l.barSteps;
    const hits = inst => new Set(l.notes.filter(n => n.inst == inst).map(n => Math.round(n.step)));
    const spans = l.sections.map(s => ({ name: v.sections[s.section].name, plan: trace[s.section], from: Math.round(l.stepAt(s.start)), bars: v.sections[s.section].bars }));
    return { v, l, bar, hits, spans };
}

test('house: is offered, as Deep house', () =>
{
    assert.ok(P.musicStyles.house, 'musicStyles.house');
    assert.strictEqual(P.musicStyles.house.name, 'Deep house');
});

test('house: tempo 118 to 124', () =>
{
    for (const { song } of songs)
        assert.ok(song.bpm >= 118 && song.bpm <= 124, `${song.name}: ${song.bpm} bpm`);
});

test('house: the kick on 95% of the beats or more where the energy is 3 or more', () =>
{
    let beats = 0, kicked = 0;
    for (const s of songs)
    {
        const { bar, hits, spans } = read(s), kick = hits(0);
        for (const sp of spans)
            if (sp.plan && sp.plan.energy >= 3)
                for (let b = 0; b < sp.bars; ++b)
                    for (let q = 0; q < 4; ++q)
                        ++beats, kick.has(sp.from + b*bar + 4*q) && ++kicked;
    }
    assert.ok(beats > 1000, `${beats} beats at energy 3 or more`);
    assert.ok(kicked/beats >= .95, `the kick on ${(100*kicked/beats).toFixed(1)}% of ${beats} beats`);
});

test('house: the open hat on 75% of the off-beat eighths of its choruses and drops', () =>
{
    let offs = 0, opened = 0;
    for (const s of songs)
    {
        const { v, bar, hits, spans } = read(s), open = v.instruments[3];
        assert.ok(['ahat', 'kithat'].includes(open.type) && open.knobs[0] >= .4, `${s.song.name}: the perc slot is an open hat (${open.type} ${open.knobs})`);
        const at = hits(3);
        for (const sp of spans)
            if (sp.name == 'chorus' || sp.name == 'drop')
                for (let b = 0; b < sp.bars; ++b)
                    for (const off of [2, 6, 10, 14])
                        ++offs, at.has(sp.from + b*bar + off) && ++opened;
    }
    assert.ok(offs > 1000, `${offs} off-beats in choruses and drops`);
    assert.ok(opened/offs >= .75, `the open hat on ${(100*opened/offs).toFixed(1)}% of ${offs} off-beats`);
});

test('house: the chords and the bass duck to the kick', () =>
{
    for (const { song } of songs)
        for (const i of [4, 6])
        {
            const inst = song.instruments[i];
            assert.ok(inst.pump > 0 && inst.pumpMode == 'kick', `${song.name}: slot ${i} ${inst.type} pump ${inst.pump} ${inst.pumpMode}`);
        }
});

test('house: every song is in one of its palettes, and all three are drawn', () =>
{
    const seen = new Set;
    for (const { song } of songs)
    {
        const name = song.edit && song.edit.palette;
        assert.ok(['Warehouse', 'Velvet', 'Sunrise'].includes(name), `${song.name}: palette ${name}`);
        seen.add(name);
    }
    assert.strictEqual(seen.size, 3, [...seen].join());
});

test('house: minor or dorian in 70% of songs or more', () =>
{
    const dark = songs.filter(({ song }) => ['minor', 'dorian'].includes(song.edit.draws.scale)).length;
    assert.ok(dark >= 28, `${dark} of 40`);
});

test('house: clean: no dusty, no wobble, no FX events or noise beds', () =>
{
    const banned = ['riser', 'revswell', 'downlifter', 'impact', 'airbed', 'drone', 'crackle'];
    for (const { song } of songs)
    {
        const m = P.songValidate(song).master;
        assert.ok(!m.dusty && !m.wobble, `${song.name}: dusty ${m.dusty} wobble ${m.wobble}`);
        for (const inst of song.instruments)
            assert.ok(!banned.includes(inst.type), `${song.name}: ${inst.type}`);
    }
});

test('house: a song bakes clean', () =>
{
    const { song } = songs[0], { samples: [left, right] } = P.musicBake(song);
    let peak = 0;
    for (let i = 0; i < left.length; ++i)
        peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
    assert.ok(left.every(isFinite) && right.every(isFinite), 'finite');
    assert.ok(peak <= 1 && peak > .2, `peaks at ${peak}`);
});
