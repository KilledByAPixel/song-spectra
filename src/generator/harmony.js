'use strict';

///////////////////////////////////////////////////////////////////////////////
// harmony.js - explicit harmonic intent (Pass 3 Run B groundwork: NOT YET WIRED INTO ANY
// STYLE, and not in the build list until it is)
//
// The styles today hold harmony as section.chords, scale degrees with no quality: a
// diatonic triad on that degree is all they can say. Here a chord is
//   { roman, degree, alter, quality, bass, func, tension, secondary }
//     degree   the root's scale degree, 0..6, as the numeral names it (V is 4)
//     alter    semitones the root moves off the scale (bVI in major: -1)
//     quality  'maj' 'min' 'dim' 'aug' 'dom7' 'maj7' 'min7' 'hdim7' 'dim7' 'sus4' 'sus2'
//     bass     which chord tone is lowest: 0 root, 1 third, 2 fifth, 3 seventh
//     func     'T' tonic, 'S' predominant, 'D' dominant
//     tension  0 rest .. 3 most wanting to move (a phrase's tension point)
//     secondary  for V/x: the numeral it is the dominant of
//
// ROMAN NUMERALS are counted from the tonic in THE SONG'S OWN SCALE, so the same numeral
// means the same thing in any mode: in minor, VI is the minor scale's sixth and needs no flat,
// while bVI in major borrows minor's sixth. Upper case is a major chord, lower case minor; °
// diminished, + augmented, ø7 half-diminished seventh; 7 adds the seventh the scale and the
// case imply (V7 dominant, ii7 minor seventh), maj7 a major seventh; 6 first inversion, 64
// second; /x a secondary chord on numeral x (V/V, V7/vi, vii°/V).
//
// SPELLING: a chord's tones are stacked thirds on SCALE DEGREES (root, root+2, root+4,
// root+6), each with the accidental its quality needs, so D major in C is D F# A, never D Gb
// A, and bVI is Ab C Eb. harmonyRealize returns them as [degree, accidental] pairs, the
// format's own note tuple fields: a pattern marked fixed plays degree with its 5th element
// accidental (docs/pass-3-contracts.md), key-relative and drum-free.
//
// THE GRAMMAR (harmonyPhrase) is small and authored: T -> (S) -> D -> T, with tonic and
// predominant substitutes, a cadence chosen by the caller (authentic, half, deceptive,
// plagal), and at most one marked tension point per phrase, which may take a borrowed chord
// (iv, bVI, bVII) or a secondary dominant (V/V, V/vi) where it leads somewhere.
//
// Called from: nothing yet (tests/harmony.test.js). Needs tables.js (musicScales).
///////////////////////////////////////////////////////////////////////////////

// a chord's intervals above its root, in semitones
const harmonyQualities =
{
    maj: [0, 4, 7], min: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8], sus4: [0, 5, 7], sus2: [0, 2, 7],
    dom7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], min7: [0, 3, 7, 10], hdim7: [0, 3, 6, 10], dim7: [0, 3, 6, 9],
};
// which stacked third each interval is (for spelling): sus chords replace the third
const harmonyStack = { sus4: [0, 3, 4], sus2: [0, 1, 4] };

const harmonyNumerals = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii'];

// a scale degree's semitones from the tonic, any degree (below the tonic too)
const harmonySemitone = (scale, d) => scale[(d%scale.length + scale.length)%scale.length] + 12*Math.floor(d/scale.length);

// the chord a numeral names in a scale (a 7-note scale: the numerals count its degrees)
// returns a chord object, or throws on a numeral it cannot read
function harmonyParse(text, scale)
{
    const m = /^(b|#)?(vii|vi|v|iv|iii|ii|i|VII|VI|V|IV|III|II|I)(°|\+|ø)?(maj7|7)?(64|6)?(?:\/(.+))?$/.exec(text);
    if (!m || scale.length != 7)
        throw new Error('harmony: cannot read ' + text + (scale.length != 7 ? ' (a 7-note scale is needed)' : ''));
    const [, acc, numeral, sign, seventh, inversion, target] = m;
    if (target)
    {
        // a secondary chord: built on the target as if it were the tonic of a major key (V/V,
        // V7/vi, vii°/V): its root is the target's root plus the numeral's major-scale interval
        const t = harmonyParse(target, scale), inner = harmonyParse(text.slice(0, text.indexOf('/')), [0, 2, 4, 5, 7, 9, 11]);
        const rootSemis = harmonySemitone(scale, t.degree) + t.alter + harmonySemitone([0, 2, 4, 5, 7, 9, 11], inner.degree) + inner.alter;
        const degree = t.degree + inner.degree, alter = rootSemis - harmonySemitone(scale, degree);
        return { ...inner, roman: text, degree, alter, func: 'D', tension: 3, secondary: target };
    }
    const degree = harmonyNumerals.indexOf(numeral.toLowerCase()), upper = numeral == numeral.toUpperCase();
    const quality = sign == '°' ? (seventh ? 'dim7' : 'dim') : sign == 'ø' ? 'hdim7' : sign == '+' ? 'aug' :
        seventh == 'maj7' ? 'maj7' : seventh ? (upper ? 'dom7' : 'min7') : upper ? 'maj' : 'min';
    const alter = acc == 'b' ? -1 : acc == '#' ? 1 : 0;
    const func = harmonyFunction(degree, alter, quality);
    return { roman: text, degree, alter, quality, bass: inversion == '64' ? 2 : inversion == '6' ? 1 : 0, func,
        tension: (func == 'D' ? 2 : func == 'S' ? 1 : 0) + (alter ? 1 : 0) };
}

// a chord's function by its root: I vi iii tonic; ii IV (and the borrowed iv bVI bVII)
// predominant; V vii° dominant
function harmonyFunction(degree, alter, quality)
{
    if (alter)
        return degree == 6 ? 'S' : degree == 5 || degree == 3 ? 'S' : degree == 1 ? 'S' : 'T'; // bVII bVI biv... bII: predominant colour
    return [0, 5, 2].includes(degree) ? 'T' : [1, 3].includes(degree) ? 'S' : 'D';
}

// a chord's tones as [degree, accidental] pairs, from its root upward (root, third, fifth,
// seventh), in the scale given; then the inversion's bass first (raised an octave above it
// are the tones below it). degree is from the tonic (7 is the octave)
function harmonyRealize(chord, scale)
{
    const intervals = harmonyQualities[chord.quality], stack = harmonyStack[chord.quality] || [0, 1, 2, 3],
        rootSemis = harmonySemitone(scale, chord.degree) + chord.alter;
    const tones = intervals.map((iv, k) =>
    {
        const degree = chord.degree + 2*stack[k];
        return [degree, rootSemis + iv - harmonySemitone(scale, degree)];
    });
    // the inversion: the tones below the bass move up an octave
    for (let k = 0; k < chord.bass && k < tones.length; ++k)
        tones.push([tones[k][0] + scale.length, tones[k][1]]);
    return tones.slice(Math.min(chord.bass, tones.length - 1));
}

// semitones from the tonic of a [degree, accidental] pair
const harmonyPitch = (scale, [degree, accidental]) => harmonySemitone(scale, degree) + accidental;

// ---- the grammar ----

// what may follow what (function to function), and the chords of each function, by weight
const harmonyNext = { T: { T: 1, S: 3, D: 2 }, S: { S: 1, D: 4, T: 1 }, D: { T: 4, D: 1 } };
const harmonyChoices = { T: [['I', 4], ['vi', 2], ['iii', .5]], S: [['IV', 3], ['ii', 3], ['ii7', 1]], D: [['V', 4], ['V7', 2], ['vii°', .5]] };
// colour for the marked tension point: borrowed predominants and secondary dominants, each
// with the chord it leads to
const harmonyColours = [['iv', 'V'], ['bVI', 'V'], ['bVII', 'I'], ['V/V', 'V'], ['V7/vi', 'vi']];
const harmonyCadences =
{
    authentic: ['V7', 'I'], half: ['IV', 'V'], deceptive: ['V7', 'vi'], plagal: ['IV', 'I'],
};

// one phrase of `length` chords (a chord a bar, say), as numerals: it opens on the tonic,
// moves by the grammar, and closes on the cadence asked for. options.colour: put one
// borrowed chord or secondary dominant at the phrase's tension point (two before the
// cadence), resolving as it should. rng: a function giving 0 up to 1.
function harmonyPhrase(rng, length, options = {})
{
    const pick = list => { let total = list.reduce((s, x) => s + x[1], 0), r = rng()*total; for (const [x, w] of list) if ((r -= w) < 0) return x; return list[0][0]; };
    const cadence = harmonyCadences[options.cadence || 'authentic'], n = Math.max(cadence.length + 1, length);
    const out = ['I'];
    let func = 'T';
    while (out.length < n - cadence.length)
    {
        func = pick(Object.entries(harmonyNext[func]));
        out.push(pick(harmonyChoices[func]));
    }
    out.push(...cadence);
    if (options.colour && n >= 4)
    {
        // the tension point: the chord before the cadence; the colour must lead into what follows
        const at = n - cadence.length - 1, next = out[at + 1].replace('7', ''), fits = harmonyColours.filter(([, to]) => to == next);
        fits.length && at > 0 && (out[at] = fits[Math.floor(rng()*fits.length)][0]);
    }
    return out;
}
