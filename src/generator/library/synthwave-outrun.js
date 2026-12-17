'use strict';

///////////////////////////////////////////////////////////////////////////////
// library/synthwave-outrun.js - DRAFT authored material for the Synthwave family "Driving
// Outrun" (Pass 3 Run B groundwork, plan §3.3 D.1). NOT WIRED into any style, not in the build.
// Pitch semantics as library/piano-lyrical.js. Bass and groove patterns are one bar of 16 steps.
//
// Called from: nothing yet (tests/library.test.js).
///////////////////////////////////////////////////////////////////////////////

const librarySynthwaveOutrun =
{
    id: 'synthwave-outrun', rev: 1, family: 'Driving Outrun', provenance: 'original, drafted by Claude (Pass 3 Run B groundwork); reviewed once (docs/gates/pass-3-library-review.md)',
    meter: 4, tempo: [100, 118], modes: ['minor', 'dorian'], status: 'draft', // entries marked status: 'rejected' are disabled, kept for the audit trail (docs/gates/pass-3-library-review.md)

    progressions:
    [
        // the classic minor drive: i VI III VII, twice, closing home
        { id: 'so-p1', rev: 1, role: 'verse', harmonicRhythm: 1, chords: ['i', 'VI', 'III', 'VII', 'i', 'VI', 'III', 'VII'],
          cadences: { closed: ['iv', 'i'], open: ['VI', 'VII'], deceptive: ['VII', 'VI'] }, modes: ['minor'],
          note: 'review 2026-11-23: its dorian claim rejected (VI in dorian spells B D# F#, outside the mode); its "deceptive" VII-VI is not deceptive' },
        // a lift for the chorus: VI first, the dominant at the end
        { id: 'so-p2', rev: 1, role: 'chorus', harmonicRhythm: 1, chords: ['VI', 'VII', 'i', 'i', 'VI', 'VII', 'III', 'V'],
          cadences: { closed: ['V7', 'i'], open: ['VI', 'VII'], deceptive: ['V7', 'VI'] }, modes: ['minor'] },
        // a dorian verse: the major IV lights it
        { id: 'so-p3', rev: 2, status: 'draft', note: 'accepted with notes on re-review (docs/gates/pass-3-library-review.md)', role: 'verse', harmonicRhythm: 1, chords: ['i', 'IV', 'i', 'IV', 'III', 'VII', 'i', 'VII'],
          cadences: { closed: ['VII', 'i'], open: ['IV', 'VII'], deceptive: ['VII', 'IV'] }, modes: ['dorian'],
          history: [{ rev: 1, status: 'rejected', reason: 'review 2026-11-23: VI in dorian spells B D# F#, outside the mode', change: "bar 5 VI -> III (F A C in D dorian); the deceptive close VII-VI -> VII-IV" }] },
        // the break: two chords a bar of halves, a pedal under it (the bass stays on the tonic)
        { id: 'so-p4', rev: 1, role: 'break', harmonicRhythm: 1, pedalBass: true, chords: ['i', 'VI', 'i', 'VII', 'i', 'VI', 'iv', 'V'],
          cadences: { closed: ['V', 'i'], open: ['iv', 'V'], deceptive: ['V', 'VI'] }, modes: ['minor'] },
    ],

    cells:
    [
        // the hook: a held note pushed by a syncopated pickup, then a fall to the third
        { id: 'so-c1', rev: 3, status: 'draft', role: 'statement', register: [3, 15],
          notes: [[0, 'c', 2, 6, .85], [6, 's', 1, 2, .7], [8, 'c', 4, 6, .9], [14, 's', -1, 2, .7], [16, 'c', 2, 8, .8], [24, 'c', 1, 4, .72], [28, 'r', 0, 4, 0]],
          history: [{ rev: 2, status: 'rejected', reason: 're-review 2026-11-23: an approach from a fixed side only moves the leap before it (a tritone when the target is a fourth above); needs a new note kind approaching from the side the line arrives; revision 1 had been accepted outright', change: 'revision 3 restores revision 1' }, { rev: 1, change: "step 14 was a scale step down leaping into bar 2: now a chromatic approach from above into bar 2's fifth" }] },
        // its answer: the same rhythm, landing a step lower and closing on the root
        { id: 'so-c2', rev: 2, status: 'rejected', reason: 're-review 2026-11-23: an approach from a fixed side only moves the leap before it (a tritone when the target is a fourth above); needs a new note kind approaching from the side the line arrives', role: 'answer', register: [0, 12],
          notes: [[0, 'c', 2, 6, .82], [6, 's', -1, 2, .68], [8, 'c', 1, 6, .85], [14, 'a', 1, 2, .66], [16, 'c', 0, 12, .78], [28, 'r', 0, 4, 0]],
          history: [{ rev: 1, change: "step 14 was a scale step down (a tritone leap over i VI, review): now a chromatic approach from above into bar 2's root" }] },
        // a climbing sequence of three-note groups: the build's cell
        { id: 'so-c3', rev: 1, status: 'rejected', reason: 'review 2026-11-23: not a sequence: a minor-sixth leap at the bar line (E5-C6), its peak above the climax cell, its register broken wherever placed',  role: 'build', register: [0, 15],
          notes: [[0, 'c', 0, 2, .7], [2, 's', 1, 2, .6], [4, 'c', 1, 4, .75], [8, 'c', 1, 2, .7], [10, 's', 1, 2, .6], [12, 'c', 2, 4, .78],
                  [16, 'c', 2, 2, .75], [18, 's', 1, 2, .65], [20, 'c', 4, 8, .88], [28, 'r', 0, 4, 0]] },
        // the soaring chorus line: long notes, an octave leap
        { id: 'so-c4', rev: 1, role: 'climax', register: [0, 17],
          notes: [[0, 'c', 0, 4, .85], [4, 'c', 4, 12, .95], [16, 's', -1, 4, .8], [20, 's', -1, 4, .75], [24, 'c', 2, 8, .8]] },
        // a chromatic push into the fifth (an approach from below)
        { id: 'so-c5', rev: 1, role: 'answer', register: [0, 12],
          notes: [[0, 'c', 1, 4, .8], [4, 's', 1, 4, .72], [8, 'a', -1, 2, .7], [10, 'c', 2, 6, .85], [16, 'c', 1, 8, .78], [24, 'r', 0, 8, 0]] },
        // the closing cell: down the triad, held root
        { id: 'so-c6', rev: 2, status: 'draft', note: 'accepted with notes on re-review (docs/gates/pass-3-library-review.md)', role: 'cadence', register: [0, 9],
          notes: [[0, 'c', 2, 4, .8], [4, 'c', 1, 4, .75], [8, 's', -1, 4, .72], [12, 's', -1, 4, .7], [16, 'c', 0, 12, .74], [28, 'r', 0, 4, 0]],
          history: [{ rev: 1, status: 'rejected', reason: 'review 2026-11-23: its root fell on step 8 (bar 1 chord) and was held into bar 2: over iv-i it held D under Am', change: "the root is now on step 16, the tonic bar, approached down the scale" }] },
    ],

    // pad: one bar, chord tones (as cells), in the octave under the lead's
    accompaniments:
    [
        { id: 'so-a1', rev: 1, density: 'held', notes: [[0, 0, 16, .7], [0, 1, 16, .7], [0, 2, 16, .7]] },
        { id: 'so-a2', rev: 1, density: 'pulse', notes: [[0, 0, 6, .7], [0, 1, 6, .7], [0, 2, 6, .7], [8, 0, 6, .62], [8, 1, 6, .62], [8, 2, 6, .62]] },
        { id: 'so-a3', rev: 1, density: 'offbeat', notes: [[2, 1, 2, .6], [2, 2, 2, .6], [6, 1, 2, .6], [6, 2, 2, .6], [10, 1, 2, .6], [10, 2, 2, .6], [14, 1, 2, .6], [14, 2, 2, .6]] },
    ],

    // bass: one bar of sixteenths over the chord: [step, chordTone (-4 = root an octave down), length, velocity]
    basses:
    [
        // the octave bounce, eighths
        { id: 'so-b1', rev: 1, notes: [0, 2, 4, 6, 8, 10, 12, 14].map((s, k) => [s, k%2 ? 0 : -4, 2, k%2 ? .72 : .9]) },
        // the driving sixteenth root with a fifth pickup (a one-bar ostinato: valid when the harmony moves)
        { id: 'so-b2', rev: 1, notes: [...Array(14).keys()].map(s => [s, -4, 1, s%4 ? .66 : .88]).concat([[14, -2, 1, .8], [15, -1, 1, .76]]) },
    ],

    // grooves: kick, snare, hat as 16-step strings (x hit, X accent), and a one-bar fill for phrase ends
    grooves:
    [
        { id: 'so-g1', rev: 1, name: 'four on the floor', kick: 'X...X...X...X...', snare: '....X.......X...', hat: '..x...x...x...x.',
          fill: { kick: 'X...X...X.X.X...', snare: '....X.......XxXX', hat: '..x...x...x.....' } },
        { id: 'so-g2', rev: 1, name: 'backbeat drive', kick: 'X......xX.......', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.',
          fill: { kick: 'X......xX...X...', snare: '....X.....x.XXxX', hat: 'x.x.x.x.x.x.....' } },
    ],
};
