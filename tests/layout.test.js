'use strict';
const test = require('node:test'), assert = require('node:assert');
const { songValidate, songLayout, hashRandom } = require('./load.js').loadPlayer(['songValidate', 'songLayout', 'hashRandom']);

// 120 bpm, 4 steps a beat: a step is 44100*60/120/4 = 5512.5, rounded to 5513 samples
const STEP = 5513;
const layout = song => songLayout(songValidate({ v: 1, ...song }));
const base = more => ({
    instruments: [{ type: 'akick' }, { type: 'slead' }],
    patterns: [{ inst: 0, notes: [[0], [8]] }, { inst: 1, notes: [[0, 0], [4, 2, 2, .5]] }],
    sections: [{ bars: 2, patterns: [0] }],
    ...more });
const times = l => l.notes.map(n => n.time/STEP);

test('a step is a whole number of samples', () =>
{
    const l = layout(base());
    assert.strictEqual(l.stepSamples, STEP);
    assert.strictEqual(l.barSteps, 16);
    assert.strictEqual(l.beatSamples, STEP*4);
    assert.strictEqual(l.length, STEP*32);
    // SP13KTRA's tempo: exactly 5250
    assert.strictEqual(layout(base({ bpm: 126 })).stepSamples, 5250);
});

test('a pattern repeats to fill its section', () =>
{
    assert.deepStrictEqual(times(layout(base())), [0, 8, 16, 24]);
});

test('a note carries everything the bake needs', () =>
{
    const l = layout(base({ sections: [{ bars: 1, patterns: [1] }] }));
    assert.deepStrictEqual(l.notes, [
        { time: 0,      inst: 1, pitch: 0, length: STEP,   vel: 1,  step: 0, position: 0 },
        { time: 4*STEP, inst: 1, pitch: 5, length: 2*STEP, vel: .5, step: 4, position: 0 }]);
});

test('a long pattern is cut at the end of its section', () =>
{
    const l = layout(base({ patterns: [{ inst: 0, bars: 3, notes: [[0], [16], [40]] }], sections: [{ bars: 4, patterns: [0] }] }));
    // the pattern runs once whole (0, 16, 40), then its first bar again in bar 4 (48)
    assert.deepStrictEqual(times(l), [0, 16, 40, 48]);
});

test('a pattern over part of a section starts from its own first step', () =>
{
    const l = layout(base({ sections: [{ bars: 4, patterns: [[0, 1, 2], [0, 3]] }] }));
    assert.deepStrictEqual(times(l), [16, 24, 48, 56]);
    assert.deepStrictEqual(times(layout(base({ sections: [{ bars: 4, patterns: [[0, 2, 2]] }] }))), []);
});

test('sections follow the order, and the loop point is a section start', () =>
{
    const l = layout(base({
        sections: [{ bars: 1, patterns: [0] }, { bars: 3, patterns: [] }],
        order: [0, 1, 0], loop: 1 }));
    assert.deepStrictEqual(times(l), [0, 8, 64, 72]);
    assert.deepStrictEqual(l.notes.map(n => n.position), [0, 0, 2, 2]);
    assert.deepStrictEqual(l.notes.map(n => n.step), [0, 8, 64, 72]);
    assert.deepStrictEqual(l.sections, [
        { section: 0, start: 0,       end: 16*STEP },
        { section: 1, start: 16*STEP, end: 64*STEP },
        { section: 0, start: 64*STEP, end: 80*STEP }]);
    assert.strictEqual(l.loopStart, 16*STEP);
    assert.strictEqual(l.length, 80*STEP);
});

test('degrees walk the scale, below the root too', () =>
{
    const pitches = degrees => layout(base({
        patterns: [{ inst: 1, notes: degrees.map((d, i) => [i, d]) }],
        sections: [{ bars: 1, patterns: [0] }] })).notes.map(n => n.pitch);
    // minor pentatonic: 0 3 5 7 10
    assert.deepStrictEqual(pitches([0, 1, 4, 5, 9, 10, -1, -5, -6]), [0, 3, 10, 12, 22, 24, -2, -12, -14]);
});

test('key, octave and tune move a pitched note', () =>
{
    const l = layout(base({ key: 3, instruments: [{ type: 'akick' }, { type: 'slead', octave: -2, tune: .25 }],
        sections: [{ bars: 1, patterns: [1] }] }));
    assert.deepStrictEqual(l.notes.map(n => n.pitch), [-20.75, -15.75]); // .25 + 3 - 24, and 5 more
});

test('a drum ignores key, scale and chord: its degree is semitones', () =>
{
    const l = layout(base({ key: 5, patterns: [{ inst: 0, notes: [[0, 0], [4, 2], [8, -3]] }],
        sections: [{ bars: 1, chords: [3], patterns: [0] }] }));
    assert.deepStrictEqual(l.notes.map(n => n.pitch), [0, 2, -3]);
});

test('a chord moves its bar, in the scale or in parallel', () =>
{
    const song = parallel => base({ parallel,
        patterns: [{ inst: 1, notes: [[0, 0], [4, 1], [8, 4]] }],
        sections: [{ bars: 3, chords: [0, 1], patterns: [0] }] });
    // bars 1 and 3 on chord 0, bar 2 on chord 1 (the chords repeat)
    assert.deepStrictEqual(layout(song(false)).notes.map(n => n.pitch), [0,3,10, 3,5,12, 0,3,10]);
    // in parallel the pattern keeps its shape and moves 3 semitones
    assert.deepStrictEqual(layout(song(true)).notes.map(n => n.pitch), [0,3,10, 3,6,13, 0,3,10]);
});

test('three beats to a bar, three steps to a beat', () =>
{
    const l = layout(base({ beatsPerBar: 3, stepsPerBeat: 3, patterns: [{ inst: 0, notes: [[0], [8]] }] }));
    assert.strictEqual(l.barSteps, 9);
    assert.strictEqual(l.stepSamples, 7350); // 44100*60/120/3
    assert.deepStrictEqual(l.notes.map(n => n.time/7350), [0, 8, 9, 17]);
});

test('swing delays every second step', () =>
{
    const l = layout(base({ swing: .5, patterns: [{ inst: 0, notes: [[0], [1], [2], [3]] }], sections: [{ bars: 1, patterns: [0] }] }));
    assert.deepStrictEqual(l.notes.map(n => n.time), [0, STEP + Math.round(STEP/2), 2*STEP, 3*STEP + Math.round(STEP/2)]);
});

test('notes are sorted by time', () =>
{
    const l = layout(base({ sections: [{ bars: 1, patterns: [1, 0] }] }));
    assert.deepStrictEqual(l.notes.map(n => [n.time/STEP, n.inst]), [[0,0], [0,1], [4,1], [8,0]]);
});

test('variation drops, quiets and moves notes by the seed', () =>
{
    const song = (vary, seed) => base({ seed,
        instruments: [{ type: 'ahat', vary }],
        patterns: [{ inst: 0, notes: Array.from({ length: 16 }, (_, i) => [i]) }],
        sections: [{ bars: 8, patterns: [0] }] });

    const dropped = layout(song({ drop: .25 }, 7));
    assert.ok(dropped.notes.length > 80 && dropped.notes.length < 112, dropped.notes.length + ' of 128 left');
    // exactly the notes whose draw is under the chance
    assert.deepStrictEqual(dropped.notes.map(n => n.step),
        [...Array(128).keys()].filter(s => hashRandom(7, 0, s, 0) >= .25));
    assert.notDeepStrictEqual(layout(song({ drop: .25 }, 8)).notes.map(n => n.step), dropped.notes.map(n => n.step));

    const quiet = layout(song({ vel: .5 }, 7));
    assert.ok(quiet.notes.every(n => n.vel > .5 && n.vel <= 1));
    assert.strictEqual(quiet.notes[5].vel, 1 - .5*hashRandom(7, 0, 5, 1));

    const moved = layout(song({ time: 1 }, 7));
    assert.ok(moved.notes.every(n => Math.abs(n.time - n.step*STEP) <= 882 && n.time >= 0)); // 20 ms
    assert.ok(moved.notes.some(n => n.time != n.step*STEP));
});

test('no variation, no change: the seed alone moves nothing', () =>
{
    assert.deepStrictEqual(layout(base({ seed: 1 })), layout(base({ seed: 99 })));
});

test('a draw belongs to its own place: another instrument changes nothing', () =>
{
    const song = extra => base({ seed: 7,
        instruments: [{ type: 'ahat', vary: { drop: .3, vel: .5, time: 1 } }, ...extra],
        patterns: [{ inst: 0, notes: Array.from({ length: 16 }, (_, i) => [i]) }],
        sections: [{ bars: 4, patterns: [0] }] });
    assert.deepStrictEqual(layout(song([])).notes, layout(song([{ type: 'akick', vary: { drop: .5 } }])).notes);
});

test('an empty song is laid out as silence', () =>
{
    const l = layout(base({ sections: [{ bars: 2, patterns: [] }] }));
    assert.deepStrictEqual(l.notes, []);
    assert.strictEqual(l.length, 32*STEP);
});

test('a tempo that does not divide evenly still meets at every section', () =>
{
    // 127 bpm: a step is 5208.66 samples, rounded to 5209, and everything is counted in whole steps
    const l = layout(base({ bpm: 127, sections: [{ bars: 3, patterns: [0] }, { bars: 5, patterns: [0] }], order: [0, 1, 0, 1] }));
    assert.strictEqual(l.stepSamples, 5209);
    l.sections.forEach((s, i) => i && assert.strictEqual(s.start, l.sections[i-1].end));
    assert.strictEqual(l.sections[3].end, l.length);
    assert.strictEqual(l.length, 16*16*5209);
    assert.ok(l.notes.every(n => n.time % 5209 == 0));
});

test('notes of a chord share their moment', () =>
{
    const l = layout(base({ patterns: [{ inst: 1, notes: [[0, 0], [0, 2], [0, 4]] }], sections: [{ bars: 1, patterns: [0] }] }));
    assert.deepStrictEqual(l.notes.map(n => [n.time, n.pitch]), [[0,0], [0,5], [0,10]]);
});

test('a fixed pattern keeps key-relative degrees across chord changes', () =>
{
    const l = layout(base({
        patterns: [{ inst: 1, fixed: true, notes: [[0, 0], [4, 2]] }],
        sections: [{ bars: 2, chords: [0, 3], patterns: [0] }] }));
    assert.deepStrictEqual(l.notes.map(n => n.pitch), [0, 5, 0, 5]);
});

// ---- the ending (after overnight 2): loopEnd, songUnroll, a ritardando ----
const { songUnroll, songMaxSeconds, musicRate } = require('./load.js').loadPlayer(['songUnroll', 'songMaxSeconds', 'musicRate']);
const three = more => base({ sections: [{ bars: 1, patterns: [0] }, { bars: 2, patterns: [0, 1] }, { bars: 1, patterns: [1] }], order: [0, 1, 2], ...more });

test('loopEnd marks the outro, after the loop; without one the loop runs to the end', () =>
{
    assert.strictEqual(songValidate({ v: 1, ...three({ loop: 1 }) }).loopEnd, 3);
    assert.strictEqual(songValidate({ v: 1, ...three({ loop: 1, loopEnd: 2 }) }).loopEnd, 2);
    // clamped into range: never at or before the loop's start, never past the order
    assert.strictEqual(songValidate({ v: 1, ...three({ loop: 1, loopEnd: 1 }) }).loopEnd, 2); // (clamped: after the loop's start)
    assert.strictEqual(songValidate({ v: 1, ...three({ loop: 1, loopEnd: 9 }) }).loopEnd, 3);
    const l = layout(three({ loop: 1, loopEnd: 2 }));
    assert.strictEqual(l.loopStart, 16*STEP);
    assert.strictEqual(l.loopEnd, 48*STEP);
});

test('songUnroll plays the loop more times before the outro', () =>
{
    const v = songValidate({ v: 1, ...three({ loop: 1, loopEnd: 2 }) });
    assert.deepStrictEqual(songUnroll(v, 0).order, [0, 1, 2]);
    const twice = songValidate(songUnroll(v, 2));
    assert.deepStrictEqual(twice.order, [0, 1, 1, 1, 2]);
    assert.strictEqual(twice.loop, 1);
    assert.strictEqual(twice.loopEnd, 4);
    assert.strictEqual(songLayout(twice).length, (16 + 3*32 + 16)*STEP);
    // no outro: the whole loop again
    assert.deepStrictEqual(songUnroll(songValidate({ v: 1, ...three({ loop: 1 }) }), 1).order, [0, 1, 2, 1, 2]);
    // never past the song's longest
    const slow = songValidate({ v: 1, ...three({ loop: 1, loopEnd: 2, bpm: 40, sections: [{ bars: 1, patterns: [0] }, { bars: 30, patterns: [0] }, { bars: 1, patterns: [1] }] }) });
    assert.ok(songUnroll(slow, 5).order.length < 8);
});

test('songUnroll fills what room is left with the end of the loop, when asked', () =>
{
    // at 40 bpm a bar is six seconds: the song is 32 bars (192 s), its loop 30 bars (180 s): no room
    // for the whole loop again, room for its last section (the 10-bar chorus, 60 s) once more
    const v = songValidate({ v: 1, ...base({ bpm: 40, loop: 1, loopEnd: 3, order: [0, 1, 2, 3],
        sections: [{ bars: 1, patterns: [0] }, { bars: 20, patterns: [0] }, { bars: 10, patterns: [1] }, { bars: 1, patterns: [1] }] }) });
    assert.deepStrictEqual(songUnroll(v, 64).order, [0, 1, 2, 3]);           // whole loops only: none fit
    const filled = songValidate(songUnroll(v, 64, true));
    assert.deepStrictEqual(filled.order, [0, 1, 2, 2, 3]);                   // the chorus again, then the ending
    assert.strictEqual(filled.loop, 1);
    assert.strictEqual(filled.loopEnd, 4);
    assert.ok(songLayout(filled).length/musicRate <= songMaxSeconds);
    // whole loops first, then the end of the loop: a short loop fills up close to the limit
    const short = songValidate({ v: 1, ...base({ bpm: 40, loop: 1, loopEnd: 3, order: [0, 1, 2, 3],
        sections: [{ bars: 1, patterns: [0] }, { bars: 6, patterns: [0] }, { bars: 4, patterns: [1] }, { bars: 1, patterns: [1] }] }) });
    const full = songUnroll(short, 64, true);
    assert.ok(songLayout(songValidate(full)).length/musicRate > songMaxSeconds - 60);
    assert.deepStrictEqual(full.order.slice(-2), [2, 3]);
    // a ritardando counts: the slower ending is part of the length
    const slowEnd = songValidate({ v: 1, ...base({ bpm: 40, loop: 1, loopEnd: 3, order: [0, 1, 2, 3],
        sections: [{ bars: 1, patterns: [0] }, { bars: 20, patterns: [0] }, { bars: 10, patterns: [1] }, { bars: 8, patterns: [1], ritard: 1 }] }) });
    assert.ok(songLayout(songValidate(songUnroll(slowEnd, 64, true))).length/musicRate <= songMaxSeconds);
});

test('a ritardando slows its section and moves only what comes after it', () =>
{
    const plain = layout(three({})), slow = layout(three({ sections: [{ bars: 1, patterns: [0] }, { bars: 2, patterns: [0, 1], ritard: .5 }, { bars: 1, patterns: [1] }] }));
    // before it, the same; it lasts 1 + r/2 as long; after it, later by what it added
    assert.deepStrictEqual(slow.notes.filter(n => n.time < 16*STEP), plain.notes.filter(n => n.time < 16*STEP));
    assert.strictEqual(slow.sections[1].end - slow.sections[1].start, Math.round(32*1.25*STEP));
    assert.strictEqual(slow.length - plain.length, Math.round(32*1.25*STEP) - 32*STEP);
    // its notes spread further apart as it goes, and stepAt reads them back
    const inside = slow.notes.filter(n => n.time >= slow.sections[1].start && n.time < slow.sections[1].end && n.inst == 0).map(n => n.time);
    for (let k = 2; k < inside.length; ++k)
        assert.ok(inside[k] - inside[k - 1] >= inside[k - 1] - inside[k - 2] - 1);
    for (const n of slow.notes)
        assert.ok(Math.abs(slow.stepAt(n.time) - n.step) < .01, `step ${n.step} read back as ${slow.stepAt(n.time)}`);
});

test('a ritardando\'s section is padded up to the next quarter bar', () =>
{
    // 4 bars slowed by .6 (a Piano ending's) span 5.2 bars: the section lasts 5.25 (heard: the bench showed 5.2000025)
    const bar = 16*STEP, slow = layout(three({ sections: [{ bars: 1, patterns: [0] }, { bars: 2, patterns: [0] }, { bars: 4, patterns: [1], ritard: .6 }] }));
    assert.strictEqual(slow.sections[2].end - slow.sections[2].start, 5.25*bar);
    assert.strictEqual(slow.length, 8.25*bar);
    // already on a quarter: not padded
    const even = layout(three({ sections: [{ bars: 1, patterns: [0] }, { bars: 2, patterns: [0] }, { bars: 2, patterns: [1], ritard: .5 }] }));
    assert.strictEqual(even.sections[2].end - even.sections[2].start, 2.5*bar);
});

test('a lag moves an instrument\'s notes by milliseconds, and nothing else', () =>
{
    const at = lag => layout({ instruments: [{ type: 'akick' }, { type: 'asnare', lag }], patterns: [{ inst: 0, notes: [[0], [8]] }, { inst: 1, notes: [[4], [12]] }], sections: [{ bars: 1, patterns: [0, 1] }] });
    const plain = at(0), late = at(25);
    assert.deepStrictEqual(late.notes.filter(n => n.inst == 0).map(n => n.time), plain.notes.filter(n => n.inst == 0).map(n => n.time));
    assert.deepStrictEqual(late.notes.filter(n => n.inst == 1).map(n => n.time), plain.notes.filter(n => n.inst == 1).map(n => n.time + Math.round(.025*44100)));
    assert.strictEqual(songValidate({ v: 1, instruments: [{ type: 'asnare', lag: 99 }], patterns: [{ inst: 0 }], sections: [{ bars: 1 }] }).instruments[0].lag, 40);
    assert.strictEqual(songValidate({ v: 1, instruments: [{ type: 'asnare', lag: 0 }], patterns: [{ inst: 0 }], sections: [{ bars: 1 }] }).instruments[0].lag, undefined);
});

// ---- overnight 5: where the chord changes (a plucked or struck voice is muted there) ----
test('chordChanges: the bar lines where the chord changes, across sections and the loop\'s wrap', () =>
{
    const l = layout(base({ sections: [{ bars: 2, chords: [0, 3], patterns: [0] }, { bars: 2, chords: [3, 4], patterns: [0] }], order: [0, 1] }));
    // (bar 1: 0 to 3; bar 2: 3 to 3, none; bar 3: 3 to 4; the wrap: 4 back to 0)
    assert.deepStrictEqual(l.chordChanges, [16*STEP, 48*STEP, 64*STEP]);
});
test('chordChanges: none in a song of one chord', () =>
{
    assert.deepStrictEqual(layout(base({ sections: [{ bars: 4, chords: [2], patterns: [0] }] })).chordChanges, []);
});
test('chordChanges: inside a ritardando, at the warped time of the bar', () =>
{
    // (2 bars slowed by .5: N = 32 steps; the bar line at w = 16 lands at 16 + .5*16*16/64 = 18 steps)
    const l = layout(base({ sections: [{ bars: 1, chords: [0], patterns: [0] }, { bars: 2, chords: [0, 3], patterns: [0], ritard: .5 }], order: [0, 1] }));
    assert.strictEqual(l.chordChanges[0], Math.round(16*STEP + 18*STEP));
});
test('chordChanges: the half of a bar that has a second chord, and not the bar after it if that goes on with it', () =>
{
    const l = layout(base({ sections: [{ bars: 4, chords: [0, 3, 4, 0], qualities: ['M', 'M', 'M', 'M'], halves: ['', '4|M', '', ''], patterns: [0] }] }));
    assert.deepStrictEqual(l.chordChanges.slice(0, 3), [16*STEP, 24*STEP, 48*STEP]);
});
