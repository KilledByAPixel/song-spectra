'use strict';

// Ambient's layers (run 17; the format is in studio.js). Slow events, one at a time, on lines of different lengths: a chord lasts
// two bars, a bell figure three, so they keep meeting in new places. The tune is a phrase of a few long notes that comes
// back. The parts join one by one to a single peak about two thirds in, and leave. No fills and no drop, and an end with no last stroke: it fades, is held, or runs down.
//
// Three melodic lines at most sound in a section (the style's own limit, styles.js lines: 3), so the bell figure and the bass
// take turns under the tune: where the tune, the pads and the bass are together, it is the pads that move.
// (the stride: a bass that goes on walking through the whole last chorus, two steps a bar, up the chord and back down to the next root; variant: 'stride')
const ambientStride = '1! - - - - - - - 3 - - - - - - - | 5 - - - - - - - 3 - - - 1 - - - | 1! - - - - - - - 5 - - - - - - - | 3 - - - - - - - 5 - - - 1 - - - |' +
    '1! - - - - - - - 3 - - - - - - - | 5 - - - - - - - - - - - 3 - - - | 1! - - - - - - - 3 - - - - - - - | 5 - - - - - - - 1 - - - - - - -',
    ambientStroll = '1! - - - - - - - - - - - 3 - - - | 5 - - - - - - - 1 - - - - - - - | 1! - - - - - - - - - - - 5 - - - | 3 - - - - - - - 1 - - - - - - - |' +
    '1! - - - - - - - 3 - - - - - - - | 5 - - - - - - - 3 - - - - - - - | 1! - - - - - - - 5 - - - - - - - | 3 - - - - - - - 5 - - - - - - -';

studioLibrary.ambient =
{
    bpm: [62, 82], swing: 0,
    registers: { chords: [-8, 10, 1, 60], wide: [-8, 14, 4, 60, -6], high: [-8, 16, 3, 30, 1.5, true], arp: [-1, 22], bass: [-29, -9], lead: [7, 21, 14] },
    home: { minor: 'i7', major: 'Iadd9' }, touch: .1, peakName: 'chorus', fade: true, endings: ['fade', 'hold', 'run'], tie: true, arpRuns: true, inPlace: true, secondHeld: true, pull: null, arpUnder: 2, verseArp: true, callBack: true, grooveShare: 0,
    gains: { intro: [.86, .86], break: [.82, .88] },
    master: { drive: .16, echoSteps: 6, echoFeedback: .42, echoTone: .48, reverbSize: .88, reverbDamp: .4, reverbCut: .42, tone: .82, wobble: .08, loudness: -1.7, glue: .2 },

    // (a break with no pads wants a figure of more than a note a bar)
    avoid: [['amb-k3', 'amb-a1'], ['amb-k3', 'amb-a3'], ['amb-k3', 'amb-a7'], ['amb-k3', 'amb-a8'], ['amb-b4', 'amb-h7a'], ...['rise', 'tide', 'hollow', 'drift', 'horizon', 'ember', 'undertow', 'shore'].map(f => ['amb-h7c', f]), ['amb-h1c', 'hollow'], ['amb-b6', 'amb-c3'], ['amb-b6', 'amb-c6'], ['amb-b1', 'amb-c6'], ['amb-i6', 'hollow'], ['amb-i8', 'hollow'], ['amb-i6', 'amb-h1c'], ['amb-i6', 'amb-h4c'], ['amb-i8', 'amb-h5a']], // (a bass and a chord that both come in late; a step of the floor a semitone from the tune; a tune that waits, after an opening that waits; an opening after which the first verse has the second one's words, where another verse needs them; a tune that starts so late that its opening would be a low note alone; a call that the pads already hold)

    // the last bar before a chorus, one way a song and the next in the list the second time. No fill: the floor climbs, or stops, or is gone; the pads
    // open a voice at a time, or leave one voice standing; everybody breathes; or nothing is done
    ways: [
        { id: 'held', keep: true, pull: { bass: 16, chords: 16, arp: 16 } },
        { id: 'climb', keep: true, playing: true, bass: '1 - - - - - 3 - - - 5 - - - - -', pull: { chords: 16, arp: 16 } },
        { id: 'breath', keep: true, pull: { bass: 8, chords: 12, arp: 10 } },
        { id: 'opened', keep: true, playing: true, chords: '1---2---3---4---', pull: { bass: 16, arp: 16 } },
        { id: 'afloat', drums: {}, pull: { bass: 0, chords: 16, arp: 16 } },
        { id: 'alone', keep: true, playing: true, chords: 'o------.3-------', pull: { bass: 16, arp: 12 } },
    ],

    // the feels: dawn is major and open, glass is bells and open fourths or a raised one, deep is minor and low, night is tender.
    // top: what the top of the pads holds, mostly the same for both bars of a chord (verse2Top: in a later verse, so its pads stand another way). The break's chords are the middle's one real turning;
    // the peak's second half (last) puts the tune over other roots. climbTop: a top for the peak that never goes down (l4 and l10 have none: their tunes live where the climb would)
    // A chord stays two bars on its root, or nearly always, and in its second bar one or two inner voices move while the rest hold (tie): in the
    // first half of a song they sigh (Imaj9 to I6) about as often as they open, in the middle a chord may open late (IV9sus4 to IV9), in the peak
    // they mostly rise into the ninth. One pair in four stands still, or every bar would nod
    loops: [
        // the top climbs to the fifth and leans on the flat seventh's light; the break waits on the second and the third, and the fifth is kept for the end
        { id: 'amb-l1', mode: 'major', feel: ['dawn', 'l1'], keys: [0, 1, 2, 3], chords: ['Imaj9', 'I6', 'IVmaj9', 'IVmaj9', 'vi11', 'vi7', 'bVIImaj7', 'bVIImaj9'], top: '2 1 5 5 5 5 4 4', verse2Top: '5 5 6 5 3 3 4 4',
          break: ['ii7', 'ii11', 'iii7', 'iii11'], breakTop: '4 5 5 6',
          last: ['IVmaj9', 'IVmaj9', 'vi7', 'vi11', 'I6', 'Imaj9', 'V9sus4', 'V9sus4'], lastTop: '5 5 5 5 1 2 4 4', climbTop: '3 5 5 5 6 7 1 1' },
        // one raised note in the second chord, let down in the third; the break puts the same note in shadow
        { id: 'amb-l2', mode: 'major', feel: ['glass', 'dawn', 'l2'], keys: [-3, -2, -1, 0, 1, 2, 3], chords: ['Imaj9', 'I6', 'II6', 'IIadd9', 'vi7', 'vi7', 'IVmaj7', 'IVmaj9'], top: '3 3 4# 4# 3 3 3 5', verse2Top: '5 5 4# 4# 5 5 3 5',
          break: ['ii11', 'ii7', 'iv6', 'iv6'], breakTop: '6 6 6b 6b',
          last: ['vi7', 'vi11', 'II6', 'IIadd9', 'IVmaj9', 'IVmaj9', 'I6', 'Imaj9'], lastTop: '5 5 4# 4# 5 5 5 5', climbTop: '3 3 4# 4# 5 6 6 7' },
        // open fourths; the break turns to the third and its bright second
        { id: 'amb-l3', mode: 'dorian', feel: ['glass', 'night', 'l3'], keys: [-4, -3, -2, -1], chords: ['i11', 'i7', 'VIImaj7', 'VIImaj9', 'IV6', 'IV9', 'v7', 'v7'], top: '5 3 6 6 6 6 4 4', verse2Top: '7 7 6 1 6 5 4 4',
          chorus: ['IV6', 'IVsus2', 'v7', 'v7', 'IVsus2', 'IV6', 'v7', 'v11'], chorusTop: '6 5 4 4 5 6 7 7',
          break: ['IIImaj9', 'III6', 'IV9sus4', 'IV9'], breakTop: '7 7 7 6',
          last: ['IIImaj9', 'IIImaj9', 'VIImaj7', 'VIImaj9', 'IVsus2', 'IV6', 'v7', 'v11'], lastTop: '7 7 6 1 5 6 7 7', climbTop: '7 7 2 2 4 4 4 4' },
        // a semitone up and back; the break moves twice as fast, under one held note
        { id: 'amb-l4', mode: 'minor', feel: ['deep', 'l4'], keys: [-4, -3, -2, -1], chords: ['i11', 'i7', 'iv7', 'iv6', 'VImaj7', 'VImaj9', 'v7', 'v7'], top: '5 3 6 6 5 7 4 4', verse2Top: '7 7 6 6 5 7 7 4',
          break: ['VImaj7', 'VII6', 'i7', 'v7'], breakTop: '5 5 5 5',
          last: ['VImaj9', 'VImaj9', 'iv7', 'iv11', 'i7', 'i11', 'VII6', 'VII6'], lastTop: '7 7 6 7 5 5 7 7' },
        // it falls from the major side of the key to the minor one, and the break goes back up
        { id: 'amb-l5', mode: 'minor', feel: ['night', 'deep', 'l5'], home: 'IIIadd9', keys: [-4, -3, -2, -1, 0], chords: ['VImaj9', 'VI6', 'IIImaj7', 'IIImaj9', 'iv7', 'iv7', 'i11', 'i7'], top: '7 6 7 7 6 6 5 5', verse2Top: '7 6 5 5 3 3 4 5',
          chorus: ['iv7', 'iv7', 'VII6', 'VII6', 'VImaj9', 'VImaj9', 'i11', 'i7'], chorusTop: '3 3 5 5 7 7 7 7',
          break: ['iv7', 'iv7', 'VII9sus4', 'VII9'], breakTop: '6 6 1 1',
          last: ['iv7', 'iv11', 'IIImaj7', 'IIImaj9', 'VImaj7', 'VImaj9', 'III6', 'III6'], lastTop: '6 6 7 7 5 7 5 5', climbTop: '6 6 7 7 1 1 1 3' },
        // the fourth, its minor, and home
        { id: 'amb-l6', mode: 'major', feel: ['night', 'dawn', 'l6'], keys: [-1, 0, 1, 2], chords: ['IVmaj7', 'IVmaj9', 'iv6', 'iv6', 'Imaj9', 'I6', 'vi7', 'vi11'], top: '3 3 4 4 5 5 3 3', verse2Top: '3 5 4 4 3 3 5 3',
          break: ['iii7', 'iii11', 'bVIImaj7', 'bVIImaj9'], breakTop: '5 5 4 4',
          last: ['vi7', 'vi11', 'iv6', 'iv6', 'I6', 'Imaj9', 'IVmaj7', 'IVmaj9'], lastTop: '5 5 6b 6b 5 5 6 6', climbTop: '3 5 6b 6b 6 7 1 1' },
        // an arch over four roots, and the pads' top keeps off the note the tune rests on (the fifth over the first root, the second and the third later): it goes the other way, mostly by step; the break leaves by the second and waits on the fifth
        { id: 'amb-l7', mode: 'major', feel: ['dawn', 'glass', 'l7'], keys: [-2, -1, 0, 1, 2, 3], chords: ['I6', 'I', 'iii7', 'iii11', 'vi7', 'vi11', 'IVmaj7', 'IVmaj7'], top: '3 3 5 5 3 2 3 3', verse2: ['I6', 'Imaj9', 'iii7', 'iii7', 'vi7', 'vi11', 'IVmaj9', 'IVmaj9'], verse2Top: '3 3 2 2 3 5 5 5',
          chorus: ['vi7', 'vi11', 'iii7', 'iii7', 'IVmaj7', 'IVmaj7', 'I6', 'Imaj9'], chorusTop: '3 3 5 5 3 3 1 2',
          break: ['ii7', 'IVmaj7', 'vi7', 'V9sus4'], breakTop: '4 3 3 4',
          last: ['IVmaj7', 'IVmaj7', 'iii7', 'iii11', 'vi7', 'vi11', 'I6', 'Imaj9'], lastTop: '3 3 5 5 3 2 6 5', climbTop: '3 3 5 5 5 5 6 7' },
        // no third at all, then two warm chords and the minor fifth; the break holds one note while a dark chord opens under it
        { id: 'amb-l8', mode: 'minor', feel: ['deep', 'glass', 'l8'], keys: [-6, -5, -4, -3, -2], chords: ['Isus2', 'Isus4', 'III6', 'IIImaj9', 'VImaj7', 'VImaj9', 'v7', 'v7'], top: '2 4 3 2 3 3 4 4', verse2Top: '2 1 7 7 1 1 7 7',
          break: ['iv7', 'iv7', 'bIImaj7', 'bIImaj7'], breakTop: '1 1 1 1',
          last: ['VImaj7', 'VImaj9', 'III6', 'IIImaj9', 'i7', 'i11', 'v7', 'v11'], lastTop: '1 1 7 7 3 3 2 2', climbTop: '5 7 7 2 3 3 4 4' },
        // one still note, the fifth, over four roots that share no key but that; a later verse moves its top about under it; the middle is plain daylight, and moves faster
        { id: 'amb-l9', mode: 'major', feel: ['dawn', 'night', 'l9'], keys: [-2, -1, 0, 1, 2], chords: ['Imaj9', 'I6', 'bIIImaj7', 'bIIImaj9', 'IVmaj9', 'IVmaj9', 'bVImaj7', 'bVImaj9'], top: '5 5 5 5 5 5 5 5', verse2Top: '5 3 2 4 5 5 3b 3b',
          break: ['iii7', 'iii7', 'vi7', 'ii11'], breakTop: '5 5 5 5',
          last: ['IVmaj9', 'IVmaj9', 'bIIImaj7', 'bIIImaj9', 'I6', 'Imaj9', 'bVImaj7', 'bVImaj9'], lastTop: '5 5 5 5 6 7 5 5', climbTop: '3 3 5 5 6 7 1 1' },
        // deep breathing: a third let go into an open chord and taken back, a sigh over the fourth, and one breath a bar at the end. The chorus breathes in, its
        // floor going up by a step under each half; the last one says the same two halves the other way about, and so comes home
        { id: 'amb-l10', mode: 'dorian', feel: ['deep', 'night', 'l10'], keys: [-3, -2, -1, 0], chords: ['i11', 'isus4', 'IV9', 'IV6', 'i11', 'i7', 'IIImaj9', 'VIImaj9'], top: '4 4 5 6 4 3 4 6', verse2Top: '7 4 5 6 7 7 7 6',
          chorus: ['VIImaj9', 'VII6', 'i7', 'i11', 'IIImaj9', 'III6', 'IV6', 'IV9'], chorusTop: '4 4 5 5 5 7 6 6',
          break: ['v7', 'ii7', 'IIImaj9', 'IV9sus4'], breakTop: '5 4 4 5',
          last: ['IIImaj9', 'III6', 'IV6', 'IV9', 'VII6', 'VIImaj9', 'i7', 'i11'], lastTop: '4 3 4 6 5 6 7 7' },
        // it sets out from the bright side of the key and finds home second; the fourth opens late, and the step under home lets the end hang. The last time home comes first
        { id: 'amb-l11', mode: 'dorian', feel: ['glass', 'deep', 'l11'], home: 'i11', keys: [-4, -3, -2, -1], chords: ['IIImaj9', 'III6', 'i11', 'i7', 'IV9sus4', 'IV9', 'VIImaj7', 'VIImaj9'], top: '5 5 4 3 5 6 6 4', verse2Top: '7 7 7 7 5 6 6 1',
          break: ['VIImaj9', 'VIImaj9', 'v7', 'v11'], breakTop: '1 1 7 7',
          last: ['i11', 'i7', 'IIImaj9', 'III6', 'IV9sus4', 'IV9', 'VII6', 'VIImaj9'], lastTop: '4 3 5 5 5 6 5 6', climbTop: '5 5 5 7 7 1 2 2' },
    ],

    // (written an eighth to three bars a note; the opening bar comes back over the third chord, on the same notes.
    // verse2: the call with one thing changed, a turn or a step filled in, so that its return is not a copy; and an answer of its own.
    // last: the call over other roots, an answer that reaches further than it has, and then the song's highest words.
    // echo: what another voice says in the gaps of the first verse, late, soft and from further down, as if across water.
    // farewell: two bars over the loop's second root, the call once more, turned so that home is the next step: the last thing the tune says in seven forms (tide, horizon, aurora, drift, ember, two-rooms, hollow).
    // again: the middle's words, four bars over the break's own chords: the call's rhythm on other notes, or its notes over other roots)
    hooks: [
        // ---- Imaj9 | IVmaj9 | vi11 | bVIImaj7: the top climbs into the flat seventh
        { id: 'amb-h1a', loops: ['amb-l1'], strategy: 'cell', arps: ['amb-a1', 'amb-a5'], about: 'a fifth that opens and is left to ring, then the way back down; the last time it goes on up first',
          verse: '5 - - - - - - - 2^ - - - - - - - | - - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '5 - - - - - - - 3 - - - - - - - | - - - - - - - - - - - - . . . . | . . . . 6 - - - - - - - - - - - | - - - - - - - - . . . . . . . .',
          verse2: '3 - - - 5 - - - 2^ - - - - - - - | - - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '. . . . . . . . 5 - - - 3 - - - | - - - - - - - - . . . . . . . . | 1^ - - - - - - - - - 6 - - - - - | - - - - - - - - . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 5 - - - - - - - | 1^ - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 4 - - - - - - -',
          chorus: '5 - - - - - . . 2^! - - - - - - - | - - - - - - - - - - - - . . . . | 1^ - - - - - - - 3 - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '5 - - - - - . . 2^! - - - - - - - | - - - - - - - - - - - - . . . . | 1^ - - - - - - - - - 6 - - - - - | - - - - - - . . . . . . . . . .',
          last: '5 - - - - - . . 2^! - - - - - - - | - - - - - - - - - - - - . . . . | 1^ - - - - - 2^ - - - - - - - - - | - - - - . . . . . . . . . . . . |'
              + '5 - - - - - . . 2^! - - - - - - - | 3^! - - - - - - - - - - - - - . . | 2^ - - - - - - - 1^ - - - - - - - | - - - - - - - - - - . . . . . .',
          again: '4 - - - - - - - 1^ - - - - - - - | - - - - - - - - . . . . . . . . | 2^ - - - - - - - 7 - - - - - - - | - - - - - - - - . . . . . . . .',
          farewell: '5 - - - - - . . 1^ - - - - - - - | - - - - - - - - - - . . . . . .',
          second: '5 - - - - - - - 2^ - - - - - - - | - - - - - - - - - - - - . . . . | . . . . . . . . 3 - - - - - - - | 2 - - - - - - - - - - - . . . . |'
              + '3 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 2 - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . .' },
        { id: 'amb-h1b', loops: ['amb-l1'], strategy: 'cell', about: 'a step up that leans, and lets itself fall a fifth into the second bar; in the chorus each answer stands a step higher, and at the last it goes up itself',
          verse: '. . . . 2^ - - - 3^ - - - - - - - | 6 - - - - - - - - - - - - - . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '. . . . 2^ - - - 3^ - - - - - - - | 6 - - - - - - - - - - - - - . . | . . . . 4 - - - - - 2^ - - - - - | - - - - - - - - - - . . . . . .',
          verse2: '. . . . 2^ - - - 3^ - - - 2^ - - - | 6 - - - - - - - - - - - - - . . | . . . . 1^ - - - - - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 4 - - - - - 2^ - - - - - | - - - - - - - - - - . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 6 - - - 1^ - - - - - - - | 5 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
          chorus: '. . . . 2^ - - - 3^! - - - - - - - | 6 - - - - - - - - - - - - - . . | . . . . 3^ - - - - - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . 2^ - - - 3^! - - - - - - - | 6 - - - - - - - - - - - - - . . | . . . . 4^ - - - - - - - - - - - | - - - - - - - - - - . . . . . .',
          last: '. . . . 2^ - - - 3^! - - - - - - - | 6 - - - - - - - - - - - - - . . | . . . . . . . . . . 3^ - - - - - | - - - - - - - - - - - - . . . . |'
              + '. . . . 2^ - - - 3^ - - - - - - - | 5^! - - - - - - - - - - - - - . . | 4^ - - - - - - - 2^ - - - - - - - | - - - - - - - - - - . . . . . .',
          again: '. . . . 1^ - - - 2^ - - - - - - - | 5 - - - - - - - - - - - . . . . | . . . . 7 - - - 2^ - - - - - - - | - - - - - - - - - - . . . . . .',
          farewell: '. . . . 2^ - - - 3^ - - - - - - - | 6 - - - - - - - - - . . . . . .',
          second: '. . . . 2^ - - - 3^ - - - - - - - | 6 - - - - - - - - - - - - - . . | . . . . 1^ - - - - - - - - - - - | 5 - - - - - - - - - . . . . . . |'
              + '5 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 1^ - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . .' },
        { id: 'amb-h1c', loops: ['amb-l1'], strategy: 'cell', about: 'nothing on the first beat: two notes gather late and are carried over into the next chord',
          verse: '. . . . . . . . . . . . . . . . | . . . . 5 - - - 6 - - - - - - - | 2^ - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 6 - - - - - - - 1^ - - - - - - - | - - - - - - - - . . . . . . . .',
          verse2: '. . . . . . . . . . . . . . . . | . . . . 5 - - - 6 - - - 1^ - - - | 2^ - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . 5 - - - 6 - - - - - - - | 1^ - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 1^ - - - - - - - |'
              + '5 - - - - - - - - - - - - - . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
          chorus: '. . . . . . . . . . . . . . . . | . . . . 5 - - - 6 - - - - - - - | 2^! - - - - - - - - - - - - - - - | - - 1^ - - - - - . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . 5 - - - 6 - - - - - - - | 2^! - - - - - - - - - - - - - - - | - - 4^ - - - - - - - . . . . . .',
          last: '. . . . . . . . . . . . . . . . | . . . . 5 - - - 6 - - - - - - - | 2^! - - - - - - - - - - - - - - - | - - 3^ - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . 5 - - - 6 - - - - - - - | 5^! - - - - - - - 2^ - - - - - - - | - - - - - - - - - - . . . . . .',
          again: '. . . . 4 - - - 5 - - - - - - - | 1^ - - - - - - - - - - - - - . . | . . . . 5 - - - 7 - - - - - - - | 6 - - - - - - - - - . . . . . .',
          farewell: '. . . . 5 - - - 6 - - - - - - - | 1^ - - - - - - - - - . . . . . .',
          second: '. . . . . . . . . . . . . . . . | . . . . 5 - - - 6 - - - - - - - | 2^ - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . 5 - - - 3 - - - - - - - | 2 - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . .' },
        // ---- Imaj9 | II6 | vi7 | IVmaj9: a bright fourth that falls
        { id: 'amb-h2a', loops: ['amb-l2'], strategy: 'cell', about: 'a small step up that waits, answered by the one bright note of the second chord; the chorus answers upward, and at the end it is let go',
          verse: '3 - - - 5 - - - - - - - - - - - | - - - - . . . . 5 - - - 3 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '3 - - - 6 - - - - - - - - - - - | - - - - . . . . 1^ - - - 6 - - . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
          verse2: '5 - - - 3 - - - 5 - - - - - - - | - - - - - - . . . . . . . . . . | 6 - - - - - - - - - 4# - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 6 - - - - - - - - - 1^ - | - - - - - - - - - - . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 6 - - - - - - - | 4# - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 3 - - - - - - - | 5 - - - - - - - - - - - . . . .',
          chorus: '5 - - - 2^! - - - - - - - - - - - | - - - - - - . . . . . . . . . . | 6 - - - - - - - - - 7 - - - - - | - - - - - - - - . . . . . . . . |'
              + '5 - - - 2^! - - - - - - - - - - - | - - - - - - . . . . . . . . . . | 6 - - - - - - - - - 1^ - - - - - | - - - - - - - - - - . . . . . .',
          last: '5 - - - 2^! - - - - - - - - - - - | - - - - - - . . . . . . . . . . | 7 - - - - - 2^ - - - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '5 - - - 2^! - - - - - - - - - - - | 1^! - - - - - - - - - - - - - . . | 2^ - - - - - - - 3^ - - - - - - - | - - - - - - - - - - . . . . . .',
          again: '4 - - - 1^ - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 2^ - - - - - - - - - 1^ - - - - - | - - - - - - - - . . . . . . . .',
          farewell: '3 - - - 6 - - - - - - - - - - - | - - - - - - - - . . . . . . . .',
          second: '3 - - - 5 - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 4# - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 3 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h2b', loops: ['amb-l2'], strategy: 'cell', arps: ['amb-a2', 'amb-a4', 'amb-a5', 'amb-a6'], about: 'one high note stays where it is while two chords pass under it, a step higher in the chorus; two low words close it, and the second time they open',
          verse: '. . . . 2^ - - - - - - - - - - - | - - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . | 7 - - - - - 6 - - - - - - - - - |'
              + '. . . . 2^ - - - - - - - - - - - | - - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . | 1^ - - - - - 6 - - - - - - - - -',
          verse2: '. . . . 2^ - - - - - - - - - - - | 1^ - - - 2^ - - - - - - - - - - - | - - - - . . . . . . . . . . . . | 7 - - - - - 6 - - - - - - - - - |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 2^ - - - - - 5 - - - - - | - - - - - - - - - - . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 6 - - - 4# - - - | . . . . . . . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 1^ - - - 3 - - - | . . . . . . . . . . . . . . . .',
          chorus: '. . . . 3^! - - - - - - - - - - - | - - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . | 2^ - - - - - 7 - - - - - - - - - |'
              + '. . . . 3^! - - - - - - - - - - - | - - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . | 6 - - - - - 3^ - - - - - - - - -',
          last: '. . . . 3^! - - - - - - - - - - - | - - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . | 4#^ - - - - - 3^ - - - - - - - . . |'
              + '. . . . 3^! - - - - - - - - - - - | - - - - - - - - - - - - . . . . | 5^ - - - - - - - 3^ - - - - - - - | - - - - - - - - - - . . . . . .',
          again: '. . . . 1^ - - - - - - - - - - - | - - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . | 2^ - - - - - 1^ - - - - - - - . .',
          farewell: '. . . . 2^ - - - - - - - - - - - | 7 - - - - - 6 - - - - - . . . .',
          second: '. . . . 3^ - - - - - - - - - - - | - - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . | 7 - - - - - 6 - - - - - - - - - |'
              + '. . . . 1^ - - - - - - - - - - - | - - - - - - - - - - - - . . . . | 5 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h2c', loops: ['amb-l2'], strategy: 'cell', about: 'a fifth let fall just after the beat; the answer climbs a third, and in the chorus further each time',
          verse: '. . 2^ - - - - - 5 - - - - - - - | - - - - - - - - - - . . . . . . | . . . . . . . . 6 - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . 2^ - - - - - 5 - - - - - - - | - - - - - - - - - - . . . . . . | 6 - - - - - - - 1^ - - - - - - - | - - - - - - . . . . . . . . . .',
          verse2: '. . 2^ - - - - - 5 - - - 6 - - - | 5 - - - - - - - - - . . . . . . | 6 - - - - - - - 7 - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 6 - - - - - - - 1^ - - - - - - - | - - - - - - . . . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 6 - - - - - - - - - - - | 3 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 5 - - - - -',
          chorus: '. . 2^! - - - - - 5 - - - - - - - | - - - - - - - - - - . . . . . . | 6 - - - - - - - 2^ - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '. . 2^! - - - - - 5 - - - - - - - | - - - - - - - - - - . . . . . . | 1^ - - - - - - - 3^ - - - - - - - | - - - - - - . . . . . . . . . .',
          last: '. . 2^! - - - - - 5 - - - - - - - | - - - - - - - - - - . . . . . . | 2^ - - - - - - - 4#^ - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '. . 2^! - - - - - 5 - - - - - - - | - - 3^! - - - - - - - - - - - . . | . . 5^ - - - 1^ - - - - - - - - - | - - - - - - - - . . . . . . . .',
          again: '. . 1^ - - - - - 4 - - - - - - - | - - - - - - - - - - . . . . . . | . . 1^ - - - - - 2^ - - - - - - - | - - - - - - - - . . . . . . . .',
          farewell: '. . 2^ - - - - - 6 - - - - - - - | - - - - - - - - - - . . . . . .',
          second: '. . 2^ - - - - - 5 - - - - - - - | - - - - - - - - - - . . . . . . | 6 - - - - - - - 4# - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . 3^ - - - - - - - - - - - - - | - - - - - - - - - - . . . . . . | 2^ - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        // ---- i11 | VIImaj7 | IV6 | v7: open fourths and fifths
        { id: 'amb-h3a', loops: ['amb-l3'], strategy: 'cell', about: 'a fourth rung twice like a bell across water; a different shore answers',
          verse: '5 - - - - - 1^ - - - - - - - - - | - - - - - - - - - - . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '5 - - - - - 1^ - - - - - - - - - | - - - - - - - - - - . . . . . . | . . 7 - - - - - - - - - - - - - | - - - - - - . . . . . . . . . .',
          verse2: '5 - - - - - 1^ - - - - - 7 - - - | 1^ - - - - - - - . . . . . . . . | 2^ - - - - - - - - - - - 6 - - - | - - - - - - - - - - . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 5 - - - - - - - | - - - - - - - - . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 4 - - - - - - - | 2 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 4 - - - - -',
          chorus: '5 - - - - - 1^! - - - - - - - - - | - - - - - - - - . . . . . . . . | 2^ - - - - - - - - - - - 4^ - - - | - - - - - - - - - - . . . . . . |'
              + '5 - - - - - 1^! - - - - - - - - - | - - - - - - - - . . . . . . . . | 4^ - - - - - - - - - 2^ - - - - - | - - - - - - - - - - . . . . . .',
          last: '5 - - - - - 1^! - - - - - - - - - | - - - - - - - - . . . . . . . . | 2^ - - - - - - - - - - - 1^ - - - | - - - - - - - - - - . . . . . . |'
              + '5 - - - - - 1^! - - - - - - - - - | 4^! - - - - - - - - - . . . . . . | 2^ - - - - - - - 5^ - - - - - - - | - - - - - - - - - - . . . . . .',
          again: '5 - - - - - 1^ - - - - - - - - - | - - - - - - - - - - . . . . . . | . . 3^ - - - - - - - - - - - - - | 1^ - - - - - - - - - . . . . . .',
          farewell: '6 - - - - - 2^ - - - - - - - - - | - - - - - - - - . . . . . . . .',
          second: '5 - - - - - 1^ - - - - - - - - - | - - - - - - - - - - . . . . . . | . . . . 4 - - - - - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '6 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 5 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h3b', loops: ['amb-l3'], strategy: 'cell', arps: ['amb-a1', 'amb-a3', 'amb-a4', 'amb-a5', 'amb-a6', 'amb-a7', 'amb-a8'], about: 'leaned on from above, a fifth that holds through the change of chord; the chorus answers by leaning back up, and the last time the lean itself is upward',
          verse: '. . . . . . . . . . 1^ - - - - - | 5 - - - - - - - - - - - - - - - | - - - - - - - - - - . . . . . . | . . . . 4 - - - 5 - - - 7 - - - |'
              + '. . . . . . . . . . 1^ - - - - - | 4 - - - - - - - - - - - - - - - | - - - - - - - - - - . . . . . . | . . . . . . . . 5 - - - - - - -',
          verse2: '. . . . . . 7 - - - 1^ - - - - - | 5 - - - - - - - - - - - - - - - | - - - - - - - - - - . . . . . . | 4 - - - - - 2 - - - - - - - - - |'
              + '. . . . . . . . . . 1^ - - - - - | 4 - - - - - - - - - - - - - - - | - - - - - - - - - - . . . . . . | . . . . . . . . . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 2 - - - - - - - - - - - |'
              + '4 - - - - - - - . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 7 - - - 2 - - - - - - -',
          chorus: '. . . . . . . . . . 2^ - - - - - | 1^! - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . | 7 - - - - - - - - - - - - - - - |'
              + '. . . . . . . . . . 2^ - - - - - | 6! - - - - - - - - - - - - - - - | - - - - - - . . . . . . . . . . | 7 - - - - - 1^ - - - - - - - - -',
          last: '. . . . . . . . . . 1^ - - - - - | 5! - - - - - - - - - - - - - - - | - - - - - - - - - - . . . . . . | 4 - - - - - 6 - - - - - - - - - |'
              + '. . . . . . . . . . 1^ - - - - - | 2^! - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . 7 - | - - 1^ - - - - - - - - - - - - -',
          again: '. . . . . . . . . . 2^ - - - - - | 1^ - - - - - - - - - - - - - - - | . . . . . . . . . . 1^ - - - - - | 5 - - - - - - - - - - - . . . .',
          farewell: '. . . . . . . . . . 1^ - - - - - | 4 - - - - - - - - - . . . . . .',
          second: '. . . . . . . . . . 1^ - - - - - | 5 - - - - - - - - - - - - - - - | - - - - - - - - - - . . . . . . | 6 - - - - - - - - - - - . . . . |'
              + '4 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 5 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h3c', loops: ['amb-l3'], strategy: 'cell', about: 'one note held, touched again, and let down a step, then further; the chorus says it a step higher and climbs out of it',
          verse: '1^ - - - - - - - - - . . 1^ - - - | 7 - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '1^ - - - - - - - - - . . 1^ - - - | 5 - - - - - - - - - - - . . . . | 7 - - - - - 5 - - - - - - - - - | - - - - - - - - . . . . . . . .',
          verse2: '1^ - - - - - 7 - - - . . 1^ - - - | 7 - - - - - - - - - - - . . . . | . . . . 2^ - - - - - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 7 - - - - - 5 - - - - - - - - - | - - - - - - - - . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 6 - - - - - - - | 4 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 2 - - - - -',
          chorus: '2^ - - - - - - - - - . . 2^ - - - | 1^! - - - - - - - - - - - . . . . | . . . . 4^ - - - - - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '2^ - - - - - - - - - . . 2^ - - - | 1^! - - - - - - - - - - - . . . . | 7 - - - - - 2^ - - - - - - - - - | - - - - - - - - . . . . . . . .',
          last: '2^ - - - - - - - - - . . 2^ - - - | 1^! - - - - - - - - - - - . . . . | . . . . 7 - - - - - - - - - - - | - - - - - - - - - - . . . . . . |'
              + '2^ - - - - - - - - - . . 2^ - - - | 1^! - - - - - - - - - - - - - . . | 4^ - - - - - - - 2^ - - - - - - - | - - - - - - - - - - . . . . . .',
          again: '2^ - - - - - - - - - . . 2^ - - - | 1^ - - - - - - - - - - - . . . . | . . . . 5 - - - - - - - - - - - | 1^ - - - - - - - - - . . . . . .',
          farewell: '1^ - - - - - - - - - . . 1^ - - - | 7 - - - - - - - - - . . . . . .',
          second: '4 - - - - - - - - - . . 4 - - - | 5 - - - - - - - - - - - . . . . | . . . . 2^ - - - - - 6 - - - - - | - - - - - - - - . . . . . . . . |'
              + '4 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 2^ - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        // ---- i11 | iv7 | VImaj7 | v7: a top that sighs by a semitone
        { id: 'amb-h4a', loops: ['amb-l4'], strategy: 'cell', about: 'a low third climbs to the fifth and is bent a semitone by the next chord; the answer sinks in the verse and climbs in the chorus',
          verse: '3 - - - - - . . . . 5 - - - - - | - - - - - - - - - - - - - - . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '3 - - - - - . . . . 4 - - - - - | - - - - - - - - - - - - - - . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
          verse2: '3 - - - - - 4 - - - 5 - - - - - | - - - - - - - - - - - - . . . . | 6 - - - - - - - - - - - 4 - - - | - - - - - - . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 5 - - - - - 2 - - - - - | - - - - - - - - - - . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 4 - - - - - - - | 2 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 4 - - - - - - - | 5 - - - - - - - - - - - . . . .',
          chorus: '3 - - - - - . . . . 5! - - - - - | - - - - - - - - - - - - . . . . | 6 - - - - - - - - - - - 4 - - - | - - - - - - . . . . . . . . . . |'
              + '3 - - - - - . . . . 5! - - - - - | - - - - - - - - - - - - . . . . | 5 - - - - - 7 - - - - - - - - - | - - - - - - - - . . . . . . . .',
          last: '3 - - - - - . . . . 5! - - - - - | - - - - - - - - - - - - . . . . | 6 - - - - - 7 - - - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '3 - - - - - . . . . 5! - - - - - | 1^! - - - - - - - - - - - - - . . | 7 - - - - - - - 5 - - - - - - - | - - - - - - - - - - . . . . . .',
          again: '1 - - - - - . . . . 3 - - - - - | 4 - - - - - - - - - - - . . . . | . . . . 7 - - - - - - - - - - - | - - - - - - - - - - . . . . . .',
          farewell: '6 - - - - - . . . . 1^ - - - - - | - - - - - - - - - - . . . . . .',
          second: '3 - - - - - . . . . 5 - - - - - | - - - - - - - - - - - - - - . . | . . . . 6 - - - - - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '5 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 4 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h4b', loops: ['amb-l4'], strategy: 'cell', about: 'the home note high up, let fall in two stages; in the chorus it is caught and handed back up, and at the last a step past where it began',
          verse: '. . . . 1^ - - - - - - - - - - - | 7 - - - 5 - - - - - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '. . . . 1^ - - - - - - - - - - - | 7 - - - 4 - - - - - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
          verse2: '. . . . 1^ - - - - - 7 - - - - - | 5 - - - - - - - - - - - - - . . | . . . . . . . . . . . . 4 - - - | - - - - - - - - - - - - - - - - |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 4 - - - - - 2 - | - - - - - - - - - - . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 4 - - - - - - - | 1^ - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 7 - - - - - - - | 5 - - - - - - - - - - - . . . .',
          chorus: '. . . . 1^! - - - - - - - - - - - | 7 - - - 5 - - - - - - - - - - - | . . . . . . . . . . . . 1^ - - - | - - - - - - - - - - - - - - - - |'
              + '. . . . 1^! - - - - - - - - - - - | 7 - - - 5 - - - - - - - - - - - | . . . . . . . . 7 - - - - - 1^ - | - - - - - - - - - - - - . . . .',
          last: '. . . . 1^! - - - - - - - - - - - | 7 - - - 5 - - - - - - - - - - - | . . . . 1^ - - - - - - - - - - - | - - - - - - - - - - . . . . . . |'
              + '. . . . 1^! - - - - - - - - - - - | 7 - - - 1^! - - - - - - - - - . . | 2^ - - - - - 7 - - - - - - - - - | - - - - - - - - - - . . . . . .',
          again: '. . . . 1^ - - - - - - - - - - - | 7 - - - 4 - - - - - - - - - . . | . . . . 1^ - - - - - - - - - - - | 2^ - - - - - - - - - - - . . . .',
          farewell: '. . . . 1^ - - - - - - - - - - - | 7 - - - 4 - - - - - - - . . . .',
          second: '. . . . 1^ - - - - - - - - - - - | 7 - - - 5 - - - - - - - - - - - | . . . . 4 - - - - - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . 3 - - - - - - - - - - - | - - - - - - - - - - - - . . . . | 2 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h4c', loops: ['amb-l4'], strategy: 'cell', arps: ['amb-a5', 'amb-a6'], about: 'a pickup into one note that belongs to every chord, a step higher as the chorus comes round; the end climbs home by steps',
          verse: '. . . . . . . . . . . . 1 - - - | 4 - - - - - - - - - - - - - - - | - - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . |'
              + '. . . . . . . . . . . . 1 - - - | 3 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
          verse2: '. . . . . . . . 3 - - - 1 - - - | 4 - - - - - - - - - - - - - - - | - - - - - - - - - - - - . . . . | 3 - - - - - 1 - - - - - - - - - |'
              + '. . . . . . . . . . . . 1 - - - | 4 - - - - - - - - - - - - - - - | - - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 2 - - - - - - - - - - - |'
              + '3 - - - - - - - - - . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 4 - - - - - - - | 2 - - - - - - - - - - - . . . .',
          chorus: '. . . . . . . . . . . . 1 - - - | 4! - - - - - - - - - - - - - - - | - - - - - - - - - - - - . . . . | 4 - - - - - 6 - - - - - - - - - |'
              + '. . . . . . . . . . . . 1 - - - | 5! - - - - - - - - - - - - - - - | - - - - - - - - - - - - . . . . | . . 7 - - - - - - - - - - - - -',
          last: '. . . . . . . . . . . . 1 - - - | 4! - - - - - - - - - - - - - - - | - - - - - - - - - - - - . . . . | 4 - - - 6 - - - 7 - - - - - - - |'
              + '. . . . . . . . . . . . 1 - - - | 5! - - - - - - - - - - - - - . . | 7 - - - - - - - 1^! - - - - - - - | - - - - - - - - - - . . . . . .',
          again: '. . . . . . . . 1 - - - 3 - - - | 4 - - - - - - - - - - - - - . . | 3 - - - - - - - - - - - . . . . | . . . . 4 - - - - - - - - - . .',
          farewell: '. . . . . . . . . . . . 1 - - - | 4 - - - - - - - - - - - . . . .',
          second: '. . . . . . . . . . . . 1 - - - | 4 - - - - - - - - - - - - - - - | - - - - - - - - - - - - . . . . | 6 - - - - - - - - - - - . . . . |'
              + '3 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 2 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        // ---- VImaj9 | IIImaj9 | iv7 | i11: falling, and never sure if it is sad
        { id: 'amb-h5a', loops: ['amb-l5'], strategy: 'cell', about: 'a sigh of a third, answered by a step down; the chorus says it a step higher, and comes to rest',
          verse: '3^ - - - - - - - - - - - - - - - | - - 1^ - - - - - . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '3^ - - - - - - - - - - - - - - - | - - 1^ - - - - - . . . . . . . . | 5 - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . .',
          verse2: '3^ - - - - - - - - - - - 1^ - - - | 7 - - - - - - - . . . . . . . . | 2^ - - - - - - - - - - - - - - - | 7 - - - - - . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 7 - - - - - 5 - - - - - - - - - | - - - - - - - - . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 2^ - - - - - - - - - - - | 7 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 3 - - - - - - -',
          chorus: '4^! - - - - - - - - - - - - - - - | - - 1^ - - - - - . . . . . . . . | 2^ - - - - - - - - - - - 4^ - - - | - - - - - - . . . . . . . . . . |'
              + '4^! - - - - - - - - - - - - - - - | - - 3^ - - - - - . . . . . . . . | 1^ - - - - - 3^ - - - - - - - - - | - - - - - - - - . . . . . . . .',
          last: '4^! - - - - - - - - - - - - - - - | - - 1^ - - - - - . . . . . . . . | 2^ - - - - - - - - - - - 5^ - - - | - - - - - - - - . . . . . . . . |'
              + '4^! - - - - - - - - - - - - - - - | - - 3^ - - - - - . . . . . . . . | 5^ - - - - - - - - - 3^ - - - - - | - - - - - - - - - - . . . . . .',
          again: '3^ - - - - - - - - - - - - - - - | . . 1^ - - - - - - - . . . . . . | 4^ - - - - - - - - - - - - - - - | . . 2^ - - - - - - - . . . . . .',
          farewell: '7 - - - - - - - - - - - - - - - | - - 5 - - - - - - - . . . . . .',
          second: '1^ - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 7 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '1^ - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 7 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h5b', loops: ['amb-l5'], strategy: 'cell', arps: ['amb-a1', 'amb-a3', 'amb-a5', 'amb-a6', 'amb-a7', 'amb-a8'], about: 'up a fourth and hold; the reply comes down from above in the verse, and in the chorus climbs after it',
          verse: '. . . . . . 4 - - - 7 - - - - - | - - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '. . . . . . 4 - - - 7 - - - - - | - - - - - - - - - - - - . . . . | . . . . . . 5 - - - - - 3 - - - | - - - - - - - - - - - - . . . .',
          verse2: '. . 3 - - - 4 - - - 7 - - - - - | - - - - - - - - - - - - . . . . | . . . . . . 1^ - - - - - 5 - - - | - - - - - - - - - - - - . . . . |'
              + '. . . . . . 4 - - - 6 - - - - - | - - - - - - - - - - - - . . . . | . . . . . . 5 - - - - - 3 - - - | - - - - - - - - - - - - . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 7 - - - 5 - - - | 2 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
          chorus: '. . . . . . 4 - - - 7! - - - - - | - - - - - - - - - - - - . . . . | . . . . . . 5 - - - - - 1^ - - - | - - - - - - - - - - - - . . . . |'
              + '. . . . . . 4 - - - 7! - - - - - | - - - - - - - - - - - - . . . . | . . . . . . 4 - - - 5 - - - 1^ - | - - - - - - - - - - - - . . . .',
          last: '. . . . . . 4 - - - 7! - - - - - | - - - - - - - - - - - - . . . . | . . . . . . 7 - - - - - 2^ - - - | - - - - - - - - - - - - . . . . |'
              + '. . . . . . 4 - - - 7! - - - - - | 1^! - - - - - - - - - - - - - . . | 3^ - - - - - - - - - 1^ - - - - - | - - - - - - - - - - . . . . . .',
          again: '. . . . . . 4 - - - 1^ - - - - - | - - - - - - - - - - . . . . . . | . . . . . . 4 - - - 7 - - - - - | - - - - - - - - - - - - . . . .',
          farewell: '. . . . . . 4 - - - 7 - - - - - | - - - - - - - - - - . . . . . .',
          second: '. . . . . . 4 - - - 7 - - - - - | - - - - - - - - - - - - . . . . | . . . . . . 7 - - - - - - - - - | 5 - - - - - - - - - - - . . . . |'
              + '. . . . . . 1^ - - - - - - - - - | - - - - - - - - - - . . . . . . | 7 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h5c', loops: ['amb-l5'], strategy: 'cell', about: 'a small step down and a leap up past it; one note answers, higher in the chorus, then two that step up. The verse takes its time and lands with the next bar; the chorus leaps before it',
          verse: '7 - - - - - - - 6 - - - - - - - | 3^ - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '7 - - - - - - - 6 - - - - - - - | 3^ - - - - - - - - - - - . . . . | 7 - - - - - - - 1^ - - - - - - - | - - - - - - - - . . . . . . . .',
          verse2: '7 - - - - - - - 6 - - - 1^ - - - | 3^ - - - - - - - - - . . . . . . | . . . . 1^ - - - - - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 7 - - - - - - - 1^ - - - - - - - | - - - - - - - - . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 7 - - - - - - - | 5 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 5 - - - - -',
          chorus: '7 - - - - - 6 - - - 3^! - - - - - | - - - - - - - - - - . . . . . . | . . . . 2^ - - - - - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '7 - - - - - 6 - - - 3^! - - - - - | - - - - - - - - - - . . . . . . | 1^ - - - - - - - 3^ - - - - - - - | - - - - - - - - . . . . . . . .',
          last: '7 - - - - - 6 - - - 3^! - - - - - | - - - - - - - - - - . . . . . . | . . . . 4^ - - - - - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '7 - - - - - 6 - - - 3^! - - - - - | 5^! - - - - - - - - - - - - - . . | 3^ - - - - - - - - - - - - - - - | - - - - - - - - - - . . . . . .',
          again: '1^ - - - - - 7 - - - 3^ - - - - - | - - - - - - - - - - . . . . . . | . . . . 1^ - - - - - - - - - - - | 2^ - - - - - - - - - . . . . . .',
          farewell: '5 - - - - - 4 - - - 2^ - - - - - | - - - - - - - - - - . . . . . .',
          second: '7 - - - - - 6 - - - 3^ - - - - - | - - - - - - - - - - - - . . . . | . . . . 5 - - - - - - - - - - - | 4 - - - - - - - - - . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . 5 - - - - - - - - - . . . . | 7 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        // ---- IVmaj7 | iv6 | Imaj9 | vi7: the major fourth that turns minor
        { id: 'amb-h6a', loops: ['amb-l6'], strategy: 'cell', about: 'a step up to the sixth and on to the tonic; the chorus takes the same two steps and leaps a fifth, and the last time it goes a third higher still',
          verse: '. . . . 5 - - - 6 - - - 1^ - - - | - - - - - - - - - - . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '. . . . 5 - - - 6 - - - 1^ - - - | 6 - - - - - - - - - . . . . . . | 1^ - - - - - - - 3 - - - - - - - | - - - - - - - - - - . . . . . .',
          verse2: '. . . . 5 - - - 6 - - - 3^ - - - | 6 - - - - - - - - - . . . . . . | 6b - - - - - - - - - - - - - - - | - - 4 - - - - - . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 1^ - - - - - - - 3 - - - - - - - | - - - - - - - - - - . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 1^ - - - - - - - - - - - | 6b - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
          chorus: '. . . . 5 - - - 6! - - - 3^ - - - | - - - - - - - - - - . . . . . . | 6b - - - - - - - - - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '. . . . 5 - - - 6! - - - 3^ - - - | 1^ - - - - - - - - - - - - - - . | 3^ - - - - - - - - - - - - - - - | - - - - - - . . . . . . . . . .',
          last: '. . . . 5 - - - 6! - - - 3^ - - - | - - - - - - - - - - . . . . . . | 1^ - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . 5 - - - 6! - - - 3^ - - - | 5^! - - - - - - - - - . . . . . . | 3^ - - - - - - - - - - - - - - - | - - - - - - - - - - . . . . . .',
          again: '. . . . 5 - - - 6! - - - 3^ - - - | 5^ - - - - - - - - - . . . . . . | 2^ - - - - - - - - - - - - - - - | - - - - - - . . . . . . . . . .',
          farewell: '. . . . 5 - - - 6b - - - - - - - | - - - - - - - - - - . . . . . .',
          second: '. . . . 5 - - - 6 - - - - - - - | - - - - - - - - - - . . . . . . | 6b - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . |'
              + '3 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 3 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h6b', loops: ['amb-l6'], strategy: 'cell', arps: ['amb-a1', 'amb-a2', 'amb-a3', 'amb-a4', 'amb-a5', 'amb-a6', 'amb-a8'], about: 'a reach of a fifth, late in the bar in the verse, where the answer falls; in the chorus it comes just after the beat, and reaches again',
          verse: '6 - - - - - - - - - - - 3^ - - - | - - - - - - - - - - . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '6 - - - - - - - - - - - 3^ - - - | - - - - - - - - - - . . . . . . | 1^ - - - - - - - - - 5 - - - - - | - - - - - - - - . . . . . . . .',
          verse2: '6 - - - - - - - 1^ - - - 3^ - - - | - - - - - - - - - - . . . . . . | . . 1^ - - - - - 2^ - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 1^ - - - - - - - - - 5 - - - - - | - - - - - - - - . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 4 - - - - - - - - - - - | 1^ - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 3 - - - - -',
          chorus: '. . 6 - - - - - 3^! - - - - - - - | - - - - - - - - - - . . . . . . | . . 1^ - - - - - 2^ - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . 6 - - - - - 3^! - - - - - - - | - - - - - - - - - - . . . . . . | . . 1^ - - - - - 3^ - - - - - - - | - - - - - - - - . . . . . . . .',
          last: '. . 6 - - - - - 3^! - - - - - - - | - - - - - - - - - - . . . . . . | . . 2^ - - - - - 4^ - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . 6 - - - - - 3^ - - - - - - - | 5^! - - - - - - - - - - - - - . . | 3^ - - - - - - - 2^ - - - - - - - | - - - - - - - - - - . . . . . .',
          again: '. . 5 - - - - - 2^ - - - - - - - | - - - - - - - - - - . . . . . . | . . 4 - - - - - 1^ - - - - - - - | - - - - - - - - . . . . . . . .',
          farewell: '. . 4 - - - - - 1^ - - - - - - - | - - - - - - - - - - . . . . . .',
          second: '. . 6 - - - - - 3^ - - - - - - - | - - - - - - - - - - . . . . . . | . . 1^ - - - - - 6b - - - - - - - | - - - - - - - - - - . . . . . . |'
              + '2^ - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 1^ - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h6c', loops: ['amb-l6'], strategy: 'cell', about: 'one shape let fall in the chorus, twice the same and once from higher up; the verse climbs to where it starts',
          verse: '. . . . 6 - - - - - - - 1^ - - - | - - - - - - - - . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '. . . . 5 - - - - - - - 2^ - - - | - - - - - - - - . . . . . . . . | 1^ - - - - - 5 - - - - - - - - - | - - - - - - - - . . . . . . . .',
          verse2: '2^ - - - - - 1^ - - - 6 - - - - - | - - - - - - - - . . . . . . . . | 1^ - - - - - 6b - - - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 1^ - - - - - 5 - - - - - - - - - | - - - - - - - - . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 1^ - - - 6b - - - | 4 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 2 - - - - -',
          chorus: '2^! - - - - - 6 - - - - - - - - - | - - - - - - - - . . . . . . . . | . . . . 4^ - - - - - - - 2^ - - - | 1^ - - - - - - - . . . . . . . . |'
              + '2^! - - - - - 6 - - - - - - - - - | - - - - - - - - . . . . . . . . | 3^ - - - - - 1^ - - - - - - - - - | - - - - - - - - . . . . . . . .',
          last: '2^! - - - - - 6 - - - - - - - - - | - - - - - - - - . . . . . . . . | . . . . 4^ - - - - - - - 2^ - - - | - - - - - - - - . . . . . . . . |'
              + '2^! - - - - - 6 - - - - - - - . . | 5^! - - - - - - - - - - - . . . . | 3^ - - - - - 1^ - - - - - - - - - | - - - - - - - - . . . . . . . .',
          again: '2^ - - - - - 7 - - - - - - - - - | - - - - - - - - . . . . . . . . | 1^ - - - - - 6 - - - - - - - - - | - - - - - - - - . . . . . . . .',
          farewell: '1^ - - - - - 6b - - - - - - - - - | - - - - - - - - . . . . . . . .',
          second: '2^ - - - - - 6 - - - - - - - - - | - - - - - - - - . . . . . . . . | 1^ - - - - - 6b - - - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '2^ - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 5 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        // ---- I6 | iii7 | vi7 | IVmaj9: an arch
        { id: 'amb-h7a', loops: ['amb-l7'], strategy: 'cell', arps: ['amb-a1', 'amb-a4'], about: 'two steps and a leap to a note that stays: a small ladder, set up again under each chord, a rung at a time in the verse and all in one bar in the chorus',
          verse: '1 - - - - - - - - - 2 - - - - - | 5 - - - - - - - - - . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '1 - - - - - - - - - 2 - - - - - | 5 - - - - - - - - - . . . . . . | 1^ - - - - - - - - - 6 - - - - - | - - - - - - - - . . . . . . . .',
          verse2: '1 - - - - - - - - - 2 - - - - - | 5 - - - 6 - - - 5 - - - - - . . | 7 - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 1^ - - - - - - - - - 6 - - - - - | - - - - - - - - . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 7 - - - 5 - - - | 2 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 5 - - - - -',
          chorus: '1 - - - 2 - - - 5! - - - - - - - | - - - - - - - - . . . . . . . . | 7 - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . |'
              + '1 - - - 2 - - - 5! - - - - - - - | - - - - - - - - . . . . . . . . | 6 - - - - - 1^ - - - - - - - - - | - - - - - - - - - - . . . . . .',
          last: '1 - - - 2 - - - 5! - - - - - - - | - - - - - - - - . . . . . . . . | 2^ - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . |'
              + '1 - - - 2 - - - 5 - - - - - - - | 1^! - - - - - - - - - - - - - . . | 3^ - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .',
          again: '2 - - - 4 - - - 6 - - - - - - - | - - - - - - - - . . . . . . . . | . . . . 1^ - - - - - - - - - - - | - - - - - - - - . . . . . . . .',
          farewell: '2 - - - 3 - - - 7 - - - - - - - | - - - - - - - - - - . . . . . .',
          second: '1 - - - 2 - - - 5 - - - - - - - | - - - - - - - - - - . . . . . . | 7 - - - - - - - - - - - - - - - | 6 - - - - - - - - - . . . . . . |'
              + '1^ - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 5 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h7b', loops: ['amb-l7'], strategy: 'cell', about: 'a sixth let fall and a step taken back; a high note answers, then a pair that sinks, and in the chorus one that rises. Slow in the verse, landing with the next bar; in the chorus one breath',
          verse: '3^ - - - - - - - - - - - 5 - - - | 6 - - - - - - - - - . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '3^ - - - - - - - - - - - 5 - - - | 6 - - - - - - - - - . . . . . . | 1^ - - - - - - - 5 - - - - - - - | - - - - - - - - . . . . . . . .',
          verse2: '3^ - - - - - - - 5 - - - 1^ - - - | 6 - - - - - - - - - - - . . . . | 2^ - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 1^ - - - - - - - 5 - - - - - - - | - - - - - - - - . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 2^ - - - - - - - | 7 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 3 - - - - -',
          chorus: '. . . . 3^! - - - - - 5 - - - 6 - | - - - - - - - - - - - - . . . . | 2^ - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . . |'
              + '. . . . 3^! - - - - - 5 - - - 6 - | - - - - - - - - - - - - . . . . | 1^ - - - - - - - - - 3^ - - - - - | - - - - - - - - . . . . . . . .',
          last: '. . . . 3^! - - - - - 5 - - - 6 - | - - - - - - - - - - - - . . . . | . . . . 3^ - - - - - - - - - - - | - - - - . . . . . . . . . . . . |'
              + '. . . . 3^! - - - - - 5 - - - 6 - | - - - - - - - - - - - - . . . . | 5^! - - - - - - - - - 3^ - - - - - | - - - - - - - - - - . . . . . .',
          again: '. . . . 1^ - - - - - 4 - - - 6 - | - - - - - - - - - - - - . . . . | 5 - - - - - - - - - 1^ - - - - - | - - - - - - - - . . . . . . . .',
          farewell: '. . . . 3^ - - - - - 6 - - - 7 - | - - - - - - - - - - . . . . . .',
          second: '. . . . 3^ - - - - - 5 - - - 6 - | - - - - - - - - - - - - . . . . | 2^ - - - - - - - - - 7 - - - - - | - - - - - - - - . . . . . . . . |'
              + '1^ - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 5 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h7c', loops: ['amb-l7'], strategy: 'cell', arps: ['amb-a1', 'amb-a2', 'amb-a5', 'amb-a8'], about: 'it speaks only at the end of a chord, and lands on the next one, higher in the chorus',
          verse: '. . . . . . . . . . . . . . . . | . . . . . . . . 2 - - - 5 - - - | 6 - - - - - - - - - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . 2 - - - 5 - - - | 2 - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . .',
          verse2: '. . . . . . . . . . . . . . . . | . . . . 2 - - - 3 - - - 5 - - - | 6 - - - - - - - - - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . 2 - - - 5 - - - | 1^ - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 2 - - - 5 - - - |'
              + '3 - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 5 - - - 3 - - -',
          chorus: '. . . . . . . . . . . . . . . . | . . . . . . . . 2 - - - 5 - - - | 7! - - - - - - - - - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . 2 - - - 5 - - - | 1^! - - - - - - - - - - - - - - - | - - - - - - . . . . . . . . . .',
          last: '. . . . . . . . . . . . . . . . | . . . . . . . . 2 - - - 5 - - - | 2^! - - - - - - - - - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . 2 - - - 5 - - - | 3^! - - - - - - - - - - - - - 2^ - | - - 3^ - - - - - - - - - . . . .',
          again: '. . . . . . . . 2 - - - 4 - - - | 6 - - - - - - - - - - - . . . . | . . . . . . . . 3 - - - 5 - - - | 1^ - - - - - - - - - - - . . . .',
          farewell: '. . . . . . . . 2 - - - 5 - - - | 7 - - - - - - - - - . . . . . .',
          second: '. . . . . . . . . . . . . . . . | . . . . . . . . 2 - - - 5 - - - | 6 - - - - - - - - - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 5 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        // ---- Isus2 | III6 | VImaj7 | v7: hollow, then warm, then dim
        { id: 'amb-h8a', loops: ['amb-l8'], strategy: 'cell', arps: ['amb-a2', 'amb-a3', 'amb-a4', 'amb-a5', 'amb-a6'], about: 'a leap that is held but does not stay, and a fall below where it began; the answer sinks in the verse, and in the chorus stands higher each time',
          verse: '5 - - - - - 1^ - - - - - - - - - | - - 4 - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '5 - - - - - 1^ - - - - - - - - - | - - 4 - - - - - - - - - . . . . | 2 - - - - - - - - - - - - - - - | - - - - - - . . . . . . . . . .',
          verse2: '1^ - - - - - 5 - - - - - - - - - | - - 7 - - - 4 - - - - - - - . . | 3 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 4 - - - - - - - 2 - - - - - - - | - - - - - - - - . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 7 - - - - - - - | 5 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 4 - - - - -',
          chorus: '5 - - - - - 1^! - - - - - - - - - | - - 4 - - - - - - - - - . . . . | 7 - - - - - - - - - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '5 - - - - - 1^! - - - - - - - - - | - - 4 - - - - - - - - - . . . . | 2^ - - - - - - - - - - - - - - - | - - - - - - . . . . . . . . . .',
          last: '5 - - - - - 1^! - - - - - - - - - | - - 4 - - - - - - - - - . . . . | 1^ - - - - - - - - - - - - - - - | - - . . . . . . . . . . . . . . |'
              + '5 - - - - - 1^! - - - - - - - - - | 3^! - - - - - - - - - - - . . . . | 2^ - - - - - 5 - - - - - - - - - | - - - - - - - - . . . . . . . .',
          again: '4 - - - - - 1^ - - - - - - - - - | . . 3 - - - - - - - - - . . . . | 4 - - - - - 1^ - - - - - - - - - | - - - - - - - - . . . . . . . .',
          farewell: '5 - - - - - 1^ - - - - - - - - - | - - 4 - - - - - - - . . . . . .',
          second: '5 - - - - - 1^ - - - - - - - - - | - - 4 - - - - - - - - - . . . . | 7 - - - - - - - - - - - - - - - | 5 - - - - - - - - - . . . . . . |'
              + '3 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 2 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h8b', loops: ['amb-l8'], strategy: 'cell', about: 'the home note, late and high, twice; a low pair answers, and in the chorus climbs, one step further the second time',
          verse: '. . . . . . . . 1^ - - - - - - - | - - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '. . . . . . . . 1^ - - - - - - - | - - - - - - - - - - - - . . . . | . . . . 4 - - - 5 - - - - - - - | - - - - - - - - . . . . . . . .',
          verse2: '. . . . . . . . 1^ - - - - - - - | 2^ - - - 1^ - - - - - - - . . . . | . . . . 4 - - - 7 - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 4 - - - 5 - - - - - - - | - - - - - - - - . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 5 - - - - - - - | 7 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 7 - - - - -',
          chorus: '. . . . . . . . 1^! - - - - - - - | - - - - - - - - - - - - . . . . | . . . . 5 - - - 7 - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . . . . . 1^! - - - - - - - | - - - - - - - - - - - - . . . . | . . . . 5 - - - 7 - - - 2^ - - - | - - - - - - - - . . . . . . . .',
          last: '. . . . . . . . 1^! - - - - - - - | - - - - - - - - - - - - . . . . | . . . . 7 - - - 1^ - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . . . . . 1^! - - - - - - - | - - - - - - - - - - - - . . . . | 4^ - - - - - 2^ - - - - - - - - - | - - - - - - - - . . . . . . . .',
          again: '. . . . . . . . 1^ - - - - - - - | - - - - - - - - - - - - . . . . | . . . . 4 - - - 6 - - - - - - - | - - - - - - - - . . . . . . . .',
          farewell: '. . . . 5 - - - 7 - - - - - - - | - - - - - - - - - - . . . . . .',
          second: '. . . . . . . . 1^ - - - - - - - | - - - - - - - - - - - - . . . . | . . . . 7 - - - 5 - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . 3 - - - - - - - - - - - | - - - - - - - - - - - - . . . . | 5 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h8c', loops: ['amb-l8'], strategy: 'cell', about: 'a chant on three notes that sinks to the home note; in the chorus it is answered from above, and at the last goes up itself',
          verse: '4 - - - 5 - - - - - - - - - - - | - - - - 1 - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '4 - - - 5 - - - - - - - - - - - | - - - - 1 - - - - - - - . . . . | 4 - - - - - - - 2 - - - - - - - | - - - - - - . . . . . . . . . .',
          verse2: '4 - - - 5 - - - - - - - 4 - - - | 1 - - - - - - - - - - - . . . . | 3 - - - - - - - - - - - - - - - | - - . . . . . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 4 - - - - - - - 2 - - - - - - - | - - - - - - . . . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 5 - - - 3 - - - | 2 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 2 - - - - -',
          chorus: '4 - - - 5! - - - - - - - - - - - | - - - - 1 - - - - - - - . . . . | 7 - - - - - - - - - - - - - - - | - - . . . . . . . . . . . . . . |'
              + '4 - - - 5! - - - - - - - - - - - | - - - - 1 - - - - - - - . . . . | 5 - - - - - - - 7 - - - - - - - | - - - - - - . . . . . . . . . .',
          last: '4 - - - 5! - - - - - - - - - - - | - - - - 1 - - - - - - - . . . . | . . . . . . . . 1^ - - - - - - - | - - - - . . . . . . . . . . . . |'
              + '4 - - - 5! - - - - - - - - - - - | 1^! - - - - - - - - - - - . . . . | 2^ - - - - - 7 - - - - - - - - - | - - - - - - . . . . . . . . . .',
          again: '4 - - - 6 - - - - - - - - - - - | - - - - 1 - - - - - - - . . . . | . . . . 4 - - - - - - - - - - - | - - - - - - - - . . . . . . . .',
          farewell: '4 - - - 5 - - - - - - - - - - - | - - - - 3 - - - - - - - . . . .',
          second: '4 - - - 5 - - - - - - - - - - - | - - - - 1 - - - - - - - . . . . | 5 - - - - - - - - - - - . . . . | 4 - - - - - - - - - . . . . . . |'
              + '3 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | 2 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        // ---- Imaj9 | bIIImaj7 | IVmaj9 | bVImaj7: four roots a third or a step apart, and the fifth in all of them
        { id: 'amb-h9a', loops: ['amb-l9'], strategy: 'cell', arps: ['amb-a1', 'amb-a2', 'amb-a3', 'amb-a4', 'amb-a5', 'amb-a7'], about: 'one breath over four bars: a third held until the ear has settled, let down a step, and laid to rest; when it comes back the third itself has gone dark',
          verse: '3^ - - - - - - - - - - - - - - - | - - - - 2^ - - - - - - - - - . . | 7b - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . |'
              + '3^ - - - - - - - - - - - - - - - | - - - - 2^ - - - - - - - - - . . | 3b^ - - - - - - - - - - - - - - - | - - - - 1^ - - - - - - - . . . .',
          verse2: '5 - - - 3^ - - - - - - - - - - - | - - - - 2^ - - - - - - - - - . . | 2^ - - - - - - - 7b - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '5 - - - 3^ - - - - - - - - - - - | - - - - 2^ - - - - - - - - - . . | 1^ - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 4 - - - 2 - - - - - - - |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
          chorus: '3^! - - - - - - - - - - - - - - - | - - - - 2^ - - - - - - - . . . . | 4^ - - - - - 2^ - - - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '3^! - - - - - - - - - - - - - - - | - - - - 2^ - - - - - - - . . . . | 3b^ - - - - - 1^ - - - - - - - - - | - - - - - - . . . . . . . . . .',
          last: '3^! - - - - - - - - - - - - - - - | - - - - 2^ - - - - - - - . . . . | 5^ - - - - - 4^ - - - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '3^! - - - - - - - - - - - - - - - | - - - - 2^ - - - - - - - . . . . | 5^! - - - - - 3b^ - - - - - - - - - | - - - - - - . . . . . . . . . .',
          again: '2^ - - - - - - - - - - - - - - - | - - - - 7 - - - - - - - - - . . | 1^ - - - - - - - - - - - - - - - | - - - - 6 - - - - - - - . . . .',
          farewell: '3b^ - - - - - - - - - - - - - - - | - - - - 2^ - - - - - - - . . . .',
          second: '1^ - - - - - - - - - - - - - - - | - - - - 6 - - - - - - - . . . . | 2^ - - - - - - - - - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '5 - - - - - - - - - - - - - - - | - - - - - - - - - - - - . . . . | 1^ - - - - - - - - - - - - - - - | - - - - - - . . . . . . . . . .' },
        { id: 'amb-h9b', loops: ['amb-l9'], strategy: 'cell', about: 'a small figure, a step down and a leap up, and its answer the other way about, two notes that fall: from another voice at first, then the tune answers itself and the answer goes up',
          verse: '. . . . 6 - 5 - 2^ - - - - - - - | - - - - - - - - - - . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '. . . . 6 - 5 - 2^ - - - - - - - | - - - - - - - - - - . . . . . . | . . . . 1^ - - - 5 - - - - - - - | - - - - - - - - . . . . . . . .',
          verse2: '. . . . 6 - 5 - 2^ - - - - - - - | - - - - 3^ - - - - - - - . . . . | . . . . 7b - - - 4 - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 1^ - - - 5 - - - - - - - | - - - - - - - - . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 7b - - - 4 - - - - - - - | - - - - . . . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
          chorus: '. . . . 6 - 5 - 2^! - - - - - - - | - - - - - - - - . . . . . . . . | . . . . 7b - - - 4^ - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . 6 - 5 - 2^! - - - - - - - | - - - - - - - - . . . . . . . . | . . . . 3b^ - - - - - - - - - - - | - - - - - - . . . . . . . . . .',
          last: '. . . . 6 - 5 - 2^! - - - - - - - | - - - - - - - - . . . . . . . . | . . . . 7b - - - 4^ - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . 6 - 5 - 2^! - - - - - - - | - - - - - - - - . . . . . . . . | . . . . 5^! - - - - - - - - - - - | - - - - - - - - . . . . . . . .',
          again: '. . . . 3^ - 2^ - 7 - - - - - - - | - - - - - - - - . . . . . . . . | . . . . 1^ - - - 6 - - - - - - - | - - - - - - - - . . . . . . . .',
          farewell: '. . . . 4 - 3b - 7b - - - - - - - | - - - - - - - - - - . . . . . .',
          second: '. . . . . . . . 6 - - - - - - - | - - - - - - - - . . . . . . . . | . . . . . . . . 2^ - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . . . . . 5 - - - - - - - | - - - - - - - - . . . . . . . . | . . . . 1^ - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h9c', loops: ['amb-l9'], strategy: 'cell', arps: ['amb-a1', 'amb-a2', 'amb-a3', 'amb-a4', 'amb-a5', 'amb-a6', 'amb-a7'], about: 'it waits, says one low note, breathes, and leaps a sixth; then it comes down by steps; the second leap is an octave',
          verse: '. . . . . . . . . . 3! - - - . . | 1^ - - - - - - - - - - - - - - - | 7b - - - - - - - - - - - - - . . | . . . . . . . . . . . . . . . . |'
              + '. . . . . . . . . . 3! - - - . . | 1^ - - - - - - - - - - - - - - - | 6b - - - - - - - 5 - - - - - - - | - - - - - - - - . . . . . . . .',
          verse2: '. . . . . . . . . . 3! - - - . . | 1^ - - - - - - - - - 2^ - - - - - | 7b - - - - - - - - - - - - - . . | . . . . . . . . . . . . . . . . |'
              + '. . . . . . . . . . 3 - - - . . | 5 - - - - - - - - - 5 - - - . . | 3b^ - - - - - - - - - - - - - - - | - - - - . . . . . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 2 - - - 5 - - - - - - - |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
          chorus: '. . . . . . . . . . 3! - - - . . | 1^! - - - - - - - - - - - - - - - | 7b - - - - - - - 2^ - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . . . . . . . 3! - - - . . | 3^! - - - - - - - - - - - - - - - | 3b^ - - - - - - - 1^ - - - - - - - | - - - - - - - - - - . . . . . .',
          last: '. . . . . . . . . . 3! - - - . . | 1^! - - - - - - - - - - - - - - - | 2^ - - - - - - - 4^ - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . . . . . . . 3! - - - . . | 3^! - - - - - - - - - - - - - - - | 5^! - - - - - - - 3b^ - - - - - - - | - - - - - - - - - - . . . . . .',
          again: '. . . . . . . . . . 5 - - - . . | 2^ - - - - - - - - - - - - - - - | 1^ - - - - - - - - - - - - - - - | - - . . 6 - - - - - - - . . . .',
          farewell: '. . . . . . . . . . 2 - - - . . | 7b - - - - - - - - - - - . . . .',
          second: '. . . . . . . . . . . . . . . . | . . . . . . . . 5 - - - - - - - | 7b - - - - - - - - - - - - - - - | - - - - - - . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | 5 - - - - - - - - - - - - - - - | 1^ - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        // ---- i11 | IV9 | i11 | IIImaj9 VIImaj9, its chorus VIImaj9 | i7 | IIImaj9 | IV6: a breath out, and then a breath in
        { id: 'amb-h10a', loops: ['amb-l10'], strategy: 'cell', about: 'a high note let fall by a fourth and a fourth again; the chorus holds it longer and ends a step above it, and the last time the second fall is a leap up',
          verse: '4^ - - - - - 1^ - - - - - - - - - | 5 - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '4^ - - - - - 1^ - - - - - - - - - | 7 - - - - - - - - - - - . . . . | . . . . . . . . 5 - - - - - - - | - - - - - - . . . . . . . . . .',
          verse2: '4^ - - - - - 1^ - - - - - 7 - - - | 5 - - - - - - - - - - - . . . . | . . . . . . . . 3^ - - - - - - - | 2^ - - - - - - - . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 5 - - - - - - - | 4 - - - - - - - - - . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 4 - - - - - 1 - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 4 - - - - -',
          chorus: '4^! - - - - - - - - - 1^ - - - - - | 5 - - - - - - - - - . . . . . . | . . . . 3^ - - - - - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '4^! - - - - - - - - - 1^ - - - - - | 5 - - - - - - - - - . . . . . . | . . . . . . . . 4^ - - - 5^ - - - | - - - - - - - - - - . . . . . .',
          last: '4^! - - - - - - - - - 1^ - - - - - | 5 - - - - - - - - - . . . . . . | . . . . 1^ - - - - - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '4^! - - - - - - - - - 1^ - - - - - | 5^! - - - - - - - - - - - . . . . | 3^ - - - - - 1^ - - - - - - - - - | - - - - - - - - - - . . . . . .',
          again: '4^ - - - - - 2^ - - - - - - - - - | 6 - - - - - - - - - - - . . . . | . . . . 5 - - - - - 7 - - - - - | 1^ - - - - - - - - - . . . . . .',
          farewell: '4^ - - - - - 1^ - - - - - - - - - | 2^ - - - - - - - - - . . . . . .',
          second: '4^ - - - - - - - - - 1^ - - - - - | 5 - - - - - - - - - - - . . . . | . . . . . . . . 1^ - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '5 - - - - - - - - - - - - - - - | 2^ - - - - - - - - - . . . . . . | 5 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h10b', loops: ['amb-l10'], strategy: 'cell', about: 'a long note, a quick one and a longer one above them; two notes come down to answer. In the chorus it hangs back and stands a fourth higher, and at the last it goes one step past its top',
          verse: '5 - - - - - 7 - 1^ - - - - - - - | - - - - - - - - - - . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '5 - - - - - 7 - 1^ - - - - - - - | - - - - - - - - - - . . . . . . | . . . . . . . . 7 - - - - - - - | 4 - - - - - - - . . . . . . . .',
          verse2: '5 - - - - - 7 - 1^ - - - 3^ - - - | 1^ - - - - - - - - - . . . . . . | . . . . . . . . 5 - - - - - - - | 6 - - - - - - - - - . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 4 - - - - - - - - - - -',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 1^ - - - - - - - - - - - | 6 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 2 - - - - -',
          chorus: '1^ - - - - - - - 2^ - 4^! - - - - - | - - - - - - - - - - . . . . . . | . . . . 3^ - - - - - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '1^ - - - - - - - 2^ - 4^! - - - - - | - - - - - - - - - - . . . . . . | . . . . . . . . 2^ - - - - - - - | 1^ - - - - - - - - - . . . . . .',
          last: '1^ - - - - - - - 2^ - 4^! - - - - - | - - - - - - - - - - . . . . . . | . . . . . . . . 5 - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '1^ - - - - - - - 2^ - 4^ - - - - - | 5^! - - - - - - - - - - - . . . . | . . . . 1^ - - - - - - - - - - - | - - - - - - - - . . . . . . . .',
          again: '2^ - - - - - 1^ - 7 - - - - - - - | 6 - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . 7 - - - - - - - - - - -',
          farewell: '5 - - - - - 6 - 1^ - - - - - - - | - - - - - - - - - - . . . . . .',
          second: '1^ - - - - - - - 2^ - 4^ - - - - - | - - - - - - - - - - . . . . . . | . . . . . . . . 1^ - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '4 - - - - - - - - - - - - - - - | 2^ - - - - - - - - - . . . . . . | 5 - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h10c', loops: ['amb-l10'], strategy: 'cell', about: 'a note that dips a step, comes back, and leaps; in the chorus each leap is wider than the one before, a third, a fourth, and at the last a fifth',
          verse: '1^ - - - 7 - 1^ - - - - - - - - - | 4^ - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '1^ - - - 7 - 1^ - - - - - - - - - | 5 - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
          verse2: '1^ - - - 7 - 1^ - - - - - 3^ - - - | 4^ - - - - - - - - - - - . . . . | . . . . . . . . 3^ - - - - - - - | 2^ - - - - - - - . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 5 - - - - - - - | - - - - - - - - . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 5 - - - - - - - | 2 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 7 - - - - - - - | 4 - - - - - - - - - . . . . . .',
          chorus: '. . . . 2^ - - - - - 1^ - 2^ - - - | 4^! - - - - - - - - - - - . . . . | . . . . . . . . 3^ - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . 2^ - - - - - 1^ - 2^ - - - | 5^! - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | . . . . . . . . . . . . . . . .',
          last: '. . . . 2^ - - - - - 1^ - 2^ - - - | 5^! - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . |'
              + '. . . . 2^ - - - - - 1^ - 2^ - - - | 6^! - - - - - - - - - - - - - - - | 5^ - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .',
          again: '7 - - - 6 - 7 - - - - - - - - - | 2^ - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . 1^ - - - - - - - - - - -',
          farewell: '1^ - - - 6 - 1^ - - - - - - - - - | - - - - - - - - - - . . . . . .',
          second: '. . . . 2^ - - - - - 1^ - 2^ - - - | 3^ - - - - - - - - - - - . . . . | . . . . 1^ - - - - - - - - - - - | - - - - - - - - . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | 4^ - - - - - - - - - . . . . . . | 3^ - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h11a', loops: ['amb-l11'], strategy: 'cell', about: 'a third climbed and a wide leap out of it, to a note that floats; one low note answers in the verse, a high one in the chorus, and at the last it reaches the top and comes down a fifth',
          verse: '5 - - - 7 - - - 4^ - - - - - - - | - - - - - - - - . . . . . . . . | . . . . . . . . 1^ - - - - - - - | - - - - - - . . . . . . . . . . |'
                + '5 - - - 7 - - - 4^ - - - - - - - | - - - - - - - - . . . . . . . . | . . . . . . . . 2^ - - - - - - - | - - - - - - - - . . . . . . . .',
          verse2: '5 - - - 7 - - - 4^ - - - - - 5^ - | 4^ - - - - - - - . . . . . . . . | . . . . 3^ - - - - - - - - - - - | 1^ - - - - - - - . . . . . . . . |'
                 + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 6 - - - - - - - | 7 - - - - - - - - - . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . 7 - - - - - | - - - - . . . . . . . . . . . . | . . . . . . . . 5 - - - - - - - |'
               + '. . . . . . . . . . . . . . . . | . . . . . . . . 6 - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . 4 - - - - -',
          chorus: '5 - - - - - 7 - 5^! - - - - - - - | - - - - - - - - . . . . . . . . | . . . . . . . . 3^ - - - - - - - | - - - - - - - - . . . . . . . . |'
                 + '5 - - - - - 7 - 5^! - - - - - - - | - - - - - - - - . . . . . . . . | . . . . 6^! - - - - - - - - - - - | 4^ - - - - - - - - - . . . . . .',
          last: '5 - - - - - 7 - 5^! - - - - - - - | - - - - - - - - . . . . . . . . | . . . . . . . . 4^ - - - - - - - | - - - - - - - - . . . . . . . . |'
               + '5 - - - - - 7 - 5^! - - - - - - - | - - - - - - - - . . . . . . . . | . . . . 7^! - - - - - - - - - - - | 4^ - - - - - - - - - . . . . . .',
          again: '6 - - - 7 - - - 4^ - - - - - - - | - - - - - - - - . . . . . . . . | . . . . 2^ - - - - - - - - - - - | 1^ - - - - - - - - - . . . . . .',
          farewell: '5 - - - 7 - - - 3^ - - - - - - - | - - - - - - - - - - . . . . . .',
          second: '5 - - - - - 7 - 5^ - - - - - - - | - - - - - - - - . . . . . . . . | . . . . . . . . 7 - - - - - - - | - - - - - - - - . . . . . . . . |'
                 + '3^ - - - - - - - - - - - - - - - | 1^ - - - - - - - . . . . . . . . | 2^ - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . .' },
        { id: 'amb-h11b', loops: ['amb-l11'], strategy: 'cell', about: 'two fourths, one set on the other, and the top one left hanging: slow in the verse, over the bar line; quick in the chorus, where the answer goes on up',
          verse: '. . . . 5 - - - - - - - 1^ - - - | 4^ - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 3^ - - - - - - - |'
                + '. . . . 5 - - - - - - - 1^ - - - | 4^ - - - - - - - - - - - . . . . | . . . . . . . . 2^ - - - - - - - | - - - - - - - - . . . . . . . .',
          verse2: '. . . . 5 - - - - - - - 1^ - - - | 4^ - - - - - - - 3^ - - - - - - - | . . . . . . . . 1^ - - - - - - - | - - - - - - - - . . . . . . . . |'
                 + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 2^ - - - - - - - - - - - | 7 - - - - - - - . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 7 - - - 5 - - - - - - - | - - - - . . . . . . . . . . . . |'
               + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . 6 - - - - -',
          chorus: '. . . . 5 - 1^ - 4^! - - - - - - - | - - - - - - - - . . . . . . . . | . . . . . . . . 5^ - - - - - - - | - - - - - - - - . . . . . . . . |'
                 + '. . . . 5 - 1^ - 4^! - - - - - - - | - - - - - - - - . . . . . . . . | . . . . 6^! - - - - - - - - - - - | 2^ - - - - - - - - - . . . . . .',
          last: '. . . . 5 - 1^ - 4^! - - - - - - - | - - - - - - - - . . . . . . . . | . . . . . . . . 5^ - - - - - - - | - - - - - - - - . . . . . . . . |'
               + '. . . . 5 - 1^ - 4^! - - - - - - - | - - - - - - - - . . . . . . . . | . . . . 2^ - - - 5^! - - - - - - - | - - - - - - - - - - . . . . . .',
          again: '. . . . 2^ - 4^ - 6^ - - - - - - - | - - - - - - - - . . . . . . . . | . . . . . . . . 5^ - - - - - - - | 4^ - - - - - - - - - . . . . . .',
          farewell: '. . . . 5 - 1^ - 3^ - - - - - - - | - - - - - - - - - - . . . . . .',
          second: '. . . . 5 - 1^ - 4^ - - - - - - - | - - - - - - - - . . . . . . . . | . . . . 7 - - - - - - - - - - - | - - - - - - - - . . . . . . . . |'
                 + '7 - - - - - - - - - - - - - - - | 1^ - - - - - - - . . . . . . . . | 7 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . .' },
        { id: 'amb-h11c', loops: ['amb-l11'], strategy: 'cell', about: 'a cradle: down a fourth and back, and one step out of it; the chorus rocks a third, higher and slower, and the last one rocks itself still',
          verse: '3^ - - - - - 7 - - - - - 3^ - - - | 4^ - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 5 - - - - - - - |'
                + '3^ - - - - - 7 - - - - - 3^ - - - | 1^ - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
          verse2: '3^ - - - - - 7 - - - - - 3^ - - - | 4^ - - - - - - - - - - - . . . . | . . . . . . . . 3^ - - - - - - - | 1^ - - - - - - - . . . . . . . . |'
                 + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 4^ - - - - - - - | 2^ - - - - - - - . . . . . . . .',
          echo: '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 7 - - - - - - - - - - - | - - - - . . . . . . . . . . . . |'
               + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 2 - - - - - 4 - - - - - | 6 - - - - - - - - - . . . . . .',
          chorus: '5^! - - - 3^ - - - - - 5^ - - - - - | - - - - - - - - . . . . . . . . | . . . . . . . . 4^ - - - - - - - | - - - - - - - - . . . . . . . . |'
                 + '5^! - - - 3^ - - - - - 5^ - - - - - | - - - - - - - - . . . . . . . . | . . . . 6^ - - - - - - - - - - - | 4^ - - - - - - - - - . . . . . .',
          last: '5^! - - - 3^ - - - - - 5^ - - - - - | - - - - - - - - . . . . . . . . | . . . . . . . . 7 - - - - - - - | - - - - - - - - . . . . . . . . |'
               + '5^! - - - 3^ - - - - - 5^ - - - - - | - - - - - - - - . . . . . . . . | . . . . 4^! - - - - - - - - - - - | 2^ - - - - - - - - - . . . . . .',
          again: '4^ - - - - - 2^ - - - - - 4^ - - - | 6^ - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . 5^ - - - - - - - - - - -',
          farewell: '3^ - - - - - 7 - - - - - 3^ - - - | 1^ - - - - - - - - - . . . . . .',
          second: '1^ - - - - - - - - - - - - - - - | - - - - - - - - . . . . . . . . | . . . . 5 - - - - - - - - - - - | - - - - - - - - . . . . . . . . |'
                 + '7 - - - - - - - - - - - - - - - | 1^ - - - - - - - . . . . . . . . | 7 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . .' },
    ],

    // (most songs have no drums but one soft cymbal as the peak turns. The rest have a low pulse or a grain of shaker too, at the peak alone)
    // (a low pulse or a grain of shaker near the peak; and in some songs one soft cymbal, as the peak opens, halfway through it, or as it lets go. near: it begins before the peak, far apart; leave: it
    // goes on under the release, and stops)
    // (the clock in the room, overnight 22: clicks far apart, in half to two thirds of the bars, never a backbeat. row: under the verses; peak: under the choruses)
    pulses: [
        // steps on two and four, one of them often missing
        { id: 'amb-u1', row: '....o.......o...|............o...|....o.......o.o.|................', peak: '....x.......o...|........o...o...|....x.......o.o.|............o...' },
        // one and four, every other bar; under a chorus three as well
        { id: 'amb-u2', row: 'o...........o...|................|o...........o...|................', peak: 'x.......o...o...|........o.......|x.......o...o...|................' },
        // two close together, and a long way to the next two
        { id: 'amb-u3', row: '........o.......|........o.......|........o.......|........o...o...', peak: '........x.......|........x...o...|........x.......|....o...x.......' },
        // two that lead into the bar, and an answer on its two and four
        { id: 'amb-u4', row: '............o...|....o.......o...|............o...|....o.......o...', peak: '....o.......x.o.|....o.......o...|............x.o.|....o.......o...' },
        // one and three, every other bar
        { id: 'amb-u5', row: 'o.......o.......|o...............|o.......o.......|o...............', peak: 'x.......o.......|x.......o...o...|x.......o.......|x.......o...o...' },
    ],
    pockets: [
        { id: 'amb-p1', feel: ['dawn', 'deep', 'glass', 'night'], intro: {}, verse: {}, chorus: {}, fill: {}, break: {},
          lift:   { perc: 'o...............|................|................|................|................|................|................|................' } },
        // a heartbeat, one a chord and then one a bar; the cymbal as the peak opens
        { id: 'amb-p2', feel: ['deep', 'night'], intro: {}, verse: {}, fill: {}, break: {},
          chorus: { kick: 'x...............|........o.......|x...............|................|x...............|........o.......|x...............|........o...o...', perc: 'o...............|................|................|................|................|................|................|................' },
          near:   { kick: '................|................|x...............|........o.......' },
          lift:   { kick: 'x.........o.....|o...............|x.........o.....|o.......o.......', perc: 'x...............|................|................|................|................|................|................|................' },
          leave:  { kick: 'x...............|................|o...............|................' } },
        // a grain of shaker on the late beats, in threes against the chords
        { id: 'amb-p3', feel: ['dawn', 'glass'], intro: {}, verse: {}, fill: {}, break: {},
          chorus: { hat: '........o.......|....o.......o...|........o.......' },
          near:   { hat: '................|........o.......|................|....o.......o...' },
          lift:   { hat: '....o...x...o...|....o.......x...|....o...x.....o.' },
          leave:  { hat: '........o.......|............o...|................|........o.......' } },
        // both, very far apart
        { id: 'amb-p4', feel: ['night', 'glass', 'deep', 'dawn'], intro: {}, verse: {}, fill: {}, break: {},
          chorus: { kick: 'x...............|................|x...............|..........o.....', hat: '............o...|........o.......|............o...|................' },
          near:   { hat: '................|............o...|................|........o...o...' },
          lift:   { kick: 'x...............|........o.......|x...............|o.......o.......', hat: '....o.......o...|........x...o...' },
          leave:  { perc: 'o...............|................|................|................|................|................|................|................', kick: 'x...............|................|................|................' } },
        // two low steps, close together, and a long way to the next two
        { id: 'amb-p5', feel: ['deep', 'dawn', 'night'], intro: {}, verse: {}, fill: {}, break: {},
          chorus: { kick: 'x.....o.........|................|x.....o.........|............o...' },
          near:   { kick: '................|................|................|x.....o.........' },
          lift:   { kick: 'x.....o.........|........o.......|x.....o.........|........o.....o.', hat: '............o...|................' },
          leave:  { kick: 'x.....o.........|................|o...............|................' } },
        // the shaker turns slowly, a beat later each bar, over a pulse on every second chord
        { id: 'amb-p6', feel: ['glass', 'night', 'dawn'], intro: {}, verse: {}, fill: {}, break: {},
          chorus: { hat: '....o...........|........o.......|............o...|................' },
          near:   { hat: '....o...........|................|............o...|................', kick: '................|................|................|........o.......' },
          lift:   { kick: 'x...............|................|................|................', hat: '....x.......o...|........x.......|....o.......x...|........o.....o.', perc: '................|................|................|................|o...............|................|................|................' },
          leave:  { hat: '....o...........|................|............o...|................' } },
    ],

    basses: [
        // (a line of eight bars says a thing twice and the second time ends elsewhere: under a held chord the bass turns it over)
        // the root, and in the second bar the fifth under the same chord; the third time it is the third, and the chord turns over
        { id: 'amb-b1', feel: ['dawn', 'night'], stride: ambientStroll,
          verse: '1 - - - - - - - - - - - - - . . | . . . . . . . . 5~ - - - - - - . | 1 - - - - - - - - - - - - - . . | . . . . . . . . . . . . . . . . |'
              + '1 - - - - - - - - - - - - - . . | . . . . . . . . 3~ - - - - - - . | 1 - - - - - - - - - - - - - . . | 5~ - - - - - - - - - - - . . . .',
          chorus: '1! - - - - - - - - - - - - - . . | 5 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - - - . . | 3 - - - - - - - 5 - - - - - - - |'
              + '1! - - - - - - - - - - - - - . . | 5 - - - - - - - - - - - - - - - | 1 - - - - - - - 3 - - - - - - - | 5 - - - - - - - - - - - - - - .',
          lift: '1! - - - - - - - - - 5 - - - - - | 3 - - - - - - - 5 - - - - - - . | 1! - - - - - - - - - - - - - . . | 5 - - - - - - - 3 - - - - - - .',
          two: '. . . . . . . . 1 - - - - - - - | 1 - - - - - - - - - - - . . . . | . . . . . . . . 1 - - - - - - - | 3 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . 1 - - - - - - - | 5 - - - - - - - - - - - . . . . | . . . . . . . . 1 - - - - - - - | 3 - - - - - - - 5 - - - - - - -',
          near: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3~ - - - | 1 - - - - - - - 5 - - - - - - - | 3 - - - - - - - 5 - - - - - - -',
          leave: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - . . . . | 1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . |'
              + '1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        // a floor: one long note, breathed again; under every second chord it opens late
        { id: 'amb-b2', feel: ['deep', 'night'], stride: ambientStroll,
          verse: '1 - - - - - - - - - - - - - - - | 1~ - - - - - - - - - - - . . . . | 1 - - - - - - - - - - - - - - - | . . . . . . . . 5~ - - - - - - . |'
              + '1 - - - - - - - - - - - - - - - | 3~ - - - - - - - - - - - . . . . | 1 - - - - - - - - - - - - - - - | 1~ - - - - - - - - - - - . . . .',
          chorus: '1! - - - - - - - - - - - - - - - | 1 - - - - - - - 5 - - - - - - . | 1! - - - - - - - - - - - - - - - | 3 - - - - - - - 5 - - - - - - .',
          lift: '1! - - - - - - - - - 5 - - - - - | 1 - - - - - - - 3 - - - - - - . | 1! - - - - - - - - - 3 - - - - - | 5 - - - - - - - - - - - - - - .',
          two: '1 - - - - - - - - - - - - - - - | 5 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - - - - - | 3 - - - - - - - - - - - - - - - |'
              + '1 - - - - - - - - - - - - - - - | 5 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - - - - - | 3 - - - - - - - 5 - - - - - - -',
          near: '1 - - - - - - - - - - - - - - - | 5~ - - - - - - - - - - - . . . . | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - . . . . . . . .',
          leave: '1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . | 1 - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . |'
              + '1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        // every second chord opens to its fifth halfway, and once in eight bars the first does, to its third
        { id: 'amb-b3', feel: ['glass', 'dawn'], stride: ambientStroll,
          verse: '1 - - - - - - - - - - - - - - . | . . . . . . . . . . . . . . . . | 1 - - - - - - - 5~ - - - - - . . | . . . . . . . . . . . . . . . . |'
              + '1 - - - - - - - - - - - - - - . | 3~ - - - - - - - - - - - . . . . | 1 - - - - - - - 5~ - - - - - . . | . . . . . . . . . . . . . . . .',
          chorus: '1! - - - - - - - - - - - - - - - | 1 - - - - - - - . . . . . . . . | 1 - - - - - - - - - - - - - - . | 5 - - - - - - - - - - - . . . . |'
              + '1! - - - - - - - - - - - - - - - | 3 - - - - - - - - - - - . . . . | 1 - - - - - - - - - - - - - - . | 5 - - - - - - - 3 - - - - - - .',
          lift: '1! - - - - - - - - - - - - - - - | 3 - - - - - - - 5 - - - - - - . | 1! - - - - - - - - - - - - - - . | 5 - - - - - - - 3 - - - - - - .',
          two: '1 - - - - - - - - - - - . . . . | 5 - - - - - - - - - - - . . . . | 1 - - - - - - - - - - - . . . . | 3 - - - - - - - - - - - . . . . |'
              + '1 - - - - - - - - - - - . . . . | 5 - - - - - - - - - - - . . . . | 1 - - - - - - - - - - - . . . . | 3 - - - - - - - 1 - - - - - - -',
          near: '1 - - - - - - - - - - - - - - - | 3~ - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - 1 - - -',
          leave: '1 - - - - - - - - - - - - - - - | 3~ - - - - - - - - - - - . . . . | 1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . |'
              + '1 - - - - - - - - - - - - - - - | 1~ - - - - - - - . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        // under every second chord it goes to the fifth first and comes home late
        { id: 'amb-b4', feel: ['deep', 'glass'], stride: ambientStroll,
          verse: '1 - - - - - - - - - - - - - - . | . . . . . . . . . . . . . . . . | 1 - - - - - - - - - - - - - - . | 5~ - - - - - - - - - - - . . . . |'
              + '1 - - - - - - - - - - - - - - . | 5~ - - - - - - - . . . . . . . . | 1 - - - - - - - - - - - - - - . | 3~ - - - - - - - 1~ - - - - - - .',
          chorus: '1! - - - - - - - - - - - - - - . | 5 - - - - - - - - - - - . . . . | 1 - - - - - - - - - - - - - - . | 3 - - - - - - - 1 - - - - - - .',
          lift: '1! - - - - - - - - - - - 3 - - - | 5 - - - - - - - - - - - . . . . | 1! - - - - - - - - - - - 5 - - - | 3 - - - - - - - 1 - - - - - - .',
          two: '1 - - - - - - - - - - - 3 - - - | 5 - - - - - - - - - - - . . . . | 1 - - - - - - - - - - - - - - - | 3 - - - - - - - 1 - - - - - - - |'
              + '1 - - - - - - - - - - - 5 - - - | 3 - - - - - - - - - - - . . . . | 1 - - - - - - - - - - - - - - - | 5 - - - - - - - 1 - - - - - - -',
          near: '1 - - - - - - - - - - - - - - - | 5~ - - - - - - - - - - - . . . . | 1 - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . .',
          leave: '1 - - - - - - - - - - - - - - - | 5~ - - - - - - - . . . . . . . . | 1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . |'
              + '1 - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        // a slow heartbeat, whose second beat moves under the chord
        { id: 'amb-b5', feel: ['dawn', 'glass', 'night'], stride: ambientStroll,
          verse: '1 - - - - - - - - - . . . . . . | 1~ - - - - - - - - - . . . . . . | 1 - - - - - - - - - . . . . . . | 5~ - - - - - - - - - . . . . . . |'
              + '1 - - - - - - - - - . . . . . . | 3~ - - - - - - - - - . . . . . . | 1 - - - - - - - - - . . . . . . | 3~ - - - - - . . 5~ - - - - - . .',
          chorus: '1! - - - - - - - - - . . . . . . | 1 - - - - - . . 5 - - - - - . . | 1! - - - - - - - - - . . . . . . | 3 - - - - - . . 5 - - - - - . .',
          lift: '1! - - - - - . . 5~ - - - - - . . | 3 - - - - - - - - - . . . . . . | 1! - - - - - . . 3~ - - - - - . . | 5 - - - - - - - - - . . . . . .',
          two: '1 - - - - - . . 5~ - - - - - . . | 1 - - - - - - - - - . . . . . . | 1 - - - - - . . 3~ - - - - - . . | 1 - - - - - - - - - . . . . . . |'
              + '1 - - - - - . . 5~ - - - - - . . | 3 - - - - - - - - - . . . . . . | 1 - - - - - . . 3~ - - - - - . . | 5 - - - - - - - - - . . . . . .',
          near: '1 - - - - - - - - - . . . . . . | 1 - - - - - . . 5~ - - - - - - - | 1 - - - - - - - - - . . . . . . | 3 - - - - - . . 5 - - - - - - -',
          leave: '1 - - - - - - - - - . . . . . . | 1~ - - - - - - - - - . . . . . . | 1 - - - - - - - - - . . . . . . | . . . . . . . . . . . . . . . . |'
              + '1 - - - - - - - - - . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        // it answers the chord from behind
        { id: 'amb-b6', feel: ['deep', 'night'], stride: ambientStroll,
          verse: '. . . . 1 - - - - - - - - - - . | 1~ - - - - - - - . . . . . . . . | . . . . 1 - - - - - - - - - - . | 5~ - - - - - - - - - . . . . . . |'
              + '. . . . 1 - - - - - - - - - - . | 3~ - - - - - - - - - . . . . . . | . . . . 1 - - - - - - - - - - . | . . . . 5~ - - - - - - - . . . .',
          chorus: '. . . . 1! - - - - - - - - - - . | 5 - - - - - . . 1 - - - - - - . | . . . . 1! - - - - - - - - - - . | 3 - - - - - . . 5 - - - - - - .',
          lift: '1! - - - - - - - - - - - - - - . | 5 - - - - - - - 1 - - - - - - . | 1! - - - - - - - - - - - - - - . | 3 - - - - - - - 5 - - - - - - .',
          two: '1 - - - - - - - - - - - - - - - | 5 - - - - - - - 1 - - - - - - - | 1 - - - - - - - - - - - - - - - | 3 - - - - - - - - - - - . . . . |'
              + '1 - - - - - - - - - - - - - - - | 5 - - - - - - - 1 - - - - - - - | 1 - - - - - - - - - - - - - - - | 3 - - - - - - - 5 - - - - - - -',
          near: '. . . . 1 - - - - - - - - - - - | 5 - - - - - - - - - - - . . . . | . . . . 1 - - - - - - - - - - - | 3 - - - - - - - 1 - - - - - - -',
          leave: '. . . . 1 - - - - - - - - - - - | 1~ - - - - - - - . . . . . . . . | . . . . 1 - - - - - - - - - - - | . . . . . . . . . . . . . . . . |'
              + '1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        // THE WALKS, one written over each loop: a long root, and in every second bar a soft step on the last beat that leads to the next one
        { id: 'amb-w1', feel: ['l1'], walk: true, weight: 2, stride: ambientStride, // the thirds and seconds lead up: E to F, G to A, then up by a semitone and home by a step
          verse: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 2~ - - - |'
              + '1 - - - - - - - - - - - - - - - | 3~ - - - - - - - - - - - 1~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3~ - - -',
          chorus: '1! - - - - - - - - - - - - - - - | 5 - - - - - - - 1 - - - 3 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 2 - - - |'
              + '1! - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - 1 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3 - - -',
          two: '1 - - - - - - - 5 - - - - - - - | 3 - - - - - - - - - - - 3~ - - - | 1 - - - - - - - 3 - - - - - - - | 5 - - - - - - - 2 - - - - - - - |'
              + '1 - - - - - - - 5 - - - - - - - | 3 - - - - - - - - - - - 1 - - - | 1 - - - - - - - 5 - - - - - - - | 1 - - - - - - - 3 - - - - - - -',
          near: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - 5 - - - 1 - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - 3 - - - 5 - - - 1 - - -',
          lift: '1! - - - - - - - - - 5 - - - - - | 3 - - - - - - - - - - - 1 - - - | 1! - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - 1 - - -',
          leave: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 1~ - - - | 1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . |'
              + '1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        { id: 'amb-w2', feel: ['l2'], walk: true, weight: 2, stride: ambientStride, // up by a step to the bright chord, from above to the sixth, and a semitone down the stairs
          verse: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3~ - - - |'
              + '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 6~ - - -',
          chorus: '1! - - - - - - - - - - - - - - - | 5 - - - - - - - 1 - - - 3 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3 - - - |'
              + '1! - - - - - - - - - - - - - - - | 3 - - - - - - - 1 - - - 5 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 6 - - -',
          two: '1 - - - - - - - 5 - - - - - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 3 - - - - - - - | 5 - - - - - - - 3 - - - - - - - |'
              + '1 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 5 - - - - - - - | 1 - - - - - - - 5 - - - - - - - | 3 - - - - - - - 6 - - - - - - -',
          near: '1 - - - - - - - - - - - - - - - | 3 - - - - - - - - - - - 1 - - - | 1 - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - 1 - - -',
          lift: '1! - - - - - - - - - - - - - - - | 3 - - - - - - - 5 - - - 1 - - - | 1! - - - - - - - - - 5 - - - - - | 3 - - - - - - - 5 - - - 1 - - -',
          leave: '1 - - - - - - - - - - - - - - - | 3~ - - - - - - - - - - - 1~ - - - | 1 - - - - - - - - - - - - - - - | 1~ - - - - - - - . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        { id: 'amb-w3', feel: ['l3'], walk: true, weight: 2, stride: ambientStride, // a fall by steps through the open chords, and up from the fifth home
          verse: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 6~ - - - |'
              + '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5~ - - -',
          chorus: '1! - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - 1 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 6 - - - |'
              + '1! - - - - - - - - - - - - - - - | 5 - - - - - - - 1 - - - 3 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5 - - -',
          two: '1 - - - - - - - 5 - - - - - - - | 3 - - - - - - - - - - - 1~ - - - | 1 - - - - - - - 3 - - - - - - - | 5 - - - - - - - 6 - - - - - - - |'
              + '1 - - - - - - - 5 - - - - - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 5 - - - - - - -',
          near: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - 5 - - - 1 - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - 3 - - - 5 - - - 1 - - -',
          lift: '1! - - - - - - - - - 5 - - - - - | 3 - - - - - - - - - - - 1 - - - | 1! - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - 1 - - -',
          leave: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 1~ - - - | 1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . |'
              + '1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        { id: 'amb-w4', feel: ['l4'], walk: true, weight: 2, stride: ambientStride, // low steps in the dark: up a tone, down a tone, down a semitone
          verse: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 4~ - - - |'
              + '1 - - - - - - - - - - - - - - - | 3~ - - - - - - - - - - - 1~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5~ - - -',
          chorus: '1! - - - - - - - - - - - - - - - | 5 - - - - - - - 1 - - - 3 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 4 - - - |'
              + '1! - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - 1 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5 - - -',
          two: '1 - - - - - - - 5 - - - - - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 4 - - - - - - - |'
              + '1 - - - - - - - 5 - - - - - - - | 3 - - - - - - - 1 - - - - - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 5 - - - - - - -',
          near: '1 - - - - - - - - - - - - - - - | 3 - - - - - - - - - - - 1 - - - | 1 - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - 1 - - -',
          lift: '1! - - - - - - - - - - - - - - - | 3 - - - - - - - 5 - - - 1 - - - | 1! - - - - - - - - - 5 - - - - - | 3 - - - - - - - 5 - - - 1 - - -',
          leave: '1 - - - - - - - - - - - - - - - | 3~ - - - - - - - - - - - 1~ - - - | 1 - - - - - - - - - - - - - - - | 1~ - - - - - - - . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        { id: 'amb-w5', feel: ['l5'], walk: true, weight: 2, stride: ambientStride, // it comes down to each root by a step and turns up at the end
          verse: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 6~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3~ - - - |'
              + '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 4~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5~ - - -',
          chorus: '1! - - - - - - - - - - - - - - - | 3 - - - - - - - 5 - - - 6 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3 - - - |'
              + '1! - - - - - - - - - - - - - - - | 5 - - - - - - - 1 - - - 4 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5 - - -',
          two: '1 - - - - - - - 5 - - - - - - - | 3 - - - - - - - 6 - - - - - - - | 1 - - - - - - - 5 - - - - - - - | 1 - - - - - - - 3 - - - - - - - |'
              + '1 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 4 - - - - - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 5 - - - - - - -',
          near: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - 5 - - - 1 - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - 3 - - - 5 - - - 1 - - -',
          lift: '1! - - - - - - - - - 5 - - - - - | 3 - - - - - - - - - - - 1 - - - | 1! - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - 1 - - -',
          leave: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 1~ - - - | 1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . |'
              + '1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        { id: 'amb-w6', feel: ['l6'], walk: true, weight: 2, stride: ambientStride, // one floor under two chords, which steps down when the second lets go
          verse: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 6~ - - - |'
              + '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5~ - - -',
          chorus: '1! - - - - - - - - - - - - - - - | 3 - - - - - - - 5 - - - - - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 6 - - - |'
              + '1! - - - - - - - - - - - - - - - | 3 - - - - - - - 1 - - - 5 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5 - - -',
          two: '1 - - - - - - - 5 - - - - - - - | 3 - - - - - - - 1 - - - - - - - | 1 - - - - - - - 5 - - - - - - - | 3 - - - - - - - 6 - - - - - - - |'
              + '1 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 5 - - - - - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 5 - - - - - - -',
          near: '1 - - - - - - - - - - - - - - - | 3 - - - - - - - - - - - 1 - - - | 1 - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - 1 - - -',
          lift: '1! - - - - - - - - - - - - - - - | 3 - - - - - - - 5 - - - 1 - - - | 1! - - - - - - - - - 5 - - - - - | 3 - - - - - - - 5 - - - 1 - - -',
          leave: '1 - - - - - - - - - - - - - - - | 3~ - - - - - - - - - - - 1~ - - - | 1 - - - - - - - - - - - - - - - | 1~ - - - - - - - . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        { id: 'amb-w7', feel: ['l7'], walk: true, weight: 2, stride: ambientStride, // an arch in the floor too: up a tone, up a fourth by the third, down a semitone, home by the step under it
          verse: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 2~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3~ - - - |'
              + '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 6~ - - -',
          chorus: '1! - - - - - - - - - - - - - - - | 5 - - - - - - - 1 - - - 2 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3 - - - |'
              + '1! - - - - - - - - - - - - - - - | 3 - - - - - - - 1 - - - 5 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 6 - - -',
          two: '1 - - - - - - - 5 - - - - - - - | 3 - - - - - - - 2 - - - - - - - | 1 - - - - - - - 5 - - - - - - - | 1 - - - - - - - 3 - - - - - - - |'
              + '1 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 5 - - - - - - - | 1 - - - - - - - 5 - - - - - - - | 3 - - - - - - - 6 - - - - - - -',
          near: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - 5 - - - 1 - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - 3 - - - 5 - - - 1 - - -',
          lift: '1! - - - - - - - - - 5 - - - - - | 3 - - - - - - - - - - - 1 - - - | 1! - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - 1 - - -',
          leave: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 1~ - - - | 1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . |'
              + '1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        { id: 'amb-w8', feel: ['l8'], walk: true, weight: 2, stride: ambientStride, // the hollow chord leans down to the warm one, that one up by a semitone, and down again
          verse: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3~ - - - |'
              + '1 - - - - - - - - - - - - - - - | 3~ - - - - - - - - - - - 1~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5~ - - -',
          chorus: '1! - - - - - - - - - - - - - - - | 5 - - - - - - - 1 - - - 3 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3 - - - |'
              + '1! - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - 1 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5 - - -',
          two: '1 - - - - - - - 5 - - - - - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 5 - - - - - - - | 1 - - - - - - - 3 - - - - - - - |'
              + '1 - - - - - - - 3 - - - - - - - | 5 - - - - - - - 1 - - - - - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 5 - - - - - - -',
          near: '1 - - - - - - - - - - - - - - - | 3 - - - - - - - - - - - 1 - - - | 1 - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - 1 - - -',
          lift: '1! - - - - - - - - - - - - - - - | 3 - - - - - - - 5 - - - 1 - - - | 1! - - - - - - - - - 5 - - - - - | 3 - - - - - - - 5 - - - 1 - - -',
          leave: '1 - - - - - - - - - - - - - - - | 3~ - - - - - - - - - - - 1~ - - - | 1 - - - - - - - - - - - - - - - | 1~ - - - - - - - . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        { id: 'amb-w9', feel: ['l9'], walk: true, weight: 2, stride: ambientStride, // a semitone down to the borrowed chord, a step down to the fourth, a semitone down again, and home from the step above the root
          verse: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3~ - - - |'
              + '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 2~ - - -',
          chorus: '1! - - - - - - - - - - - - - - - | 5 - - - - - - - 1 - - - 3 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3 - - - |'
              + '1! - - - - - - - - - - - - - - - | 5 - - - - - - - 1 - - - 3 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 2 - - -',
          two: '1 - - - - - - - 5 - - - - - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 5 - - - - - - - | 1 - - - - - - - 3 - - - - - - - |'
              + '1 - - - - - - - 3 - - - - - - - | 5 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 5 - - - - - - - | 3 - - - - - - - 2 - - - - - - -',
          near: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - 5 - - - 1 - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - 3 - - - 5 - - - 1 - - -',
          lift: '1! - - - - - - - - - 5 - - - - - | 3 - - - - - - - - - - - 1 - - - | 1! - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - 1 - - -',
          leave: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 1~ - - - | 1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . |'
              + '1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        { id: 'amb-w10', feel: ['l10'], walk: true, weight: 2, stride: ambientStride, // from the step above to the fourth and to the root again, then to the third, the seventh and home, each from the step above
          verse: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 6~ - - - |'
              + '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 4~ - - - | 1 - - - - - - - - - - - 6~ - - - | 1 - - - - - - - - - - - 3~ - - -',
          chorus: '1! - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - - - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - 5 - - - 4 - - - |'
              + '1! - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - - - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - 5 - - - - - - -',
          two: '1 - - - - - - - 5 - - - - - - - | 1 - - - - - - - 5 - - - - - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 6 - - - - - - - |'
              + '1 - - - - - - - 5 - - - - - - - | 5 - - - - - - - 4 - - - - - - - | 1 - - - - - - - 6 - - - - - - - | 1 - - - - - - - 3 - - - - - - -',
          near: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - 5 - - - 1 - - - | 1 - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - 1 - - -',
          lift: '1! - - - - - - - - - - - - - - - | 3 - - - - - - - 5 - - - 1 - - - | 1! - - - - - - - - - 5 - - - - - | 3 - - - - - - - - - - - 1 - - -',
          leave: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5~ - - - | 1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . |'
              + '1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
        { id: 'amb-w11', feel: ['l11'], walk: true, weight: 2, stride: ambientStride, // down a third to home, up by steps through the third to the fourth and again to the seventh, and round to the start from the step above it
          verse: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3~ - - - |'
              + '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3~ - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5~ - - -',
          chorus: '1! - - - - - - - - - - - - - - - | 3 - - - - - - - 1 - - - 5 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 3 - - - |'
              + '1! - - - - - - - - - - - - - - - | 5 - - - - - - - 1 - - - 3 - - - | 1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5 - - -',
          two: '1 - - - - - - - 5 - - - - - - - | 3 - - - - - - - 5 - - - - - - - | 1 - - - - - - - 5 - - - - - - - | 1 - - - - - - - 3 - - - - - - - |'
              + '1 - - - - - - - 5 - - - - - - - | 5 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 3 - - - - - - - | 1 - - - - - - - 5 - - - - - - -',
          near: '1 - - - - - - - - - - - - - - - | 5 - - - - - - - 3 - - - 1 - - - | 1 - - - - - - - - - - - - - - - | 3 - - - - - - - 5 - - - 1 - - -',
          lift: '1! - - - - - - - - - - - - - - - | 3 - - - - - - - 5 - - - 1 - - - | 1! - - - - - - - - - 5 - - - - - | 3 - - - - - - - 5 - - - 1 - - -',
          leave: '1 - - - - - - - - - - - - - - - | 1 - - - - - - - - - - - 5~ - - - | 1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . |'
              + '1 - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
    ],

    // (the pads swell: a voice struck again is a breath, not a stab)
    comps: [
        // (a chord's second bar, o, strikes only the voices that move there: the others are tied. A number is one voice breathed again, and
        // under every second chord it is another voice, in another place. The words for a place, variant: two, a second verse; near, the
        // four bars before a peak; float, a middle without a floor; leave, a release, where fewer voices are struck each time)
        // held; the top is breathed again
        { id: 'amb-c1', feel: ['dawn', 'deep', 'glass', 'night'], verse: 'X---------------|o---------------|X---------------|o-----------3---', chorus: 'X---------------|o-------4-------|X---------------|o---3-----------', lift: 'X-------3-------|o-------4---3---|X-----------4---|o---2-------4---|X-------3-------|o-----4---------|X---------4-----|o---2-----3-----', break: 'x---------------|o---------------|x---------------|o-------2-------|x---------------|o-----------4---|x---------------|o---2-----------',
          two: 'x-------o-------|o---------------|x---------3-----|o---------------|x---------------|o-----4---------|x-----------3---|o---------------', near: 'x---------------|o-------3-------|x---------------|o---2---3---4---', float: 'x---------------|o-----------3---|x---------------|o-------4---3---', leave: 'x---------------|o---------------|x---------------|o-------x-------|x---------------|2-----1---------|x---------------|o-----x---------' },
        // the second bar climbs inside the chord
        { id: 'amb-c2', feel: ['dawn', 'night'], verse: 'x---------------|o-------3-------|x---------------|o---------------', chorus: 'x---------------|o---2-------3---|x---------------|o-------4-------', lift: 'x---------2-----|o-------3---4---|x-------3-------|o---2-------4---|x-----2---------|o-----3-----4---|x---------3-----|o---2-----4-----', break: 'x---------------|o---------------|x-------3-------|o---------------|x---------------|o---------4-----|x-------3-------|o---------------',
          two: 'x---------------|1---2---3---4---|x---------3-----|o---------------|x---------------|o---2-----4-----|x---------------|o-------3-------', near: 'x-------3-------|o-------4-------|x---2---3---4---|o-----------....', float: 'x---------2-----|o---------------|x-----3---------|o---------------', leave: 'x---------------|o-------3-------|x---------------|o-----x---------|x---------------|1-----2-----3---|x---------------|1-------x-------' },
        // the chord comes in after the bass
        { id: 'amb-c3', feel: ['deep', 'glass'], verse: '..x-------------|o---------------|..x-------------|o-------2-------', chorus: '..X-------------|o-------4-------|..X-------------|o---3-------4---', lift: '..X---------4---|o-------3-------|..X-------2-----|o---3-------4---|..X-----4-------|o-----3---------|..X---------2---|o---3-----4-----', break: '..x-------------|o---------------|..x-------------|o-----------3---|..x-------------|o---2-----------|..x-------------|o-------4-------',
          two: 'x---------------|o-----------....|......x---------|o---------------|x---------------|o-----------....|......x---------|o-------4-------', near: '..x-------------|o-------2-------|..x-------3-----|o-------........', float: '..x-------------|o-------4-------|..x---------3---|o---------------', leave: '..x-------------|o---------------|....x-----------|o-----x---------|..x-------------|o---------------|....x-----------|o-----x---------' },
        // the second bar closes from the top
        { id: 'amb-c4', feel: ['glass', 'night'], verse: 'x---------------|o-------4-------|x---------------|o---------------', chorus: 'X---------------|o---4-------3---|X---------------|o-------2-------', lift: 'X-----------4---|o-------3---2---|X-------3-------|o---4-------2---|X---------4-----|o-----3-----2---|X-----3---------|o---4-----2-----', break: 'x---------------|o-----------4---|x---------------|o---------------|x---------------|o---------2-----|x---------------|o-----------3---',
          two: 'x-----------3---|o---------------|x-----------4---|o---------------|x---4-----------|o---------------|x---------------|4---3---2-------', near: 'x---------------|o---4---3-------|x---------------|4---3---2-------', float: 'x---------4-----|o---------------|x---------------|o-----3---------', leave: 'x---------------|4-------2-------|x---------------|4-----x---------|x---------------|4---2---1-------|x---------------|4-------x-------' },
        // slow rocking: the chord whole, and whole again a bar and a half later
        { id: 'amb-c5', feel: ['dawn', 'deep'], verse: 'x---------------|o---------------|x---------------|o-------3-------', chorus: 'X---------------|o-------o-------|X---------------|o-----------2---', lift: 'X---------------|x-------o---3---|X-----------3---|o-------2-------|X---------------|x-----o---------|X---------3-----|o-----4---------', break: 'x---------------|o---------------|x-----------o---|o---------------|x-----------2---|o---------------|x---------------|o-----3---------',
          two: 'x-----------2---|o---------------|x---------------|o-------3-------|x-----------3---|o---------------|x---------------|o-------2-------', near: 'x---------------|o-------o-------|x---------------|o---2-----------', float: 'x---------------|o-----2---------|x---------------|o---------3-----', leave: 'x---------------|o-------2-------|..x-------------|o-----x---------|x---------------|o-----1---------|x---------------|1-------x-------' },
        // the root turns first and the pads follow a beat behind it, into the room it has left them
        { id: 'amb-c6', feel: ['dawn', 'glass', 'night'], verse: '....x-----------|o---------------|x---------------|o-------3-------', chorus: '....X-----------|o-------2-------|X---------------|o-----------4---', lift: 'X-----------2---|o-------3-------|X-------4-------|o---3-------2---|X-----2---------|o---------3-----|X-----------4---|o-----3-----2---', break: 'x---------------|o---------------|....x-----------|o---------------|x---------------|o---------3-----|....x-----------|o-------2-------',
          two: '....x-----------|o---3-------4---|....x-----------|o---------------|x---------------|1---3-------4---|....x-----------|o-------2-------', near: 'x---------------|o---------------|....x-----------|1---2---3---4---', float: '....x-----------|o---------------|....x-------4---|o---------------', leave: '..x-------------|o---------------|..x-------------|o-------x-------|..x-------------|o-----1---------|....x-----------|1-----x---------' },
        // a hand that opens: the chord, then its voices let go and laid down again one at a time
        { id: 'amb-c7', feel: ['deep', 'night', 'glass'], verse: 'x---------------|o---------------|x---------------|o-------3---4---', chorus: 'X---------------|o---2-------3---|X---------------|o-------4-------', lift: 'X-------4-------|o---2---3---4---|X-----------3---|o---4-------3---|X---------4-----|o---2-----3-----|X-------3-------|o-----4-----3---', break: 'x---------------|o---------------|x---------------|o---3-----------|x-----------3---|o---------------|x---------------|o---------2-----',
          two: 'x-------2-------|o-----------3---|x---------------|o---------------|x-------3-------|o-----------4---|x---------------|1---2---3---4---', near: 'x---------------|o---2---3---4---|x-------2-------|o-------3---4---', float: 'x---------------|o---2-----------|x---------------|o---4-----------', leave: 'x---------------|1---2---3-------|x---------------|1---2---3---4---|x---------------|1---2---3-------|x---------------|1---2---x-------' },
    ],

    arps: [
        // (a figure is said twice and the second ends elsewhere. After the peak it says its lift)
        // three single drops, each further apart in pitch than the last; then the same three, turned to end lower
        { id: 'amb-a1', feel: ['dawn', 'glass'],
          full: '5 - - - - - - - - - - - . . . . | . . . . . . . . 7 - - - - - - - | 3^ - - - - - - - - - - - . . . . | 5 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . 3^ - - - - - - - | 7 - - - - - - - - - - - . . . .',
          thin: '5 - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | 7~ - - - - - - - - - - - . . . . | 5 - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | 3~ - - - - - - - - - - - . . . .',
          lift: '5 - - - - - - - 7 - - - - - - - | . . . . . . . . 3^ - - - - - - - | 7 - - - - - - - - - - - . . . . | 3 - - - - - - - 5 - - - - - - - |'
              + '. . . . . . . . 7 - - - - - - - | 3^ - - - - - - - - - - - . . . .',
          near: '5 - - - - - - - - - - - - - - - | . . . . . . . . 7 - - - - - - - | 3^ - - - - - - - - - - - . . . . | 7 - - - - - - - 3^ - - - - - - -',
          gaps: ['. . . . . . . . . . . . 5~ - - - | . . . . . . . . . . . . 7~ - - -', '. . . . . . . . 7~ - - - - - - -'],
          leave: '5 - - - - - - - - - - - . . . . | . . . . . . . . 7 - - - - - - - | 3^ - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . |'
              + '5 - - - - - - - - - - - . . . . | . . . . . . . . 7 - - - - - - - | . . . . . . . . . . . . . . . . | 5~ - - - - - - - - - - - - - - -' },
        // a pair, a bar of air, one alone; the second pair stands higher and falls back
        { id: 'amb-a2', feel: ['glass', 'night'],
          full: '. . . . 3 - - - 7 - - - - - - - | . . . . . . . . . . . . 5 - - - | 3^ - - - - - - - - - . . . . . . | . . . . 5 - - - 3^ - - - - - - - |'
              + '. . . . . . . . . . . . 7 - - - | 5 - - - - - - - - - . . . . . .',
          thin: '. . . . 3~ - - - 7~ - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . 5~ - - - 7~ - - - - - - - |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
          lift: '. . . . 3 - - - 5 - - - 7 - - - | . . . . . . . . . . . . 3^ - - - | 7 - - - - - - - - - . . . . . . | . . . . 5 - - - 7 - - - 3^ - - - |'
              + '. . . . . . . . . . . . 7 - - - | 5 - - - - - - - - - . . . . . .',
          near: '. . . . 3 - - - 7 - - - - - - - | . . . . . . . . . . . . 5 - - - | . . . . 3 - - - 5 - - - 7 - - - | 3^ - - - - - - - - - - - . . . .',
          leave: '. . . . 3 - - - 7 - - - - - - - | . . . . . . . . . . . . 5 - - - | 3^ - - - - - - - - - . . . . . . | . . . . . . . . . . . . . . . . |'
              + '. . . . 3 - - - 7 - - - - - - - | . . . . . . . . . . . . . . . . | . . . . 3~ - - - - - - - - - - - | . . . . . . . . . . . . . . . .' },
        // ten bars, low: five, and five that answer them from underneath
        { id: 'amb-a3', feel: ['deep', 'night'],
          full: '7 - - - - - - - - - - - - - . . | . . . . . . . . . . . . 5 - - - | 3 - - - - - - - - - - - . . . . | . . . . . . . . 3^ - - - - - - - |'
              + '5 - - - - - - - - - - - . . . . | 5 - - - - - - - - - - - - - . . | . . . . . . . . . . . . 7 - - - | 3^ - - - - - - - - - - - . . . . |'
              + '. . . . . . . . 7 - - - - - - - | 3 - - - - - - - - - - - . . . .',
          thin: '7~ - - - - - - - - - - - - - . . | . . . . . . . . . . . . . . . . | 5~ - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . . | 5~ - - - - - - - - - - - - - . . | . . . . . . . . . . . . . . . . | 3~ - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
          lift: '7 - - - - - - - 3^ - - - - - - - | . . . . . . . . . . . . 5 - - - | 7 - - - - - - - - - - - . . . . | . . . . . . . . 3^ - - - - - - - |'
              + '5 - - - - - - - - - - - . . . . | 5 - - - - - - - 7 - - - - - - - | . . . . . . . . . . . . 7 - - - | 3^ - - - - - - - - - - - . . . . |'
              + '. . . . . . . . 7 - - - - - - - | 5 - - - - - - - - - - - . . . .',
          near: '7 - - - - - - - - - - - - - . . | . . . . . . . . . . . . 5 - - - | 3 - - - - - - - 7 - - - - - - - | . . . . . . . . 3^ - - - - - - -',
          leave: '7 - - - - - - - - - - - - - . . | . . . . . . . . . . . . 5 - - - | 3 - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . |'
              + '7 - - - - - - - - - - - - - . . | . . . . . . . . . . . . 5~ - - - | . . . . . . . . . . . . . . . . | 3~ - - - - - - - - - - - - - - -' },
        // a ripple up, then what is left of it; the next begins a step up the chord and settles
        { id: 'amb-a4', feel: ['dawn', 'glass', 'night'],
          full: '3 - - - 5 - - - 7 - - - - - - - | 3^ - - - - - - - - - - - - - . . | . . . . . . . . 5 - - - - - - - | 5 - - - 7 - - - 3^ - - - - - - - |'
              + '7 - - - - - - - - - - - - - . . | . . . . . . . . 3 - - - - - - -',
          thin: '3~ - - - 7~ - - - - - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 5~ - - - 7~ - - - - - - - - - - - |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
          lift: '3 - - - 5 - - - 7 - - - 3^ - - - | 7 - - - - - - - - - - - - - . . | . . . . . . . . 5 - - - - - - - | 3^ - - - 7 - - - 5 - - - - - - - |'
              + '7 - - - - - - - - - - - - - . . | . . . . . . . . 3^ - - - - - - -',
          near: '3 - - - 5 - - - 7 - - - - - - - | . . . . . . . . . . . . . . . . | 3 - - - 5 - - - 7 - - - - - - - | 3^ - - - - - - - - - - - - - - -',
          gaps: ['. . . . . . . . 3~ - - - 7~ - - -', '. . . . . . . . . . . . 7~ - - -'],
          leave: '3 - - - 5 - - - 7 - - - 3^ - - - | 5 - - - - - - - - - - - . . . . | 3 - - - 5 - - - 7 - - - - - - - | . . . . . . . . . . . . . . . . |'
              + '3 - - - 5 - - - - - - - - - - - | . . . . . . . . . . . . . . . . | 3~ - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . .' },
        // a note every six steps: up by sixths and thirds and back, then one alone; then from below
        { id: 'amb-a5', feel: ['dawn', 'deep'],
          full: '5 - - - - - 7 - - - - - 3^ - - - | . . 7 - - - - - 5 - - - - - - - | 3 - - - - - - - - - - - . . . . | 3 - - - - - 5 - - - - - 7 - - - |'
              + '. . 3^ - - - - - 7 - - - - - - - | 5 - - - - - - - - - - - . . . .',
          thin: '5~ - - - - - - - - - - - . . . . | . . . . . . . . 7~ - - - - - - - | . . . . . . . . . . . . . . . . | 3~ - - - - - - - - - - - . . . . |'
              + '. . . . . . . . 5~ - - - - - - - | . . . . . . . . . . . . . . . .',
          lift: '3^ - - - - - 7 - - - - - 5 - - - | . . 7 - - - - - 3^ - - - - - - - | 5 - - - - - - - - - - - . . . . | 5 - - - - - 7 - - - - - 3^ - - - |'
              + '. . 7 - - - - - 5 - - - 7 - - - | 3^ - - - - - - - - - - - . . . .',
          near: '5 - - - - - 7 - - - - - 3^ - - - | . . . . . . . . . . . . . . . . | 3 - - - - - 5 - - - - - 7 - - - | . . 3^ - - - - - - - - - - - - -',
          leave: '5 - - - - - 7 - - - - - 3^ - - - | . . 7 - - - - - 5 - - - - - - - | 5 - - - - - 7 - - - - - 3^ - - - | . . . . . . . . . . . . . . . . |'
              + '5 - - - - - 7 - - - - - - - - - | . . . . . . . . . . . . . . . . | 5~ - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . .' },
        // a wide pair, a small one, and a low note that closes them; the second time it is left open
        { id: 'amb-a6', feel: ['deep', 'glass'],
          full: '5 - - - - - - - - - 3^ - - - - - | . . . . . . . . 5 - - - 7 - - - | 3 - - - - - - - - - - - . . . . | 7 - - - - - - - - - 3^ - - - - - |'
              + '. . . . . . . . 7 - - - 5 - - - | 7 - - - - - - - - - - - . . . .',
          thin: '5~ - - - - - - - - - - - . . . . | . . . . . . . . 3~ - - - - - - - | . . . . . . . . . . . . . . . . | 7~ - - - - - - - - - - - . . . . |'
              + '. . . . . . . . 5~ - - - - - - - | . . . . . . . . . . . . . . . .',
          lift: '3 - - - - - - - - - 3^ - - - - - | . . . . . . . . 7 - - - 5 - - - | 7 - - - - - - - - - - - . . . . | 5 - - - - - - - - - 3^ - - - - - |'
              + '. . . . . . . . 5 - - - 7 - - - | 3^ - - - - - - - - - - - . . . .',
          near: '5 - - - - - - - - - 3^ - - - - - | . . . . . . . . 5 - - - - - - - | 7 - - - - - - - - - 3^ - - - - - | . . . . . . . . 5 - - - 7 - - -',
          leave: '5 - - - - - - - - - 3^ - - - - - | . . . . . . . . 5 - - - 7 - - - | 3 - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . |'
              + '5 - - - - - - - - - 3^ - - - - - | . . . . . . . . 5 - - - - - - - | . . . . . . . . . . . . . . . . | 3~ - - - - - - - - - - - - - - -' },
        // four single notes that come down the chord, each a beat later in its bar than the one before; and the lowest stays
        { id: 'amb-a7', feel: ['dawn', 'night', 'deep'],
          full: '3^ - - - - - - - - - - - . . . . | . . . . 7 - - - - - - - - - - - | . . . . . . . . 5 - - - - - - - | . . . . . . . . . . . . 3 - - - |'
              + '3 - - - - - - - - - - - . . . .',
          thin: '7~ - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . 5~ - - - - - - - | . . . . . . . . . . . . . . . . |'
              + '. . . . . . . . . . . . . . . .',
          lift: '5 - - - - - - - - - - - . . . . | . . . . 7 - - - - - - - - - - - | . . . . . . . . 3^ - - - - - - - | . . . . 5 - - - - - - - 7 - - - |'
              + '3^ - - - - - - - - - - - . . . .',
          near: '3 - - - - - - - - - - - . . . . | . . . . 5 - - - - - - - - - - - | . . . . . . . . 7 - - - - - - - | . . . . . . . . . . . . 3^ - - -',
          gaps: ['. . . . . . . . . . . . 5~ - - - | . . . . . . . . . . 7~ - - - - -', '. . . . 5~ - - - - - - - . . . .'],
          leave: '3^ - - - - - - - - - - - . . . . | . . . . 7 - - - - - - - - - - - | . . . . . . . . 5 - - - - - - - | . . . . . . . . . . . . 3 - - - |'
              + '. . . . . . . . . . . . . . . . | . . . . 7 - - - - - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . 3~ - - -' },
        // a note said and said again softer, as if from the other side of the water; then another
        { id: 'amb-a8', feel: ['glass', 'deep', 'night', 'dawn'],
          full: '5 - - - - - 5~ - - - - - - - - - | . . . . . . . . . . . . . . . . | 3^ - - - - - 3^~ - - - - - - - - - | . . . . . . . . 7 - - - - - - - |'
              + '. . . . . . . . . . . . . . . . | 7 - - - - - 7~ - - - - - - - - -',
          thin: '5~ - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | 7~ - - - - - - - - - - - . . . . |'
              + '. . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
          lift: '7 - - - - - 7~ - - - - - - - - - | . . . . . . . . 5 - - - - - - - | 3^ - - - - - 3^~ - - - - - - - - - | . . . . . . . . . . . . . . . . |'
              + '5 - - - - - 5~ - - - - - - - - - | . . . . . . . . 3^ - - - - - - -',
          near: '5 - - - - - 5~ - - - - - - - - - | . . . . . . . . . . . . . . . . | 7 - - - - - 7~ - - - - - - - - - | 3^ - - - - - 3^~ - - - - - - - - -',
          gaps: ['. . . . . . . . . . 5~ - - - - - | . . . . . . . . . . . . 3^~ - - -', '. . . . 7~ - - - - - . . . . . .'],
          leave: '5 - - - - - 5~ - - - - - - - - - | . . . . . . . . . . . . . . . . | 3^ - - - - - 3^~ - - - - - - - - - | . . . . . . . . . . . . . . . . |'
              + '7 - - - - - 7~ - - - - - - - - - | . . . . . . . . . . . . . . . . | 5~ - - - - - - - - - - - . . . . | . . . . . . . . . . . . . . . .' },
    ],

    intros: [
        // the pads from under a filter, the bell figure at the third bar
        { id: 'amb-i1', enter: { chords: 0, bass: 0, arp: 2 }, chords: 'hold', bass: 'hold', open: ['chords'], from: .5 },
        // the bell figure alone, then the floor, then the pads
        { id: 'amb-i2', enter: { arp: 0, bass: 1, chords: 2 }, chords: 'hold', bass: 'hold', open: ['chords', 'arp'], from: .55 },
        // a low note, pads over it, the figure last
        { id: 'amb-i4', enter: { bass: 0, chords: 0, arp: 1 }, chords: 'verse', bass: 'hold', open: ['chords'], from: .45 },
        // the figure over the floor, and the pads a bar behind them
        { id: 'amb-i5', enter: { bass: 0, arp: 0, chords: 1 }, chords: 'hold', bass: 'hold', open: ['chords', 'arp'], from: .5 },
        // the voice first, its call over nothing but a low floor; the pads come up where it rests, and the verse says the call the other way
        { id: 'amb-i6', enter: { lead: 0, bass: 0, chords: 2 }, lead: 'verse', chords: 'verse', bass: 'hold', open: ['chords'], from: .5 },
        // the bell and the pads together from the first beat, the pads turning over inside; no floor until the verse brings it
        { id: 'amb-i7', enter: { arp: 0, chords: 0 }, chords: 'chorus', open: ['chords'], from: .6 },
        // the pads by themselves over no floor, and in the third bar the call from further off, on the second chord, a step from where the verse will say it (the words the tune says goodbye with)
        { id: 'amb-i8', enter: { chords: 0, lead: 2 }, lead: 'farewell', chords: 'chorus', open: ['chords'], from: .55 },
    ],

    breaks: [
        // (lead: 'again': the tune says the middle's own words in its last four bars. Its first words, which a break used to recall, are the
        // chorus's: with those a song could say one phrase for forty seconds)
        // held pads, their own roots in them, the bell figure and the tune: no floor
        { id: 'amb-k1', whole: true, chords: 'hold', arp: true, lead: 'again' },
        // the pads go on breathing, the floor only just there, and the tune calls once before it says its words
        { id: 'amb-k2', whole: true, chords: 'hold', bass: true, soft: .6, lead: 'again', twice: true },
        // the pads lie low over one long bass note, the tune calls once, and halfway it says its words
        { id: 'amb-k3', chords: 'hold', bass: 'hold', soft: .75, lead: 'again', twice: true },
        // the pads breathing over nothing (their row for a middle without a floor: a voice moves in every bar or two) with the figure in them, and the tune in its place halfway
        { id: 'amb-k4', whole: 'float', chords: 'hold', arp: true, lead: 'again' },
    ],

    // (a section names who plays: at most three lines. play: 'chorus' in an opening keeps the tune's first words for its first verse.
    // The tune is there by the fifth bar or soon after. In nearly every middle it has words of its own (tune: 'again') over the break's chords, and after the peak it
    // comes back changed: with the figure answering it, with a second voice under it, or said by another voice. The last chorus
    // pays off in one of three ways: the pads stand wide and high (wide: tide over one held note a chord, undertow, ember with no floor for its first two bars, hollow);
    // the bass walks right through it (stride: rise, lantern, horizon, shore); or the top of the pads climbs from its first bar to its last (climb: aurora, mirror, two-rooms, drift).
    // Twelve plans, and only one of them has two choruses together)
    forms: [
        // the parts join one by one: pads, a few drops of bell, a floor, the tune; between the two choruses the floor goes and the figure gathers; then they leave
        { id: 'rise', sections: [
            ['intro', 4, { with: 'chords thin bass', play: 'chorus', chords: 'hold', bass: 'hold', enter: { arp: 1 }, filter: { chords: [0.55, 0.7] }, gain: [0.86, 0.86] }],
            ['verse', 8, { with: 'chords bass lead', filter: { chords: [0.7, 0.76] }, gain: [0.84, 0.88] }],
            ['groove', 4, { with: 'chords arp bass', play: 'chorus', chords: 'hold', over: 'last', filter: { chords: [0.76, 0.8] }, gain: [0.76, 0.8] }],
            ['break', 4, { with: 'chords lead second', play: 'chorus', duet: true, chords: 'hold', over: 'break', tune: 'again', filter: { chords: [0.8, 0.82] }, gain: [0.88, 0.92] }],
            ['chorus', 8, { with: 'kick hat perc bass chords lead', play: 'chorus', filter: { chords: [0.82, 0.95] }, gain: [0.95, 1.02] }],
            ['groove', 4, { with: 'kick hat chords arp', play: 'chorus', variant: 'near', over: 'break', filter: { chords: [0.9, 0.8] }, gain: [0.86, 0.9] }],
            ['final', 8, { with: 'kick hat perc bass chords lead', play: 'lift', variant: 'stride', filter: { chords: [0.95, 1] }, gain: [1.12, 1.17] }],
            ['groove', 8, { with: 'kick hat perc chords arp lead', variant: 'leave', arpUnder: 0, exit: { kick: 4, hat: 4, arp: 7 }, filter: { chords: [1, 0.75] }, gain: [0.94, 0.82] }]] },
        // it opens on the tune over the pads alone, and another voice answers it; its second verse has the floor and leads straight into the chorus; four bars with none, and the last one opens out
        { id: 'lantern', sections: [
            ['verse', 8, { with: 'chords lead second', says: 'echo', chords: 'hold', filter: { chords: [0.55, 0.7] }, gain: [0.98, 1] }],
            ['groove', 4, { with: 'chords bass arp', over: 'last', filter: { chords: [0.7, 0.74] }, gain: [0.82, 0.84] }],
            ['verse', 8, { with: 'chords bass lead', variant: 'two', filter: { chords: [0.74, 0.78] }, gain: [0.84, 0.88] }],
            ['chorus', 8, { with: 'kick hat perc bass chords lead', play: 'chorus', filter: { chords: [0.78, 0.92] }, gain: [0.95, 1.02] }],
            ['break', 4, { with: 'chords lead', play: 'chorus', chords: 'hold', over: 'break', tune: 'again', filter: { chords: [0.7, 0.82] }, gain: [0.82, 0.88] }],
            ['final', 8, { with: 'kick hat perc bass chords lead', play: 'lift', variant: 'stride', filter: { chords: [0.92, 1] }, gain: [1.12, 1.17] }],
            ['groove', 4, { with: 'chords bass lead', play: 'chorus', variant: 'float', bass: 'hold', over: 'break', tune: 'again', filter: { chords: [1, 0.9] }, gain: [0.92, 0.88] }],
            ['groove', 4, { with: 'chords bass second', play: 'lift', variant: 'leave', over: 'last', exit: { bass: 3 }, filter: { chords: [0.9, 0.8] }, gain: [0.88, 0.84] }]] },
        // two hills and a long valley: a first chorus early, a middle of eight bars, and the second hill higher; the tune remembered in two voices, and then only the figure
        { id: 'tide', sections: [
            ['intro', 4],
            ['verse', 8, { with: 'chords bass lead', filter: { chords: [1, 0.75] }, gain: [0.84, 0.88] }],
            ['chorus', 8, { with: 'hat bass chords lead', play: 'chorus', filter: { chords: [0.8, 0.9] }, gain: [0.95, 1.02] }],
            ['break', 8],
            ['groove', 4, { with: 'kick hat chords bass arp', play: 'chorus', variant: 'near', over: 'last', filter: { chords: [0.8, 0.95] }, gain: [0.82, 0.9] }],
            ['final', 8, { with: 'kick hat perc bass chords lead', play: 'lift', wide: true, bass: 'hold', filter: { chords: [0.95, 1] }, gain: [1.25, 1.3] }],
            ['groove', 4, { with: 'chords lead second', duet: true, variant: 'float', over: 'last', tune: 'last', filter: { chords: [1, 0.85] }, gain: [0.92, 0.88] }],
            ['groove', 4, { with: 'chords bass lead', variant: 'leave', tune: 'farewell', enter: { lead: 2 }, exit: { bass: 3 }, filter: { chords: [0.85, 0.75] }, gain: [0.88, 0.82] }]] },
        // it begins on the ground, the tune floats without one, the ground comes back and the chorus stands on it; the second peak is kept for late, and the figure goes out note by note
        { id: 'undertow', sections: [
            ['groove', 4, { with: 'bass arp chords', play: 'chorus', bass: 'hold', chords: 'hold', enter: { chords: 1 }, filter: { chords: [0.45, 0.65] }, gain: [0.76, 0.8] }],
            ['verse', 8, { with: 'chords arp lead', arpUnder: 0, filter: { chords: [0.66, 0.74] }, gain: [0.9, 0.94] }],
            ['groove', 4, { with: 'bass arp chords', play: 'chorus', chords: 'hold', over: 'last', filter: { chords: [0.74, 0.76] }, gain: [0.78, 0.8] }],
            ['chorus', 8, { with: 'kick hat perc bass chords lead', play: 'chorus', filter: { chords: [0.78, 0.9] }, gain: [0.95, 1.02] }],
            ['break', 4, { with: 'chords lead', play: 'chorus', variant: 'float', over: 'break', tune: 'again', filter: { chords: [0.78, 0.82] }, gain: [0.76, 0.82] }],
            ['groove', 4, { with: 'kick hat bass arp chords', play: 'chorus', variant: 'near', over: 'last', filter: { chords: [0.82, 0.95] }, gain: [0.86, 0.94] }],
            ['final', 8, { with: 'kick hat perc bass chords lead', play: 'lift', wide: true, filter: { chords: [0.95, 1] }, gain: [1.12, 1.17] }],
            ['groove', 4, { with: 'kick hat perc chords bass arp', variant: 'leave', over: 'break', exit: { bass: 3 }, filter: { chords: [1, 0.85] }, gain: [0.92, 0.86] }],
            ['groove', 4, { with: 'chords lead second', duet: true, chords: 'hold', over: 'last', tune: 'last', filter: { chords: [0.85, 0.7] }, gain: [0.86, 0.8] }]] },
        // the tune without a floor, its call said by the other voice over the first ground, a chorus, a long middle, and a whole goodbye in two voices
        { id: 'horizon', sections: [
            ['intro', 4],
            ['verse', 8, { with: 'chords arp lead', arpUnder: 0, filter: { chords: [1, 0.78] }, gain: [0.9, 0.94] }],
            ['groove', 4, { with: 'chords bass second', play: 'lift', chords: 'hold', over: 'last', filter: { chords: [0.78, 0.8] }, gain: [0.82, 0.86] }],
            ['chorus', 8, { with: 'kick hat perc bass chords lead', play: 'chorus', filter: { chords: [0.8, 0.92] }, gain: [0.95, 1.02] }],
            ['break', 8],
            ['final', 8, { with: 'kick hat perc bass chords lead', play: 'lift', variant: 'stride', filter: { chords: [0.92, 1] }, gain: [1.12, 1.17] }],
            ['groove', 8, { with: 'chords lead second', duet: true, tune: 'farewell', variant: 'leave', exit: { second: 6 }, filter: { chords: [1, 0.75] }, gain: [0.92, 0.82] }]] },
        // one long wave: the first chorus over one low note; eight bars gather under the figure; one peak, and the water goes back
        { id: 'shore', sections: [
            ['groove', 4, { with: 'chords bass arp', play: 'chorus', chords: 'hold', bass: 'hold', enter: { chords: 1 }, filter: { chords: [0.5, 0.58], arp: [.7, 1] }, gain: [0.8, 0.84] }],
            ['verse', 8, { with: 'chords lead second', says: 'echo', filter: { chords: [0.6, 0.72] }, gain: [0.98, 1] }],
            ['groove', 4, { with: 'chords arp bass', over: 'last', filter: { chords: [0.72, 0.76] }, gain: [0.8, 0.84] }],
            ['chorus', 8, { with: 'kick hat bass chords lead', play: 'chorus', bass: 'hold', filter: { chords: [0.76, 0.84] }, gain: [0.94, 0.98] }],
            ['groove', 4, { with: 'bass arp chords', play: 'chorus', enter: { bass: 2 }, filter: { chords: [0.8, 0.88] }, gain: [0.82, 0.88] }],
            ['groove', 4, { with: 'kick hat bass chords lead', play: 'chorus', tune: 'last', filter: { chords: [0.88, 0.95] }, gain: [0.88, 0.95] }],
            ['final', 8, { with: 'kick hat perc bass chords lead', play: 'lift', variant: 'stride', filter: { chords: [0.95, 1] }, gain: [1.12, 1.17] }],
            ['break', 4, { with: 'chords lead', play: 'chorus', variant: 'float', over: 'break', tune: 'again', filter: { chords: [1, 0.85] }, gain: [0.9, 0.86] }],
            ['groove', 4, { with: 'kick hat perc chords arp', variant: 'leave', filter: { chords: [0.85, 0.7] }, gain: [0.86, 0.78] }]] },
        // the tune over a bare floor; the pads open under it from the third bar, and draw back to one held chord just before the end is reached
        { id: 'aurora', sections: [
            ['verse', 8, { with: 'bass chords lead', bass: 'hold', chords: 'hold', enter: { chords: 2 }, filter: { chords: [0.5, 0.62] }, gain: [0.9, 0.94] }],
            ['groove', 4, { with: 'chords arp bass', play: 'chorus', over: 'last', filter: { chords: [0.55, 0.8] }, gain: [0.8, 0.88] }],
            ['chorus', 8, { with: 'kick hat perc bass chords lead', play: 'chorus', filter: { chords: [0.82, 0.92] }, gain: [0.95, 1.02] }],
            ['break', 4, { with: 'chords lead second', play: 'chorus', duet: true, variant: 'float', over: 'break', tune: 'again', filter: { chords: [0.9, 0.8] }, gain: [0.9, 0.92] }],
            ['groove', 4, { with: 'chords bass arp', play: 'chorus', chords: 'hold', variant: 'near', over: 'last', filter: { chords: [0.6, 0.7] }, gain: [0.86, 0.89] }],
            ['groove', 4, { with: 'kick hat bass chords lead', play: 'chorus', variant: 'near', over: 'last', tune: 'last', filter: { chords: [.7, .95] }, gain: [0.89, 0.93] }],
            ['final', 8, { with: 'kick hat perc bass chords lead', play: 'lift', climb: true, filter: { chords: [0.95, 1] }, gain: [1.12, 1.17] }],
            ['groove', 8, { with: 'chords lead second', duet: true, tune: 'farewell', variant: 'leave', exit: { second: 6 }, filter: { chords: [1, 0.75] }, gain: [0.92, 0.82] }]] },
        // there and back: it ends as it began, the tune over bare pads, once the rest has come and gone, in the words of the chorus now
        { id: 'mirror', sections: [
            ['verse', 8, { with: 'chords lead second', says: 'echo', chords: 'hold', filter: { chords: [0.55, 0.7] }, gain: [0.98, 1] }],
            ['groove', 4, { with: 'chords bass arp', filter: { chords: [0.7, 0.78] }, gain: [0.82, 0.86] }],
            ['chorus', 8, { with: 'kick hat perc bass chords lead', play: 'chorus', filter: { chords: [0.8, 0.92] }, gain: [0.95, 1.02] }],
            ['break', 8],
            ['final', 8, { with: 'kick hat perc bass chords lead', play: 'lift', climb: true, filter: { chords: [0.92, 1] }, gain: [1.12, 1.17] }],
            ['groove', 4, { with: 'kick hat perc chords bass arp', variant: 'leave', over: 'break', exit: { bass: 3 }, filter: { chords: [1, 0.85] }, gain: [0.92, 0.86] }],
            ['verse', 8, { with: 'chords lead', variant: 'two', play: 'chorus', filter: { chords: [0.85, 0.65] }, gain: [0.96, 0.84] }]] },
        // no middle: the other voice has the call first, and the second verse trades the figure for a floor; only four bars of floating part the two choruses
        { id: 'drift', sections: [
            ['groove', 4, { with: 'chords second', play: 'lift', chords: 'hold', over: 'last', filter: { chords: [0.6, 0.72] }, gain: [0.86, 0.88] }],
            ['verse', 8, { with: 'chords arp lead', arpUnder: 0, filter: { chords: [0.72, 0.78] }, gain: [0.84, 0.88] }],
            ['verse', 8, { with: 'chords bass lead', variant: 'two', filter: { chords: [0.8, 0.84] }, gain: [0.9, 0.94] }],
            ['chorus', 8, { with: 'kick hat perc bass chords lead', play: 'chorus', filter: { chords: [0.82, 0.95] }, gain: [0.95, 1.02] }],
            ['groove', 4, { with: 'chords arp', variant: 'float', over: 'break', filter: { chords: [0.95, 0.8] }, gain: [0.86, 0.88] }],
            ['final', 8, { with: 'kick hat perc bass chords lead', play: 'lift', climb: true, bass: 'hold', filter: { chords: [0.95, 1] }, gain: [1.2, 1.25] }],
            ['groove', 4, { with: 'chords lead second', duet: true, chords: 'hold', over: 'last', tune: 'last', filter: { chords: [1, 0.88] }, gain: [0.94, 0.9] }],
            ['groove', 4, { with: 'kick hat perc chords bass lead', variant: 'leave', tune: 'farewell', enter: { lead: 2 }, exit: { bass: 3 }, filter: { chords: [1, 0.8] }, gain: [0.9, 0.8] }]] },
        // an early chorus, a short breath, and a second one; then the afterglow: open air, the other voice, and the figure going out
        { id: 'ember', sections: [
            ['intro', 4],
            ['verse', 8, { with: 'chords bass lead', filter: { chords: [1, 0.78] }, gain: [0.84, 0.88] }],
            ['chorus', 8, { with: 'kick hat perc bass chords lead', play: 'chorus', filter: { chords: [0.8, 0.92] }, gain: [0.95, 1.02] }],
            ['break', 4, { with: 'chords lead', play: 'chorus', chords: 'hold', over: 'break', tune: 'again', filter: { chords: [0.8, 0.86] }, gain: [0.84, 0.88] }],
            ['verse', 8, { with: 'kick hat bass chords lead', variant: 'two', filter: { chords: [0.84, 0.96] }, gain: [0.86, 0.94] }],
            ['final', 8, { with: 'kick hat perc bass chords lead', play: 'lift', wide: true, enter: { bass: 2 }, filter: { chords: [0.95, 1] }, gain: [1.18, 1.23] }],
            ['groove', 4, { with: 'chords lead second', duet: true, chords: 'hold', over: 'last', tune: 'last', filter: { chords: [0.9, 0.8] }, gain: [0.9, 0.86] }],
            ['groove', 4, { with: 'chords arp lead', variant: 'leave', tune: 'farewell', enter: { lead: 2 }, exit: { arp: 3 }, filter: { chords: [0.76, 0.65] }, gain: [0.86, 0.78] }]] },
        // one verse in an empty room and one in a furnished one, a short middle; floor and figure alone before the last chorus
        { id: 'two-rooms', sections: [
            ['verse', 8, { with: 'chords lead second', says: 'echo', chords: 'hold', filter: { chords: [0.6, 0.72] }, gain: [0.94, 0.97] }],
            ['verse', 8, { with: 'chords bass lead', variant: 'two', filter: { chords: [0.72, 0.8] }, gain: [0.84, 0.9] }],
            ['break', 4, { with: 'chords lead', play: 'chorus', variant: 'float', over: 'break', tune: 'again', filter: { chords: [0.8, 0.84] }, gain: [0.78, 0.84] }],
            ['chorus', 8, { with: 'kick hat perc bass chords lead', play: 'chorus', filter: { chords: [0.84, 0.95] }, gain: [0.95, 1.02] }],
            ['groove', 4, { with: 'kick hat chords bass arp', play: 'chorus', chords: 'hold', variant: 'near', over: 'break', filter: { chords: [0.64, 0.78] }, gain: [0.86, 0.92] }],
            ['final', 8, { with: 'kick hat perc bass chords lead', play: 'lift', climb: true, enter: { bass: 2 }, filter: { chords: [0.95, 1] }, gain: [1.16, 1.21] }],
            ['groove', 4, { with: 'chords lead second', duet: true, chords: 'hold', over: 'last', tune: 'last', filter: { chords: [1, 0.85] }, gain: [0.92, 0.86] }],
            ['groove', 4, { with: 'chords arp lead', variant: 'leave', tune: 'farewell', enter: { lead: 2 }, exit: { arp: 3 }, filter: { chords: [0.85, 0.7] }, gain: [0.86, 0.78] }]] },
        // the middle comes first: a verse, the figure, eight bars of open air, and then the chorus, which climbs straight into the last one: the only form whose two stand together
        { id: 'hollow', sections: [
            ['intro', 4],
            ['verse', 8, { with: 'chords bass lead', filter: { chords: [1, 0.75] }, gain: [0.84, 0.88] }],
            ['break', 8],
            ['chorus', 8, { with: 'kick hat perc bass chords lead', play: 'chorus', filter: { chords: [0.8, 0.95] }, gain: [0.95, 1.02] }],
            ['final', 8, { with: 'kick hat perc bass chords lead', play: 'lift', wide: true, filter: { chords: [0.95, 1] }, gain: [1.12, 1.17] }],
            ['groove', 4, { with: 'chords lead second', duet: true, chords: 'hold', over: 'last', tune: 'last', filter: { chords: [1, 0.92] }, gain: [1.02, 0.96] }],
            ['groove', 8, { with: 'kick hat perc chords arp lead', tune: 'farewell', variant: 'leave', arpUnder: 0, exit: { kick: 4, hat: 4, arp: 7 }, filter: { chords: [1, 0.7] }, gain: [0.94, 0.8] }]] },
    ],

    palettes: [
        { name: 'Glass Lantern', eq: [0, -1.5, -2],
          kick:   { type: 'akick', level: 0.89, knobs: [.12, .6, .2], vol: .5 },
          snare:  { type: 'tick', knobs: [.35, .55, .1], pan: -.22, echo: .5, reverb: .42, vary: { vel: .3, time: .25, drop: 0 }, vol: .36 },
          hat:    { type: 'shaker', level: 3.26, knobs: [.55, .35, .2], pan: .28, reverb: .3, vary: { vel: .35, time: .2, drop: 0 }, vol: .5 },
          perc:   { type: 'suscymbal', level: 5.19, knobs: [.5, .4, .5], hp: .45, reverb: .45, vol: .4 },
          bass:   { type: 'sub', level: 0.7, knobs: [.22, .05, .85], vol: .85 },
          lead:   { type: 'bell', level: 2.24, knobs: [0.26, .85, .4], hp: .3, cutoff: .48, reverb: .6, echo: .42, vary: { vel: .12, time: .2, drop: 0 }, vol: .82 },
          chords: { type: 'spad', level: 1.717, knobs: [.36, .46, .6], hp: .34, chorus: .8, reverb: .68, vol: .85 },
          arp:    { type: 'vibes', level: 1.54, knobs: [.4, .6, .4], hp: .38, reverb: .6, echo: .48, pan: .28, vol: .46 },
          second: { type: 'piano', level: 3.3, knobs: [.42, .28, .85], hp: .26, reverb: .62, echo: .36, pan: -.2, vary: { vel: .12, time: .2, drop: 0 }, vol: .6 } },
        { name: 'Felt and Dust', eq: [.5, -1.5, -2],
          kick:   { type: 'akick', level: 0.84, knobs: [.1, .65, .18], vol: .5 },
          snare:  { type: 'tick', knobs: [.12, .7, .3], pan: .2, echo: .46, reverb: .4, vary: { vel: .3, time: .25, drop: 0 }, vol: .36 },
          hat:    { type: 'shaker', level: 3.03, knobs: [.65, .3, .15], pan: .28, reverb: .3, vary: { vel: .35, time: .2, drop: 0 }, vol: .5 },
          perc:   { type: 'suscymbal', level: 5.19, knobs: [.5, .4, .5], hp: .45, reverb: .45, vol: .4 },
          bass:   { type: 'sub', level: 0.66, knobs: [.28, .04, .9], vol: .85 },
          lead:   { type: 'piano', level: 2.29, knobs: [.42, .28, .85], hp: .24, cutoff: 0.59, reverb: .58, echo: .32, vary: { vel: .12, time: .2, drop: 0 }, vol: .85 },
          chords: { type: 'strings', level: 0.996, knobs: [0.27, .5, .6], hp: .34, cutoff: .59, chorus: .5, reverb: .62, vol: .8 },
          arp:    { type: 'bell', level: 2.6, knobs: [.1, .7, .4], hp: .4, reverb: .62, echo: .45, pan: -.28, vol: .4 },
          second: { type: 'vibes', level: 1.75, knobs: [.42, .75, .5], hp: .3, reverb: .62, echo: .42, pan: .2, vary: { vel: .12, time: .2, drop: 0 }, vol: .6 } },
        { name: 'Slow Tines', eq: [.5, -1.5, -1.5],
          kick:   { type: 'akick', level: 0.87, knobs: [.15, .6, .22], vol: .5 },
          snare:  { type: 'tick', knobs: [.8, .4, .8], pan: -.25, echo: .5, reverb: .5, vary: { vel: .3, time: .25, drop: 0 }, vol: .36 },
          hat:    { type: 'shaker', level: 3.3, knobs: [.5, .3, .2], pan: -.28, reverb: .3, vary: { vel: .35, time: .2, drop: 0 }, vol: .5 },
          perc:   { type: 'suscymbal', level: 5.19, knobs: [.5, .4, .5], hp: .45, reverb: .45, vol: .4 },
          bass:   { type: 'sub', level: 0.67, knobs: [.2, .05, .8], vol: .85 },
          lead:   { type: 'keys', level: 1.06, knobs: [.3, .85, .25], hp: .28, cutoff: .52, chorus: .4, reverb: .55, echo: .42, vary: { vel: .12, time: .2, drop: 0 }, vol: .85 },
          chords: { type: 'warmpoly', level: 0.72, knobs: [.35, .3, .4], hp: .34, chorus: .8, reverb: .68, vol: .85 },
          arp:    { type: 'bell', level: 2.2, knobs: [.12, .75, .5], hp: .4, reverb: .62, echo: .48, pan: .3, vol: .42 },
          second: { type: 'strings', level: 3.85, knobs: [.28, .3, .55], hp: .3, chorus: .3, reverb: .64, echo: .3, pan: -.2, vary: { vel: .12, time: .2, drop: 0 }, vol: .6 } },
        { name: 'Night Vibes', eq: [.5, -1.5, -2],
          kick:   { type: 'akick', level: 0.82, knobs: [.12, .7, .2], vol: .5 },
          snare:  { type: 'tick', knobs: [.35, .55, .1], pan: -.22, echo: .5, reverb: .42, vary: { vel: .3, time: .25, drop: 0 }, vol: .36 },
          hat:    { type: 'shaker', level: 3.12, knobs: [.6, .3, .15], pan: .28, reverb: .3, vary: { vel: .35, time: .2, drop: 0 }, vol: .5 },
          perc:   { type: 'suscymbal', level: 5.19, knobs: [.5, .4, .5], hp: .45, reverb: .45, vol: .4 },
          bass:   { type: 'sub', level: 0.66, knobs: [.25, .05, .85], vol: .85 },
          lead:   { type: 'vibes', level: 1.68, knobs: [.42, .75, .5], hp: .28, cutoff: 0.53, chorus: .25, reverb: .58, echo: .42, vary: { vel: .12, time: .2, drop: 0 }, vol: .85 },
          chords: { type: 'spad', level: 1.671, knobs: [.42, .42, .5], hp: .34, chorus: .8, reverb: .66, vol: .85 },
          arp:    { type: 'keys', level: 1.16, knobs: [.12, .7, .3], hp: .38, chorus: .4, reverb: .6, echo: .48, pan: -.3, vol: .42 },
          second: { type: 'piano', level: 3.3, knobs: [.42, .28, .85], hp: .26, reverb: .62, echo: .36, pan: .2, vary: { vel: .12, time: .2, drop: 0 }, vol: .6 } },
        { name: 'Low Embers', eq: [.5, -1.5, -1.5], // (the chords on an electric piano, struck and left; the tune held by strings)
          kick:   { type: 'akick', level: 0.84, knobs: [.12, .65, .2], vol: .5 },
          snare:  { type: 'tick', knobs: [.12, .7, .3], pan: .2, echo: .46, reverb: .4, vary: { vel: .3, time: .25, drop: 0 }, vol: .36 },
          hat:    { type: 'shaker', level: 3.06, knobs: [.6, .3, .15], pan: -.28, reverb: .3, vary: { vel: .35, time: .2, drop: 0 }, vol: .5 },
          perc:   { type: 'suscymbal', level: 5.19, knobs: [.5, .4, .5], hp: .45, reverb: .45, vol: .4 },
          bass:   { type: 'sub', level: 0.66, knobs: [.25, .05, .85], vol: .85 },
          lead:   { type: 'strings', level: 4.28, knobs: [0.11, .3, .55], hp: .3, cutoff: .4, chorus: .3, reverb: .6, echo: .3, vary: { vel: .12, time: .2, drop: 0 }, vol: .8 },
          chords: { type: 'fmpiano', level: 1.16, knobs: [0, .8, .4], hp: .28, chorus: .5, reverb: .62, echo: .25, vary: { vel: .12, time: .25, drop: 0 }, vol: .85 },
          arp:    { type: 'bell', level: 2.2, knobs: [.12, .75, .4], hp: .4, reverb: .62, echo: .48, pan: .3, vol: .42 },
          second: { type: 'clarinet', level: 1.2, knobs: [.35, .8, .5], hp: .3, cutoff: .56, reverb: .62, echo: .42, pan: -.2, vary: { vel: .12, time: .2, drop: 0 }, vol: .6 } },
        { name: 'Harbour Light', eq: [.5, -1.5, -2],                 // (the soft electric piano, struck and left to ring, over smooth strings)
          kick:   { type: 'akick', level: 0.84, knobs: [.1, .65, .18], vol: .5 },
          snare:  { type: 'tick', knobs: [.8, .4, .8], pan: -.25, echo: .5, reverb: .5, vary: { vel: .3, time: .25, drop: 0 }, vol: .36 },
          hat:    { type: 'shaker', level: 3.12, knobs: [.6, .3, .15], pan: .28, reverb: .3, vary: { vel: .35, time: .2, drop: 0 }, vol: .5 },
          perc:   { type: 'suscymbal', level: 5.19, knobs: [.5, .4, .5], hp: .45, reverb: .45, vol: .4 },
          bass:   { type: 'sub', level: 0.66, knobs: [.25, .05, .85], vol: .85 },
          lead:   { type: 'fmpiano', level: 2.4, knobs: [0, .75, .4], cutoff: .45, hp: .28, chorus: .4, reverb: .58, echo: .38, vary: { vel: .12, time: .2, drop: 0 }, vol: .85 },
          chords: { type: 'strings', level: 1.02, knobs: [.22, .5, .65], cutoff: .6, hp: .34, chorus: .5, reverb: .64, vol: .8 },
          arp:    { type: 'vibes', level: 1.6, knobs: [.35, .65, .4], cutoff: .56, hp: .38, reverb: .6, echo: .46, pan: -.28, vol: .42 },
          second: { type: 'piano', level: 3.3, knobs: [.36, .28, .85], hp: .26, reverb: .62, echo: .36, pan: .2, vary: { vel: .12, time: .2, drop: 0 }, vol: .6 } },
        // a cello has the tune over slow synth strings; vibes and a piano answer
        { name: 'Slow River', eq: [.5, -1.5, -2],
          kick:   { type: 'akick', level: 0.84, knobs: [.1, .65, .18], vol: .5 },
          snare:  { type: 'tick', knobs: [.8, .4, .8], pan: -.25, echo: .5, reverb: .5, vary: { vel: .3, time: .25, drop: 0 }, vol: .36 },
          hat:    { type: 'shaker', level: 3.12, knobs: [.6, .3, .15], pan: .28, reverb: .3, vary: { vel: .35, time: .2, drop: 0 }, vol: .5 },
          perc:   { type: 'suscymbal', level: 5.19, knobs: [.5, .4, .5], hp: .45, reverb: .45, vol: .4 },
          bass:   { type: 'sub', level: 0.66, knobs: [.25, .05, .85], vol: .85 },
          lead:   { type: 'cello', level: 0.88, knobs: [.4, .6, .5], hp: .26, cutoff: .56, reverb: .58, echo: .34, vary: { vel: .12, time: .2, drop: 0 }, vol: .85 },
          chords: { type: 'stringer', level: 0.69, knobs: [.3, .4, .4], hp: .34, chorus: .6, reverb: .64, vol: .8 },
          arp:    { type: 'vibes', level: 1.6, knobs: [.35, .65, .4], cutoff: .56, hp: .38, reverb: .6, echo: .46, pan: -.28, vol: .42 },
          second: { type: 'piano', level: 3.3, knobs: [.36, .28, .85], hp: .26, reverb: .62, echo: .36, pan: .2, vary: { vel: .12, time: .2, drop: 0 }, vol: .6 } },
    ],
};
