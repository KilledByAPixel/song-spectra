'use strict';
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const B = loadAll(['blockEuclid', 'blockOnsets', 'musicSeeded', 'blockMelody', 'blockBass', 'blockChords', 'blockProgression',
    'blockProgressions', 'blockDrums', 'blockGrooves']);

// the gaps between hits, around the circle
const gaps = bits =>
{
    const on = bits.map((b, i) => b ? i : -1).filter(i => i >= 0);
    return on.map((s, i) => ((on[(i + 1)%on.length] - s) + bits.length)%bits.length || bits.length);
};

test('Euclid spreads hits as evenly as they go', () =>
{
    assert.deepStrictEqual(B.blockEuclid(3, 8), [1,0,0,1,0,0,1,0]);   // the tresillo
    assert.deepStrictEqual(B.blockEuclid(4, 16), [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0]);
    for (let steps = 1; steps <= 32; ++steps)
        for (let hits = 0; hits <= steps; ++hits)
        {
            const bits = B.blockEuclid(hits, steps);
            assert.strictEqual(bits.length, steps);
            assert.strictEqual(bits.filter(Boolean).length, hits, `${hits} over ${steps}`);
            if (hits)
            {
                assert.strictEqual(bits[0], 1, `${hits} over ${steps} starts on a hit`);
                const g = gaps(bits);
                assert.ok(Math.max(...g) - Math.min(...g) <= 1, `${hits} over ${steps}: gaps ${g}`);
            }
        }
});

test('Euclid rotates, and takes any numbers without breaking', () =>
{
    assert.deepStrictEqual(B.blockEuclid(3, 8, 1), [0,1,0,0,1,0,0,1]);
    assert.deepStrictEqual(B.blockEuclid(3, 8, -1), [0,0,1,0,0,1,0,1]);
    assert.deepStrictEqual(B.blockEuclid(3, 8, 9), B.blockEuclid(3, 8, 1));
    assert.deepStrictEqual(B.blockEuclid(9, 8), Array(8).fill(1));
    assert.deepStrictEqual(B.blockEuclid(-2, 8), Array(8).fill(0));
    assert.deepStrictEqual(B.blockEuclid(3, 0), []);
    assert.deepStrictEqual(B.blockOnsets(B.blockEuclid(3, 8)), [0, 3, 6]);
});

test('a seeded random function repeats itself, and differs by seed', () =>
{
    const a = B.musicSeeded(5), b = B.musicSeeded(5), c = B.musicSeeded(6);
    const run = r => Array.from({ length: 50 }, r);
    const x = run(a);
    assert.deepStrictEqual(x, run(b));
    assert.notDeepStrictEqual(x, run(c));
    assert.ok(x.every(v => v >= 0 && v < 1));
});

// every note is [step, degree, length, velocity], inside its bars
const wellFormed = (notes, bars, barSteps, what) =>
{
    assert.ok(Array.isArray(notes) && notes.length, what + ': no notes');
    for (const n of notes)
    {
        assert.ok(n.length == 4 && n.every(isFinite), what + ': ' + n);
        assert.ok(Number.isInteger(n[0]) && n[0] >= 0 && n[0] < bars*barSteps, what + ' step ' + n[0]);
        assert.ok(Number.isInteger(n[1]) && Math.abs(n[1]) <= 24, what + ' degree ' + n[1]);
        assert.ok(Number.isInteger(n[2]) && n[2] >= 1, what + ' length ' + n[2]);
        assert.ok(n[3] > 0 && n[3] <= 1, what + ' velocity ' + n[3]);
    }
};

for (const method of ['stride', 'motif', 'contour', 'callResponse', 'arpeggio', 'riff'])
    test(`melody by ${method}: well formed, varied, repeatable, and resting at the end`, () =>
    {
        const seen = new Set;
        for (let k = 0; k < 60; ++k)
            for (const barSteps of [16, 12])
            {
                const o = { bars: 4, barSteps, beats: barSteps/4, density: (k%5)/4, scaleLength: k%2 ? 7 : 5 };
                const notes = B.blockMelody(method, B.musicSeeded(k), o);
                wellFormed(notes, 4, barSteps, method);
                assert.deepStrictEqual(B.blockMelody(method, B.musicSeeded(k), o), notes, 'repeatable');
                seen.add(JSON.stringify(notes));
                // nothing hangs past the phrase
                assert.ok(notes.every(n => n[0] + n[2] <= 4*barSteps), method + ' rings past its bars');
            }
        assert.ok(seen.size > 40, `${method} made only ${seen.size} different melodies`);
    });

test('a denser melody has more notes', () =>
{
    const count = density => { let n = 0; for (let k = 0; k < 40; ++k) n += B.blockMelody('contour', B.musicSeeded(k), { bars: 4, barSteps: 16, beats: 4, density, scaleLength: 7 }).length; return n; };
    assert.ok(count(1) > 1.5*count(0), `${count(1)} against ${count(0)}`);
});

for (const method of ['pulse', 'octave', 'walking', 'arpeggio', 'syncopated', 'long', 'follow'])
    test(`bass by ${method}: well formed and varied`, () =>
    {
        const seen = new Set;
        for (let k = 0; k < 40; ++k)
        {
            const o = { bars: 2, barSteps: 16, beats: 4, density: (k%5)/4, scaleLength: 7, kick: [0, 4, 8, 12] };
            const notes = B.blockBass(method, B.musicSeeded(k), o);
            wellFormed(notes, 2, 16, method);
            assert.ok(notes.every(n => n[1] <= 7), method + ' climbs too high for a bass');
            seen.add(JSON.stringify(notes));
        }
        assert.ok(seen.size >= (method == 'long' || method == 'follow' ? 2 : 8), `${method} made only ${seen.size}`);
    });

test('progressions come in moods and are four chords of scale degrees', () =>
{
    for (const mood of ['bright', 'dark', 'dreamy'])
    {
        assert.ok(B.blockProgressions[mood].length >= 6, mood);
        for (const p of B.blockProgressions[mood])
            assert.ok(p.length == 4 && p.every(c => Number.isInteger(c) && c >= 0 && c < 7), mood + ' ' + p);
        assert.strictEqual(B.blockProgression(B.musicSeeded(1), mood).length, 4);
    }
});

for (const rhythm of ['held', 'stabs', 'offbeat', 'broken', 'pulse'])
    test(`chords played ${rhythm}: well formed, several notes at once where held`, () =>
    {
        for (let k = 0; k < 20; ++k)
        {
            const notes = B.blockChords(rhythm, B.musicSeeded(k), { bars: 1, barSteps: 16, beats: 4, voicing: k%2 ? 'seventh' : 'triad', scaleLength: 7 });
            wellFormed(notes, 1, 16, rhythm);
            if (rhythm != 'broken')
                assert.ok(notes.filter(n => n[0] == notes[0][0]).length >= 3, rhythm + ' is not a chord');
        }
    });

test('every voicing is a chord of its own notes', () =>
{
    const { blockVoicings } = loadAll(['blockVoicings']);
    for (const voicing of ['triad', 'seventh', 'sus', 'open', 'ninth'])
    {
        assert.ok(blockVoicings[voicing], voicing);
        const notes = B.blockChords('held', B.musicSeeded(1), { bars: 1, barSteps: 16, beats: 4, voicing, scaleLength: 7 });
        assert.strictEqual(notes.length, blockVoicings[voicing].length, voicing);
        assert.ok(new Set(notes.map(n => n[1])).size == notes.length, voicing + ' doubles a note');
    }
});

test('every groove gives drums on their own rows', () =>
{
    for (const groove of Object.keys(B.blockGrooves))
        for (const hats of ['eighths', 'sixteenths', 'euclid', 'offbeat'])
            for (const barSteps of [16, 12])
            {
                const d = B.blockDrums(B.musicSeeded(3), { groove, hats, barSteps, density: .5 });
                for (const row of ['kick', 'snare', 'hat', 'perc'])
                    assert.ok(Array.isArray(d[row]), groove + ' ' + row);
                assert.ok(d.kick.length, groove + ' has no kick');
                d.kick.concat(d.snare, d.hat, d.perc).forEach(n => assert.ok(n[0] >= 0 && n[0] < barSteps && n[3] > 0 && n[3] <= 1, groove + ' ' + n));
            }
});

test('a Euclid setting overrides a drum row', () =>
{
    const d = B.blockDrums(B.musicSeeded(3), { groove: 'fourFloor', hats: 'eighths', barSteps: 16, density: .5, euclid: { hat: [5, 16, 2] } });
    assert.deepStrictEqual(d.hat.map(n => n[0]), B.blockOnsets(B.blockEuclid(5, 16, 2)));
});
