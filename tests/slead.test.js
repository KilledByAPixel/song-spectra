'use strict';

// overnight 10, 6b: the Synthwave lead was dull (the slead at -59 dB brilliance, the user's good tops sat
// in [-63, -38] and harsh began at -35): its tone, now drawn past .6, opens the voice's softening low-pass,
// to about -43. (Techno draws its tone from 0, .5 and 1, not under .6 as this said: overnight 11, below)
const test = require('node:test'), assert = require('node:assert');
const { measure, harsh } = require('../tools/brilliance.js');

// the first 3 takes at the phrase's own register, as tools/brilliance.js sampled before overnight 11
const low = row => { const v = row.takes.filter(t => t.shift == 0).slice(0, 3).map(t => t.v); return v.reduce((a, b) => a + b, 0)/v.length; };

test('the Synthwave lead is clear, not harsh; Techno\'s as it was', () =>
{
    // (overnight 16: a palette sets the lead's tone, each inside the band the user's good tops sat in; overnight 21: down to -68, a sound unchanged since overnight 20 in the low key of a new loop)
    // (the fat lead has Synthwave's tune now, and this voice answers it; the listener chose the fat lead, darker up here than this band, so it is only held under the harsh line)
    const [synth] = measure(['synthwave'], 20, 'slead'), fat = measure(['synthwave'], 20, 'fatlead').find(r => r.role == 'lead'), [techno] = measure(['techno'], 6, 'slead');
    for (const t of synth.takes)
        assert.ok(t.v > -68 && t.v < -35, `synthwave slead ${t.v.toFixed(1)} dB (seed ${t.seed}, +${t.shift})`);
    assert.ok(fat.takes.length);
    for (const t of fat.takes)
        assert.ok(t.v < -35, `synthwave fatlead ${t.v.toFixed(1)} dB (seed ${t.seed}, +${t.shift})`);
    // (overnight 19: the filters ring less on purpose, for less harshness: inside the same band as Synthwave's; overnight 22: down to -68 as there, its slow wave read at its brightest)
    assert.ok(low(techno) > -68 && low(techno) < -38, 'techno slead ' + low(techno).toFixed(1) + ' dB');
});

// overnight 11 (Techno #1, Synthwave #1): the tone opened the softening to 15 kHz, so Techno's saw (tone 1,
// a song in three) read -17 to -33 dB, and the Synthwave chorus lead, an octave over the phrase, -26 to -29.
// Every slead the two styles draw, at every tone and every register it plays, is under the harsh line
for (const style of ['techno', 'synthwave'])
    test(`every ${style} slead, every tone and register, under ${harsh} dB`, () =>
    {
        const [row] = measure([style], 40, 'slead');
        const bad = row.takes.filter(t => t.v > harsh).map(t => `${t.seed} tone ${t.knobs[0].toFixed(2)} oct ${t.octave} +${t.shift}: ${t.v.toFixed(1)}`);
        assert.deepStrictEqual(bad, [], `${bad.length} of ${row.takes.length} takes harsh`);
    });

// overnight 11 (Synthwave #1, its brass half): the brass chorus lead, an octave over the phrase, read -28 dB
// (the dry chorus stems of 1004, 1005, 1006, 1024: -30.8 to -33.4) while every slead now sits under the line.
// Every Synthwave brass, every register it plays, is under the harsh line.
test(`every synthwave brass, every register, under ${harsh} dB`, () =>
{
    const [row] = measure(['synthwave'], 40, 'brass');
    const bad = row.takes.filter(t => t.v > harsh).map(t => `${t.seed} bright ${t.knobs[0].toFixed(2)} +${t.shift}: ${t.v.toFixed(1)}`);
    assert.deepStrictEqual(bad, [], `${bad.length} of ${row.takes.length} takes harsh`);
});
