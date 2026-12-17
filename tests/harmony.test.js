'use strict';

// harmony.js: numerals read and spelled right in major and minor, borrowed chords and
// secondary dominants with their accidentals, the grammar's phrases, and the realized tones
// surviving the song format (validation and layout) as the pitches intended.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { playerFiles } = require('./load.js');

// harmony.js is not in the build yet: loaded here with the player and tables.js
const source = [...playerFiles.map(f => path.join(__dirname, '../src/player', f + '.js')), path.join(__dirname, '../src/generator/tables.js'), path.join(__dirname, '../src/generator/harmony.js')]
    .filter(f => fs.existsSync(f)).map(f => fs.readFileSync(f, 'utf8')).join('\n');
const H = new Function(source + '\nreturn { harmonyParse, harmonyRealize, harmonyPitch, harmonyPhrase, musicScales, songValidate, songLayout };')();
const major = H.musicScales.major, minor = H.musicScales.minor;
const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
// a chord's tones as note names in C (major) or A (minor), spelled by its accidentals
const letters = 'CDEFGAB';
function spell(numeral, scale, tonicLetter = 0, tonicSemis = 0)
{
    return H.harmonyRealize(H.harmonyParse(numeral, scale), scale).map(([d, acc]) =>
    {
        const letter = letters[((tonicLetter + d)%7 + 7)%7], natural = [0, 2, 4, 5, 7, 9, 11][letters.indexOf(letter)];
        const semis = ((tonicSemis + H.harmonyPitch(scale, [d, acc]))%12 + 12)%12, off = ((semis - natural + 6)%12 + 12)%12 - 6;
        return letter + (off > 0 ? '#'.repeat(off) : 'b'.repeat(-off));
    }).join(' ');
}
const inC = n => spell(n, major), inAminor = n => spell(n, minor, 5, 9);

test('diatonic numerals in major are spelled from the scale', () =>
{
    assert.strictEqual(inC('I'), 'C E G');
    assert.strictEqual(inC('ii'), 'D F A');
    assert.strictEqual(inC('V7'), 'G B D F');
    assert.strictEqual(inC('vii°'), 'B D F');
    assert.strictEqual(inC('IVmaj7'), 'F A C E');
    assert.strictEqual(inC('ii7'), 'D F A C');
});

test('borrowed chords take their accidentals: iv, bVI, bVII in major', () =>
{
    assert.strictEqual(inC('iv'), 'F Ab C');
    assert.strictEqual(inC('bVI'), 'Ab C Eb');
    assert.strictEqual(inC('bVII'), 'Bb D F');
    const bVI = H.harmonyParse('bVI', major);
    assert.deepStrictEqual([bVI.degree, bVI.alter, bVI.func], [5, -1, 'S']);
    assert.deepStrictEqual(H.harmonyRealize(bVI, major), [[5, -1], [7, 0], [9, -1]]);
});

test('secondary dominants: V/V, V7/vi, vii°/V', () =>
{
    assert.strictEqual(inC('V/V'), 'D F# A');
    assert.strictEqual(inC('V7/vi'), 'E G# B D');
    assert.strictEqual(inC('vii°/V'), 'F# A C');
    const c = H.harmonyParse('V7/vi', major);
    assert.deepStrictEqual([c.func, c.secondary, c.tension], ['D', 'vi', 3]);
});

test('numerals count the song\'s own scale: in minor, VI needs no flat and V raises the leading tone', () =>
{
    assert.strictEqual(inAminor('i'), 'A C E');
    assert.strictEqual(inAminor('iv'), 'D F A');
    assert.strictEqual(inAminor('VI'), 'F A C');
    assert.strictEqual(inAminor('V'), 'E G# B');
    assert.strictEqual(inAminor('V7'), 'E G# B D');
    assert.strictEqual(inAminor('III'), 'C E G');
});

test('inversions put the asked-for tone in the bass', () =>
{
    assert.strictEqual(inC('I6'), 'E G C');
    assert.strictEqual(inC('V64'), 'D G B');
});

test('a numeral it cannot read, or a scale without seven notes, is an error', () =>
{
    assert.throws(() => H.harmonyParse('IX', major));
    assert.throws(() => H.harmonyParse('V', H.musicScales.minorPentatonic));
});

test('the grammar: phrases open on the tonic, end on their cadence, and colour only where it leads', () =>
{
    let seed = 7;
    const rng = () => (seed = Math.imul(seed, 1103515245) + 12345 | 0, (seed >>> 8)/16777216);
    const cadences = { authentic: ['V7', 'I'], half: ['IV', 'V'], deceptive: ['V7', 'vi'], plagal: ['IV', 'I'] };
    for (let k = 0; k < 200; ++k)
    {
        const cadence = Object.keys(cadences)[k%4], phrase = H.harmonyPhrase(rng, 4 + k%5, { cadence, colour: k%2 == 0 });
        assert.strictEqual(phrase[0], 'I');
        assert.deepStrictEqual(phrase.slice(-2), cadences[cadence]);
        // every numeral reads, in major and minor
        phrase.forEach(n => { H.harmonyParse(n, major); H.harmonyParse(n, minor); });
        // at most one colour chord, and it leads where it should
        const colours = phrase.map((n, i) => [n, i]).filter(([n]) => /^(iv|bVI|bVII|V\/V|V7\/vi)$/.test(n));
        assert.ok(colours.length <= 1, phrase.join(' '));
        for (const [n, i] of colours)
        {
            const next = phrase[i + 1].replace('7', '');
            assert.strictEqual(next, { iv: 'V', bVI: 'V', bVII: 'I', 'V/V': 'V', 'V7/vi': 'vi' }[n], phrase.join(' '));
        }
    }
});

test('realized tones survive the song format and sound as intended', () =>
{
    // V7/vi then vi in C (key 3 = C, A3 + 3): a fixed pattern of the tones, with accidentals
    const notes = [];
    ['V7/vi', 'vi'].forEach((n, k) => H.harmonyRealize(H.harmonyParse(n, major), major).forEach(([d, acc]) => notes.push([k*16, d, 16, .6, acc])));
    const song = { v: 1, key: 3, scale: major, instruments: [{ type: 'pluck' }], patterns: [{ inst: 0, bars: 2, fixed: true, notes }],
        sections: [{ bars: 2, chords: [0], patterns: [0] }], order: [0] };
    const valid = H.songValidate(song);
    assert.deepStrictEqual(valid.patterns[0].notes, notes.map(n => n[4] ? n : n.slice(0, 4)));
    const got = H.songLayout(valid).notes.map(n => names[((57 + n.pitch)%12 + 12)%12]);
    assert.deepStrictEqual(got, ['E', 'G#', 'B', 'D', 'A', 'C', 'E']);
});
