'use strict';

// Jazz-hop's layers (run 17; the format is in studio.js). A crisp dry boom-bap, an upright bass that walks from chord to
// chord, ii-V harmony, and a tune that asks for two bars and is answered: by its own second phrase, or by the piano, the
// vibes or the marimba in the gap it leaves.
studioLibrary.jazzhop =
{
    bpm: [85, 98], swing: [.1, .17],
    registers: { chords: [-6, 11, 1], arp: [5, 21], bass: [-29, -9], lead: [8, 24, 15], second: [1, 17] },
    // (the bass walks into a chorus: the hand lifts and leaves it alone, or with the reply. Only the way called one stops it with the rest)
    home: { minor: 'i7', major: 'Imaj9' }, touch: .1, peakName: 'chorus', verseCutoff: .88,
    finalBare: 2, bareSung: true, inPlace: true, verseSoon: true, finalArp: .7, finalAnswers: true, replies: true, verseSoft: .9, grooveShare: 0,
    // (an opening on the tune wants a tune, and one that has not just been a chorus)
    avoid: [['held', 'jaz-k4'], ['jaz-k2', 'jaz-a5'], /* (a break that gives the reply the floor wants one that says more than two notes a bar) */ ['jaz-b1a', 'jaz-c3'], ['jaz-i4', 'hookfirst'], ['jaz-i4', 'jaz-h3b'], ['jaz-i4', 'jaz-h3g'], ['jaz-i4', 'jaz-h5g'], ['jaz-i4', 'jaz-h7g'], ['jaz-i4', 'jaz-h8a'], ['jaz-i4', 'jaz-h4a'],
        ['jaz-i8', 'hookfirst'], ['jaz-i8', 'jaz-h3g'], ['jaz-i8', 'jaz-h5g'], ['jaz-i8', 'jaz-h7g'],
        // (nor chops on the snare against a bass in threes)
        ['jaz-c2', 'jaz-b3c'], ['jaz-c2', 'jaz-b7c'], ['jaz-c2', 'jaz-b8c'], ['jaz-c2', 'jaz-b10c'], ['jaz-c2', 'jaz-b11c'], ['jaz-c8', 'jaz-b5c'], ['jaz-c8', 'jaz-b8c'], ['jaz-c8', 'jaz-b11c'],
        // (a walk in quarters under a kick in threes stumbles)
        ['jaz-p2', 'jaz-b1a'], ['jaz-p2', 'jaz-b2a'], ['jaz-p2', 'jaz-b3a'], ['jaz-p2', 'jaz-b4a'], ['jaz-p2', 'jaz-b5a'], ['jaz-p2', 'jaz-b6a'], ['jaz-p2', 'jaz-b7a'], ['jaz-p2', 'jaz-b8a'], ['jaz-p2', 'jaz-b9a'], ['jaz-p2', 'jaz-b10a'], ['jaz-p2', 'jaz-b11a'],
        // (so does a bass in threes over a kick on all four, or over one that answers it on the and of one)
        ['jaz-p6', 'jaz-b1c'], ['jaz-p6', 'jaz-b5c'], ['jaz-p6', 'jaz-b7c'], ['jaz-p6', 'jaz-b10c'], ['jaz-p6', 'jaz-b11c'],
        ['jaz-p8', 'jaz-b1c'], ['jaz-p8', 'jaz-b3c'], ['jaz-p8', 'jaz-b7c'], ['jaz-p8', 'jaz-b8c'], ['jaz-p8', 'jaz-b10c'], ['jaz-p8', 'jaz-b11c']],
    master: { drive: .26, echoSteps: 3, echoFeedback: .2, echoTone: .5, reverbSize: .3, reverbDamp: .5, reverbCut: .4, tone: .72, wobble: 0, loudness: -1, glue: .45 },

    // The feels: stroll and bright are the daylight ones, blue and late the evening. A bass that walks is written for one
    // loop's first four chords, so each loop has a tag of its own (w1 to w11) that only its basses share (over the loop's answer,
    // its other four, the engine turns the walk's last steps to the roots that come there); and its keys are those where
    // the walk lies in one piece on the instrument, no octave broken on the way to a root.
    // top: what the hand's highest finger sings. chorus: where a chorus goes, away from the verse's home; its second chord takes the tune's second bar over
    // the loop's own second chord as well, since an ending says those two bars there
    loops: [
        // the turnaround, a chord a bar; the top falls by semitones, and goes on falling through the answer: home turns blue, up to the
        // fourth, which goes minor before the dominant
        { id: 'jaz-l1', mode: 'major', feel: ['stroll', 'bright', 'w1'], keys: [-5, -4, -3], chords: ['Imaj9', 'VI7', 'ii7', 'V9', 'Imaj9', 'I9', 'IV6+iv6', 'V9'], top: '2 1# 1 7 7 7b 6 6', verse2Top: '5 5 6 7 7 7b 1 2',
          break: ['vi7', 'II9', 'ii7', 'V9sus4'], breakTop: '6 1 2 1',
          chorus: ['IVmaj9', 'iii7', 'vi7', 'ii7+V9', 'IVmaj9', 'iv6', 'iii7+VI7', 'ii7+V9'], chorusTop: '1 7 6 6 1 1 7 6',
          last: ['Imaj9', 'VI7', 'ii7', 'V9', 'iii7', 'VI7', 'ii7', 'V9'], lastTop: '2 1# 1 7 2 1# 1 7' },
        // two bars of turning, two of standing still; the last chorus stands home first, then takes the long way round
        { id: 'jaz-l2', mode: 'major', feel: ['bright', 'w2'], keys: [-5, -4, -3], chords: ['iii7+VI7', 'ii7+V7', 'Imaj9', 'vi7'], top: '2 1 7 1', verse2Top: '5 6 7 1',
          break: ['VI7', 'iii7', 'IVmaj9', 'iv6'], breakTop: '1# 2 1 1',
          chorus: ['vi7', 'II9', 'IVmaj9', 'iii7', 'vi7', 'II9', 'ii7', 'V9sus4'], chorusTop: '1 6 6 7 1 1 2 1',
          last: ['iii7+VI7', 'ii7+V7', 'Imaj9', 'vi7', 'Imaj9', 'iv6+bVII9', 'iii7+VI7', 'ii7+V7'], lastTop: '2 1 7 1 2 1 7 6' },
        // the minor blues without its middle: two bars at home, then the dark dominant and the bright one. The answer comes
        // at the dominant from the lights either side of it; the last chorus has the middle
        { id: 'jaz-l3', mode: 'minor', feel: ['blue', 'w3'], keys: [-4, -3, -2], chords: ['i7', 'i11', 'VI7', 'V7', 'i7', 'VImaj9', 'bIImaj9', 'V7'], top: '5 5 5b 4 5 7 6 4', verse2Top: '5 7 1 7# 7 1 1 7#',
          break: ['iv7', 'VII9', 'VI7', 'V7'], breakTop: '6 6 5b 4',
          chorus: ['VImaj9', 'VII9', 'iv7', 'i7', 'VImaj9', 'IIImaj9', 'ii7b5', 'V7'], chorusTop: '5 6 6 5 7 7 6 4',
          last: ['i7', 'i11', 'VI7', 'V7', 'iv7', 'i7', 'V7', 'i7'], lastTop: '5 5 5b 4 6 5 4 5' },
        // a ii-V to the major and its answer, a ii-V to the minor; the second time the major is missed, and home leans on to the start
        { id: 'jaz-l4', mode: 'minor', feel: ['late', 'w4'], keys: [-3, -2, -1], chords: ['iv7+VII9', 'IIImaj9', 'ii7b5+V7', 'i7', 'iv7+VII9', 'v7', 'ii7b5+V7', 'i7+I7'], top: '1 7 6 5 1 5 6 7', verse2Top: '6 5 6 7 6 5 6 5',
          break: ['VImaj9', 'iv7', 'bIImaj9', 'V7'], breakTop: '7 6 6 4',
          last: ['iv7+VII9', 'IIImaj9+VImaj7', 'ii7b5+V7', 'i7', 'iv7+VII9', 'VImaj9', 'bIImaj9+V7', 'i7'], lastTop: '1 7 6 5 1 7 6 5' },
        // a ii-V-I a whole tone down, and a slide home by semitones; then up to the relative major and its third, and the same slide
        { id: 'jaz-l5', mode: 'dorian', feel: ['stroll', 'late', 'w5'], keys: [-3, -2, -1, 0], chords: ['i7', 'IV9', 'VIImaj9', 'ii7+bII7', 'i7', 'IIImaj9', 'v7', 'ii7+bII7'], top: '7 6 4 4 5 7 5 6', verse2Top: '5 6 6 1 1 7 7 1',
          break: ['bVImaj9', 'v7', 'IV9', 'bII7'], breakTop: '7 7 6 6b',
          chorus: ['IIImaj9', 'VIImaj9', 'v7', 'IV9', 'IIImaj9', 'VIImaj9', 'bVImaj9', 'ii7+bII7'], chorusTop: '7 6 5 5 7 6 5 4',
          last: ['i7', 'IV9', 'VIImaj9', 'ii7+bII7', 'bVImaj9', 'IV9', 'VIImaj9', 'ii7+bII7'], lastTop: '7 6 4 4 7 6 4 4' },
        // the back door: home by way of the borrowed minor
        { id: 'jaz-l6', mode: 'major', feel: ['late', 'w6'], keys: [-2, -1, 0], chords: ['ii7', 'iv7+bVII9', 'Imaj9', 'VI7'], top: '6 6b 5 5', verse2Top: '4 4 5 5',
          break: ['vi7', 'v7+I7', 'IVmaj9', 'VI7'], breakTop: '1 7b 6 5',
          chorus: ['vi7', 'iv6', 'IVmaj9', 'I6', 'vi7', 'II9', 'iii7', 'VI7'], chorusTop: '6 6b 5 5 6 6 5 5',
          last: ['ii7', 'iv7+bVII9', 'iii7', 'VI7', 'IVmaj9', 'V9', 'Imaj9', 'iv7+bVII9'], lastTop: '6 6b 5 5 5 6 7 1' },
        // the blues, four bars of it, with a turnaround; the second time its fourth is minor and it takes a chord more to get round
        { id: 'jaz-l7', mode: 'major', home: 'I9', feel: ['bright', 'blue', 'w7'], keys: [-4, -3, -2, -1], chords: ['I7', 'IV9', 'I7', 'ii7+V7', 'I7', 'iv7+bVII9', 'I7+VI7', 'ii7+V7'], top: '5 6 7b 6 5 6b 7b 6', verse2Top: '7b 1 7b 6 7b 6b 5 6',
          break: ['vi7', 'IV9', 'II9', 'V9sus4'], breakTop: '1 1 6 6',
          chorus: ['IVmaj9', 'II9', 'I6', 'VI7', 'IVmaj9', 'bVII9', 'iii7+VI7', 'ii7+V7'], chorusTop: '1 6 6 5 6 6b 5 6',
          last: ['I7', 'IV9', 'I7', 'ii7+V7', 'I7', 'IV9', 'iii7+VI7', 'ii7+V7'], lastTop: '5 6 7b 6 5 6 7 6' },
        // minor, down a third, and round through its own ii-V; then up a third, and the ii-V falls short of home
        { id: 'jaz-l8', mode: 'dorian', feel: ['blue', 'stroll', 'w8'], keys: [-4, -3, -2], chords: ['i7', 'bVImaj9', 'ii7+V7', 'i7+IV9', 'i7', 'IIImaj9', 'ii7+V7', 'bVImaj9+V7'], top: '5 7 6 7 7 2 1 7', verse2Top: '7 1 1 7 5 5 6 5',
          break: ['VIImaj9', 'bVImaj9', 'v7', 'ii7+V7'], breakTop: '6 7 7 1',
          chorus: ['v7', 'IV9', 'IIImaj9', 'bVImaj9', 'v7', 'IV9', 'ii7', 'V7'], chorusTop: '7 1 2 1 7 1 6 7#',
          last: ['i7', 'bVImaj9', 'ii7+V7', 'i7+IV9', 'v7', 'bVImaj9', 'ii7+V7', 'i7'], lastTop: '5 7 6 7 7 5 6 7' },
        // home, up a third, the fourth, and the fourth with the light gone out of it, over a line that falls by semitones; the second time
        // the way back is open. The last chorus goes round by the relative minor and its bright dominant
        { id: 'jaz-l9', mode: 'major', feel: ['stroll', 'late', 'w9'], keys: [-5, -4, -3, -2], chords: ['Imaj9', 'iii7', 'IVmaj9', 'iv6', 'Imaj9', 'iii7', 'ii7', 'V9sus4'], top: '7 7 6 6b 5 5 4 4', verse2Top: '5 7 1 1 7 7 1 1',
          break: ['vi7', 'iii7', 'ii7', 'V9sus4'], breakTop: '1 7 6 6',
          chorus: ['ii7', 'iii7', 'IVmaj9', 'V9sus4', 'vi7', 'iii7', 'ii7', 'V9'], chorusTop: '4 5 6 6 1 7 6 6',
          last: ['I6', 'iii7', 'IVmaj9', 'iv6', 'vi7', 'II9', 'ii7', 'V9'], lastTop: '1 7 6 6b 6 6 1 7' },
        // the whole way round by fourths, a chord a bar, home to home; the top falls, climbs to the leading tone and falls again. The chorus steps
        // down through the bright chords, the break down in steps to the dominant, and the last chorus has home in its last bar
        { id: 'jaz-l10', mode: 'minor', feel: ['late', 'blue', 'w10'], bpm: [85, 93], keys: [-3, -2], chords: ['i11', 'iv7', 'VII9', 'IIImaj9+VImaj9', 'ii7b5', 'V7', 'i7', 'ii7b5+V7'], top: '7 6 6 5 6 7# 7 6', verse2Top: '5 6 6 7 1 7# 1 1',
          break: ['VImaj9', 'v7', 'iv7', 'V7'], breakTop: '1 7 1 7#',
          chorus: ['VImaj9', 'iv7', 'IIImaj9', 'VII9', 'VImaj9', 'iv7', 'ii7b5', 'V7'], chorusTop: '5 6 5 6 7 1 1 7#',
          last: ['i11', 'iv7', 'VII9', 'IIImaj9', 'VImaj9', 'iv7', 'ii7b5+V7', 'i7'], lastTop: '7 6 6 5 5 6 1 7' },
        // up from home by steps, a chord to a stair, as far as the fifth and down again by the same steps; the top comes down while the bass goes up. The chorus
        // never touches home: a leap down and the stairs back up to where it began, then round to the dominant. The last chorus climbs the stairs once more and has home in its last bar
        { id: 'jaz-l11', mode: 'dorian', feel: ['stroll', 'bright', 'w11'], keys: [-5, -4, -3], chords: ['i7', 'ii7', 'IIImaj9', 'IV9', 'v7', 'IV9', 'IIImaj9', 'ii7+V7'], top: '7 6 5 5 7 6 5 4', verse2Top: '3 2 2 3 2 1 7 6',
          break: ['VIImaj9', 'IV9', 'bVImaj9', 'V7'], breakTop: '2 1 1 7#',
          chorus: ['bVImaj9', 'IIImaj9', 'IV9sus4', 'v7', 'bVImaj9', 'IIImaj9', 'ii7b5', 'V7'], chorusTop: '1 2 7 7 1 2 1 7#',
          last: ['i7', 'ii7', 'IIImaj9', 'IV9', 'bVImaj9', 'IIImaj9', 'ii7+V7', 'i7'], lastTop: '7 1 2 1 1 2 1 7' },
    ],

    // (about: the chorus's idea. The verse has a rhythm of its own, later or lower, so that the chorus is the first to say it; a chorus rests in
    // its second bar or its fourth, and its sixth is where it climbs)
    hooks: [
        // ---- Imaj9 VI7 ii7 V9
        { id: 'jaz-h1a', loops: ['jaz-l1'], arps: ['jaz-r1', 'jaz-a1', 'jaz-a4'], strategy: 'cell', about: 'two quick notes and a fall to a long one; the same three-note speech answers later in the bar, a step lower each time',
          verse: '. . . . . . . . 3 . 2 - 5_ - - - | - - . . . . . . . . . . . . . . | . . . . . . . . 4 . 3 - 6_ - - - | - - . . . . 5_ . 7_ - 2 - - - . . |'
                 + '. . . . . . . . 3 . 2 - 5_ - - - | - - . . . . 7b_ . 1 - 2 - - - . . | . . . . . . . . 4 . 2 - 6b_ - - - | . . . . . . 7_ . 2 - 4 - - - . .',
          bridge: '6 - - - - - 5 . 3 - - - . . . . | . . . . . . . . 1 . 3 - 6 - - . | 4 - - - - - 3 . 1 - - - . . . . | . . . . . . . . 2 . 4 - 5 - - .',
          verse2: '. . . . . . . . 3 . 2 - 5_ - - - | - - . . 5 . 3 . 1# - - - - . . . | . . . . . . . . 4 . 3 - 6_ - - - | - - . . . . . . . . . . . . . . |'
                  + '. . . . . . . . 3 . 5 - 2 - - - | - - . . 3 . 2 . 7b_ - - - - . . . | . . . . . . . . 4 . 6b - 2 - - - | - - . . . . 4 . 2 - 5 - - - . .',
          chorus: '. . 5 - 6 - 3! - - - - - . . . . | . . . . . . . . . . . . . . . . | . . 5 - 6 - 3! - - - - - . . . . | . . . . . . 4 . 3 - 2 - - - . . |'
                  + '. . 5 - 6 - 3! - - - - - . . . . | . . . . . . 6b . 1^ - 2^! - - - . . | . . 1^ - 7 - 5 - - - - - . . . . | . . . . . . 4 . 6 - 5 - - - . .',
          again: '. . 5 - 6 - 3! - - - - - . . . . | . . . . . . 2^ . 7 - 5 - - - . . | . . 5 - 6 - 3! - - - - - . . . . | . . . . . . . . . . . . . . . . |'
                 + '. . 5 - 6 - 3! - - - - - . . . . | . . . . . . 4 . 6b - 2^! - - - . . | . . 5 - 6 - 3! - - - - - . . . . | . . . . . . 2^ . 1^ - 7 - - - . .',
          last: '. . 5 - 6 - 3! - - - - - . . . . | . . . . . . 7 . 6 - 5 - - - . . | . . 5 - 6 - 3! - - - - - . . . . | . . . . . . 6 . 7 - 2^ - - - . . |'
                + '. . 5 - 6 - 3! - - - - - . . . . | . . . . . . 5 . 6 - 1#^ - - - . . | . . 5 - 6 - 3^! - - - - - . . . . | . . . . . . 2^ . 3^ - 2^ - - - . .',
          second: '. . . . . . . . . . 5_ . 7_ - - - | . . . . . . 5 . 3 - 1# - - - . . | . . . . . . . . . . . . 6_ . 1 - | . . . . . . 4 . 5 - 7 - - - . . |'
                + '. . . . . . . . . . 5 . 3 . 7_ - | . . . . . . 3 . 3 - 5 - - - . . | . . 1 - 2 - 6 - - - - - . . . . | . . . . . . 7 . 1^ - 7 - - - . .' },
        { id: 'jaz-h1b', loops: ['jaz-l1'], arps: ['jaz-r1b', 'jaz-a1', 'jaz-a4'], strategy: 'bones', about: 'the three pickups and a long note of When the Saints Go Marching In (spiritual, 19th century), its own notes: the third pickup leans into the landing, each landing higher. The verse waits for the bar\'s end and sinks by a semitone',
          verse: '. . . . . . . . . . 5_ . 7_ - 3 - | - - - . 1# - - - - - . . . . . . | . . . . . . . . . . 6_ . 1 - 4 - | - - - . 2 - - - - - . . . . . . |'
                 + '. . . . . . . . . . 5_ . 7_ - 3 - | - - - . 7b_ - - - - - . . . . . . | . . . . . . . . . . 6b_ . 1 - 4 - | - - - . 5 - - - - - . . . . . .',
          bridge: '. . . . . . 3 - - . 5 - 6 - - - | - - . . . . . . . . . . . . . . | . . . . . . 4 - - . 6 - 1^ - - - | - - . . . . 6 - - - - - . . . .',
          verse2: '. . . . . . . . . . 5_ . 7_ - 3 - | - - - . 1# - . . 5_ . 6_ - - - . . | . . . . . . . . . . 6_ . 1 - 6 - | - - - . 4 - - - 2 - - - . . . . |'
                  + '. . . . . . . . . . 5_ . 7_ - 5 - | - - - . 3 - - - - - . . . . . . | . . . . . . . . . . 6b . 4 - 2 - | - - - . 4 - - - - - . . . . . .',
          chorus: '. . . . 3 - - . 5 - . . 4# . 5! - | - - - - . . . . . . . . . . . . | . . . . 3 - - . 5 - . . 5# . 6! - | - - - - . . . . . . . . . . . . |'
                  + '. . . . 3 - - . 5 - . . 7 . 1^ - | - - - - . . 1^ . 2^! - - - . . . . | . . . . 7 - - . 5 - . . 5# . 6 - | - - - - . . . . 5 - - - . . . .',
          again: '. . . . 3 - - . 5 - . . 4# . 5! - | - - - - . . . . . . . . . . . . | . . . . 3 - - . 5 - . . 1^ . 6! - | - - - - . . . . . . . . . . . . |'
                 + '. . . . 3 - - . 5 - . . 4# . 5 - | . . . . 6b - - . 1^ - - . 2^! - - - | . . . . 2^ - - . 1#^ - . . 5 . 6 - | - - - - . . . . 7 - - - . . . .',
          last: '. . . . 3 - - . 5 - . . 4# . 5! - | - - - - . . . . . . . . . . . . | . . . . 4 - - . 6 - . . 1#^ . 2^! - | - - - - . . . . . . . . . . . . |'
                + '. . . . 3 - - . 5 - . . 1^ . 1#^! - | - - - - . . . . . . . . . . . . | . . . . 2^ - - . 1^ - . . 2#^ . 3^! - | - - - - - . 2^ - - - - - . . . .',
          second: '. . . . . . . . . . . . . . . . | . . . . . . 1# . 3 - 5 - - - . . | . . . . . . . . . . . . . . . . | . . . . 5_ . 7_ . 2 . 4 - - - . . |'
                + '. . . . . . . . . . . . . . . . | . . . . . . . . 3 . 5 . 6 - - - | . . . . . . . . . . . . . . . . | . . . . . . 7 - - - - - . . . .' },
        { id: 'jaz-h1c', loops: ['jaz-l1'], arps: ['jaz-r1c', 'jaz-a1', 'jaz-a4'], strategy: 'cell', about: 'a long note, then a skip up out of it; the reply says the skip alone, and once the long note is where the tune climbs to. The verse has two short notes and a fall, a step lower each time',
          verse: '. . . . 3 . 1 . 7_ - - - - - . . | . . . . . . . . . . . . . . . . | . . . . 4 . 2 . 1 - - - - - . . | . . . . . . . . . . 2 . 5_ - - - |'
                 + '. . . . 3 . 1 . 7_ - - - - - . . | . . . . 2 . 1 . 7b_ - - - - - . . | . . . . 2 . 1 . 6b_ - - - - - . . | . . . . . . . . . . 7_ . 2 - - -',
          bridge: '. . 3 . 5 . 1^ - - - - - - - . . | . . . . . . . . 6 . 1^ . 4# - - . | . . 4 . 6 . 2^ - - - - - - - . . | . . . . . . . . 1^ . 6 . 5 - - .',
          verse2: '. . . . 3 . 1 . 7_ - - - - - . . | . . . . . . . . . . 1# . 3 - - - | . . . . 4 . 2 . 6 - - - - - . . | . . . . 5 . 4 . 2 - - - - - . . |'
                  + '. . . . 3 . 1 . 7_ - - - - - . . | . . . . 3 . 1 . 5 - - - - - . . | . . . . 4 . 2 . 6b - - - - - . . | . . . . . . . . . . 4 . 2 - - -',
          chorus: '3! - - - - - . . 2 . 3 . 5 - - . | . . . . . . . . 2 . 3 . 7_ - - . | 3! - - - - - . . 2 . 3 . 5 - - . | . . . . . . . . . . . . . . . . |'
                  + '3! - - - - - . . 2 . 3 . 5 - - . | 1^! - - - - - . . 6b . 1^ . 2^ - - . | 7 - - - - - . . 6 . 5 . 3 - - . | . . . . . . . . 4 . 6 . 5 - - .',
          again: '3! - - - - - . . 2 . 3 . 5 - - . | . . . . . . . . . . . . . . . . | 3! - - - - - . . 2 . 3 . 5 - - . | . . . . . . . . 4 . 2 . 7_ - - . |'
                 + '3! - - - - - . . 2 . 3 . 5 - - . | . . . . . . . . 6b . 1^ . 2^! - - . | 7 - - - - - . . 1#^ . 7 . 5 - - . | . . . . . . . . 2^ . 1^ . 7 - - .',
          last: '3! - - - - - . . 2 . 3 . 5 - - . | . . . . . . . . 3 . 5 . 6 - - . | 3! - - - - - . . 2 . 3 . 5 - - . | . . . . . . . . 7 . 1^ . 2^ - - . |'
                + '3! - - - - - . . 2 . 3 . 5 - - . | . . . . . . . . 5 . 6 . 1#^ - - . | 1^! - - - - - . . 2^ . 1^ . 6 - - . | . . . . . . . . 3^ . 2^ . 7 - - .',
          second: '7_ - - - - - . . . . . . . . . . | . . 5_ . 6_ . 1# - . . . . . . . . | 6_ - - - - - . . . . . . . . . . | . . . . 7_ . 2 - . . . . . . . . |'
                + '7_ - - - - - . . . . . . . . . . | . . . . . . 3 - . . . . . . . . | 6 - - - - - . . 4 . 4 . 2 - - . | . . . . . . . . 7 . 6 . 2 - - .' },

        // ---- iii7+VI7 ii7+V7 Imaj9 vi7
        { id: 'jaz-h2a', loops: ['jaz-l2'], arps: ['jaz-r2a', 'jaz-a2', 'jaz-a4'], strategy: 'cell', about: 'in threes: a note, a step down, and a leap; the reply lets a fourth down onto the new chord as it lands',
          verse: '. . . . . . . . 5 - 3 . 1# - - - | . . . . . . . . 4 - 2 . 7_ - - - | - - . . . . 1 . 2 - 3 - - - . . | . . . . . . . . . . . . . . . . |'
                 + '. . . . . . . . 5 - 3 . 1# - - - | . . . . . . . . 4 - 5 . 2 - - - | - - . . . . 3 . 2 - 5_ - - - . . | . . . . . . . . . . 1 . 6_ - - -',
          bridge: '. . . . 3 . . 5 . . 1#^ - - - - . | . . . . . . . . 7 - - 5 - - . . | . . . . 4 . . 6 . . 1^ - - - - . | . . . . . . . . 1^ - - 6b - - . .',
          verse2: '. . . . . . . . 5 - 3 . 1# - - - | . . . . 2 . 4 . 5 - - - . . . . | . . . . . . . . 5 - 3 . 7_ - - - | . . . . . . . . . . . . . . . . |'
                  + '. . . . . . . . 5 - 7 . 3 - - - | . . . . 4 . 2 . 7_ - - - - . . . | . . . . 1 . 2 . 5 - - - - . . . | . . . . . . . . 3 - 1 . 6_ - - -',
          chorus: '6 . . 5 . . 3^! - - - . . . . . . | . . . . . . 1^ - 6 - - - . . . . | 6 . . 5 . . 3^! - - - . . . . . . | . . . . . . . . . . . . . . . . |'
                  + '6 . . 5 . . 3^! - - - . . . . . . | . . . . 1^ . . 2^ . . 3^! - - - - - | . . . . 2^ . . 1^ . . 6 - - - . . | . . . . . . 1^ - 2^ - - - - - . .',
          again: '6 . . 5 . . 3^! - - - . . . . . . | . . . . . . . . . . . . . . . . | 6 . . 5 . . 3^! - - - . . . . . . | . . . . . . 7 - 5 - - - 2^ - . . |'
                 + '6 . . 5 . . 3^! - - - . . . . . . | . . . . . . 2^ - 3^! - - - - - . . | 6 . . 5 . . 2^ - - - - - . . . . | . . . . 2^ . . 1^ . . 6 - - - . .',
          last: '6 . . 5 . . 3^! - - - . . . . . . | . . . . . . 1^ - 6 - - - 7 - . . | 6 . . 5 . . 3^! - - - . . . . . . | . . . . 5 . . 6 . . 1^ - - - . . |'
                + '6 . . 5 . . 3^! - - - . . . . . . | . . . . . . 1^ - 2^ - - - 1^ - . . | 1^ . . 2^ . . 3^! - - - - - . . . . | . . . . 3^ . 1^ . 2^ - - - - - . .',
          second: '. . . . . . 7 - 5 - - - . . . . | . . . . . . 6 - 4 - - - 5 - . . | . . . . . . 5 - 7 - - - . . . . | . . . . 3 . . 3 . . 6 - - - . . |'
                + '. . . . . . 7 - 5 - - - . . . . | . . . . . . 6b - 4 - - - 6b - . . | 6 . . 7 . . 5 - - - - - . . . . | . . . . 1^ . 6 . 5 - - - - - . .' },
        { id: 'jaz-h2b', loops: ['jaz-l2'], arps: ['jaz-r2b', 'jaz-a2', 'jaz-a4'], strategy: 'cell', about: 'a question that falls from the top in three notes and lands low; most of the answers rise a fourth',
          verse: '2 - - - - - . . 1# . 3 - - - . . | 1 - - - - - . . 7_ . 2 - - - . . | 7_ - - - - - . . 5_ . 7_ - - - . . | . . . . . . . . . . . . . . . . |'
                 + '2 - - - - - . . 1# . 5 - - - . . | 1 - - - - - . . 2 . 4 - - - . . | 3 - - - - - . . 2 . 5_ - - - . . | . . . . . . . . 6_ . 1 - - - . .',
          bridge: '3 - - - - . 1# . 5 - - - - - . . | . . . . . . . . 7 - - - 2 - - . | 1^ - - - - . 6 . 3 - - - - - . . | . . . . . . . . 4 - - - 2 - - .',
          verse2: '2 - - - - - . . 1# . 3 - - - . . | 1 - - - - - . . 2 . 5 - - - . . | . . . . . . . . . . . . . . . . | 5 - - - - - . . 3 . 1 - - - . . |'
                  + '5 - - - - - . . 3 . 1# - - - . . | 4 - - - - - . . 2 . 7_ - - - . . | 3 - - - - - . . 2 . 7_ - - - . . | . . . . . . . . 3 . 6_ - - - . .',
          chorus: '. . 1^ . 7 . 5! - - - - - 3 - - . | . . . . . . . . 3 . 6 - - - . . | . . 1^ . 7 . 5! - - - - - 3 - - . | . . . . . . . . . . . . . . . . |'
               + '. . 1^ . 7 . 5! - - - - - 3 - - . | . . . . . . . . 6 . 2^! - - - . . | . . 1^ . 6 . 4 - - - - - . . . . | . . . . . . . . 2 . 5 - - - . .',
          again: '. . 1^ . 7 . 5! - - - - - 3 - - . | . . . . . . . . 6 . 3^! - - - . . | . . 2^ . 1^ . 6 - - - - - . . . . | . . . . . . . . 6 . 2^ - - - . .',
          last: '. . 1^ . 7 . 5! - - - - - 3 - - . | . . . . . . . . 2 . 5 - - - . . | . . 1^ . 7 . 5! - - - - - 3 - - . | . . . . . . . . 5 . 1^ - - - . . |'
             + '. . 1^ . 7 . 5! - - - - - 3 - - . | . . . . . . . . 5 . 2^ - - - . . | . . 3^! . 2^ . 7 - - - - - 5 - - . | . . . . . . . . 6 . 2^ - - - . .',
          second: '. . . . . . 2 - 1# - - - - - . . | . . 4 . 1 . 6_ - . . . . . . . . | . . . . . . 2 - - - - - 7_ - . . | . . 3 . 1 . 6_ - . . . . . . . . |'
                + '. . . . . . 2 - - - - - 1 - . . | . . 4 . 2 . 1 - . . . . . . . . | . . . . . . 2 - 3 - - - - - . . | . . 4 . 1 . 2 - . . 4 - - - . .' },
        { id: 'jaz-h2c', loops: ['jaz-l2'], arps: ['jaz-r2c', 'jaz-a2', 'jaz-a4'], strategy: 'cell', about: 'a bounce on two notes that jumps to a third one; the answers fall, and the last time it jumps a seventh',
          verse: '. . 5_ - - . 7_ . 2 - 1# - - - . . | . . 6_ - - . 1 . 4 - 2 - - - . . | . . . . . . . . . . . . . . . . | . . . . . . 3 . 1 - 6_ - - - . . |'
                 + '. . 5_ - - . 7_ . 2 - 1# - - - . . | . . 6_ - - . 1 . 2 - 5_ - - - . . | . . 7_ - - . 2 . 5 - 3 - - - . . | . . . . . . . . . . . . . . . .',
          bridge: '. . . . 5 . 3 . . . 5 . 6 - - - | - - . . . . 5 . 3 - - - . . . . | . . . . 6 . 5 . . . 6 . 1^ - - - | - - . . . . 6b . 4 - - - . . . .',
          verse2: '. . 5_ - - . 7_ . 2 - 1# - - - . . | . . . . . . 4 . 2 - 7_ - - - . . | . . 5_ - - . 7_ . 3 - 5 - - - . . | . . . . . . . . . . . . . . . . |'
                  + '. . 7_ - - . 2 . 5 - 3 - - - . . | . . 1 - - . 2 . 6 - 4 - - - . . | . . . . . . 3 . 2 - 7_ - - - . . | . . . . . . 1 . 3 - 6_ - - - . .',
          chorus: '5 . 7 . . . 5 . 6! - - - - . . . | . . . . 6 . 3 . 2 - - - - . . . | 5 . 7 . . . 5 . 6! - - - - . . . | . . . . . . . . . . . . . . . . |'
                  + '5 . 7 . . . 5 . 6! - - - - . . . | . . . . 6 . 1^ . 2^! - - - - . . . | 1^ . 2^ . . . 1^ . 6 - - - - . . . | . . . . 4 . 6 . 5 - - - . . . .',
          again: '5 . 7 . . . 5 . 6! - - - - . . . | . . . . . . . . . . . . . . . . | 5 . 7 . . . 5 . 6! - - - - . . . | . . . . 7 . 5 . 2 - - - - . . . |'
                 + '5 . 7 . . . 5 . 6! - - - - . . . | . . . . 3 . 6 . 2^! - - - - . . . | 1^ . 2^ . . . 6 . 2 - - - - . . . | . . . . 2 . 4 . 6 - - - . . . .',
          last: '5 . 7 . . . 5 . 6! - - - - . . . | . . . . 4 . 2 . 7 - - - - . . . | 5 . 7 . . . 5 . 6! - - - - . . . | . . . . 3 . 1 . 6 - - - - . . . |'
                + '5 . 7 . . . 5 . 6! - - - - . . . | . . . . 6b . 1^ . 2^ - - - - . . . | 5 . 7 . . . 5 . 3^! - - - - . . . | . . . . 3^ . 1^ . 2^ - - - - . . .',
          second: '. . . . . . . . 1# - - - - . . . | . . . . 2 . 7_ . 2 - - - - . . . | . . . . . . . . 3 - - - - . . . | . . . . 1 . 6_ . 1 - - - - . . . |'
                + '. . . . . . . . 3 - - - - . . . | . . . . 4 . 6b . 4 - - - - . . . | 3 . 5 . . . 3 . 5 - - - - . . . | . . . . 1^ . 6 . 4 - - - - . . .' },

        // ---- i7 i11 VI7 V7
        { id: 'jaz-h3a', loops: ['jaz-l3'], arps: ['jaz-r3a', 'jaz-a3', 'jaz-a5'], strategy: 'cell', about: 'two taps and a drop; the reply comes down to the seventh, and the last time the tune climbs to the octave and stays home',
          verse: '. . . . . . . . . . 3 - 1 . 7_ - | - - - - . . . . . . . . . . . . | . . . . . . . . . . 3 - 1 . 2 - | - - - - . . 7#_ . 5_ - - - - . . . |'
                 + '. . . . . . . . . . 3 - 1 . 7_ - | - - - - . . 1 . 3 - - - - . . . | . . . . . . . . . . 3 - 1 . 4 - | - - - - . . 2 . 5_ - - - - . . .',
          bridge: '. . 1 . 3 . . . 4 - - - - - . . | . . . . 6 . 4 . 2 - - - - . . . | . . 1 . 3 . . . 6 - - - - - . . | . . . . . . 4 . 2 - 7#_ - - - . .',
          verse2: '. . . . . . . . . . 3 - 1 . 7_ - | - - - - . . 3 . 4 - 5 - - - . . | . . . . . . . . . . 4 - 3 . 1 - | . . . . . . 7#_ . 2 - - - - . . . |'
                  + '. . . . . . . . . . 5 - 4 . 3 - | - - - - . . 1 . 5_ - - - - . . . | . . . . . . . . . . 4 - 3 . 4 - | - - - - . . 5 . 7#_ - - - - . . .',
          chorus: '3 . 4 . . . 1! - - - - - . . . . | . . . . 2 . 4 . 7_ - - - - - . . | 3 . 4 . . . 1! - - - - - . . . . | . . . . . . . . . . . . . . . . |'
                  + '3 . 4 . . . 1! - - - - - . . . . | . . . . 3 . 5 . 7! - - - - - . . | 6 . 5 . . . 4 - - - - - . . . . | . . . . 5 . 4 . 2 - - - - - . .',
          again: '3 . 4 . . . 1! - - - - - . . . . | . . . . . . . . . . . . . . . . | 3 . 4 . . . 1! - - - - - . . . . | . . . . 4 . 5 . 3 - - - - - . . |'
                 + '3 . 4 . . . 1! - - - - - . . . . | . . . . 4 . 7 . 1^! - - - - - . . | 6 . 4 . . . 1 - - - - - . . . . | . . . . 2 . 4 . 7# - - - - - . .',
          last: '3 . 4 . . . 1! - - - - - . . . . | . . . . 5 . 4 . 1 - - - - - . . | 3 . 4 . . . 1! - - - - - . . . . | . . . . 4 . 5 . 2^ - - - - - . . |'
                + '3 . 4 . . . 1! - - - - - . . . . | . . . . 4 . 5 . 7 - - - 5 - . . | 2 . 4 . . . 7#! - - - - - . . . . | . . . . 1^ . 7 . 1^ - - - - - . .',
          second: '. . . . . . 5_ - - - - - . . . . | . . . . 3 . 2 . 5_ - - - - - . . | . . . . . . 6_ - - - - - . . . . | . . . . 2 . 2 . 4 - - - - - . . |'
                + '1 . 1 . . . 6_ - - - - - . . . . | . . . . 1 . 3 . 5 - - - 3 - . . | 7#_ . 7#_ . . . 2 - - - - - . . . . | . . . . 5 . 3 . 5 - - - - - . .' },
        { id: 'jaz-h3b', loops: ['jaz-l3'], arps: ['jaz-r3b', 'jaz-a3', 'jaz-a5'], strategy: 'cell', about: 'a dragged fall of three notes, always the same three, while the chords go dark under them; the last time its foot flips up an octave',
          verse: '1 - . 3 . . 4 - 3 - - - . . . . | . . . . . . . . . . . . . . . . | 1 - . 3 . . 4 - 1 - - - . . . . | . . . . . . 4 . 2 - 7#_ - - - . . |'
                 + '1 - . 3 . . 4 - 3 - - - . . . . | . . . . . . 4 . 3 - 5 - - - . . | 1 - . 3 . . 4 - 6 - - - . . . . | . . . . . . 5 . 4 - 2 - - - . .',
          bridge: '. . . . . . 3 - - . 4 . 6 - - - | - - - . . . . . 4 . 2 . 1 - - . | . . . . . . 3 - - . 5b . 1^ - - . | . . . . . . 7# - - . 5 . 4 - - .',
          verse2: '1 - . 3 . . 4 - 3 - - - . . . . | . . . . . . 3 . 1 - 7_ - - - . . | 1 - . 3 . . 5b - 4 - 3 - . . . . | . . . . . . . . 2 - 7#_ - - - . . |'
                  + '3 - . 4 . . 5 - 7 - - - . . . . | . . . . . . . . . . . . . . . . | 4 - . 3 . . 1 - 4 - - - . . . . | . . . . . . 2 . 4 - 5 - - - . .',
          chorus: '. . . . 1^! - - . 7 . 3 - - - - . | . . . . . . 4 . 6 - 2 - - - . . | . . . . 1^! - - . 7 . 3 - - - - . | . . . . . . . . . . . . . . . . |'
                  + '. . . . 1^! - - . 7 . 3 - - - - . | . . . . . . 5 . 7 - 2^! - - - . . | . . . . 1^ - - . 6 . 4 - - - - . | . . . . . . 2^ . 1^ - 7# - - - . .',
          again: '. . . . 1^! - - . 7 . 3 - - - - . | . . . . . . . . . . . . . . . . | . . . . 1^! - - . 7 . 3 - - - - . | . . . . . . 3 . 4 - 5 - - - . . |'
                 + '. . . . 1^! - - . 7 . 3 - - - - . | . . . . . . 1^ . 7 - 2^! - - - . . | . . . . 2^ - - . 1^ . 6 - - - - . | . . . . . . 4 . 5 - 7# - - - . .',
          last: '. . . . 1^! - - . 7 . 3 - - - - . | . . . . . . 1^ . 7 - 5 - - - . . | . . . . 1^! - - . 7 . 3 - - - - . | . . . . . . 5 . 7# - 2^ - - - . . |'
                + '. . . . 1^! - - . 7 . 3 - - - - . | . . . . . . 3 . 4 - 5 - 1^ - . . | . . . . 4^! - - . 2^ . 7# - - - - . | . . . . . . 2^ . 7 - 1^ - - - . .',
          second: '. . . . 3 - - . 5 . 1 - - - - . | . . . . . . 5 . 5 - 3 - - - . . | . . . . 3 - - . 5b . 1 - - - - . | . . . . . . 2 . 5 - 7# - - - . . |'
                + '. . . . 6 - - . 4 . 1 - - - - . | . . . . . . 7_ . 1 - 3 - 5 - . . | . . . . 2^ - - . 7# . 4 - - - - . | . . . . . . 5 . 5 - 3 - - - . .' },
        { id: 'jaz-h3g', loops: ['jaz-l3'], arps: ['jaz-r3g', 'jaz-a3', 'jaz-a5'], strategy: 'groove', about: 'the bass and the chords have it, and the tune only passes remarks: a lazy blue one that falls home, and one that climbs back through the chord to the blue note. The second chorus lets the answer fall too and leaves a fourth hanging into the dominant; the last hangs there again, and goes home from it, an octave up',
          verse: '. . . . . . . . . . . . . . . . | . . . . . . . . 4 - 1 - - - . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
                + '. . . . . . . . . . . . . . . . | . . . . . . . . 4 - 1 - - - . . | . . . . . . . . . . . . . . . . | . . . . . . . . 4 - 2 - - - . .',
          chorus: '. . . . . . 5b . 4 - 1 - - - . . | . . . . . . . . . . . . . . . . | . . . . . . 1 . 3 - 4 - - - . . | . . . . . . . . . . . . . . . . |'
                  + '. . . . . . . . . . . . . . . . | . . . . . . 4 . 5 - 7! - - - . . | . . . . . . . . . . . . . . . . | . . . . . . 5 . 4 - 2 - - - . .',
          again: '. . . . . . 5b . 4 - 1 - - - . . | . . . . . . . . . . . . . . . . | . . . . . . 5b . 3 - 1 - - - . . | . . . . . . . . . . . . . . . . |'
                 + '. . . . . . . . . . . . . . . . | . . . . . . 4 . 5 - 1^! - - - . . | . . . . . . . . 4 - - - - - - - | - - - - . . . . . . . . . . . .',
          verse2: '. . . . . . . . . . . . . . . . | . . . . . . . . . . 4 - 1 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 4 - 2 - - . |'
                  + '. . . . . . . . . . . . . . . . | . . . . . . . . . . 4 - 3 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . 5 - 4 - 2 - - .',
          last: '. . . . . . 5b . 4 - 1 - - - . . | . . . . . . . . . . . . . . . . | . . . . . . 1 . 3 - 6 - - - . . | . . . . . . . . . . . . . . . . |'
                + '. . . . . . . . . . . . . . . . | . . . . . . 5b . 4 - - - - - - - | - - - - . . . . . . . . . . . . | . . . . . . 5 . 7 - 1^ - - - . .' },

        // ---- iv7+VII9 IIImaj9 ii7b5+V7 i7
        { id: 'jaz-h4a', loops: ['jaz-l4'], arps: ['jaz-r4', 'jaz-a3', 'jaz-a4'], strategy: 'cell', about: 'up a third and down a step, the step falling as the chord turns; the same words fit both halves of the question, and then they are said a fourth higher',
          verse: '. . . . . . . . 1 - . 7_ - . 2 - | - - - - - . . . . . . . . . . . | . . . . . . . . 2 - . 7#_ - . 5_ - | - - - - - . . . . . . . . . . . |'
                 + '. . . . . . . . 1 - . 7_ - . 2 - | - - - - . . 1 - 7_ - - - . . . . | . . . . . . . . 2 - . 4 - . 5 - | - - - - . . 3 - 1 - - - . . . .',
          bridge: '. . . . 5 . 7 - - . 5 - - - - . | . . . . . . 6 - - . 4 . 3 - - . | . . . . 4 . 6 - - . 4 - - - - . | . . . . . . 5 - - . 2 . 7#_ - - .',
          verse2: '. . . . . . . . 1 - . 7_ - . 2 - | - - - - . . 4 - 5 - - - . . . . | . . . . . . . . 4 - . 2 - . 7#_ - | . . . . . . . . . . . . . . . . |'
                  + '. . . . . . . . 4 - . 2 - . 5 - | - - - - . . 4 - 2 - - - . . . . | . . . . . . . . 5 - . 4 - . 2 - | - - . . . . 3 - 5_ - - - . . . .',
          chorus: '. . 1 . 3! - . . 2 - - - - . . . | . . . . . . 5 - 7 - - . 5 - - . | . . 1 . 3! - . . 2 - - - - . . . | . . . . . . . . . . . . . . . . |'
                  + '. . 1 . 3! - . . 2 - - - - . . . | . . . . . . 5 - 7 - - . 2^! - - . | . . 4 . 6! - . . 5 - - - - . . . | . . . . 3 - 2 - 1 - - - - - . .',
          again: '. . 1 . 3! - . . 2 - - - - . . . | . . . . . . . . . . . . . . . . | . . 1 . 3! - . . 2 - - - - . . . | . . . . . . 7 - 5 - - . 3 - - . |'
                 + '. . 1 . 3! - . . 2 - - - - . . . | . . . . . . 4 - 5 - - . 2^! - - . | . . 6 . 1^! - . . 7# - - - - . . . | . . . . 7 - 5 - 1^ - - - - - . .',
          last: '. . 1 . 3! - . . 2 - - - - . . . | . . . . . . 3 - 5 - - . 1^ - - . | . . 1 . 3! - . . 2 - - - - . . . | . . . . . . 7 - 5 - 3 - - - . . |'
                + '. . 1 . 3! - . . 2 - - - - . . . | . . . . . . 5 - 7 - - . 1^ - - . | . . 6 . 1^! - - . 7# - - - - . . . | . . . . 2^ - 3^ - 1^ - - - - - . .',
          second: '. . . . 1 - - . 6_ - - - - . . . | . . . . . . 1 - 3 - - . 5 - - . | . . . . 1 - - . 7#_ - - - - . . . | . . . . . . 5 - 3 - 1 - - - . . |'
                + '. . . . 1 - - . 7_ - - - - . . . | . . . . . . 3 - 5 - - . 5 - - . | . . 4 . 4 - - . 2 - - - - . . . | . . . . 7 - 1^ - 5 - - - - - . .' },
        { id: 'jaz-h4b', loops: ['jaz-l4'], arps: ['jaz-r4b', 'jaz-a3', 'jaz-a4'], strategy: 'bones', about: 'the long-short-short-long-long of the Allegretto of Beethoven\'s Seventh (1812), its own notes, the last one early: said to the major, then a step lower to the minor',
          verse: '. . . . . . 1 - - . 7_ - - - - . | . . . . . . 7_ - - . 5_ - - - - . | . . . . . . 2 - - . 7#_ - - - - . | . . . . . . . . . . . . . . . . |'
                 + '. . . . . . 1 - - . 2 - - - - . | . . . . . . 4 - - - - - - - - . | . . . . . . 1 - - . 5 - - - - . | . . . . . . 3 - . . 1 - - - - .',
          bridge: '. . 3 - - - 4 - 5 - - - - - . . | 6 - - - 4 - - - . . . . . . . . | . . 3 - - - 4 - 6 - - - - - . . | 5 - - - 2 - - - . . . . . . . .',
          verse2: '. . . . . . 1 - - . 7_ - 2 - - . | . . . . . . 4 - - . 5 - - - - . | . . . . . . 4 - - . 2 - 7#_ - - . | . . . . . . . . . . . . . . . . |'
                  + '. . . . . . 4 - - . 2 - 6 - - . | . . . . . . 5 - - - - - - - - . | . . . . . . 4 - - . 5 - 7#_ - - . | . . . . . . 3 - . . 5_ - 1 - - .',
          chorus: '1^! - - . 7 - 1^ - 6 - - . 4 - 5! - | - - - - . . . . . . . . . . . . | 4! - - . 5 - 4 - 2 - - . 7#_ - 1! - | - - - - . . . . . . . . . . . . |'
                  + '1^! - - . 7 - 1^ - 6 - - . 4 - 5 - | - - . . 5 - 7 - 2^! - - - - - . . | 1^ - - . 6 - 4 - 5 - - . 7# - 1^! - | - - - - . . . . . . . . . . . .',
          again: '1^! - - . 7 - 1^ - 6 - - . 4 - 5! - | - - - - . . . . . . . . . . . . | 6! - - . 4 - 5 - 4 - - . 2 - 3! - | - - - - . . . . . . . . . . . . |'
                 + '1^! - - . 7 - 1^ - 6 - - . 4 - 5 - | - - . . 7 - 1^ - 2^! - - - - - . . | 4! - - . 3 - 4 - 5 - - . 7# - 1^! - | - - - - . . . . . . . . . . . .',
          last: '1^! - - . 7 - 1^ - 6 - - . 4 - 5! - | - - - - . . . . . . . . . . . . | 2^! - - . 1^ - 2^ - 7# - - . 1^ - 5! - | - - - - . . . . . . . . . . . . |'
                + '1^! - - . 7 - 1^ - 6 - - . 4 - 5! - | - - - - . . . . . . 5 - 7 - . . | 1^! - - . 6 - 1^ - 2^ - - . 7# - 3^! - | - - - - . . 1^ - - - - - . . . .',
          second: '. . . . . . . . . . . . . . . . | . . . . . . 7_ - 1 - 3 - - - . . | . . . . . . . . . . . . . . . . | . . . . . . 1 - - . 3 - 7_ - - - |'
                + '. . . . . . . . . . . . . . . . | . . . . . . 3 - 1 - . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . 5 - - - - - . . . .' },
        { id: 'jaz-h4c', loops: ['jaz-l4'], arps: ['jaz-r4c', 'jaz-a3', 'jaz-a4'], strategy: 'cell', about: 'it waits for half the bar, then climbs three steps and hangs over the line; the reply comes down again',
          verse: '. . 4 . . 3 - - 2 - - - . . . . | . . . . . . . . . . . . . . . . | . . 4 . . 1 - - 7#_ - - - . . . . | . . . . . . 5_ - - 1 - - - - . . |'
                 + '. . 4 . . 3 - - 2 - - - . . . . | . . . . . . 2 - - 4 - - - - . . | . . 4 . . 1 - - 2 - - - . . . . | . . . . . . 7_ - - 1 - - - - . .',
          bridge: '. . 1^ . 7 . 5 - - - . . . . . . | . . . . . . . . . . 3 . 4 - - - | . . 1^ . 6 . 4 - - - . . . . . . | . . . . . . . . . . 2 . 4 - - .',
          verse2: '. . 4 . . 3 - - 2 - - - . . . . | . . . . . . 4 - - 5 - - - - . . | . . 6 . . 4 - - 2 - - - . . . . | . . . . . . . . . . . . . . . . |'
                  + '. . 6 . . 4 - - 2 - - - . . . . | . . . . . . 5 - - 4 - - - - . . | . . 1 . . 2 - - 7#_ - - - . . . . | . . . . . . 7_ - - 5_ - - - - . .',
          chorus: '. . . . . . . . 1 . 4 . 5! - - - | - - . . . . 4 . 2 - - - . . . . | . . . . . . . . 1 . 4 . 5! - - - | - - . . . . . . . . . . . . . . |'
                  + '. . . . . . . . 1 . 4 . 5! - - - | - - . . 5 . 7 . 2^! - - - - - . . | . . . . . . . . 4 . 2 . 7# - - - | 1^ - - - - - . . . . . . . . . .',
          again: '. . . . . . . . 1 . 4 . 5! - - - | - - . . . . . . . . . . . . . . | . . . . . . . . 1 . 4 . 5! - - - | - - . . . . 7 . 5 - 3 - - - . . |'
                 + '. . . . . . . . 1 . 4 . 5! - - - | - - . . 7 . 1^ . 2^! - - - - - . . | . . . . . . . . 4 . 5 . 7#! - - - | 1^ - - - - - . . . . . . . . . .',
          last: '. . . . . . . . 1 . 4 . 5! - - - | - - . . . . 4 . 3 - 5 - - - . . | . . . . . . . . 1 . 4 . 5! - - - | - - . . . . 7 . 5 - 1 - - - . . |'
                + '. . . . . . . . 1 . 4 . 5! - - - | - - . . . . 5 . 7 - 5 - - - . . | . . . . . . . . 5 . 7# . 2^! - - - | 3^ - - - 2^ - 1^ - - - - - . . . .',
          second: '. . 1 . 6_ - - - . . . . 2 - - - | - - . . . . . . 1 - - - - - . . | . . 1 . 6_ - - - . . . . 2 - - - | - - . . . . 3 - - - 5_ - - - . . |'
                + '. . 1 . 6_ - - - . . . . 2 - - - | - - . . . . 1 - 3 - - - - - . . | . . 1 . 6_ - - - 7#_ - - - 4 - - - | 5 - - - - - 3 - - - - - . . . .' },

        // ---- i7 IV9 VIImaj9 ii7+bII7
        { id: 'jaz-h5a', loops: ['jaz-l5'], arps: ['jaz-r5', 'jaz-a1', 'jaz-a5'], strategy: 'cell', about: 'a high held note that falls to two quick steps; the reply finds the bright sixth, then the dark one',
          verse: '. . . . 5_ . 7_ . 1 - - . 3 - - - | - - . . . . . . . . . . . . . . | . . . . 5_ . 7_ . 1 - - . 2 - - - | - - . . . . . . 6b_ - - - - . . . |'
                 + '. . . . 5_ . 7_ . 1 - - . 5 - - - | - - . . . . . . 4 - 2 - - - . . | . . . . 4 . 2 . 1 - - . 7_ - - . | . . 2 - - - . . 4 - - - - . . .',
          bridge: '. . 5 . 7 - - - . . 5 . 3 - - . | . . . . . . . . 4 . 2 - - - . . | . . 4 . 6 - - - . . 5 . 4 - - - | - - . . . . . . . . 6b - - - . .',
          verse2: '. . . . 5_ . 7_ . 1 - - . 3 - - - | - - . . . . 4 . 6 - - - . . . . | . . . . 4 . 2 . 1 - - . 7_ - - . | . . . . . . . . . . . . . . . . |'
                  + '. . . . 5 . 4 . 3 - - . 1 - - - | - - . . . . 7_ . 2 - - - . . . . | . . . . 7_ . 2 . 4 - - . 5 - - - | . . 4 - - - - - - - . . . . . .',
          chorus: '1^! - - - . . 4 . 5 - - - . . . . | . . . . . . 5 . 4 - 6 - - - . . | 1^! - - - . . 4 . 5 - - - . . . . | . . . . . . . . . . . . . . . . |'
                  + '1^! - - - . . 4 . 5 - - - . . . . | . . . . . . 4 . 6 - 2^! - - - . . | 1^ - - - . . 5 . 3 - - - . . . . | . . 2 . 4 - . . 6b - - - - . . .',
          again: '1^! - - - . . 4 . 5 - - - . . . . | . . . . . . . . . . . . . . . . | 1^! - - - . . 4 . 5 - - - . . . . | . . . . . . 5 . 4 - 6 - - - . . |'
                 + '1^! - - - . . 4 . 5 - - - . . . . | . . . . . . 6 . 1^ - 2^! - - - . . | 1^ - - - . . 7 . 5 - - - . . . . | . . 6 . 1^ - . . 1b^ - - - - . . .',
          last: '1^! - - - . . 4 . 5 - - - . . . . | . . . . . . 4 . 6 - 1^ - - - . . | 1^! - - - . . 4 . 5 - - - . . . . | . . 6 . 1^ - . . 6b - - - - . . . |'
                + '1^! - - - . . 4 . 5 - - - . . . . | . . . . . . 5 . 4 - 6 - - - 1^ . | 2^! - - - . . 1^ . 6 - - - . . . . | . . 6 . 1^ - . . 2b^ - - - - . . .',
          second: '5 - - - . . 2 . 3 - - - . . . . | . . . . . . 1 . 4 - 6 - - - . . | 4 - - - . . 6_ . 2 - - - . . . . | . . 4 . 6 - . . 4 - - - - . . . |'
                + '5 - - - . . 1 . 3 - - - . . . . | . . . . . . 3 . 1 - 3 - - - 6 . | 4 - - - . . 4 . 2 - - - . . . . | . . 4 . 6 - . . 6b - - - - . . .' },
        { id: 'jaz-h5b', loops: ['jaz-l5'], arps: ['jaz-r5b', 'jaz-a1', 'jaz-a5'], strategy: 'cell', about: 'it waits half a bar and climbs, and its long note arrives before the bar does',
          verse: '5 - - 4 - . 3 . 1 - - - . . . . | . . . . . . . . . . . . . . . . | 4 - - 2 - . 1 . 6_ - - - . . . . | . . . . . . . . 4 . 6b_ - - - . . |'
                 + '5 - - 4 - . 3 . 1 - - - . . . . | . . . . . . . . 2 . 4 - - - . . | 4 - - 2 - . 1 . 5_ - - - . . . . | . . . . . . . . 2b . 4 - - - . .',
          bridge: '. . . . . . . . 5 . 7 - - - - - | - - . . 5 - . . 4 - - - . . . . | . . . . . . . . 4 . 6 - - - - - | . . . . 6b - . . 4 - - - . . . .',
          verse2: '5 - - 4 - . 3 . 1 - - - . . . . | . . . . . . . . 3 . 6_ - - - . . | 4 - - 2 - . 4 . 6 - - - . . . . | . . . . . . . . . . . . . . . . |'
                  + '7 - - 5 - . 4 . 3 - - - . . . . | . . . . . . . . 4 . 2 - - - . . | 5 - - 4 - . 2 . 7_ - - - . . . . | . . . . . . . . 4 . 6b - - - . .',
          chorus: '. . . . . . 4 . 5 - - - . . 1^! - | - - - - . . 6 . 4 - - - . . . . | . . . . . . 4 . 5 - - - . . 1^! - | - - - - . . . . . . . . . . . . |'
                  + '. . . . . . 4 . 5 - - - . . 1^! - | - - . . 4 . 6 . 2^! - - - - . . . | . . . . . . 5 . 3 - - - . . 4 - | - - . . 2 - . . 6b - - - - . . .',
          again: '. . . . . . 4 . 5 - - - . . 1^! - | - - - - . . . . . . . . . . . . | . . . . . . 4 . 5 - - - . . 1^! - | - - - - . . 6 . 5 - - - . . . . |'
                 + '. . . . . . 4 . 5 - - - . . 1^! - | - - . . 6 . 1^ . 2^! - - - - . . . | . . . . . . 1^ . 7 - - - . . 4 - | - - . . 6 - . . 4 - - - - . . .',
          last: '. . . . . . 4 . 5 - - - . . 1^! - | - - - - . . 5 . 6 - - - . . . . | . . . . . . 4 . 5 - - - . . 1^! - | - - . . 2^ - . . 1b^ - - - - . . . |'
                + '. . . . . . 4 . 5 - - - . . 1^! - | - - - - . . 7 . 6 - - - 1^ - . . | . . . . . . 1^ . 2^ - - - . . 4^! - | - - . . 1^ - . . 2b^ - - - - - . .',
          second: '. . 3 - 1 - - - - - - - . . 3 - | - - - - 1 - - - - - - - . . . . | . . 2 - 7_ - - - - - - - . . 4 - | - - - - 6 - - - 6b - - - - - . . |'
                + '. . 3 - 1 - - - - - - - . . 3 - | - - - - 1 - - - - - - - 4 - . . | 4 - - - . . 6 - 7 - - - . . 2^ - | - - - - 6 - - - 4 - - - - - . .' },
        { id: 'jaz-h5g', loops: ['jaz-l5'], arps: ['jaz-r5g', 'jaz-a1', 'jaz-a5'], strategy: 'groove', about: 'the bass walks it and the chords nod; the tune says two words, down a fourth, and down a fourth again from a step lower, and leans on one long note at the slide. Between them it steps up a fourth, and at the last a step up, off the slide',
          verse: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 7 - 5 - - - - . | . . . . . . . . . . . . . . . . |'
               + '. . . . . . . . . . . . . . . . | . . . . . . . . 7 - 5 - - - - . | . . . . . . . . . . . . . . . . | . . . . . . 5 . 4 - - - - . . .',
          chorus: '. . 1^ . 5 - - - - . . . . . . . | . . . . . . . . . . . . . . . . | . . 7 . 4 - - - - . . . . . . . | . . . . . . . . . . . . . . . . |'
                  + '. . 1^ . 5 - - - - . . . . . . . | . . . . . . . . 6 - 2^! - - - - . | . . . . . . . . . . . . . . . . | . . . . . . . . 6b - - - - . . .',
          again: '. . 1^ . 5 - - - - . . . . . . . | . . . . . . . . . . . . . . . . | . . 1^ . 4 - - - - . . . . . . . | . . . . . . . . . . . . . . . . |'
                 + '. . 1^ . 5 - - - - . . . . . . . | . . . . . . . . 1^ - 2^! - - - - . | . . . . . . . . . . . . . . . . | . . . . 6 - . . 1b^ - - - - . . .',
          verse2: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . 1^ . 7 - 5 - - - . . | . . . . . . . . . . . . . . . . |'
                + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . 1^ . 7 - 4 - - - . . | . . . . . . . . . . . . . . . .',
          last: '. . 1^ . 5 - - - - . . . . . . . | . . . . . . . . . . . . . . . . | . . 1^ . 6 - - - - . . . . . . . | . . . . . . . . . . . . . . . . |'
                + '. . 1^ . 5 - - - - . . . . . . . | . . . . . . . . . . . . . . . . | . . 1^ . 2^ - - - - . . . . . . . | . . . . 1^ - . . 2b^ - - - - . . .' },

        // ---- ii7 iv7+bVII9 Imaj9 VI7
        { id: 'jaz-h6a', loops: ['jaz-l6'], arps: ['jaz-r6', 'jaz-a5', 'jaz-a4'], strategy: 'cell', about: 'a held note let down in two words; the reply climbs to the borrowed note and lingers there',
          verse: '. . . . . . 6_ - 1 . 4 - - - - - | - - 3b - - . . . 2 - - - - . . . | . . . . . . 5_ - 7_ . 3 - - - - - | - - . . . . . . . . . . . . . . |'
                 + '. . . . . . 6_ - 1 . 4 - - - - - | - - 6b - - . . . 4 - - - - . . . | . . . . . . 5_ - 7_ . 5 - - - - - | - - 3 - - . . . 1# - - - - . . .',
          bridge: '. . 3 - - - - - 5 . 6 - - - . . | . . . . . . . . 5 - - - 7b - - . | . . 3 - - - - - 5 . 1^ - - - . . | . . . . . . . . 5 - - - 1# - - .',
          verse2: '. . . . . . 6_ - 1 . 4 - - - - - | - - 3b - . . 1 - 7b_ - - - . . . . | . . . . . . 5 - 3 . 2 - - - . . | . . . . . . . . . . . . . . . . |'
                  + '. . . . . . 1 - 4 . 6 - - - . . | . . 6b - - . . . 4 - 2 - - - . . | . . . . . . 3 - 2 . 7_ - - - - - | - - . . . . 1# - 3 - - - . . . .',
          chorus: '6! - - - . . 5 . 3 - - - . . . . | . . . . 4 . 5 - 6b - - - - . . . | 6! - - - . . 5 . 3 - - - . . . . | . . . . . . . . . . . . . . . . |'
                  + '6! - - - . . 5 . 3 - - - . . . . | . . . . 6 . 1^ - 2^! - - - - . . . | 7 - - - . . 5 . 2 - - - . . . . | . . . . 2 . 3 - 1# - - - - . . .',
          again: '6! - - - . . 5 . 3 - - - . . . . | . . . . . . . . . . . . . . . . | 6! - - - . . 5 . 3 - - - . . . . | . . . . 5 . 6 - 3 - - - - . . . |'
                 + '6! - - - . . 5 . 3 - - - . . . . | . . . . 1^ . 6 - 2^! - - - - . . . | 7 - - - . . 2^ . 5 - - - . . . . | . . . . 3 . 5 - 6 - - - - . . .',
          last: '6! - - - . . 5 . 3 - - - . . . . | . . . . 4 . 6b - 1^ - - - - . . . | 6! - - - . . 5 . 3 - - - . . . . | . . . . 2 . 3 - 5 - - - - . . . |'
                + '6! - - - . . 5 . 3 - - - . . . . | . . . . 4 . 5 - 7 - - - - . . . | 2^! - - - . . 1^ . 5 - - - . . . . | . . . . 6b . 7b - 1^ - - - - . . .',
          second: '4 - - - . . 2 . 1 - - - . . . . | . . . . 1 . 4 - 6b - - - - . . . | 3 - - - . . 2 . 7_ - - - . . . . | . . . . . . . . 1# - - - - . . . |'
                + '3 - - - . . 1 . 6_ - - - . . . . | . . . . 7_ . 7_ - 2 - - - - . . . | 7 - - - . . 5 . 3 - - - . . . . | . . . . 4 . 4 - 6b - - - - . . .' },
        { id: 'jaz-h6b', loops: ['jaz-l6'], arps: ['jaz-r6b', 'jaz-a5', 'jaz-a4'], strategy: 'bones', about: 'the long note and its two short ones of Handel\'s Hallelujah (1741) with a syllable taken away and the rest pushed off the beat, its own notes: said in major, then again with the light gone out of it, then a long quiet',
          verse: '. . . . 2 . 4 . 2 - - - 6_ - - . | . . . . . . 3b . 2 - - - 7b_ - - . | . . . . 7_ . 2 . 3 - - - 5_ - - . | . . . . . . . . . . . . . . . . |'
                 + '. . . . 2 . 4 . 2 - - - 6_ - - . | . . . . . . 3b . 4 - - - 6b - - . | . . . . 3 . 5 . 2 - - - 7_ - - . | . . . . . . . . 3 - - - 1# - - .',
          bridge: '1 - - . 3 - - . 6 - - - - - - - | . . . . . . . . 5 - - . 7b - - . | 1 - - . 3 - - . 5 - - - - - - - | . . . . . . . . 3 - - . 1# - - .',
          chorus: '1^! - - - - - - - . . 6 . 3 - - . | 1^! - - - - - - - . . 6b . 4 - - . | 6 - - - - - . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
                  + '1^! - - - - - - - . . 6 . 3 - - . | 2^! - - - - - - - . . 1^ . 6 - - . | 7! - - - - - - - . . 2^ . 5 - - . | 6 - - - - - . . . . . . . . . .',
          again: '1^! - - - - - - - . . 6 . 3 - - . | 1^! - - - - - - - . . 6b . 4 - - . | 6! - - - - - - - . . 5 . 1 - - . | . . . . . . . . . . . . . . . . |'
                 + '1^! - - - - - - - . . 6 . 3 - - . | 2^! - - - - - - - . . 6 . 4# - - . | 7! - - - - - - - . . 5 . 2^ - - . | 1#^ - - - - - . . . . . . . . . .',
          last: '1^! - - - - - - - . . 6 . 3 - - . | 1^! - - - - - - - . . 6b . 4 - - . | 7! - - - - - . . . . 5 . 2 - - . | 1# - - - . . . . . . . . . . . . |'
                + '1^! - - - - - - - . . 6 . 3 - - . | 2^! - - - - - - - . . 7 . 4 - - . | 3^! - - - - - - - . . 7 . 5 - - . | 6b - - - - - . . 1^ - - - - - . .',
          verse2: '. . . . 2 . 4 . 2 - - - 6_ - - . | . . . . . . . . . . . . . . . . | . . . . 7_ . 2 . 3 - - - 5 - - . | . . . . . . 5 . 3 - - - 1# - - . |'
                  + '. . . . 4 . 6 . 4 - - - 2 - - . | . . . . 3b . 1 . 7b_ - - - 2 - - . | . . . . . . 2 . 5_ - - - 7_ - - . | . . . . . . . . 1# - - - 3 - - .',
          second: '. . . . 4 - 2 - - - . . 1 - . . | . . . . 3b - 1 - - - . . 2 - . . | . . . . 3 - 2 - - - . . 7_ - . . | . . . . . . 5 - - - 3 - 1# - - - |'
                + '. . . . 5 - 4 - - - . . 1 - . . | . . . . 6 - 5 - - - . . 2 - . . | . . . . 1^ - 6 - - - . . 3 - . . | 4 - - - - - 3b - 4 - - - - - . .' },
        { id: 'jaz-h6c', loops: ['jaz-l6'], arps: ['jaz-r6c', 'jaz-a5', 'jaz-a4'], strategy: 'cell', about: 'three notes on three offbeats, the last one held; said again with that last note a shade darker',
          verse: '4 - - - 2 . 1 - - - . . . . . . | . . . . . . . . 3b . 2 . 7b_ - - - | 3 - - - 2 . 7_ - - - . . . . . . | . . . . . . . . . . . . . . . . |'
                 + '4 - - - 2 . 1 - - - . . . . . . | . . . . . . . . 1 . 2 . 6b_ - - - | 3 - - - 5 . 2 - - - . . . . . . | . . . . . . . . 3 . 2 . 1# - - -',
          bridge: '. . . . . . 6 - . . 5 - . . 3 - | . . . . . . . . 5 - - - - . . . | . . . . . . 1^ - . . 6 - . . 5 - | . . . . . . . . 3 - - - - . . .',
          verse2: '4 - - - 2 . 6 - - - . . . . . . | 6b - - - 4 . 3b - 2 - - - . . . . | . . . . . . . . 3 . 2 . 7_ - - - | . . . . . . . . . . . . . . . . |'
                  + '4 - - - 2 . 1 - - - . . . . . . | . . . . . . . . 2 . 4 . 6b - - - | 5 - - - 3 . 2 - - - . . . . . . | . . . . . . . . 5 . 3 . 1# - - -',
          chorus: '. . 1^ . . . 5 . . . 6! - - - - . | . . 1^ . . . 5 . . . 6b! - - - - . | . . 1^ . . . 5 . . . 6! - - - - . | . . . . . . . . . . . . . . . . |'
                  + '. . 1^ . . . 5 . . . 6! - - - - . | . . 1^ . . . 6 . . . 2^! - - - - . | 7 - - - . . 5 . 2 - - - - . . . | . . . . . . 5 . . . 6 - - - - .',
          again: '. . 1^ . . . 5 . . . 6! - - - - . | . . . . . . . . . . . . . . . . | . . 1^ . . . 5 . . . 6! - - - - . | . . . . . . 1^ . 5 - 3 - - - . . |'
                 + '. . 1^ . . . 5 . . . 6! - - - - . | . . 6 . . . 1^ . . . 2^! - - - - . | 7 - - - . . 2^ . 5 - - - - . . . | . . . . . . 3 . 5 - 6 - - - . .',
          last: '. . 1^ . . . 5 . . . 6! - - - - . | . . 1^ . . . 7b . . . 6b! - - - - . | . . 1^ . . . 5 . . . 6! - - - - . | . . 7 . . . 6 . . . 1#^! - - - - . |'
                + '. . 1^ . . . 5 . . . 6! - - - - . | . . 2^ . . . 6 . . . 7! - - - - . | . . 3^ . . . 7 . . . 2^! - - - - . | . . 1^ . . . 6b . . . 1^! - - - - .',
          second: '. . . . 4 . . . 1 - - - - - . . | . . . . . . . . 4 . . . 2 - - . | . . . . 3 . . . 2 - - - - - . . | . . 3 . . . 1# . . . 5 - - - - . |'
                + '. . . . 3 . . . 1 - - - - - . . | . . . . . . . . 4 . . . 2 - - . | . . . . 5 . . . 3 - - - - - . . | . . . . . . . . 6b . . . 4 - - .' },

        // ---- I7 IV9 I7 ii7+V7
        { id: 'jaz-h7a', loops: ['jaz-l7'], arps: ['jaz-r7', 'jaz-a2', 'jaz-a5'], strategy: 'cell', about: 'the blue third pushed up into the true one, and a held fifth; the replies tumble down the chord in the same three words',
          verse: '. . . . . . . . . . 5_ . 7b_ - 1 - | - - - - . . . . . . . . . . . . | . . . . . . . . . . 5_ . 1 - 3 - | - - - - . . . . 2 - - - . . . . |'
                 + '. . . . . . . . . . 5_ . 7b_ - 1 - | - - - - . . . . . . 1 - 7b_ - - - | . . . . . . . . . . 5_ . 6_ - 1# - | 2 - - - - - . . . . 4 - 5 - - -',
          bridge: '. . . . . . . . 5 . 3 - 6 - - - | - - - . . . 5 . 3b - 1 - - - . . | . . . . . . . . 1 . 3 - 4# - - - | . . . . . . 6 . 5 - 2 - - - . .',
          verse2: '. . . . . . . . . . 5_ . 7b_ - 1 - | - - - - . . . . . . 1 - 6_ - - - | . . . . . . . . . . 5_ . 1 - 3b . | 4 - - - - - . . . . 2 - 7_ - - - |'
                  + '. . . . . . . . . . 1 . 3 - 5 - | 6b - - - - - . . . . 4 - 2 - - - | . . . . . . . . . . 3 . 1# - 6_ - | - - - - . . . . . . 2 - 5_ - - -',
          chorus: '. . . . . . 3b . 3 - 5! - - - . . | . . . . 2 . 1 . 6_ - - - - - . . | . . . . . . 3b . 3 - 5! - - - . . | . . . . . . . . . . . . . . . . |'
                  + '. . . . . . 3b . 3 - 5! - - - . . | . . . . 4 . 6b . 1^! - - - - - . . | . . . . . . 7 . 6 - 5 - - - . . | . . . . 4 . 2 . 7_ - - - - - . .',
          again: '. . . . . . 3b . 3 - 5! - - - . . | . . . . . . . . . . . . . . . . | . . . . . . 3b . 3 - 5! - - - . . | . . . . 5 . 3 . 1# - - - - - . . |'
                 + '. . . . . . 3b . 3 - 5! - - - . . | . . . . 6b . 1^ . 2^! - - - - - . . | . . . . . . 2^ . 3^ - 1#^ - - - . . | . . . . 6 . 1^ . 7 - - - - - . .',
          last: '. . . . . . 3b . 3 - 5! - - - . . | . . . . 5 . 3b . 4 - - - - - . . | . . . . . . 3b . 3 - 5! - - - . . | . . . . 4 . 6 . 2^ - - - - - . . |'
                + '. . . . . . 3b . 3 - 5! - - - . . | . . . . 6 . 1^ . 3b^ - - - - - . . | . . . . . . 3b^ . 3^ - 1#^! - - - . . | . . . . 4 . 6 . 7 - - - - - . .',
          second: '. . . . . . 1 . 1 - 3 - - - . . | . . . . . . . . . . . . . . . . | . . . . . . 1 . 1 - 7b_ - - - . . | . . . . 2 . 4 . 7 - - - - - . . |'
                  + '. . . . . . 1 . 1 - 3 - - - . . | . . . . 4 . 6 . 1^ - - - - - . . | . . . . . . 7 . 7 - 5 - - - . . | . . . . 2 . 4 . 2 - - - - - . .' },
        { id: 'jaz-h7b', loops: ['jaz-l7'], arps: ['jaz-r7b', 'jaz-a2', 'jaz-a5'], strategy: 'cell', about: 'its verse has the short-long, short-long of the first strain of Joplin\'s The Entertainer (1902), at half its speed and with its own notes; its chorus falls through the blue third to home, three times, and each time something else climbs back',
          verse: '. . . . . . . . 3b - 3 . 1 - - . | . . . . . . . . 3b - 1 . 6_ - - . | . . . . . . . . 3b - 3 . 5 - - . | . . . . . . . . . . . . . . . . |'
                 + '. . . . . . . . 3b - 3 . 1 - - . | . . . . . . . . 6b_ - - - - - - . | . . . . . . . . 5 - 3 . 1# - - . | . . . . . . . . 2 - 4 . 5 - - .',
          bridge: '. . 3 . 5 - - . 3 . 5 - 6 - - . | . . . . . . . . 5 - 3b . 1 - - . | . . 1 . 3 - - . 1 . 3 - 4# - - . | . . . . . . . . 5 - 4 . 2 - - .',
          chorus: '5! - - . 3 . 3b . 1 - - - - - . . | . . . . 1 . 3 . 6 - - - - - . . | 5! - - . 3 . 3b . 1 - - - - - . . | . . . . . . . . . . . . . . . . |'
               + '5! - - . 3 . 3b . 1 - - - - - . . | . . . . 1 . 4 . 7b - - - - - . . | 7! - - . 5 . 3 . 1# - - - - - . . | . . . . 1 . 2 . 5 - - - - - . .',
          again: '5! - - . 3 . 3b . 1 - - - - - . . | . . . . 4 . 7b . 2^! - - - - - . . | 2^ - - . 7 . 5 . 3 - - - - - . . | . . . . 2 . 4 . 7 - - - - - . .',
          last: '5! - - . 3 . 3b . 1 - - - - - . . | . . . . 1 . 3b . 6 - - - - - . . | 5! - - . 3 . 3b . 1 - - - - - . . | . . . . . . 2 . 5 - - - - - . . |'
             + '5! - - . 3 . 3b . 1 - - - - - . . | . . . . 4 . 6 . 1^ - - - - - . . | 3^! - - . 2^ . 7 . 5 - - - - - . . | . . . . 5 . 6 . 7 - - - - - . .',
          verse2: '. . . . . . . . 3b - 3 . 1 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . 3b - 3 . 5 - - . | . . . . 6 - 5 . 4 - - - 2 - - . |'
                  + '. . . . . . . . 5 - 3 . 7b_ - - . | . . . . 3b - 1 . 2 - - - 4 - - . | . . . . . . . . 3 - 5 . 6 - - . | . . . . 4 - 2 . 7_ - - - - . . .',
          second: '7b_ - - - . . . . . . 5_ - - - . . | . . . . . . . . . . 3b . 1 - - - | 7b_ - - - . . . . . . 5_ - - - . . | 1 - - - - - . . 7_ - . 2 - - . . |'
                + '7b_ - - - . . . . . . 5_ - - - . . | . . 1 - - - - - 6 - . 5 - - . . | 3 - - - - - 2 - 1# - - - - - . . | 1 - - - - - - - 2 - - - - - . .' },
        { id: 'jaz-h7g', loops: ['jaz-l7'], arps: ['jaz-r7g', 'jaz-a2', 'jaz-a5'], strategy: 'groove', about: 'the blues plays itself; one slide into the third, and the same slide falling home, with a long note over the turnaround. The second chorus answers it a third higher, and again where the fourth goes minor; the last one goes up to the seventh and climbs out',
          verse: '. . . . . . . . . . . . . . . . | . . . . . . . . . . 1 . 3b - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . 1 . 2 - - - |'
                 + '. . . . . . . . . . . . . . . . | . . . . . . . . . . 3b . 1 - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . 1 . 4 - - -',
          chorus: '. . 3b . 3 - - - - . . . . . . . | . . . . . . . . . . . . . . . . | . . 5 . 3 - - - - . . . . . . . | . . . . . . . . . . . . . . . . |'
                  + '. . 3b . 3 - - - - . . . . . . . | . . . . 4 - . . 6b! - - - - . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 7_ - - - - . . .',
          again: '. . 3b . 3 - - - - . . . . . . . | . . . . . . . . . . . . . . . . | . . 5 . 6 - - - - . . . . . . . | . . . . . . . . . . . . . . . . |'
                 + '. . 3b . 3 - - - - . . . . . . . | . . . . 6b - . . 1^! - - - - . . . | . . . . . . . . . . . . . . . . | . . . . 6 - . . 7 - - - - . . .',
          verse2: '. . . . . . . . . . . . . . . . | . . . . . . . . 3b . 1 . 6_ - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . 2 . 5_ - - - |'
                  + '. . . . . . . . . . . . . . . . | . . . . . . . . 3b . 1 . 2 - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . 4 . 5 - - -',
          last: '. . 3b . 3 - - - - . . . . . . . | . . . . . . . . . . . . . . . . | . . 5 . 7b - - - - . . . . . . . | . . . . . . . . . . . . . . . . |'
                + '. . 3b . 3 - - - - . . . . . . . | . . 5 . 6 - - - - . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 6 - . . 2^ - - - - . . .' },

        // ---- i7 bVImaj9 ii7+V7 i7+IV9
        { id: 'jaz-h8a', loops: ['jaz-l8'], arps: ['jaz-r8', 'jaz-a2', 'jaz-a1'], strategy: 'cell', about: 'a small arch that stops a step above where it began; the first reply goes down and the next one climbs over it. The verse holds its first note and lets it down',
          verse: '1 - - - - - 7_ . 5_ - - - . . . . | . . . . . . . . . . . . . . . . | 1 - - - - - 2 . 7#_ - - - . . . . | . . . . . . . . 3 . 1 . 6_ - - . |'
                 + '1 - - - - - 7_ . 5_ - - - . . . . | . . . . . . . . 7_ . 2 . 4 - - . | 4 - - - - - 2 . 7#_ - - - . . . . | . . . . . . . . 2 . 4 . 5 - - .',
          bridge: '2 - 4 - 6 - - - - - . . 4 - . . | . . . . . . . . 5 . 3 - 1 - - . | 2 - 4 - 7 - - - - - . . 5 - . . | . . . . . . . . 4 . 2 - 7#_ - - .',
          chorus: '. . . . 3 . 5 - 4! - - - . . . . | . . . . 4 . 2 . 1 - - - - - . . | . . . . 3 . 5 - 4! - - - . . . . | . . . . . . . . . . . . . . . . |'
                  + '. . . . 3 . 5 - 4! - - - . . . . | . . . . 5 . 7 . 2^! - - - - - . . | . . . . 1^ . 6 - 4 - - - . . . . | 2 - - - . . . . 5 - - - . . . .',
          again: '. . . . 3 . 5 - 4! - - - . . . . | . . . . . . . . . . . . . . . . | . . . . 3 . 5 - 4! - - - . . . . | . . . . 4 . 5 . 3 - - - - - . . |'
                 + '. . . . 3 . 5 - 4! - - - . . . . | . . . . 7 . 1^ . 2^! - - - - - . . | . . . . 2^ . 1^ - 6 - - - . . . . | 7# - - - . . . . 5 - - - . . . .',
          last: '. . . . 3 . 5 - 4! - - - . . . . | . . . . 4 . 3 . 5 - - - - - . . | . . . . 3 . 5 - 4! - - - . . . . | . . . . 5 . 4 . 6 - - - - - . . |'
                + '. . . . 3 . 5 - 4! - - - . . . . | . . . . 3 . 5 . 1^ - - - - - . . | . . . . 2^ . 4^ - 2^! - - - . . . . | 1^ - - - . . 7 . 1^ - - - - - . .',
          verse2: '1 - - - - - 7_ . 5_ - - - . . . . | . . . . . . . . 1 . 3 . 5 - - . | 4 - - - - - 6 . 5 - - - . . . . | . . . . . . . . . . . . . . . . |'
                  + '3 - - - - - 4 . 1 - - - . . . . | . . . . . . . . 4 . 2 . 7_ - - . | 1 - - - - - 2 . 4 - - - . . . . | . . . . . . . . 4 . 2 . 7#_ - - .',
          second: '. . . . 1 . 3 - 7_ - - - . . . . | . . . . 7_ . 1 . 3 - - - - - . . | . . . . . . . . 2 - - - - . . . | . . . . 3 . 2 . 1 - - - 3 - . . |'
                + '. . . . 7_ . 7_ - 2 - - - . . . . | . . . . 3 . 5 . 5 - - - - - . . | . . . . 6 . 6 - 7# - - - . . . . | 5 - - - . . 4 . 5 - - - - - . .' },
        { id: 'jaz-h8b', loops: ['jaz-l8'], arps: ['jaz-r8b', 'jaz-a2', 'jaz-a1'], strategy: 'bones', about: 'the long, skip and long of the Bridal Chorus from Wagner\'s Lohengrin (1850), its own notes: a dip and a return, silence, then the same dip a step higher finds the way home',
          verse: '. . . . . . . . 3 . 4 - 1 - - - | - - . . . . . . . . . . . . . . | . . . . . . . . 3 . 4 - 2 - - - | - - . . . . 4 . 3 - 1 - - - . . |'
                + '. . . . . . . . 3 . 4 - 5 - - - | - - . . . . 5 . 4 - 2 - - - . . | . . . . . . . . 3 . 4 - 2 - - - | - - . . . . 3 . 2 - 5_ - - - . .',
          bridge: '. . . . 6 - - . 4 - - 6 1^ - - - | - - . . . . . . 5 - - . 3 - - . | . . . . 5 - - . 4 - - 5 7 - - - | . . . . . . . . 5 - - . 4 - - .',
          verse2: '. . . . . . . . 3 . 4 - 5 - - - | - - . . . . 4 . 3 - 1 - - - . . | . . . . . . . . 3 . 4 - 2 - - - | . . . . . . . . . . . . . . . . |'
                + '. . . . . . . . 3 . 4 - 7 - - - | - - . . . . 5 . 4 - 2 - - - . . | . . . . . . . . 3 . 4 - 2 - - - | - - . . . . 3 . 2 - 5_ - - - . .',
          chorus: '5! - - . 2 - - 4 5 - - - - . . . | . . . . . . . . 4 - 2 - 1 - . . | 5! - - . 2 - - 4 5 - - - - . . . | . . . . . . . . . . . . . . . . |'
                  + '5! - - . 2 - - 4 5 - - - - . . . | . . . . 5 - 7 - 2^! - - - - - . . | 6! - - . 4 - - 6 1^ - - - - . . . | 7# - - - - . . . . . . . . . . .',
          again: '5! - - . 2 - - 4 5 - - - - . . . | . . . . . . . . . . . . . . . . | 5! - - . 2 - - 4 5 - - - - . . . | . . . . . . . . 5 - 4 - 3 - . . |'
                 + '5! - - . 2 - - 4 5 - - - - . . . | . . . . 7 - 1^ - 2^! - - - - - . . | 6! - - . 4 - - 6 2^ - - - - . . . | . . . . . . . . 7# - 4 - 5 - . .',
          last: '5! - - . 2 - - 4 5 - - - - . . . | . . . . . . . . . . . . . . . . | 1^! - - . 6 - - 7# 2^ - - - - . . . | 5 - - - - . . . . . . . . . . . |'
                + '5! - - . 2 - - 4 5 - - - - . . . | . . . . . . . . 5 - 7 - 1^ - . . | 2^! - - . 6 - - 1^ 2^ - - - - . . . | 1^ - - - - - - - . . . . . . . .',
          second: '. . . . . . . . . . . . . . . . | 1 - - . 5_ - - 7_ 1 - - - - . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 3 - 1 - 6_ - . . |'
                + '. . . . . . . . . . . . . . . . | 1 - - . 5_ - - . . . . . . . . . | . . . . . . . . 4 - - - - . . . | 5 - - - - . . . 3 - - - - . . .' },
        { id: 'jaz-h8c', loops: ['jaz-l8'], arps: ['jaz-r8c', 'jaz-a2', 'jaz-a1'], strategy: 'cell', about: 'a climb in two uneven steps; the reply comes down again, and the last question waits on the leading tone',
          verse: '. . . . . . 1 - 4 . 3 . 1 - - - | - - . . . . . . . . . . . . . . | . . . . . . 2 - 5 . 4 . 2 - - - | - - . . . . 1 . 6_ - - - - . . . |'
                 + '. . . . . . 1 - 4 . 3 . 1 - - - | - - . . 3 . 4 . 5 - - - - . . . | . . . . . . 6 - 5 . 4 . 2 - - - | . . . . 3 . 1 . 7#_ - - - - . . .',
          bridge: '. . 2^ . . 1^ . . 6 - - - - . . . | . . . . . . . . . . 5 . 3 - - . | . . 2^ . . 1^ . . 7 - - - - . . . | . . . . . . 6 . 4 . 2 - - - . .',
          verse2: '. . . . . . 1 - 4 . 3 . 1 - - - | - - . . 7_ . 1 . 5_ - - - - . . . | . . . . . . 2 - 4 . 5 . 7#_ - - - | . . . . . . . . . . . . . . . . |'
                  + '. . . . . . 5 - 7 . 5 . 3 - - - | . . . . 4 . 5 . 2 - - - - . . . | . . . . . . 2 - 5 . 4 . 2 - - - | - - . . 1 . 3 . 4 - - - - . . .',
          chorus: '5 . . 1^ . . 2^! - - - - . . . . . | . . . . 1^ . 7 . 4 - - - - . . . | 5 . . 1^ . . 2^! - - - - . . . . . | . . . . . . . . . . . . . . . . |'
                  + '5 . . 1^ . . 2^! - - - - . . . . . | . . . . 1^ . 2^ . 4^! - - - - . . . | 2^ . . 1^ . . 6 - - - - . . . . . | . . . . 4 . 5 . 7# - - - - . . .',
          again: '5 . . 1^ . . 2^! - - - - . . . . . | . . . . . . . . . . . . . . . . | 5 . . 1^ . . 2^! - - - - . . . . . | . . . . 1^ . 7 . 5 - - - - . . . |'
                 + '5 . . 1^ . . 2^! - - - - . . . . . | . . . . 3^ . 2^ . 4^! - - - - . . . | 2^ . . 1^ . . 4 - - - - . . . . . | . . . . 2^ . 1^ . 7# - - - - . . .',
          last: '5 . . 1^ . . 2^! - - - - . . . . . | . . . . 1^ . 2^ . 3^ - - - - . . . | 5 . . 1^ . . 2^! - - - - . . . . . | . . . . 3^ . 1^ . 6 - - - - . . . |'
                + '5 . . 1^ . . 2^! - - - - . . . . . | . . . . 3^ . 2^ . 1^ - - - - . . . | 1^ . . 2^ . . 4^! - - - - . . . . . | 3^ - - - . . 2^ . 1^ - - - - . . .',
          second: '3 . . 5 . . 7 - - - - . . . . . | . . . . 5 . 7 . 1^ - - - - . . . | 4 . . 6 . . 4 - - - - . . . . . | . . . . 1^ . 6 . 4 - - - - . . . |'
                + '2 . . 4 . . 7 - - - - . . . . . | . . . . 1^ . 7 . 5 - - - - . . . | 4 . . 6 . . 2^ - - - - . . . . . | 1^ - - - . . 7 . 5 - - - - . . .' },
        // ---- Imaj9 iii7 IVmaj9 iv6, Imaj9 iii7 ii7 V9sus4
        { id: 'jaz-h9a', loops: ['jaz-l9'], arps: ['jaz-r9a', 'jaz-a4', 'jaz-a3'], strategy: 'cell', about: 'a note, a skip down out of it and back: the same three over every chord that falls away under them; the reply has another ending each time, and the borrowed fourth bends it',
          verse: '3 - . 1 3 - - - - - . . . . . . | . . . . 2 - 3 - 5 - - - - - . . | 3 - . 1 3 - - - - - . . . . . . | . . . . 1 - 2 - 1 - - - - - . . |'
               + '3 - . 1 3 - - - - - . . . . . . | . . . . 3 - 5 - 7 - - - - - . . | 6 - . 4 6 - - - - - . . . . . . | . . . . 5 - 4 - 2 - - - - - . .',
          bridge: '1^ - . 6 1^ - - - - - . . . . . . | . . . . . . . . 7 - . 5 7 - - . | 6 - . 4 6 - - - - - . . . . . . | . . . . . . . . 5 - . 4 2 - - .',
          verse2: '3 - . 1 3 - - - - - . . . . . . | . . . . 5 - 7 - 5 - - - - - . . | 4 - . 1 4 - - - - - . . . . . . | . . . . 4 - 6b - 4 - - - - - . . |'
                + '3 - . 1 3 - - - - - . . . . . . | . . . . 2 - 3 - 5 - - - - - . . | 4 - . 2 4 - - - - - . . . . . . | . . . . 5 - 6 - 4 - - - - - . .',
          chorus: '. . 5 - . 3 5! - - - - - . . . . | . . . . . . 2 . 3 - 7_ - - - . . | . . 5 - . 3 5! - - - - - . . . . | . . . . . . . . . . . . . . . . |'
                  + '. . 5 - . 3 5! - - - - - . . . . | . . . . . . 5 . 7 - 2^! - - - . . | . . 1^ - . 6 1^ - - - - - . . . . | . . . . . . 6 . 4 - 2 - - - . .',
          again: '. . 5 - . 3 5! - - - - - . . . . | . . . . . . . . . . . . . . . . | . . 5 - . 3 5! - - - - - . . . . | . . . . . . 4 . 5 - 1^ - - - . . |'
                 + '. . 5 - . 3 5! - - - - - . . . . | . . . . . . 7 . 1^ - 2^! - - - . . | . . 1^ - . 6 1^ - - - - - . . . . | . . . . . . 1^ . 6 - 5 - - - . .',
          last: '. . 5 - . 3 5! - - - - - . . . . | . . . . . . 5 . 7 - 2^ - - - . . | . . 5 - . 3 5! - - - - - . . . . | . . . . . . 1^ . 6b - 4 - - - . . |'
               + '. . 5 - . 3 5! - - - - - . . . . | . . . . . . 5 . 6 - 1^ - - - . . | . . 1^ - . 6 1^! - - - - - . . . . | . . . . . . 1^ . 2^ - 7 - - - . .',
          second: '. . . . . . . . . . 6_ - 1 - . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 1 - . 6_ 1 - | . . . . . . . . . . . . . . . . |'
                 + '. . . . . . . . . . 1 - 3 - . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 4 - . 2 4 - | . . . . . . . . . . . . . . . .' },
        { id: 'jaz-h9b', loops: ['jaz-l9'], arps: ['jaz-r9b', 'jaz-a4', 'jaz-a3'], strategy: 'bones', about: 'the two long notes and the quick ones after them of Swing Low, Sweet Chariot (spiritual, 1860s), its own notes: down a third and wait; each time the first note stands a step higher',
          verse: '. . 5_ - 7_ - 3 - - - - - . . . . | . . . . . . . . . . . . . . . . | . . 6_ - 1 - 3 - - - - - . . . . | . . . . . . . . 2 - 1 - 6b_ - - . |'
                 + '. . 5_ - 7_ - 3 - - - - - . . . . | . . . . . . . . 3 - 2 - 7_ - - . | . . 6_ - 1 - 4 - - - - - . . . . | . . . . . . . . 4 - 2 - 1 - - .',
          bridge: '. . . . 1^ - - - 6 - - - - - . . | . . . . . . . . 5 - 5 . 2 - - . | . . . . 6 - - - 4 - - - - - . . | . . . . . . . . 5 - 5 . 4 - - .',
          verse2: '. . 5_ - 7_ - 3 - - - - - . . . . | . . . . . . . . 3 - 5 - 2 - - . | . . 1 - 3 - 5 - - - - - . . . . | . . . . . . . . . . . . . . . . |'
                  + '. . 7_ - 2 - 5 - - - - - . . . . | . . . . . . . . 5 - 3 - 2 - - . | . . 1 - 2 - 6 - - - - - . . . . | . . . . . . . . 5 - 4 - 2 - - .',
          chorus: '5! - - - - - 3 - - - - - . . . . | . . . . 2 - 2 . 3 - 5 - - - . . | 6! - - - - - 3 - - - - - . . . . | . . . . . . . . . . . . . . . . |'
                  + '1^! - - - - - 6 - - - - - . . . . | . . . . 5 - 5 . 7 - 2^! - - - . . | 1^! - - - - - 4 - - - - - . . . . | . . . . 4 - 4 . 2 - 5 - - - . .',
          again: '5! - - - - - 3 - - - - - . . . . | . . . . . . . . . . . . . . . . | 6! - - - - - 3 - - - - - . . . . | . . . . 4 - 4 . 5 - 6 - - - . . |'
                 + '1^! - - - - - 6 - - - - - . . . . | . . . . 7 - 7 . 1^ - 2^! - - - . . | 2^! - - - - - 1^ - - - - - . . . . | . . . . 1^ - 1^ . 6 - 7 - - - . .',
          last: '5! - - - - - 3 - - - - - . . . . | . . . . 2 - 2 . 5 - 7 - - - . . | 6! - - - - - 3 - - - - - . . . . | . . . . 4 - 4 . 6b - 1^ - - - . . |'
               + '1^! - - - - - 6 - - - - - . . . . | . . . . 6 - 6 . 1^ - 4# - - - . . | 2^! - - - - - 1^ - - - - - . . . . | . . . . 6 - 6 . 7 - 2^ - - - . .',
          second: '. . . . . . . . . . . . . . . . | . . . . . . . . . . 7_ - - - . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 4 - - - . . |'
                 + '. . . . . . . . . . . . . . . . | . . . . . . . . . . 1 - - - . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 4 - - - . .' },
        { id: 'jaz-h9c', loops: ['jaz-l9'], arps: ['jaz-r9c', 'jaz-a4', 'jaz-a3'], strategy: 'cell', about: 'it waits for half the bar, leaps a sixth and sinks a step as the chord turns; the borrowed fourth makes the same fall go further',
          verse: '3 - - . 2 - 5_ - - - - . . . . . | . . . . . . . . . . 7_ - 2 - . . | 3 - - . 2 - 1 - - - - . . . . . | . . . . . . . . . . 1 - 6b_ - . . |'
                 + '3 - - . 2 - 5_ - - - - . . . . . | . . . . . . . . . . 2 - 5 - . . | 4 - - . 3 - 1 - - - - . . . . . | . . . . . . . . . . 2 - 4 - . .',
          bridge: '. . . . 1^ . 3 - - - - - . . . . | . . . . . . . . . . 2 . 7 - - - | - - 6 - - - . . 4 - - - . . . . | . . . . . . . . . . 1 . 6 - - .',
          verse2: '3 - - . 2 - 5_ - - - - . . . . . | . . . . . . . . . . . . . . . . | 3 - - . 5 - 1 - - - - . . . . . | . . . . . . . . . . 2 - 6b - . . |'
                  + '5 - - . 3 - 2 - - - - . . . . . | . . . . . . . . . . 3 - 7_ - . . | 6 - - . 4 - 2 - - - - . . . . . | . . . . . . . . . . 1 - 2 - . .',
          chorus: '. . . . . . . . 3 . 1^! - - - - - | - - 7 - - - - - . . . . . . . . | . . . . . . . . 3 . 1^! - - - - - | - - - - . . . . . . . . . . . . |'
                  + '. . . . . . . . 3 . 1^! - - - - - | - - 7 - - - . . 5 . 2^! - - - - - | - - 1^ - - - . . 4 . 6 - - - - - | - - 5 - - - - - . . . . . . . .',
          again: '. . . . . . . . 3 . 1^! - - - - - | - - 7 - - - - - . . 5 - 3 - . . | . . . . . . . . 3 . 1^! - - - - - | - - 2^ - - - - - . . . . . . . . |'
                 + '. . . . . . . . 3 . 1^! - - - - - | - - 7 - - - . . 7 . 2^! - - - - - | - - 1^ - - - . . 6 . 4 - - - - - | - - 7 - - - - - . . . . . . . .',
          last: '. . . . . . . . 3 . 1^! - - - - - | - - 7 - - - - - . . . . . . . . | . . . . . . . . 3 . 1^! - - - - - | - - 6b - - - - - . . 1^ - 4 - . . |'
               + '. . . . . . . . 3 . 1^! - - - - - | - - 7 - - - - - . . . . . . . . | . . . . . . . . 4 . 2^! - - - - - | - - 7 - - - - - . . 6 - 7 - . .',
          second: '. . . . . . . . . . . . . . . . | . . . . . . . . . . 5_ - 7_ - . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 1 - 2 - . . |'
                 + '. . . . . . . . . . . . . . . . | . . . . . . . . 2 . 4# - - - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        // ---- i11 iv7 VII9 IIImaj9+VImaj9, ii7b5 V7 i7 ii7b5+V7
        { id: 'jaz-h10a', loops: ['jaz-l10'], arps: ['jaz-r10a', 'jaz-a3', 'jaz-a5'], strategy: 'cell', about: 'two taps on one note, a step up to a long one and back: a fourth higher the last time. The first answer falls to home, the next climbs to it. The verse lets a third down, a step lower each time',
          verse: '. . . . 3 - - - 1 - - - - - . . | . . . . . . . . 1 . 3 . 4 - - - | . . . . 2 - - - 7_ - - - - - . . | . . . . . . . . . . . . . . . . |'
                 + '. . . . 4 - - - 2 - - - - - . . | . . . . . . . . 4 . 2 . 7#_ - - - | . . . . 3 - - - 1 - - - - - . . | . . . . . . . . 2 . 4 . 5 - - -',
          bridge: '. . . . 5 - - - 3 - - - - - . . | . . . . . . . . 5 . 5 . 7 - - - | . . . . 6 - - - 4 - - - - - . . | . . . . . . . . 4 . 4 . 2 - - -',
          verse2: '. . . . 3 - - - 1 - - - - - . . | . . . . . . . . . . . . . . . . | . . . . 4 - - - 2 - - - - - . . | . . . . . . . . 3 . 5 . 7 - - - |'
                  + '. . . . 6 - - - 4 - - - - - . . | . . . . . . . . 5 . 4 . 2 - - - | . . . . 5 - - - 3 - - - 1 - - - | . . . . . . . . 4 . 2 . 5 - - -',
          chorus: '5 . 5 . 7! - - - - - 5 - - - . . | . . . . . . 4 . 3 - 1 - - - . . | 5 . 5 . 7! - - - - - 5 - - - . . | . . . . . . . . . . . . . . . . |'
                  + '5 . 5 . 7! - - - - - 5 - - - . . | . . . . . . 4 . 6 - 1^ - - - . . | 1^ . 1^ . 2^! - - - - - 1^ - - - . . | . . . . . . 2^ . 7# - 5 - - - . .',
          again: '5 . 5 . 7! - - - - - 5 - - - . . | . . . . . . . . . . . . . . . . | 5 . 5 . 7! - - - - - 5 - - - . . | . . . . . . 1^ . 7 - 4 - - - . . |'
                 + '5 . 5 . 7! - - - - - 5 - - - . . | . . . . . . 6 . 4 - 1^ - - - . . | 1^ . 1^ . 2^! - - - - - 6 - - - . . | . . . . . . 5 . 7# - 2^ - - - . .',
          last: '5 . 5 . 7! - - - - - 5 - - - . . | . . . . . . 4 . 6 - 1^ - - - . . | 5 . 5 . 7! - - - - - 5 - - - . . | . . . . . . 5 . 7 - 2^ - - - . . |'
                + '5 . 5 . 7! - - - - - 5 - - - . . | . . . . . . 6 . 1^ - 3^! - - - . . | 1^ . 1^ . 2^! - - - . . 7# - - - . . | . . . . . . 5 . 7 - 1^ - - - . .',
          second: '. . . . . . . . . . . . . . . . | 1 . 1 . 3 - . . . . . . . . . . | . . . . . . . . . . . . . . . . | 2 . 2 . 4 - . . . . . . . . . . |'
                  + '. . . . . . . . . . . . . . . . | 1 . 1 . 4 - . . . . . . . . . . | . . . . . . . . . . . . . . . . | 3 . 3 . 1 - . . . . . . . . . .' },
        { id: 'jaz-h10b', loops: ['jaz-l10'], arps: ['jaz-r10b', 'jaz-a3', 'jaz-a5'], strategy: 'cell', about: 'a step up and a fall of a fourth, in threes to a long note; the answer says the same three notes quick, a fifth below, and home is where they fall to. The verse stretches them over the whole bar',
          verse: '3 - - - - . 4 - - - . . 1 - - - | . . . . . . . . . . . . . . . . | 1 - - - - . 2 - - - . . 6_ - - - | . . . . 5 - - - . . 3 - - - . . |'
                 + '2 - - - - . 4 - - - . . 1 - - - | . . . . 2 - - - . . 7#_ - - - . . | 3 - - - - . 4 - - - . . 1 - - - | . . . . 4 - - - . . 5 - - - . .',
          bridge: '. . . . 5 - - - . . 7 - - - - - | . . . . . . . . 5 - 4 . 2 - - - | . . . . 6 - - - . . 1^ - - - - - | . . . . . . . . 7# - 5 . 4 - - -',
          verse2: '3 - - - - . 4 - - - . . 1 - - - | . . . . 4 - - - . . 6 - - - . . | 6 - - - - . 7 - - - . . 4 - - - | . . . . . . . . . . . . . . . . |'
                  + '6 - - - - . 4 - - - . . 2 - - - | . . . . 4 - - - . . 5 - - - . . | 3 - - - - . 5 - - - . . 1 - - - | . . . . 4 - - - . . 2 - - - . .',
          chorus: '. . 7 - . 1^ - . 5! - - - - - . . | . . . . . . . . 3 - 4 . 1 - - - | . . 7 - . 1^ - . 5! - - - - - . . | . . . . . . . . . . . . . . . . |'
                  + '. . 7 - . 1^ - . 5! - - - - - . . | . . . . . . . . 6 - 7 . 3^! - - - | . . 2^ - . 1^ - . 6 - - - - - . . | . . . . . . . . 4 - 5 . 2 - - -',
          again: '. . 7 - . 1^ - . 5! - - - - - . . | . . . . . . . . . . . . . . . . | . . 7 - . 1^ - . 5! - - - - - . . | . . . . . . . . 6 - 7 . 4 - - - |'
                 + '. . 7 - . 1^ - . 5! - - - - - . . | . . . . . . . . 6 - 1^ . 3^! - - - | . . 1^ - . 2^ - . 6 - - - - - . . | . . . . . . . . 4 - 5 . 7# - - -',
          last: '. . 7 - . 1^ - . 5! - - - - - . . | . . . . . . . . 3 - 4 . 6 - - - | . . 7 - . 1^ - . 5! - - - - - . . | . . . . . . . . 5 - 7 . 2^ - - - |'
                + '. . 7 - . 1^ - . 5! - - - - - . . | . . . . . . . . 1^ - 2^ . 3^! - - - | . . 2^ - . 1^ - . 7# - - - - - . . | 1^ - - - - - . . 3 - 4 . 1 - - -',
          second: '. . . . . . . . . . . . . . . . | . . 1 - 1 . 6_ - - . . . . . . . | . . . . . . . . . . . . . . . . | . . 2 - 4 . 7_ - - . . . . . . . |'
                  + '. . . . . . . . . . . . . . . . | . . 3 - 4 . 1 - - . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        { id: 'jaz-h10c', loops: ['jaz-l10'], arps: ['jaz-r10c', 'jaz-a3', 'jaz-a5'], strategy: 'cell', about: 'one tap and a jump of a fourth to a long note that drops a fifth: open, with a stepwise answer; the last time the jump is a sixth, and it only leans down a step. The verse picks up at the end of the bar and lets two long notes down',
          verse: '. . . . . . . . . . . . 5_ . 7_ . | 1 - - - - - 3 - - - . . . . . . | . . . . . . . . . . . . 4 . 3 . | 2 - - - - - 7_ - . . . . . . . . |'
                 + '. . . . . . . . . . . . 1 . 2 . | 4 - - - - - 2 - - - . . . . . . | . . . . . . . . . . . . 5_ . 7_ . | 1 - - - - - - - . . 7#_ - - - . .',
          bridge: '5 - - - - - 3 - - - . . 4 . 5 . | 7 - - - - - 5 - - - . . . . . . | 6 - - - - - 4 - - - . . 3 . 4 . | 5 - - - - - 4 - - - 2 - - - . .',
          verse2: '. . . . . . . . . . . . 5_ . 7_ . | 3 - - - - - 1 - - - . . . . . . | . . . . . . . . . . . . 2 . 4 . | 5 - - - - - 3 - . . . . . . . . |'
                  + '. . . . . . . . . . 2 . 4 . 6 . | 5 - - - - - 2 - - - . . . . . . | . . . . . . . . . . . . 5_ . 1 . | 4 - - - - - 2 - - - . . . . . .',
          chorus: '5 . 1^! - - - - - 4 - - - . . . . | . . . . 4 - 3 . . . 1 - - - . . | 5 . 1^! - - - - - 4 - - - . . . . | . . . . . . . . . . . . . . . . |'
                  + '5 . 1^! - - - - - 4 - - - . . . . | . . . . 6 - 1^ . . . 3^! - - - . . | 4 . 2^! - - - - - 1^ - - - . . . . | . . . . 5 - 4 . . . 2 - - - . .',
          again: '5 . 1^! - - - - - 4 - - - . . . . | . . . . . . . . . . . . . . . . | 5 . 1^! - - - - - 4 - - - . . . . | . . . . 6 - 4 . . . 2 - - - . . |'
                 + '5 . 1^! - - - - - 4 - - - . . . . | . . . . 1^ - 2^ . . . 3^! - - - . . | 4 . 2^! - - - - - 1^ - - - . . . . | . . . . 5 - 7# . . . 2^ - - - . .',
          last: '5 . 1^! - - - - - 4 - - - . . . . | . . . . 4 - 6 . . . 1^ - - - . . | 5 . 1^! - - - - - 4 - - - . . . . | . . . . 5 - 7 . . . 2^ - - - . . |'
                + '5 . 1^! - - - - - 4 - - - . . . . | . . . . 6 - 1^ . . . 4^! - - - . . | 4 . 2^! - - - - . 7# - - - . . . . | . . . . 7 - 5 . . . 1^ - - - . .',
          second: '. . . . . . . . . . . . 5_ . 7_ . | 1 - - . . . . . . . . . . . . . | . . . . . . . . . . . . 4 . 3 . | 2 - - . . . . . . . . . . . . . |'
                  + '. . . . . . . . . . . . 5_ . 1 . | 3 - - . . . . . . . . . . . . . | . . . . . . . . . . . . 2 . 4 . | 3 - - . . . . . . . . . . . . .' },
        // ---- i7 ii7 IIImaj9 IV9, v7 IV9 IIImaj9 ii7+V7
        { id: 'jaz-h11a', loops: ['jaz-l11'], arps: ['jaz-r11a', 'jaz-a1', 'jaz-a4'], strategy: 'cell', about: 'a note, a skip down, and the step under that coming back up to it; the first answer falls, the next climbs past it, and the last time the figure itself stands higher. The verse leaps up and settles, a stair higher each time as the chords climb',
          verse: '. . 1 - . . 5 - 3 - - - - - . . | . . . . . . . . . . . . . . . . | . . 2 - . . 5 - 4 - - - - - . . | . . . . . . 4 . 1 - 3 - - - . . |'
               + '. . 4 - . . 7 - 5 - - - - - . . | . . . . . . 5 . 4 - 1 - - - . . | . . 5 - . . 2 - 4 - - - - - . . | . . . . . . 1 . 4 - 2 - - - . .',
          bridge: '4 - - - - - 6 - - - . . . . . . | . . . . . . . . 5 . 3 . 1 - - . | 3 - - - - - 5 - - - . . . . . . | . . . . . . . . 4 . 2 . 5 - - .',
          verse2: '. . 1 - . . 5 - 3 - - - - - . . | . . . . . . 4 . 2 - 1 - - - . . | . . 2 - . . 7 - 5 - - - - - . . | . . . . . . . . . . . . . . . . |'
                + '. . 5 - . . 1^ - 7 - - - - - . . | . . . . . . 1^ . 5 - 4 - - - . . | . . 7 - . . 5 - 2 - - - - - . . | . . . . . . 1 . 2 - 5 - - - . .',
          chorus: '7! - - . 5 - - . . . 4 . 5 - - . | . . . . . . 4 . 3 . 2 - - - . . | 7! - - . 5 - - . . . 4 . 5 - - . | . . . . . . . . . . . . . . . . |'
                + '7! - - . 5 - - . . . 4 . 5 - - . | . . . . . . 5 . 7 - 2^ - - . . . | 1^! - - . 6b - - . . . 4 . 6b - - . | . . . . . . 5 . 4 - 2 - - - . .',
          again: '7! - - . 5 - - . . . 4 . 5 - - . | . . . . . . . . . . . . . . . . | 7! - - . 5 - - . . . 4 . 5 - - . | . . . . . . 2 . 4 - 7 - - - . . |'
               + '7! - - . 5 - - . . . 4 . 5 - - . | . . . . . . 7 . 5 - 2^ - - . . . | 1^! - - . 6b - - . . . 7 . 1^ - - . | . . . . . . 7# . 2^ - 5 - - - . .',
          last: '7! - - . 5 - - . . . 4 . 5 - - . | . . . . . . 4 . 5 - 6 - - - . . | 7! - - . 5 - - . . . 4 . 5 - - . | . . . . . . 4 . 6 - 1^ - - - . . |'
              + '7! - - . 5 - - . . . 4 . 5 - - . | . . . . . . 5 . 7 - 2^ - - . . . | 1^! - - . 6 - - . . . 5 . 4 - - . | . . . . 3 - - - - . 1 - - - . .',
          second: '. . . . . . . . . . . . . . . . | 6_ - - . 1 - . . . . . . . . . . | . . . . . . . . . . . . . . . . | 1 - - . 3 - . . . . . . . . . . |'
                + '. . . . . . . . . . . . . . . . | 7_ - - . 2 - . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        { id: 'jaz-h11b', loops: ['jaz-l11'], arps: ['jaz-r11b', 'jaz-a1', 'jaz-a4'], strategy: 'cell', about: 'five notes in threes, up a third and back a step, up a fourth and back a third; the answers come down the chord in threes too, and the sixth bar starts it higher and climbs out of it. The verse holds a note and lets it down by two steps, from a stair higher each time',
          verse: '. . 3 - - - - . 2 . 1 - - - . . | . . . . . . . . . . . . . . . . | . . 4 - - - - . 3 . 2 - - - . . | . . . . . . . . 1 . 4 - 3 - - . |'
               + '. . 5 - - - - . 4 . 2 - - - . . | . . . . . . . . 4 . 3 - 1 - - . | . . 5 - - - - . 4 . 7_ - - - . . | . . . . . . . . 7#_ . 2 - 4 - - .',
          bridge: '6 - - - - - - . 5 - 4 - - - . . | . . . . 1^ - . 5 - . 3 - - - . . | 5 - - - - - - . 3 - 1 - - - . . | . . . . 2 - . 4 - . 5 - - - . .',
          verse2: '. . 3 - - - - . 4 . 5 - - - . . | . . . . . . . . 4 . 2 - 1 - - . | . . 4 - - - - . 5 . 7 - - - . . | . . . . . . . . . . . . . . . . |'
                + '. . 7 - - - - . 5 . 4 - - - . . | . . . . . . . . 5 . 3 - 1 - - . | . . 4 - - - - . 5 . 2 - - - . . | . . . . . . . . 5 . 4 - 2 - - .',
          chorus: '3 - . 5 - . 4 - - . 7! . 5 - - . | . . . . . . . . . . . . . . . . | 3 - . 5 - . 4 - - . 7! . 5 - - . | . . . . 5 . . 4 . . 2 - - - . . |'
                + '3 - . 5 - . 4 - - . 7! . 5 - - . | 5 - . 1^ - . 7 - - . . . 2^ - - . | 1^ - - - - - 6b - - - . . . . . . | . . . . 4 . . 5 . . 2 - - - . .',
          again: '3 - . 5 - . 4 - - . 7! . 5 - - . | . . . . 7 . . 5 . . 2 - - - . . | 3 - . 5 - . 4 - - . 7! . 5 - - . | . . . . . . . . . . . . . . . . |'
               + '3 - . 5 - . 4 - - . 7! . 5 - - . | 5 - . 7 - . 2^ - - . . . 1^ - - . | 4 - - - - - 6b - - - . . . . . . | . . . . 5 . . 4 . . 7# - - - . .',
          last: '3 - . 5 - . 4 - - . 7! . 5 - - . | . . . . . . . . . . . . . . . . | 3 - . 5 - . 4 - - . 7! . 5 - - . | . . . . 4 . . 6 . . 1^ - - - . . |'
              + '3 - . 5 - . 4 - - . 7! . 5 - - . | 5 - . 1^ - . 7 - - . . . 2^ - - . | 1^ - - - - - 6 - 5 - - - . . . . | . . . . 4 . . 3 . . 1 - - - . .',
          second: '. . . . . . . . . . . . . . . . | . . . . 1 - . 2 - . 6_ - - - . . | . . . . . . . . . . . . . . . . | 1 - - . . . . . . . . . . . . . |'
                + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . 7#_ - 2 - | . . . . . . . . . . . . . . . .' },
        { id: 'jaz-h11c', loops: ['jaz-l11'], arps: ['jaz-r11c', 'jaz-a1', 'jaz-a4'], strategy: 'cell', about: 'the chorus: home held, and two steps down that hang over the next chord, answered by a climb back up; the verse starts low on the same long note',
          verse: '. . . . . . . . 1 . 3 - - . 5 - | - - - - - - . . . . . . . . . . | . . . . . . . . 1 . 3 - - . 5 - | - - - - - - . . 6 - - - . . . . |'
                + '. . . . . . . . 2 . 4 - - . 7 - | - - - - - - . . 6 - 5 - - - . . | . . . . . . . . 5 . 4 - - . 2 - | - - - - - - . . 7#_ . 2 - - - . .',
          bridge: '. . 6 . 5 . 4 - - - - - . . . . | . . . . . . . . 3 . 1 . 5 - - . | . . 5 . 4 . 3 - - - - - . . . . | . . . . . . . . 2 . 7#_ . 4 - - .',
          verse2: '. . . . . . . . 3 . 5 - - . 4 - | - - - - - - . . 2 . 1 - - - . . | . . . . . . . . 5 . 7 - - . 6 - | - - - - - - . . 4 . 6 - - - . . |'
                + '. . . . . . . . 7 . 5 - - . 1^ - | - - - - - - . . 5 . 4 - - - . . | . . . . . . . . 5 . 3 - - . 4 - | - - - - - - . . 5 . 2 - - - . .',
          chorus: '1^! - - - - . 7 - . . . . 5 - - - | - - - - . . . . 3 . 4 . 5 - - . | 1^! - - - - . 7 - . . . . 5 - - - | - - - - . . . . . . . . . . . . |'
                + '1^! - - - - . 7 - . . . . 5 - - - | - - - - . . . . 5 . 7 - 2^ - - . | 1^! - - - - . 6b - . . . . 4 - - - | - - - - . . . . 5 . 4 . 2 - - .',
          again: '1^! - - - - . 7 - . . . . 5 - - - | - - - - . . . . . . . . . . . . | 1^! - - - - . 7 - . . . . 5 - - - | - - - - . . . . 4 . 5 . 7 - - . |'
                + '1^! - - - - . 7 - . . . . 5 - - - | - - - - . . . . 7 . 2^ - 1^ - - . | 1^! - - - - . 6b - . . . . 4 - - . | . . . . . . . . 2 . 4 - 5 - - .',
          last: '1^! - - - - . 7 - . . . . 5 - - - | - - - - . . . . 4 . 6 . 1^ - - . | 1^! - - - - . 7 - . . . . 5 - - - | - - - - . . 1^ - 6 - - . 4 - - . |'
                + '1^! - - - - . 7 - . . . . 5 - - - | - - - - . . . . 5 . 7 - 2^ - - . | 1^! - - - - . 6 - . . . . 4 - - - | - - . . 3 - - - - . 1 - - - . .',
          second: '. . . . . . . . . . . . . . . . | . . . . 2 - 1 - . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
                + '. . . . . . . . . . . . . . . . | . . . . 4 - 2 - . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
    ],

    pockets: [
        // the plain walk: a second kick on three and its and
        { id: 'jaz-p1', feel: ['stroll', 'bright'],
          intro:  { hat: 'x...x..ox...x..o', perc: '..o...o...o...o.', kick: 'X.......x.x.....', snare: '....x.......x...' },
          verse:  { kick: 'X.......x.x.....|X.....x...x.....', snare: '....X.......X...|....X..o....X...', hat: 'x.o.x.o.x.o.x.o.', perc: '..o...o...o...o.' },
          verse2: { kick: 'X.....x.x.......|X.......x.x...x.', snare: '....X..o....X...|....X.......X..o', hat: 'x.oox.o.x.oox.o.', perc: '..x...o...x...o.' },
          chorus: { kick: 'X.......x.x.....|X.....x...x...x.', snare: '....X..o....X...|....X..o.o..X..o', hat: 'X.o.x.o.X.o.x.oo', perc: '..x...x...x...x.' },
          lift:   { hat: 'X.oox.o.X.oox.oo', kick: 'X.x.....x.x.....|X.....x.x.x...x.', perc: 'o.x.o.x.o.x.o.x.' },
          fill:   { kick: 'X.....x.........', snare: '....X..o......xX', hat: 'x.o.x...........', perc: '..o.............' },
          fill2:  { kick: 'X.......x.......', snare: '....X.....x.oxX.', hat: 'x.o.x.o.........' },
          turn:   { kick: 'X.......x.......', snare: '....X..o..xoX...', hat: 'X.o.x.o.x.......' },
          count:  { hat: 'x.o.x.o.x.o.x.o.|x...x...........', kick: 'X...............|X...............', snare: '................|....x..o.ox.XxX.' },
          stop:   { kick: 'X...............', hat: 'x...x...x...x...' },
          break:  { hat: 'x...x..ox...x..o', perc: '..o...o...o...o.', kick: 'x...............' },
          again:  { kick: 'X.....x...x.....|X.......x.x...x.', snare: '....X..o.o..X...|....X....o..X..o' } },
        // three, three and two under a hat that never stops
        { id: 'jaz-p2', feel: ['blue', 'stroll'],
          intro:  { hat: 'x.o.x.o.x.o.x.o.', perc: '....o.......o...', kick: 'X..x..x.........' },
          verse:  { kick: 'X..x..x...x.....|X..x......x.....', snare: '....X.......X...|....X.......X..o', hat: 'x.x.o.x.x.x.o.x.', perc: '..o...o...o...o.' },
          verse2: { kick: 'X..x......x.....|X..x..x...x..x..', snare: '....X.......X..o|....X..o....X...', hat: 'x.x.o.xox.x.o.x.', perc: '..o...x...o...x.' },
          chorus: { kick: 'X..x..x...x.....|X..x..x...x..x..', snare: '....X..o....X...|....X....o..X..o', hat: 'x.xoo.x.x.xoo.x.', perc: '..x...x...x...x.' },
          lift:   { hat: 'x.xoo.xox.xoo.xo', kick: 'X..x..x.x.x.....|X..x..x...x..x..', perc: '..x..ox...x..ox.' },
          fill:   { kick: 'X..x..x.........', snare: '....X.....o.x.xX', hat: 'x.x.o...........' },
          fill2:  { kick: 'X..x............', snare: '....X..x..x.X...', hat: 'x.x.............' },
          turn:   { kick: 'X..x..x.........', snare: '....X..o....X.xo', hat: 'x.x.o.x.x.......' },
          count:  { hat: 'x.x.o.x.x.x.o.x.|x...x...........', kick: 'X...............|X...............', snare: '................|....x..x..x.Xoxx' },
          stop:   { kick: 'X...............', hat: 'x...x...x...x...' },
          break:  { hat: 'x.o.x.o.x.o.x.o.', perc: '....o.......o...' },
          again:  { kick: 'X..x......x..x..|X..x..x...x.....', snare: '....X....o..X...|....X..o....X.o.' } },
        // the ride: ding, ding-a-ding, and the kick keeps out of the way
        { id: 'jaz-p3', feel: ['late', 'stroll'],
          intro:  { hat: 'x...x..ox...x..o', perc: '....x.......x...', kick: 'X...............' },
          verse:  { kick: 'X.........x.....|X.....x.........', snare: '....X.......X...|....X.......X.o.', hat: 'x...x..ox...x..o', perc: '..o...o...o...o.' },
          verse2: { kick: 'X.....x.........|X.........x...x.', snare: '....X.......X.o.|....X..o....X...', hat: 'x...x..ox...x.oo', perc: 'o.x...x...x...x.' },
          chorus: { kick: 'X.........x.....|X.....x...x.....', snare: '....X..o....X...|....X..o.o..X...', hat: 'X...x..oX...x..o', perc: 'o.x.o.x.o.x.o.x.' },
          lift:   { hat: 'X.o.x..oX.o.x.oo', kick: 'X.....x...x.....|X.x...x...x...x.', perc: 'o.xoo.x.o.xoo.x.' },
          fill:   { kick: 'X...............', snare: '....X..o.o....o.', hat: 'x...x...........' },
          fill2:  { kick: 'X.....x.........', snare: '....X....oo.X.o.', hat: 'x...x..ox.......' },
          turn:   { kick: 'X.........x.....', snare: '....X..o.o.oX...', hat: 'X...x..ox...X...' },
          count:  { hat: 'x...x..ox...x..o|x...x...........', kick: 'X...............|X...............', snare: '................|....x.....o.x.oX' },
          stop:   { kick: 'X...............', hat: 'x...x...x...x...' },
          break:  { hat: 'x...x..ox...x..o', perc: '....o.......o...', kick: 'x...............' },
          again:  { kick: 'X.....x...x.....|X.........x...x.', snare: '....X....o..X...|....X..o....X.o.' } },
        // two quick kicks at the top of the bar, straight eighths
        { id: 'jaz-p4', feel: ['bright', 'blue'],
          intro:  { hat: 'x.x.x.x.x.x.x.x.', perc: '..o...o...o...o.', kick: 'X.x.......x.....', snare: '....x.......x...' },
          verse:  { kick: 'X.x.......x.....|X.x...x...x.....', snare: '....X.......X...', hat: 'x.o.x.x.x.o.x.x.', perc: '......o.......o.' },
          verse2: { kick: 'X.x...x.........|X.x.......x...x.', snare: '....X.......X..o|....X....o..X...', hat: 'x.oox.x.x.o.x.x.', perc: '..o...x...o...x.' },
          chorus: { kick: 'X.x.......x.....|X.x...x...x...x.', snare: '....X....o..X...|....X..o....X.oo', hat: 'X.o.x.x.X.oox.x.', perc: '..o...x...o...x.' },
          lift:   { hat: 'X.oox.x.X.oox.xo', kick: 'X.x...x...x.....|X.x...x.x.x...x.', perc: 'o.x.o.x.o.x.o.x.' },
          fill:   { kick: 'X.x.............', snare: '....X.......X.xx', hat: 'x.o.x...........' },
          fill2:  { kick: 'X.x...x.........', snare: '....X..xo.xxX...', hat: 'x.o.x...........' },
          turn:   { kick: 'X.x.......x.....', snare: '....X....o.xX..x', hat: 'X.o.x.x.x.......' },
          count:  { hat: 'x.o.x.x.x.o.x.x.|x...x...........', kick: 'X...............|X...............', snare: '................|....x...x.x.XxXX' },
          stop:   { kick: 'X...............', hat: 'x...x...x...x...' },
          break:  { hat: 'x.o.x.o.x.o.x.o.', perc: '......o.......o.', kick: 'x.x.............' },
          again:  { kick: 'X.x...x...x.....|X.x.......x...x.', snare: '....X..o....X...|....X....o..X..o' } },
        // the pair before four, lazy hats
        { id: 'jaz-p5', feel: ['late', 'blue', 'bright'],
          intro:  { hat: '..x...x...x...x.', perc: 'o.......o.......', kick: 'X.........xx....' },
          verse:  { kick: 'X.........xx....|X.....x...x.....', snare: '....X.......X...|....X.....o.X...', hat: 'x.x...x.x.x...x.', perc: 'o...o...o...o...' },
          verse2: { kick: 'X.....x...x.....|X.........xx....', snare: '....X.....o.X...|....X.......X..o', hat: 'x.xo..x.x.xo..x.', perc: 'o...o.x.o...o.x.' },
          chorus: { kick: 'X.........xx....|X.....x...xx....', snare: '....X..o....X...|....X.....o.X..o', hat: 'x.x.o.x.x.x.o.xo', perc: 'o.x.o...o.x.o...' },
          lift:   { hat: 'x.xoo.x.x.xoo.xo', kick: 'X.....x...xx....|X.x...x...xx....', perc: 'o.x.o.x.o.x.o.x.' },
          fill:   { kick: 'X.....x.........', snare: '....X.....o.X...', hat: 'x.x.............' },
          fill2:  { kick: 'X.........x.....', snare: '....X..o.x..X.x.', hat: 'x.x...x.........' },
          turn:   { kick: 'X.........x.....', snare: '....X.....xoX...', hat: 'x.x.o.x.x.......' },
          count:  { hat: 'x.x...x.x.x...x.|x...x...........', kick: 'X...............|X...............', snare: '................|....x..o..x.X..x' },
          stop:   { kick: 'X...............', hat: 'x...x...x...x...' },
          break:  { hat: '..x...x...x...x.', perc: 'o...o...o...o...', kick: 'x...............' },
          again:  { kick: 'X.....x...xx....|X.........xx....', snare: '....X.....o.X...|....X..o....X.o.' } },
        // a trio's drummer: the kick feathered on all four under the walk, the ride broken, and the snare, brushed on two, says its word off the beat
        { id: 'jaz-p6', feel: ['late', 'bright'],
          intro:  { hat: 'x...x..ox..ox...', perc: '....x.......x...', kick: 'X...o...o...o...' },
          verse:  { kick: 'X...o...o...o...|X...o...o...o.x.', snare: '....o.x.....X...|....o.....x.X...', hat: 'x...x..ox..ox...|x..ox...x...x..o', perc: '....o.......o...' },
          verse2: { kick: 'X...o...x...o...|X...o.x.o...o...', snare: '....o.....x.X..o|....o.x..o..X...', hat: 'x..ox...x...x..o|x...x..ox..ox.o.', perc: '....x..o....x...' },
          chorus: { kick: 'X...o...x...o.x.|X...o.x.x...o.x.', snare: '....X.x.....X...|....X.....x.X..o', hat: 'X...x..oX..ox..o|X..ox..oX...x.oo', perc: 'o...x...o...x...' },
          lift:   { hat: 'X..ox..oX..ox..o|X..ox..oX..ox.oo', kick: 'X...o...x.x.o.x.|X.x.o.x.x...o.x.', perc: 'o.o.x.o.o.o.x.o.', snare: '....X.x..o..X...|....X..o..x.X.xo' },
          fill:   { kick: 'X...o...o.......', snare: '....X.x..ox.x..X', hat: 'x..ox...x.......' },
          fill2:  { kick: 'X...o...........', snare: '....x.oX..oX..x.', hat: 'x...x...........' },
          turn:   { kick: 'X...o...x.......', snare: '....X.x..o.xX...', hat: 'X..ox...x...x...' },
          count:  { hat: 'x...x..ox..ox...|x...x...........', kick: 'X...............|X...............', snare: '................|....o.x...x..oxX' },
          stop:   { kick: 'X...............', hat: 'x...x...x...x...' },
          break:  { hat: 'x...x..ox..ox...', perc: '....o.......o...' },
          again:  { kick: 'X...o.x.x...o...|X...o...x...o.x.', snare: '....X.....x.X..o|....X.x..o..X...' } },
        // the verse nods in half time, its snare on three and a stick late in the bar; the chorus says the same short-long with the kick on
        // three, and two and four come in round it
        { id: 'jaz-p7', feel: ['late', 'blue'],
          intro:  { hat: 'x.o.o.x.x.o.o.x.', perc: '....o.......o...', kick: 'X.............x.' },
          verse:  { kick: 'X.....x.........|X.....x.......x.', snare: '........X.....x.|........X.......', hat: 'x.o.o.x.x.o.o.x.', perc: '....o.......o...' },
          verse2: { kick: 'X.....x.......x.|X.....x...x.....', snare: '........X..o....|........X.....x.', hat: 'x.oxo.x.x.oxo.x.', perc: '....x..o....x..o' },
          chorus: { kick: 'X.....x.X.......|X.....x.X.....x.', snare: '....X.......X..o|....X..o....X...', hat: 'X.o.x.x.X.o.x.xo', perc: 'o.x...x.o.x...x.' },
          lift:   { hat: 'X.oox.xoX.oox.xo', kick: 'X.....x.X.x...x.|X.....x.X.x.x.x.', perc: 'o.x.x.x.o.x.x.x.' },
          fill:   { kick: 'X.....x.........', snare: '....X..ox..ox.xX', hat: 'x.o.x...........' },
          fill2:  { kick: 'X.......X.......', snare: '....x.x...x.xoX.', hat: 'x.o.x.x.........' },
          turn:   { kick: 'X.....x.X.......', snare: '....X.....o.X.xo', hat: 'X.o.x.x.X.......' },
          count:  { hat: 'x.o.o.x.x.o.o.x.|x...x...........', kick: 'X...............|X...............', snare: '................|....x.x...xoxoX.' },
          stop:   { kick: 'X...............', hat: 'x...x...x...x...' },
          break:  { hat: 'x.o.o.x.x.o.o.x.', perc: '....o.......o...' },
          again:  { kick: 'X.....x.X.....x.|X.....x.X.x.....', snare: '....X....o..X...|....X..o....X.o.' } },
        // every second one is the bass's alone, with a kick either side of it; drags into the snare. The last chorus has the kick on every one
        { id: 'jaz-p8', feel: ['blue', 'bright'],
          intro:  { hat: 'x.o.x.xox.o.x.o.', perc: '......o.......o.', kick: 'X.........x...x.|..x.......x.....' },
          verse:  { kick: 'X.........x...x.|..x.......x.....', snare: '....X.......X...|....X......oX...', hat: 'x.o.x.xox.o.x.o.', perc: '......o.......o.' },
          verse2: { kick: 'X.....x.......x.|..x...x.........', snare: '....X....o..X...|....X......oX..o', hat: 'x.oox.xox.oox.o.', perc: '..o...x...o...x.' },
          chorus: { kick: 'X.....x...x...x.|..x.....x.x.....', snare: '....X..o....X...|....X....o.oX..o', hat: 'X.o.x.xoX.o.x.xo', perc: '..x...x...x...x.' },
          lift:   { hat: 'X.oox.xoX.oox.xo', kick: 'X.....x...x...x.|X.x...x...x...x.', perc: 'o.xo..x.o.xo..xo' },
          fill:   { kick: 'X.....x.........', snare: '....X...oox.ooxX', hat: 'x.o.x...........' },
          fill2:  { kick: 'X.........x.....', snare: '....X..x...oX..x', hat: 'x.o.x.x.........' },
          turn:   { kick: 'X.....x.........', snare: '....X...oox.X...', hat: 'X.o.x.xox.......' },
          count:  { hat: 'x.o.x.xox.o.x.o.|x...x...........', kick: 'X...............|X...............', snare: '................|....x...oox.ooxX' },
          stop:   { kick: 'X...............', hat: 'x...x...x...x...' },
          break:  { hat: 'x.o.x.xox.o.x.o.', perc: '......o.......o.' },
          again:  { kick: 'X.....x.x.....x.|..x...x...x...x.', snare: '....X....o..X...|....X..o...oX..o' } },
    ],

    // For each loop: a walker (a), in two under the verse and in four under the chorus, drawn most often; one that sits with the
    // kick (b); and in the loops that the kick in threes goes with, one in threes (c); the two evening loops
    // that have no threes have a riff of their own (d). What leads to the next root is by turns the
    // chord's own third, a step of the scale, a fifth, and now and then a half step from above.
    basses: [
        { id: 'jaz-b1a', feel: ['w1'], walk: true, weight: 3, // in two, then in four; down through the dominant to its third, which leads home
          verse:  '1! - - - - - . . 3 - - - 5 - . . | 1! - - - - - . . 5_ - - - 5b_ - . . | 1! - - - - - . . 5 - - - 3 - . . | 1! - - - - - . . 5_ - - - 3_ - . .',
          chorus: '1! - - . 2 - . . 3 - - . 5 - . . | 1! - - . 7_ - . . 5_ - . . 5b_ - . . | 1! - - . 3 - . . 5 - - . 3 - . . | 1! - - - - - . . 5_ - - . 3_ - . .',
          lift:   '1! - - . 2 - . 2~ 3 - - . 5 - . . | 1! - - . 7_ - . 7_~ 5_ - . . 3_ - . . | 1! - - . 3 - . 3~ 5 - - . 3 - . . | 1! - - . 7_ - . 7_~ 5_ - - . 3_ - . .',
          again: '1! - - . 3 - 2~ . 1 - - . 5 - . . | 1! - - . 3_ - . . 5_ - . . 5b_ - . . | 1! - - . 5 - . . 3 - 2 . 3 - . . | 1! - - . 7_ - . . 5_ - 5_~ . 3_ - . .' },
        { id: 'jaz-b1b', feel: ['w1'], walk: true,
          verse:  '1! - - - . . . . 3 - . . . . 5 . | 1! - - - . . . . 5_ - . . . . 5b_ . | 1! - - - . . . . 5 - . . . . 3 . | 1! - - - . . . . 5_ - . . . . 3_ .',
          chorus: '1! - - . . . 1 - . . 2 - 3 . 5 . | 1! - - . . . 1 - . . 7_ - 5_ . 3_ . | 1! - - . . . 1 - . . 3 - 5 . 3 . | 1! - - . . . 1 - . . 7_ - 5_ . 3_ .',
          lift:   '1! - - . 1~ . 3 - . . 2 - 3 . 5 . | 1! - - . 1~ . 1 - . . 7_ - 5_ . 3_ . | 1! - - . 1~ . 3 - . . 3 - 5 . 5b . | 1! - - . 1~ . 1 - . . 7_ - 5_ . 3_ .',
          again: '1! - - . . . 3 - . . 1 - 3 . 5 . | 1! - - . . . 1 - . . 5_ - 7_ . 3_ . | 1! - - . . . 5 - . . 3 - 1 . 3 . | 1! - - . . . 7_ - . . 5_ - 1 . 3_ .' },
        { id: 'jaz-b1c', feel: ['w1'], walk: true, // in threes, for the kick that is
          verse:  '1! - - . . . 5 - - - . . . . 5 . | 1! - - . . . 5_ - - - . . . . . . | 1! - - . . . 5 - - - . . . . 3 . | 1! - - . . . 5_ - - - . . . . . .',
          chorus: '1! - . 1 - . 5 - . . 3 - . . 5 . | 1! - . 1 - . 7_ - . . 5_ - . . 3_ . | 1! - . 1 - . 5 - . . 3 - . . 3 . | 1! - . 1 - . 7_ - . . 5_ - - - . .',
          lift:   '1! - . 1 - . 5 - . 5~ 3 - . . 5 . | 1! - . 1 - . 7_ - . 7_~ 5_ - . . 3_ . | 1! - . 1 - . 5 - . 5~ 7 - . . 5b . | 1! - . 1 - . 7_ - . 7_~ 5_ - - - . .',
          again: '1! - . 1 - . 3 - . . 5 - . . 5 . | 1! - . 1 - . 5_ - . . 7_ - . . 3_ . | 1! - . 1 - . 3 - . . 5 - . . 3 . | 1! - . 1 - . 5_ - . . 7_ - . . 3_ .' },
        { id: 'jaz-b2a', feel: ['w2'], walk: true, weight: 2, // two quarters to a chord, root and third
          verse:  '1! - - - - - . . 1 - - - 3_ - . . | 1! - - - - - . . 1 - - - 5b_ - . . | 1! - - - - - . . 3 - - - 5 - . . | 1! - - - - - . . 7_ - - - 6_ - . .',
          chorus: '1! - - . 3 - . . 1 - - . 3_ - . . | 1! - - . 3 - . . 1 - - . 5b_ - . . | 1! - - - - - . . 3 - - . 5 - . . | 1! - - . 1 - . . 7_ - . . 6_ - . .',
          lift:   '1! - - . 3 - . . 1 - . 1~ 3_ - . . | 1! - - . 3 - . . 1 - . 1~ 3_ - . . | 1! - - . 1 - . 1~ 3 - - . 5 - . . | 1! - - . 1 - . 1~ 7_ - . . 6_ - . .',
          again: '1! - - . 3 - 1 . 1! - - . 3_ - . . | 1! - - . 3 - 1 . 1! - - . 3_ - . . | 1! - - . 3 - . . 2 - - . 5 - . . | 1! - - . 7_ - . . 1 - - . 6_ - . .' },
        { id: 'jaz-b2b', feel: ['w2'], walk: true,
          verse:  '1! - - - . . . . 1 - - - . . 3_ . | 1! - - - . . . . 1 - - - . . 5b_ . | 1! - - - - - . . . . 3 - . . 5 . | 1! - - - . . . . 7_ - . . . . 6_ .',
          chorus: '1! - - . . . 3 . 1! - - . . . 3_ . | 1! - - . . . 3 . 1! - - . . . 5b_ . | 1! - - - . . 1 - . . 2 - 3 . 5 . | 1! - - - . . 1 - . . 7_ - . . 6_ .',
          lift:   '1! - - . 1~ . 3 . 1! - - . 1~ . 3_ . | 1! - - . 1~ . 3 . 1! - - . 1~ . 3_ . | 1! - - - . . 3 - . . 2 - 3 . 5 . | 1! - - . 1~ . 1 - . . 7_ - 1 . 6_ .',
          again: '1! - - . 3 . 1 . 1! - - . . . 3_ . | 1! - - . 3 . 1 . 1! - - . . . 3_ . | 1! - - - . . 3 - . . 1 - 3 . 5 . | 1! - - - . . 7_ - . . 1 - 7_ . 6_ .' },
        { id: 'jaz-b3a', feel: ['w3'], walk: true, weight: 3,
          verse:  '1! - - - - - . . 5 - - - 2 - . . | 1! - - - - - . . 1 - - - 5 - . . | 1! - - - - - . . 5_ - - - 1 - . . | 1! - - - - - . . 5_ - - - 5b_ - . .',
          chorus: '1! - - . 5 - . . 3 - - . 2 - . . | 1! - - . 3 - . . 1 - - . 5 - . . | 1! - - . 7_ - . . 5_ - - . 1 - . . | 1! - - . 7_ - . . 5_ - - . 3_ - . .',
          lift:   '1! - - . 5 - . 5~ 3 - - . 2 - . . | 1! - - . 3 - . 3~ 1 - - . 5 - . . | 1! - - . 7_ - . 7_~ 5_ - - . 1 - . . | 1! - - . 7_ - . 7_~ 5_ - - . 3_ - . .',
          again: '1! - - . 3 - . . 5 - . . 2 - . . | 1! - - . 5 - 3 . 1 - - . 5 - . . | 1! - - . 5_ - . . 7_ - - . 1 - . . | 1! - - . 5_ - . . 7_ - 5_ . 3_ - . .' },
        { id: 'jaz-b3b', feel: ['w3'], walk: true, // the riff: the same rhythm four times, only its last two notes turn
          verse:  '1! - - - . . 1 . . . . . . . . . | 1! - - - . . 1 . . . 3 - 5 - . . | 1! - - - . . 1 . . . . . . . . . | 1! - - - . . 1 . . . 5_ - 5b_ - . .',
          chorus: '1! - - - . . 1 . . . 3 - 2 - . . | 1! - - - . . 1 . . . 3 - 5 - . . | 1! - - - . . 1 . . . 5_ - 1 - . . | 1! - - - . . 1 . . . 5_ - 3_ - . .',
          lift:   '1! - - - . . 1 . 3 . 3 - 2 - . . | 1! - - - . . 1 . 3 . 3 - 5 - . . | 1! - - - . . 1 . 7_ . 5_ - 1 - . . | 1! - - - . . 1 . 7_ . 5_ - 3_ - . .',
          again: '1! - - - . . 1 . . . 5 - 2 - . . | 1! - - - . . 1 . . . 3 - 5 - . . | 1! - - - . . 1 . . . 7_ - 1 - . . | 1! - - - . . 5_ . . . 7_ - 3_ - . .' },
        { id: 'jaz-b3c', feel: ['w3'], walk: true, // in threes
          verse:  '1! - - . . . 1 - - - . . . . 7_ . | 1! - - . . . 5 - - - . . . . 5 . | 1! - - . . . 5_ - - - . . . . . . | 1! - - . . . 1 - - - . . . . 3_ .',
          chorus: '1! - . 1 - . 5 - . . 3 - . . 7_ . | 1! - . 1 - . 3 - . . 5 - . . 5 . | 1! - . 1 - . 7_ - . . 5_ - . . 1 . | 1! - . 1 - . 7_ - . . 5_ - . . 5b_ .',
          lift:   '1! - . 1 - . 5 - . 5~ 3 - . . 7_ . | 1! - . 1 - . 3 - . 3~ 5 - . . 5 . | 1! - . 1 - . 7_ - . 7_~ 5_ - . . 1 . | 1! - . 1 - . 7_ - . 7_~ 5_ - . . 3_ .',
          again: '1! - . 1 - . 3 - . . 1 - . . 7_ . | 1! - . 1 - . 5 - . . 3 - . . 5 . | 1! - . 1 - . 5_ - . . 7_ - . . 1 . | 1! - . 1 - . 5_ - . . 7_ - . . 3_ .' },
        { id: 'jaz-b4a', feel: ['w4'], walk: true, weight: 2,
          verse:  '1! - - - - - . . 1 - - - 3 - . . | 1! - - - - - . . 3 - - - 1 - . . | 1! - - - - - . . 1 - - - 3_ - . . | 1! - - - - - . . 5 - - - 3 - . .',
          chorus: '1! - - . 7_ - . . 1 - - . 3 - . . | 1! - - . 3 - . . 5 - - . 1 - . . | 1! - - . 3 - . . 1 - - . 3_ - . . | 1! - - . 5 - . . 3 - . . 1 - . .',
          lift:   '1! - - . 7_ - . . 1 - . 1~ 3 - . . | 1! - - . 3 - . 3~ 5 - - . 1 - . . | 1! - - . 3 - . . 1 - . 1~ 3_ - . . | 1! - - . 5 - . 5~ 3 - . . 3# - . .',
          again: '1! - - . 3 - 7_ . 1 - - . 3 - . . | 1! - - . 5 - . . 3 - 2 . 1 - . . | 1! - - . 3 - 1 . 1 - - . 3_ - . . | 1! - - . 3 - . . 5 - - . 3# - . .' },
        { id: 'jaz-b4b', feel: ['w4'], walk: true,
          verse:  '1! - - - - . . . 1 - - - . . . . | 1! - - - - - . . . . . . 1 - . . | 1! - - - - . . . 1 - - - . . . . | 1! - - - - - . . . . . . 3 - . .',
          chorus: '1! - - - . . 7_ . 1! - - - . . 3 . | 1! - - - . . 1 - . . 5 - . . 1 . | 1! - - - . . 3 . 1! - - - . . 3_ . | 1! - - - . . 1 - . . 5 - . . 3 .',
          lift:   '1! - - - . . 7_ . 1! - - . 1~ . 3 . | 1! - - - . . 1 - . . 5 - 3 . 1 . | 1! - - - . . 3 . 1! - - . 1~ . 5b_ . | 1! - - - . . 1 - . . 5 - 3 . 3# .',
          again: '1! - - . 1 . 7_ . 1! - - - . . 3 . | 1! - - - . . 3 - . . 5 - . . 1 . | 1! - - . 1 . 3 . 1! - - - . . 3_ . | 1! - - - . . 5 - . . 3 - 5 . 3# .' },
        { id: 'jaz-b4d', feel: ['w4'], walk: true, // every chord struck twice, a short root and a long one, then a hole and a step to the next
          verse:  '1! . 1 - - - . . 1! - - - . . 3 . | 1! . 1 - - - . . 5 - - - . . 1 . | 1! . 1 - - - . . 1! - - - . . 3_ . | 1! . 1 - - - . . 5 - - - . . 3 . | 1! . 1 - - - . . 1! - - - . . 5 . | 1! . 1 - - - . . 7_ - - - . . 1 . | 1! . 1 - - - . . 1! - - - . . 3_ . | 1! . 1 - - - . . 1! - - - . . 3 .',
          chorus: '1! . 1 - - . 5_ . 1! . 1 - - . 3 . | 1! . 1 - - . . . 5 - . . 3 - 1 . | 1! . 1 - - . 3 . 1! . 1 - - . 3_ . | 1! . 1 - - . . . 3 - . . 5 - 3 . | 1! . 1 - - . 5_ . 1! . 1 - - . 5 . | 1! . 1 - - . . . 3 - . . 7_ - 1 . | 1! . 1 - - . 5 . 1! . 1 - - . 5b_ . | 1! . 1 - - . 5 . 1! . 1 - - . 3 .',
          lift:   '1! . 1 - - . 5_ . 1! . 1 - 1~ . 3 . | 1! . 1 - 5~ . 1 . 5 - . . 3 - 1 . | 1! . 1 - - . 3 . 1! . 1 - 1~ . 3_ . | 1! . 1 - 5~ . 1 . 3 - . . 5 - 3 . | 1! . 1 - - . 5_ . 1! . 1 - 1~ . 5 . | 1! . 1 - 5_~ . 1 . 3 - . . 7_ - 1 . | 1! . 1 - - . 5 . 1! . 1 - 1~ . 3_ . | 1! . 1 - - . 5 . 1! . 1 - 1~ . 3 .',
          again:  '1! . 1 - - . 7_ . 1! . 1 - - . 3 . | 1! . 1 - - . . . 3 - . . 5 - 1 . | 1! . 1 - - . 5 . 1! . 1 - - . 3_ . | 1! . 1 - - . . . 5 - . . 1 - 3 . | 1! . 1 - - . 7_ . 1! . 1 - - . 7 . | 1! . 1 - - . . . 7_ - . . 3 - 1 . | 1! . 1 - - . 3 . 1! . 1 - - . 5b_ . | 1! . 1 - - . 3 . 1! . 1 - - . 3 .' },
        { id: 'jaz-b5a', feel: ['w5'], walk: true, weight: 3,
          verse:  '1! - - - - - . . 5 - - - 3 - . . | 1! - - - - - . . 5_ - - - 3_ - . . | 1! - - - - - . . 1 - - - 2 - . . | 1! - - - - - . . 1! - - - - - . .',
          chorus: '1! - - . 7_ - . . 1 - - . 3 - . . | 1! - - . 7_ - . . 5_ - - . 3_ - . . | 1! - - - - - . . 1 - - . 2 - . . | 1! - - . 1 - . . 1! - - . 1 - . .',
          lift:   '1! - - . 3 - . 3~ 5 - - . 5b - . . | 1! - - . 7_ - . 7_~ 5_ - - . 3_ - . . | 1! - - . 3 - . 3~ 1 - - . 2 - . . | 1! - . 1~ 1 - . . 1! - . 1~ 1 - . .',
          again: '1! - - . 3 - . . 5 - 1 . 3 - . . | 1! - - . 5_ - . . 7_ - - . 3_ - . . | 1! - - . 1 - 2 . 3 - - . 2 - . . | 1! - - . 1 - 1~ . 1! - - . 1 - . .' },
        { id: 'jaz-b5b', feel: ['w5'], walk: true,
          verse:  '1! - - - . . 1 - . . . . . . 3 . | 1! - - - . . 1 - . . . . . . 5b_ . | 1! - - - . . 1 - . . . . . . 2 . | 1! - - - . . . . 1! - - - . . . .',
          chorus: '1! - - . . . 1 - . . 5 - . . 3 . | 1! - - . . . 1 - . . 5_ - . . 3_ . | 1! - - . . . 1 - . . 1 - . . 2 . | 1! - - . . . 1 . 1! - - . . . 1 .',
          lift:   '1! - - . 1~ . 3 - . . 5 - . . 5b . | 1! - - . 1~ . 7_ - . . 5_ - . . 3_ . | 1! - - . 1~ . 3 - . . 1 - . . 2 . | 1! - - . 1~ . 1 . 1! - - . 1~ . 1 .',
          again: '1! - - . . . 3 - . . 5 - 1 . 3 . | 1! - - . . . 5_ - . . 7_ - . . 3_ . | 1! - - . . . 3 - . . 1 - 3 . 2 . | 1! - - . . . 1 . 1! - - . 1 . 1 .' },
        { id: 'jaz-b5c', feel: ['w5'], walk: true, // in threes
          verse:  '1! - - . . . 1 - - - . . . . 3 . | 1! - - . . . 5_ - - - . . . . . . | 1! - - . . . 1 - - - . . . . 2 . | 1! - - - . . . . 1! - - - . . . .',
          chorus: '1! - . 1 - . 7_ - . . 1 - . . 3 . | 1! - . 1 - . 7_ - . . 5_ - . . 3_ . | 1! - . 1 - . 3 - . . 1 - . . 2 . | 1! - . 1 - . . . 1! - . 1 - . . .',
          lift:   '1! - . 1 - . 7_ - . 7_~ 1 - . . 3 . | 1! - . 1 - . 7_ - . 7_~ 5_ - . . 5b_ . | 1! - . 1 - . 3 - . 3~ 1 - . . 2 . | 1! - . 1 - . . . 1! - . 1 - . 1~ .',
          again: '1! - . 1 - . 3 - . . 5 - . . 3 . | 1! - . 1 - . 5_ - . . 7_ - . . 3_ . | 1! - . 1 - . 1 - . . 3 - . . 2 . | 1! - . 1 - . 1~ . 1! - . 1 - . . .' },
        { id: 'jaz-b6a', feel: ['w6'], walk: true, weight: 2,
          verse:  '1! - - - - - . . 1 - - - 2 - . . | 1! - - - - - . . 1 - - - 3 - . . | 1! - - - - - . . 3 - - - 7_ - . . | 1! - - - - - . . 5 - - - 3 - . .',
          chorus: '1! - - . 7_ - . . 1 - - . 2 - . . | 1! - - . 3_ - . . 1 - - . 3 - . . | 1! - - . 3 - . . 1 - - . 7_ - . . | 1! - - - - - . . 5 - - . 3 - . .',
          lift:   '1! - - . 7_ - . 7_~ 1 - - . 2 - . . | 1! - - . 3_ - . . 1 - . 1~ 3 - . . | 1! - - . 3 - . 3~ 1 - - . 7_ - . . | 1! - - . 3 - . 3~ 5 - - . 3 - . .',
          again: '1! - - . 3 - . . 1 - - . 2 - . . | 1! - - . 3_ - 1 . 1 - - . 3 - . . | 1! - - . 5 - . . 3 - - . 7_ - . . | 1! - - . 5 - . . 1 - - . 3 - . .' },
        { id: 'jaz-b6b', feel: ['w6'], walk: true,
          verse:  '1! - - - - - - . . . . . 1 - 2 . | 1! - - - - . . . 1 - - - . . 3 . | 1! - - - - - - . . . . . 1 - 7_ . | 1! - - - - - - . . . . . 5 - 3 .',
          chorus: '1! - - - - . 1~ . . . 1 - 7_ . 2 . | 1! - - - . . 3_ . 1! - - - . . 3 . | 1! - - - - . 5~ . . . 3 - 1 . 7_ . | 1! - - - - . 1~ . . . 3 - 5 . 3 .',
          lift:   '1! - - - . . 1 - . . 1 - 7_ . 2 . | 1! - - . 1~ . 3_ . 1! - - . 1~ . 3 . | 1! - - - . . 5 - . . 3 - 1 . 7_ . | 1! - - - . . 1 - . . 3 - 5 . 5b .',
          again: '1! - - - - . 7_~ . . . 1 - 1 . 2 . | 1! - - . 1 . 3_ . 1! - - - . . 3 . | 1! - - - - . 3~ . . . 5 - 3 . 7_ . | 1! - - - - . 5~ . . . 3 - 1 . 3 .' },
        { id: 'jaz-b6d', feel: ['w6'], walk: true, // the wide one: by the fifth up to the octave, late in the verse's bar and early in the chorus's, and down again to the next root
          verse:  '1! - - - - - . . 5 . 1^ - - . 4 . | 1! - - - - - . . 1! - 5 - - . 3 . | 1! - - - - - . . 5 . 1^ - - . 3 . | 1! - - - - - . . 5 . 1^ - - . 3 .',
          chorus: '1! - - . 5 . 1^ - - . 7 - . . 4 . | 1! - - . 5 . 5_ . 1! - 5 - . . 3 . | 1! - - . 5 . 1^ - - . 5 - . . 3 . | 1! - - . 5 . 1^ . 5 - . . 3 - . .',
          lift:   '1! - - . 5 . 1^ - - . 7 - 5 . 4 . | 1! - - . 5 . 5_ . 1! - 5 . 3 . 1 . | 1! - - . 5 . 1^ - - . 7 - 5 . 3 . | 1! - - . 5 . 3 . 1^ - . . 5 . 3 .',
          again:  '1! - - . 5 . 1^ - - . 5 - . . 2 . | 1! - - . 3 . 5_ . 1! - 3 - . . 1 . | 1! - - . 5 . 1^ - - . 3 - . . 7_ . | 1! - - . 3 . 5 . 1^ - . . 5 . 3 .' },
        { id: 'jaz-b7a', feel: ['w7'], walk: true, weight: 3, // the last turnaround is stop-time: two roots and the air between them
          verse:  '1! - - - - - . . 5 - - - 3 - . . | 1! - - - - - . . 1 - - - 3_ - . . | 1! - - - - - . . 5 - - - 3 - . . | 1! - - . . . . . 1! - - . . . . .',
          chorus: '1! - - . 3 - . . 5 - - . 5b - . . | 1! - - . 3 - . . 1 - - . 6_ - . . | 1! - - . 3 - . . 5 - - . 3 - . . | 1! - - . 3 - . . 1 - - . 3_ - . .',
          lift:   '1! - - . 3 - . 3~ 5 - - . 3 - . . | 1! - - . 3 - . 3~ 1 - - . 6b_ - . . | 1! - - . 3 - . 3~ 1 - - . 1 - . . | 1! - . 1 . . . . 1! - . 1 . . . .',
          again: '1! - - . 3 - 5 . 1 - - . 5b - . . | 1! - - . 1 - 3 . 1 - - . 6b_ - . . | 1! - - . 5 - . . 1 - - . 3 - . . | 1! - - . 3 - 1 . 1 - - . 3_ - . .' },
        { id: 'jaz-b7b', feel: ['w7'], walk: true,
          verse:  '1! - - . . . 1 - . . . . 5 - 3 . | 1! - - . . . 1 - . . . . 1 - 6_ . | 1! - - . . . 1 - . . . . 5 - 3 . | 1! - - . . . . . 1! - - . . . . .',
          chorus: '1! - - . . . 1 . 3 - . . 5 - 5b . | 1! - - . . . 1 . 3 - . . 1 - 6_ . | 1! - - . . . 1 . 3 - . . 5 - 3 . | 1! - - . . . 3 . 1! - - . . . 3_ .',
          lift:   '1! - - . 1~ . 1 . 3 - . . 5 - 3 . | 1! - - . 1~ . 1 . 3 - . . 1 - 6b_ . | 1! - - . 1~ . 1 . 3 - . . 1 - 1 . | 1! - - . 1~ . 3 . 1! - - . 1~ . 3_ .',
          again: '1! - - . . . 3 . 1 - . . 5 - 5b . | 1! - - . . . 3 . 3 - . . 1 - 6_ . | 1! - - . . . 5 . 3 - . . 1 - 3 . | 1! - - . 3 . 1 . 1! - - . . . 3_ .' },
        { id: 'jaz-b7c', feel: ['w7'], walk: true, // in threes
          verse:  '1! - - . . . 5 - - - . . . . 3 . | 1! - - . . . 1 - - - . . . . 6_ . | 1! - - . . . 5 - - - . . . . 3 . | 1! - - . . . . . 1! - - . . . . .',
          chorus: '1! - . 1 - . 5 - . . 3 - . . 3 . | 1! - . 1 - . 3 - . . 1 - . . 6_ . | 1! - . 1 - . 5 - . . 3 - . . 1# . | 1! - . 1 - . . . 1! - . 1 - . 3_ .',
          lift:   '1! - . 1 - . 5 - . 5~ 3 - . . 3 . | 1! - . 1 - . 3 - . 3~ 1 - . . 6b_ . | 1! - . 1 - . 3 - . . 1 - . . 1 . | 1! - . 1 - . . . 1! - . 1 - . 3_ .',
          again: '1! - . 1 - . 3 - . . 5 - . . 3 . | 1! - . 1 - . 1 - . . 3 - . . 6_ . | 1! - . 1 - . 5 - . . 1 - . . 1# . | 1! - . 1 - . 3~ . 1! - . 1 - . 3_ .' },
        { id: 'jaz-b8a', feel: ['w8'], walk: true, weight: 3,
          verse:  '1! - - - - - . . 1 - - - 5 - . . | 1! - - - - - . . 1 - - - 5_ - . . | 1! - - - - - . . 1 - - - 3_ - . . | 1! - - - - - . . 1 - - - 6_ - . .',
          chorus: '1! - - . 3 - . . 4 - - . 5 - . . | 1! - - . 7_ - . . 6_ - - . 5_ - . . | 1! - - . 3 - . . 1 - - . 3_ - . . | 1! - - . 3 - . . 1 - - . 6_ - . .',
          lift:   '1! - - . 3 - . 3~ 4 - - . 5 - . . | 1! - - . 7_ - . 7_~ 6_ - - . 5_ - . . | 1! - - . 3 - . . 1 - . 1~ 5b_ - . . | 1! - - . 3 - . . 1 - . 1~ 6_ - . .',
          again: '1! - - . 4 - . . 3 - 4 . 5 - . . | 1! - - . 5_ - . . 7_ - 6_ . 5_ - . . | 1! - - . 3 - 1 . 1 - - . 5b_ - . . | 1! - - . 3 - 1 . 1 - - . 6_ - . .' },
        { id: 'jaz-b8b', feel: ['w8'], walk: true,
          verse:  '1! - - . . . 1 - . . . . 3 - 5 . | 1! - - . . . 1 - . . . . 1 - 5_ . | 1! - - - . . . . 1! - - - . . 3_ . | 1! - - - . . . . 1! - - - . . 6_ .',
          chorus: '1! - - . . . 1 - . . 3 . 4 - 5 . | 1! - - . . . 1 - . . 1 . 6_ - 5_ . | 1! - - . . . 3 . 1! - - . . . 3_ . | 1! - - . . . 3 . 1! - - . . . 6b_ .',
          lift:   '1! - - . 1~ . 1 - . . 3 . 4 - 5 . | 1! - - . 1~ . 1 - . . 1 . 6_ - 5_ . | 1! - - . 1~ . 3 . 1! - - . 1~ . 3_ . | 1! - - . 1~ . 3 . 1! - - . 1~ . 6_ .',
          again: '1! - - . . . 3 - . . 4 . 3 - 5 . | 1! - - . . . 7_ - . . 1 . 6_ - 5_ . | 1! - - . 3 . 1 . 1! - - . . . 3_ . | 1! - - . 3 . 1 . 1! - - . . . 6_ .' },
        { id: 'jaz-b8c', feel: ['w8'], walk: true, // in threes
          verse:  '1! - - . . . 1 - - - . . . . 5 . | 1! - - . . . 1 - - - . . . . 5_ . | 1! - - - . . . . 1! - - - . . . . | 1! - - - . . . . 1! - - - . . 6_ .',
          chorus: '1! - . 1 - . 3 - . . 5 - . . 5 . | 1! - . 1 - . 7_ - . . 5_ - . . 5_ . | 1! - . 1 - . . . 1! - . 1 - . 3_ . | 1! - . 1 - . . . 1! - . 1 - . 6_ .',
          lift:   '1! - . 1 - . 3 - . 3~ 5 - . . 5 . | 1! - . 1 - . 7_ - . 7_~ 5_ - . . 5_ . | 1! - . 1 - . 3~ . 1! - . 1 - . 5b_ . | 1! - . 1 - . 3~ . 1! - . 1 - . 6_ .',
          again: '1! - . 1 - . 4 - . . 3 - . . 5 . | 1! - . 1 - . 5_ - . . 7_ - . . 5_ . | 1! - . 1 - . 1~ . 1! - . 1 - . 3_ . | 1! - . 1 - . 1~ . 1! - . 1 - . 6b_ .' },
        { id: 'jaz-b9a', feel: ['w9'], walk: true, weight: 3, // up to the third by its second, a semitone into the fourth, and home from the semitone under it
          verse:  '1! - - - - - . . 5_ - - - 2 - . . | 1! - - - - - . . 5 - - - 1 - . . | 1! - - - - - . . 3 - - - 5 - . . | 1! - - - - - . . 5_ - - - 5b_ - . . | 1! - - - - - . . 5_ - - - 2 - . . | 1! - - - - - . . 5 - - - 1 - . . | 1! - - - - - . . 3 - - - 5b - . . | 1! - - - - - . . 2 - - - 5_ - . .',
          chorus: '1! - - . 5_ - . . 1 - - . 2 - . . | 1! - - . 3 - . . 5 - - . 1 - . . | 1! - - . 3 - . . 5 - - . 3 - . . | 1! - - . 5 - . . 3 - - . 5b_ - . . | 1! - - . 5_ - . . 1 - - . 2 - . . | 1! - - . 3 - . . 5 - - . 1 - . . | 1! - - . 3 - . . 5 - - . 5b - . . | 1! - - . 5_ - . . 1 - - . 5_ - . .',
          lift:   '1! - - . 5_ - . 5_~ 1 - - . 2 - . . | 1! - - . 3 - . 3~ 5 - - . 1 - . . | 1! - - . 3 - . 3~ 5 - - . 3 - . . | 1! - - . 5 - . 5~ 3 - - . 5b_ - . . | 1! - - . 5_ - . 5_~ 1 - - . 2 - . . | 1! - - . 3 - . 3~ 5 - - . 1 - . . | 1! - - . 3 - . 3~ 5 - - . 5b - . . | 1! - - . 2 - . 2~ 1 - - . 5_ - . .',
          again: '1! - - . 3 - 2~ . 1 - - . 2 - . . | 1! - - . 5 - . . 3 - - . 1 - . . | 1! - - . 5 - . . 3 - 5~ . 3 - . . | 1! - - . 3 - . . 1 - 5_~ . 5b_ - . . | 1! - - . 3 - 2~ . 1 - - . 2 - . . | 1! - - . 5 - . . 3 - - . 1 - . . | 1! - - . 5 - . . 3 - 5~ . 5b - . . | 1! - - . 1 - . . 2 - 1~ . 5_ - . .' },
        { id: 'jaz-b9b', feel: ['w9'], walk: true,
          verse:  '1! - - - . . . . 5 - . . . . 2 . | 1! - - - . . . . 5 - . . . . 1 . | 1! - - - . . . . 5 - . . . . 3 . | 1! - - - . . . . 5_ - . . . . 5b_ . | 1! - - - . . . . 5 - . . . . 2 . | 1! - - - . . . . 5 - . . . . 1 . | 1! - - - . . . . 3 - . . . . 5b . | 1! - - - . . . . 1 - . . . . 5_ .',
          chorus: '1! - - . . . 1 - . . 5 - 3 . 2 . | 1! - - . . . 1 - . . 5 - 3 . 1 . | 1! - - . . . 1 - . . 3 - 5 . 3 . | 1! - - . . . 1 - . . 3 - 1 . 5b_ . | 1! - - . . . 1 - . . 5 - 3 . 2 . | 1! - - . . . 1 - . . 5 - 3 . 1 . | 1! - - . . . 1 - . . 3 - 5 . 5b . | 1! - - . . . 1 - . . 2 - 1 . 5_ .',
          lift:   '1! - - . 1~ . 3 - . . 5 - 3 . 2 . | 1! - - . 1~ . 3 - . . 5 - 3 . 1 . | 1! - - . 1~ . 1 - . . 3 - 5 . 3 . | 1! - - . 1~ . 5 - . . 3 - 1 . 5b_ . | 1! - - . 1~ . 3 - . . 5 - 3 . 2 . | 1! - - . 1~ . 3 - . . 5 - 3 . 1 . | 1! - - . 1~ . 3 - . . 3 - 5 . 5b . | 1! - - . 1~ . 2 - . . 1 - 2 . 5_ .',
          again: '1! - - . . . 5 - . . 3 - 1 . 2 . | 1! - - . . . 3 - . . 5 - 3 . 1 . | 1! - - . . . 5 - . . 3 - 1 . 3 . | 1! - - . . . 3 - . . 1 - 5_ . 5b_ . | 1! - - . . . 5 - . . 3 - 1 . 2 . | 1! - - . . . 3 - . . 5 - 3 . 1 . | 1! - - . . . 5 - . . 3 - 1 . 5b . | 1! - - . . . 2 - . . 1 - 2 . 5_ .' },
        { id: 'jaz-b10a', feel: ['w10'], walk: true, weight: 3, // up by the third or the fifth to each next root, down to the second and home by the semitone
          verse:  '1! - - - - - . . 5 - - - 3 - . . | 1! - - - - - . . 7_ - - - 5_ - . . | 1! - - - - - . . 5 - - - 3 - . . | 1! - - - - - . . 1! - - - 5_ - . . | 1! - - - - - . . 3 - - - 5 - . . | 1! - - - - - . . 5_ - - - 3_ - . . | 1! - - - - - . . 3 - - - 1 - . . | 1! - - - - - . . 1! - - - 3_ - . .',
          chorus: '1! - - . 2 - . . 3 - - . 5 - . . | 1! - - . 3 - . . 7_ - - . 5_ - . . | 1! - - . 3 - . . 5 - - . 3 - . . | 1! - - . 3 - . . 1! - - . 5_ - . . | 1! - - . 5 - . . 3 - - . 5 - . . | 1! - - . 7_ - . . 5_ - - . 3_ - . . | 1! - - . 3 - . . 5 - - . 3 - . . | 1! - - . 3 - . . 1! - - . 3_ - . .',
          lift:   '1! - - . 2 - . 2~ 3 - - . 5 - . . | 1! - - . 3 - . 3~ 1 - - . 5_ - . . | 1! - - . 3 - . 3~ 5 - - . 3 - . . | 1! - - . 3 - . . 1! - . 1~ 5_ - . . | 1! - - . 5 - . 5~ 3 - - . 5 - . . | 1! - - . 7_ - . 7_~ 5_ - - . 3_ - . . | 1! - - . 3 - . 3~ 5 - - . 3 - . . | 1! - - . 3 - . . 1! - . 1~ 3_ - . .',
          again: '1! - - . 3 - 2~ . 3 - - . 5 - . . | 1! - - . 7_ - . . 1 - - . 5_ - . . | 1! - - . 5 - . . 3 - 5~ . 3 - . . | 1! - - . 3 - 1 . 1! - - . 5_ - . . | 1! - - . 3 - . . 5 - 3~ . 5 - . . | 1! - - . 5_ - . . 7_ - 5_~ . 3_ - . . | 1! - - . 2 - . . 3 - 5~ . 3 - . . | 1! - - . 3 - 1 . 1! - - . 3_ - . .' },
        { id: 'jaz-b10b', feel: ['w10'], walk: true, // a long root, and three steps to the next one at the end of the bar
          verse:  '1! - - - - - . . . . 1 - . . 3 . | 1! - - - - - . . . . 1 - . . 5_ . | 1! - - - - - . . . . 5 - . . 3 . | 1! - - - - . . . 1! - - - . . 5_ . | 1! - - - - - . . . . 3 - . . 5 . | 1! - - - - - . . . . 5_ - . . 3_ . | 1! - - - - - . . . . 5 - . . 3 . | 1! - - - - . . . 1! - - - . . 3_ .',
          chorus: '1! - - - - - . . . . 1 - 2 . 3 . | 1! - - - - - . . . . 1 - 7_ . 5_ . | 1! - - - - - . . . . 1 - 2 . 3 . | 1! - - - . . 3 . 1! - - - . . 5_ . | 1! - - - - - . . . . 1 - 3 . 5 . | 1! - - - - - . . . . 7_ - 5_ . 3_ . | 1! - - - - - . . . . 5 - 4 . 3 . | 1! - - - . . 3 . 1! - - - . . 3_ .',
          lift:   '1! - - - . . 1 - . . 1 - 2 . 3 . | 1! - - - . . 1 - . . 1 - 7_ . 5_ . | 1! - - - . . 5 - . . 1 - 2 . 3 . | 1! - - . 1~ . 3 . 1! - - . 1~ . 5_ . | 1! - - - . . 1 - . . 1 - 3 . 5 . | 1! - - - . . 1 - . . 7_ - 5_ . 3_ . | 1! - - - . . 1 - . . 5 - 4 . 3 . | 1! - - . 1~ . 3 . 1! - - . 1~ . 3_ .',
          again: '1! - - - - - . . . . 3 - 5 . 3 . | 1! - - - - - . . . . 7_ - 1 . 5_ . | 1! - - - - - . . . . 3 - 5 . 3 . | 1! - - . 3 . 1 . 1! - - - . . 5_ . | 1! - - - - - . . . . 5 - 3 . 5 . | 1! - - - - - . . . . 5_ - 7_ . 3_ . | 1! - - - - - . . . . 3 - 4 . 3 . | 1! - - . 3 . 1 . 1! - - - . . 3_ .' },
        { id: 'jaz-b10c', feel: ['w10'], walk: true, // in threes
          verse:  '1! - - . . . 5 - - - . . . . 3 . | 1! - - . . . 1 - - - . . . . 5_ . | 1! - - . . . 5 - - - . . . . 3 . | 1! - - - . . . . 1! - - - . . 5_ . | 1! - - . . . 3 - - - . . . . 5 . | 1! - - . . . 5_ - - - . . . . 3_ . | 1! - - . . . 5 - - - . . . . 3 . | 1! - - - . . . . 1! - - - . . 3_ .',
          chorus: '1! - . 1 - . 5 - . . 3 - . . 3 . | 1! - . 1 - . 7_ - . . 1 - . . 5_ . | 1! - . 1 - . 5 - . . 3 - . . 3 . | 1! - . 1 - . . . 1! - . 1 - . 5_ . | 1! - . 1 - . 3 - . . 5 - . . 5 . | 1! - . 1 - . 7_ - . . 5_ - . . 3_ . | 1! - . 1 - . 5 - . . 3 - . . 3 . | 1! - . 1 - . . . 1! - . 1 - . 3_ .',
          lift:   '1! - . 1 - . 5 - . 5~ 3 - . . 3 . | 1! - . 1 - . 7_ - . 7_~ 1 - . . 5_ . | 1! - . 1 - . 5 - . 5~ 3 - . . 3 . | 1! - . 1 - . 3~ . 1! - . 1 - . 5_ . | 1! - . 1 - . 3 - . 3~ 5 - . . 5 . | 1! - . 1 - . 7_ - . 7_~ 5_ - . . 3_ . | 1! - . 1 - . 5 - . 5~ 3 - . . 3 . | 1! - . 1 - . 3~ . 1! - . 1 - . 3_ .',
          again: '1! - . 1 - . 3 - . . 5 - . . 3 . | 1! - . 1 - . 5_ - . . 7_ - . . 5_ . | 1! - . 1 - . 3 - . . 5 - . . 3 . | 1! - . 1 - . 1~ . 1! - . 1 - . 5_ . | 1! - . 1 - . 5 - . . 3 - . . 5 . | 1! - . 1 - . 5_ - . . 7_ - . . 3_ . | 1! - . 1 - . 3 - . . 5 - . . 3 . | 1! - . 1 - . 1~ . 1! - . 1 - . 3_ .' },
        { id: 'jaz-b11a', feel: ['w11'], walk: true, weight: 3, // up each stair from the chord's own third, the step over it; down again by the fourth and the step below
          verse:  '1! - - - - - . . 5 - - - 3 - . . | 1! - - - - - . . 3 - - - 1 - . . | 1! - - - - - . . 5 - - - 3 - . . | 1! - - - - - . . 5_ - - - 1 - . . | 1! - - - - - . . 5_ - - - 4_ - . . | 1! - - - - - . . 5_ - - - 6_ - . . | 1! - - - - - . . 3 - - - 1 - . . | 1! - - - - - . . 1! - - - 5_ - . .',
          chorus: '1! - - . 5 - . . 1 - - . 3 - . . | 1! - - . 3 - . . 5 - - . 3 - . . | 1! - - . 2 - . . 3 - - . 5 - . . | 1! - - . 5_ - . . 1 - - . 3 - . . | 1! - - . 7_ - . . 5_ - - . 4_ - . . | 1! - - . 7_ - . . 5_ - - . 6_ - . . | 1! - - . 5 - . . 3 - - . 1 - . . | 1! - - . 3 - . . 1! - - . 5_ - . .',
          lift:   '1! - - . 5 - . 5~ 1 - - . 3 - . . | 1! - - . 3 - . 3~ 5 - - . 3 - . . | 1! - - . 2 - . 2~ 3 - - . 5 - . . | 1! - - . 5_ - . 5_~ 1 - - . 3 - . . | 1! - - . 7_ - . 7_~ 5_ - - . 4_ - . . | 1! - - . 7_ - . 7_~ 5_ - - . 6_ - . . | 1! - - . 5 - . 5~ 3 - - . 1 - . . | 1! - - . 3 - . . 1! - . 1~ 5_ - . .',
          again: '1! - - . 3 - . . 5 - 1~ . 3 - . . | 1! - - . 5 - . . 3 - 5~ . 3 - . . | 1! - - . 3 - . . 5 - 3~ . 5 - . . | 1! - - . 7_ - . . 5_ - 1~ . 3 - . . | 1! - - . 3 - . . 1 - 5_~ . 4_ - . . | 1! - - . 5_ - . . 7_ - 5_~ . 6_ - . . | 1! - - . 3 - . . 5 - 3~ . 1 - . . | 1! - - . 3 - 1 . 1! - - . 5_ - . .' },
        { id: 'jaz-b11b', feel: ['w11'], walk: true, // the root twice, then three steps along the stairs
          verse:  '1! - - - . . . . 5 - . . . . 3 . | 1! - - - . . . . 3 - . . . . 1 . | 1! - - - . . . . 5 - . . . . 3 . | 1! - - - . . . . 5_ - . . . . 1 . | 1! - - - . . . . 5_ - . . . . 4_ . | 1! - - - . . . . 5_ - . . . . 6_ . | 1! - - - . . . . 3 - . . . . 1 . | 1! - - - . . . . 1! - - - . . 5_ .',
          chorus: '1! - - . . . 1 - . . 3 - 5 . 3 . | 1! - - . . . 1 - . . 5 - 3 . 1 . | 1! - - . . . 1 - . . 2 - 3 . 5 . | 1! - - . . . 1 - . . 5_ - 1 . 3 . | 1! - - . . . 1 - . . 7_ - 5_ . 4_ . | 1! - - . . . 1 - . . 7_ - 5_ . 6_ . | 1! - - . . . 1 - . . 5 - 3 . 1 . | 1! - - . . . 3 . 1! - - . . . 5_ .',
          lift:   '1! - - . 1~ . 5 - . . 3 - 5 . 3 . | 1! - - . 1~ . 3 - . . 5 - 3 . 1 . | 1! - - . 1~ . 1 - . . 2 - 3 . 5 . | 1! - - . 1~ . 1 - . . 5_ - 1 . 3 . | 1! - - . 1~ . 3 - . . 1 - 5_ . 4_ . | 1! - - . 1~ . 1 - . . 7_ - 5_ . 6_ . | 1! - - . 1~ . 3 - . . 5 - 3 . 1 . | 1! - - . 1~ . 3 . 1! - - . 1~ . 5_ .',
          again: '1! - - . . . 5 - . . 3 - 1 . 3 . | 1! - - . . . 3 - . . 5 - 3 . 1 . | 1! - - . . . 5 - . . 3 - 5 . 3 . | 1! - - . . . 5_ - . . 7_ - 1 . 3 . | 1! - - . . . 5_ - . . 7_ - 5_ . 4_ . | 1! - - . . . 5_ - . . 7_ - 5_ . 6_ . | 1! - - . . . 3 - . . 5 - 3 . 1 . | 1! - - . 3 . 1 . 1! - - . . . 5_ .' },
        { id: 'jaz-b11c', feel: ['w11'], walk: true, // in threes
          verse:  '1! - - . . . 5 - - - . . . . 3 . | 1! - - . . . 3 - - - . . . . 1 . | 1! - - . . . 5 - - - . . . . 3 . | 1! - - . . . 5_ - - - . . . . 1 . | 1! - - . . . 5_ - - - . . . . 4_ . | 1! - - . . . 5_ - - - . . . . 6_ . | 1! - - . . . 3 - - - . . . . 1 . | 1! - - - . . . . 1! - - - . . 5_ .',
          chorus: '1! - . 1 - . 5 - . . 3 - . . 3 . | 1! - . 1 - . 3 - . . 5 - . . 3 . | 1! - . 1 - . 3 - . . 5 - . . 3 . | 1! - . 1 - . 5_ - . . 1 - . . 3 . | 1! - . 1 - . 7_ - . . 5_ - . . 4_ . | 1! - . 1 - . 7_ - . . 5_ - . . 6_ . | 1! - . 1 - . 5 - . . 3 - . . 1 . | 1! - . 1 - . . . 1! - . 1 - . 5_ .',
          lift:   '1! - . 1 - . 5 - . 5~ 3 - . . 3 . | 1! - . 1 - . 3 - . 3~ 5 - . . 3 . | 1! - . 1 - . 3 - . 3~ 5 - . . 3 . | 1! - . 1 - . 5_ - . 5_~ 1 - . . 3 . | 1! - . 1 - . 7_ - . 7_~ 5_ - . . 4_ . | 1! - . 1 - . 7_ - . 7_~ 5_ - . . 6_ . | 1! - . 1 - . 5 - . 5~ 3 - . . 1 . | 1! - . 1 - . 3~ . 1! - . 1 - . 5_ .',
          again: '1! - . 1 - . 3 - . . 5 - . . 3 . | 1! - . 1 - . 5 - . . 3 - . . 1 . | 1! - . 1 - . 5 - . . 3 - . . 5 . | 1! - . 1 - . 7_ - . . 5_ - . . 3 . | 1! - . 1 - . 5_ - . . 7_ - . . 4_ . | 1! - . 1 - . 5_ - . . 7_ - . . 6_ . | 1! - . 1 - . 5 - . . 3 - . . 1 . | 1! - . 1 - . 1~ . 1! - . 1 - . 5_ .' },
    ],

    // (each bar has a hit in both its halves, so a bar of two chords says both. Who has the one changes from the verse to the
    // chorus: where the hand waits for the bass in the one, it comes down with it in the other. The pushes are mostly kept for the lift)
    comps: [
        // the Charleston, and in the verse only its answer
        { id: 'jaz-c1', feel: ['stroll', 'bright'], verse: '......x-..x-....|..x-......x-....', verse2: 'x-....x-..x-....|..x-..o-..x-..o-', chorus: 'X--...x-..x-....|X--...x-..x-..P-', lift: 'X--...x-..x-..o-|X-..x-..x-x-..P-', break: 'x---------------',
          last: 'X--...X-..x-X-..|X-..X-..x-..X-P-' },
        // chops with the snare; the chorus adds the one
        { id: 'jaz-c2', feel: ['bright', 'blue'], verse: '....x-......x-..|....x-....o-x-..', verse2: 'x-..x-......x-..|..o-x-....o-..x-', chorus: 'X-..x-......X-..|..o-X-....o-X-..', lift: 'X-..x-..o-..X-o-|..o-X-..o-x-..P-', break: 'x-------o-------',
          last: 'X-..X-o-..x-X-.. | ..x-X-..x-..X-P-' },
        // the hand left down a while; in the verse it comes on two
        { id: 'jaz-c3', feel: ['late', 'stroll'], verse: '....x---..x-....|....x---....x---', verse2: 'x-----..x---....|....x---..x-x---', chorus: 'X-----..x---....|X-----..x-..x---', lift: 'X---x---..x---..|X---..x-x---..P-', break: 'x---------------',
          last: 'X---..x-x---x---|X-..x---..x-x-P-' },
        // the bass has the one and the hand comes after; then the hand has it
        { id: 'jaz-c4', feel: ['late', 'blue'], verse: '..x---....x-....|..x-......x---..', verse2: '..x---..x-......|x-....x---..x-..', chorus: 'X---..x-....x-..|X-----..x-......', lift: 'X---..x-..o-x-..|X-..o-x-x-....P-', break: '..x-------------',
          last: 'X-..x-..X---..x-|X-....x-x-x-..P-' },
        // a chord and then two of its voices talking
        { id: 'jaz-c5', feel: ['stroll', 'blue', 'bright'], verse: '..x-4-..3-......|..x-....3-..4-..', verse2: 'x-..3-4-..x-....|..x-4-..3-..x-..', chorus: 'X-..4-3-..x-....|X-....3-..4-..3-', lift: 'X-..4-3-..X-..4-|X-..3-4-..x-..P-', break: 'x-------4---3---',
          last: 'X-4-3-..X-4-3-..|X-..3-4-X-..4-P-' },
        // long, then two quick ones; the chorus turns it off the one and back
        { id: 'jaz-c6', feel: ['late', 'bright'], verse: 'X-------..x.x-..|X-------..x-....', verse2: '..x---..x.x-....|x-----..x-..x.x-', chorus: '..X---..x.x-..X-|X-----....x.x-..', lift: '..X---o-x.x-..X-|X---..x-..x.x-P-', break: 'x-------x-------',
          last: 'X-..X---x.x-..X-|X-....x.x---x-P-' },
        // on the and of two, and early into the next bar, where it is held: nobody but the bass says the one
        { id: 'jaz-c7', feel: ['stroll', 'late', 'blue'], verse: '......x-......P-|----..x-....x-..', verse2: '......x-..o-..P-|--....x-........', chorus: '......X-......P-|----..X-..x-..P-', lift: '--o-..X-......P-|----..X-..x-x-P-', break: 'x-------------P-|--------o-------',
          last: 'X-....X-..o-..P-|--x-..X-..x-x-P-' },
        // a short one into a long one on the first two beats, and the same two turned round at the end of the next bar
        { id: 'jaz-c8', feel: ['stroll', 'bright', 'late'], verse: 'x-..x---........|..........o-x---', verse2: '........x-..x---|..........o-x---', chorus: 'X-..X---........|........x-..X---|X-..X---..x-....|..x-....x-..X-P-', lift: 'X-..X---..x-x---|........x-..X---|X-..X---..x-x-o-|..x-....x-..X-P-', break: 'x-..x-----------',
          last: 'X-..X---..x-X---|..x-x---x-..X---|X-..X---..x-X-o-|..x-x-..X-..X-P-' },
    ],

    // the reply: a few quick words and a held one, said in any bar whose tune leaves it room. Each begins at its own place in the
    // bar; from the second chorus it says the same words and ends them elsewhere
    // (a reply is made of the tune's own figure. full and lift: eight bars, each its own word, for a bar the tune leaves free: it is said in the
    // figure's rhythm, or moved in the bar, or cut to its end, so two running never say it alike. gaps: shorter ones, late in the bar, early, or a beat long)
    arps: [
        { id: 'jaz-a1', feel: ['stroll', 'bright'], thin: null, // at once, on the and of one
          gaps: ['. . . . . . . . . . 5 . 7 - - . | . . . . . . . . 7 . 3 . 5 - - . | . . . . . . . . 1^ . 7 . 3 - - . | . . . . . . . . . 3 5 . 1^ - - . |'
              + '. . . . . . . . . 7 3 . 5 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 5 . 7 - - .',
              '. . 5 . 3 . . . . . . . . . . . | . . 7 . 3 . 5 . . . . . . . . . | . . 1^ . 7 . 3 . . . . . . . . . | . . . . 5 . 3 . . . . . . . . . |'
              + '. . . . 7 . 3 . . . . . . . . . | . . 1^ 7 . 3 . . . . . . . . . . | . . 3 5 . 1^ . . . . . . . . . . | . . 5 . 3 . . . . . . . . . . .',
              '. . 5 . 3 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 3 . 5 . . . . . . . . . . . . |'
              + '. 7 . 3 . . . . . . . . . . . . | . 1^ . . 7 . . . . . . . . . . . | . 3 . . 5 . . . . . . . . . . . | . . 5 . 3 . . . . . . . . . . .'],
          full: '. . 5 . 3 . 7 - - - - . . . . . | . . . . 1^ . 5 . 3 - - - . . . . | . . 5 . 3 . 5 - . 5 - - - . . . | . . . . . . 3 . 7 . 3 - - - . . |'
              + '. . 5 . 3 . 5 - - - 7 - - . . . | . . . . . . 5 . 3 - - - . . . . | . . 5 . 3 . 5 - - - - . . . . . | . . 3 . 5 . . . 7 - - - . . . .',
          lift: '. . 5 . 3 . 5 - - - 7 - - . . . | . . . . . . 5 . 3 - - - . . . . | . . . . . . 5 . 3 . 1^ - - - . . | . . 5 . 3 . . . 7 - - - . . . . |'
              + '. . 5 . 3 . 7 - - - - . . . . . | . . . . 1^ . 5 . 3 - - - . . . . | . . 5 . 3 . 5 - - - 7 - - . . . | . . . . . . 5 . 7 . 3 - - - . .' },
        { id: 'jaz-a2', feel: ['blue', 'bright'], thin: null, // a fall from the middle of the bar
          gaps: ['. . . . . . . . . . 7 . 3 - - . | . . . . . . . . 5 . 3 . . . 1 - | . . . . . . . . 3^ . 7 . . . 5 - | . . . . . . . . 1^ . . . 3 - - . |'
              + '. . . . . . . . 5 . . . 1 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 7 . 3 - - .',
              '. . 7 . 5 . . . . . . . . . . . | 5 . 3 . . . 1 . . . . . . . . . | 3^ . 7 . . . 5 . . . . . . . . . | . . . . 1^ . 5 . . . . . . . . . |'
              + '. . . . 5 . 3 . . . . . . . . . | . . 3^ . . . 5 . . . . . . . . . | . . 1^ . . . 5 . . . . . . . . . | . . 7 . 5 . . . . . . . . . . .',
              '. . 7 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 1^ . 5 . . . . . . . . . . . . |'
              + '. 5 . 3 . . . . . . . . . . . . | . 3^ . . 5 . . . . . . . . . . . | . 1^ . . 5 . . . . . . . . . . . | . . 7 . 5 . . . . . . . . . . .'],
          full: '. . . . . . 5 . 3 - 1 - - - . . | . . . . 7 . 5 - 3 - - - . . . . | . . . . . . . . 3^ . 7 . 5 - - . | . . 7 . 5 - 3 - 1 - - - . . . . |'
              + '. . . . . . 5 . 3 - 5 - - - . . | . . . . . . . . 7 . 5 - 1^ - - . | . . . . . . 5 . 3 - 1 - - - . . | . . . . . . 3^ . 7 - 5 . 3 - . .',
          lift: '. . . . . . 5 . 3 - 5 - - - . . | . . . . . . . . 7 . 5 - 1^ - - . | . . . . 3^ . 5 - 5 - - - . . . . | . . . . . . 3^ . 7 - 5 . 3 - . . |'
              + '. . . . . . 5 . 3 - 1 - - - . . | . . . . 7 . 5 - 3 - - - . . . . | . . . . . . 5 . 3 - 5 - - - . . | . . 7 . 5 - 3 - 1 - - - . . . .' },
        { id: 'jaz-a3', feel: ['late', 'blue'], thin: null, // quiet, from the third beat
          gaps: ['. . . . . . . . . . 5~ . 7~ - - . | . . . . . . . . 3~ . . . 5~ - - . | . . . . . . . . 7~ . . . 1^~ - - . | . . . . . . . . 3~ . 5~ . . 7~ - . |'
              + '. . . . . . . . 3~ . 7~ . . 5~ - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 5~ . 7~ - - .',
              '. . 5~ . 3~ . . . . . . . . . . . | . 3~ . . . 5~ . . . . . . . . . . | . 7~ . . . 3~ . . . . . . . . . . | . . . . 3~ . 5~ . . . . . . . . . |'
              + '. . . . 3~ . 5~ . . . . . . . . . | . 7~ . 5~ . . 1^~ . . . . . . . . . | . 3~ . 7~ . . 3~ . . . . . . . . . | . . 7~ . 5~ . . . . . . . . . . .',
              '. . 5~ . 3~ . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 3~ . 5~ . . . . . . . . . . . . |'
              + '. 3~ . 7~ . . . . . . . . . . . . | . 7~ . . 5~ . . . . . . . . . . . | . 7~ . . 3~ . . . . . . . . . . . | . . 7~ . 5~ . . . . . . . . . . .'],
          full: '. . . . . . . . 5~ - 3~ - 1^~ - - . | . . . . . . . . . . 7~ - 5~ - - . | . . . . . . 3~ - 5~ - 7~ - - - . . | . . . . . . . . 3~ . 5~ - - - - . |'
              + '. . . . . . . . 5~ - 3~ - 7~ - - . | . . . . . . 7~ - 1^~ . 3~ - - - . . | . . . . . . . . 5~ - 3~ - 1^~ - - . | . . . . . . . . . . 3~ . 7~ - - .',
          lift: '. . . . . . . . 5~ - 3~ - 7~ - - . | . . . . . . 5~ - 1^~ . 3~ - - - . . | . . . . . . . . 3~ - 5~ - 1^~ - - . | . . . . . . . . . . 3~ . 7~ - - . |'
              + '. . . . . . . . 5~ - 3~ - 1^~ - - . | . . . . . . . . . . 7~ - 5~ - - . | . . . . . . . . 5~ - 3~ - 7~ - - . | . . . . . . . . 3~ . 5~ - - - - .' },
        { id: 'jaz-a4', feel: ['late', 'stroll', 'bright'], thin: null, // in threes, across the beat
          gaps: ['. . . . . . . . . 3 . . 1^ - - . | . . . . . . . . 7 . . 5 . . 3 - | . . . . . . . . 5 . . 3 . . 7 - | . . . . . . . . 1^ . . 5 . 3 - . |'
              + '. . . . . . . . 7 . . 5 . 3 - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . 3 . . 1^ - - .',
              '. . 3 . . 5 . . . . . . . . . . | 7 . . 1 . . 5 . . . . . . . . . | 5 . . 3 . . 1^ . . . . . . . . . | . . . 1^ . . 5 . . . . . . . . . |'
              + '. . . 7 . . 5 . . . . . . . . . | . 5 . . 3 . 5 . . . . . . . . . | . 1^ . . 7 . 3 . . . . . . . . . | . . 3 . . 5 . . . . . . . . . .',
              '. 3 . . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 1^ . . 5 . . . . . . . . . . . . |'
              + '7 . . 5 . . . . . . . . . . . . | . . 5 . 3 . . . . . . . . . . . | . . 1^ . 3 . . . . . . . . . . . | . 3 . . 5 . . . . . . . . . . .'],
          full: '. . . . 3 . . 5 . . 1^ - - - . . | . . 1^ . . 5 . . 3 - - - . . . . | . . . . 1 . . 3 . . 7 . . 5 - . | . . . . . . 5 . . 5 . . 3 - - . |'
              + '. . . . 3 . . 5 . . 7 - - - . . | . . . . . . 5 . . . 3 - - - . . | . . . . 3 . . 7 . . 1^ - - - . . | . 7 . . 5 . . 1^ - - - . . . . .',
          lift: '. . . . 3 . . 5 . . 7 - - - . . | . . . . . . 5 . . . 3 - - - . . | . . 1 . . 3 . . 5 - - - . . . . | . 7 . . 5 . . 1^ - - - . . . . . |'
              + '. . . . 3 . . 5 . . 1^ - - - . . | . . 1^ . . 5 . . 3 - - - . . . . | . . . . 3 . . 7 . . 7 - - - . . | . . . . . . 5 . . 5 . . 3 - - .' },
        { id: 'jaz-a5', feel: ['late', 'blue', 'stroll'], thin: null, // two words, late: a nod
          gaps: ['. . . . . . . . . . 5 . 7 - - . | . . . . . . . . 3 . . . 7 - - . | . . . . . . . . 1^ . . . 3 - - . | . . . . . . . . . 7 . . 5 - - . |'
              + '. . . . . . . . . 3 . . 7 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 5 . 7 - - .',
              '. . 5 . 3 . . . . . . . . . . . | . 3 . . . 5 . . . . . . . . . . | . 1^ . . . 5 . . . . . . . . . . | . . . . 5 . 3 . . . . . . . . . |'
              + '. . . . 3 . 5 . . . . . . . . . | . . 1^ . . 5 . . . . . . . . . . | . . 5 . . 3 . . . . . . . . . . | . . 5 . 3 . . . . . . . . . . .',
              '. . 5 . 3 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 7 . 3 . . . . . . . . . . . . |'
              + '. 3 . 5 . . . . . . . . . . . . | . 1^ . . 5 . . . . . . . . . . . | . 7 . . 3 . . . . . . . . . . . | . . 5 . 3 . . . . . . . . . . .'],
          full: '. . . . . . . . . . 5 . 3 - - . | . . . . . . 5 . 7 - - - . . . . | . . . . . . . . . . . . 3 . 5 - | . . . . . . . . 7 . 5 - - - . . |'
              + '. . . . . . . . . . 5 . 1^ - - . | . . . . 5 . 3 - - - - . . . . . | . . . . . . . . . . 5 . 3 - - . | . . . . . . 3 . 5 - - - . . . .',
          lift: '. . . . . . . . . . 5 . 1^ - - . | . . . . 5 . 3 - - - - . . . . . | . . . . . . . . . . 3 . 7 - - . | . . . . . . 3 . 5 - - - . . . . |'
              + '. . . . . . . . . . 5 . 3 - - . | . . . . . . 5 . 7 - - - . . . . | . . . . . . . . . . 5 . 1^ - - . | . . . . . . . . 7 . 5 - - - . .' },
        // and those written to one tune, which say its own rhythm back (hooks.arps)
        { id: 'jaz-r1', feel: ['own'], weight: 2, thin: null, // to h1a: its two quick words and a long one, climbing where they fell
          gaps: ['. . . . . . . . . . 3 . 7 - - . | . . . . . . . . 5 . 7 . 1^ - - . | . . . . . . . . 7 . 5 . 3 - - . | . . . . . . . . 5 . . . 3 - - . |'
              + '. . . . . . . . 5 . . . 1^ - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 3 . 7 - - .',
              '. . 3 . 5 . . . . . . . . . . . | . . 5 . 7 . 1^ . . . . . . . . . | . . 7 . 5 . 3 . . . . . . . . . | . . . . 7 . 5 . . . . . . . . . |'
              + '. . . . 5 . 7 . . . . . . . . . | . . 7 . . . 5 . . . . . . . . . | . . 7 . . . 5 . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .',
              '. . 3 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 5 . 7 . . . . . . . . . . . . |'
              + '. 5 . 7 . . . . . . . . . . . . | . 7 . . 5 . . . . . . . . . . . | . 7 . . 5 . . . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .'],
          full: '. . 3 - 5 - 7 - - - - . . . . . | . . . . 3 - 5 - 1^ - - - . . . . | . . 3 - 5 - 7 - - . 5 - - . . . | . . . . . . 5 - 7 - . . 3 - - . |'
              + '. . 3 - 5 - 1^ - - - - . . . . . | . . . . . . 3 - 5 - 1^ - - - . . | . . 3 - 7 - 5 - - - - . . . . . | . . . . 7 - 5 - 5 - 3 - - - . .',
          lift: '. . 3 - 5 - 1^ - - - - . . . . . | . . . . . . 3 - 5 - 1^ - - - . . | . . 5 - 7 - 5 - - - - . . . . . | . . . . 7 - 5 - 5 - 3 - - - . . |'
              + '. . 3 - 5 - 7 - - - - . . . . . | . . . . 3 - 5 - 1^ - - - . . . . | . . 3 - 5 - 1^ - - - - . . . . . | . . . . . . 5 - 7 - . . 3 - - .' },
        { id: 'jaz-r1b', feel: ['own'], weight: 2, thin: null, // to h1b: its wide step first and the leaning one last, after the long note has gone
          gaps: ['. . . . . . . . 3 . . . 7 - - . | . . . . . . . . . . 5 . 1^ - - . | . . . . . . . . . . 7 . 3 - - . | . . . . . . . . 3 . 7 . 5 - - . |'
              + '. . . . . . . . 5 . 3 . 1^ - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 3 . . . 7 - - .',
              '. . 3 . . . 5 . . . . . . . . . | . 5 . 3 . . . . . . . . . . . . | . 7 . 5 . . . . . . . . . . . . | . . 3 . . . 5 . . . . . . . . . |'
              + '. . 5 . . . 3 . . . . . . . . . | . . 7 . 5 . 3 . . . . . . . . . | . . 3 . 7 . 5 . . . . . . . . . | . . 3 . . . 5 . . . . . . . . .',
              '. . 3 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 3 . 7 . . . . . . . . . . . . |'
              + '. 5 . 3 . . . . . . . . . . . . | . 7 . . 5 . . . . . . . . . . . | . 3 . . 5 . . . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .'],
          full: '. . . . 3 - - . 5 - . . 7 - . . | . . . . . . 3 - - . 5 . 7 - - . | . . . . 5 - - . 3 - . . 5 . 7 - | . . . . . . . . 5 . 7 . 3 - - . |'
              + '. . . . 3 - - . 5 - . . 1^ - - . | . . . . . . 7 . 5 - - . 3 - - . | . . . . 5 - - . 5 - . . 7 - . . | . . . . . . 3 . 5 . 1^ - - - - .',
          lift: '. . . . 3 - - . 5 - . . 1^ - - . | . . . . . . 7 . 5 - - . 3 - - . | . . . . 5 - - . 7 - . . 3 - - . | . . . . . . 3 . 5 . 1^ - - - - . |'
              + '. . . . 3 - - . 5 - . . 7 - . . | . . . . . . 3 - - . 5 . 7 - - . | . . . . 5 - - . 5 - . . 1^ - - . | . . . . . . . . 5 . 7 . 3 - - .' },
        { id: 'jaz-r1c', feel: ['own'], weight: 2, thin: null, // to h1c: the skip out of its long note, early once, late once
          gaps: ['. . . . . . . . . . 3 . 7 - - . | . . . . . . . . 7 . 5 . 3 - - . | . . . . . . . . 5 . 3 . 7 - - . | . . . . . . . . 3 . . . 1^ - - . |'
              + '. . . . . . . . 7 . . . 3 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 3 . 7 - - .',
              '. . 3 . 5 . . . . . . . . . . . | . . 7 . 5 . 3 . . . . . . . . . | . . 5 . 3 . 7 . . . . . . . . . | . . . . 3 . 5 . . . . . . . . . |'
              + '. . . . 7 . 5 . . . . . . . . . | . . 5 . . . 3 . . . . . . . . . | . . 3 . . . 5 . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .',
              '. . 3 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 3 . 5 . . . . . . . . . . . . |'
              + '. 7 . 5 . . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . 3 . . 5 . . . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .'],
          full: '5 - - - - - . . 3 . 5 . 7 - - . | . . . . 5 - - - - . 3 . 7 - - . | 5 - - - - - . . 7 . 5 . 3 - - . | . . 3 . 7 . 5 - - - - . . . . . |'
              + '5 - - - - - . . 3 . 5 . 1^ - - . | . . 7 - - - - . 5 . 1^ - - - . . | 5 - - - - - . . 3 . 5 . 7 - - . | . . . . . . 5 . 7 . 3 - - - - .',
          lift: '5 - - - - - . . 3 . 5 . 1^ - - . | . . 7 - - - - . 5 . 1^ - - - . . | 3 - - - - - . . 5 . 3 . 7 - - . | . . . . . . 5 . 7 . 3 - - - - . |'
              + '5 - - - - - . . 3 . 5 . 7 - - . | . . . . 5 - - - - . 3 . 7 - - . | 5 - - - - - . . 3 . 5 . 1^ - - . | . . 3 . 7 . 5 - - - - . . . . .' },
        { id: 'jaz-r2a', feel: ['own'], weight: 2, thin: null, // to h2a: in threes like the tune: a step down and a leap
          gaps: ['. . . . . . . . . 5 . . 1^ - - . | . . . . . . . . 3 . . 5 . . 7 - | . . . . . . . . 7 . . 5 . . 3 - | . . . . . . . . 5 . . 3 . 7 - . |'
              + '. . . . . . . . 3 . . 5 . 7 - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . 5 . . 1^ - - .',
              '. . 5 . . 3 . . . . . . . . . . | 3 . . 7 . . 5 . . . . . . . . . | 7 . . 5 . . 3 . . . . . . . . . | . . . 5 . . 3 . . . . . . . . . |'
              + '. . . 3 . . 5 . . . . . . . . . | . 7 . . 5 . 3 . . . . . . . . . | . 5 . . 3 . 5 . . . . . . . . . | . . 5 . . 3 . . . . . . . . . .',
              '. 5 . . 3 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 5 . . 3 . . . . . . . . . . . . |'
              + '3 . . 5 . . . . . . . . . . . . | . . 7 . 5 . . . . . . . . . . . | . . 5 . 3 . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . .'],
          full: '3 . . 1 . . 5 - - - . . . . . . | . . . 5 . . 3 . . 7 - - - . . . | 5 . . 3 . . 7 - - - . . . . . . | . . . . . 7 . . 3 . . 1^ - - - . |'
              + '. . . . 5 . . 3 . . 1^ - - - . . | 3 . . 7 . . 5 . . 1^ - - - . . . | 3 . . 1 . . 5 - - - . . . . . . | . . . . 7 . . 5 . . 3 - - - . .',
          lift: '. . . . 5 . . 3 . . 1^ - - - . . | 3 . . 7 . . 5 . . 1^ - - - . . . | . . 3 . . 5 . . 1^ - - - . . . . | . . . . 7 . . 5 . . 3 - - - . . |'
              + '3 . . 1 . . 5 - - - . . . . . . | . . . 5 . . 3 . . 7 - - - . . . | . . . . 5 . . 3 . . 1^ - - - . . | . . . . . 5 . . 3 . . 1^ - - - .' },
        { id: 'jaz-r2b', feel: ['own'], weight: 2, thin: null, // to h2b: its three falling notes turned to climb, or let fall to the end
          gaps: ['. . . . . . . . . . 7 . 3 - - . | . . . . . . . . 3 . 5 . 1^ - - . | . . . . . . . . 5 . 7 . 3 - - . | . . . . . . . . 1^ . . . 5 - - . |'
              + '. . . . . . . . 3 . . . 1^ - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 7 . 3 - - .',
              '. . 7 . 5 . . . . . . . . . . . | . . 3 . 5 . 1^ . . . . . . . . . | . . 5 . 7 . 3 . . . . . . . . . | . . . . 1^ . 7 . . . . . . . . . |'
              + '. . . . 3 . 5 . . . . . . . . . | . . 7 . . . 5 . . . . . . . . . | . . 1^ . . . 5 . . . . . . . . . | . . 7 . 5 . . . . . . . . . . .',
              '. . 7 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 1^ . 7 . . . . . . . . . . . . |'
              + '. 3 . 5 . . . . . . . . . . . . | . 7 . . 5 . . . . . . . . . . . | . 1^ . . 5 . . . . . . . . . . . | . . 7 . 5 . . . . . . . . . . .'],
          full: '. . 3 . 7 . 5 - - - . . 5 - - . | . . . . . . 5 . 3 . 1 - - - . . | . . 3 . 5 . 7 - - - - - . . . . | . . . . 7 . 5 . . . 3 - - - . . |'
              + '. . 3 . 5 . 1^ - - - - - . . . . | . . . . . . 3 . 5 . 7 - - - . . | . . 3 . 7 . 5 - - - . . 5 - - . | . . . . 1^ . 5 . 5 - . . 3 - - .',
          lift: '. . 3 . 5 . 1^ - - - - - . . . . | . . . . . . 3 . 5 . 7 - - - . . | . . . . 3 . 5 . 1^ - - - . . . . | . . . . 1^ . 7 . 5 - . . 3 - - . |'
              + '. . 3 . 7 . 5 - - - . . 5 - - . | . . . . . . 5 . 3 . 1 - - - . . | . . 3 . 5 . 1^ - - - - - . . . . | . . . . 7 . 5 . . . 3 - - - . .' },
        { id: 'jaz-r2c', feel: ['own'], weight: 2, thin: null, // to h2c: the bounce on two notes, and where it jumps to
          gaps: ['. . . . . . . . . . 5 . 3 - - . | . . . . . . . . 3 . . . 7 - - . | . . . . . . . . 7 . . . 1^ - - . | . . . . . . . . 5 . 3 . . . 7 - |'
              + '. . . . . . . . 3 . 5 . . . 7 - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 5 . 3 - - .',
              '. . 7 . 5 . . . . . . . . . . . | . 3 . . . 5 . . . . . . . . . . | . 7 . . . 5 . . . . . . . . . . | . . . . 5 . 3 . . . . . . . . . |'
              + '. . . . 3 . 5 . . . . . . . . . | 7 . 5 . . . 1^ . . . . . . . . . | 5 . 3 . . . 5 . . . . . . . . . | . . 7 . 5 . . . . . . . . . . .',
              '. . 7 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 5 . 3 . . . . . . . . . . . . |'
              + '. 3 . 5 . . . . . . . . . . . . | . 7 . . 5 . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . . 7 . 5 . . . . . . . . . . .'],
          full: '3 . 5 . . . 3 . 7 - - - . . . . | . . . . 7 . 5 . 3 - - - . . . . | 5 . 7 . . . 5 . 3 - - - . . . . | . . 3 . 5 . . . 3 . 7 - - - . . |'
              + '3 . 5 . . . 3 . 5 - - - . . . . | . . 5 . . . 1^ - - - - . . . . . | 3 . 5 . . . 3 . 7 - - - . . . . | . . . . 7 . 5 . . . 3 - - - . .',
          lift: '3 . 5 . . . 3 . 5 - - - . . . . | . . 5 . . . 1^ - - - - . . . . . | 5 . 7 . . . 5 . 1^ - - - . . . . | . . . . 7 . 5 . . . 3 - - - . . |'
              + '3 . 5 . . . 3 . 7 - - - . . . . | . . . . 7 . 5 . 3 - - - . . . . | 3 . 5 . . . 3 . 5 - - - . . . . | . . 3 . 5 . . . 3 . 7 - - - . .' },
        { id: 'jaz-r3a', feel: ['own'], weight: 2, thin: null, // to h3a: two taps, a wait, and a rise where the tune dropped
          gaps: ['. . . . . . . . . . 5 . 3 - - . | . . . . . . . . 3 . 5 . . . 1^ - | . . . . . . . . 7 . 5 . . . 3 - | . . . . . . . . 5 . . . 7 - - . |'
              + '. . . . . . . . 3 . . . 1^ - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 5 . 3 - - .',
              '. . 5 . 7 . . . . . . . . . . . | 3 . 5 . . . 1^ . . . . . . . . . | 7 . 5 . . . 3 . . . . . . . . . | . . . . 5 . 3 . . . . . . . . . |'
              + '. . . . 3 . 5 . . . . . . . . . | . . 7 . . . 5 . . . . . . . . . | . . 5 . . . 3 . . . . . . . . . | . . 5 . 7 . . . . . . . . . . .',
              '. . 5 . 7 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 5 . 3 . . . . . . . . . . . . |'
              + '. 3 . 5 . . . . . . . . . . . . | . 7 . . 5 . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . . 5 . 7 . . . . . . . . . . .'],
          full: '3 . 5 . . . 7 - - - - - . . . . | . . . . . . 5 . 7 . . . 3 - - . | 5 . 3 . . . 5 - - - - - . . . . | . . . . 5 . 7 . . . 3 - - - . . |'
              + '3 . 5 . . . 1^ - - - - - . . . . | . . 3 . 5 . . . 1^ - - - . . . . | 3 . 5 . . . 7 - - - - - . . . . | . . . . . . . . 7 . 5 . 3 - - .',
          lift: '3 . 5 . . . 1^ - - - - - . . . . | . . 3 . 5 . . . 1^ - - - . . . . | 5 . 7 . . . 5 - - - - - . . . . | . . . . . . . . 7 . 5 . 3 - - . |'
              + '3 . 5 . . . 7 - - - - - . . . . | . . . . . . 5 . 7 . . . 3 - - . | 3 . 5 . . . 1^ - - - - - . . . . | . . . . 5 . 7 . . . 3 - - - . .' },
        { id: 'jaz-r3b', feel: ['own'], weight: 2, thin: null, // to h3b: the dragged note and the two after it, up or down
          gaps: ['. . . . . . . . 7 . . . 3 - - . | . . . . . . . . 3 . . . 5 . 1^ - | . . . . . . . . 5 . . . 7 . 3 - | . . . . . . . . . . 1^ . 5 - - . |'
              + '. . . . . . . . . . 3 . 1^ - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 7 . . . 3 - - .',
              '. . 7 . . . 5 . . . . . . . . . | 3 . . . 5 . 1^ . . . . . . . . . | 5 . . . 7 . 3 . . . . . . . . . | . . 1^ . . . 7 . . . . . . . . . |'
              + '. . 3 . . . 5 . . . . . . . . . | . . 5 . 7 . . . . . . . . . . . | . . 1^ . 7 . . . . . . . . . . . | . . 7 . . . 5 . . . . . . . . .',
              '. . 7 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 1^ . 7 . . . . . . . . . . . . |'
              + '. 3 . 5 . . . . . . . . . . . . | . 5 . . 7 . . . . . . . . . . . | . 1^ . . 7 . . . . . . . . . . . | . . 7 . 5 . . . . . . . . . . .'],
          full: '. . . . 7 - - . 5 . 1^ - - - . . | . . 7 - - . 5 . 3 - - - . . . . | . . . . 5 - - . 3 . 7 - - - . . | . . . . . . 3 - - . 5 . 1^ - - . |'
              + '. . . . 5 - - . 3 . 1^ - - - . . | . . 3 - - . 5 . . . 7 - - - . . | . . . . 7 - - . 5 . 1^ - - - . . | . . . . 5 - - . 7 . 5 . 1^ - - .',
          lift: '. . . . 5 - - . 3 . 1^ - - - . . | . . 3 - - . 5 . . . 7 - - - . . | . . . . 3 - - . 5 . 3 - - - . . | . . . . 5 - - . 7 . 5 . 1^ - - . |'
              + '. . . . 7 - - . 5 . 1^ - - - . . | . . 7 - - . 5 . 3 - - - . . . . | . . . . 5 - - . 3 . 1^ - - - . . | . . . . . . 3 - - . 5 . 1^ - - .' },
        { id: 'jaz-r3g', feel: ['own'], weight: 2, thin: null, // to h3g: the same kind of remark from across the room, never twice in one place
          gaps: ['. . . . . . . . . . 5 . 1^ - - . | . . . . . . . . 3 . 5 . 7 - - . | . . . . . . . . 7 . 5 . 3 - - . | . . . . . . . . 3 . . . 1^ - - . |'
              + '. . . . . . . . 3 . . . 7 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 5 . 1^ - - .',
              '. . 5 . 3 . . . . . . . . . . . | . . 3 . 5 . 7 . . . . . . . . . | . . 7 . 5 . 3 . . . . . . . . . | . . . . 3 . 5 . . . . . . . . . |'
              + '. . . . 3 . 5 . . . . . . . . . | . . 7 . . . 5 . . . . . . . . . | . . 3 . . . 5 . . . . . . . . . | . . 5 . 3 . . . . . . . . . . .',
              '. . 5 . 3 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 3 . 5 . . . . . . . . . . . . |'
              + '. 3 . 5 . . . . . . . . . . . . | . 7 . . 5 . . . . . . . . . . . | . 3 . . 5 . . . . . . . . . . . | . . 5 . 3 . . . . . . . . . . .'],
          full: '. . . . . . 3 . 5 - 7 - - - . . | . . 5 . 3 - 1^ - - - - . . . . . | . . . . . . . . 7 . 5 . 3 - - . | . . . . 3 . 5 - 1^ - - - . . . . |'
              + '. . . . . . 5 . 7 - 3 - - - . . | . . . . . . . . 5 . 3 - 7 - - . | . . . . . . 3 . 5 - 7 - - - . . | . . 7 . 5 - 3 - - - - . . . . .',
          lift: '. . . . . . 5 . 7 - 3 - - - . . | . . . . . . . . 5 . 3 - 7 - - . | . . . . 3 . 5 - 7 - - - . . . . | . . 7 . 5 - 3 - - - - . . . . . |'
              + '. . . . . . 3 . 5 - 7 - - - . . | . . 5 . 3 - 1^ - - - - . . . . . | . . . . . . 5 . 7 - 3 - - - . . | . . . . 3 . 5 - 1^ - - - . . . .' },
        { id: 'jaz-r4', feel: ['own'], weight: 2, thin: null, // to h4a: up a third and down, from the other side of the beat
          gaps: ['. . . . . . . . . . 3 . 7 - - . | . . . . . . . . 5 . 7 . . . 3 - | . . . . . . . . 7 . 5 . . . 1^ - | . . . . . . . . . 5 . . 5 - - . |'
              + '. . . . . . . . . 5 . . 3 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 3 . 7 - - .',
              '. . 3 . 5 . . . . . . . . . . . | 5 . 7 . . . 5 . . . . . . . . . | 7 . 3 . . . 1^ . . . . . . . . . | . . . . 5 . 3 . . . . . . . . . |'
              + '. . . . 7 . 5 . . . . . . . . . | . . 7 . . 5 . . . . . . . . . . | . . 7 . . 3 . . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .',
              '. . 3 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 5 . 3 . . . . . . . . . . . . |'
              + '. 5 . 7 . . . . . . . . . . . . | . 7 . . 5 . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .'],
          full: '. . . . 3 . 5 - - . 3 - - - . . | . . . . . . . . 3 - . 5 - . 7 - | . . . . 7 . 3 - - . 5 - - - . . | . . . . . . 5 . 7 - - . 5 - - . |'
              + '. . . . 3 . 5 - - . 7 - - - . . | . . 3 . 5 - - . 7 - - - . . . . | . . . . 7 . 3 - - . 3 - - - . . | . . . . . . 7 . 5 . . 1^ - - - .',
          lift: '. . . . 3 . 5 - - . 7 - - - . . | . . 7 . 5 - - . 7 - - - . . . . | . . . . 7 . 3 - - . 1^ - - - . . | . . . . . . 7 . 5 . . 1^ - - - . |'
              + '. . . . 3 . 5 - - . 3 - - - . . | . . . . . . . . 3 - . 5 - . 7 - | . . . . 7 . 3 - - . 7 - - - . . | . . . . . . 5 . 7 - - . 5 - - .' },
        { id: 'jaz-r4b', feel: ['own'], weight: 2, thin: null, // to h4b: a long and two shorts out of its march, begun after the last note
          gaps: ['. . . . . . . . 5 . . . 7 - - . | . . . . . . . . 7 . . . 5 . 3 - | . . . . . . . . 3 . . . 5 . 1^ - | . . . . . . . . . . 5 . 3 - - . |'
              + '. . . . . . . . . . 7 . 3 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 5 . . . 7 - - .',
              '. . 5 . . . 3 . . . . . . . . . | 7 . . . 1 . 5 . . . . . . . . . | 3 . . . 7 . 1^ . . . . . . . . . | . . 5 . . . 7 . . . . . . . . . |'
              + '. . 7 . . . 5 . . . . . . . . . | . . 3 . 5 . . . . . . . . . . . | . . 7 . 3 . . . . . . . . . . . | . . 7 . . . 5 . . . . . . . . .',
              '. . 5 . 3 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 5 . 7 . . . . . . . . . . . . |'
              + '. 7 . 5 . . . . . . . . . . . . | . 3 . . 5 . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . . 7 . 5 . . . . . . . . . . .'],
          full: '5 - - . 3 - 5 - 7 - - - . . . . | . . . . . . 5 - - . 3 . 5 - - . | 7 - - . 1 - 3 - 5 - - - . . . . | . . . . . . . . 3 - - . 5 . 7 - |'
              + '5 - - . 3 - 5 - 1^ - - - . . . . | . . . . . . 5 . 7 - - . 3 - - . | 5 - - . 7 - 3 - 7 - - - . . . . | . . . . . . 5 - - . 3 . 1^ - - .',
          lift: '5 - - . 3 - 5 - 1^ - - - . . . . | . . . . . . 5 . 7 - - . 3 - - . | 3 - - . 7 - 1^ - 5 - - - . . . . | . . . . . . 3 - - . 5 . 1^ - - . |'
              + '5 - - . 3 - 5 - 7 - - - . . . . | . . . . . . 5 - - . 3 . 5 - - . | 5 - - . 7 - 3 - 1^ - - - . . . . | . . . . . . . . 3 - - . 5 . 7 -' },
        { id: 'jaz-r4c', feel: ['own'], weight: 2, thin: null, // to h4c: its three steps, coming down where it climbed; and once in threes, as its verse goes
          gaps: ['. . . . . . . . . . 7 . 3 - - . | . . . . . . . . . 3 . . 7 - - . | . . . . . . . . . 5 . . 7 - - . | . . . . . . . . 1^ . . 7 . . 5 - |'
              + '. . . . . . . . 3 . . 5 . . 7 - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 7 . 3 - - .',
              '. . 7 . 5 . . . . . . . . . . . | . 3 . . 5 . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . . . . 1^ . 7 . . . . . . . . . |'
              + '. . . . 3 . 5 . . . . . . . . . | 5 . . 3 . . 7 . . . . . . . . . | 1^ . . 7 . . 3 . . . . . . . . . | . . 7 . 5 . . . . . . . . . . .',
              '. . 7 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 1^ . 7 . . . . . . . . . . . . |'
              + '. 3 . 5 . . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . 1^ . . 3 . . . . . . . . . . . | . . 7 . 5 . . . . . . . . . . .'],
          full: '. . . . 3 . 5 . 7 - - - . . . . | . . 7 . 1 . 5 - - - - . . . . . | . . . . . . . . 5 . 3 . 7 - - . | . . . . . . 3 . 5 . 7 - - - . . |'
              + '. . . . 3 . 5 . 1^ - - - . . . . | . . . 7 - - 5 - - 3 - - - . . . | . . . . 7 . 3 . 7 - - - . . . . | . . . . . . . . 3 . 5 . 1^ - - .',
          lift: '. . . . 3 . 5 . 1^ - - - . . . . | . . . 7 - - 5 - - 3 - - - . . . | . . . . 3 . 1^ . 3 - - - . . . . | . . . . . . . . 3 . 5 . 1^ - - . |'
              + '. . . . 3 . 5 . 7 - - - . . . . | . . 7 . 5 . 3 - - - - . . . . . | . . . . 7 . 3 . 1^ - - - . . . . | . . . . . . 5 . 5 . 7 - - - . .' },
        { id: 'jaz-r5', feel: ['own'], weight: 2, thin: null, // to h5a: a held note first, then the two quick steps
          gaps: ['. . . . . . . . . . 5 . 3 - - . | . . . . . . . . 7 . . . . . 1^ - | . . . . . . . . 3 . . . . . 7 - | . . . . . . . . 5 . 3 . 7 - - . |'
              + '. . . . . . . . 7 . 5 . 1^ - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 5 . 3 - - .',
              '. . 5 . 7 . . . . . . . . . . . | 7 . . . . . 5 . . . . . . . . . | 3 . . . . . 5 . . . . . . . . . | . . . . 5 . 3 . . . . . . . . . |'
              + '. . . . 7 . 5 . . . . . . . . . | . . 3 . 5 . 7 . . . . . . . . . | . . 5 . 3 . 7 . . . . . . . . . | . . 5 . 3 . . . . . . . . . . .',
              '. . 5 . 7 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 5 . 3 . . . . . . . . . . . . |'
              + '. 7 . 5 . . . . . . . . . . . . | . 3 . . 5 . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . . 5 . 3 . . . . . . . . . . .'],
          full: '5 - - - . . 7 . 3 - - - . . . . | . . 5 - - - . . 7 . 5 - - - . . | 5 - - - . . 3 . 7 - - - . . . . | . . . . 3 - - - . . 7 . 5 - - . |'
              + '5 - - - . . 7 . 1^ - - - . . . . | . . 3 . 5 . 7 - - - - . . . . . | 5 - - - . . 7 . 3 - - - . . . . | . . 5 - - - . . 5 . 3 - - - . .',
          lift: '5 - - - . . 7 . 1^ - - - . . . . | . . 3 . 5 . 7 - - - - . . . . . | 3 - - - . . 5 . 7 - - - . . . . | . . 5 - - - . . 5 . 3 - - - . . |'
              + '5 - - - . . 7 . 3 - - - . . . . | . . 5 - - - . . 7 . 5 - - - . . | 5 - - - . . 7 . 1^ - - - . . . . | . . . . 3 - - - . . 7 . 5 - - .' },
        { id: 'jaz-r5b', feel: ['own'], weight: 2, thin: null, // to h5b: a word, a long one, and the next bar's note already there
          gaps: ['. . . . . . . . . . 3 . 1^ - - . | . . . . . . . . . 7 . . 3 - - . | . . . . . . . . . 5 . . 7 - - . | . . . . . . . . 5 . . 7 . . 3 - |'
              + '. . . . . . . . 7 . . 5 . . 3 - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 3 . 1^ - - .',
              '. . 3 . 5 . . . . . . . . . . . | . 7 . . 5 . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . . . . 5 . 3 . . . . . . . . . |'
              + '. . . . 7 . 5 . . . . . . . . . | 5 . . 3 . . 7 . . . . . . . . . | 5 . . 7 . . 3 . . . . . . . . . | . . 5 . 3 . . . . . . . . . . .',
              '. . 3 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 5 . 3 . . . . . . . . . . . . |'
              + '. 7 . 5 . . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . 5 . . 7 . . . . . . . . . . . | . . 5 . 3 . . . . . . . . . . .'],
          full: '. . . . . . 3 . 5 - - - . . 7 - | . . . . 3 . 5 - - - . . 1^ - - . | . . . . . . 5 . 7 - - - . . 3 - | . . . . . . . . 5 . 3 - - - . . |'
              + '. . 3 . 5 - - - . . 1^ - - - . . | . . . . . . 7 . 5 . 3 - - - . . | . . . . . . 3 . 5 - - - . . 7 - | . . . . . 3 - . 5 . 3 - - - . .',
          lift: '. . 3 . 5 - - - . . 1^ - - - . . | . . . . . . 7 . 5 . 3 - - - . . | . . 5 . 3 - - - . . 7 - - - . . | . . . . . 3 - . 5 . 3 - - - . . |'
              + '. . . . . . 3 . 5 - - - . . 7 - | . . . . 3 . 5 - - - . . 1^ - - . | . . 3 . 5 - - - . . 1^ - - - . . | . . . . . . . . 5 . 3 - - - . .' },
        { id: 'jaz-r5g', feel: ['own'], weight: 2, thin: null, // to h5g: two words, always up where the tune goes down
          gaps: ['. . . . . . . . . . 3 . 5 - - . | . . . . . . . . 5 . . . 7 - - . | . . . . . . . . 3 . . . 5 - - . | . . . . . . . . 5 . 7 . 1^ - - . |'
              + '. . . . . . . . 5 . 1^ . 7 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 3 . 5 - - .',
              '. . 3 . 7 . . . . . . . . . . . | . 5 . . . 1^ . . . . . . . . . . | . 3 . . . 1^ . . . . . . . . . . | . . . . 5 . 3 . . . . . . . . . |'
              + '. . . . 5 . 1^ . . . . . . . . . | . . 3 . 1^ . 5 . . . . . . . . . | . . 5 . 7 . 1^ . . . . . . . . . | . . 5 . 3 . . . . . . . . . . .',
              '. . 3 . 7 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 5 . 3 . . . . . . . . . . . . |'
              + '. 5 . 1^ . . . . . . . . . . . . | . 3 . . 1^ . . . . . . . . . . . | . 5 . . 7 . . . . . . . . . . . | . . 5 . 3 . . . . . . . . . . .'],
          full: '. . 3 . 7 - - - - . . . . . . . | . . . . 5 . 1^ - - - - . . . . . | . . . . . . 3 . 7 - - - . . . . | . . 5 . 3 - - - - . . . . . . . |'
              + '. . . . . . 3 . 1^ - - - . . . . | . . 5 . 7 . 1^ - - - - . . . . . | . . 3 . 7 - - - - . . . . . . . | . . . . . . . . 7 . 3 - - - . .',
          lift: '. . . . . . 3 . 1^ - - - . . . . | . . 5 . 7 . 1^ - - - - . . . . . | . . . . 3 . 1^ - - - - . . . . . | . . . . . . . . 7 . 3 - - - . . |'
              + '. . 3 . 7 - - - - . . . . . . . | . . . . 5 . 1^ - - - - . . . . . | . . . . . . 3 . 1^ - - - . . . . | . . 5 . 3 - - - - . . . . . . .' },
        { id: 'jaz-r6', feel: ['own'], weight: 2, thin: null, // to h6a: the held note and its two words, going up
          gaps: ['. . . . . . . . . . 3 . 7 - - . | . . . . . . . . 5 . 3 . 7 - - . | . . . . . . . . 7 . 5 . 3 - - . | . . . . . . . . 5 . . . . . 1^ - |'
              + '. . . . . . . . 5 . . . . . 7 - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 3 . 7 - - .',
              '. . 3 . 5 . . . . . . . . . . . | . . 5 . 3 . 5 . . . . . . . . . | . . 7 . 5 . 3 . . . . . . . . . | . . . . 5 . 7 . . . . . . . . . |'
              + '. . . . 5 . 3 . . . . . . . . . | 7 . . . . . 5 . . . . . . . . . | 5 . . . . . 7 . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .',
              '. . 3 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 5 . 7 . . . . . . . . . . . . |'
              + '. 5 . 3 . . . . . . . . . . . . | . 7 . . 5 . . . . . . . . . . . | . 5 . . 7 . . . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .'],
          full: '. . 3 - - - 5 . 7 - - - . . . . | . . . . 5 - - - . . 3 . 7 - - . | . . 3 - - - 5 . 1^ - - - . . . . | . . 3 - - - . . 5 . 1^ - - - . . |'
              + '. . 5 - - - 7 . 3 - - - . . . . | 3 - - - . . 5 . 7 . 1^ - - - . . | . . 3 - - - 5 . 7 - - - . . . . | . . . . 7 - 5 . 3 - - - . . . .',
          lift: '. . 5 - - - 7 . 3 - - - . . . . | 3 - - - . . 5 . 7 . 1^ - - - . . | . . 3 - - - 5 . 3 - - - . . . . | . . . . 5 - 7 . 3 - - - . . . . |'
              + '. . 3 - - - 5 . 7 - - - . . . . | . . . . 5 - - - . . 3 . 7 - - . | . . 5 - - - 7 . 3 - - - . . . . | . . 3 - - - . . 5 . 1^ - - - . .' },
        { id: 'jaz-r6b', feel: ['own'], weight: 2, thin: null, // to h6b: the short note and its landing; the long one only where there is a whole bar for it
          gaps: ['. . . . . . . . . . 3 . 7 - - . | . . . . . . . . 7 . 5 . 3 - - . | . . . . . . . . 5 . 3 . 1^ - - . | . . . . . . . . 5 . . . 3 - - . |'
              + '. . . . . . . . 7 . . . 3 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 3 . 7 - - .',
              '. . 3 . 5 . . . . . . . . . . . | . . 7 . 5 . 3 . . . . . . . . . | . . 5 . 3 . 1^ . . . . . . . . . | . . . . 5 . 7 . . . . . . . . . |'
              + '. . . . 7 . 5 . . . . . . . . . | . . 5 . . . 3 . . . . . . . . . | . . 5 . . . 7 . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .',
              '. . 3 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 5 . 7 . . . . . . . . . . . . |'
              + '. 7 . 5 . . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . 5 . . 7 . . . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .'],
          full: '5 - - - - - - - . . 3 . 7 - - . | . . . . 3 . 5 . 7 - - - . . . . | . . . . . . . . 3 . 5 - - - . . | . . 5 - - - - - . . 3 . 7 - - . |'
              + '5 - - - - - - - . . 7 . 1^ - - . | . . 7 . 5 . 3 - - - - . . . . . | 5 - - - - - - - . . 3 . 7 - - . | . . . . . . . . 5 . 7 . 3 - - .',
          lift: '5 - - - - - - - . . 7 . 1^ - - . | . . 7 . 5 . 3 - - - - . . . . . | . . . . . . . . 7 . 5 - - - . . | . . . . . . . . 5 . 7 . 3 - - . |'
              + '5 - - - - - - - . . 3 . 7 - - . | . . . . 3 . 5 . 7 - - - . . . . | 5 - - - - - - - . . 7 . 1^ - - . | . . 5 - - - - - . . 3 . 7 - - .' },
        { id: 'jaz-r6c', feel: ['own'], weight: 2, thin: null, // to h6c: three offbeats a beat apart, moved round the bar
          gaps: ['. . . . . . . . 7 . . . 5 - - . | . . . . . . . . . . 5 . 7 - - . | . . . . . . . . . . 3 . 5 - - . | . . . . . . . . 5 . 3 . 7 - - . |'
              + '. . . . . . . . 5 . 1^ . 7 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 7 . . . 5 - - .',
              '. . 7 . . . 3 . . . . . . . . . | . 5 . 1^ . . . . . . . . . . . . | . 3 . 7 . . . . . . . . . . . . | . . 5 . . . 3 . . . . . . . . . |'
              + '. . 5 . . . 1^ . . . . . . . . . | . . 3 . 7 . 5 . . . . . . . . . | . . 5 . 3 . 7 . . . . . . . . . | . . 7 . . . 3 . . . . . . . . .',
              '. . 7 . 3 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 5 . 3 . . . . . . . . . . . . |'
              + '. 5 . 1^ . . . . . . . . . . . . | . 3 . . 5 . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . . 7 . 3 . . . . . . . . . . .'],
          full: '. . 7 . . . 3 . . . 5 - - - - . | . . . . 5 . . . 1^ . . . 7 - - . | . . 7 . . . 5 . . . 1^ - - - - . | . . . . . . 3 . 7 . . . 5 - - . |'
              + '. . 7 . . . 3 . . . 1^ - - - - . | . . . . 5 . . . 3 . . . 5 - - . | . . 7 . . . 3 . . . 5 - - - - . | 5 . . . 3 . . . 7 - - - . . . .',
          lift: '. . 7 . . . 3 . . . 1^ - - - - . | . . . . 5 . . . 3 . . . 5 - - . | . . 5 . . . 3 . . . 7 - - - - . | 5 . . . 3 . . . 7 - - - . . . . |'
              + '. . 7 . . . 3 . . . 5 - - - - . | . . . . 5 . . . 1^ . . . 7 - - . | . . 7 . . . 3 . . . 1^ - - - - . | . . . . . . 3 . 7 . . . 5 - - .' },
        { id: 'jaz-r7', feel: ['own'], weight: 2, thin: null, // to h7a: its pickup and its held note, a chord away
          gaps: ['. . . . . . . . . . 3 . 7 - - . | . . . . . . . . 7 . 5 . 3 - - . | . . . . . . . . 5 . 3 . 1^ - - . | . . . . . . . . 5 . . . 5 - - . |'
              + '. . . . . . . . 7 . . . 3 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 3 . 7 - - .',
              '. . 3 . 5 . . . . . . . . . . . | . . 7 . 5 . 3 . . . . . . . . . | . . 5 . 3 . 1^ . . . . . . . . . | . . . . 7 . 5 . . . . . . . . . |'
              + '. . . . 7 . 5 . . . . . . . . . | . . 5 . . . 3 . . . . . . . . . | . . 1 . . . 5 . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .',
              '. . 3 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 5 . 7 . . . . . . . . . . . . |'
              + '. 7 . 5 . . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . 1 . . 5 . . . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .'],
          full: '. . . . . . 3 . 5 - 7 - - - . . | . . . . . . . . 5 . 3 - 7 - - . | . . . . . . 3 . 5 - 1^ - - - . . | . . . . 3 . 5 - 1^ - - - . . . . |'
              + '. . . . . . 5 . 7 - 3 - - - . . | . . . . . . . . 3 . 5 - 7 - - . | . . . . . . 3 . 5 - 7 - - - . . | . . 7 . 5 - 3 - - - - . . . . .',
          lift: '. . . . . . 5 . 7 - 3 - - - . . | . . . . . . . . 3 . 5 - 7 - - . | . . . . . . 7 . 5 - 3 - - - . . | . . 7 . 5 - 3 - - - - . . . . . |'
              + '. . . . . . 3 . 5 - 7 - - - . . | . . . . . . . . 5 . 3 - 7 - - . | . . . . . . 5 . 7 - 3 - - - . . | . . . . 3 . 5 - 1^ - - - . . . .' },
        { id: 'jaz-r7b', feel: ['own'], weight: 2, thin: null, // to h7b: its fall answered by a climb, and the short-long of its verse
          gaps: ['. . . . . . . . . . 3 . 7 - - . | . . . . . . . . 5 . . . 3 - - . | . . . . . . . . 7 . . . 1^ - - . | . . . . . . . . 1^ . . . 7 . 5 - |'
              + '. . . . . . . . 5 . . . 7 . 3 - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 3 . 7 - - .',
              '. . 3 . 5 . . . . . . . . . . . | . 5 . . . 7 . . . . . . . . . . | . 7 . . . 5 . . . . . . . . . . | . . . . 1^ . 5 . . . . . . . . . |'
              + '. . . . 5 . 7 . . . . . . . . . | 7 . . . 5 . 1^ . . . . . . . . . | 1^ . . . 1 . 5 . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .',
              '. . 3 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 1^ . 7 . . . . . . . . . . . . |'
              + '. 5 . 7 . . . . . . . . . . . . | . 7 . . 5 . . . . . . . . . . . | . 1^ . . 5 . . . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .'],
          full: '1^ - - . 7 . 5 . 3 - - - . . . . | . . . . . . . . 3 - 5 . 7 - - . | 7 - - . 5 . 3 . 7 - - - . . . . | . . . . 7 . 5 . 3 - - - . . . . |'
              + '3 - - . 5 . 7 . 1^ - - - . . . . | . . 1^ - - . 5 . 5 . 3 - - - . . | 1^ - - . 1 . 5 . 3 - - - . . . . | . . . . . . . . 3 - 5 . 1^ - - .',
          lift: '3 - - . 5 . 7 . 1^ - - - . . . . | . . 1^ - - . 7 . 5 . 3 - - - . . | 5 - - . 7 . 5 . 3 - - - . . . . | . . . . . . . . 3 - 5 . 1^ - - . |'
              + '1^ - - . 7 . 5 . 3 - - - . . . . | . . . . . . . . 3 - 5 . 7 - - . | 3 - - . 1 . 5 . 1^ - - - . . . . | . . . . 7 . 5 . 3 - - - . . . .' },
        { id: 'jaz-r7g', feel: ['own'], weight: 2, thin: null, // to h7g: a short word that leans on a long one, up where the slide goes down
          gaps: ['. . . . . . . . . . 5 . 3 - - . | . . . . . . . . 7 . 5 . 1^ - - . | . . . . . . . . 3 . 7 . 5 - - . | . . . . . . . . 3 . . . 7 - - . |'
              + '. . . . . . . . 7 . . . 1^ - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 5 . 3 - - .',
              '. . 5 . 7 . . . . . . . . . . . | . . 7 . 5 . 1^ . . . . . . . . . | . . 3 . 7 . 5 . . . . . . . . . | . . . . 3 . 5 . . . . . . . . . |'
              + '. . . . 7 . 5 . . . . . . . . . | . . 3 . . . 5 . . . . . . . . . | . . 3 . . . 5 . . . . . . . . . | . . 7 . 5 . . . . . . . . . . .',
              '. . 5 . 7 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 3 . 5 . . . . . . . . . . . . |'
              + '. 7 . 5 . . . . . . . . . . . . | . 3 . . 5 . . . . . . . . . . . | . 3 . . 5 . . . . . . . . . . . | . . 7 . 5 . . . . . . . . . . .'],
          full: '. . . . . . 5 . 7 - - - . . . . | . . 3 . 7 - - - - . . . . . . . | . . . . . . 7 . 5 - - - . . . . | . . . . . . . . 5 . 3 - - - . . |'
              + '. . . . 3 . 5 - - - - . . . . . | . . 7 . . . 5 - - - - . . . . . | . . . . . . 5 . 7 - - - . . . . | . . . . . . 3 . 5 . 7 - - - . .',
          lift: '. . . . 3 . 5 - - - - . . . . . | . . 7 . . . 5 - - - - . . . . . | . . 5 . 3 - - - - . . . . . . . | . . . . . . 3 . 5 . 7 - - - . . |'
              + '. . . . . . 5 . 7 - - - . . . . | . . 3 . 5 - - - - . . . . . . . | . . . . 3 . 5 - - - - . . . . . | . . . . . . . . 5 . 3 - - - . .' },
        { id: 'jaz-r8', feel: ['own'], weight: 2, thin: null, // to h8a: its arch turned over
          gaps: ['. . . . . . . . . . 7 . 1^ - - . | . . . . . . . . 5 . 3 . 7 - - . | . . . . . . . . 3 . 5 . 7 - - . | . . . . . . . . 5 . . . . . 3 - |'
              + '. . . . . . . . 5 . . . . . 7 - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 7 . 1^ - - .',
              '. . 7 . 5 . . . . . . . . . . . | . . 5 . 3 . 7 . . . . . . . . . | . . 3 . 7 . 5 . . . . . . . . . | . . . . 7 . 5 . . . . . . . . . |'
              + '. . . . 5 . 3 . . . . . . . . . | 3 . . . . . 5 . . . . . . . . . | 7 . . . . . 5 . . . . . . . . . | . . 7 . 5 . . . . . . . . . . .',
              '. . 7 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 5 . 7 . . . . . . . . . . . . |'
              + '. 5 . 3 . . . . . . . . . . . . | . 3 . . 5 . . . . . . . . . . . | . 7 . . 5 . . . . . . . . . . . | . . 7 . 5 . . . . . . . . . . .'],
          full: '. . . . 7 . 5 - 3 - - - . . . . | . . . . . . 7 . 5 - 1^ - - - . . | . . . . 7 . 5 - 7 - - - . . . . | . . 5 . 3 - 5 - - - - . . . . . |'
              + '. . . . 5 . 7 - 5 - - - . . . . | . . . . . . 3 . 5 - 1^ - - - . . | . . . . 7 . 5 - 3 - - - . . . . | 7 - - - - . 5 . 3 - - - . . . .',
          lift: '. . . . 5 . 7 - 5 - - - . . . . | . . . . . . 3 . 5 - 1^ - - - . . | . . . . 3 . 5 - 7 - - - . . . . | 7 - - - - . 5 . 3 - - - . . . . |'
              + '. . . . 7 . 5 - 3 - - - . . . . | . . . . . . 7 . 5 - 1^ - - - . . | . . . . 7 . 5 - 5 - - - . . . . | . . 5 . 3 - 7 - - - - . . . . .' },
        { id: 'jaz-r8b', feel: ['own'], weight: 2, thin: null, // to h8b: the dip and the return a chord away, whole or only its end
          gaps: ['. . . . . . . . . 7 . . 5 - - . | . . . . . . . . 5 . . 3 5 - - . | . . . . . . . . 3 . . 5 7 - - . | . . . . . . . . . . 1^ . 5 - - . |'
              + '. . . . . . . . . . 5 . 5 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . 7 . . 5 - - .',
              '. . 7 . . 3 . . . . . . . . . . | . 5 . . 3 5 . . . . . . . . . . | . 3 . . 7 5 . . . . . . . . . . | . . . 1^ . . 5 . . . . . . . . . |'
              + '. . . 5 . . 3 . . . . . . . . . | . . 3 . 5 . . . . . . . . . . . | . . 1^ . 5 . . . . . . . . . . . | . . 7 . . 3 . . . . . . . . . .',
              '. . 7 . 3 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 1^ . 7 . . . . . . . . . . . . |'
              + '. 5 . 3 . . . . . . . . . . . . | . 3 . . 5 . . . . . . . . . . . | . 1^ . . 5 . . . . . . . . . . . | . . 7 . 3 . . . . . . . . . . .'],
          full: '5 - - . 3 - - 5 1^ - - - . . . . | . . . . 3 - - . 7 - - 5 3 - - . | 7 - - . 5 - - 3 5 - - - . . . . | . . . . . . . . 7 . 3 - 5 - - . |'
              + '3 - - . 1^ - - 7 5 - - - . . . . | . . 5 - - 3 7 - - - - . . . . . | 5 - - . 3 - - 5 1^ - - - . . . . | . . 5 . 3 - 5 - - - - . . . . .',
          lift: '3 - - . 1^ - - 7 5 - - - . . . . | . . 5 - - 3 7 - - - - . . . . . | 5 - - . 7 - - 5 3 - - - . . . . | . . 5 . 3 - 5 - - - - . . . . . |'
              + '5 - - . 3 - - 5 1^ - - - . . . . | . . . . 3 - - . 7 - - 5 3 - - . | 3 - - . 1^ - - 5 5 - - - . . . . | . . . . . . . . 7 . 3 - 5 - - .' },
        { id: 'jaz-r8c', feel: ['own'], weight: 2, thin: null, // to h8c: the climb in two uneven steps, and the way down
          gaps: ['. . . . . . . . . 7 . . 3 - - . | . . . . . . . . 3 . . 5 . . 1^ - | . . . . . . . . 5 . . 3 . . 7 - | . . . . . . . . . . 5 . 3 - - . |'
              + '. . . . . . . . . . 3 . 1^ - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . 7 . . 3 - - .',
              '. . 7 . . 5 . . . . . . . . . . | 3 . . 5 . . 1^ . . . . . . . . . | 5 . . 3 . . 5 . . . . . . . . . | . . . 7 . . 5 . . . . . . . . . |'
              + '. . . 3 . . 5 . . . . . . . . . | . . 5 . 3 . . . . . . . . . . . | . . 7 . 5 . . . . . . . . . . . | . . 7 . . 5 . . . . . . . . . .',
              '. . 7 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 5 . 7 . . . . . . . . . . . . |'
              + '. 3 . 5 . . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . 7 . . 5 . . . . . . . . . . . | . . 7 . 5 . . . . . . . . . . .'],
          full: '3 . . 7 . . 5 - - - - . . . . . | . . . . 7 . . 5 . . 3 - - - . . | 3 . . 7 . . 1^ - - - - . . . . . | . . . . 3 - 5 . 7 . 1^ - - - . . |'
              + '5 . . 7 . . 3 . . 5 - - - . . . | . . 5 . . 3 . . 7 - - - . . . . | 3 . . 7 . . 5 - - - - . . . . . | . . . . . . 3 - 5 . 7 . 3 - - .',
          lift: '5 . . 7 . . 3 . . 5 - - - . . . | . . 5 . . 3 . . 7 - - - . . . . | 7 . . 5 . . 3 - - - - . . . . . | . . . . . . 3 - 5 . 7 . 3 - - . |'
              + '3 . . 7 . . 5 - - - - . . . . . | . . . . 7 . . 5 . . 3 - - - . . | 5 . . 7 . . 3 . . 5 - - - . . . | . . . . 3 - 5 . 7 . 1^ - - - . .' },
        { id: 'jaz-r9a', feel: ['own'], weight: 2, thin: null, // to h9a: the skip out and back, a chord away
          gaps: ['. . . . . . . . . 7 . . 7 - - . | . . . . . . . . 3 . . 7 5 - - . | . . . . . . . . 5 . . 3 5 - - . | . . . . . . . . . . 1^ . 1^ - - . |'
              + '. . . . . . . . . . 3 . 5 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . 7 . . 7 - - .',
              '. . 7 . . 5 . . . . . . . . . . | . 3 . . 7 5 . . . . . . . . . . | . 5 . . 3 5 . . . . . . . . . . | . . . 1^ . . 7 . . . . . . . . . |'
              + '. . . 3 . . 7 . . . . . . . . . | . . 5 . 3 . . . . . . . . . . . | . . 1^ . 7 . . . . . . . . . . . | . . 7 . . 5 . . . . . . . . . .',
              '. . 7 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 1^ . 7 . . . . . . . . . . . . |'
              + '. 3 . 7 . . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . 1^ . . 7 . . . . . . . . . . . | . . 7 . 5 . . . . . . . . . . .'],
          full: '. . 7 - . 5 7 - - - - . . . . . | . . . . . . 7 - . 5 7 - - - . . | . . 5 - . 3 1^ - - - - . . . . . | . . . . 3 - . 7 5 - - - . . . . |'
              + '. . 3 - . 5 7 - - - - . . . . . | . . . . . . . . 3 - . 5 1^ - - . | . . 7 - . 5 7 - - - - . . . . . | . . . . . . 5 - . 3 5 - - - . .',
          lift: '. . 3 - . 5 7 - - - - . . . . . | . . . . . . . . 3 - . 5 1^ - - . | . . 7 - . 3 5 - - - - . . . . . | . . . . . . 5 - . 3 5 - - - . . |'
              + '. . 7 - . 5 7 - - - - . . . . . | . . . . . . 7 - . 5 7 - - - . . | . . 3 - . 5 7 - - - - . . . . . | . . . . 3 - . 7 5 - - - . . . .' },
        { id: 'jaz-r9b', feel: ['own'], weight: 2, thin: null, // to h9b: two long notes, or the quick pair that led to them
          gaps: ['. . . . . . . . . . 3 . 7 - - . | . . . . . . . . 7 . 5 . 3 - - . | . . . . . . . . 5 . 7 . 1^ - - . | . . . . . . . . 5 . . . . . 7 - |'
              + '. . . . . . . . 7 . . . . . 3 - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 3 . 7 - - .',
              '. . 3 . 5 . . . . . . . . . . . | . . 7 . 5 . 3 . . . . . . . . . | . . 5 . 7 . 1^ . . . . . . . . . | . . . . 5 . 3 . . . . . . . . . |'
              + '. . . . 7 . 5 . . . . . . . . . | 5 . . . . . 7 . . . . . . . . . | 5 . . . . . 3 . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .',
              '. . 3 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 5 . 3 . . . . . . . . . . . . |'
              + '. 7 . 5 . . . . . . . . . . . . | . 5 . . 7 . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .'],
          full: '3 - - - - - 5 - - - - - . . . . | . . . . 3 - 5 - 7 - - - . . . . | 7 - - - - - 3 - - - - - . . . . | . . 3 - - - - . 7 - - - . . . . |'
              + '5 - - - - - 1^ - - - - - . . . . | . . 5 - 7 - 3 - - - - - . . . . | 3 - - - - - 5 - - - - - . . . . | . . 3 - - - - . 5 . 7 - - - . .',
          lift: '5 - - - - - 1^ - - - - - . . . . | . . 5 - 7 - 3 - - - - - . . . . | 3 - - - - - 5 - 7 - - - . . . . | . . 3 - - - - . 5 . 7 - - - . . |'
              + '3 - - - - - 5 - - - - - . . . . | . . . . 3 - 5 - 7 - - - . . . . | 5 - - - - - 1^ - - - - - . . . . | . . 3 - - - - . 7 - - - . . . .' },
        { id: 'jaz-r9c', feel: ['own'], weight: 2, thin: null, // to h9c: the word and the leap, in the half of the bar the tune leaves
          gaps: ['. . . . . . . . . . 3 . 7 - - . | . . . . . . . . 5 . . . 7 - - . | . . . . . . . . 3 . . . 5 - - . | . . . . . . . . 7 . . . 5 . 3 - |'
              + '. . . . . . . . 5 . . . 1^ . 7 - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 3 . 7 - - .',
              '. . 3 . 1^ . . . . . . . . . . . | . 5 . . . 1^ . . . . . . . . . . | . 3 . . . 7 . . . . . . . . . . | . . . . 7 . 5 . . . . . . . . . |'
              + '. . . . 5 . 1^ . . . . . . . . . | 3 . . . 7 . 5 . . . . . . . . . | 7 . . . 5 . 3 . . . . . . . . . | . . 3 . 1^ . . . . . . . . . . .',
              '. . 3 . 1^ . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 7 . 5 . . . . . . . . . . . . |'
              + '. 5 . 1^ . . . . . . . . . . . . | . 3 . . 7 . . . . . . . . . . . | . 7 . . 5 . . . . . . . . . . . | . . 3 . 1^ . . . . . . . . . . .'],
          full: '. . . . 3 . 1^ - - - - . . . . . | . . 5 . 1^ - - - - . . . . . . . | . . . . . . . . 5 . 7 - - - . . | . . . . . . 3 . 7 - - - . . . . |'
              + '. . . . 5 . 1^ - - - - . . . . . | 7 - - . 5 - 3 - - . . . . . . . | . . . . 3 . 1^ - - - - . . . . . | . . . . . . . . . . 3 . 7 - - .',
          lift: '. . . . 5 . 1^ - - - - . . . . . | 7 - - . 5 - 3 - - . . . . . . . | . . 3 . 7 - - - - . . . . . . . | . . . . . . . . . . 3 . 7 - - . |'
              + '. . . . 3 . 1^ - - - - . . . . . | . . 5 . 1^ - - - - . . . . . . . | . . . . 5 . 1^ - - - - . . . . . | . . . . . . 3 . 7 - - - . . . .' },
        { id: 'jaz-r10a', feel: ['own'], weight: 2, thin: null, // to h10a: its two taps and the note they go to
          gaps: ['. . . . . . . . . . 5 . 3 - - . | . . . . . . . . 3 . 3 . 5 - - . | . . . . . . . . 5 . 5 . 3 - - . | . . . . . . . . 7 . . . 5 - - . |'
              + '. . . . . . . . 3 . . . 7 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 5 . 3 - - .',
              '. . 5 . 3 . . . . . . . . . . . | . . 3 . 3 . 5 . . . . . . . . . | . . 5 . 5 . 3 . . . . . . . . . | . . . . 7 . 5 . . . . . . . . . |'
              + '. . . . 3 . 5 . . . . . . . . . | . . 7 . . 5 . . . . . . . . . . | . . 3 . . 5 . . . . . . . . . . | . . 5 . 3 . . . . . . . . . . .',
              '. . 5 . 3 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 7 . 5 . . . . . . . . . . . . |'
              + '. 3 . 5 . . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . 7 . . 5 . . . . . . . . . . . | . . 5 . 3 . . . . . . . . . . .'],
          full: '. . 3 . 3 . 5 - - - - . . . . . | . . . . . . 5 . 5 . 7 - - - . . | . . 5 . 5 . 3 - - - - . . . . . | . . . . 3 . 3 . 5 - - - . . . . |'
              + '. . 3 . 3 . 7 - - - - . . . . . | . . . . . . . . 5 . 5 . 3 - - . | . . 7 . 7 . 5 - - - - . . . . . | . . . . . . 3 . 3 . 5 - - - . .',
          lift: '. . 3 . 3 . 7 - - - - . . . . . | . . . . . . . . 5 . 5 . 3 - - . | . . 5 . 5 . 1^ - - - - . . . . . | . . . . 7 . 7 . 5 - - - . . . . |'
              + '. . 3 . 3 . 5 - - - - . . . . . | . . . . . . 5 . 5 . 7 - - - . . | . . 5 . 5 . 3 - - - - . . . . . | . . . . 3 . 3 . 1^ - - - . . . .' },
        { id: 'jaz-r10b', feel: ['own'], weight: 2, thin: null, // to h10b: its three notes, a chord away: up a step and down, or turned over
          gaps: ['. . . . . . . . . 5 . . 3 - - . | . . . . . . . . 7 . 1^ . 5 - - . | . . . . . . . . 3 . . 5 . . 7 - | . . . . . . . . . . 7 . 3 - - . |'
              + '. . . . . . . . 5 . . 3 . . 7 - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . 5 . . 3 - - .',
              '. . 5 . . 3 . . . . . . . . . . | 5 . 7 . 3 . . . . . . . . . . . | 3 . . 5 . . 7 . . . . . . . . . | . . . 7 . . 3 . . . . . . . . . |'
              + '. . . 5 . . 7 . . . . . . . . . | . . 7 . 5 . . . . . . . . . . . | . . 1^ . 7 . . . . . . . . . . . | . . 5 . . 3 . . . . . . . . . .',
              '. . 5 . 3 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 7 . 5 . . . . . . . . . . . . |'
              + '. 3 . 5 . . . . . . . . . . . . | . 5 . . 7 . . . . . . . . . . . | . 7 . . 3 . . . . . . . . . . . | . . 5 . 3 . . . . . . . . . . .'],
          full: '. . 7 - - 1^ - - 5 - - - . . . . | . . . . . . . . 5 - 7 . 3 - - . | . . 3 - - 5 - - 1 - - - . . . . | . . . . 5 - - 3 - - 7 - - - . . |'
              + '. . 7 - - 1^ - - 3 - - - . . . . | . . . . . . 5 - 3 . 7 - - - . . | . . 5 - - 7 - - 3 - - - . . . . | . . . . 7 - - 5 - - 1^ - - - . .',
          lift: '. . 7 - - 1^ - - 3 - - - . . . . | . . . . . . 5 - 3 . 7 - - - . . | . . 5 - - 7 - - 1^ - - - . . . . | . . . . 7 - - 5 - - 3 - - - . . |'
              + '. . 7 - - 1^ - - 5 - - - . . . . | . . . . . . . . 5 - 7 . 3 - - . | . . 3 - - 5 - - 7 - - - . . . . | . . . . 5 - - 7 - - 1^ - - - . .' },
        { id: 'jaz-r10c', feel: ['own'], weight: 2, thin: null, // to h10c: its tap and its jump, up a chord tone or two, and the drop
          gaps: ['. . . . . . . . . . 5 . 1^ - - . | . . . . . . . . 3 . 7 . . . 5 - | . . . . . . . . 5 . 3 . . . 7 - | . . . . . . . . . . 7 . 5 - - . |'
              + '. . . . . . . . 1^ . . . 5 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 5 . 1^ - - .',
              '. . 5 . 1^ . . . . . . . . . . . | 3 . 7 . . . 5 . . . . . . . . . | 5 . 3 . . . 7 . . . . . . . . . | . . . . 7 . 5 . . . . . . . . . |'
              + '. . . . 3 . 7 . . . . . . . . . | . . 1^ . . . 5 . . . . . . . . . | . . 7 . . . 3 . . . . . . . . . | . . 5 . 1^ . . . . . . . . . . .',
              '. . 5 . 1^ . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 7 . 5 . . . . . . . . . . . . |'
              + '. 3 . 7 . . . . . . . . . . . . | . 1^ . . 5 . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . . 5 . 1^ . . . . . . . . . . .'],
          full: '3 . 7 - - - - - 5 - - - . . . . | . . . . 5 - 7 . . . 3 - - - . . | 5 . 1^ - - - - - 7 - - - . . . . | . . . . . . . . 3 . 7 - - - . . |'
              + '3 . 7 - - - - - 3 - - - . . . . | . . . . 7 - 5 . . . 3 - - - . . | . . 5 . 1^ - - - - - 5 - - - . . | . . . . 3 - 5 . . . 7 - - - . .',
          lift: '3 . 7 - - - - - 3 - - - . . . . | . . . . 7 - 5 . . . 3 - - - . . | . . 5 . 1^ - - - - - 5 - - - . . | . . . . 3 - 5 . . . 1^ - - - . . |'
              + '3 . 7 - - - - - 5 - - - . . . . | . . . . 5 - 7 . . . 3 - - - . . | 5 . 1^ - - - - - 7 - - - . . . . | . . . . . . . . 5 . 1^ - - - . .' },
        { id: 'jaz-r11a', feel: ['own'], weight: 2, thin: null, // to h11a: its skip down, and the step under that comes back up
          gaps: ['. . . . . . . . . . 3 . 5 - - . | . . . . . . . . 7 - . . 5 - - . | . . . . . . . . 5 - . . 3 - - . | . . . . . . . . . . 5 . 7 - - . |'
              + '. . . . . . . . 1^ - . . 7 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 3 . 5 - - .',
                '. . 3 . 5 - . . . . . . . . . . | . 7 - . 5 - . . . . . . . . . . | . 5 - . 3 - . . . . . . . . . . | . . 5 . 7 - . . . . . . . . . . |'
              + '. 1^ - . 7 - . . . . . . . . . . | . . 1 . 3 - . . . . . . . . . . | . 7 - . 5 - . . . . . . . . . . | . . 3 . 5 - . . . . . . . . . .',
                '. . 3 . 5 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 5 . . 7 . . . . . . . . . . . |'
              + '. 7 . . 5 . . . . . . . . . . . | . . 1 . 3 . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . . 3 . 5 . . . . . . . . . . .'],
          full: '. . 7 - - . 5 - - . 3 . 5 - - . | . . . . . . 5 - - . 3 . 5 - - . | . . 5 - - . 3 - - . 1 . 3 - - . | . . . . 7 - - . 5 - 7 - - - . . |'
              + '. . 1^ - - . 7 - - . 5 . 7 - - . | . . . . . . 7 - - . 5 . 7 - - . | . . 3 - - . 5 - - . 7 . 5 - - . | . . . . 5 - - . 3 - 5 - - - . .',
          lift: '. . 7 - - . 5 - - . 3 . 7 - - . | . . . . . . 7 - - . 5 . 1^ - - . | . . 1^ - - . 7 - - . 5 . 7 - - . | . . . . 5 - - . 3 - 7 - - - . . |'
              + '. . 5 - - . 3 - - . 1 . 5 - - . | . . . . . . 5 - - . 3 . 7 - - . | . . 7 - - . 5 - - . 3 . 5 - - . | . . . . 7 - - . 5 - 1^ - - - . .' },
        { id: 'jaz-r11b', feel: ['own'], weight: 2, thin: null, // to h11b: its threes, two or three of them at a time, coming down where it went up
          gaps: ['. . . . . . . . . 5 - . 3 - - . | . . . . . . . . . 3 - . 7 - - . | . . . . . . . . . 7 - . 5 - - . | . . . . . . . . 3 . 5 - . 7 - . |'
              + '. . . . . . . . . 1^ - . 5 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . 5 - . 7 - - .',
                '. 5 - . 3 - . . . . . . . . . . | . 7 - . 5 - . . . . . . . . . . | 3 - . 5 - . 7 . . . . . . . . . | . 3 - . 5 - . . . . . . . . . . |'
              + '. 5 - . 7 - . . . . . . . . . . | 7 - . 5 - . 3 . . . . . . . . . | . 1^ - . 7 - . . . . . . . . . . | . 5 - . 3 - . . . . . . . . . .',
                '. 5 . . 3 . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 7 . . 5 . . . . . . . . . . . |'
              + '. 3 . . 5 . . . . . . . . . . . | . 5 . . 7 . . . . . . . . . . . | . 1^ . . 5 . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . .'],
          full: '. . 5 - . 7 - . 3 - - - . . . . | . . . . 7 - . 5 - . 3 - - - . . | . . 3 - . 5 - . 7 - . 5 - - . . | . . . . . . 7 - . 5 - . 3 - - . |'
              + '. . 7 - . 1^ - . 5 - - - . . . . | . . . . 5 - . 3 - . 7 - - - . . | . . 5 - . 3 - . 5 - . 7 - - . . | . . . . . . 3 - . 5 - . 7 - - .',
          lift: '. . 5 - . 7 - . 1^ - - - . . . . | . . . . 3 - . 5 - . 7 - - - . . | . . 3 - . 5 - . 7 - . 1^ - - . . | . . . . . . 5 - . 7 - . 5 - - . |'
              + '. . 7 - . 5 - . 3 - - - . . . . | . . . . 5 - . 7 - . 1^ - - - . . | . . 1^ - . 7 - . 5 - . 7 - - . . | . . . . . . 7 - . 5 - . 1^ - - .' },
        { id: 'jaz-r11c', feel: ['own'], weight: 2, thin: null, // to h11c: two or three slow notes, the leap up or the fall back
          gaps: ['. . . . . . . . 5 - . . 1^ - - . | . . . . . . . . 7 - . . 5 - - . | . . . . . . . . 3 - . . 7 - - . | . . . . . . . . . . 5 - 3 - - . |'
              + '. . . . . . . . 7 - . . 1^ - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 5 - . . 7 - - .',
                '5 - - . . 1^ - . . . . . . . . . | . 7 - . . 5 - . . . . . . . . . | 3 - - . . 7 - . . . . . . . . . | . 5 - . . 3 - . . . . . . . . . |'
              + '7 - - . . 1^ - . . . . . . . . . | . 5 - . . 7 - . . . . . . . . . | 3 - - . . 5 - . . . . . . . . . | . 1^ - . . 5 - . . . . . . . . .',
                '. 5 . . 1^ . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . 7 . . 5 . . . . . . . . . . . |'
              + '. 3 . . 7 . . . . . . . . . . . | . 1^ . . 7 . . . . . . . . . . . | . 5 . . 3 . . . . . . . . . . . | . 5 . . 1^ . . . . . . . . . . .'],
          full: '. . 5 - - - - . 1^ - - - - . . . | . . . . . . 7 - - - . . 5 - - . | . . 3 - - - - . 7 - - - - . . . | . . . . 5 - - - . . 3 - - - . . |'
              + '. . 7 - - - - . 5 - - - - . . . | . . . . . . 5 - - - . . 1^ - - . | . . 1^ - - - - . 5 - - - - . . . | . . . . 3 - - - . . 7 - - - . .',
          lift: '. . 5 - - - - . 1^ - - . 7 - - . | . . . . 3 - - - . . 7 - - - . . | . . 3 - - - - . 7 - - . 5 - - . | . . . . . . 5 - - - . . 1^ - - . |'
              + '. . 7 - - - - . 5 - - . 7 - - . | . . . . 5 - - - . . 7 - - - . . | . . 1^ - - - - . 5 - - . 1^ - - . | . . . . . . 3 - - - . . 5 - - .' },
    ],

    intros: [
        { id: 'jaz-i1', mark: true, enter: { bass: 0, hat: 0, chords: 2, perc: 2 }, bass: 'chorus', chords: 'verse' },                                    // the bass walks in on its own
        { id: 'jaz-i2', enter: { kick: 0, snare: 0, hat: 0, perc: 1, chords: 1, bass: 1 }, drums: 'verse', bass: 'verse', chords: 'hold' },     // a bar of drums, and the hand lies down over them
        { id: 'jaz-i3', mark: true, enter: { chords: 0, perc: 0, hat: 1, bass: 2, kick: 2, arp: 2 }, chords: 'chorus', bass: 'verse' },                            // the hand first
        { id: 'jaz-i4', mark: true, enter: { lead: 0, chords: 0, hat: 2, perc: 2, bass: 2 }, chords: 'hold', bass: 'hold' },                              // the tune at once
        { id: 'jaz-i5', enter: { arp: 0, bass: 0, perc: 0, hat: 2, chords: 2 }, bass: 'verse', chords: 'verse' },                             // the one that answers speaks first
        { id: 'jaz-i6', enter: { kick: 0, snare: 0, hat: 0, chords: 0, bass: 1 }, drums: 'count', bass: 'chorus', chords: 'verse' },          // counted in on the hat; the bass walks in under the snare's pickup, the first chord over the count
        { id: 'jaz-i7', mark: true, enter: { chords: 0, bass: 0, arp: 1, kick: 2, snare: 2, hat: 2 }, drums: 'verse', bass: 'hold', chords: 'hold' },     // the band leans on a chord a bar, and the reply talks over it
        { id: 'jaz-i8', enter: { lead: 0, bass: 0, hat: 1, perc: 1, kick: 2, snare: 2, chords: 2 }, drums: 'verse', bass: 'chorus', chords: 'verse' }, // a duet: the bass walks and the tune sings over it, no chord between them; the hand and the drums sit in after
    ],

    // into a chorus (the fill, the bass walking on alone under it; hat and bass; the one struck and the reply or the snare over the silence; the snare talks; the hand pushes into it)
    ways: [
        { id: 'fill', pull: { bass: 16, chords: 8, arp: 16 } },
        { id: 'two', drums: { hat: 'x...x...x...x.o.' }, pull: { bass: 16, chords: 0, arp: 16 } },
        { id: 'one', drums: { kick: 'X...............', snare: '..........o.x.oX', hat: 'x...............' }, chords: 'X--.............', pull: { bass: 4, chords: 16, arp: 16 } },
        { id: 'talk', keep: true, drums: { snare: '....X..o.xo.X.xo' }, pull: { bass: 16, chords: 4, arp: 0 } },
        { id: 'push', keep: true, chords: 'X--...x-..x-..P-', pull: { bass: 16, chords: 16, arp: 0 } },
    ],

    breaks: [
        { id: 'jaz-k1', chords: 'hold', bass: 'hold', lead: 'bridge', drums: ['hat'] },                                            // four bars of the tune's own for the other chords (hooks.bridge)
        { id: 'jaz-k2', chords: 'verse', bass: 'hold', lead: 'bridge', arp: true, drums: ['hat', 'perc'] },      // the comp goes on over other chords, under the tune's own four bars, and the reply speaks in their gaps
        { id: 'jaz-k3', chords: 'hold', bass: true, soft: .75, lead: 'bridge', beat: 'verse', drums: ['kick', 'hat', 'perc'] },       // the snare rests: the bass walks the other chords under a held hand, and the tune says its four bars over them
        { id: 'jaz-k4', chords: 'stop', bass: 'stop', lead: 'bridge', beat: 'stop', drums: ['kick', 'hat'] },            // stop-time over other chords: the band strikes the one, the tune's own four bars fill the holes
    ],

    forms: [
        { id: 'quick', sections: [['intro', 4], ['verse', 8], ['chorus', 8], ['break', 4], ['final', 16]] },
        { id: 'cold', sections: [['verse', 8], ['chorus', 8], ['verse', 8], ['chorus', 8], ['break', 4], ['final', 8]] },
        { id: 'hookfirst', sections: [['intro', 4], ['chorus', 8], ['verse', 8], ['chorus', 8], ['break', 4], ['final', 8]] },
        { id: 'short', sections: [['intro', 2], ['verse', 8], ['chorus', 8], ['verse', 4], ['chorus', 8], ['break', 4], ['final', 8]] },
        { id: 'set', sections: [['intro', 4], ['verse', 8], ['chorus', 8], ['break', 4], ['verse', 8], ['final', 16]] },
        // (the break in the middle of two whole rounds)
        { id: 'rounds', sections: [['verse', 8], ['chorus', 8], ['break', 4], ['verse', 8], ['chorus', 8], ['final', 8]] },
        // (the band steps back before the head's chorus has been heard at all: the chorus is what it comes back with)
        { id: 'held', sections: [['intro', 4], ['verse', 8], ['break', 4], ['chorus', 8], ['verse', 8], ['final', 8]] },
        // (straight in on the chorus; one short verse on the far side of the break)
        { id: 'straight', sections: [['chorus', 8, { with: 'kick snare hat perc bass lead chords arp', play: 'chorus', enter: { hat: 1, perc: 1, snare: 2, bass: 1 } }], ['verse', 8], ['chorus', 8], ['break', 4], ['verse', 4], ['final', 8]] },
    ],

    palettes: [
        { name: 'Corner Table', eq: [.5, -1.5, -.5],      // (vibes over an electric piano; a piano answers)
          kick:   { type: 'woodkick', level: 2.49, knobs: [.45, .4, .5], vary: { vel: .1, time: .08, drop: 0 }, vol: .95 },
          snare:  { type: 'kitsnare', level: 3.22, knobs: [.55, .45, .6], reverb: .04, vary: { vel: .12, time: .08, drop: 0 }, vol: .85 },
          hat:    { type: 'kithat', level: 2.48, knobs: [.05, .55, .5], pan: .34, vary: { vel: .3, time: .1, drop: .03 }, vol: .5 },
          perc:   { type: 'shaker', level: 2.36, knobs: [.2, .5, .35], pan: -.4, vary: { vel: .35, time: .1, drop: .06 }, vol: .45 },
          bass:   { type: 'dbass', level: 2.18, knobs: [.5, .5, .55], vary: { vel: .1, time: .06, drop: 0 }, vol: .95 },
          lead:   { type: 'vibes', level: 1.29, knobs: [.5, .45, .4], hp: .28, cutoff: .58, reverb: .2, echo: .16, vary: { vel: .15, time: .12, drop: 0 }, vol: .92 },
          chords: { type: 'fmpiano', level: 0.73, knobs: [0.08, .45, .5], hp: .32, cutoff: .6, chorus: .2, reverb: .16, vary: { vel: .14, time: .12, drop: 0 }, vol: .85 },
          arp:    { type: 'piano', level: 1.71, knobs: [.4, .35, .6], hp: .36, reverb: .22, echo: .18, pan: -.45, vary: { vel: .15, time: .12, drop: 0 }, vol: .5 },
          second: { type: 'clarinet', level: 1.08, knobs: [.4, .5, .5], hp: .32, cutoff: .6, reverb: .24, echo: .14, pan: .42, vary: { vel: .12, time: .1, drop: 0 }, vol: .5 } },
        { name: 'Second Set', eq: [.5, -1.5, -.5],        // (keys sing over an electric piano; vibes and a marimba answer)
          kick:   { type: 'woodkick', level: 2.45, knobs: [.4, .45, .45], vary: { vel: .1, time: .08, drop: 0 }, vol: .95 },
          snare:  { type: 'kitsnare', level: 3.22, knobs: [.5, .5, .55], reverb: .04, vary: { vel: .12, time: .08, drop: 0 }, vol: .85 },
          hat:    { type: 'kithat', level: 2.48, knobs: [.06, .5, .5], pan: .34, vary: { vel: .3, time: .1, drop: .03 }, vol: .5 },
          perc:   { type: 'shaker', level: 2.29, knobs: [.25, .45, .3], pan: -.4, vary: { vel: .35, time: .1, drop: .06 }, vol: .45 },
          bass:   { type: 'dbass', level: 2.18, knobs: [.45, .55, .5], vary: { vel: .1, time: .06, drop: 0 }, vol: .95 },
          lead:   { type: 'keys', level: 0.86, knobs: [.12, .5, .25], hp: .28, cutoff: .53, chorus: .2, reverb: .2, echo: .16, vary: { vel: .15, time: .12, drop: 0 }, vol: .92 },
          chords: { type: 'fmpiano', level: 0.69, knobs: [0, .5, .65], hp: .3, chorus: .4, pan: -.1, reverb: .16, vary: { vel: .14, time: .12, drop: 0 }, vol: .82 },
          arp:    { type: 'marimba', level: 1.9, knobs: [.4, .5, .4], hp: .36, cutoff: .47, reverb: .24, echo: .2, pan: -.45, vary: { vel: .15, time: .12, drop: 0 }, vol: .4 },
          second: { type: 'vibes', level: 1.24, knobs: [.45, .45, .35], hp: .32, cutoff: .58, reverb: .24, echo: .14, pan: .42, vary: { vel: .12, time: .1, drop: 0 }, vol: .5 } },
        { name: 'Wood and Wire', eq: [.5, -1.5, -.5],     // (a thumb piano up front, the piano answering from the back of the room)
          kick:   { type: 'woodkick', level: 2.51, knobs: [.5, .4, .5], vary: { vel: .1, time: .08, drop: 0 }, vol: .95 },
          snare:  { type: 'kitsnare', level: 3.22, knobs: [.6, .4, .6], reverb: .04, vary: { vel: .12, time: .08, drop: 0 }, vol: .85 },
          hat:    { type: 'kithat', level: 2.48, knobs: [.04, .55, .55], pan: .34, vary: { vel: .3, time: .1, drop: .03 }, vol: .5 },
          perc:   { type: 'shaker', level: 2.39, knobs: [.18, .5, .4], pan: -.4, vary: { vel: .35, time: .1, drop: .06 }, vol: .45 },
          bass:   { type: 'dbass', level: 2.18, knobs: [.55, .5, .6], vary: { vel: .1, time: .06, drop: 0 }, vol: .95 },
          lead:   { type: 'kalimba', level: 2.35, knobs: [.5, .55, .45], hp: .28, cutoff: .55, reverb: .2, echo: .16, vary: { vel: .15, time: .12, drop: 0 }, vol: .92 },
          chords: { type: 'fmpiano', level: 0.75, knobs: [0, .45, .5], hp: .32, cutoff: .64, chorus: .25, reverb: .16, vary: { vel: .14, time: .12, drop: 0 }, vol: .85 },
          arp:    { type: 'piano', level: 1.71, knobs: [.4, .35, .55], hp: .36, reverb: .22, echo: .18, pan: -.45, vary: { vel: .15, time: .12, drop: 0 }, vol: .5 },
          second: { type: 'vibes', level: 1.24, knobs: [.4, .45, .35], hp: .32, cutoff: .65, reverb: .24, echo: .14, pan: .42, vary: { vel: .12, time: .1, drop: 0 }, vol: .5 } },
        { name: 'House Piano', eq: [.5, -1.5, -.5],       // (the piano has the tune, a warm keyboard under it, vibes across the room)
          kick:   { type: 'woodkick', level: 2.45, knobs: [.42, .45, .45], vary: { vel: .1, time: .08, drop: 0 }, vol: .95 },
          snare:  { type: 'kitsnare', level: 3.22, knobs: [.5, .45, .6], reverb: .04, vary: { vel: .12, time: .08, drop: 0 }, vol: .85 },
          hat:    { type: 'kithat', level: 2.48, knobs: [.05, .5, .5], pan: .34, vary: { vel: .3, time: .1, drop: .03 }, vol: .5 },
          perc:   { type: 'shaker', level: 2.33, knobs: [.22, .48, .35], pan: -.4, vary: { vel: .35, time: .1, drop: .06 }, vol: .45 },
          bass:   { type: 'dbass', level: 2.18, knobs: [.5, .5, .5], vary: { vel: .1, time: .06, drop: 0 }, vol: .95 },
          lead:   { type: 'piano', level: 1.33, knobs: [.45, .35, .65], hp: .26, reverb: .2, echo: .14, vary: { vel: .15, time: .12, drop: 0 }, vol: .92 },
          chords: { type: 'fmpiano', level: 0.77, knobs: [0.06, .5, .55], hp: .32, cutoff: .6, chorus: .3, reverb: .16, vary: { vel: .14, time: .12, drop: 0 }, vol: .82 },
          arp:    { type: 'vibes', level: 1.3, knobs: [.42, .45, .35], hp: .38, cutoff: .54, reverb: .24, echo: .2, pan: -.45, vary: { vel: .15, time: .12, drop: 0 }, vol: .4 },
          second: { type: 'sax', level: 1.05, knobs: [.5, .5, .5], hp: .32, cutoff: .7, reverb: .24, echo: .14, pan: .42, vary: { vel: .12, time: .1, drop: 0 }, vol: .5 } },
        { name: 'Back Booth', eq: [.5, -1.5, -.5],                    // (the soft electric piano sings over a piano; vibes answer)
          kick:   { type: 'woodkick', level: 2.45, knobs: [.4, .45, .45], vary: { vel: .1, time: .08, drop: 0 }, vol: .95 },
          snare:  { type: 'kitsnare', level: 3.22, knobs: [.5, .45, .6], reverb: .04, vary: { vel: .12, time: .08, drop: 0 }, vol: .85 },
          hat:    { type: 'kithat', level: 2.48, knobs: [.06, .5, .5], pan: .34, vary: { vel: .3, time: .1, drop: .03 }, vol: .5 },
          perc:   { type: 'shaker', level: 2.33, knobs: [.22, .48, .35], pan: -.4, vary: { vel: .35, time: .1, drop: .06 }, vol: .45 },
          bass:   { type: 'dbass', level: 2.18, knobs: [.5, .5, .5], vary: { vel: .1, time: .06, drop: 0 }, vol: .95 },
          lead:   { type: 'fmpiano', level: 1.8, knobs: [0, .5, .45], cutoff: .47, hp: .28, chorus: .2, reverb: .2, echo: .16, vary: { vel: .15, time: .12, drop: 0 }, vol: .92 },
          chords: { type: 'piano', level: .92, knobs: [.32, .35, .5], hp: .32, reverb: .16, vary: { vel: .14, time: .12, drop: 0 }, vol: .82 },
          arp:    { type: 'marimba', level: 2.47, knobs: [.4, .5, .4], cutoff: .47, hp: .36, reverb: .24, echo: .2, pan: -.45, vary: { vel: .15, time: .12, drop: 0 }, vol: .4 },
          second: { type: 'vibes', level: 1.24, knobs: [.42, .45, .35], cutoff: .58, hp: .32, reverb: .24, echo: .14, pan: .42, vary: { vel: .12, time: .1, drop: 0 }, vol: .5 } },
        // the saxophone has the tune over the electric piano; vibes and a piano answer
        { name: 'Blue Corner', eq: [.5, -1.5, -.5],
          kick:   { type: 'woodkick', level: 2.49, knobs: [.45, .4, .5], vary: { vel: .1, time: .08, drop: 0 }, vol: .95 },
          snare:  { type: 'kitsnare', level: 3.22, knobs: [.55, .45, .6], reverb: .04, vary: { vel: .12, time: .08, drop: 0 }, vol: .85 },
          hat:    { type: 'kithat', level: 2.48, knobs: [.05, .55, .5], pan: .34, vary: { vel: .3, time: .1, drop: .03 }, vol: .5 },
          perc:   { type: 'shaker', level: 2.36, knobs: [.2, .5, .35], pan: -.4, vary: { vel: .35, time: .1, drop: .06 }, vol: .45 },
          bass:   { type: 'dbass', level: 2.18, knobs: [.5, .5, .55], vary: { vel: .1, time: .06, drop: 0 }, vol: .95 },
          lead:   { type: 'sax', level: 1.48, knobs: [.25, .5, .5], hp: .26, cutoff: .41, reverb: .22, echo: .16, vary: { vel: .15, time: .12, drop: 0 }, vol: .92 },
          chords: { type: 'fmpiano', level: 0.73, knobs: [0.08, .45, .5], hp: .32, cutoff: .6, chorus: .2, reverb: .16, vary: { vel: .14, time: .12, drop: 0 }, vol: .85 },
          arp:    { type: 'piano', level: 1.71, knobs: [.4, .35, .6], hp: .36, reverb: .22, echo: .18, pan: -.45, vary: { vel: .15, time: .12, drop: 0 }, vol: .5 },
          second: { type: 'vibes', level: 1.24, knobs: [.42, .45, .35], hp: .32, cutoff: .58, reverb: .24, echo: .14, pan: .42, vary: { vel: .15, time: .12, drop: 0 }, vol: .5 } },
        // a clarinet has the tune over the electric piano, a muted trumpet answers
        { name: 'Last Orders', eq: [.5, -1.5, -.5],
          kick:   { type: 'woodkick', level: 2.49, knobs: [.45, .4, .5], vary: { vel: .1, time: .08, drop: 0 }, vol: .95 },
          snare:  { type: 'kitsnare', level: 3.22, knobs: [.55, .45, .6], reverb: .04, vary: { vel: .12, time: .08, drop: 0 }, vol: .85 },
          hat:    { type: 'kithat', level: 2.48, knobs: [.05, .55, .5], pan: .34, vary: { vel: .3, time: .1, drop: .03 }, vol: .5 },
          perc:   { type: 'shaker', level: 2.36, knobs: [.2, .5, .35], pan: -.4, vary: { vel: .35, time: .1, drop: .06 }, vol: .45 },
          bass:   { type: 'dbass', level: 2.18, knobs: [.5, .5, .55], vary: { vel: .1, time: .06, drop: 0 }, vol: .95 },
          lead:   { type: 'clarinet', level: 1.12, knobs: [.4, .5, .5], hp: .26, cutoff: .49, reverb: .22, echo: .16, vary: { vel: .15, time: .12, drop: 0 }, vol: .92 },
          chords: { type: 'fmpiano', level: 0.73, knobs: [0.08, .45, .5], hp: .32, cutoff: .6, chorus: .2, reverb: .16, vary: { vel: .14, time: .12, drop: 0 }, vol: .85 },
          arp:    { type: 'piano', level: 1.71, knobs: [.4, .35, .6], hp: .36, reverb: .22, echo: .18, pan: -.45, vary: { vel: .15, time: .12, drop: 0 }, vol: .5 },
          second: { type: 'trumpet', level: 1.28, knobs: [.35, .5, .5], hp: .32, cutoff: .55, reverb: .24, echo: .14, pan: .42, vary: { vel: .12, time: .1, drop: 0 }, vol: .5 } },
        // a flugelhorn has the tune over the electric piano, an alto saxophone answers
        { name: 'Back Stairs', eq: [.5, -1.5, -.5],
          kick:   { type: 'woodkick', level: 2.49, knobs: [.45, .4, .5], vary: { vel: .1, time: .08, drop: 0 }, vol: .95 },
          snare:  { type: 'kitsnare', level: 3.22, knobs: [.55, .45, .6], reverb: .04, vary: { vel: .12, time: .08, drop: 0 }, vol: .85 },
          hat:    { type: 'kithat', level: 2.48, knobs: [.05, .55, .5], pan: .34, vary: { vel: .3, time: .1, drop: .03 }, vol: .5 },
          perc:   { type: 'shaker', level: 2.36, knobs: [.2, .5, .35], pan: -.4, vary: { vel: .35, time: .1, drop: .06 }, vol: .45 },
          bass:   { type: 'dbass', level: 2.18, knobs: [.5, .5, .55], vary: { vel: .1, time: .06, drop: 0 }, vol: .95 },
          lead:   { type: 'flugelhorn', level: 1.08, knobs: [.45, .5, .5], hp: .26, cutoff: .52, reverb: .22, echo: .16, vary: { vel: .15, time: .12, drop: 0 }, vol: .92 },
          chords: { type: 'fmpiano', level: 0.73, knobs: [0.08, .45, .5], hp: .32, cutoff: .6, chorus: .2, reverb: .16, vary: { vel: .14, time: .12, drop: 0 }, vol: .85 },
          arp:    { type: 'piano', level: 1.71, knobs: [.4, .35, .6], hp: .36, reverb: .22, echo: .18, pan: -.45, vary: { vel: .15, time: .12, drop: 0 }, vol: .5 },
          second: { type: 'altosax', level: 1.14, knobs: [.4, .5, .5], hp: .32, cutoff: .55, reverb: .24, echo: .14, pan: .42, vary: { vel: .15, time: .12, drop: 0 }, vol: .5 } },
    ],
};
