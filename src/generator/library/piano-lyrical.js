'use strict';

///////////////////////////////////////////////////////////////////////////////
// library/piano-lyrical.js - DRAFT authored material for the Piano family "Sparse Lyrical"
// (Pass 3 Run B groundwork, plan §3.3 D.1). NOT WIRED into any style and not in the build.
// Every entry: a stable id and revision, provenance, and the facts assembly needs.
//
// PITCH SEMANTICS of a cell's notes, [step, kind, value, length, velocity]:
//   'c'  a chord tone of the chord sounding: value 0 root, 1 third, 2 fifth, 3 seventh (if
//        the chord has one, else the octave); +4 per octave up (5 = the third an octave up)
//   's'  a scale step from the previous note: value in scale degrees (+1 up a step)
//   'a'  a chromatic approach: a semitone (value -1 below, +1 above) from the NEXT note,
//        which must be a chord tone
//   'r'  a rest marker (value ignored): the cell breathes here
// steps are sixteenths from the cell's start; a cell is two bars of 4/4 (32 steps).
// register: the lowest and highest sounding note the cell may make, in semitones from the
// tonic of the octave it is placed in (assembly chooses the octave).
//
// Called from: nothing yet (tests/library.test.js checks every entry realizes cleanly).
///////////////////////////////////////////////////////////////////////////////

const libraryPianoLyrical =
{
    id: 'piano-lyrical', rev: 1, family: 'Sparse Lyrical', provenance: 'original, drafted by Claude (Pass 3 Run B groundwork); reviewed once (docs/gates/pass-3-library-review.md)',
    meter: 4, tempo: [60, 78], modes: ['major', 'minor', 'dorian', 'mixolydian'], status: 'draft', // entries marked status: 'rejected' are disabled, kept for the audit trail (docs/gates/pass-3-library-review.md)

    // 8 bars, a chord a bar unless marked; each closes three ways (the last two bars)
    progressions:
    [
        { id: 'pl-p1', rev: 1, role: 'statement', harmonicRhythm: 1, chords: ['I', 'vi', 'IV', 'I', 'ii7', 'V', 'IV', 'V'],
          cadences: { closed: ['V7', 'I'], open: ['IV', 'V'], deceptive: ['V7', 'vi'] }, modes: ['major'] },
        { id: 'pl-p2', rev: 1, role: 'statement', harmonicRhythm: 1, chords: ['I', 'iii', 'vi', 'IV', 'I', 'IV', 'ii', 'V'],
          cadences: { closed: ['V7', 'I'], open: ['ii', 'V'], deceptive: ['V7', 'vi'] }, modes: ['major'] },
        { id: 'pl-p3', rev: 1, role: 'statement', harmonicRhythm: 1, chords: ['i', 'VI', 'III', 'VII', 'i', 'iv', 'VI', 'V'],
          cadences: { closed: ['V7', 'i'], open: ['iv', 'V'], deceptive: ['V7', 'VI'] }, modes: ['minor'] },
        // ---- overnight 2: more statements and contrasts (authored by Claude; kept on the review
        // recorded in docs/gates/overnight-2-review-harmony.md) ----
        { id: 'pl-p6', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-harmony.md)', role: 'statement', harmonicRhythm: 1, chords: ['I', 'vi', 'ii', 'V', 'I', 'IV', 'ii', 'V'],
          cadences: { closed: ['V7', 'I'], open: ['ii', 'V'], deceptive: ['V7', 'vi'] }, modes: ['major'] },
        { id: 'pl-p7', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-harmony.md)', role: 'statement', harmonicRhythm: 1, chords: ['I', 'iii', 'IV', 'I', 'vi', 'ii', 'V', 'V'],
          cadences: { closed: ['V7', 'I'], open: ['IV', 'V'], deceptive: ['V7', 'vi'] }, modes: ['major'] },
        { id: 'pl-p8', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-harmony.md)', role: 'statement', harmonicRhythm: 1, chords: ['I', 'V', 'vi', 'iii', 'IV', 'I', 'ii', 'V'],
          cadences: { closed: ['V7', 'I'], open: ['IV', 'V'], deceptive: ['V7', 'vi'] }, modes: ['major'] },
        { id: 'pl-p9', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-harmony.md)', role: 'statement', harmonicRhythm: 1, chords: ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'IV', 'V'],
          cadences: { closed: ['V7', 'I'], open: ['ii', 'V'], deceptive: ['V7', 'vi'] }, modes: ['major'] },
        { id: 'pl-p10', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-harmony.md)', role: 'contrast', harmonicRhythm: 1, chords: ['vi', 'IV', 'I', 'V', 'vi', 'IV', 'ii', 'V'],
          cadences: { closed: ['V7', 'I'], open: ['IV', 'V'], deceptive: ['V7', 'vi'] }, modes: ['major'] },
        { id: 'pl-p11', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-harmony.md)', role: 'contrast', harmonicRhythm: 1, chords: ['IV', 'V', 'iii', 'vi', 'ii', 'V', 'I', 'V'],
          cadences: { closed: ['V7', 'I'], open: ['IV', 'V'], deceptive: ['V7', 'vi'] }, modes: ['major'] },
        { id: 'pl-p12', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-harmony.md)', role: 'contrast', harmonicRhythm: 1, chords: ['ii', 'V', 'I', 'vi', 'ii', 'iv', 'I', 'V'],
          cadences: { closed: ['V7', 'I'], open: ['ii', 'V'], deceptive: ['V7', 'vi'] }, modes: ['major'] },
        { id: 'pl-p13', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-harmony.md)', role: 'statement', harmonicRhythm: 1, chords: ['i', 'iv', 'VII', 'III', 'VI', 'iv', 'V', 'V'],
          cadences: { closed: ['V7', 'i'], open: ['iv', 'V'], deceptive: ['V7', 'VI'] }, modes: ['minor'] },
        { id: 'pl-p14', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-harmony.md)', role: 'statement', harmonicRhythm: 1, chords: ['i', 'VI', 'iv', 'V', 'i', 'III', 'iv', 'V'],
          cadences: { closed: ['V7', 'i'], open: ['iv', 'V'], deceptive: ['V7', 'VI'] }, modes: ['minor'] },
        { id: 'pl-p15', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-harmony.md)', role: 'statement', harmonicRhythm: 1, chords: ['i', 'v', 'VI', 'III', 'iv', 'i', 'iv', 'V'],
          cadences: { closed: ['V7', 'i'], open: ['iv', 'V'], deceptive: ['V7', 'VI'] }, modes: ['minor'] },
        { id: 'pl-p16', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-harmony.md)', role: 'statement', harmonicRhythm: 1, chords: ['i', 'III', 'VII', 'iv', 'i', 'VI', 'V', 'V'],
          cadences: { closed: ['V7', 'i'], open: ['iv', 'V'], deceptive: ['V7', 'VI'] }, modes: ['minor'] },
        { id: 'pl-p17', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-harmony.md)', role: 'contrast', harmonicRhythm: 1, chords: ['iv', 'i', 'VI', 'III', 'iv', 'VI', 'V', 'V'],
          cadences: { closed: ['V7', 'i'], open: ['iv', 'V'], deceptive: ['V7', 'VI'] }, modes: ['minor'] },
        { id: 'pl-p18', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-harmony.md)', role: 'contrast', harmonicRhythm: 1, chords: ['III', 'VII', 'i', 'VI', 'iv', 'i', 'V', 'V'],
          cadences: { closed: ['V7', 'i'], open: ['iv', 'V'], deceptive: ['V7', 'VI'] }, modes: ['minor'] },
        { id: 'pl-p19', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-harmony.md)', role: 'contrast', harmonicRhythm: 1, chords: ['VI', 'iv', 'i', 'V', 'VI', 'III', 'iv', 'V'],
          cadences: { closed: ['V7', 'i'], open: ['iv', 'V'], deceptive: ['V7', 'VI'] }, modes: ['minor'] },
        { id: 'pl-p20', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-harmony.md)', role: 'statement', harmonicRhythm: 1, chords: ['I', 'IV', 'I', 'vi', 'IV', 'V', 'iii', 'vi'],
          cadences: { closed: ['V7', 'I'], open: ['IV', 'V'], deceptive: ['V7', 'vi'] }, modes: ['major'] },
        // ---- overnight 2: the modes (authored by Claude). Numerals in the mode's own scale:
        // dorian i ii III IV v vi° VII (its colour the major IV, the raised sixth), mixolydian
        // I ii iii° IV v vi VII (its colour VII, the flat seventh's chord); no V: the modal
        // cadences are VII-i, IV-i and VII-I, v-I ----
        // dorian: home and its bright IV, a VII-i close
        { id: 'pl-m1', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-modes.md)', role: 'statement', harmonicRhythm: 1, chords: ['i', 'IV', 'i', 'VII', 'III', 'IV', 'VII', 'i'],
          cadences: { closed: ['VII', 'i'], open: ['v', 'IV'], deceptive: ['VII', 'III'] }, modes: ['dorian'] },
        // dorian: down by step to IV and home, a plagal close on the mode’s colour
        { id: 'pl-m2', rev: 2, since: 2, status: 'draft', note: 'kept on re-review (docs/gates/overnight-2-review-modes.md)', role: 'statement', harmonicRhythm: 1, chords: ['i', 'VII', 'IV', 'i', 'III', 'VII', 'IV', 'i'],
          cadences: { closed: ['IV', 'i'], open: ['III', 'IV'], deceptive: ['IV', 'III'] }, modes: ['dorian'],
          history: [{ rev: 1, status: 'rejected', chords: ['i', 'VII', 'IV', 'i', 'III', 'VII', 'IV', 'i'], cadences: { closed: ['IV', 'i'], open: ['VII', 'IV'], deceptive: ['VII', 'III'] }, reason: 'review 2026-11-24 (overnight-2-review-modes.md): bar 6 VII repeated into both the open and deceptive cadences; rewritten as the review proposed' }] },
        // dorian contrast: from III, ending open on IV
        { id: 'pl-m3', rev: 2, since: 2, status: 'draft', note: 'kept on re-review (docs/gates/overnight-2-review-modes.md)', role: 'contrast', harmonicRhythm: 1, chords: ['III', 'ii', 'IV', 'i', 'v', 'III', 'VII', 'IV'],
          cadences: { closed: ['VII', 'i'], open: ['VII', 'IV'], deceptive: ['VII', 'III'] }, modes: ['dorian'],
          history: [{ rev: 1, status: 'rejected', chords: ['III', 'VII', 'IV', 'i', 'III', 'VII', 'ii', 'IV'], cadences: { closed: ['VII', 'i'], open: ['ii', 'IV'], deceptive: ['VII', 'III'] }, reason: 'review 2026-11-24 (overnight-2-review-modes.md): bars 2-6 the same as pl-m2 (a near-duplicate), VII repeated into its close; rewritten as the review proposed' }] },
        // dorian contrast: from IV, the minor v as a soft turn
        { id: 'pl-m4', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-modes.md)', role: 'contrast', harmonicRhythm: 1, chords: ['IV', 'ii', 'v', 'i', 'VII', 'III', 'ii', 'IV'],
          cadences: { closed: ['VII', 'i'], open: ['ii', 'IV'], deceptive: ['VII', 'III'] }, modes: ['dorian'] },
        // mixolydian: I VII IV I, the flat seventh’s chord as the turn
        { id: 'pl-m5', rev: 2, since: 2, status: 'draft', note: 'kept on re-review (docs/gates/overnight-2-review-modes.md)', role: 'statement', harmonicRhythm: 1, chords: ['I', 'VII', 'IV', 'I', 'vi', 'IV', 'VII', 'I'],
          cadences: { closed: ['VII', 'I'], open: ['ii', 'v'], deceptive: ['VII', 'vi'] }, modes: ['mixolydian'],
          history: [{ rev: 1, status: 'rejected', chords: ['I', 'VII', 'IV', 'I', 'vi', 'IV', 'VII', 'I'], cadences: { closed: ['VII', 'I'], open: ['IV', 'v'], deceptive: ['VII', 'vi'] }, reason: 'review 2026-11-24 (overnight-2-review-modes.md): its open cadence restarted on bar 6 IV (the B ending stalled); rewritten as the review proposed' }] },
        // mixolydian: the minor v, then VII-I
        { id: 'pl-m6', rev: 2, since: 2, status: 'draft', note: 'kept on re-review (docs/gates/overnight-2-review-modes.md)', role: 'statement', harmonicRhythm: 1, chords: ['I', 'IV', 'v', 'vi', 'IV', 'ii', 'VII', 'I'],
          cadences: { closed: ['VII', 'I'], open: ['IV', 'v'], deceptive: ['VII', 'vi'] }, modes: ['mixolydian'],
          history: [{ rev: 1, status: 'rejected', chords: ['I', 'v', 'IV', 'I', 'ii', 'IV', 'VII', 'I'], cadences: { closed: ['VII', 'I'], open: ['ii', 'v'], deceptive: ['VII', 'vi'] }, reason: 'review 2026-11-24 (overnight-2-review-modes.md): a near-duplicate of pl-m5 (6 of 8 bars); rewritten as the review proposed' }] },
        // mixolydian contrast: from vi, open on v
        { id: 'pl-m7', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-modes.md)', role: 'contrast', harmonicRhythm: 1, chords: ['vi', 'IV', 'I', 'VII', 'vi', 'ii', 'IV', 'v'],
          cadences: { closed: ['VII', 'I'], open: ['IV', 'v'], deceptive: ['VII', 'vi'] }, modes: ['mixolydian'] },
        // mixolydian contrast: from IV, open on VII
        { id: 'pl-m8', rev: 2, since: 2, status: 'rejected', reason: 're-review 2026-11-24: bars 1-6 begin and end on IV and never reach the tonic, so B sounds in the key of IV; proposed (not yet reviewed): bar 6 vi', role: 'contrast', harmonicRhythm: 1, chords: ['IV', 'VII', 'vi', 'ii', 'v', 'IV', 'ii', 'VII'],
          cadences: { closed: ['VII', 'I'], open: ['ii', 'VII'], deceptive: ['VII', 'vi'] }, modes: ['mixolydian'],
          history: [{ rev: 1, status: 'rejected', chords: ['IV', 'VII', 'I', 'vi', 'IV', 'I', 'ii', 'VII'], cadences: { closed: ['VII', 'I'], open: ['IV', 'VII'], deceptive: ['VII', 'vi'] }, reason: 'review 2026-11-24 (overnight-2-review-modes.md): home too often for a contrast (I in bars 3 and 6), a closed ending that rocks I-VII-I; rewritten as the review proposed' }] },
        // ---- overnight 2: contrasts that travel (authored by Claude; the overnight-2 Piano
        // audit: B goes nowhere harmonically). Each tonicizes a near key by its secondary
        // dominant and comes back to end open on V ----
        // to the relative minor (vi by its dominant), home through IV, open on V by V/V
        { id: 'pl-t1', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-travel.md)', role: 'contrast', harmonicRhythm: 1, chords: ['vi', 'V7/vi', 'vi', 'IV', 'I', 'ii', 'V7/V', 'V'],
          cadences: { closed: ['V7', 'I'], open: ['V7/V', 'V'], deceptive: ['V7', 'vi'] }, modes: ['major'] },
        // to IV by its dominant, its minor shade (iv), back
        { id: 'pl-t2', rev: 2, since: 2, status: 'draft', note: 'kept on re-review (docs/gates/overnight-2-review-travel.md)', role: 'contrast', harmonicRhythm: 1, chords: ['vi', 'V7/IV', 'IV', 'iv', 'iii', 'vi', 'ii', 'V'],
          cadences: { closed: ['V7', 'I'], open: ['ii', 'V'], deceptive: ['V7', 'vi'] }, modes: ['major'],
          history: [{ rev: 1, status: 'rejected', chords: ['I', 'V7/IV', 'IV', 'iv', 'I', 'vi', 'ii', 'V'], reason: 'review 2026-11-24 (overnight-2-review-travel.md): it began on I after A closed on I and came home again in bar 5 (it went nowhere); rewritten as the review proposed' }] },
        // to ii by its dominant, then down by fifths
        { id: 'pl-t3', rev: 2, since: 2, status: 'draft', note: 'kept on re-review (docs/gates/overnight-2-review-travel.md)', role: 'contrast', harmonicRhythm: 1, chords: ['IV', 'V7/ii', 'ii', 'V7/ii', 'ii', 'vi', 'IV', 'V'],
          cadences: { closed: ['V7', 'I'], open: ['IV', 'V'], deceptive: ['V7', 'vi'] }, modes: ['major'],
          history: [{ rev: 1, status: 'rejected', chords: ['IV', 'V7/ii', 'ii', 'V', 'iii', 'vi', 'IV', 'V'], reason: 'review 2026-11-24 (overnight-2-review-travel.md): the ii tonicization lasted one bar, and a half cadence in bar 4 weakened the open ending; rewritten as the review proposed' }] },
        // two tonicizations in turn: vi, then V
        { id: 'pl-t4', rev: 2, since: 2, status: 'draft', note: 'kept on re-review (docs/gates/overnight-2-review-travel.md)', role: 'contrast', harmonicRhythm: 1, chords: ['vi', 'V7/iii', 'iii', 'IV', 'vi', 'ii', 'IV', 'V'],
          cadences: { closed: ['V7', 'I'], open: ['IV', 'V'], deceptive: ['V7', 'vi'] }, modes: ['major'],
          history: [{ rev: 1, status: 'rejected', chords: ['iii', 'V7/vi', 'vi', 'V7/V', 'V', 'I', 'IV', 'V'], reason: 'review 2026-11-24 (overnight-2-review-travel.md): a near-duplicate of pl-t1 (E7-vi, D7-V), with a full close mid-B; rewritten as the review proposed' }] },
        // to the relative major (III by VII7), back through VI and iv
        { id: 'pl-t5', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-travel.md)', role: 'contrast', harmonicRhythm: 1, chords: ['III', 'V7/III', 'III', 'VI', 'iv', 'i', 'iv', 'V'],
          cadences: { closed: ['V7', 'i'], open: ['iv', 'V'], deceptive: ['V7', 'VI'] }, modes: ['minor'] },
        // to iv by its dominant, then the circle of fifths home
        { id: 'pl-t6', rev: 1, since: 2, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-travel.md)', role: 'contrast', harmonicRhythm: 1, chords: ['i', 'V7/iv', 'iv', 'VII', 'III', 'VI', 'iv', 'V'],
          cadences: { closed: ['V7', 'i'], open: ['iv', 'V'], deceptive: ['V7', 'VI'] }, modes: ['minor'] },
        // to VI by its dominant, then down to iv and V
        { id: 'pl-t7', rev: 2, since: 2, status: 'draft', note: 'kept on re-review (docs/gates/overnight-2-review-travel.md)', role: 'contrast', harmonicRhythm: 1, chords: ['VI', 'iv', 'V7/v', 'v', 'VI', 'III', 'iv', 'V'],
          cadences: { closed: ['V7', 'i'], open: ['iv', 'V'], deceptive: ['V7', 'VI'] }, modes: ['minor'],
          history: [{ rev: 1, status: 'rejected', chords: ['VI', 'V7/VI', 'VI', 'III', 'iv', 'i', 'iv', 'V'], reason: 'review 2026-11-24 (overnight-2-review-travel.md): a near-duplicate of pl-t5 (bars 5-8 the same); rewritten as the review proposed' }] },
        // the minor contrasting B: starts on VI, away from home, ends open on V (added with the
        // first wiring, 2026-11-23: NOT YET REVIEWED)
        { id: 'pl-p5', rev: 1, status: 'unreviewed', role: 'contrast', harmonicRhythm: 1, chords: ['VI', 'III', 'VII', 'i', 'iv', 'i', 'iv', 'V'],
          cadences: { closed: ['V7', 'i'], open: ['iv', 'V'], deceptive: ['V7', 'VI'] }, modes: ['minor'] },
        // the contrasting B: starts away from home, a borrowed iv as its one colour
        { id: 'pl-p4', rev: 1, role: 'contrast', harmonicRhythm: 1, chords: ['IV', 'I', 'vi', 'iii', 'IV', 'iv', 'I', 'V'],
          cadences: { closed: ['V7', 'I'], open: ['IV', 'V'], deceptive: ['V7', 'vi'] }, modes: ['major'] },
    ],

    // two-bar melodic cells: the hook material; assembly states, repeats, varies, closes
    cells:
    [
        // a rising sigh: up to the fifth and a step back, then a breath
        { id: 'pl-c1', rev: 2, status: 'draft', note: 'accepted with notes on re-review (docs/gates/pass-3-library-review.md)', role: 'statement', register: [0, 12],
          notes: [[0, 'c', 0, 4, .55], [4, 's', 1, 4, .5], [8, 'c', 2, 6, .62], [14, 'a', -1, 2, .45], [16, 'c', 1, 8, .5], [24, 'r', 0, 8, 0]],
          history: [{ rev: 1, change: "step 14 was a scale step down, leaping into bar 2 (a tritone over some chords, review 2026-11-23): now a chromatic approach from below into bar 2's third" }] },
        // the answer: the same rhythm, falling, and closing on the root
        { id: 'pl-c2', rev: 2, status: 'rejected', reason: 're-review 2026-11-23: an approach from a fixed side only moves the leap before it (a tritone when the target is a fourth above); needs a new note kind approaching from the side the line arrives; over V7-I the leading tone now overshoots (B Db C)', role: 'answer', register: [0, 12],
          notes: [[0, 'c', 2, 4, .55], [4, 's', -1, 4, .5], [8, 'c', 1, 6, .52], [14, 'a', 1, 2, .42], [16, 'c', 0, 8, .48], [24, 'r', 0, 8, 0]],
          history: [{ rev: 1, change: "step 14 was a scale step down (B4-F5 tritone leap over pl-p3, review): now a chromatic approach from above into bar 2's root" }] },
        // a long note and a turn: stillness, then motion into the next bar
        { id: 'pl-c3', rev: 1, role: 'statement', register: [4, 16],
          notes: [[0, 'c', 5, 12, .58], [12, 's', 1, 2, .45], [14, 's', -1, 2, .42], [16, 'c', 4, 4, .5], [20, 's', -1, 4, .46], [24, 'c', 2, 8, .44]] },
        // a leap of a sixth and a stepwise return: the climax cell
        { id: 'pl-c4', rev: 1, role: 'climax', register: [0, 16],
          notes: [[0, 'c', 1, 4, .55], [4, 'c', 5, 8, .7], [12, 's', -1, 4, .6], [16, 's', -1, 4, .55], [20, 's', -1, 4, .5], [24, 'c', 2, 8, .5]] },
        // a chromatic lean into the third: tension resolved on the strong beat
        { id: 'pl-c5', rev: 2, status: 'draft', note: 'accepted with notes on re-review (docs/gates/pass-3-library-review.md)', role: 'answer', register: [0, 12],
          notes: [[0, 'c', 2, 6, .5], [6, 's', -1, 1, .44], [7, 'a', -1, 1, .4], [8, 'c', 1, 8, .52], [16, 'c', 0, 12, .46], [28, 'r', 0, 4, 0]],
          history: [{ rev: 1, status: 'rejected', reason: 'review 2026-11-23: its chromatic D#4 landed ON beat 3 against the accompaniment E4', change: "the approach is now the sixteenth before beat 3 and resolves onto the third on the beat" }] },
        // the closing cell: falls to the root and holds (a cadence by itself)
        { id: 'pl-c6', rev: 2, status: 'draft', note: 'accepted with notes on re-review (docs/gates/pass-3-library-review.md)', role: 'cadence', register: [0, 9],
          notes: [[0, 'c', 2, 4, .5], [4, 's', -1, 4, .46], [8, 's', -1, 4, .44], [12, 's', -1, 4, .42], [16, 'c', 0, 16, .42]],
          history: [{ rev: 1, status: 'rejected', reason: 'review 2026-11-23: its root fell on step 12 (bar 1 chord) and was held into bar 2: over V7-I it held G under I', change: "the root is now on step 16, the tonic bar: down the scale from the fifth into it" }] },
        // ---- overnight 2: 3/4 cells for the waltz (authored by Claude; two bars of 12
        // sixteenths, beats on 0, 4, 8; a waltz melody leans on beat 1 and moves on 2 and 3) ----
        // a long fifth, the third on beat 3, then the octave's root: a rising first phrase
        { id: 'pl-w1', rev: 2, since: 2, meter: 3, status: 'draft', note: 'kept on re-review (docs/gates/overnight-2-review-waltz.md)', role: 'statement', register: [0, 12],
          notes: [[0, 'c', 2, 8, .58], [8, 'c', 1, 4, .48], [12, 'c', 4, 6, .56], [18, 's', -1, 2, .44], [20, 'r', 0, 4, 0]],
          history: [{ rev: 1, status: 'rejected', reason: 'review 2026-11-24 (overnight-2-review-waltz.md): the beat-3 scale step was a flat sixth over i in minor (10 of 22 openings), left by leap; fixed as the review proposed: beat 3 the third of the chord' }] },
        // a turn around the fifth, down to the third, the next chord's third held
        { id: 'pl-w2', rev: 1, since: 2, meter: 3, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-waltz.md)', role: 'statement', register: [0, 12],
          notes: [[0, 'c', 2, 4, .56], [4, 's', 1, 2, .46], [6, 's', -1, 2, .44], [8, 'c', 1, 4, .5], [12, 'c', 1, 8, .56], [20, 'r', 0, 4, 0]] },
        // the answer: a held third, a step down, the root held
        { id: 'pl-w3', rev: 1, since: 2, meter: 3, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-waltz.md)', role: 'answer', register: [0, 9],
          notes: [[0, 'c', 1, 8, .52], [8, 's', -1, 4, .46], [12, 'c', 0, 8, .5], [20, 'r', 0, 4, 0]] },
        // the climb: up the triad, a step to the peak on the next downbeat, a step down
        { id: 'pl-w4', rev: 2, since: 2, meter: 3, status: 'draft', note: 'kept on re-review (docs/gates/overnight-2-review-waltz.md)', role: 'climax', register: [0, 10],
          notes: [[0, 'c', 0, 4, .6], [4, 'c', 1, 4, .62], [8, 'c', 2, 4, .66], [12, 's', 1, 8, .72], [20, 's', -1, 4, .6]],
          history: [{ rev: 1, status: 'rejected', reason: 'review 2026-11-24: the climb spanned up to 24 semitones (G3 to E6), a major seventh leap, its bar-2 peak not the highest in 16 of 39; fixed as the review proposed: up the triad, a step to the peak on the downbeat' }] },
        // the close: down the scale from the fifth, the root held on the next downbeat
        { id: 'pl-w5', rev: 1, since: 2, meter: 3, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-waltz.md)', role: 'cadence', register: [0, 9],
          notes: [[0, 'c', 2, 4, .52], [4, 's', -1, 4, .46], [8, 's', -1, 4, .44], [12, 'c', 0, 8, .48], [20, 'r', 0, 4, 0]] },
    ],

    // left hand, one bar, over the bar's chord: [step, chordTone (as cells), length, velocity];
    // octave -1 below the melody's octave, roots in octave -2 (assembly)
    accompaniments:
    [
        // open fifths and a tenth, rolled: wide, sparse (no close low thirds)
        { id: 'pl-a1', rev: 1, density: 'sparse', notes: [[0, -4, 16, .5], [4, 2, 12, .38], [8, 5, 8, .36]] },
        // a slow rocking: root, fifth, tenth, fifth
        { id: 'pl-a2', rev: 2, density: 'flowing', notes: [[0, -4, 16, .5], [4, -2, 8, .36], [8, 1, 8, .38], [12, -2, 4, .34]],
          history: [{ rev: 1, change: 'the fifth at step 4 rang 12 sixteenths into its own restrike at step 12: shortened to 8 (2026-11-24, Antigravity)' }] },
        // a held chord on the downbeat, a breath, an echo of the fifth
        { id: 'pl-a3', rev: 1, density: 'still', notes: [[0, -4, 12, .48], [0, 2, 12, .34], [0, 5, 12, .34], [12, 2, 4, .3]] },
        // ---- overnight 2: 3/4 left hands (authored by Claude; a bar of 12 sixteenths) ----
        // the low root held, the chord placed on beat 2 and held (the Gymnopedie's left hand);
        // also the waltz's held bar, where the left hand "rests"
        { id: 'pl-w6', rev: 1, since: 2, meter: 3, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-waltz.md)', density: 'still', notes: [[0, -4, 12, .48], [4, 1, 8, .33], [4, 2, 8, .33], [4, 4, 8, .31]] },
        // the waltz, softly: the root, then the third and fifth on beat 2, the fifth and octave on 3 (a rocking, not an oom-pah)
        { id: 'pl-w7', rev: 2, since: 2, meter: 3, status: 'draft', note: 'kept on re-review (docs/gates/overnight-2-review-waltz.md)', density: 'sparse', notes: [[0, -4, 12, .48], [4, 1, 4, .34], [4, 2, 4, .34], [8, 2, 4, .28], [8, 4, 4, .28]],
          history: [{ rev: 1, status: 'rejected', reason: 'review 2026-11-24: oom-pah-pah, the same detached dyad on beats 2 and 3 (march-like); fixed as the review proposed: both a full beat, beat 3 lighter on the fifth and octave' }] },
        // a broken chord in eighths: root, fifth, octave, tenth, octave, fifth
        { id: 'pl-w8', rev: 1, since: 2, meter: 3, status: 'draft', note: 'kept on review (docs/gates/overnight-2-review-waltz.md)', density: 'flowing', notes: [[0, -4, 12, .48], [2, 2, 2, .34], [4, 4, 2, .36], [6, 5, 2, .34], [8, 4, 2, .36], [10, 2, 2, .32]] },
    ],
};
