'use strict';

// Techno's layers (run 17; the format is in studio.js). The riff is the hook: a bar or two on the same few notes, and what
// changes is who plays, how hard, and how far each filter is open. The forms name their parts (docs/studio-layers.md, "A
// section that names its parts"); something enters or leaves every eight bars, and often after four. Harmony hardly moves: a
// chord lasts four bars or more. The minor loops take riffs with a lowered second (2b) too: the phrygian colour.
// The major loops are bright without being pop: sixths and ninths over a floor that moves once, and riffs on 1 2 3 5 (6).
// The lifts, `last` and `second` are the last drop's alone: no form plays them before it.
{
// (a line said n times over)
const times = (n, line) => Array(n).fill(line).join(' | '), floor = 'X...X...X...X...', claps = '....X.......X...';

studioLibrary.techno =
{
    bpm: [122, 133], swing: [0, .05],
    keys: { minor: [-5, -4, -3, -2, -1], dorian: [-5, -4, -3, -2, -1], major: [-5, -4, -3, -2, -1] },
    registers: { chords: [-9, 6, -2], arp: [0, 23], bass: [-29, -7], lead: [3, 21, 11], second: [-6, 14] },
    home: { minor: 'i7', major: 'Iadd9' }, touch: 0, countIn: true, peakName: 'drop', arpUnder: 2, finalArp: .75, inPlace: true,
    gains: { intro: [.9, .95], groove: [.82, .87], build: [.88, .92], break: [.84, .9], drop: [1.02, 1.03], final: [1.07, 1.09] },
    master: { drive: .42, echoSteps: 3, echoFeedback: .36, echoTone: .45, reverbSize: .5, reverbDamp: .55, reverbCut: .42, tone: .85, wobble: 0, echoPump: .5, glue: .62 },

    // the feels: peak is the big room at two, deep the long one before it, dub the echo's, acid the filter's
    // (a numeral written again holds its chord; the top line may still move the stab a voice up or down)
    // (`last` is the second drop's and the last one's: everywhere the floor moves under a riff that stays, so no drop is the first again)
    loops: [
        // one chord, until the second drop: there the stab stays and the floor falls a third under it, two bars, and comes back
        { id: 'tec-l1', mode: 'minor', feel: ['peak', 'acid'], chords: ['i7', 'i7', 'i7', 'i7'], top: '5 5 5 7',
          last: ['i7', 'i7', 'i7', 'i7', 'VImaj9', 'VImaj9', 'i7', 'i7'], lastTop: '5 5 5 3 3 5 5 5',
          break: ['VII6', 'VII6', 'i7', 'i7'], breakTop: '4 5 5 3' },
        // four on home, four a fifth down
        { id: 'tec-l2', mode: 'minor', feel: ['deep', 'dub'], chords: ['i11', 'i11', 'i11', 'i11', 'iv7', 'iv7', 'iv7', 'iv7'], top: '4 4 4 7 4 4 4 6',
          last: ['i11', 'i11', 'VIadd9', 'VIadd9', 'iv7', 'iv7', 'iv7', 'iv7'], lastTop: '4 4 7 3 4 4 4 6',
          break: ['VI6', 'VI6', 'iv7', 'iv7'], breakTop: '4 4 6 4' },
        // the lowered second, two bars in eight, like a door opening and shutting (in the last drop it opens early)
        { id: 'tec-l3', mode: 'minor', feel: ['peak', 'dub'], chords: ['i7', 'i7', 'i7', 'i7', 'i7', 'i7', 'bIIadd9', 'bIIadd9'], top: '5 5 5 5 5 5 6 6',
          last: ['i7', 'i7', 'bIIadd9', 'bIIadd9', 'i7', 'i7', 'i7', 'bIIadd9'], lastTop: '5 5 6 6 5 5 5 6',
          break: ['bIIadd9', 'bIIadd9', 'VII6', 'VII6'], breakTop: '6 4 4 5' },
        // dorian's bright fourth, four bars on and four off
        { id: 'tec-l4', mode: 'dorian', feel: ['deep', 'acid'], chords: ['i7', 'i7', 'i7', 'i7', 'IV9', 'IV9', 'IV9', 'IV9'], top: '5 5 5 7 5 5 5 6',
          last: ['i7', 'i7', 'III6', 'III6', 'IV9', 'IV9', 'IV9', 'IV9'], lastTop: '5 5 5 7 6 5 5 6',
          break: ['VII6', 'VII6', 'IV9', 'IV9'], breakTop: '4 5 3 5' },
        // no third at all: home and its fourth, open and hard
        { id: 'tec-l5', mode: 'minor', feel: ['peak', 'acid'], chords: ['isus4', 'isus4', 'isus4', 'isus4', 'isus2', 'isus2', 'isus2', 'isus2'], top: '4 4 4 5 5 5 5 5', home: 'i7',
          last: ['isus4', 'isus4', 'ivsus4', 'ivsus4', 'isus2', 'isus2', 'isus2', 'isus2'], lastTop: '4 4 4 7 5 5 5 5',
          break: ['VI6', 'VI6', 'VII6', 'VII6'], breakTop: '4 4 5 4' },
        // home with its sixth: one chord, until the second drop puts the fourth under the very same notes
        { id: 'tec-l6', mode: 'dorian', feel: ['dub', 'peak'], chords: ['i6', 'i6', 'i6', 'i6'], top: '5 5 5 6',
          last: ['i6', 'i6', 'i6', 'i6', 'IV9', 'IV9', 'i6', 'i6'], lastTop: '5 5 5 6 6 6 5 6',
          break: ['IV9', 'IV9', 'i7', 'i7'], breakTop: '5 6 5 3' },
        // home and the sixth under it: the warm one, for the small hours
        { id: 'tec-l7', mode: 'minor', feel: ['deep', 'acid'], chords: ['i11', 'i11', 'i11', 'i11', 'VI6', 'VI6', 'VI6', 'VI6'], top: '4 4 4 5 4 4 4 3',
          last: ['i11', 'i11', 'III6', 'III6', 'VI6', 'VI6', 'VI6', 'VI6'], lastTop: '4 4 5 5 4 4 4 3',
          break: ['iv7', 'iv7', 'VII6', 'VII6'], breakTop: '6 4 4 5' },
        // six bars of home, and a lift through the flat seventh to come round again
        { id: 'tec-l8', mode: 'dorian', feel: ['peak', 'dub'], chords: ['i7', 'i7', 'i7', 'i7', 'i7', 'i7', 'VII6', 'VII6'], top: '5 5 5 7 5 5 5 4',
          last: ['i7', 'i7', 'IV9', 'IV9', 'i7', 'i7', 'VII6', 'VII6'], lastTop: '5 5 6 6 5 5 5 4',
          break: ['IV9', 'IV9', 'VII6', 'VII6'], breakTop: '5 5 4 5' },
        // major: the floor falls to the fourth and the stab keeps three of its four notes over it (home is a sixth chord, so that a bass
        // or an arp that asks for the seventh plays the sixth: no leading tone)
        { id: 'tec-l9', mode: 'major', feel: ['deep', 'peak'], chords: ['I6', 'I6', 'I6', 'I6', 'IVadd9', 'IVadd9', 'IVadd9', 'IVadd9'], top: '5 5 5 6 5 5 5 1',
          last: ['I6', 'I6', 'I6', 'I6', 'vi11', 'vi11', 'IVadd9', 'IVadd9'], lastTop: '5 5 5 6 5 3 5 6',
          break: ['vi11', 'vi11', 'Vsus4', 'Vsus4'], breakTop: '3 5 5 2' },
        // major with its seventh flat: six bars of one bright, unsettled chord, and the flat seventh's door at the end
        { id: 'tec-l10', mode: 'major', feel: ['peak', 'dub'], chords: ['I9', 'I9', 'I9', 'I9', 'I9', 'I9', 'bVIIadd9', 'bVIIadd9'], top: '5 5 5 3 5 5 4 2',
          last: ['I9', 'I9', 'I9', 'I9', 'I9', 'I9', 'IVadd9', 'bVIIadd9'], lastTop: '5 5 5 3 5 5 5 4',
          break: ['IVadd9', 'IVadd9', 'vi11', 'vi11'], breakTop: '6 5 5 3' },
        // the dub one: home, the minor fifth, the bright fourth and home, two bars each, under a line that rises a step or two and comes back; the
        // second drop goes up through the third instead, and stands on the fourth
        { id: 'tec-l11', mode: 'dorian', feel: ['dub', 'deep'], chords: ['i11', 'i11', 'v7', 'v7', 'IV9', 'IV9', 'i11', 'i11'], top: '5 4 4 5 6 5 5 4',
          last: ['i11', 'i11', 'v7', 'v7', 'III6', 'III6', 'IV9', 'IV9'], lastTop: '5 4 4 5 5 7 6 5',
          break: ['III6', 'III6', 'v7', 'v7'], breakTop: '5 5 5 4' },
    ],

    // each riff: `chorus` says it twice and turns in its second half, another landing, a climb, an answer; `verse` is it with its tail still missing, `again` how it ends a second drop, `last` where it finally goes, and
    // `second` the voice that joins it only then (an answer in its holes where it has holes, a long line where it has none).
    // `away` is the break's: the riff thinned to a few notes and turned another way, over the break's own chords (loops.break)
    // (where the riff is low, the second voice keeps to its holes: a long line over it would bury it)
    // (every song has a riff to hum: the four quietest, h10 h16 h24 h29, are a word and its answer)
    hooks: [
        // ---- minor
        { id: 'tec-h1', loops: ['tec-l1', 'tec-l2', 'tec-l5', 'tec-l7'], strategy: 'cell', about: 'home twice, a dip under it and back, then the fourth falls to the third across the bar line and pulls the next bar in',
          verse: '1! . . 1 . . . 7_ . 1 . . . . . . | 1! . . 1 . . . 7_ . . . . . . . .',
          verse2: '1! . . 1 . . . 7_ . 1 . . . . . . | . . . 1 . . . 7_ . 1 . . 4! . . 3',
          chorus: '1! . . 1 . . . 7_ . 1 . . 4! . . 3 | 1! . . 1 . . . 7_ . 1 . . . . . . | 1! . . 1 . . . 7_ . 1 . . 4! . . 3 | 1! . . 1 . . . 7_ . 1 . . 3! . 1 . |'
                + '1! . . 1 . . . 7_ . 1 . . 5! . . 4 | 1! . . 1 . . . 7_ . 3 . . 4! . . . | 1! . . 1 . . . 7_ . 1 . . 4! . . 3 | 4! . . 4 . . . 3 . 1 . . 7_! . . .',
          again: '1! . . 1 . . . 3 . 1 . . 5_! . . 7_ | 1! . . 1 . . . 3 . 1 . . 7_! . . 1 |'
               + '1! . . 1 . . . 7_ . 1 . . 5! . . 4 | 3! . . 4 . . . 3 . 1 . . 7_! . 1 .',
          last: '1! . . 1 . . . 7_ . 1 . . 4! . . 3 | 1! . . 1 . . . 7_ . 1 . . . . . . | 1! . . 1 . . . 7_ . 1 . . 5! . . 3 | 1! . . 1 . . . 7_ . 3 . . 1! . . . |'
                + '1! . . 1 . . . 7_ . 1 . . 5! . . 4 | 1! . . 1 . . . 7_ . 1 . . 5! . . 4 | 3! . . 3 . . . 1 . 3 . . 7! . . 5 | 4! . . 3 . . . 7_ . 1 . . 1! . . .',
          away: '4! . . 4 . . . 3 . 1 . . . . . . | . . . . . . . 7_ - - - - . . . . | 4! . . 4 . . . 3 . 1 . . 4 - - - | - - . . . . . 3 . 1 . . 7_ - - -',
          second: '. . . . . 5! . . . . . . . . . . | . . . . . 5! . . . . . . 7 . 5 . | . . . . . 5! . . . . . . . . . . | . . . . . 4! . . . . . . . . 3 . |'
                + '. . . . . 4! . . . . . . . . . . | . . . . . 4! . . . . . . . . . . | . . . . . 4! . . . . . . . . . . | . . . . . 4! . . . . . . . . 4 .' },
        { id: 'tec-h2', loops: ['tec-l1', 'tec-l3', 'tec-l5'], strategy: 'cell', about: 'a knock in code on home, its third tap a fourth up, and two taps back down: the same five every bar, and the reply finds a new way home each time',
          verse: '1! . 1 . . 4 . . 1 . . . . . . . | 1! . 1 . . 4 . . . . . . . . . .',
          verse2: '1! . 1 . . 4 . . 1! . . . . . . . | 1! . 1 . . 4 . . 3! . . . . . . .',
          chorus: '1! . 1 . . 4 . . 3! . 1 . . . . . | 1! . 1 . . 4 . . 3! . 1 . . 7_ . . | 1! . 1 . . 4 . . 3! . 1 . . . . . | 1! . 1 . . 5 . . 4! . 3 . . . . . |'
                + '1! . 1 . . 4 . . 3! . 1 . . . . . | 1! . 1 . . 4 . . 3! . 1 . . 7_ . . | 3! . 3 . . 5 . . 4! . 3 . . 1 . . | 1! . 1 . . 4 . . 3! . . . . . 7_ .',
          again: '. . 1! . 1 . . 4 . . 3! . 1 . . . | . . 1! . 1 . . 5 . . 4! . 3 . . . |'
                + '1! . 1 . . 4 . . 3! . 1 . . 7_ . . | 1! . 1 . . 4 . . 3! . . . . . . .',
          last: '1! . 1 . . 4 . . 3! . 1 . . . . . | 1! . 1 . . 4 . . 3! . 1 . . 7_ . . | 3! . 3 . . 5 . . 4! . 3 . . . . . | 1! . 1 . . 4 . . 3! . 1 . . . . . |'
                + '1! . 1 . . 5 . . 4! . 3 . . 1 . . | 1! . 1 . . 5 . . 4! . 3 . . 1 . . | 5! . 5 . . 1^ . . 7! . 5 . . 4 . . | 3! . 3 . . 4 . . 1! . 1 . . . . .',
          away: '4! . 4 . . 4 . . . . . . . . . . | . . . . . . . . 4! . 4 . . 3 . . | 4! . 4 . . 4 . . . . . . . . . . | . . . . . . . . 3! . 1 . . 7_ - -',
          second: '. . . . . . . . . . . . 5! . 5 . | . . . . . . . . . . . . 7! . 5 . | . . . . . . . . . . . . 5! . 5 . | . . . . . . . . . . . . 4! . 3 .' },
        { id: 'tec-h3', loops: ['tec-l1', 'tec-l3'], strategy: 'cell', about: 'a slow alarm that sags: the third held, the lowered second, home; the bar after it answers with the same fall in short notes',
          verse: '3! - - - - - 2b . . . 1 . . . . . | . . . . 1 . . . . . 1 . . . . .',
          verse2: '3! - - - - - 2b . . . 1 . . . 1 . | . . . . 1 . . 2b! . . 1 . . . . .',
          chorus: '3! - - - - - 2b . . . 1 . . . 1 . | . . . . 1 . . 2b! . . 1 . . . . . | 3! - - - - - 2b . . . 1 . . . 1 . | . . . . 1 . . 4! . . 3 . . . 1 . |'
                + '3! - - - - - 2b . . . 1 . . . 1 . | . . . . 1 . . 2b! . . 3 . . . 4 . | 4! - - - - - 2b . . . 3 . . . 2b . | . . . . 4 . . 3! . . 2b . . . 1 .',
          again: '1! - - - - - 2b . . . 3 . . . 3 . | . . . . 3 . . 4! . . 3 . . . . . |'
               + '3! - - - - - 2b . . . 1 . . . 3 . | 4! - - - 3 . 2b! . . . 1 . . . . .',
          last: '3! - - - - - 2b . . . 1 . . . 1 . | . . . . 1 . . 2b! . . 1 . . . . . | 4! - - - - - 3 . . . 1 . . . 1 . | . . . . 2b . . 3! . . 1 . . . . . |'
                + '3! - - - - - 2b . . . 1 . . . 3 . | 4! - - - - - 3 . . . 1 . . . 3 . | 5! - - - - - 4 . . . 3 . . . 2b . | 3! - - 2b . . 1! . . . 1 . . . . .',
          away: '4! - - - - - 3 . . . . . . . . . | . . . . 3 . . 4! . . 3 . . . . . | 7_! - - - - - 1 . . . 4 . . . . . | . . . . 4 . . 3! . . 7_ - - - . .',
          second: '. . . . . . . . 5! . . . 5 . . . | 7! . . . . . . . . . . . . 7 . 5 | . . . . . . . . 5! . . . 5 . . . | 7! . . . . . . . . . . . . 5 . 4' },
        { id: 'tec-h4', loops: ['tec-l1', 'tec-l2', 'tec-l3', 'tec-l5'], strategy: 'cell', about: 'it answers the kick: two quick ones after each beat, the second harder, the last pair from the third',
          verse: '. 1 1! . . . . . . 1 1! . . . . . | . 1 1! . . . . . . 3 3! . . . . . | . 1 1! . . . . . . 1 1! . . . . . | . 1 1! . . . . . . 4 4! . . 3 1! .',
          verse2: '. 1 1! . . . . . . 1 1! . . 7_ 1! . | . 1 1! . . . . . . 3 3! . . 7_ 1! . | . 1 1! . . . . . . 1 1! . . 7_ 1! . | . 1 1! . . 3 3! . . 4 4! . . 3 1! .',
          chorus: '. 1 1! . . 1 1! . . 1 1! . . 3 1! . | . 3 3! . . 1 1! . . 4 4! . . 3 1! . | . 1 1! . . 1 1! . . 1 1! . . 3 1! . | . 3 3! . . 1 1! . . 3 3! . . 4 3! . |'
                + '. 1 1! . . 1 1! . . 1 1! . . 4 3! . | . 1 1! . . 3 3! . . 4 4! . . 3 1! . | . 1 1! . . 1 1! . . 1 1! . . 3 4! . | . 3 3! . . 3 3! . . 1 1! . . . . .',
          again: '. 5 5! . . 1 1! . . 5 5! . . 4 3! . | . 1 1! . . 1 1! . . 1 1! . . 3 1! . |'
               + '. 5 5! . . 1 1! . . 7 7! . . 5 4! . | . 3 3! . . 4 4! . . 1 1! . . . . .',
          last: '. 1 1! . . 1 1! . . 1 1! . . 3 1! . | . 3 3! . . 1 1! . . 4 4! . . 3 1! . | . 3 3! . . 1 1! . . 3 3! . . 4 3! . | . 1 1! . . 1 1! . . 7_ 7_! . . 1 1! . |'
                + '. 1 1! . . 1 1! . . 1 1! . . 3 1! . | . 1 1! . . 3 3! . . 1 1! . . 7 5! . | . 1^ 1^! . . 7 7! . . 5 5! . . 7 5! . | . 4 4! . . 3 3! . . 1 1! . . 1 1! .',
          away: '. 4 4! - - - . . . . . . . . . . | . . . . . . . . . 4 4! . . 3 1! . | . 7 7! - - - . . . . . . . . . . | . . . . . . . . . 4 4! . . 3 1! .',
          second: '. . . 5! . . . . . . . 7! . . . . | . . . 5! . . . . . . . 3! . . . . | . . . 5! . . . . . . . 7! . . . . | . . . 7! . . . . . . . 4! . . . 5 |'
                + '. . . 4! . . . . . . . 7! . . . . | . . . 4! . . . . . . . 3! . . . . | . . . 4! . . . . . . . 7! . . . . | . . . 7! . . . . . . . 4! . . . 3' },
        { id: 'tec-h5', loops: ['tec-l1', 'tec-l5', 'tec-l7'], strategy: 'cell', about: 'a sixteenth line for a wet filter: home, its octave and a hard third between them, the holes always in the same places',
          verse: times(3, '1! . 1 . . 1 . 1^ . . 1 . . . . .') + ' | 1! . 1 . . 1 . 1^ . . 5 . . . . .',
          verse2: times(2, '1! . 1 . . 1 . 1^ . . 1 . 4! . 1 . | 1! . 1 . . 1 . 1^ . . 1 . . . . .'),
          chorus: '1! . 1 1^! . 1 . 5 1! . 1 . 1^! . 7 . | 1! . 1 1^! . 1 . 5 1! . 1 . 4! . 3 . | 1! . 1 1^! . 1 . 5 1! . 1 . 1^! . 7 . | 1! . 1 1^! . 1 . 5 1! . 3 . 5! . 7 . |'
                + '1! . 1 1^! . 1 . 5 1! . 1 . 1^! . 7 . | 1! . 1 1^! . 1 . 5 1! . 1 . 4! . 5 . | 1! . 1 1^! . 1 . 5 1! . 1 . 5! . 4 . | 1! . 1 1^! . . . . 1^! . 7 . 5! . 3 .',
          again: '1^! . 7 . 1! . 1 1^! . 1 . 5 1! . 1 . | 1^! . 7 . 1! . 1 1^! . 1 . 7 5! . 3 . |'
               + '1! . 1 1^! . 1 . 5 1! . 1 . 1^! . 7 . | 5! . 5 7! . 5 . 3 4! . 3 . 1! . . .',
          last: '1! . 1 1^! . 1 . 5 1! . 1 . 1^! . 7 . | 1! . 1 1^! . 1 . 5 1! . 1 . 4! . 3 . | 1! . 1 1^! . 1 . 5 1! . 1 . 7! . 5 . | 1! . 1 1^! . 1 . 5 4! . 3 . 1! . . . |'
                + '1! 1 . 1^! . 1 5 . 1! 1 . 1^! . 7 5 . | 1! 1 . 1^! . 1 5 . 1! 1 . 1^! . 7 5 . | 1! 1 . 1^! . 1 5 . 1! 1 . 1^! . 7 5 . | 1! 1 . 1^! . 1 7 . 5! 5 . 7! . 5 3 .',
          away: '1^! - - - . . 7 . . . . . . . . . | 1 . 1 1^! . . . . . . . . . . . . | 1^! - - - . . 7 . . . 4! - - - . . | 1 . 1 1^! . 1 . 3 . . . . . . . .',
          second: '. . . . 5! . . . . . 5 . . . . . | . . . . 7! . . . . . 5 . 4 . . . | . . . . 5! . . . . . 5 . . . . . | . . . . 7! . . . . . 1^ . 7 . . .' },
        { id: 'tec-h6', loops: ['tec-l2', 'tec-l7'], arps: ['tec-a1', 'tec-a2', 'tec-a4', 'tec-a5', 'tec-a7'], strategy: 'cell', about: 'three hits thrown at the echo, the fifth twice and the fourth; a bar later three more come back lower, and end differently each time',
          verse: '5! . . 5 . . . 4! . . . . . . . . | . . . . . . . . . 1 . . 1 . . .',
          verse2: '5! . . 5 . . . 4! . . . . . . . . | . . . . . . 3! . . 1 . . . . . .',
          chorus: '5! . . 5 . . . 4! . . . . . . . . | . . . . . . 3! . . 1 . . 3 . . . | 5! . . 5 . . . 4! . . . . . . . . | . . . . . . 3! . . 4 . . 1 - - . |'
                + '5! . . 5 . . . 4! . . . . . 3 . . | . . . . . . 3! . . 4 . . 3 . . . | 4! . . 4 . . . 3! . . . . . . . . | . . . . . . 4! . . 3 . . 4 - - .',
          again: '3! . . 1 . . . 3! . . . . . . . . | . . . . . . 5! . . 5 . . 4 . . . |'
               + '5! . . 5 . . . 7! . . . . . . . . | . . . . . . 5! . . 4 . . 3 . 1 .',
          last: '5! . . 5 . . . 4! . . . . . . . . | . . . . . . 3! . . 1 . . 3 . . . | 5! . . 5 . . . 3! . . . . . . . . | . . . . . . 3! . . 4 . . 3 - - . |'
                + '5! . . 5 . . . 7! . . . . . . . . | . . . . . . 5! . . 4 . . 3 . 4 . | 5! . . 5 . . . 1^! . . . . . . 7 . | . . . . . . 5! . . 4 . . 1 - - .',
          away: '4! . . 4 . . . 7! - - - . . . . . | . . . . . . . . . . . . . . . . | 4! . . 4 . . . 7_! - - - . . . . . | . . . . . . 4! . . 3 . . 1 - - .',
          second: '. . . . . . . . . . 3! . . 3 . . | . 1! . . . . . . . . . . . . . . | . . . . . . . . . . 3! . . 3 . . | . 4! . . . . . . . . . . . . . . | . . . . . . . . . . 1^! . . 1^ . . | . 7! . . . . . . . . . . . . . . | . . . . . . . . . . 1^! . . 1^ . . | . 4! . . . . . . . . . . . . . .' },
        { id: 'tec-h7', loops: ['tec-l1', 'tec-l2', 'tec-l5', 'tec-l7'], strategy: 'cell', about: 'every third sixteenth for two bars, so it leans a different way on each beat: two on home and one above, then it stops dead',
          verse: '1! . . 1 . . 5! . . 1 . . 1 . . . | . . . . . . 3 . . 4 . . 1 . . .',
          verse2: '1! . . 1 . . 5! . . 1 . . 1 . . 4! | . . 1 . . . . . . . . . . . . .',
          chorus: times(2, '1! . . 1 . . 5! . . 1 . . 1 . . 4! | . . 1 . . 1 . . 5! . . 1 . . . .') + ' | '
                + '1! . . 1 . . 5! . . 1 . . 1 . . 3! | . . 1 . . 1 . . 4! . . 1 . . . . | 1! . . 3 . . 5! . . 3 . . 1 . . 4! | . . 3 . . 1 . . 7_! . . . . . . .',
          again: '1! . . 5! . . 1 . . 1 . . 4! . . 1 | . . 5! . . 1 . . 1 . . 7_! . . . . |'
               + '1! . . 1 . . 5! . . 1 . . 1 . . 7! | . . 5 . . 4 . . 3! . . 1 . . . .',
          last: '1! . . 1 . . 5! . . 1 . . 1 . . 4! | . . 1 . . 1 . . 5! . . 1 . . . . | 1! . . 1 . . 4! . . 1 . . 1 . . 3! | . . 1 . . 7_ . . 1! . . . . . . . |'
                + '1! . . 1 . . 5! . . 3 . . 1 . . 7! | . . 5 . . 4 . . 5! . . 3 . . 1 . | 1! . . 1 . . 5! . . 3 . . 1 . . 1^! | . . 7 . . 5 . . 4! . . 3 . . 1 .',
          away: '7! . . 5 . . 4 - - - . . . . . . | . . . . . . . . . . . . 1 . . 1 | . . 4! . . 3 . . 1 - - - . . . . | . . . . 7_! . . 1 . . . . . . . .',
          second: '. . . . 1^! . . . . . . . . 1^ . . | . . . . 7! . . . . . . . . 5! . 7 | . . . . 1^! . . . . . . . . 1^ . . | . . . . 5! . . . . . . . . 4! . 5' },
        { id: 'tec-h8', loops: ['tec-l1', 'tec-l3'], strategy: 'cell', about: 'one tap, then nothing until the third beat, and down three steps into the next bar line; the sixth time it starts from higher up',
          verse: '. . . . 1 . . . . . 5! . 3 . . . | . . . . 1 . . . . . . . . . . .',
          verse2: '. . . . 1 . . . . . 5! . 3 . 1 . | . . . . 1 . . . . . . . 3 . 1 .',
          chorus: '. . . . 1 . . . . . 5! . 3 . 1 . | . . . . 1 . . . . . 5! . 3 . 1 . | . . . . 1 . . . . . 5! . 3 . 1 . | . . . . 1 . . . . . 4! . 3 . 1 . |'
               + '. . . . 1 . . . . . 5! . 3 . 1 . | . . . . 1 . . . . . 7! . 5 . 3 . | . . . . 1 . . . . . 4! . 3 . 1 . | . . . . 1 . . . . . . . 3! . 1 .',
          again: '. . . . 1 . . . . . 5! . 3 . 1 . | . . . . 3 . . . . . 5! . 4 . 3 . | . . . . 1 . . . . . 4! . 3 . 1 . | . . . . 1 . . . . . 3! . 1 . 7_ .',
          last: '. . . . 1 . . . . . 5! . 3 . 1 . | . . . . 1 . . . . . 5! . 3 . 1 . | . . . . 1 . . . . . 4! . 3 . 1 . | . . . . 1 . . . . . 3! . 1 . 7_ . |'
             + '. . . . 1 . . . . . 5! . 3 . 1 . | . . . . 1 . . . . . 7! . 5 . 3 . | . . . . 1 . . . . . 1^! . 7 . 5 . | . . . . 1 . . . . . 1! . . . . .',
          away: '. . . . 4 . . . . . 7! . 4 - - - | . . . . . . . . . . . . . . . . | . . . . 4 . . . . . 3! . 1 . . . | . . . . 4 . . . . . 3! . 7_ - - -',
          second: '5! . 5 . . . . . . . . . . . . . | 4! . 3 . . . . . . . . . . . . . | 5! . 5 . . . . . . . . . . . . . | 4! . 3 . . . . 3 4! . . . . . . .' },
        { id: 'tec-h9', loops: ['tec-l3', 'tec-l1'], strategy: 'cell', about: 'a burst of three that throws its fourth note up, silence, and one word at the end of the bar: first the third, left hanging, then the lowered second falling home',
          verse: '1! 1 1 1! . . . . . . . . . . . . | 1! 1 1 4! . . . . . . . . . . . .',
          verse2: '1! 1 1 4! . . . . . . . . . . . . | 1! 1 1 4! . . . . . . . . 2b! . 1 .',
          chorus: '1! 1 1 4! . . . . . . . . 3 . . . | 1! 1 1 4! . . . . . . . . 2b! . 1 . | 1! 1 1 4! . . . . . . . . 3 . . . | 1! 1 1 4! . . . . . . . . 2b! . 1 . |'
                + '1! 1 1 4! . . . . . . . . 3 . . . | 1! 1 1 5! . . . . . . . . 4! . 3 . | 3! 3 3 4! . . . . . . . . 3 . . . | 1! 1 1 4! . . . . . . . . 2b! . 1 .',
          again: '1! 1 1 4! . . . . . . . . 3! . 2b . | . . . . . . . . 1! 1 1 4! . . 3 . |'
                + '1! 1 1 5! . . . . . . . . 3! . 2b . | 1! 1 1 4! . . . . 3 3 3 2b! . . 1 .',
          last: '1! 1 1 4! . . . . . . . . 3 . . . | 1! 1 1 4! . . . . . . . . 2b! . 1 . | 1! 1 1 5! . . . . . . . . 3! . 1 . | 1! 1 1 4! . . . . 2b 2b . . 1! . . . |'
                + '1! 1 1 5! . . . . 4! 3 . . 1 . . . | 1! 1 1 5! . . . . 4! 3 . . 1 . . . | 3! 3 3 7! . . . . 5! 5 . . 4 . . . | 1! 1 1 4! . . . . 2b! . . . 1 . . .',
          away: '4! 4 4 4! . . . . . . . . . . . . | . . . . . . . . . . . . 3! . 4 . | 7_! 7_ 7_ 7_! . . . . . . . . . . . . | . . . . . . . . . . . . 2b! . 1 .',
          second: '. . . . 5! 5 5 5! . . . . . . . . | . . . . 7! 7 7 5! . . . . . . . . | . . . . 4! 4 4 4! . . . . . . . . | . . . . 3! 3 3 4! . . . . . . . . |'
                + '. . . . 5! 5 5 5! . . . . . . . . | . . . . 7! 7 7 5! . . . . . . . . | . . . . 5! 5 5 5! . . . . . . . . | . . . . 4! 4 4 3! . . . . . . . .' },
        { id: 'tec-h10', loops: ['tec-l2', 'tec-l7'], arps: ['tec-a1', 'tec-a4', 'tec-a7', 'tec-a8'], strategy: 'cell', about: 'a low word, the seventh short and home long, and a bar later a short one that lifts to the third or comes back down',
          verse: '. . . . 7_! . 1 - - - - - . . . . | . . . . . . . . . . . . . . . .',
          verse2: '. . . . 7_! . 1 - - - - - . . . . | . . . . . . . . . . 1 - - - . .',
          chorus: '. . . . 7_! . 1 - - - - - . . . . | . . . . . . . . 1 . 3 - - - . . | . . . . 7_! . 1 - - - - - . . . . | . . . . . . . . 3 . 1 - - - . . |'
               + '. . . . 7_! . 1 - - - - - . . . . | . . . . . . . . 1 . 3 - - - . . | . . . . 3! . 4 - - - - - . . . . | . . . . . . . . 3 . 1 - - - . .',
          again: '. . . . 7_! . 1 - - - - - . . . . | . . . . . . . . 1 . 4 - - - . . | . . . . 7_! . 1 - - - - - . . . . | . . . . . . . . 3 . 1 - - - . .',
          last: '. . . . 7_! . 1 - - - - - . . . . | . . . . . . . . 1 . 3 - - - . . | . . . . 7_! . 1 - - - - - . . . . | . . . . . . . . 3 . 4 - - - . . |'
             + '. . . . 7_! . 1 - - - - - . . . . | . . . . . . . . 1 . 3 - - - . . | . . . . 4! . 5 - - - - - . . . . | . . . . . . . . 3 . 1 - - - - -',
          away: '. . . . 4! - - - 7_ - - - . . . . | . . . . . . . . 7_ . 3 - - - . . | . . . . 4! - - - 7_ - - - . . . . | . . . . . . . . 5 . 4 - - - . .',
          second: '. . . . . . . . . . . . . . . . | 4! - - - 3 - . . . . . . . . . . | . . . . . . . . . . . . . . . . | 7! - - - 4 - . . . . . . . . . .' },
        { id: 'tec-h17', loops: ['tec-l1', 'tec-l2', 'tec-l5'], strategy: 'cell', about: 'high and off the beat: the fifth twice and the seventh on top of it, then a drop back; every fourth bar it falls instead',
          verse: times(3, '. . 5! . . 5 . . . . . . 5 . . .') + ' | . . 5! . . 5 . . . . . . 4 . . .',
          verse2: times(2, '. . 5! . . 5 . 7! . . . . . . . . | . . 5! . . 5 . . . . . . . . . .'),
          chorus: '. . 5! . . 5 . 7! . . . . 4 . . . | . . 5! . . 5 . 3! . . . . 4 . . . | . . 5! . . 5 . 7! . . . . 4 . . . | . . 5! . . 5 . 4! . . . . 3 . . . |'
                + '. . 5! . . 5 . 7! . . . . 5 . . . | . . 5! . . 5 . 4! . . . . 1 . . . | . . 4! . . 4 . 5! . . . . 3 . . . | . . 3! . . 3 . 4! . . . . 1 . . .',
          again: '. . 5! . . 5 . 3! . . . . 5 . . . | . . 5! . . 5 . 4! . . . . 5 . . . |'
               + '. . 5! . . 5 . 7! . . . . 4 . . . | . . 4! . . 4 . 3! . . . . 1 . . .',
          last: '. . 5! . . 5 . 7! . . . . 4 . . . | . . 5! . . 5 . 3! . . . . 4 . . . | . . 5! . . 5 . 4! . . . . 3 . . . | . . 4! . . 4 . 3! . . . . 5 . . . |'
                + '. . 5! . . 5 . 7! . . 1^! . 7 . . . | . . 5! . . 5 . 7! . . 1^! . 7 . . . | . . 7! . . 7 . 1^! . . 7 . 5 . . . | . . 5! . . 5 . 4! . . 3 . 1 . . .',
          away: '. . 4! . . 4 . 7! - - - - . . . . | . . . . . . . . . . . . . . . . | . . 4! . . 4 . 3! . . . . 1 . . . | . . . . . . . 7_! - - - - . . . .',
          second: '1! . . . . . . . . . . . . . 1 . | 3! . . . . . . . . . . . . . 3 . | 1! . . . . . . . . . . . . . 1 . | 4! . . . . . . . . . . . . . 3 .' },
        { id: 'tec-h18', loops: ['tec-l3', 'tec-l1'], strategy: 'cell', about: 'a snake: home, the note below and back, then the third above and back, and a reach for the third that leans on the lowered second as the bar ends',
          verse: '1! . 7_ 1 . . . . . . . . 1 . . . | . . . . . . 1! . 7_ 1 . . . . . . | 1! . 7_ 1 . . . . . . . . 1 . . . | . . . . . . 1! . 7_ 1 . . 3! . 1 .',
          verse2: times(3, '1! . 7_ 1 . . 1! . 7_ 1 . . . . . .') + ' | 1! . 7_ 1 . . 1! . 7_ 1 . . 3! . 1 .',
          chorus: '1! . 7_ 1 . . 1! . 3 1 . . 3! . 2b . | 1! . 7_ 1 . . . . . . . . 3! . 2b . | 1! . 7_ 1 . . 1! . 3 1 . . 3! . 2b . | 1! . 7_ 1 . . 1! . 3 1 . . 4! . 3 . |'
                + '1! . 7_ 1 . . 1! . 3 1 . . 3! . 2b . | 1! . 7_ 1 . . 3! . . . . . . . . . | 1! . 7_ 1 . . 1! . 3 1 . . 4! . 3 . | 7! . . . 4 . 3 . . . . . . . . .',
          again: '1! . 3 1 . . 1! . 3 1 . . 3! . 2b . | 1! . 7_ 1 . . 4! . 5 4 . . 3! . 2b . |'
               + '1! . 3 1 . . 1! . 3 1 . . 4! . 3 . | 3! . 7_ 1 . . 2b! . 1 7_ . . 1! . . .',
          last: '1! . 7_ 1 . . 1! . 3 1 . . 3! . 2b . | 1! . 7_ 1 . . . . . . . . 3! . 2b . | 1! . 7_ 1 . . 4! . 5 4 . . 3! . 2b . | 1! . 7_ 1 . . 3! . 4 3 . . 2b! . 1 . |'
                + '1! . 7_ 1 . . 3! . 4 3 . . 5! . 4 . | 1! . 7_ 1 . . 3! . 4 3 . . 5! . 4 . | 5! . 7 5 . . 4! . 5 4 . . 3! . 2b . | 1! . 7_ 1 . . 3! . 7_ 1 . . 1! . . .',
          away: '4! . 5 4 . . . . . . . . . . . . | . . . . . . 4! . 5 4 . . 3 . . . | 7_! . 1 7_ . . . . . . . . . . . . | . . . . . . 3! . 7_ 1 . . . . . .',
          second: '. . . . 5! 5 . . . . 7! . . . . . | . . . . 5! 5 . . . . 4! . . . . 5 | . . . . 5! 5 . . . . 7! . . . . . | . . . . 7! 7 . . . . 5! . . . . 4' },
        { id: 'tec-h19', loops: ['tec-l2', 'tec-l7'], strategy: 'cell', about: 'slow and low-lit: a held third that lets go to home, then the fourth above it held in the same place, stepping down',
          verse: '3! - - . 1 . . . . . . . . . . . | 3! - - . 1 . . . . . 1 . . . . .',
          verse2: '3! - - . 1 . . . . . . . . . . . | 4! - - . 3 . . . . . 1 . . . . .',
          chorus: times(2, '3! - - . 1 . . . . . 3 - - . . . | 4! - - . 3 . . . . . 1 . . . . .') + ' | '
                + '3! - - . 1 . . . . . 3 - - . 4 . | 4! - - . 3 . . . . . 4 - - . . . | 4! - - . 3 . . . . . 1 - - . 3 . | 1! - - . 7_ . . . . . 1 . . . . .',
          again: '. . 4! - - . 3 . . . . . 1 - - . | . . 3! - - . 1 . . . . . . . . . |'
               + '3! - - . 1 . . . . . 3 - - . . . | 7! - - . 4 . . . . . 3 - - . 1 .',
          last: '3! - - . 1 . . . . . 3 - - . . . | 4! - - . 3 . . . . . 1 . . . . . | 3! - - . 1 . . . . . 4 - - . . . | 4! - - . 1 . . . . . 3 - - . . . |'
                + '3! - - . 1 . . . . . 3 - - . . . | 7! - - . 5 . . . . . 4 - - . 3 . | 1^! - - . 7 . . . . . 4 - - . . . | 4! - - . 3 . . . . . 1 - - . . .',
          away: '1! - - . 4 . . . . . . . . . . . | . . . . . . . . . . 4 - - . 3 . | 1! - - . 4 . . . . . . . . . . . | . . . . . . . . . . 3 - - . 7_ .',
          second: '. . . . . . 5! . 4 . . . . . 5 . | . . . . . . 5! . 7 . . . . . . . | . . . . . . 5! . 4 . . . . . 5 . | . . . . . . 7! . 5 . . . . . . . |'
                + '. . . . . . 4! . 3 . . . . . 4 . | . . . . . . 4! . 7 . . . . . . . | . . . . . . 4! . 3 . . . . . 4 . | . . . . . . 7! . 4 . . . . . . .' },
        { id: 'tec-h20', loops: ['tec-l2', 'tec-l3', 'tec-l5', 'tec-l7'], strategy: 'cell', about: 'home low, home high and held, and two steps down off it; the second bar answers low, from the fourth',
          verse: '1! . . . 1^ - - - . . . . . . . . | . . . . . . . . . . 5! . . . 4 .',
          verse2: '1! . . . 1^ - - - . . 7! . . . 5 . | . . . . . . . . . . 4! . . . 3 . | 1! . . . 1^ - - - . . 7! . . . 5 . | . . . . . . . . . . 4! . . . 3 . | 1! . . . 1^ - - - . . 7! . . . 5 . | . . . . . . . . . . 4! . . . 3 . | 1! . . . 1^ . . . . . 7! . . . 5 . | . . . . . . . . . . 4! . . . 3 .',
          chorus: '1! . . . 1^ - - - . . 7! . . . 5 . | . . . . 4! . . 5 . . 3 . . . 1 . | 1! . . . 1^ - - - . . 7! . . . 5 . | . . . . 4! . . 5 . . 7 . . . . . |'
                 + '1! . . . 1^ - - - . . 1^! . . . 7 . | . . . . 3! . . 4 . . 3 . . . 1 . | 1! . . . 1^ . . . . . 7! . . . 5 . | . . . . 4! . . 3 . . 1 . . . . .',
          again: '1! . . . 1^ - - - . . 1^! . . . 7 . | . . . . 5! . . 4 . . 3 . . . 1 . | 1! . . . 1^ . . . . . 7! . . . 5 . | . . . . 4! . . 5 . . 3 . . . 1 .',
          last: '1! . . . 1^ - - - . . 7! . . . 5 . | . . . . 4! . . 5 . . 3 . . . 1 . | 1! . . . 1^ . . . . . 7! . . . 5 . | . . . . 4! . . 3 . . 4 . . . 7 . |'
               + '1! . . 1 1^ - - - . . 1^! . . . 7 . | . . . . 3! . . 4 . . 7 . . . 5 . | 4! . . 4 1^ . . . . . 1^! . . . 7 . | . . . . 4! . . 3 . . 4 . 3 . 1 .',
          away: '7! . . . 4 . . . . . . . . . . . | 7! . . . 4 . . 3 . . 1 . . . . . | 7! . . . 4 . . . . . . . . . . . | 4! . . . 7_ . . 1 . . 3! . . . . .',
          second: '. . . . . . . . . . . . . . . . | 7! . . 5 . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 5! . . 7 . . . . . . . . . . . . |'
                 + '. . . . . . . . . . . . . . . . | 7! . . 1 . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 6! . . 1 . . . . . . . . . . . .' },
        { id: 'tec-h21', loops: ['tec-l1', 'tec-l5', 'tec-l7'], strategy: 'cell', about: 'it counts itself up: once on the first beat, twice on the second, three times on the third, and a step above that lands off the fourth',
          verse: '1! . . . 1 1 . . . . . . . . . . | 1! . . . 1 1 . . 1 1 1 . . . . .',
          verse2: '1! . . . 1 1 . . 1 1 1 . . . . . | 1! . . . 1 1 . . 1 1 1 . . 3! . .',
          chorus: '1! . . . 1 1 . . 1 1 1 . . 3! . . | 1! . . . 1 1 . . 1 1 1 . . 7_! . . | 1! . . . 1 1 . . 1 1 1 . . 3! . . | 1! . . . 1 1 . . 1 1 1 . . 4! . 3 |'
                + '1! . . . 1 1 . . 1 1 1 . . 4! . . | 1! . . . 1 1 . . 3 3 3 . . 1! . . | 3! . . . 3 3 . . 3 3 3 . . 4! . . | 3! . . . 1 1 . . 1 1 1 . . . . .',
          again: '1! 1 1 . 1 1 . . 1 . . . . 3! . . | 1! 1 1 . 1 1 . . 1 . . . . 4! . 3 |'
               + '1! . . . 1 1 . . 1 1 1 . . 5! . . | 4! . . . 3 3 . . 1 1 1 . . 7_! . .',
          last: '1! . . . 1 1 . . 1 1 1 . . 3! . . | 1! . . . 1 1 . . 1 1 1 . . 7_! . . | 1! . . . 1 1 . . 3 3 3 . . 4! . . | 3! . . . 1 1 . . 1 1 1 . . 7_! . . |'
                + '1! . . . 1 1 . . 1 1 1 . . 5! . 4 | 3! . . . 3 3 . . 3 3 3 . . 7! . 5 | 5! . . . 5 5 . . 5 5 5 . . 1^! . 7 | 5! . . . 4 4 . . 1 1 1 . . 1! . .',
          away: '4! . . . 4 4 . . . . . . . . . . | . . . . . . . . 3 3 3 . . 1! . . | 4! . . . 4 4 . . . . . . . . . . | . . . . . . . . 1 1 1 . . 7_! - .',
          second: '. . 5! . . . 5 . . . . 5! . . . . | . . 7! . . . 5 . . . . 5! . . . . | . . 5! . . . 5 . . . . 7! . . . . | . . 4! . . . 4 . . . . 5! . . . . |'
                + '. . 4! . . . 4 . . . . 4! . . . . | . . 7! . . . 4 . . . . 4! . . . . | . . 4! . . . 4 . . . . 7! . . . . | . . 4! . . . 4 . . . . 4! . . . .' },

        // ---- dorian
        { id: 'tec-h12', loops: ['tec-l4', 'tec-l6', 'tec-l8'], strategy: 'cell', about: 'home, the sixth under it and home again in threes, then the third left hanging off the beat',
          verse: times(3, '1! . . 6_ . . 1 . . . . . . . . .') + ' | 1! . . 6_ . . 1 . . . 5_ . . . . .',
          verse2: '1! . . 6_ . . 1 . . . . . . . . . | 1! . . 6_ . . 1 . . . 3 . . . . .',
          chorus: '1! . . 6_ . . 1 . . . 3! . . 1 . . | 1! . . 6_ . . 1 . . . 5_! . . 6_ . . | 1! . . 6_ . . 1 . . . 3! . . 1 . . | 1! . . 6_ . . 1 . . . 4! . . 3 . . |'
                + '1! . . 6_ . . 1 . . . 4! . . 5 . . | 1! . . 6_ . . 1 . . . 3! . . . . . | 1! . . 6_ . . 1 . . . 4! . . 1 . . | 4! . . 3 . . 1 . . . 5_! . . 6_ . .',
          again: '1! . . 3 . . 1 . . . 6_! . . 1 . . | 1! . . 3 . . 1 . . . 5_! . . 6_ . . |'
               + '1! . . 6_ . . 1 . . . 5! . . 4 . . | 3! . . 1 . . 3 . . . 1! . . 6_ . .',
          last: '1! . . 6_ . . 1 . . . 3! . . 1 . . | 1! . . 6_ . . 1 . . . 5_! . . 6_ . . | 1! . . 6_ . . 1 . . . 4! . . 3 . . | 3! . . 1 . . 6_ . . . 1! . . . . . |'
                + '1! . . 6_ . . 1 . . . 5! . . 3 . . | 1! . . 6_ . . 1 . . . 5! . . 3 . . | 3! . . 1 . . 3 . . . 6! . . 5 . . | 4! . . 3 . . 6_ . . . 1! . . . . .',
          away: '5! . . 4 . . 5 - - - . . . . . . | . . . . . . . . . . 3! . . 1 . . | 5! . . 4 . . 5 - - - . . . . . . | . . . . . . . . . . 1! . . 6_ . .',
          second: '. . . . . . . . 5! . . . . . . 4 | . . . . . . . . 5! . . . . . 3 . | . . . . . . . . 5! . . . . . . 4 | . . . . . . . . 5! . . . . . 5 .' },
        { id: 'tec-h13', loops: ['tec-l6', 'tec-l8'], strategy: 'cell', about: 'the bright sixth drops to the third, the widest and strangest step this scale has, and on to home; the bar ends on a pickup from below',
          verse: '. . 6! . . 3 . . 1 . . . . . . . | . . 6! . . 3 . . . . . . . . . .',
          verse2: times(2, '. . 6! . . 3 . . 1 . . . . . . . | . . 6! . . 3 . . 1 . . . . . 1 .'),
          chorus: '. . 6! . . 3 . . 1 . . . . . 3 . | . . 6! . . 3 . . 1 . . . 3 . 5 . | . . 6! . . 3 . . 1 . . . . . 3 . | . . 6! . . 3 . . 1 . . . 7_ . 1 . |'
                + '. . 6! . . 3 . . 1 . . . 4 . 3 . | . . 6! . . 5 . . 3 . . . . . 3 . | . . 5! . . 3 . . 1 . . . . . 4 . | . . 5! . . 4 . . 1 . . . . . . .',
          again: '. . 1! . . 3 . . 6 . . . . . 3 . | . . 1! . . 3 . . 5 . . . . . 3 . |'
               + '. . 6! . . 3 . . 1 . . . . . 3 . | . . 5! . . 3 . . 1 . . . 6_ . 1 .',
          last: '. . 6! . . 3 . . 1 . . . . . 3 . | . . 6! . . 3 . . 1 . . . . . 3 . | . . 5! . . 3 . . 1 . . . . . 3 . | . . 6! . . 5 . . 3 . . . 1 . 3 . |'
                + '. . 6! . . 3 . . 1 . . 3 . . 5! . | . . 6! . . 3 . . 1 . . 3 . . 5! . | . . 1^! . . 6 . . 5 . . 3 . . 5 . | . . 6! . . 3 . . 1 . . . 1! . . .',
          away: '. . 5! . . 1 - - - - . . . . . . | . . . . . . . . . . 3 . . 4 . . | . . 5! . . 1 - - - - . . . . . . | . . 4! . . 3 . . 1 . . . . . 3 .',
          second: '. . . . . . . . . . 5! - . . . . | . . . . . . . . . . 5! . 4 . . . | . . . . . . . . . . 5! - . . . . | . . . . . . . . . . 1! . 4 . . .' },
        { id: 'tec-h14', loops: ['tec-l4', 'tec-l6', 'tec-l8'], strategy: 'cell', about: 'a sixteenth ahead of the beat both times: the ninth leaning on home, then the fifth below, and up again before the bar is out',
          verse: '. . . 2! - . 1 . . . . . . . . . | . . . 2! - . 1 . . . . 5_ . . . .',
          verse2: times(2, '. . . 2! - . 1 . . . . 5_ . . . . | . . . 3! - . 1 . . . . 5_ . . 1 .'),
          chorus: times(2, '. . . 2! - . 1 . . . . 5_ . . 1 . | . . . 2! - . 1 . . . . 3! . . 5 .') + ' | '
                + '. . . 2! - . 1 . . . . 4! . . 5 . | . . . 2! - . 1 . . . . 3! . . 1 . | . . . 4! - . 1 . . . . 5_ . . 1 . | . . . 4! - . 2 . . . . 1 . . . .',
          again: '. . . 5! - . 3 . . . . 1 . . 3 . | . . . 2! - . 1 . . . . 5_ . . 1 . |'
               + '. . . 5! - . 4 . . . . 1 . . 3 . | . . . 2! - . 1 . . . . 3! . . 1 .',
          last: '. . . 2! - . 1 . . . . 5_ . . 1 . | . . . 2! - . 1 . . . . 3! . . 5 . | . . . 3! - . 1 . . . . 5_ . . 1 . | . . . 2! - . 1 . . . . 4! . . 3 . |'
                + '. . . 2! - . 1 . . 3 . 5! . . 4 . | . . . 2! - . 1 . . 5_ . 1! . . 3 . | . . . 5! - . 4 . . 3 . 1^! . . 5 . | . . . 2! - . 1 . . 5_ . 1! . . . .',
          away: '. . . 5! - . 4 . . . . . . . . . | . . . . . . . . . . . 1 . . 4 . | . . . 5! - . 4 . . . . . . . . . | . . . 2! - . 1 . . . . 5_ - - - .',
          second: '5! . . . . . . . 5 . . . . . . . | 5! . . . . . . . 6 . . . . . . . | 5! . . . . . . . 5 . . . . . . . | 4! . . . . . . . 5 . . . . . . .' },
        { id: 'tec-h15', loops: ['tec-l4', 'tec-l6'], strategy: 'cell', about: 'one long note, a gap, and two short ones below it; the bar between keeps the short ones going, and the long note climbs from the third to the fifth and lets itself down again',
          verse: '3! - - - - - . 1 . . . . 1 . . . | . . . . . . . . . . . . 1 . . .',
          verse2: '3! - - - - - . 1 . . . . 1 . . . | . . . . 1 . . 6_ . . . . . . . .',
          chorus: '3! - - - - - . 1 . . . . 1 . . . | . . . . 1 . . 6_ . . . . 1 . . . | 3! - - - - - . 1 . . . . 1 . . . | . . . . 1 . . 4! . . . . 3 . . . |'
                + '5! - - - - - . 3 . . . . 1 . . . | . . . . 1 . . 6_ . . . . 1 . . . | 4! - - - - - . 3 . . . . 1 . . . | . . . . 3 . . 1 . . . . . . . .',
          again: '4! - - - - - . 3 . . . . 1 . . . | . . . . 1 . . 6_ . . . . 1 . . . | 5! - - - - - . 4 . . . . 3 . . . | . . . . 3 . . 1 . . . . . . . .',
          last: '3! - - - - - . 1 . . . . 1 . . . | . . . . 1 . . 6_ . . . . 1 . . . | 5! - - - - - . 3 . . . . 1 . . . | . . . . 1 . . 4! . . . . 3 . . . |'
                + '6! - - - - - . 5 . . . . 3 . . . | . . . . 1 . . 3! . . . . 5 . . . | 1^! - - - - - . 6 . . . . 5 . . . | . . . . 3 . . 1 . . . . 1! . . .',
          away: '1! - - - - - . 5_ . . . . . . . . | . . . . 1 . . 4 . . . . 3 . . . | 1! - - - - - . 5 . . . . . . . . | . . . . 4 . . 3 . . . . 1 . . .',
          second: '. . . . . . . . . 5_! - - . . . . | . . . . . . . . . 5_! - - . . 4_ . | . . . . . . . . . 5_! - - . . . . | . . . . . . . . . 4_! - - . . 5_ .' },
        { id: 'tec-h16', loops: ['tec-l4', 'tec-l6', 'tec-l8'], arps: ['tec-a1', 'tec-a3', 'tec-a4', 'tec-a7', 'tec-a8'], strategy: 'cell', about: 'the bright sixth and down from it in threes, for the echo; the bar after answers from home, going up and then coming back',
          verse: '. . . . . . 6! . . 5 . . . . . . | . . . . . . . . . . . . . . . .',
          verse2: '. . . . . . 6! . . 5 . . 3 . . . | . . . . . . . . . . . . . . . .',
          chorus: '. . . . . . 6! . . 5 . . 3 . . . | . . . . . . 1 . . 3 . . . . . . | . . . . . . 6! . . 5 . . 3 . . . | . . . . . . 3 . . 1 . . . . . . |'
                + '. . . . . . 6! . . 5 . . 4 . . . | . . . . . . 3 . . 4 . . . . . . | . . . . . . 5! . . 4 . . 3 . . . | . . . . . . 1 . . 6_ . . 1 . . .',
          again: '. . . . . . 5! . . 3 . . 1 . . . | . . . . . . 3 . . 5 . . . . . . | . . . . . . 6! . . 5 . . 3 . . . | . . . . . . 1 . . 6_ . . . . . .',
          last: '. . . . . . 6! . . 5 . . 3 . . . | . . . . . . 1 . . 3 . . . . . . | . . . . . . 5! . . 6 . . 5 . . . | . . . . . . 3 . . 1 . . . . . . |'
                + '. . . . . . 1^! . . 6 . . 5 . . . | . . . . . . 3 . . 5 . . . . . . | . . . . . . 1^! . . 6 . . 5 . . . | . . . . . . 3 . . 1 - - - . . .',
          away: '. . . . . . 5! - - 4 - - - - . . | . . . . . . . . . . . . 1 . . . | . . . . . . 5! - - 4 - - - - . . | . . . . . . 1 - - 5 - - - . . .',
          second: '5! - - . . . . . . . . . . . . . | 4! - - . . . . . . . . . . . . . | 5! - - . . . . . . . . . . . . . | 1! - - . . . . . . . . . . . . .' },
        { id: 'tec-h22', loops: ['tec-l6', 'tec-l8'], arps: ['tec-a1', 'tec-a3', 'tec-a8'], strategy: 'cell', about: 'from the octave down to the fifth, a flick over it, and one more note that is another each bar: a figure in threes with its tail on the beat; near the end it starts from below and climbs',
          verse: '1^! . . 5 . . . . . . . . . . . . | 1^! . . 5 . . 6 . 5 . . . . . . .',
          verse2: '1^! . . 5 . . 6 . 5 . . . . . . . | 1^! . . 5 . . 6 . 5 . . . 3 . . .',
          chorus: '1^! . . 5 . . 6 . 5 . . . 3 . . . | 1^! . . 5 . . 6 . 3 . . . 4 . . . | 1^! . . 5 . . 6 . 5 . . . 3 . . . | 1^! . . 5 . . 7 . 5 . . . 6 . . . |'
                + '1^! . . 5 . . 6 . 5 . . . 3 . . . | 1^! . . 5 . . 6 . 3 . . . 4 . . . | 3! . . 5 . . 6 . 5 . . . 1^ . . . | 4! . . 5 . . 4 . 3 . . . 1 . . .',
          again: '5! . . 1^ . . 6 . 5 . . . 3 . . . | 5! . . 1^ . . 6 . 3 . . . 4 . . . |'
                + '1^! . . 5 . . 6 . 5 . . . 3 . . . | 4! . . 5 . . 4 . 3 . . . 1 . . .',
          last: '1^! . . 5 . . 6 . 5 . . . 3 . . . | 1^! . . 5 . . 6 . 3 . . . 4 . . . | 1^! . . 5 . . 6 . 5 . . . 3 . . . | 3! . . 5 . . 6 . 5 . . . 1^ . . . |'
                + '1^! . 1^ 5 . . 6 . 5 . . . 3! . 5 . | 1^! . 1^ 5 . . 6 . 5 . . . 3! . 5 . | 3^! . . 1^ . . 6 . 1^ . . . 5 . . . | 1^! . . 5 . . 6 . 7 . . . 1^! . . .',
          away: '1^! . . 5 - - - . . . . . . . . . | . . . . . . . . . . 6 . . 5 . . | 1^! . . 4 - - - . . . . . . . . . | 3! . . 4 . . 5 - - - . . . . . .',
          second: '. . . . 3! 3 . . . . 5! . . . . . | . . . . 3! 3 . . . . 5! . . . . 3 | . . . . 3! 3 . . . . 5! . . . . . | . . . . 4! 4 . . . . 3! . . . . .' },
        { id: 'tec-h23', loops: ['tec-l4', 'tec-l6', 'tec-l8'], arps: ['tec-a1', 'tec-a3', 'tec-a7', 'tec-a8'], strategy: 'cell', about: 'the fifth, over and over, leaning off the beat, and the bright sixth where the ear has stopped waiting',
          verse: times(3, '. . 5! . 5 . . 5 . . . . . . . .') + ' | . . 5! . 5 . . 3 . . . . . . . .',
          verse2: '. . 5! . 5 . . 5 . . . . . . . . | . . 5! . 5 . . 5 . . 6! . . . . .',
          chorus: '. . 5! . 5 . . 5 . . 6! . 5 . . . | . . 5! . 5 . . 5 . . 4! . 5 . . . | . . 5! . 5 . . 5 . . 6! . 5 . . . | . . 5! . 5 . . 5 . . 3! . 1 . . . |'
                + '. . 5! . 5 . . 5 . . 6! . 4 . . . | . . 5! . 5 . . 5 . . 3! . 4 . . . | . . 4! . 4 . . 4 . . 5! . 4 . . . | . . 4! . 4 . . 3 . . 1 . . . . .',
          again: '. . 5! . 5 . . 5 . . 1^! . 7 . . . | . . 5! . 5 . . 5 . . 3! . 1 . . . |'
               + '. . 5! . 5 . . 5 . . 7! . 6 . . . | . . 5! . 5 . . 3 . . 1! . 6_ . . .',
          last: '. . 5! . 5 . . 5 . . 6! . 5 . . . | . . 5! . 5 . . 5 . . 4! . 5 . . . | . . 5! . 5 . . 5 . . 7! . 5 . . . | . . 5! . 5 . . 3 . . 1! . . . . . |'
                + '. . 5! . 5 . 3 5 . . 6! . 7 . 6 . | . . 5! . 5 . 3 5 . . 6! . 7 . 6 . | . . 6! . 6 . 5 6 . . 1^! . 7 . 6 . | . . 5! . 5 . 3 5 . . 3! . 1 . . .',
          away: '. . 1! . 1 . . 1 . . . . . . . . | . . . . . . . . . . 3! . 4 . . . | . . 1! . 1 . . 1 . . . . . . . . | . . 4! . 4 . . 3 . . 1 - - . . .',
          second: '3! . . . . . . . . . . . . . 1 . | 3! . . . . . . . 3 . . . . . 1 . | 4! . . . . . . . . . . . . . 1 . | 3! . . . . . . . 1 . . . . . 1 .' },
        { id: 'tec-h24', loops: ['tec-l4', 'tec-l6', 'tec-l8'], arps: ['tec-a1', 'tec-a3', 'tec-a4', 'tec-a7', 'tec-a8'], strategy: 'cell', about: 'one long note, swelling, and a bar later two quick ones and a landing: from the third down to home, then from the fifth and left open on the fourth',
          verse: '. . . . 3! - - - - - . . . . . . | . . . . . . . . . . 1 . . . . .',
          verse2: '. . . . 3! - - - - - . . . . . . | . . . . 4 . 3 . . . . . . . . .',
          chorus: '. . . . 3! - - - - - . . . . . . | . . . . 4 . 3 . 1 - - - . . . . | . . . . 5! - - - - - . . . . . . | . . . . 4 . 3 . 4 - - - . . . . |'
                + '. . . . 3! - - - - - . . . . . . | . . . . 4 . 5 . 4 - - - . . . . | . . . . 4! - - - - - . . 5 . . . | . . . . 4 . 3 . 1 - - - . . . .',
          again: '. . . . 4! - - - - - . . . . . . | . . . . 5 . 4 . 3 - - - . . . . | . . . . 5! - - - - - . . . . . . | . . . . 4 . 3 . 1 - - - . . . .',
          last: '. . . . 3! - - - - - . . . . . . | . . . . 4 . 3 . 1 - - - . . . . | . . . . 1! - - - - - . . . . . . | . . . . 3 . 4 . 5 - - - . . . . |'
                + '. . . . 1^! - - - - - . . . . . . | . . . . 7 . 5 . 3 - - - . . . . | . . . . 5! - - - - - . . . . . . | . . . . 4 . 3 . 1 - - - - - . .',
          away: '. . . . 1! - - - - - . . . . . . | . . . . 3 . 4 . 5 - - - . . . . | . . . . 1! - - - - - . . . . . . | . . . . 3 . 4 . 1 - - - . . . .',
          second: '. . . . . . . . . . . . 5! . 5 . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . 5! . 4 . | . . . . . . . . . . . . . . . .' },
        { id: 'tec-h30', loops: ['tec-l11'], strategy: 'cell', about: 'a fall of three, the fifth leant on, the fourth in passing, and home; the landing moves with the chord, and over the bright fourth it starts higher. Before the drop it comes late in the bar',
          verse: '. . . . . . . . 5! - - 4 . . . . | . . . . . . . . 5! - - 4 . 1 . .',
          verse2: '. . 1 . 1 . . . 5! - - 4 . . . . | . . . . . . . . 5! - - 4 . 1 . .',
          chorus: '5! - - 4 . 1 - - . . . . 7_ . 1 . | 5! - - 4 . 1 - - . . . . . . . . | 5! - - 4 . 2 - - . . . . 7_ . 2 . | 5! - - 4 . 7_ - - . . . . . . . . |'
                + '6! - - 5 . 4 - - . . . . 3 . 4 . | 1^! - - 6 . 5 - - . . . . 4 . 3 . | 5! - - 4 . 1 - - . . . . 7_ . 1 . | 4! - - 3 . 1 - - . . . . . . . .',
          again: '1! - - 4 . 5 - - . . . . 4 . 5 . | 1! - - 4 . 5 - - . . . . . . . . | 1^! - - 5 . 4 - - . . . . 3 . 4 . | 5! - - 4 . 1 - - . . . . . . . .',
          last: '5! - - 4 . 1 - - . . . . 7_ . 1 . | 5! - - 4 . 1 - - . . . . . . . . | 5! - - 4 . 2 - - . . . . 4 . 5 . | 7! - - 5 . 4 - - . . . . . . . . |'
              + '7! - - 5 . 4 - - . . . . 5 . 7 . | 1^! - - 7 . 5 - - . . . . . . . . | 3^! - - 1^ . 6 - - . . . . 5 . 4 . | 5! - - 4 . 1 - - . . . . 1! . . .',
          away: '. . . . . . . . 7! - - 5 . 4 - - | . . . . . . . . . . 5 . 4 . . . | . . . . . . . . 5! - - 4 . 2 - - | . . . . . . . . 4 . 5 . 7_ - - -',
          second: '. . . . . . . . 7! . 5 . . . . . | . . . . . . . . 1^! - - 7 . 5 - - | . . . . . . . . 7! . 5 . . . . . | . . . . . . . . 2^! - - 7 . 5 - - |'
                + '. . . . . . . . 5! . 4 . . . . . | . . . . . . . . 4! - - 5 . 7 - - | . . . . . . . . 1^! . 6 . . . . . | . . . . . . . . 6! . 5 . . . . .' },
        { id: 'tec-h31', loops: ['tec-l11'], strategy: 'cell', about: 'two quick ones on the seventh that drop to the fifth and hang there, just after the beat; twice it moves up, and only the last time does it find home',
          verse: '. . . . . . . . 7! 7 . 5 - - . . | . . . . . . . . . . . . 4 . 5 . | . . . . . . . . 7! 7 . 5 - - . . | . . . . . . . . . . . . 4 . 5 . |'
               + '. . . . . . . . 6! 6 . 5 - - . . | . . . . . . . . . . . . 4 . 5 . | . . . . . . . . 7! 7 . 5 - - . . | . . . . . . . . . . . . 4 . 1 .',
          verse2: '. . . . . . . . 7! 7 . 5 - - . . | . . 7! 7 . 5 . . . . . . 4 . 5 . | . . . . . . . . 7! 7 . 5 - - . . | . . 7! 7 . 5 . . . . . . 4 . 5 . |'
                + '. . . . . . . . 4! 4 . 1 - - . . | . . 4! 4 . 1 . . . . . . 4 . 5 . | . . . . . . . . 7! 7 . 5 - - . . | . . 7! 7 . 5 . . . . . . 4 . 1 .',
          chorus: '. . 7! 7 . 5 - - . . 4 . 5 . . . | . . 7! 7 . 5 - - . . . . . . . . | . . 7! 7 . 5 - - . . 4 . 2 . . . | . . 7! 7 . 5 - - . . . . 5 . 7 . |'
                + '. . 1^! 1^ . 6 - - . . 5 . 4 . . . | . . 1^! 1^ . 6 - - . . . . 5 . 6 . | . . 3^! 3^ . 1^ - - . . 7 . 5 . . . | . . 5! 5 . 4 - - . . . . 1 . . .',
          again: '5! 5 . 1^ - - . . 5 . 4 . . . . . | 5! 5 . 1^ - - . . . . . . . . . . | 5! 5 . 3^ - - . . 1^ . 5 . . . . . | 5! 5 . 4 - - . . . . 1 . . . . .',
          last: '. . 7! 7 . 5 - - . . 4 . 5 . . . | . . 7! 7 . 5 - - . . . . . . . . | . . 7! 7 . 5 - - . . 4 . 5 . . . | . . 2^! 2^ . 7 - - . . . . 5 . 7 . |'
              + '. . 3^! 3^ . 7 - - . . 5 . 7 . . . | . . 3^! 3^ . 7 - - . . . . 7 . 1^ . | . . 4^! 4^ . 1^ - - . . 6 . 5 . . . | . . 5! 5 . 4 - - . . 1 - - - . .',
          away: '. . 1^! 1^ . 7 - - - - . . . . . . | . . . . . . . . . . 4 . 5 . . . | . . 7! 7 . 5 - - - - . . . . . . | . . . . . . . . . . 4 . 2 - - -',
          second: '. . . . . . . . 1! 1 . . . . 4 . | . . . . . . . . 1! 1 . 3 . . . . | . . . . . . . . 2! 2 . . . . 4 . | . . . . . . . . 2! 2 . 4 . . . . |'
                + '. . . . . . . . 4! 4 . . . . 5 . | . . . . . . . . 4! 4 . 5 . . . . | . . . . . . . . 4! 4 . . . . 3 . | . . . . . . . . 1! 1 . . . . . .' },
        { id: 'tec-h32', loops: ['tec-l11'], strategy: 'cell', about: 'a long note that lets go in two steps down, a bar of waiting, and three notes up into the next long one, a little early; each long one stands higher than the last',
          verse: '. . . . 5! - - - . . 4 . . . . . | . . . . . . . . . . . . 1 . 4 .',
          verse2: '. . . . 5! - - - . . 4 . . 1 . . | . . . . 4! - - - . . 5 . . . . .',
          chorus: '7! - - - . . 5 . . 4 . . . . . . | . . . . . . . . . . 4 . 5 . . 7! | - - - - . . 5 . . 2 . . . . . . | . . . . . . . . . . 5 . 7 . . . |'
                + '1^! - - - . . 6 . . 5 . . . . . . | . . . . . . . . . . 7 . 1^ . . 2^! | - - - - . . 1^ . . 7 . . 5 . . . | . . . . 4! . 5 . . 4 . . 1 . . .',
          again: '1^! - - - . . 5 . . 4 . . . . . . | . . . . . . . . . . 4 . 5 . . 1^! | - - - - . . 5 . . 4 . . 3 . . . | . . . . 4! . 5 . . 4 . . 1 . . .',
          last: '7! - - - . . 5 . . 4 . . . . . . | . . . . . . . . . . 4 . 5 . . 7! | - - - - . . 5 . . 4 . . 2 . . . | . . . . . . . . . . 5 . 7 . . 1^! |'
              + '- - - - . . 7 . . 5 . . . . . . | . . . . . . . . . . 1^ . 2^ . . 3^! | - - - - . . 1^ . . 7 . . 6 . . . | . . . . 4! . 5 . . 4 . . 1 - - .',
          away: '1^! - - - . . 7 . . 5 - - - . . . | . . . . . . . . . . . . 4 . 5 . | 7! - - - . . 5 . . 4 - - - . . . | . . . . . . . . 5 . . 4 . . 2 .',
          second: '. . . . . . . . . . . . . . . . | 1! . 3 . . 4 - - . . . . . . . . | . . . . . . . . . . . . . . . . | 2! . 4 . . 5 - - . . . . . . . . |'
                + '. . . . . . . . . . . . . . . . | 4! . 5 . . 7 - - . . . . . . . . | . . . . . . . . . . . . . . . . | 6! . 1^ . . . . . . . . . . . . .' },

        // ---- major (each names the arps that go with it: most of them keep to the chord, with no fourth and no seventh)
        { id: 'tec-h25', loops: ['tec-l9', 'tec-l10'], arps: ['tec-a1', 'tec-a4', 'tec-a7'], strategy: 'cell', about: 'the major third, twice, in no hurry, and home: all of it off the beat, with the second as the way back in',
          verse: '. . 3! . . . 3 . . . . . . . . . | . . 3! . . . 3 . . 1 . . . . . . | . . 3! . . . 3 . . . . . . . . . | . . 5! . . . 3 . . 2 . . . . . . |'
                + '. . 3! . . . 3 . . . . . . . . . | . . 3! . . . 3 . . 1 . . . . . . | . . 2! . . . 2 . . . . . . . . . | . . 2! . . . 1 . . 5_ . . . . . .',
          verse2: '. . 3! . . . 3 . . 1 . . . . . . | . . 5! . . . 3 . . 2 . . . . . . | . . 3! . . . 3 . . 1 . . . . . . | . . . . . . 2! . . 3 . 5_ . . 2 . |'
                + '. . 3! . . . 3 . . 1 . . . . . . | . . 5! . . . 3 . . 2 . . . . . . | . . 2! . . . 2 . . 1 . . . . . . | . . 2! . . . 1 . . 5_ . . . . 2 .',
          chorus: '. . 3! . . . 3 . . 1 . . . . 2 . | . . . . . . 3 . . 2 . . . . . . | . . 3! . . . 3 . . 1 . . . . 2 . | . . 3! . . . 2 . . 5_ . . . . 1 . |'
                + '. . 3! . . . 3 . . 5 . . . . 3 . | . . 5! . . . 3 . . 1 . . . . . . | . . 2! . . . 2 . . 1 . . . . 2 . | . . 2! . . . 1 . . 5_ . . . . 2 .',
          again: '. . 1! . . . 1 . . 3 . . . . 2 . | . . . . . . 1! . . 5_ . 2 . . . . |'
               + '. . 3! . . . 3 . . 1 . . . . 2 . | . . . . . . 5! . . 2 . 1 . . . .',
          last: '. . 3! . . . 3 . . 1 . . . . 2 . | . . 3! . . . 3 . . 2 . . . . . . | . . 3! . . . 3 . . 5 . . . . 2 . | . . . . . . 3! . . 2 . 1 . . . . |'
                + '. . 3! . . . 3 . . 1 . . . . 2 . | . . 5! . . . 5 . . 3 . . . . 2 . | . . 3! . . . 3 . . 1 . . . . 5 . | . . 5! . . . 2 . . 1 . . . . 1! .',
          away: '. . 6! . . . 6 . . 5 . . . . . . | . . . . . . . . . . . . . . . . | . . 6! . . . 5 . . 2 - - - . . . | . . 1! . . . 1 . . 5_ . . . . 2 .',
          second: '. . . . . . . . . . . 5! . 5 . . | . . . . . . . . . . . 1^! . 5 . . | . . . . . . . . . . . 5! . 5 . . | . . . . . . . . . . . 2^! . 1^ . .' },
        { id: 'tec-h26', loops: ['tec-l9', 'tec-l10'], arps: ['tec-a1', 'tec-a2', 'tec-a7', 'tec-a8'], strategy: 'cell', about: 'a knock on home and a fifth that hangs over the middle of the bar; the second bar begins with its silence and comes down by steps',
          verse: times(2, '1! . . . . . 5! - - - . . . . . . | . . . . . . . . . . . . 1 . . .'),
          verse2: times(2, '1! . . . . . 5! - - - . . 2 . . . | . . . . . . 3! - . . . . . . . .'),
          chorus: '1! . . . . . 5! - - - . . 2 . . . | . . . . . . 3! - . 2 . . 1 . . . | 1! . . . . . 5! - - - . . 2 . . . | . . . . . . 5! - . 2 . . 1 . . . |'
                + '1! . . . . . 5! - - - . . 1 . . . | . . . . . . 3! - . 2 . . 3 . . . | 1! . . . . . 6! - - - . . 5 . . . | . . . . . . 2! - . 1 . . 5_ . . .',
          again: '5! . . . . . 1! - - - . . 2 . . . | . . . . . . 3! - . 5 . . 2 . . . |'
               + '1! . . . . . 5! - - - . . 5 . . . | . . . . . . 5! - . 2 . . 5_ . . .',
          last: '1! . . . . . 5! - - - . . 2 . . . | . . . . . . 3! - . 2 . . 1 . . . | 1! . . . . . 3! - - - . . 2 . . . | . . . . . . 5_! - . 1 . . 2 . . . |'
                + '1! . . . . . 5! - - - . . 3 . . . | . . . . . . 5! - . 3 . . 2 . . . | 1! . . . . . 1^! - - - . . 5 . . . | . . . . . . 5! - . 2 . . 1! - - .',
          away: '6! . . . . . 2 - - - . . . . . . | . . . . . . . . . . . . 5 . . . | 6! . . . . . 2 - - - . . . . . . | . . . . . . 5_ - . 1 . . 2 . . .',
          second: '. . 3! . 3 . . . . . . . . . . . | . . 5! . 3 . . . . . . . . . 5 . | . . 3! . 5 . . . . . . . . . . . | . . 2^! . 1^ . . . . . . . . . . .' },
        { id: 'tec-h27', loops: ['tec-l9'], arps: ['tec-a1', 'tec-a4', 'tec-a7'], strategy: 'cell', about: 'two notes, the sixth and the fifth: said quickly, then said slowly',
          verse: '6! . 5 . . . . . . . . . . . . . | 6! . 5 . . . . 6 . . 5 . . . . . | 6! . 5 . . . . . . . . . . . . . | 5! . 3 . . . . 5 . . 3 . . . . .',
          verse2: '6! . 5 . . . . 6 . . 5 . . . . . | 5! . 3 . . . . 5 . . 3 . . . . . | 6! . 5 . . . . 6 . . 5 . . . . . | 6! . 5 . . . . 3 . . 5 . . . . .',
          chorus: '6! . 5 . . . . 6 . . 5 . . . 1 . | 5! . 3 . . . . 5 . . 3 . . . 1 . | 6! . 5 . . . . 6 . . 5 . . . 1 . | 6! . 5 . . . . 3 . . 2 . . . 1 . |'
                + '6! . 5 . . . . 6 . . 5 . . . 2 . | 6! . 5 . . . . 5 . . 6 . . . 5 . | 5! . 6 . . . . 5 . . 3 . . . 2 . | 5! . 3 . . . . 2 . . 1 . . . . .',
          again: '. . 6! . 5 . . . . 6 . . 5 . . . | . . 5! . 3 . . . . 5 . . 3 . . . |'
               + '6! . 5 . . . . 6 . . 5 . . . 1 . | 5! . 3 . . . . 5 . . 3 . . . 2 .',
          last: '6! . 5 . . . . 6 . . 5 . . . 1 . | 5! . 3 . . . . 5 . . 3 . . . 1 . | 6! . 5 . . . . 6 . . 5 . . . 1 . | 6! . 5 . . . . 2 . . 1 . . . . . |'
                + '6! . 5 . . . . 1^ . . 6 . . . 5 . | 5! . 3 . . . . 6 . . 5 . . . 3 . | 1^! . 6 . . . . 1^ . . 6 . . . 5 . | 6! . 5 . . . . 3 . . 2 . . . 1 .',
          away: '. . . . . . . . 1^! . 6 . . . . . | 5 - - - . . . . . . . . . . . . | . . . . . . . . 1^! . 6 . . . . . | 2 - - - . . . . 5 . . 3 . . . .',
          second: '. . . . 1! . . . . . . . 3 . . . | . . . . 1! . . . . . . . 2 . . . | . . . . 1! . . . . . . . 3 . . . | . . . . 2! . . . . . . . 1 . . .' },
        { id: 'tec-h28', loops: ['tec-l9', 'tec-l10'], arps: ['tec-a2', 'tec-a5', 'tec-a8'], strategy: 'cell', about: 'a stutter on home that throws up the fifth, falls back, and leaves the third and the second hanging in the holes',
          verse: times(3, '1! 1 . 5! . . 1 . . . . . . . . .') + ' | 1! 1 . 5! . . 1 . . . 2! . . . . .',
          verse2: times(2, '1! 1 . 5! . . 1 . . . . . . . . . | 1! 1 . 5! . . 1 . . . 3! . . . . .'),
          chorus: '1! 1 . 5! . . 1 . . . 3! . . 2 . . | 1! 1 . 5! . . 1 . . . 4! . . 3 . . | 1! 1 . 5! . . 1 . . . 3! . . 2 . . | 1! 1 . 5! . . 1 . . . 2! . . 5_ . . |'
                + '1! 1 . 5! . . 1 . . . 5! . . 3 . . | 1! 1 . 5! . . 1 . . . 2! . . 3 . . | 2! 2 . 5! . . 2 . . . 3! . . 2 . . | 1! 1 . 5! . . 1 . . . . . . . . .',
          again: '5! 5 . 1! . . 5 . . . 3! . . 2 . . | 1! 1 . 5! . . 1 . . . 2! . . 5_ . . |'
               + '5! 5 . 1! . . 5 . . . 3! . . 5 . . | 1! 1 . 5! . . 2 . . . 1! . . 5_ . .',
          last: '1! 1 . 5! . . 1 . . . 3! . . 2 . . | 1! 1 . 5! . . 1 . . . 3! . . 2 . . | 1! 1 . 6! . . 1 . . . 5! . . 3 . . | 1! 1 . 5! . . 1 . . . 2! . . 1 . . |'
                + '1! 1 . 5! . . 1 . . . 3! . . 5 . . | 1! 1 . 5! . . 3 . . . 2! . . 1 . . | 1! 1 . 5! . . 1 . . . 1^! . . 5 . . | 2! 2 . 5! . . 2 . . . 1! . . . . .',
          away: '6! 6 . 2! - - - . . . . . . . . . | . . . . . . . . . . 5! . . 3 . . | 6! 6 . 2! - - - . . . . . . . . . | 5! 5 . 1! . . 5_ . . . 2! . . . . .',
          second: '. . . . . . . . 1^! . . . . . . 5 | . . . . . . . . 1^! . . . . . . 3 | . . . . . . . . 1^! . . . . . . 5 | . . . . . . . . 5! . . . . . . .' },
        { id: 'tec-h29', loops: ['tec-l9'], arps: ['tec-a1', 'tec-a4'], strategy: 'cell', about: 'the third leaning on a held ninth, late in the bar, and the ninth let down to the fifth below; the fourth bar throws it up instead, and home comes only at the end',
          verse: '. . . . . . . . 3 . 2! - - - . . | . . . . . . . . . . . . . . . . | . . . . . . . . 3 . 2! - - - . . | . . . . . . . . 2 . 5_ - - - . .',
          verse2: '. . . . . . . . 3 . 2! - - - . . | . . . . . . . . . . 2 - - - . . | . . . . . . . . 3 . 5! - - - . . | . . . . . . . . 3 . 2 - - - . .',
          chorus: '. . . . . . . . 3 . 2! - - - . . | . . . . . . . . 2 . 5_ - - - . . | . . . . . . . . 3 . 2! - - - . . | . . 2 . 5 - - - . . . . . . . . |'
                + '. . . . . . . . 3 . 2! - - - . . | . . . . . . . . 2 . 5 - - - . . | . . . . . . . . 5 . 2! - - - . . | . . 3 . 5_ - - - . . . . . . . .',
          again: '. . . . . . . . 5 . 3! - - - . . | . . . . . . . . 3 . 2 - - - . . | . . . . . . . . 3 . 2! - - - . . | . . . . . . . . 2 . 1 - - - . .',
          last: '. . . . . . . . 3 . 2! - - - . . | . . . . . . . . 2 . 5_ - - - . . | . . . . . . . . 2 . 5! - - - . . | . . . . . . . . 3 . 2 - - - . . |'
                + '. . . . . . . . 3 . 5! - - - . . | . . . . . . . . 3 . 2 - - - . . | . . . . . . . . 5 . 1^! - - - . . | . . . . . . . . 2 . 1 - - - - -',
          away: '. . . . . . . . 5 . 6! - - - . . | . . . . . . . . 6 . 2 - - - . . | . . . . . . . . 5 . 6! - - - . . | . . . . . . . . 2 . 5 - - - . .',
          second: '. . 1! . . 3 . . . . . . . . . . | . . 5! . . 3 . . . . . . . . . . | . . 1! . . 3 . . . . . . . . . . | . . 5! . . 2 . . . . . . . . . .' },
    ],

    // the perc row is an open hat in most palettes and a tuned drum in some. The next closed hat cuts an open one; one on its own step is struck with it and cuts nothing
    // (every pocket over the plain floor has something hard on the offbeats; `turn` is a drop's last bar before a quieter section)
    pockets: [
        // the plain floor: open hats on the offs, closed ones running round them
        { id: 'tec-p1', feel: ['peak', 'acid'], weight: 2,
          intro:  { kick: floor, hat: 'x...x...x...x...', perc: '..x...x...x...x.' },
          verse:  { kick: times(7, floor) + '|X...X...X.....x.', snare: claps, hat: 'x..ox..ox..ox..o', perc: times(3, '..x...x...x...x.') + '|..x...x...x..ox.' },
          verse2: { kick: times(7, floor) + '|X...X...X.....x.', snare: times(3, claps) + '|....X.......X..o', hat: 'xo.oxo.oxo.oxo.o', perc: '..x...x...x...x.|..x...x..ox...x.' },
          chorus: { kick: times(3, floor) + '|X...X...X...X.x.|' + times(3, floor) + '|X...X...X.....x.', snare: claps, hat: 'xo.xxo.xxo.xxo.x', perc: times(3, '..X...X...X...X.') + '|..X...X...X..oX.' },
          again:  { kick: times(3, floor) + '|X...X...X...X..x|' + times(3, floor) + '|X...X...X.....x.', snare: times(3, claps) + '|....X..o....X...', perc: '..X...X...X...X.' },
          lift:   { kick: floor + '|X...X...X...X.x.|' + floor + '|X...X...X.x.X..x', snare: claps + '|....X..o....X.o.', hat: 'xx.xxx.xxx.xxx.x', perc: '..X...X...X...X.|..X...X...X..xX.' },
          fill:   { kick: 'X...X...........', snare: '....X.......x.xx', hat: 'xo.xxo.xx.......', perc: '..X...X.........' },
          fill2:  { kick: 'X...X...X.......', snare: '....X......xX.X.', hat: 'xo.xxo.xxo......', perc: '..X...X...X.....' },
          turn:   { kick: 'X...X...X..X....', snare: '....X.......X.xx', perc: '..X...X...X.....' },
          break:  { hat: 'o...o...o...o...' } },
        // the roller: sixteenths like a shaker with its weight on the offs, one open hat to turn the bar, half a clap
        { id: 'tec-p2', feel: ['deep', 'dub'],
          intro:  { kick: floor, hat: 'o.x.o.x.o.x.o.x.', perc: '................|...........x....' },
          verse:  { kick: times(7, floor) + '|X...X...X.......', snare: '............x...', hat: 'oox.oox.oox.ooxo', perc: '................|...........x....' },
          verse2: { kick: times(7, floor) + '|X...X...X.......', snare: '............x...|....x.......x...|............x...|....x.......x..o', hat: 'ooxoooxooox.ooxo', perc: '...........x....|......x.........' },
          chorus: { kick: times(7, floor) + '|X...X...X.......', snare: '....x.......X...|....x.......X..o|....x.......X...|....x.......X.xo', hat: 'ooXoooXoooXooo.o', perc: '..............X.' },
          again:  { kick: 'X...X...X...X..x|' + times(6, floor) + '|X...X...X.......', snare: '....x.......X..o|....x.......X...|....x..o....X...|....x.......X.x.' },
          lift:   { kick: times(3, floor) + '|X...X...X..xX...', snare: '....X.......X..o|....X..o....X.xo', hat: 'oxXooxXooxXoox.x|oxXoox.ooxXoox.x', perc: '..............X.|......X.......X.' },
          fill:   { kick: 'X...X...X.......', snare: '............X...', hat: 'ooXoooXo........' },
          fill2:  { kick: 'X...X...........', snare: '....x..x..x.X.xX', hat: 'ooXo.o..........' },
          turn:   { kick: 'X...X...X.......', snare: '....x.......X.xX', hat: 'ooXoooXoooX.....', perc: '................' },
          break:  { hat: 'o.o.o.o.o.o.o.o.' } },
        // threes against the four: a rim that skips across the kick, the hats on the offs it leaves
        { id: 'tec-p3', feel: ['peak', 'dub'],
          intro:  { kick: floor, hat: '..x.......x...x.', perc: '...x..x..x..x...' },
          verse:  { kick: times(7, floor) + '|X...X...X..X....', snare: times(3, '............X...') + '|....x.......X...', hat: '..X..o.o..X...X.', perc: '...x..x..x..x...' },
          verse2: { kick: times(7, floor) + '|X...X...X..X....', snare: '............X...|....x.......X...', hat: 'o.X.o.o.o.X...X.', perc: '...x..x..x..x...|...x..x..x..x..x' },
          chorus: { kick: times(3, floor + '|X...X...X...X..x') + '|' + floor + '|X...X...X..X....', snare: claps, hat: 'o.X.o..oo.X...X.', perc: '...X..X..X..X...|...X..X..X..X..X' },
          again:  { kick: floor + '|X...X...X...X..x|' + floor + '|X...X..xX...X...|' + floor + '|X...X...X...X..x|' + floor + '|X...X...X..X....', snare: times(3, claps) + '|....X.....o.X...', perc: '...X..X..X..X..X|...X..X..X..X...' },
          lift:   { kick: floor + '|X...X..xX...X..x', snare: claps + '|....X.......X.xo', hat: 'oxX.ox.oo.Xx.oX.', perc: '...X..X..X..X...|...X..X..X..X..X' },
          fill:   { kick: 'X..X..X.........', snare: '............X..X', hat: 'o.X.o..o........', perc: '...X..X..X..X...' },
          fill2:  { kick: 'X...X..X........', snare: '....X.....X..X..', hat: 'o.X.o...........', perc: '...X..X..X..X..X' },
          turn:   { kick: 'X...X...X.....X.', snare: '....X.....X..X..', perc: '...X..X..X..X...' },
          break:  { hat: '..o...o...o...o.' } },
        // broken: the kick keeps the first two beats and trips over the third; what follows the trip changes every bar of four
        { id: 'tec-p4', feel: ['acid', 'dub'],
          intro:  { kick: 'X...X..X..X.....', hat: 'x.X.x.X.x.X.x.X.', perc: '.............x..' },
          verse:  { kick: 'X...X..X..X.....', snare: times(3, claps) + '|....X.......X..o', hat: 'x.X.x.X.x.X.x.X.', perc: '.............x..' },
          verse2: { kick: 'X...X..X..X.....|X...X..X..X...x.', snare: times(3, claps) + '|....X.......X..o', hat: 'x.Xox.X.x.X.x.X.|x.X.x.X.xoX.x.X.', perc: '.............x..|.......x........' },
          chorus: { kick: 'X...X..X..X.....|X...X..X..X...x.|X...X..X..X.....|X...X..X..X.X..x', snare: claps + '|....X.......X..o|' + claps + '|....X..o....X.xo', hat: 'x.Xox.XoxoX.x.X.|x.Xox.X.xoX.x.X.', perc: '...............X|.......X.......X|...............X|.......X........' },
          again:  { kick: 'X...X..X..X...x.|X...X..X..X.....|X...X..X..X...x.|X...X..X..X.X...', snare: claps + '|....X....o..X...|....X.......X..o|....X....o..X.x.', perc: '.......X........|...............X|.......X.......X|...............X' },
          lift:   { kick: 'X...X..X..X...x.|X...X..X..X.X.x.', snare: '....X....o..X...|....X....o..X.xo', hat: 'xxX.x.X.xoX.x.X.|xxX.x.X.xoX.xoX.', perc: '...X...X...X...X|...X...X...X...X' },
          fill:   { kick: 'X...X...........', snare: '....X..X..X.X...', hat: 'x.Xox.X.........' },
          fill2:  { kick: 'X...X..X........', snare: '....X.....X.X..X', hat: 'x.Xox.Xo........' },
          turn:   { kick: 'X...X..X........', snare: '....X....x..X.X.', perc: '...X...X........' },
          break:  { hat: '..o...o...o...o.' } },
        // the gallop: two sixteenths, the second hard on the off, and an open hat only where the bar turns
        { id: 'tec-p5', feel: ['acid', 'peak'],
          intro:  { kick: floor, hat: 'o.Xoo.Xoo.Xoo.Xo', perc: '................|.............x..' },
          verse:  { kick: times(7, floor) + '|X...X...X.x.....', snare: claps, hat: 'o.xoo.xoo.xoo.xo', perc: '................|.............x..' },
          verse2: { kick: times(7, floor) + '|X...X...X.x.....', snare: times(3, claps) + '|....X.......X..o', hat: 'o.xoo.xoo.xoo..o', perc: '.............x..|......x......x..' },
          chorus: { kick: times(3, floor + '|X...X...X...X.o.') + '|' + floor + '|X...X...X.x.....', snare: claps, hat: 'o.Xoo.Xoo.Xoo..o', perc: '..............X.' },
          again:  { kick: floor + '|X...X...X.x.X...|' + floor + '|X...X...X...X.o.|' + floor + '|X...X...X.x.X...|' + floor + '|X...X...X.x.....', snare: claps + '|....X.......X..o|' + claps + '|....X..o....X...' },
          lift:   { kick: floor + '|X...X...X.x.X.x.', snare: '....X..o....X..o', hat: 'xoXxo.XxxoXxo..x|xoXxo..xxoXxo..x', perc: '..............X.|......X.......X.' },
          fill:   { kick: 'X...........X...', snare: '....X...X..XX...', hat: 'o.Xoo.Xo........' },
          fill2:  { kick: 'X...X...X.......', snare: '....X.......X.X.', hat: 'o.Xoo.Xoo.......' },
          turn:   { kick: 'X...X...X.......', snare: '....X...X...X.X.', perc: '................' },
          break:  { hat: 'o.ooo.ooo.ooo.oo' } },
        // the bare one: a tick on the offs, and a small drum that talks to itself over two bars
        { id: 'tec-p6', feel: ['deep', 'peak'],
          intro:  { kick: floor, hat: '..x...x...x...x.', perc: '.......x........|...x......xx....' },
          verse:  { kick: times(7, floor) + '|X...X...X...X.x.', snare: '....x.......x...', hat: '..X...X...X...X.', perc: '.......x........|...x......xx....' },
          verse2: { kick: times(7, floor) + '|X...X...X...X.x.', snare: '....x.......x...', hat: '..X..oX...X...X.', perc: '.......x...x....|...x......xx...x' },
          chorus: { kick: times(7, floor) + '|X...X...X...X.xx', snare: claps, hat: '..X..oX...X..oX.', perc: '.......X...x....|...x.......X...x' },
          again:  { kick: times(3, floor) + '|X...X...X...X..x|' + times(3, floor) + '|X...X...X...X.xx', snare: times(3, claps) + '|....X....o..X...', perc: '...x...X........|.......X...x...x' },
          lift:   { kick: floor + '|X...X...X...X.xx', snare: claps + '|....X..o....X...', hat: 'o.X.ooX.o.X.ooX.', perc: '.x.....X...x...x|...x...X...X...x' },
          fill:   { kick: 'X...X...X.......', snare: '....X.......X...', hat: '..X..oX.........', perc: '...x......xX...x' },
          fill2:  { kick: 'X...X...........', snare: '....X..X..X.X...', hat: '..X..oX.........', perc: '...x.......X.xX.' },
          turn:   { kick: 'X...X...X.......', snare: '....X.......X..X', hat: '..X..oX...X.....', perc: '...X...X...X.xX.' },
          break:  { hat: '......o.......o.' } },
        // the other broken one: half a bar of floor, half a bar of air
        { id: 'tec-p7', feel: ['deep', 'dub'],
          intro:  { kick: 'X.....X.x.X.....', hat: 'o.x.o.x.o.x.o.x.', perc: '..............x.' },
          verse:  { kick: times(3, 'X.....X...X.....') + '|X..X..X...X.....', snare: '....x.......X...', hat: 'o.Xo..X.o.Xo..X.', perc: '..............x.|................' },
          verse2: { kick: 'X.....X...X.....|X..X..X...X.....', snare: '....x.......X...|....x..o....X...', hat: 'ooXo..Xo.oXo..X.', perc: '..............x.|....x.........x.' },
          chorus: { kick: 'X.....X...X.....|X..X..X...X.....|X.....X...X.....|X..X..X...X..X..', snare: times(3, claps) + '|....X..o....X..X', hat: 'ooXo.oXoooXo..Xo', perc: '.............X..|....X........X..' },
          again:  { kick: 'X..X..X...X.....|X.....X...X.....|X..X..X...X.....|X.....X...X..X..', snare: claps + '|....X..o....X...|' + claps + '|....X.......X..X', perc: '............X...|....X.......X...' },
          lift:   { kick: 'X.....X...X....x|X..X..X...X..X..', snare: claps + '|....X..o....X..X', hat: 'oxXo.oXxoxXo.oXx', perc: '....X.......X...|....X.......X...' },
          fill:   { kick: 'X.....X.........', snare: '....X.......X..X', hat: 'ooXo.oX.........' },
          fill2:  { kick: 'X..X..X.........', snare: '....X.....X.X...', hat: 'ooXo.oXo........' },
          turn:   { kick: 'X..X..X.........', snare: '....X.....X.X..X', perc: '....X...........' },
          break:  { hat: 'o...o...o...o...' } },
        // the answer: the clap has the second beat, but in the first bar of two the fourth is the kick's alone: the clap falls a sixteenth before it and an eighth after,
        // and only the next bar puts it back. The kick doubles its second beat there; the hats run up to the off in pairs and leave both places free
        { id: 'tec-p8', feel: ['acid', 'deep'],
          intro:  { kick: floor, hat: 'o.X.o.X.o.X.oo..', perc: '................|..............x.' },
          verse:  { kick: floor + '|' + floor + '|X...X.x.X...X...|' + floor + '|' + floor + '|' + floor + '|X...X.x.X...X...|X...X.x.X.......', snare: '....x......x..x.|....x...........|....x......x..x.|....x.......x...', hat: 'o.X.o.X.o.X.oo..', perc: '................|..............x.' },
          verse2: { kick: 'X...X.x.X...X...|' + floor + '|X...X.x.X...X...|X...X.x.X.......', snare: '....x......x..x.|....x.......x...|....x..o...x..x.|....x.......x...', hat: 'ooX.o.X.ooX.oo..', perc: '...x............|..............x.' },
          chorus: { kick: times(3, 'X...X.x.X...X...|' + floor) + '|X...X.x.X...X...|X...X.x.X.......', snare: '....X......X..x.|' + claps + '|....X..o...X..X.|' + claps, hat: 'ooX.ooX.ooX.oo..', perc: '................|..............X.|...x............|..............X.' },
          again:  { kick: times(3, floor + '|X...X.x.X...X...') + '|' + floor + '|X...X.x.X.......', snare: claps + '|....X......X..x.|' + claps + '|....X..o...X..X.', perc: '..............X.|...X............|..............X.|................' },
          lift:   { kick: 'X.x.X.x.X...X...|X...X.x.X...X...', snare: '....X..o...X..X.|....X..o....X..o|....X..o...X..X.|....X..o...X.xX.', hat: 'xoX.xoX.xoX.xo..|xoX.xoX.xoX.xo.o', perc: '...X...X........|...X..........X.|...X...X........|...X............' },
          fill:   { kick: 'X...X.x.........', snare: '....X......X.xX.', hat: 'ooX.ooX.oo......' },
          fill2:  { kick: 'X...X...........', snare: '....X..X...X..XX', hat: 'ooX.oo..........' },
          turn:   { kick: 'X...X.x.X.......', snare: '....X..X...X..X.', perc: '................' },
          break:  { hat: 'ooo.ooo.ooo.oo..' } },
    ],

    // (each turns its corner in its own way: only the box and the pair climb the chord; the others drop, jump or fall silent)
    basses: [
        // the offs, and then the roll: every sixteenth the kick leaves; its fourth bar stops short
        { id: 'tec-b1', feel: ['peak', 'dub'], weight: 2,
          verse:  '. . 1! . . . 1! . . . 1! . . . 1! .',
          verse2: '. . 1! . . 1~ 1! . . . 1! . . 1~ 1! . | . . 1! . . 1~ 1! . . . 1! . . . 7! .',
          chorus: times(3, '. 1~ 1! 1 . 1~ 1! 1 . 1~ 1! 1 . 1~ 1! 1') + ' | . 1~ 1! 1 . 1~ 1! 1 . 1~ 1^! 1 . . 7! .',
          again:  '. 1~ 1! 1 . 1~ 1^! 1 . 1~ 1! 1 . 1~ 1^! 1 | . 1~ 1! 1 . 1~ 1! 1 . 1~ 1! 1 . . 5! 5 | . 1~ 1! 1 . 1~ 1^! 1 . 1~ 1! 1 . 1~ 1^! 1 | . 1~ 1! 1 . 1~ 1! 1 . . 7! 7 . . 1^! .',
          lift:   times(3, '. 1 1^! 1 . 1 1! 1 . 1 1^! 1 . 1 1! 1') + ' | . 1 1^! 1 . 1 1! 1 . 7 7! 7 . . 1^! 1' },
        // two bars to say one thing
        { id: 'tec-b2', feel: ['dub', 'deep'], weight: 2,
          verse:  '1! - - . . . 1 - . . . . . . . . | . . . . . . 1! - . . 1 - - . . .',
          verse2: '1! - - . . . 1 - . . . . . . 5 . | . . . . . . 1! - . . 5 - - . . .',
          chorus: '1! - - . . . 1 - . . . . . . 5 . | . . . . . . 1! - . . 1 - - . . . | 1! - - . . . 1 - . . . . . . 5 . | . . . . . . 1! - . . 5 - - . 1^ .',
          again:  '1! - - . . . 1 - . . 1^ . . . 5 . | . . . . . . 1! - . . 1 - - . . . | 1! - - . . . 1 - . . 1^ . . . 5 . | . . . . 1^ . 1! - . . 1 - - . . .',
          lift:   '1! - - . 1 . 1^ . . . 1 . . . 5 . | . . . . 1 . 1! - . . 1^ . . 7 . . | 1! - - . 1 . 1^ . . . 1 . . . 5 . | . . . . 1 . 1! - . . 1 - - . . .' },
        // the box: octaves and a third, holes that never move
        { id: 'tec-b3', feel: ['acid', 'peak'], weight: 2,
          verse:  '1! . . 1 . . 1^ . . . 1 . . 1 . .',
          verse2: '1! . 1 1 . . 1^ . . . 1 . 3 . 1 . | 1! . 1 1 . . 1^ . . . 1 . 1 . . .',
          chorus: times(3, '1! . 1 1 . . 1^! . 1 . 1 . 3! . 1 .') + ' | 1! . 1 1 . . 1^! . 1 . 3 . 5! . 7 .',
          again:  '1! . 1 1 . . 1^! . 1 . 5 . 3! . 1 . | 1! . 1 1 . . 1^! . 1 . 1 . 7! . 1^ . | 1! . 1 1 . . 1^! . 1 . 5 . 3! . 1 . | 1! . 1 1 . . 5! . 1^ . 7 . 5! . . .',
          lift:   times(3, '1! . 1 1 1^! . 1 1 . 1 1^! . 3! . 1 7') + ' | 1! . 1 1 1^! . 1 1 . 1 1^! . 7! . 5 .' },
        // threes that meet the kick on four, and the octave over the last beat
        { id: 'tec-b4', feel: ['peak', 'dub'],
          verse:  '. . . 1! . . 1 . . 1 . . 1^ . . . | . . . 1! . . 1 . . 1 . . . . . .',
          verse2: '. . . 1! . . 1 . . 1 . . 1^ . 7 . | . . . 1! . . 1 . . 1 . . 5 . . .',
          chorus: '. . . 1! . . 1 . . 1 . . 1^! . 7 . | . . . 1! . . 1 . . 1 . . 5! . . . | . . . 1! . . 1 . . 1 . . 1^! . 7 . | . . . 1! . . 1 . . 1 . . . . 1 .',
          again:  '. . . 1! . . 1 . . 5 . . 1^! . 7 . | . . . 1! . . 1 . . 1 . . 5! . . . | . . . 1! . . 1 . . 5 . . 1^! . 7 . | . . . 1! . . 5 . . 1^ . . . . 1 .',
          lift:   '. 1 . 1! . . 1 . . 1 . . 1^! . 7 . | . 1 . 1! . . 1 . . 5 . . 7! . 1^ . | . 1 . 1! . . 1 . . 1 . . 1^! . 7 . | . 1 . 1! . . 1^ . . 7 . . 5! . 1 .' },
        // long ones off the beat, breathing with the kick
        { id: 'tec-b5', feel: ['deep', 'dub'], weight: 2,
          verse:  '. . 1! - - - - - . . 1 - - - . . | . . 1! - - - - - . . . . . . 1 .',
          verse2: '. . 1! - - - - . . . 1 - - . 1 . | . . 1! - - - - . . . 5 - - . . .',
          chorus: '. . 1! - - - . . . . 1 - - . 1 . | . . 1! - - - . . . . 5 - - . . . | . . 1! - - - . . . . 1 - - . 1 . | . . 1! - - - . . 1^ . . . 5 - . .',
          again:  '. . 1! - - - . . 1^ . 1 - - . . . | . . 1! - - - . . . . 5 - - . 1^ . | . . 1! - - - . . 1^ . 1 - - . . . | . . 1! - - - . . 5 . . . 1 - . .',
          lift:   '. . 1! - - . 1^! . . . 1 - - . 1^ . | . . 1! - - . 1^! . . . 5 - - . . . | . . 1! - - . 1^! . . . 1 - - . 1^ . | . . 5! - - . 1^! . . . 1 - - . . .' },
        // the gallop, and a last beat that is left out
        { id: 'tec-b6', feel: ['acid', 'deep'], weight: 2,
          verse:  '. . 1! 1 . . . . . . 1! 1 . . . .',
          verse2: '. . 1! 1 . . 1 1 . . 1! 1 . . . . | . . 1! 1 . . . . . . 1! 1 . . 1^ .',
          chorus: times(3, '. . 1! 1 . . 1! 1 . . 1! 1 . . 1! 1') + ' | . . 1! 1 . . 1! 1 . . 1^! 1 . . . .',
          again:  '. . 1! 1 . . 1! 1 . . 1^! 1 . . 1! 1 | . . 1! 1 . . 1! 1 . . 1! 1 . . 5! 5 | . . 1! 1 . . 1! 1 . . 1^! 1 . . 1! 1 | . . 1! 1 . . 1! 1 . . 7! 7 . . 1^! .',
          lift:   times(3, '. 1 1! 1 . . 1^! 1^ . 1 1! 1 . . 1^! 1^') + ' | . 1 1! 1 . . 1^! 1^ . 7 7! 7 . . 5! 5' },
        // a riff of its own: a question on the kick, its answer coming down
        { id: 'tec-b7', feel: ['deep', 'acid'], weight: 2,
          verse:  '1! . . 1 . . 5 . . . . . . . . . | 1! . . 1 . . . . . . 1 . . . . .',
          verse2: '1! . . 1 . . 5 . . . 1^ . . . . . | 1! . . 1 . . . . . . 3 . 1 . . .',
          chorus: '1! . . 1 . . 5! . . . 1^ . . . . . | 1! . . 1 . . 5! . . . 3 . 1 . . . | 1! . . 1 . . 5! . . . 1^ . . . . . | 1! . . 1 . . 7! . . . 5 . 3 . . .',
          again:  '1! . . 1 . . 5! . . . 1^ . . . 1 . | 1! . . 1 . . 5! . . . 7 . 5 . . . | 1! . . 1 . . 5! . . . 1^ . . . 1 . | 1! . . 1 . . 5! . . . 3 . 1 . . .',
          lift:   '1! . . 1 . . 5! . . 5 4 . . 1 . 1 | 1! . . 1 . . 5! . . 5 3 . 1 . . . | 1! . . 1 . . 7! . . 7 5 . . 1 . 1 | 1! . . 1 . . 1^! . . 7 5 . 4 . 1 .' },
        // two quick ones into the third beat, and a reply that climbs
        { id: 'tec-b8', feel: ['dub', 'acid', 'peak'],
          verse:  '. . 1! . . . 1 1! . . . . . . 1 . | . . 1! . . . 1 1! . . 5 . . . . .',
          verse2: '. . 1! . . . 1 1! . . 1 . . . 1 . | . . 1! . . . 1 1! . . 3 . . . . .',
          chorus: '. . 1! . . . 1 1! . . 1 . . . 1 . | . . 1! . . . 1 1! . . 1 . . . 3! 5 | . . 1! . . . 1 1! . . 1^ . . . 7 . | . . 1! . . . 1 1! . . 3 . . . 5! 7',
          again:  '. . 1! . . . 1 1! . . 1^ . . . 7 . | . . 1! . . . 1 1! . . 1 . . . 5! 4 | . . 1! . . . 1 1! . . 1^ . . . 7 . | . . 1! . . . 5 5! . . 1^ . . . . .',
          lift:   '. . 1! 1 . . 1 1^! . . 1 . . . 1 1 | . . 1! 1 . . 1 1^! . . 1 1^ . . 7! . | . . 1! 1 . . 1 1^! . . 1 . . . 1 1 | . . 1! 1 . . 7 7! . . 5 . . . 1 1' },
        // for the broken floor: it stands on every kick, puts one on the third beat where the kick has none, and jumps after it
        { id: 'tec-b9', feel: ['acid', 'dub'], weight: 3,
          verse:  '1! . . . . . . 1 1! . 1 . . . . . | 1! . . . . . . 1 1! . . . . . 1^ .',
          verse2: '1! . . . 1 . . 1 1! . 1 . . . . . | 1! . . . 1 . . 1 1! . . . . . 1^ .',
          chorus: '1! . . . 1 . . 1 1! . 1 . . . 1^! . | 1! . . . 1 . . 1 1! . 1 . . . . . | 1! . . . 1 . . 1 1! . 1 . . . 1^! . | 1! . . . 1 . . 1 1! . 1^ . . 7 . 5',
          again:  '1! . . . 1 . . 1 1! . 1 . . . 1^! . | 1! . . . 1 . . 1 1! . 5 . . . 1^ . | 1! . . . 1 . . 1 1! . 1 . . . 1^! . | 1! . . . 1 . . 1 1! . 1^ . . . . .',
          lift:   '1! . 1 . 1 . . 1 1! . 1^ . . 1 1^! . | 1! . 1 . 1 . . 1 1! . 1^ . 7! . . . | 1! . 1 . 1 . . 1 1! . 1^ . . 1 1^! . | 1! . 1 . 1 . . 5 5! . 7 . 1^! . 1 .' },
    ],

    // the stabs. (they hold no longer than a bar; `lift` comes with the second drop, `last` with the last)
    comps: [
        // one off the beat, and the echo does the rest
        { id: 'tec-c1', feel: ['dub', 'deep'],
          verse:  '..x.............|..........x.....', verse2: '..x.............|..x.......x.....',
          chorus: '..X.............|..X.......x.....|..X.............|..X...x...x.....',
          lift:   '..X.......x.....|..X...x...x..x..', break: 'x-----------....',
          last:   '..X...X...x...x.|..X...X...X..x..' },
        // threes over two bars, then a hole
        { id: 'tec-c2', feel: ['peak', 'acid'],
          verse:  'x..x..x.........|..x..x..........', verse2: 'x..x..x..x......|..x..x..x.......',
          chorus: 'X..x..x..X..x..x|..X..x..x.......|X..x..x..X..x..x|..X..x..x..X....',
          lift:   'X..x..x..X..x..x|..X..x..x..X..x.', break: 'x-----------....',
          last:   'X..X..x.X..X..x.|X..X..x.X.X.X...' },
        // held, a slab a bar
        { id: 'tec-c3', feel: ['deep'],
          verse:  'x-----------....', verse2: 'x-------..x-....|x-----------....',
          chorus: 'X-----------....|x-----------....|X-----------....|x-------..x-....',
          lift:   'X-------..X-....|X-------..X-X-..', break: 'x-----------....',
          last:   'X-----..X-----..|X-----..X-..X-..' },
        // a pair late in the bar, answering
        { id: 'tec-c4', feel: ['acid', 'peak', 'dub'],
          verse:  '..........x..x..', verse2: '..........x..x..|..x.......x..x..',
          chorus: '..........X..X..|..........X..X..|..........X..X..|..x.......X..X..',
          lift:   '..x.......X..X..|..x...x...X..X..', break: 'x-----..o---....',
          last:   '..X..x....X..X..|..X..x.X..X..X.x' },
        // every five sixteenths: it takes five bars of nothing but itself to come round, and is cut to four
        { id: 'tec-c5', feel: ['deep', 'acid'],
          verse:  'x....x....x.....', verse2: 'x....x....x....x|....x....x......',
          chorus: 'X....x....x....X|....x....x....X.|...x....x....X..|..x....x....X...',
          lift:   'X....X.x..X....X|..x.X....X..x.X.|...X....X..x.X..|x.X....X....X.x.', break: 'x-----------....',
          last:   'X....X....X..X..|X....X....X..X.x' },
        // a push before the third beat
        { id: 'tec-c6', feel: ['dub', 'peak'],
          verse:  '.......X........', verse2: '.......x-....x..|.......x-.......',
          chorus: '.......X-....x..|.......X-.......|.......X-....x..|...x...X-..x....',
          lift:   'x......X-....x..|x..x...X-..x.x..', break: 'x-----------....',
          last:   'X..x...X-..X....|X..x...X-..X.X..' },
        // two knocks and a longer one off the third beat
        { id: 'tec-c7', feel: ['peak', 'deep', 'dub'],
          verse:  '..x..x..........', verse2: '..x..x..x---....|..x..x..........',
          chorus: '..X..x..X---....|..X..x..........|..X..x..X---....|..X..x..X--..x..',
          lift:   '..X..x..X---..x.|..X..x..X--..X..', break: 'x-----------....',
          last:   '..X..X..X---X...|..X..X..X--.X.X.' },
        // three in threes, after the kick, and a bar that leaves the last one out
        { id: 'tec-c8', feel: ['peak', 'dub', 'acid'],
          verse:  '...x..x.........|...x............', verse2: '...x..x..x......|...x..x.........',
          chorus: '...X..X..x......|...X..x.........|...X..X..x......|...X..x..X..x...',
          lift:   '...X..X..x..X...|...X..X..x..X..x', break: 'x-----------....',
          last:   '...X..X..X..X...|X..X..X..X..X.x.' },
    ],

    // (a sparse bass a sixteenth beside the broken kick, or beside a sparse stab, is a stumble; a rolling one is only rolling)
    avoid: [
        ['tec-h29', 'tec-c4'], // (both speak on the and of three)
        ['tec-h7', 'tec-c2'], // (threes all the way against threes that start again at three: they trip from there on)
        ['tec-i3', 'tec-h4'], ['tec-i3', 'tec-h27'], ['tec-i3', 'twice'], ['tec-i3', 'quick'], ['tec-i3', 'halves'], // (an opening on the riff, before a riff that says one bar for twelve, or a form that says it for eight more)
        ['tec-p4', 'tec-b1'], ['tec-p4', 'tec-b2'], ['tec-p4', 'tec-b3'], ['tec-p4', 'tec-b4'], ['tec-p4', 'tec-b6'], ['tec-p4', 'tec-b7'],
        ['tec-p7', 'tec-b1'], ['tec-p7', 'tec-b4'], ['tec-p7', 'tec-b6'],
        // (a form with two bare grooves, and a break with no chords in it either: sixteen of twenty bars without one)
        ['strip', 'tec-k4'],
        ['tec-b9', 'tec-p1'], ['tec-b9', 'tec-p2'], ['tec-b9', 'tec-p3'], ['tec-b9', 'tec-p5'], ['tec-b9', 'tec-p6'], ['tec-b9', 'tec-p7'], ['tec-b9', 'tec-c2'], ['tec-b9', 'tec-c8'],
        ['tec-p3', 'tec-b4'], ['tec-p3', 'tec-c8'],
        // (the answer's kick a sixteenth before that bass, its two claps each a sixteenth after those stabs)
        ['tec-p8', 'tec-b9'], ['tec-p8', 'tec-c4'],
        ['tec-b2', 'tec-c4'], ['tec-b2', 'tec-c5'], ['tec-b2', 'tec-c6'], ['tec-b2', 'tec-c7'],
        ['tec-b3', 'tec-c6'],
        ['tec-b4', 'tec-c1'], ['tec-b4', 'tec-c4'], ['tec-b4', 'tec-c5'], ['tec-b4', 'tec-c6'], ['tec-b4', 'tec-c7'],
        ['tec-b5', 'tec-c2'], ['tec-b5', 'tec-c6'], ['tec-b5', 'tec-c8'],
        ['tec-b7', 'tec-c2'], ['tec-b7', 'tec-c6'], ['tec-b7', 'tec-c7'],
        ['tec-b8', 'tec-c2'], ['tec-b8', 'tec-c8'],
        // (the slow builder already has sixteen bars on the verse: an intro that sings it too would make them twenty-four)
        ['tec-i2', 'tec-p7'], // (a broken kick with no snare to set it against, for three bars)
        ['climb', 'tec-i3'], ['climb', 'tec-h29'],
        // (nor one that says the riff whole before the builder, or before the forms that keep it back. A riff that does not begin on the one
        // needs a floor to lean on, and a word and its answer would leave the clap alone)
        ['climb', 'tec-i8'], ['late', 'tec-i8'], ['echo', 'tec-i8'], ['echo', 'tec-i3'], ['tec-h4', 'tec-i8'], ['tec-h8', 'tec-i8'], ['tec-h10', 'tec-i8'], ['tec-h13', 'tec-i8'], ['tec-h14', 'tec-i8'],
        ['tec-h16', 'tec-i8'], ['tec-h17', 'tec-i8'], ['tec-h23', 'tec-i8'], ['tec-h24', 'tec-i8'], ['tec-h25', 'tec-i8'], ['tec-h29', 'tec-i8'], ['tec-h31', 'tec-i8'],
        // (a stab or a bass that falls in the cracks of the riff, a sixteenth late, bar after bar)
        ['tec-h1', 'tec-c1'], ['tec-h1', 'tec-c4'], ['tec-h1', 'tec-c7'],
        // (an arpeggio in the same cracks: half of its notes or more a sixteenth beside the riff, in its octave)
        ['tec-h1', 'tec-a2'], ['tec-h1', 'tec-a5'], ['tec-h1', 'tec-a7'], ['tec-h1', 'tec-a8'], ['tec-h2', 'tec-a3'], ['tec-h2', 'tec-a5'], ['tec-h3', 'tec-a4'], ['tec-h4', 'tec-a3'], ['tec-h7', 'tec-a2'],
        ['tec-h8', 'tec-a4'], ['tec-h12', 'tec-a1'], ['tec-h12', 'tec-a3'], ['tec-h12', 'tec-a4'], ['tec-h12', 'tec-a6'], ['tec-h14', 'tec-a1'], ['tec-h14', 'tec-a2'], ['tec-h14', 'tec-a3'],
        ['tec-h18', 'tec-a3'], ['tec-h21', 'tec-a1'], ['tec-h21', 'tec-a3'], ['tec-h21', 'tec-a4'], ['tec-h21', 'tec-a5'], ['tec-h21', 'tec-a6'],
        ['tec-h2', 'tec-c6'], ['tec-h2', 'tec-c8'], ['tec-h2', 'tec-b4'],
        ['tec-h3', 'tec-c6'], ['tec-h3', 'tec-c7'], ['tec-h3', 'tec-c8'],
        ['tec-h4', 'tec-c3'],
        ['tec-h6', 'tec-c4'], ['tec-h6', 'tec-c7'],
        ['tec-h7', 'tec-c4'], ['tec-h7', 'tec-c6'],
        ['tec-h8', 'tec-c6'], ['tec-h8', 'tec-c7'], ['tec-h8', 'tec-c8'],
        ['tec-h9', 'tec-c6'],
        ['tec-h17', 'tec-c4'], ['tec-h17', 'tec-c8'], ['tec-h17', 'tec-b2'], ['tec-h17', 'tec-b4'], ['tec-h17', 'tec-b7'],
        ['tec-h18', 'tec-c4'], ['tec-h18', 'tec-c6'],
        ['tec-h19', 'tec-c2'], ['tec-h19', 'tec-c7'], ['tec-h19', 'tec-c8'], ['tec-h19', 'tec-b4'],
        ['tec-h20', 'tec-c2'], ['tec-h20', 'tec-c7'], ['tec-h20', 'tec-c8'], ['tec-h20', 'tec-b4'],
        ['tec-h21', 'tec-c6'], ['tec-h21', 'tec-c8'], ['tec-h21', 'tec-b4'], ['tec-h21', 'tec-b8'],
        ['tec-h10', 'tec-c6'], ['tec-h10', 'tec-c8'], ['tec-h10', 'tec-b4'],
        ['tec-h12', 'tec-c7'],
        ['tec-h13', 'tec-c6'], ['tec-h13', 'tec-c8'], ['tec-h13', 'tec-b7'],
        ['tec-h14', 'tec-c4'], ['tec-h14', 'tec-c7'], ['tec-h14', 'tec-b9'],
        ['tec-h15', 'tec-c4'], ['tec-h15', 'tec-c7'], ['tec-h15', 'tec-c8'],
        ['tec-h16', 'tec-c4'], ['tec-h16', 'tec-c6'], ['tec-h16', 'tec-c7'], ['tec-h16', 'tec-b5'], ['tec-h16', 'tec-b9'],
        ['tec-h22', 'tec-c4'], ['tec-h22', 'tec-c6'], ['tec-h22', 'tec-c7'], ['tec-h22', 'tec-b5'],
        ['tec-h23', 'tec-c8'], ['tec-h23', 'tec-b4'],
        ['tec-h24', 'tec-c6'], ['tec-h24', 'tec-c8'], ['tec-h24', 'tec-b4'],
        ['tec-h30', 'tec-c1'], ['tec-h30', 'tec-c4'], ['tec-h31', 'tec-c4'], ['tec-h31', 'tec-c8'], ['tec-h32', 'tec-c4'], ['tec-h32', 'tec-c6'], ['tec-h32', 'tec-c7'],
        ['tec-h25', 'tec-c4'], ['tec-h25', 'tec-c6'], ['tec-h25', 'tec-b7'],
        ['tec-h26', 'tec-c4'], ['tec-h26', 'tec-c6'], ['tec-h26', 'tec-c7'], ['tec-h26', 'tec-b9'],
        ['tec-h27', 'tec-c8'], ['tec-h27', 'tec-b4'], ['tec-h27', 'tec-b7'],
        ['tec-h28', 'tec-c1'], ['tec-h28', 'tec-c7'],
        ['tec-h29', 'tec-c6'], ['tec-h29', 'tec-c8'], ['tec-h29', 'tec-b4'],
        // (an opening and a break that leave the line over the held chords alone need one that is over them)
        ['tec-a7', 'tec-i7'], ['tec-a7', 'tec-k1'],
        ['tec-a7', 'tec-h12'], ['tec-a7', 'tec-h14'], // (half its strokes a sixteenth beside the tune's)
    ],

    // the second riff: it runs where the lead has two notes a bar or fewer, and says little where it has more. Its `lift` is the
    // same words with a new ending, from the second drop on
    arps: [
        // threes that take three bars to come round
        { id: 'tec-a1', feel: ['acid', 'deep'], full: '1 . . 5 . . 1^ . . 5 . . 1 . . 5 | . . 1^ . . 5 . . 1 . . 5 . . 1^ . | . 5 . . 1 . . 5 . . 1^ . . 5 . .', thin: '. . . . . 5 . . . . . . . . 5 . | . . . . . . . 1^ . . . . 5 . . .',
          lift: '1 . . 5 . . 1^ . . 5 . . 3 . . 5 | . . 1^ . . 5 . . 3 . . 5 . . 1^ . | . 5 . . 1^ . . 5 . . 3 . . 1 . .' },
        // two far apart, and the pair comes back a beat early
        { id: 'tec-a2', feel: ['deep'], full: '. . . . . . 1 . . . 5! . . 1^ . . | . . . . . . 1^ . . 5 . . . . 1 . | . . . . . . 1 . . . 5! . . 1^ . . | . . . . . . 7 . . 5 . . . . 1 .', thin: '. . . . . . 1 . . . 5 . . . . . | . . . . 5 . . . . . . . 1^ . . .',
          lift: '. . . . . . 1 . . . 5! . . 1^ . 7 | . . . . . . 1^ . . 7 . . 5 . 1 . | . . . . . . 1 . . . 5! . . 1^ . 7 | . . . . . . 7 . . 5 . . 4 . 1 .' },
        // a sixteenth figure with holes
        { id: 'tec-a3', feel: ['acid'], full: '1 . 5 1^! . 5 . 1 . 5 1^! . 7 . 5 .', thin: '. . . . 5 . . . . . . . 1^ . . . | . . . . 5 . . 1^ . . . . . . 5 .',
          lift: '1 . 5 1^! . 5 . 1 . 5 1^! . 7 . 5 . | 1 . 5 1^! . 7 . 5 . 7 1^! . 5 . 7 1^' },
        // a pair on the first off, the octave on the second, and a low third to turn the bar
        { id: 'tec-a4', feel: ['dub', 'peak'], full: '. . 5! 5 . . 1^! . . . 5 . . . 3 . | . . 5! 5 . . 1^! . . 5 . . 1^ . 3 .', thin: '. . . . . 5 . . . . . 1^ . . 5 . | . . . . . 5 . . . . . 3 . . 5 .',
          lift: '. . 5! 5 . . 1^! . . . 5 . . 5 1^ . | . . 5! 5 . . 1^! . . 5 . . 3! . 1 .' },
        // two notes up, a different top each bar, and the same two late
        { id: 'tec-a5', feel: ['deep', 'acid'], full: '. . . . 1 . 5! . . . . . 1 . 5 . | . . . . 1 . 7! . . . . . 1 . 5 .', thin: '. . . . . . 5 . . . . . 1 . 5 . | . . . . . . 7 . . . . . . . 5 .',
          lift: '. . . . 1 . 5! . . . . . 1 . 7 . | . . . . 1 . 1^! . . . . . 5 . 7 .' },
        // a run of three into the beat
        { id: 'tec-a6', feel: ['deep', 'dub'], full: '. . . . . 1 3 5! . . . . . . 5 . | . . . . . 1 3 4! . . . . . 5 . 1', thin: '. . . . . 1 3 . . . . . . . 5 . | . . . . . . . 5 . . . . . . 1 .',
          lift: '. . . . . 1 3 5! . . . . . 3 5 1^! | . . . . . 1 3 5! . . . . . 3 . 1' },
        // the low one: a long fifth down among the stabs, leaning in after the kick, and a knock over it; one knock more every other bar, until they come down in threes
        { id: 'tec-a7', feel: ['dub', 'peak'],
          full: '. . 5_! - - - - . . 1 . . . . . . | . . 5_! - - - - . . 1 . . 5_ . . . | . . 5_! - - - - . . 1 . . . . . . | . . 5_! - - - - . . 3 . . 1 . 5_ .',
          thin: '. . 5_ - - . . . . . . . . . . . | . . 5_ - - . . . . . . . 1 . . . | . . 5_ - - . . . . . . . . . . . | . . 5_ - - . . . . . . . 3 . 1 .',
          lift: '. . 5_! - - - - . . 1 . . 3 . . . | . . 5_! - - - - . . 3 . . 1 . 5_ . | . . 5_! - - - - . . 1 . . 3 . . . | . . 1! - - - - . . 5 . . 3 . 1 .' },
        // a word of four thrown up early in the bar, and in the next the same word half a bar later, upside down: home at the end of it
        { id: 'tec-a8', feel: ['peak', 'acid'],
          full: '. . 1 . 3 3 . 5! - - . . . . . . | . . . . . . . . . . 5 . 3 3 . 1! | . . 1 . 3 3 . 5! - - . . . . . . | . . . . . . 5 . . . 5 . 3 3 . 1!',
          thin: '. . 1 . . . 3 . . . . . . . . . | . . . . . . . . . . 5 . . . 3 . | . . 1 . . . 5 . . . . . . . . . | . . . . . . . . . . 5 . . . 1 .',
          lift: '. . 1 . 3 3 . 5! - - . . . . 3 . | . . . . . . . . . . 5 . 3 3 . 1! | . . 3 . 5 5 . 7! - - . . . . 5 . | . . 7 . 5 5 . 3! - - 5 . 3 3 . 1!' },
    ],

    intros: [
        // the kick, the stab closed right down, then hats and bass
        { id: 'tec-i1', enter: { kick: 0, chords: 0, hat: 1, bass: 2, perc: 3 }, chords: 'chorus', bass: 'verse', open: ['chords'], from: .3 },
        // the bass figure alone with the tick, then the floor under it
        { id: 'tec-i2', mark: true, enter: { bass: 0, hat: 0, kick: 2, chords: 2, perc: 3 }, bass: 'chorus', chords: 'verse', open: ['bass'], from: .5 },
        // hats and stabs with no floor under them, until the third bar
        { id: 'tec-i5', mark: true, enter: { chords: 0, hat: 0, perc: 1, kick: 2, bass: 2 }, chords: 'chorus', bass: 'verse', drums: 'verse', open: ['chords'], from: .35 },
        // part of the riff, far away and coming nearer (lead: the line of the hook it says; the verse after it says the next)
        { id: 'tec-i3', mark: true, lead: 'verse', enter: { lead: 0, kick: 0, hat: 1, bass: 2, perc: 3 }, bass: 'verse', open: ['lead'], from: .3 },
        // the second riff and the tick, the kick under it halfway, and the bass a bar later
        { id: 'tec-i4', mark: true, enter: { arp: 0, hat: 0, perc: 1, kick: 2, bass: 3 }, bass: 'verse', open: ['arp'], from: .4 },
        // (three that begin with what none of those do: no pitch, no stroke, no floor)
        // the tops of the kit alone, clap and all, and in the third bar the floor and the bass together
        { id: 'tec-i6', enter: { snare: 0, hat: 0, perc: 0, kick: 2, bass: 2, arp: 3 }, drums: 'chorus', bass: 'verse' },
        // no drum at all: one long chord over one long low note, the small line high above it from the second bar, and a tick at the end
        { id: 'tec-i7', enter: { bass: 0, chords: 0, arp: 1, hat: 3 }, bass: 'hold', chords: 'hold', open: ['chords', 'arp'], from: .5 },
        // the whole riff, near and dry, with nothing but the clap; two bars on the bass walks in under it
        { id: 'tec-i8', enter: { lead: 0, snare: 0, bass: 2, perc: 2, hat: 3 }, drums: 'chorus', bass: 'verse' },
    ],

    // into a chorus (the pocket's own fill; the floor gone, hats and one clap; the bass and the small line go on alone; everybody strikes the one and the last beat; the clap doubles while the floor runs on; stabs and bass in threes)
    // (each leaves somebody playing in a section that has no chords, or no bass: a break of bass and hats, or of held chords)
    ways: [
        { id: 'fill' },
        { id: 'air', drums: { snare: '............X...', hat: '..x...x...x...x.' }, pull: { bass: 0, chords: 0, arp: 16 } },
        { id: 'bass', drums: { hat: 'x...x...x.......', snare: '..............xX' }, pull: { bass: 16, chords: 0, arp: 16 } },
        { id: 'strike', stop: true, drums: { kick: 'X...............', snare: '............X.xX', perc: 'X...............' }, bass: '1! - . . . . . . . . . . . . . .', chords: 'X...............', pull: { bass: 2, chords: 2, arp: 2 } },
        { id: 'double', keep: true, drums: { snare: '....X...X.X.X.XX' }, pull: { bass: 8, chords: 0, arp: 16 } },
        { id: 'threes', keep: true, playing: true, drums: { kick: 'X..X..X..X..X...', snare: '............X..x' }, bass: '1! . . 1 . . 1 . . 1 . . 1! . . .', chords: 'X..X..X..X..X...', pull: { bass: 16, chords: 16, arp: 0 } },
    ],

    breaks: [
        // the chords held, the small line over them
        { id: 'tec-k1', chords: 'hold', arp: true },
        // the riff comes back to mind over the held chords
        { id: 'tec-k2', chords: 'hold', lead: true, arp: true, drums: ['hat'] },
        // the hats never stop
        { id: 'tec-k3', chords: 'verse', arp: true, lead: true, drums: ['hat'] },
        // no chords at all: the bass keeps its riff with the hats and the small line, and only the floor is gone
        { id: 'tec-k4', chords: 'none', bass: 'chorus', arp: true, drums: ['hat'], beat: 'verse' },
        // everybody strikes the one, and the small line has the rest of the bar; halfway the chords are left to ring
        { id: 'tec-k5', chords: 'stop', opens: true, bass: 'stop', arp: true, lead: true, drums: ['hat'], beat: 'verse' },
    ],

    // a drop names the arp for the riffs that leave it room (under a busy one it plays its thin line). A filter starts where
    // the section before left it. Only `final` plays the lifts.
    // The second drop is never the first again: the riff's `again` from halfway, the loop's `last` chords, and in the forms whose first drop
    // had everybody from its first bar one part that waits or changes its hands
    forms: [
        // the slow builder: a part every four or eight bars, a break in the middle, and the floor taken away twice
        { id: 'climb', sections: [
            ['intro', 4],
            ['groove', 4, { with: 'kick hat perc bass lead arp', filter: { lead: [.35, .7], bass: [.75, 1], arp: [.3, .5] } }],
            ['groove', 4, { with: 'kick snare hat perc bass lead chords', filter: { lead: [.7, 1], chords: [.35, .7] } }],
            ['build', 4, { with: 'hat bass lead chords fill', play: 'chorus', filter: { bass: [1, .5], chords: [.7, 1], lead: [1, .6] } }],
            ['drop', 8, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', enter: { perc: 4 }, filter: { arp: [.5, .7] } }],
            ['groove', 4, { with: 'kick hat perc bass lead chords arp', play: 'chorus', enter: { hat: 2 }, exit: { lead: 2 }, filter: { lead: [.8, .4], arp: [.7, 1], chords: [1, .55] } }],
            ['break', 8],
            ['drop', 8, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', over: 'last' }],
            ['build', 4, { with: 'snare hat lead bass arp fill', play: 'chorus', filter: { lead: [1, .5], bass: [.45, 1] } }],
            ['final', 8, { with: 'kick snare hat perc bass lead chords arp second', play: 'lift', filter: { arp: [.6, .8] } }]] },
        // it starts on part of the riff, says a little more of it with the kick, and all of it only in the drop; the break waits two bars on
        // chords of its own, and then has words of its own
        { id: 'riff', sections: [
            ['intro', 4, { with: 'lead hat bass arp', mark: true, arpUnder: 0, filter: { lead: [.35, .7], bass: [.35, .7], arp: [.35, .6] }, pull: false }],
            ['groove', 4, { with: 'kick hat perc bass lead arp', enter: { perc: 2 }, filter: { lead: [.7, 1], bass: [.7, 1], arp: [.6, .8] } }],
            ['groove', 4, { with: 'kick snare hat perc bass chords arp', enter: { arp: 2 }, filter: { chords: [.4, 1], arp: [.4, .6] } }],
            ['drop', 8, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', enter: { perc: 4 }, filter: { arp: [.6, .8] } }],
            ['break', 8, { with: 'lead chords hat arp fill', chords: 'hold', over: 'break', tune: 'away', enter: { lead: 2, hat: 4 }, filter: { lead: [.35, 1], chords: [.4, 1], arp: [.4, .8] } }],
            ['drop', 8, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', over: 'last', filter: { arp: [.8, 1] } }],
            ['groove', 4, { with: 'kick snare hat perc bass chords arp', play: 'chorus', exit: { snare: 2 }, filter: { bass: [1, .55], chords: [1, .4], arp: [1, .5] } }],
            ['build', 4, { with: 'snare hat bass lead chords fill', play: 'chorus', chords: 'hold', enter: { snare: 2 }, filter: { bass: [.55, 1], lead: [.45, 1], chords: [.4, 1] } }],
            ['final', 8, { with: 'kick snare hat perc bass lead chords arp second', play: 'lift', filter: { arp: [.6, .8] } }]] },
        // two breaks: four bars on the bass alone, and later eight where the riff and the bass come back one by one, after four on a bare kick under far chords; the drop
        // after them keeps its clap until the riff turns
        { id: 'twice', sections: [
            ['intro', 4],
            ['groove', 8, { with: 'kick snare hat perc bass lead chords arp', enter: { snare: 4, chords: 4 }, filter: { lead: [.45, .85], chords: [.25, .5], arp: [.4, .6] } }],
            ['break', 4, { with: 'bass hat arp fill', play: 'chorus', filter: { bass: [.4, .9], arp: [.6, .7] } }],
            ['drop', 8, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', filter: { arp: [.7, .8] } }],
            ['groove', 4, { with: 'kick hat perc bass lead arp', play: 'chorus', enter: { perc: 2 }, filter: { lead: [.8, .35], arp: [.8, 1], bass: [1, .7] } }],
            ['groove', 4, { with: 'kick hat perc bass chords arp', play: 'chorus', chords: 'hold', exit: { bass: 3 }, filter: { chords: [.35, .6], arp: [1, .5], bass: [.7, .4] } }],
            ['break', 8, { with: 'chords lead bass hat fill', play: 'chorus', over: 'break', tune: 'away', enter: { hat: 2, bass: 4 }, filter: { chords: [.6, 1], lead: [.3, 1], bass: [.4, 1] } }],
            ['drop', 8, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', over: 'last', enter: { snare: 4 }, filter: { arp: [.7, 1] } }],
            ['final', 8, { with: 'kick snare hat perc bass lead chords arp second', play: 'lift', filter: { arp: [.6, .8] } }]] },
        // the whole band inside eight seconds, then stripped to bass and drums and built again from there; the second drop leaves the riff's
        // place to the small line for two bars, and then the riff walks in, already turned
        { id: 'strip', sections: [
            ['intro', 4, { with: 'kick hat perc bass arp fill', play: 'chorus', enter: { perc: 2 }, filter: { bass: [.45, 1], arp: [.3, .6] } }],
            ['drop', 8, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', filter: { arp: [.6, .8] } }],
            ['groove', 4, { with: 'kick hat perc bass lead arp', play: 'chorus', enter: { arp: 2 }, exit: { lead: 2 }, filter: { bass: [1, .7], arp: [.4, .7], lead: [.8, .5] } }],
            ['groove', 4, { with: 'kick snare hat perc bass lead chords', filter: { bass: [.7, 1], lead: [.4, .9], chords: [.4, .8] } }],
            ['break', 8],
            ['drop', 4, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', over: 'last', filter: { arp: [.7, 1] } }],
            ['drop', 4, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', over: 'close', tune: 'again' }],
            ['groove', 4, { with: 'hat perc lead bass fill', play: 'chorus', filter: { lead: [1, .4], bass: [1, .6] } }],
            ['final', 8, { with: 'kick snare hat perc bass lead chords arp second', play: 'lift', filter: { arp: [.6, .8] } }]] },
        // led by the stabs: the riff is heard far behind them before it is let in;
        // in the second drop they are held, slabs under everything, and in the last they strike again
        { id: 'echo', sections: [
            ['intro', 4],
            ['groove', 4, { with: 'kick hat bass chords lead', filter: { chords: [.65, .5], bass: [.6, 1], lead: [.25, .45] } }],
            ['groove', 4, { with: 'kick snare hat perc bass chords arp', play: 'chorus', enter: { snare: 2 }, filter: { chords: [.5, 1], arp: [.35, .6] } }],
            ['break', 4, { with: 'chords lead arp fill', play: 'chorus', chords: 'hold', filter: { chords: [.4, .9], lead: [.45, 1], arp: [.6, .4] } }],
            ['drop', 8, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', filter: { arp: [.4, .7] } }],
            ['groove', 4, { with: 'kick hat perc bass lead chords arp', enter: { arp: 2 }, exit: { lead: 2 }, filter: { lead: [.8, .4], arp: [.7, .5], chords: [.5, .9] } }],
            ['break', 8],
            ['drop', 8, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', over: 'last', chords: 'hold', filter: { chords: [.5, 1], arp: [.7, 1] } }],
            ['final', 8, { with: 'kick snare hat perc bass lead chords arp second', play: 'lift', filter: { arp: [.6, .8] } }]] },
        // the short one: one climb, one break
        { id: 'quick', sections: [
            ['intro', 4],
            ['groove', 8, { with: 'kick snare hat perc bass lead arp', enter: { snare: 4 }, filter: { lead: [.8, 1], bass: [.6, 1], arp: [.4, .6] } }],
            ['drop', 8, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', enter: { perc: 4 }, filter: { arp: [.6, .8] } }],
            ['groove', 4, { with: 'kick hat perc bass lead arp', play: 'chorus', enter: { perc: 2 }, exit: { lead: 2 }, filter: { lead: [.8, .4], arp: [.8, .6], bass: [1, .7] } }],
            ['break', 8],
            ['drop', 8, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', over: 'last', filter: { arp: [.7, 1] } }],
            ['final', 8, { with: 'kick snare hat perc bass lead chords arp second', play: 'lift', filter: { arp: [.6, .8] } }]] },
        // the riff kept back: the floor and the small line first, the riff only far off behind them, then the riff in the hole, over one chord far away, and only then with everybody under it
        { id: 'late', sections: [
            ['intro', 4],
            ['groove', 4, { with: 'kick snare hat perc bass lead arp', enter: { snare: 2 }, filter: { bass: [.6, 1], arp: [.4, .7], lead: [.3, .4] } }],
            ['break', 4, { with: 'lead chords hat fill', play: 'chorus', chords: 'hold', filter: { lead: [.35, .9], chords: [.3, .6] } }],
            ['drop', 8, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', enter: { perc: 4 }, filter: { arp: [.5, .7] } }],
            ['groove', 4, { with: 'kick hat perc bass lead chords arp', enter: { chords: 2 }, exit: { lead: 2 }, filter: { lead: [.8, .4], chords: [.4, .8], arp: [.7, .5] } }],
            ['break', 8],
            ['drop', 8, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', over: 'last', filter: { arp: [.7, 1] } }],
            ['final', 8, { with: 'kick snare hat perc bass lead chords arp second', play: 'lift', filter: { arp: [.6, .8] } }]] },
        // question and answer: the drop comes in halves, with four bars of bass between them
        { id: 'halves', sections: [
            ['intro', 4],
            ['groove', 8, { with: 'kick snare hat perc bass lead chords', enter: { perc: 2, snare: 4, chords: 4 }, filter: { lead: [.4, .9], chords: [.4, .8] } }],
            ['drop', 8, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', filter: { arp: [.5, .7] } }],
            ['break', 4, { with: 'bass hat perc arp fill', play: 'chorus', filter: { bass: [1, .6], arp: [.7, .5] } }],
            ['drop', 8, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', over: 'last', filter: { arp: [.7, .8] } }],
            ['groove', 4, { with: 'kick snare hat perc bass lead chords arp', enter: { arp: 2 }, filter: { lead: [.9, .4], chords: [1, .5], arp: [.6, .8] } }],
            ['break', 8],
            ['drop', 8, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', over: 'last', filter: { arp: [.8, 1] } }],
            ['final', 8, { with: 'kick snare hat perc bass lead chords arp second', play: 'lift', filter: { arp: [.6, .8] } }]] },
    ],

    palettes: [
        // hard and dry
        { name: 'Concrete Room', eq: [.5, -1.5, -2],
          kick:   { type: 'punchkick', level: 0.53, knobs: [.5, .35, .75], vol: 1 },
          snare:  { type: 'clap', level: 2.01, knobs: [.55, .32, .5], reverb: .06, pan: .05, vol: .8 },
          hat:    { type: 'ahat', level: 5.49, knobs: [.04, .5, .5], pan: .22, chokeGroup: 1, vary: { vel: .2, time: 0, drop: 0 }, vol: .5 },
          perc:   { type: 'ahat', level: 2.5, knobs: [.6, .46, .55], pan: -.18, chokeGroup: 1, vol: .55 },
          bass:   { type: 'sbass', level: 1.28, knobs: [.6, .3, .15], pump: .4, pumpMode: 'kick', cutoff: .64, move: [{ param: 'cutoff', shape: 'tri', bars: 8, depth: .06, phase: 0 }], vol: .95 },
          lead:   { type: 'slead', level: 2.23, knobs: [0.52, .04, .25], hp: .25, cutoff: .8, ensemble: .5, echo: .2, reverb: .12, pump: .25, pumpMode: 'kick', move: [{ param: 'cutoff', shape: 'tri', bars: 16, depth: .06, phase: 0 }], vol: .85 },
          chords: { type: 'brass', level: 0.91, knobs: [.4, .02, .4], hp: .34, chorus: .3, echo: .24, reverb: .16, pump: .4, pumpMode: 'kick', vol: .85 },
          arp:    { type: 'slead', level: 3.95, knobs: [.2, 0, .1], hp: .36, cutoff: .8, echo: .3, reverb: .15, pan: .3, vol: .5 },
          second: { type: 'slead', level: 3.123, knobs: [.35, .03, .2], hp: .32, chorus: .3, echo: .25, reverb: .25, pump: .4, pumpMode: 'kick', pan: -.28, vol: .6 } },
        // the long echo
        { name: 'Dub Chamber', eq: [1, -2, -2], master: { echoFeedback: .56, echoTone: .34, reverbSize: .74 },
          kick:   { type: 'akick', level: 0.74, knobs: [.55, .55, .3], vol: 1 },
          snare:  { type: 'clap', level: 2.32, knobs: [.4, .4, .45], reverb: .07, vol: .75 },
          hat:    { type: 'ahat', level: 5.63, knobs: [.05, .4, .4], pan: .22, chokeGroup: 1, vary: { vel: .25, time: 0, drop: 0 }, vol: .45 },
          perc:   { type: 'woodtom', level: 0.85, knobs: [.55, .22, .5], pan: -.25, reverb: .25, echo: .25, vol: .55 },
          bass:   { type: 'sub', level: 0.72, knobs: [.45, .3, .3], pump: .4, pumpMode: 'kick', vol: .95 },
          lead:   { type: 'fmpiano', level: 1.18, knobs: [0.25, .35, .3], hp: .28, cutoff: .47, echo: .46, reverb: .34, vol: .7 },
          chords: { type: 'keys', level: 0.61, knobs: [.5, .2, .25], peak: .1, hp: .33, chorus: .4, echo: .6, reverb: .4, pump: .45, pumpMode: 'kick', move: [{ param: 'cutoff', shape: 'drift', bars: 8, depth: .08, phase: 0 }, { param: 'pan', shape: 'sine', bars: 4, depth: .25, phase: 0 }], vol: .8 },
          arp:    { type: 'vibes', level: 0.6, knobs: [.4, .4, .4], hp: .38, echo: .5, reverb: .4, pan: .3, vol: .42 },
          second: { type: 'spad', level: 8.14, knobs: [.4, .03, .4], hp: .32, cutoff: .8, chorus: .5, echo: .4, reverb: .36, pan: -.25, vol: .6 } },
        // the wet filter: everything that can move does
        { name: 'Acid Cellar', eq: [.5, -1.5, -2],
          kick:   { type: 'punchkick', level: 0.54, knobs: [.55, .45, .6], vol: 1 },
          snare:  { type: 'punchsnare', level: 1.81, knobs: [.5, .45, .25], reverb: .07, vol: .75 },
          hat:    { type: 'ahat', level: 5.78, knobs: [.03, .5, .55], pan: .22, chokeGroup: 1, vary: { vel: .2, time: 0, drop: 0 }, vol: .5 },
          perc:   { type: 'ahat', level: 2.49, knobs: [.55, .45, .5], pan: -.18, chokeGroup: 1, vol: .55 },
          bass:   { type: 'sbass', level: 1.26, knobs: [.75, .6, .15], pump: .35, pumpMode: 'kick', cutoff: .58, move: [{ param: 'cutoff', shape: 'tri', bars: 8, depth: .1, phase: .25 }], vol: .95 },
          lead:   { type: 'slead', level: 2.53, knobs: [0.42, 0, .1], hp: .2, glide: .35, grit: .3, echo: .28, reverb: .12, move: [{ param: 'cutoff', shape: 'tri', bars: 8, depth: .12, phase: 0 }], vol: .85 },
          chords: { type: 'spad', level: 3.85, knobs: [.5, .02, .4], hp: .34, chorus: .4, echo: .34, reverb: .25, pump: .45, pumpMode: 'kick', vol: .9 },
          arp:    { type: 'marimba', level: 1.41, knobs: [.4, .35, .4], hp: .36, cutoff: .6, echo: .34, reverb: .25, pan: .3, vol: .42 },
          second: { type: 'fmpiano', level: 1.09, knobs: [0.35, .4, .2], hp: .32, chorus: .3, echo: .3, reverb: .24, pan: -.28, vol: .6 } },
        // low lights: a growl under electric chords
        { name: 'Night Depot', eq: [.5, -2, -2], master: { reverbSize: .62, echoFeedback: .42 },
          kick:   { type: 'punchkick', level: 0.55, knobs: [.35, .6, .45], vol: 1 },
          snare:  { type: 'clap', level: 2.18, knobs: [.45, .38, .5], reverb: .08, vol: .75 },
          hat:    { type: 'shaker', level: 3.05, knobs: [.3, .4, .5], pan: .22, vary: { vel: .25, time: 0, drop: 0 }, vol: .5 },
          perc:   { type: 'ahat', level: 2.61, knobs: [.55, .4, .45], pan: -.18, vol: .5 },
          bass:   { type: 'reese', level: 1.39, knobs: [.35, .4, .3], pump: .45, pumpMode: 'kick', cutoff: .58, move: [{ param: 'cutoff', shape: 'drift', bars: 16, depth: .06, phase: 0 }], vol: .95 },
          lead:   { type: 'brass', level: 2.22, knobs: [0.12, .06, .3], hp: .28, cutoff: 0.6, chorus: .3, echo: .36, reverb: .3, vol: .8 },
          chords: { type: 'fmpiano', level: 0.439, knobs: [0.28, .3, .4], hp: .33, chorus: .35, echo: .4, reverb: .32, pump: .45, pumpMode: 'kick', vol: .85 },
          arp:    { type: 'vibes', level: 0.6, knobs: [.35, .35, .3], hp: .38, cutoff: .6, echo: .42, reverb: .38, pan: .3, vol: .42 },
          second: { type: 'keys', level: .75, knobs: [.3, .4, .3], hp: .32, cutoff: .8, chorus: .4, echo: .3, reverb: .34, pan: -.25, vol: .6 } },
        // the first Techno here: its kit, its bass, its lead in stereo
        { name: 'First Machine', eq: [.5, -1.5, -2],
          kick:   { type: 'punchkick', level: 0.55, knobs: [.5, .5, .55], vol: 1 },
          snare:  { type: 'punchsnare', level: 1.64, knobs: [.5, .5, .4], reverb: .06, vol: .78 },
          hat:    { type: 'ahat', level: 5.3, knobs: [.05, .5, .5], pan: .3, chokeGroup: 1, vary: { vel: .2, time: 0, drop: 0 }, vol: .5 },
          perc:   { type: 'ahat', level: 2.45, knobs: [.62, .46, .55], pan: -.2, chokeGroup: 1, vol: .55 },
          bass:   { type: 'sbass', level: 1.27, knobs: [.65, .2, .22], pump: .5, pumpMode: 'kick', cutoff: .64, move: [{ param: 'cutoff', shape: 'sine', bars: 16, depth: .08, phase: 0 }], vol: .95 },
          lead:   { type: 'slead', level: 2.65, knobs: [.5, .12, 0], hp: .24, cutoff: .6, ensemble: .65, echo: .4, reverb: .16, pump: .4, pumpMode: 'kick', vol: .85 },
          chords: { type: 'keys', level: 0.551, knobs: [.45, .22, .4], hp: .34, chorus: .3, echo: .36, reverb: .32, pump: .4, pumpMode: 'kick', move: [{ param: 'pan', shape: 'sine', bars: 4, depth: .3, phase: 0 }], vol: .8 },
          arp:    { type: 'slead', level: 6.152, knobs: [0, .06, 0], hp: .36, echo: .4, reverb: .2, pan: .35, vol: .5 },
          second: { type: 'fmpiano', level: 1, knobs: [.15, .4, .2], hp: .3, chorus: .3, echo: .3, reverb: .22, pump: .4, pumpMode: 'kick', pan: -.3, vol: .6 } },
        // the hardest kick, saw stabs, and small drums in place of the open hat
        { name: 'Steel Tunnel', eq: [.5, -1.5, -2], master: { drive: .48, reverbSize: .66 },
          kick:   { type: 'punchkick', level: 0.52, knobs: [.6, .3, .85], vol: 1 },
          snare:  { type: 'clap', level: 2.02, knobs: [.6, .36, .6], reverb: .07, vol: .8 },
          hat:    { type: 'ahat', level: 5.7, knobs: [.08, .48, .6], pan: .22, chokeGroup: 1, vary: { vel: .2, time: 0, drop: 0 }, vol: .5 },
          perc:   { type: 'tom', level: 0.36, knobs: [.6, .16, .35], hp: .2, pan: -.22, reverb: .16, echo: .1, vol: .55 },
          bass:   { type: 'reese', level: 1.25, knobs: [.25, .5, .5], pump: .45, pumpMode: 'kick', cutoff: .62, move: [{ param: 'cutoff', shape: 'tri', bars: 16, depth: .07, phase: .5 }], vol: .95 },
          lead:   { type: 'brass', level: 1.87, knobs: [0.14, 0, .25], hp: .28, cutoff: 0.65, echo: .26, reverb: .16, pump: .3, pumpMode: 'kick', move: [{ param: 'cutoff', shape: 'sine', bars: 8, depth: .05, phase: 0 }], vol: .8 },
          chords: { type: 'slead', level: 1.49, knobs: [0.54, .02, .5], hp: .34, cutoff: .76, ensemble: .4, echo: .3, reverb: .22, pump: .45, pumpMode: 'kick', vol: .8 },
          arp:    { type: 'fmpiano', level: 0.985, knobs: [.4, .2, .2], hp: .38, echo: .4, reverb: .25, pan: .3, vol: .45 },
          second: { type: 'spad', level: 6.999, knobs: [.5, .02, .4], hp: .32, chorus: .4, echo: .22, reverb: .3, pump: .4, pumpMode: 'kick', pan: -.25, vol: .6 } },
        // the empty platform: vibes over a slow pad, a wooden tick
        { name: 'Empty Platform', eq: [.5, -2, -2], master: { reverbSize: .66, echoFeedback: .44 },
          kick:   { type: 'punchkick', level: 0.55, knobs: [.4, .5, .5], vol: 1 },
          snare:  { type: 'clap', level: 2.2, knobs: [.42, .38, .48], reverb: .08, vol: .75 },
          hat:    { type: 'ahat', level: 5.5, knobs: [.04, .45, .45], pan: .22, chokeGroup: 1, vary: { vel: .25, time: 0, drop: 0 }, vol: .47 },
          perc:   { type: 'woodtom', level: 0.85, knobs: [.5, .24, .5], pan: -.25, reverb: .22, echo: .2, vol: .55 },
          bass:   { type: 'sbass', level: 1.28, knobs: [.5, .28, .15], pump: .42, pumpMode: 'kick', cutoff: .58, move: [{ param: 'cutoff', shape: 'tri', bars: 16, depth: .06, phase: .25 }], vol: .95 },
          lead:   { type: 'vibes', level: 0.7, knobs: [.45, .4, .35], hp: .28, cutoff: .6, echo: .42, reverb: .32, vol: .8 },
          chords: { type: 'spad', level: 4.41, knobs: [.42, .02, .4], hp: .34, cutoff: .72, chorus: .5, echo: .4, reverb: .3, pump: .45, pumpMode: 'kick', vol: .85 },
          arp:    { type: 'marimba', level: 1.27, knobs: [.4, .35, .4], hp: .36, cutoff: .56, echo: .38, reverb: .3, pan: .3, vol: .42 },
          second: { type: 'keys', level: 0.94, knobs: [.28, .4, .3], hp: .32, cutoff: .8, chorus: .4, echo: .3, reverb: .34, pan: -.25, vol: .6 } },
    ],
};
}
