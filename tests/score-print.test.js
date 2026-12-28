'use strict';

// The score printer (tools/score-print.js) must show the defects a reviewer is asked to
// find (plan §3.3 D.3): a dropped accidental, a wrong octave, an overlong note, pedal bleed,
// and an accompaniment collision each change the printed score, in the bar where they are.
const test = require('node:test'), assert = require('node:assert');
const { printScore, pitchName, chordName } = require('../tools/score-print.js');

// a two-hand piano song in A major (key 0): left hand inst 0, right hand inst 1
const song = ({ left = [], right = [], pedals, bars = 2, rightOctave = 0, leftOctave = -1 } = {}) => ({
    v: 1, bpm: 90, key: 0, scale: [0,2,4,5,7,9,11], beatsPerBar: 4, seed: 1,
    instruments: [{ type: 'piano', octave: leftOctave, voiceRev: 2, pedalGroup: 1 }, { type: 'piano', octave: rightOctave, voiceRev: 2, pedalGroup: 1 }],
    patterns: [{ inst: 0, bars, fixed: true, notes: left, ...(pedals ? { pedals } : {}) }, { inst: 1, bars, fixed: true, notes: right }],
    sections: [{ name: 'A', bars, chords: [0], patterns: [0, 1] }], order: [0],
    edit: { style: 'piano', pinned: {}, draws: {} },
});
const bar = (text, n) => text.split('\n\n').find(b => b.startsWith(`bar ${n} `)) || '';

test('pitch names: 0 is A3; chords are named from what sounds', () =>
{
    assert.deepStrictEqual([0, 3, 12, -21, 4].map(pitchName), ['A3', 'C4', 'A4', 'C2', 'C#4']);
    assert.strictEqual(chordName(new Set([9, 1, 4]), 9), 'A');
    assert.strictEqual(chordName(new Set([9, 0, 4]), 4), 'Am/E');
    assert.strictEqual(chordName(new Set([2, 9]), 2), 'D5');
});

test('an accidental shows: dropping it changes the printed pitch', () =>
{
    const withIt = printScore(song({ right: [[0, 2, 4, .6, 1]] }), { expand: 'all' }),
        without = printScore(song({ right: [[0, 2, 4, .6]] }), { expand: 'all' });
    assert.match(bar(withIt, 1), /RH\s+1 D4:4/);   // C#4 raised a semitone
    assert.match(bar(without, 1), /RH\s+1 C#4:4/);
});

test('a wrong octave shows', () =>
{
    assert.match(bar(printScore(song({ right: [[0, 2, 4, .6]], rightOctave: 1 }), { expand: 'all' }), 1), /RH\s+1 C#5:4/);
});

test('an overlong note shows its length, its tie over the bar line, and LONG past two bars', () =>
{
    const text = printScore(song({ right: [[8, 0, 12, .6]] }), { expand: 'all' });
    assert.match(bar(text, 1), /RH\s+3 A3:12→/);
    assert.match(bar(text, 2), /RH\s+\(A3\)/);
    const long = printScore(song({ right: [[0, 0, 40, .6]], bars: 4 }), { expand: 'all' });
    assert.match(bar(long, 1), /! LONG 1: A3 40/);
});

test('pedal bleed shows: a chord held by the pedal into the next chord', () =>
{
    // bar 1: A major (A1 C#2 E2: the left hand is an octave down) released at its end; bar 2:
    // D major struck, keys down.
    // Pedal held straight through both bars: the A chord's C#3 and E3 ring under the D chord.
    const left = [[0, -7, 16, .5], [0, -5, 16, .5], [0, -3, 16, .5], [16, -4, 16, .5], [16, -2, 16, .5], [16, 0, 16, .5]];
    const blurred = printScore(song({ left, pedals: [[1, 32]] }), { expand: 'all' });
    assert.match(bar(blurred, 2), /! BLEED 1: C#2/);
    assert.match(bar(blurred, 2), /! BLEED 1: E2/);
    // lifted at the chord change and pressed again a step later: no bleed
    const clean = printScore(song({ left, pedals: [[1, 16], [17, 32]] }), { expand: 'all' });
    assert.doesNotMatch(clean, /BLEED/);
});

test('an accompaniment collision shows: the left hand at or above the melody', () =>
{
    // the right hand plays C#4; the left hand holds E4 (an octave down instrument: degree 11)
    const text = printScore(song({ right: [[4, 2, 4, .6]], left: [[0, 11, 16, .5]] }), { expand: 'all' });
    assert.match(bar(text, 1), /! COLLIDE 2: LH E4 vs RH C#4/);
    assert.doesNotMatch(printScore(song({ right: [[4, 2, 4, .6]], left: [[0, 0, 16, .5]] }), { expand: 'all' }), /COLLIDE/);
});

test('it prints every generated anchor-style song without failing, and flags nothing in a clean phrase', () =>
{
    const { loadAll, seeded } = require('./load.js'), { generate } = loadAll(['generate']);
    for (const style of ['piano', 'synthwave'])
        assert.match(printScore(generate(style, {}, seeded(5))), /^SCORE /);
    assert.doesNotMatch(printScore(song({ right: [[0, 9, 4, .6], [4, 8, 4, .6]], left: [[0, 0, 16, .5]] }), { expand: 'all' }), /! /);
});

// ---- band roles (Overnight 14): band styles have 8 to 13 slots, matched by style name ----
const fs = require('fs'), path = require('path');
const { bandSong, pianoSong } = require('./fixtures/score-print/songs.js');
const { analyse } = require('../tools/writing.js');
const fixture = f => fs.readFileSync(path.join(__dirname, 'fixtures/score-print', f), 'utf8').replace(/\r\n/g, '\n');
// the summary's inferred harmony column, bar by bar
// (4/4: the harmony is two columns, a half bar each)
const rows = text => text.split('\n').filter(x => /^\s*\d+ .\| /.test(x)).map(x => x.split('|').map(c => c.trim()));
const harmColumn = text => rows(text).map(r => r[3] + ' | ' + r[4]), melodyColumn = text => rows(text).map(r => r[5]);
const otherLead = [[0, 2, 4, .7], [4, 4, 4, .7], [8, 9, 8, .7], [16, 7, 2, .7], [20, 5, 4, .7], [26, 3, 6, .7]];

test('a ten-slot band song: lead, chords, bass, counter and second are labelled voices', () =>
{
    const text = printScore(bandSong(), { expand: 'all' });
    assert.match(text, /VOICES .*4:bass=sbass.* 5:lead=slead 6:chords=spad.* 7:counter=pluck 8:riser=strings 9:second=strings/);
    assert.match(bar(text, 1), /\n  lead\s+1 E4:4  2\.3 F#4:2  3 A4:4/);
    assert.match(bar(text, 1), /\n  counter\s+1 B4:8/);
    assert.match(bar(text, 1), /\n  second\s+1 G#5:16/);
    assert.match(bar(text, 1), /\n  bass\s+1 A1:8/);
    assert.deepStrictEqual(melodyColumn(text), ['E4..A4 [E4-A4] 3/6r', 'F#4..B4 [F#4-B4] 3/4r']);
    // the harmony is the chords and the bass only: not the lead, counter, riser, second or bed
    assert.deepStrictEqual(harmColumn(text), ['A | A', 'D | D']);
    assert.match(printScore(bandSong({ slots: 11 }), { expand: 'all' }), /10:bed=spad/);
    assert.deepStrictEqual(harmColumn(printScore(bandSong({ slots: 11 }))), ['A | A', 'D | D']);
});

test('a ten-slot band song: changing only the lead changes the melody and the signature, not the harmony', () =>
{
    const a = printScore(bandSong(), { expand: 'all' }), b = printScore(bandSong({ lead: otherLead }), { expand: 'all' });
    assert.notDeepStrictEqual(melodyColumn(a), melodyColumn(b));
    assert.notStrictEqual(bar(a, 1).match(/\n  lead.*/)[0], bar(b, 1).match(/\n  lead.*/)[0]);
    assert.deepStrictEqual(harmColumn(a), harmColumn(b));
    const sa = analyse(bandSong()), sb = analyse(bandSong({ lead: otherLead }));
    assert.ok(sa.melodySignature.replace(/\|/g, '').length > 0, 'the lead is the melody');
    assert.notStrictEqual(sa.melodySignature, sb.melodySignature);
    // the counter and second voice are not chord support: changing them leaves the harmony
    const c = printScore(bandSong({ counter: [[0, 1, 16, .5], [16, 10, 16, .5]], second: [[0, 6, 32, .5]] }));
    assert.deepStrictEqual(harmColumn(c), harmColumn(a));
});

test('a generated house song: the lead is the melody; changing only it leaves the backing harmony', () =>
{
    const { loadAll, seeded } = require('./load.js'), { generate, musicClone } = loadAll(['generate', 'musicClone']);
    const song = generate('house', {}, seeded(1001));
    assert.ok(song.instruments.length >= 8 && song.instruments.length != 8);
    const changed = musicClone(song);
    changed.patterns.forEach(p => p.inst == 5 && (p.notes = p.notes.map(n => [n[0], n[1] + 2, ...n.slice(2)])));
    const a = printScore(song), b = printScore(changed);
    assert.match(a, /VOICES .* 4:bass=\S+ 5:lead=\S+ 6:chords=\S+/);
    assert.ok(melodyColumn(a).some(m => !m.startsWith('—')), 'some bar has a melody');
    assert.notDeepStrictEqual(melodyColumn(a), melodyColumn(b));
    assert.deepStrictEqual(harmColumn(a), harmColumn(b));
    assert.notStrictEqual(analyse(song).melodySignature, analyse(changed).melodySignature);
});

test('eight-slot bands, a two-hand Piano and unknown songs print as before', () =>
{
    assert.strictEqual(printScore(bandSong({ slots: 8 }), { expand: 'all' }) + '\n', fixture('legacy-8.txt'));
    assert.strictEqual(printScore(pianoSong(), { expand: 'all' }) + '\n', fixture('piano.txt'));
    assert.strictEqual(printScore(bandSong({ edit: false }), { expand: 'all' }) + '\n', fixture('unknown-10.txt'));
    // an unknown style name with ten slots is not a band
    assert.match(printScore(bandSong({ style: 'polka' })), /VOICES 0:akick0=akick/);
});

test('generated Piano and Techno songs have a band\'s roles', () =>
{
    const { rolesOf } = require('../tools/score-print.js'), { loadAll, seeded } = require('./load.js'), P = loadAll(['generate', 'songValidate']);
    assert.deepStrictEqual(rolesOf(P.songValidate(P.generate('piano', {}, seeded(5)))), { 0: 'kick', 1: 'snare', 2: 'hat', 3: 'perc', 4: 'bass', 5: 'lead', 6: 'chords', 7: 'counter', 8: 'riser', 9: 'second',
        melody: [5], accomp: [6], bass: [4], counter: [7], second: [9], other: [8], drums: [0, 1, 2, 3] });
    const techno = rolesOf(P.songValidate(P.generate('techno', {}, seeded(5))));
    assert.deepStrictEqual([techno.melody, techno.bass], [[5], [4]]);
});
