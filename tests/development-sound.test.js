'use strict';
// Overnight 11, Task 3c: sound that moves inside long sections (arrange-sound.js). Choruses and drops
// were frozen (no curve: close = 0), and the long verses moved only half the time. A long section's
// sustained part (pad or chords, bass, counter or second voice) now breathes (a cutoff dip and back,
// never above its own cutoff), drifts (a pan arc away and back) or blooms (an echo or reverb swell into
// a phrase end and back), drawn per song from a menu. Measured with tools/development.js: a curve counts
// only where it is audible by that tool's thresholds, on a part sounding inside its span.
const test = require('node:test'), assert = require('node:assert');
const D = require('../tools/development.js');
const { loadAll, seeded } = require('./load.js');
const G = loadAll(['generate', 'musicStyleNamed', 'musicStyles', 'songValidate', 'songCurveRange', 'songLimits', 'reroll', 'arrangeLast']);
const band = ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'house', 'jazzhop'];
const COUNT = 24;
const made = {};
const songs = style => made[style] || (made[style] = [...Array(COUNT).keys()].map(k =>
{
    const raw = G.generate(style, {}, seeded(1001 + k)), plan = G.arrangeLast();
    return { raw, plan, v: G.songValidate(JSON.parse(JSON.stringify(raw))), m: D.measure(raw, G.musicStyleNamed(style)) };
}));
const mean = list => { const x = list.filter(v => v !== null && v !== undefined); return x.length ? x.reduce((a, b) => a + b, 0)/x.length : null; };

// the floors, from the 24 seeds measured, less .03, to the .05 below (never under the plan's targets, .7 and .75).
// Measured (curvePeaks, curveLongSections; the baseline both 0 and .37-.61): synthwave .96 .96, chiptune .91 .83,
// dnb .94 .97, ambient .88 .79, lofi .94 .83, house .90 .90, jazzhop 1 .99
const floors =
{
    synthwave: { peaks: .9, long: .9 },
    chiptune:  { peaks: .85, long: .75 },
    dnb:       { peaks: .9, long: .9 },
    ambient:   { peaks: .8, long: .75 },
    lofi:      { peaks: .9, long: .8 },
    house:     { peaks: .85, long: .85 },
    jazzhop:   { peaks: .95, long: .95 },
};

for (const style of band)
    test(`${style}: long peaks and long sections carry an audible curve (development.js curvePeaks, curveLongSections)`, () =>
    {
        const list = songs(style), peaks = mean(list.map(x => x.m.peakCurves)), long = mean(list.map(x => x.m.curveMotion));
        assert.ok(peaks >= floors[style].peaks, `${style}: curvePeaks ${peaks?.toFixed(2)} under ${floors[style].peaks}`);
        assert.ok(long >= floors[style].long, `${style}: curveLongSections ${long?.toFixed(2)} under ${floors[style].long}`);
    });

test('every curve as written is inside validate.js\'s ranges: points in the section, values in the param\'s range, in order, at most 8', () =>
{
    for (const style of band)
        for (const { raw } of songs(style))
            raw.sections.forEach((s, k) =>
            {
                const auto = s.auto || [];
                assert.ok(auto.length <= G.songLimits.auto, `${style} ${raw.name} section ${k}: ${auto.length} curves`);
                for (const a of auto)
                {
                    const where = `${style} ${raw.name} section ${k} (${s.name}): ${a.inst} ${a.param} ${JSON.stringify(a.points)}`;
                    assert.ok(Number.isInteger(a.inst) && a.inst >= -1 && a.inst < raw.instruments.length, where);
                    const range = G.songCurveRange[a.param];
                    assert.ok(range, where);
                    assert.ok(a.points.length >= 2 && a.points.length <= G.songLimits.autoPoints, where);
                    a.points.forEach(([bar, value], j) =>
                    {
                        assert.ok(bar >= 0 && bar <= s.bars && value >= range[0] && value <= range[1], where);
                        assert.ok(!j || bar >= a.points[j - 1][0], where);
                    });
                }
            });
});

// (a counter or second voice the voice cap took out after the arrangement, generate.js musicVoiceCap, may keep
// the older curves written for it: the arrangement wrote it there; the cap's turns are decided on the notes later.
// Never a life curve (a breath, drift or bloom: three points or more that start and end where the part is):
// life() leaves a section where the two take turns alone. Without that guard ~300 such curves sat on silent parts)
const lifeShaped = (a, inst) =>
{
    const own = a.param == 'cutoff' ? +Math.min(1, inst.cutoff ?? 1).toFixed(3) : a.param == 'pan' ? +(inst.pan || 0).toFixed(3) : 1, p = a.points;
    return [4, 6, 7, 9].includes(a.inst) && ['cutoff', 'pan', 'echo', 'reverb'].includes(a.param) && p.length >= 3 &&
        Math.abs(p[0][1] - own) < .002 && Math.abs(p[p.length - 1][1] - own) < .002 && p.some(q => Math.abs(q[1] - own) >= .002);
};
test('no curve on a part that does not sound in its section (a turn the voice cap took aside), and never a life curve', () =>
{
    for (const style of band)
        for (const { v, plan } of songs(style))
            v.sections.forEach((s, k) =>
            {
                const bar = v.beatsPerBar*v.stepsPerBeat, heard = new Set;
                for (const [p, from, to] of s.patterns)
                {
                    const pat = v.patterns[p];
                    pat.notes.some(n => Math.floor(n[0]/bar) < to - from) && heard.add(pat.inst);
                }
                const capped = i => (i == 7 || i == 9) && plan[k] && plan[k].layers && plan[k].layers[i == 7 ? 'counter' : 'second'];
                for (const a of s.auto || [])
                {
                    const where = `${style} ${v.name} section ${k} (${s.name}): a ${a.param} curve ${JSON.stringify(a.points)} on ${a.inst} (${v.instruments[a.inst]?.type}), which is silent there`;
                    if (a.inst < 0 || heard.has(a.inst))
                        continue;
                    assert.ok(capped(a.inst), where);
                    assert.ok(!lifeShaped(a, v.instruments[a.inst]), 'a life curve: ' + where);
                }
            });
});

test('a peak\'s filters never open a melodic part past its own cutoff (the brilliance gate is read on the instrument)', () =>
{
    for (const style of band)
        for (const { raw } of songs(style))
            raw.sections.forEach(s =>
            {
                if (!/chorus|drop/.test(s.name))
                    return;
                for (const a of s.auto || [])
                    if (a.param == 'cutoff' && [5, 6, 7, 9].includes(a.inst))
                        assert.ok(a.points.every(p => p[1] <= (raw.instruments[a.inst].cutoff ?? 1) + 1e-9), `${style} ${raw.name} ${s.name}: ${a.inst} ${JSON.stringify(a.points)} over ${raw.instruments[a.inst].cutoff ?? 1}`);
            });
});

test('a long section\'s motion is section-aligned: a sustained part\'s cutoff or pan curve in a long peak starts and ends where the part is (no step at the seams or the loop join)', () =>
{
    for (const style of band)
        for (const { raw } of songs(style))
            raw.sections.forEach(s =>
            {
                if (!/chorus|drop/.test(s.name) || s.bars < 8)
                    return;
                for (const a of s.auto || [])
                {
                    if (![4, 6, 7, 9].includes(a.inst) || !['cutoff', 'pan'].includes(a.param))
                        continue;
                    const own = a.param == 'pan' ? raw.instruments[a.inst].pan || 0 : raw.instruments[a.inst].cutoff ?? 1, p = a.points;
                    assert.ok(Math.abs(p[0][1] - own) < .002 && Math.abs(p[p.length - 1][1] - own) < .002, `${style} ${raw.name} ${s.name}: ${a.inst} ${a.param} ${JSON.stringify(p)} against ${own}`);
                }
            });
});

// (a part's curves follow the part: where a reroll of another part leaves its notes in a section as they were,
// its curves there stay too. The notes themselves may move with another part, outside this file: the drums move
// the bass, the pocket; a band chords reroll moves the counter, Overnight 10 Ruling #2)
test('a reroll moves no other part\'s curves where that part\'s notes stay', () =>
{
    for (const style of band)
        for (let seed = 1; seed <= 6; ++seed)
        {
            const song = G.generate(style, {}, seeded(seed));
            for (const part of ['drums', 'bass', 'melody', 'chords'])
            {
                const next = G.reroll(song, part, seeded(seed + 99)), own = G.musicStyles[style].partInstruments[part];
                assert.strictEqual(next.sections.length, song.sections.length);
                const notes = (x, s, i) => JSON.stringify(s.patterns.map(e => x.patterns[e[0]]).filter(p => p.inst == i).map(p => [p.bars, p.notes]));
                song.sections.forEach((s, k) =>
                {
                    const n = next.sections[k], kept = i => i < 0 || !own.includes(i) && notes(song, s, i) == notes(next, n, i);
                    const curves = a => JSON.stringify((a || []).filter(x => kept(x.inst)));
                    assert.strictEqual(curves(n.auto), curves(s.auto), `${style} ${seed}: rerolling ${part} moved section ${k}'s curves`);
                });
            }
        }
});

// (review, finding 3: the player's low-pass is resonant, effectFilterDamp .4, about +8 dB at its cutoff. The verse
// lead filter, .84-.95, puts that peak at 7-12 kHz: on the open sampled tops it raised the 6-12 kHz share 3-7 dB,
// a jazzhop fmpiano from -38.6 to -34.0 at .87 and -31.9 at .84, over the harsh line, tools/brilliance.js)
test('a sampled top lead (fmpiano, vibes, marimba, kalimba) has no verse or bridge filter: it would sit brighter, not darker', () =>
{
    let seen = 0;
    for (const style of ['house', 'jazzhop', 'lofi', 'dnb'])
        for (const { raw } of songs(style))
        {
            if (!['fmpiano', 'vibes', 'marimba', 'kalimba'].includes(raw.instruments[5].type))
                continue;
            for (const s of raw.sections.filter(s => /verse|bridge/.test(s.name) && s.patterns.some(e => raw.patterns[e[0]].inst == 5)))
                seen++, assert.ok(!(s.auto || []).some(a => a.inst == 5 && a.param == 'cutoff'), `${style} ${raw.name} ${s.name}: a ${raw.instruments[5].type} lead behind a filter`);
        }
    assert.ok(seen >= 20, `${seen} verses with a sampled lead`);
});

// (review, finding 2: the same resonance on a breath. A pad, counter or second voice dipped from its own cutoff
// sweeps the +8 dB peak down through 6-12 kHz: rendered as tools/brilliance.js renders, 57 of the 101 melodic breaths
// over 24 seeds were brighter on average across the dip (own, a quarter, half, the low point), open parts by 3-8 dB,
// and parts with their own lid (.85-.93) too (a dnb pad at .892 over -35 dB halfway down). The bass's breath, under
// the band, darkened in all 91 cases. So only a bass breathes; the pad and the counter drift or bloom)
test('only a bass breathes: no breath (a cutoff dip from where the part is and back) on a pad, counter or second voice', () =>
{
    let bass = 0;
    for (const style of band)
        for (const { raw } of songs(style))
            raw.sections.forEach(s =>
            {
                for (const a of (s.auto || []).filter(a => a.param == 'cutoff' && lifeShaped(a, raw.instruments[a.inst])))
                    a.inst == 4 ? bass++ : assert.fail(`${style} ${raw.name} ${s.name}: ${a.inst} (${raw.instruments[a.inst].type}) breathes ${JSON.stringify(a.points)}`);
            });
    assert.ok(bass >= 50, `${bass} bass breaths`);
});

// (a breath on a part whose filter is open, cutoff 1, dipped to .85 is a low-pass near 10 kHz: on a bass or a pad
// nothing is heard. A breath reaches into the part's band: under 6.8 kHz (.82), a bass's under 3.4 kHz (.7))
test('a long peak\'s breath is heard: a sustained part\'s cutoff curve dips to .82 or under, a bass\'s to .7', () =>
{
    let seen = 0;
    for (const style of band)
        for (const { raw } of songs(style))
            raw.sections.forEach(s =>
            {
                if (!/chorus|drop/.test(s.name) || s.bars < 8)
                    return;
                for (const a of (s.auto || []).filter(a => a.param == 'cutoff' && [4, 6, 7, 9].includes(a.inst)))
                {
                    const low = Math.min(...a.points.map(p => p[1]));
                    seen++, assert.ok(low <= (a.inst == 4 ? .7 : .82) + 1e-9, `${style} ${raw.name} ${s.name}: ${a.inst} (${raw.instruments[a.inst].type}) ${JSON.stringify(a.points)}`);
                }
            });
    assert.ok(seen >= 100, `${seen} breaths`);
});

// (a bass breath is a colour, not a muffle: a house bass at .56 dipped .2 sat under 600 Hz through a drop)
test('a bass breath keeps the line: it dips .16 at most and never under .42 (about 770 Hz)', () =>
{
    let seen = 0;
    for (const style of band)
        for (const { raw } of songs(style))
            for (const s of raw.sections)
                for (const a of (s.auto || []).filter(a => a.inst == 4 && a.param == 'cutoff' && a.points.length >= 3))
                {
                    const p = a.points, own = Math.min(1, raw.instruments[4].cutoff ?? 1);
                    if (Math.abs(p[0][1] - own) > .002 || Math.abs(p[p.length - 1][1] - own) > .002)
                        continue; // (a breath starts and ends where the part is; the filter bar and the build's opening do not)
                    const low = Math.min(...p.map(q => q[1]));
                    seen++, assert.ok(low >= .42 - 1e-9 && own - low <= Math.max(.16, own - .7) + 1e-9 && own - low >= .1 - 1e-9, `${style} ${raw.name} ${s.name}: ${JSON.stringify(p)} from ${own}`);
                }
    assert.ok(seen >= 50, `${seen} bass breaths`);
});
