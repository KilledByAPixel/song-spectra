'use strict';

///////////////////////////////////////////////////////////////////////////////
// library/progressions.js - 8-bar chord progressions with an arc (overnight 6, A2): an open first
// half, a different second half, and a close or a deliberate turn at bar 8 that leads back to
// bar 1. Original arrangements of common-practice material, authored by Claude.
//
// libraryProgressions: for the seven-note scales.
//   id     stable: mode (mj mn do mx), role (v c b), a name
//   moods  as blocks.js blockProgressions: bright dark dreamy heroic nostalgic
//   mode   the scale the numerals are counted in (tables.js musicScales)
//   role   'verse' | 'chorus' | 'bridge' (a bridge starts off the tonic; its last bar leads home)
//   chords eight bars; a bar is one numeral (harmony.js harmonyParse), or two for a change at the
//          half bar. The same numeral twice in a row is one chord held.
//   pedal  true: the bass holds the tonic under every chord
//   tags   ['twoFive']: a jazz progression of ii-V turnarounds, drawn only by a style whose table asks for
//          them (twoFive: Jazz-hop), never by the others (overnight 10)
//   note   what it does, for a reader
// Numerals are counted in the song's OWN scale: minor's VI and VII need no flat, its leading-tone
// chord is #vii°, and dorian's lowered sixth is bVI. 6 is first inversion, 64 second; after a 7
// they read V76 (V7 in first inversion). There is no sus in the grammar: I64 V stands for it.
//
// libraryProgressions5: for the five-note scales: scale degrees 0..4, each chord stacked from the
// scale's own degrees (root, +1, +3), so the same numbers give another colour in each scale.
//
// status 'rejected' (with its reason): kept for the record, never drawn.
//
// Called from: arrange.js arrangeProgression (both banks).
///////////////////////////////////////////////////////////////////////////////

const libraryProgressions =
[
    // ---- major, verse ----
    { id: 'mj-v-lantern', moods: ['nostalgic', 'dreamy'], mode: 'major', role: 'verse', chords: ['I', 'V6', 'vi', 'iii6', 'IV', 'I6', 'ii7', 'V'], note: 'the bass walks down the scale under it all, then turns up to V' },
    { id: 'mj-v-open-road', moods: ['bright', 'heroic'], mode: 'major', role: 'verse', chords: ['I', 'I', 'IV', 'V', 'vi', 'IV', 'ii', 'V'], note: 'tonic held two bars, half close, then darker chords to a second V' },
    { id: 'mj-v-climb', moods: ['bright', 'heroic'], mode: 'major', role: 'verse', chords: ['I', 'ii7', 'I6', 'IV', 'V', 'vi', 'IV', 'V'], note: 'hopeful: the bass climbs a step a bar for six bars' },
    { id: 'mj-v-window', moods: ['bright', 'dreamy'], mode: 'major', role: 'verse', chords: ['I', 'iii', 'IV', 'V', 'I', 'iii', 'vi', ['IV', 'V']], note: 'a question, the same again turned to vi, a quickened turn' },
    { id: 'mj-v-photograph', moods: ['nostalgic', 'dreamy'], mode: 'major', role: 'verse', chords: ['I', 'iii', 'IV', 'iv7', 'I', 'vi', 'ii7', 'V'], note: 'aching: the borrowed iv darkens bar 4' },
    { id: 'mj-v-late-bus', moods: ['nostalgic', 'dreamy'], mode: 'major', role: 'verse', chords: ['Imaj7', 'vi7', 'ii7', 'V7', 'iii7', 'V7/ii', 'ii7', 'V7'], note: 'lazy jazz: a turnaround, then the longer way round through V7/ii' },
    { id: 'mj-v-armchair', moods: ['nostalgic', 'dreamy'], mode: 'major', role: 'verse', chords: ['IVmaj7', 'iii7', 'ii7', 'iii7', 'IVmaj7', 'V7/vi', 'vi7', ['ii7', 'V7']], note: 'sevenths rocking by step, never landing on the tonic; a quick ii V turns it' },
    { id: 'mj-v-village', moods: ['bright', 'heroic'], mode: 'major', role: 'verse', chords: ['I', 'V', 'IV', 'V', 'ii', 'vi', 'IV', 'V'], pedal: true, note: 'a drone under plain chords' },
    { id: 'mj-v-ruins', moods: ['dark', 'dreamy'], mode: 'major', role: 'verse', chords: ['I', 'iv7', 'I', 'bVI', 'I', 'ii', 'iv7', 'V'], note: 'mysterious: minor shadows fall across a major home' },
    { id: 'mj-v-fog', moods: ['dark', 'dreamy'], mode: 'major', role: 'verse', chords: ['I', 'v', 'IV', 'iv7', 'I6', 'ii', 'IV', 'V'], note: 'mysterious: an inner line sinks by semitones, then daylight' },
    { id: 'mj-v-banner', moods: ['heroic', 'bright'], mode: 'major', role: 'verse', chords: ['I', 'V', 'bVII', 'IV', 'I', 'V', 'ii', 'V'], note: 'bVII broadens the first half, ii V answers it' },
    { id: 'mj-v-march-out', moods: ['heroic'], mode: 'major', role: 'verse', chords: ['I', 'IV', 'vi', 'V', 'I', 'IV', 'bVI', 'bVII'], note: 'triumphant: bVI bVII marches back into bar 1' },
    { id: 'mj-v-letters', moods: ['nostalgic', 'dreamy'], mode: 'major', role: 'verse', chords: ['vi', 'iii', 'IV', 'I6', 'ii', 'iii', 'IV', 'V'], note: 'from the relative minor; the second half climbs by step' },
    { id: 'mj-v-slow-dawn', moods: ['dreamy', 'bright'], mode: 'major', role: 'verse', chords: ['Imaj7', 'Imaj7', 'iii7', 'iii7', 'IVmaj7', 'IVmaj7', 'vi7', 'V'], note: 'modal and still: a chord every two bars, quicker at the turn' },
    { id: 'mj-v-farewell', moods: ['nostalgic'], mode: 'major', role: 'verse', chords: ['I', 'iii', 'V7/IV', 'IV', 'iv7', 'I6', 'ii7', 'V7'], note: 'aching: the line falls 8 7 b7 6 b6 5' },
    { id: 'mj-v-undertow', moods: ['dark', 'nostalgic'], mode: 'major', role: 'verse', chords: ['vi', 'V', 'IV', 'V/vi', 'vi', 'ii', 'IV', 'V'], note: 'minor-leaning: V of vi asks at bar 4, the home V at bar 8 opens it' },
    { id: 'mj-v-market', moods: ['bright', 'nostalgic'], mode: 'major', role: 'verse', chords: ['I', 'vi', 'ii', 'V', 'I6', 'IV', 'V/V', 'V'], note: 'a half close, then a stronger one through V/V' },

    // ---- major, chorus ----
    { id: 'mj-c-wings', moods: ['bright', 'heroic'], mode: 'major', role: 'chorus', chords: ['IV', 'I6', 'V', 'vi', 'IV', 'I6', 'ii', ['V', 'V7']], note: 'starts in the air on IV, holds the root-position tonic back' },
    { id: 'mj-c-summit', moods: ['heroic', 'bright'], mode: 'major', role: 'chorus', chords: ['I', 'V', 'ii', 'IV', 'vi', 'iii', 'IV', 'V'], note: 'broad: roots in fifths twice over, then IV V' },
    { id: 'mj-c-victory', moods: ['heroic'], mode: 'major', role: 'chorus', chords: ['I', 'iii', 'IV', 'V', 'vi', 'bVI', 'bVII', 'I'], note: 'triumphant: closes by bVI bVII I' },
    { id: 'mj-c-city-lights', moods: ['nostalgic', 'dreamy'], mode: 'major', role: 'chorus', chords: ['IVmaj7', 'V7', 'iii7', 'vi7', 'ii7', 'iii7', 'IVmaj7', ['V7', 'I']], note: 'bright to dark, then a climb by step to a quick close' },
    { id: 'mj-c-tide', moods: ['dreamy', 'nostalgic'], mode: 'major', role: 'chorus', chords: ['I', 'iii', 'vi', 'IV', 'I', 'IV', 'iv7', 'I'], note: 'aching: the second time IV turns minor and closes plagally' },
    { id: 'mj-c-homeward', moods: ['bright', 'nostalgic'], mode: 'major', role: 'chorus', chords: ['I', 'IV', 'I6', 'V', 'vi', 'IV', ['I64', 'V'], 'I'], note: 'a question and answer period, full close', status: 'rejected', reason: 'the same song as mj-c-gate-opens with two chords moved' },
    { id: 'mj-c-storm-front', moods: ['dark', 'heroic'], mode: 'major', role: 'chorus', chords: ['vi', 'IV', 'V', 'V/vi', 'vi', 'IV', 'bVII', 'V'], note: 'a minor drive that keeps refusing home' },
    { id: 'mj-c-siege', moods: ['dark', 'heroic'], mode: 'major', role: 'chorus', chords: ['I', 'bVII', 'bVI', 'V', 'vi', 'bVII', 'IV', 'V'], note: 'a falling borrowed bass, then a rise from vi that lands on the bright IV' },
    { id: 'mj-c-roundabout', moods: ['dreamy', 'nostalgic'], mode: 'major', role: 'chorus', chords: ['ii7', 'V7', 'Imaj7', 'vi7', 'ii7', 'V7', 'iii7', 'V7/ii'], note: 'lazy jazz: two ii Vs, the second evades and turns round again' },
    { id: 'mj-c-first-light', moods: ['bright'], mode: 'major', role: 'chorus', chords: ['I', 'vi', 'V/V', 'V', 'IV', 'iii', 'ii', 'V'], note: 'hopeful: a raised fourth lifts bar 3, then a fall by step' },
    { id: 'mj-c-anthem', moods: ['heroic', 'bright'], mode: 'major', role: 'chorus', chords: ['I', 'V6', 'vi', 'iii', 'IV', 'V', 'bVII', 'IV'], note: 'a falling bass, then the wide bVII IV I' },
    { id: 'mj-c-halo', moods: ['dreamy'], mode: 'major', role: 'chorus', chords: ['I', 'V', 'IV', 'vi', 'IV', 'iv7', 'I', 'V'], pedal: true, note: 'a pedal holds still while IV becomes iv' },
    { id: 'mj-c-ghost', moods: ['dark', 'dreamy'], mode: 'major', role: 'chorus', chords: ['IV', 'iv7', 'I6', 'vi', 'ii', 'iv7', ['I64', 'V'], 'vi'], note: 'iv twice, and a deceptive close' },
    { id: 'mj-c-parade', moods: ['bright', 'nostalgic'], mode: 'major', role: 'chorus', chords: ['IV', 'vi', 'I', 'V', 'IV', 'vi', 'ii', 'V7'], note: 'no close: ii V instead of the tonic turns back to IV' },
    { id: 'mj-c-oath', moods: ['dark'], mode: 'major', role: 'chorus', chords: ['vi', 'ii', 'V/vi', 'vi', 'IV', 'I6', 'ii', 'V/vi'], note: 'the relative minor rules; a bright glimpse at bar 6' },
    { id: 'mj-c-gate-opens', moods: ['bright', 'heroic'], mode: 'major', role: 'chorus', chords: ['I', 'I6', 'IV', 'V', 'vi', 'IV', ['ii', 'V'], 'I'], note: 'plain and strong: a rising bass, a quick cadence, home' },

    // ---- major, bridge ----
    { id: 'mj-b-lookout', moods: ['bright', 'heroic'], mode: 'major', role: 'bridge', chords: ['IV', 'V', 'vi', 'I6', 'IV', 'V/V', 'V', 'V'], note: 'climbs through V/V to a held dominant' },
    { id: 'mj-b-attic', moods: ['nostalgic', 'dreamy'], mode: 'major', role: 'bridge', chords: ['vi', 'iii', 'IV', 'I6', 'ii', 'vi', 'IV', 'V'], note: 'the minor side of the key, then home by IV V', status: 'rejected', reason: 'mj-v-letters with one chord changed: a bridge that does not travel' },
    { id: 'mj-b-stairs-down', moods: ['dark', 'nostalgic'], mode: 'major', role: 'bridge', chords: ['vi', 'V', 'IV', 'iii', 'ii', 'vi', 'V/V', 'V'], note: 'falls five steps from vi, then home by fifths' },
    { id: 'mj-b-cigarette', moods: ['dreamy', 'nostalgic'], mode: 'major', role: 'bridge', chords: ['iii7', 'vi7', 'ii7', 'V7', 'iii7', 'vi7', 'iv7', 'V'], note: 'lazy jazz: fifths, the second round shaded by iv' },
    { id: 'mj-b-fleet', moods: ['heroic', 'dark'], mode: 'major', role: 'bridge', chords: ['bVI', 'bVI', 'bVII', 'bVII', 'I6', 'IV', 'ii', 'V'], note: 'two big borrowed chords held, then the key returns from its third' },
    { id: 'mj-b-underworld', moods: ['dark', 'heroic'], mode: 'major', role: 'bridge', chords: ['bVI', 'bIII', 'bVII', 'V', 'vi', 'IV', 'ii', 'V'], note: 'four bars in the parallel minor, four walking out of it' },
    { id: 'mj-b-float', moods: ['dreamy', 'bright'], mode: 'major', role: 'bridge', chords: ['IVmaj7', 'IVmaj7', 'iii7', 'iii7', 'ii7', 'iii7', 'IVmaj7', 'V'], note: 'hangs without a tonic, then quickens upward' },
    { id: 'mj-b-kite', moods: ['bright', 'nostalgic'], mode: 'major', role: 'bridge', chords: ['ii', 'V', 'iii', 'vi', 'ii', 'V/V', 'IV', ['I64', 'V']], note: 'a sequence rising a step; V/V sinks to IV before a sus-like cadence' },
    { id: 'mj-b-crossroads', moods: ['bright', 'nostalgic', 'heroic'], mode: 'major', role: 'bridge', chords: ['V/vi', 'vi', 'IV', 'I6', 'V/V', 'V', 'ii7', 'V'], note: 'two secondary dominants open two doors' },
    { id: 'mj-b-moonless', moods: ['dark', 'dreamy'], mode: 'major', role: 'bridge', chords: ['iv7', 'I64', 'iv7', 'V/vi', 'vi', 'IV', 'ii', 'V'], note: 'the flat sixth of iv is respelled as the leading tone of vi' },
    { id: 'mj-b-mine-shaft', moods: ['dark'], mode: 'major', role: 'bridge', chords: ['iii', 'vi', 'iii', 'IV', 'iii', 'ii', 'iii', 'V'], note: 'keeps falling back onto iii', status: 'rejected', reason: 'iii every other bar: goes nowhere, and iii V does not prepare the return' },
    { id: 'mj-b-horizon', moods: ['heroic', 'bright'], mode: 'major', role: 'bridge', chords: ['IV', 'IV', 'V', 'V', 'vi', 'vi', 'bVII', 'V'], note: 'triumphant build: two bars a step, then bVII and V' },

    // ---- minor, verse ----
    { id: 'mn-v-rampart', moods: ['heroic', 'dark'], mode: 'minor', role: 'verse', chords: ['i', 'VII', 'VI', 'VII', 'i', 'VII', 'iv', 'V'], note: 'the rocking bass, then a real dominant' },
    { id: 'mn-v-lament', moods: ['dark', 'nostalgic'], mode: 'minor', role: 'verse', chords: ['i', 'v6', 'iv6', 'V', 'i', 'VII', 'VI', ['iv', 'V']], note: 'the bass falls 8 7 6 5; again in root position with a quick turn' },
    { id: 'mn-v-caravan', moods: ['nostalgic', 'heroic'], mode: 'minor', role: 'verse', chords: ['i', 'III', 'VII', 'iv', 'VI', 'III', 'iv', 'V'], note: 'opens to the relative major, closes on V' },
    { id: 'mn-v-deep-water', moods: ['dreamy', 'dark'], mode: 'minor', role: 'verse', chords: ['i', 'i', 'VI', 'VI', 'iv', 'iv', 'VII', 'v'], note: 'slow: two bars a chord, quicker at the end' },
    { id: 'mn-v-fifths', moods: ['nostalgic'], mode: 'minor', role: 'verse', chords: ['i', 'iv', 'VII', 'III', 'VI', 'iiø7', 'V', 'V'], note: 'the whole circle of fifths, a held V at its end' },
    { id: 'mn-v-rain-tape', moods: ['dreamy', 'nostalgic'], mode: 'minor', role: 'verse', chords: ['i7', 'VImaj7', 'i7', 'iv7', 'v7', 'iv7', 'VImaj7', ['iiø7', 'V7']], note: 'lazy jazz in minor; a half-bar ii V turns it' },
    { id: 'mn-v-ember', moods: ['heroic', 'dark'], mode: 'minor', role: 'verse', chords: ['i', 'III', 'IV', 'VI', 'i', 'III', ['IV', 'iv'], 'V'], note: 'the raised sixth of IV slides down to the lowered one' },
    { id: 'mn-v-ash', moods: ['dark', 'dreamy'], mode: 'minor', role: 'verse', chords: ['i', 'VI', 'v', 'iv', 'i', 'VI', 'III', 'VII'], note: 'falls by step, then opens on III VII' },
    { id: 'mn-v-engine', moods: ['dark', 'heroic'], mode: 'minor', role: 'verse', chords: ['i', 'VI', 'VII', 'iv', 'i', 'VI', 'iv', 'VII'], pedal: true, note: 'chords move over a tonic that will not' },
    { id: 'mn-v-clearing', moods: ['bright', 'nostalgic'], mode: 'minor', role: 'verse', chords: ['III', 'VII', 'i', 'VI', 'III', 'VII', 'iv', 'VII'], note: 'hopeful: lives in the relative major' },
    { id: 'mn-v-ascent', moods: ['bright', 'heroic'], mode: 'minor', role: 'verse', chords: ['i', 'VII6', 'i6', 'iv', 'v', 'VI', 'iv', 'VII'], note: 'hopeful: the bass climbs from 1 to 6' },
    { id: 'mn-v-drift', moods: ['dreamy'], mode: 'minor', role: 'verse', chords: ['VImaj7', 'VImaj7', 'i7', 'v7', 'iv7', 'iv7', 'VImaj7', 'VII'], note: 'starts away from home, only passes through it, then rises by step' },
    { id: 'mn-v-crypt', moods: ['dark'], mode: 'minor', role: 'verse', chords: ['i', 'i', 'iv', 'V', 'i', 'VI', 'bII6', 'V'], note: 'a half close, then the Neapolitan makes it worse' },
    { id: 'mn-v-chromatic-fall', moods: ['nostalgic', 'dark'], mode: 'minor', role: 'verse', chords: ['i', 'V6', 'v6', 'IV6', 'VI', 'III6', 'iv', 'V'], note: 'aching: the bass falls by semitones from 8 to 5' },
    { id: 'mn-v-alarm', moods: ['dark'], mode: 'minor', role: 'verse', chords: ['i', 'i', 'VI', 'V76', 'i', 'iv', 'V76', 'V'], note: 'an alarm: V7 over its leading tone, held whole bars, pressing on the tonic' },
    { id: 'mn-v-new-coat', moods: ['bright', 'heroic'], mode: 'minor', role: 'verse', chords: ['i', 'VII', 'III', 'III', 'iv', 'VI', 'VII', 'VII'], note: 'hopeful: settles on III, then a long VII' },
    { id: 'mn-v-sonar', moods: ['dreamy', 'dark'], mode: 'minor', role: 'verse', chords: ['i', 'v', 'i', 'v', 'VI', 'v', 'iv', 'v'], note: 'modal and still: v keeps answering' },

    // ---- minor, chorus ----
    { id: 'mn-c-charge', moods: ['heroic', 'dark'], mode: 'minor', role: 'chorus', chords: ['VI', 'VII', 'i', 'III', 'VI', 'VII', 'iv', 'V'], note: 'arrives at i in bar 3, and asks for it at bar 8' },
    { id: 'mn-c-headlights', moods: ['heroic', 'nostalgic'], mode: 'minor', role: 'chorus', chords: ['i', 'VI', 'III', 'VII', 'iv', 'VI', 'V', 'i'], note: 'the night drive, then a true close' },
    { id: 'mn-c-old-film', moods: ['nostalgic'], mode: 'minor', role: 'chorus', chords: ['VI', 'VII', 'v', 'i6', 'VI', 'VII', 'III', 'V'], note: 'aching: V falls deceptively back to VI' },
    { id: 'mn-c-open-sky', moods: ['bright', 'heroic'], mode: 'minor', role: 'chorus', chords: ['III', 'VII', 'iv', 'VI', 'III', 'v', 'VI', 'VII'], note: 'hopeful: all relative major; the second half climbs by step and stays open' },
    { id: 'mn-c-procession', moods: ['heroic', 'dreamy'], mode: 'minor', role: 'chorus', chords: ['i', 'v', 'VI', 'III', 'iv', 'i6', 'VI', 'VII'], note: 'paired falls in fourths, then VI VII' },
    { id: 'mn-c-black-sun', moods: ['dark'], mode: 'minor', role: 'chorus', chords: ['i', 'bII', 'i', 'VI', 'iv', 'bII', 'V', 'i'], note: 'the flat second presses on the tonic; hard close' },
    { id: 'mn-c-glass', moods: ['dreamy'], mode: 'minor', role: 'chorus', chords: ['VImaj7', 'v7', 'iv7', 'III6', 'VImaj7', 'v7', 'IIImaj7', 'VII'], note: 'sevenths falling by step, then a sudden window' },
    { id: 'mn-c-iron', moods: ['dark', 'heroic'], mode: 'minor', role: 'chorus', chords: ['i', 'VII', 'IV', 'iv', 'i', 'VII', 'VI', 'V'], note: 'one line falls 7 6 b6 5 through the first half' },
    { id: 'mn-c-crown', moods: ['heroic', 'bright'], mode: 'minor', role: 'chorus', chords: ['i', 'VI', 'iv', 'V', 'VI', 'VI', 'VII', 'I'], note: 'triumphant: VI VII climbs to a major tonic, kept for the last bar' },
    { id: 'mn-c-neon', moods: ['nostalgic', 'dreamy'], mode: 'minor', role: 'chorus', chords: ['iv7', 'v7', 'VImaj7', 'IIImaj7', 'iv7', ['iiø7', 'V7'], 'i7', 'i7'], note: 'lazy jazz: climbs away, a quick minor ii V home' },
    { id: 'mn-c-letdown', moods: ['dark', 'nostalgic'], mode: 'minor', role: 'chorus', chords: ['i', 'VII', 'v', 'VI', 'iv', 'VII', 'III', 'V'], note: 'never settles; relief at bar 7 is taken back' },
    { id: 'mn-c-pursuit', moods: ['dark', 'heroic'], mode: 'minor', role: 'chorus', chords: ['i', 'i', 'VI', 'VII', 'iv', 'iv', 'V', 'V'], note: 'long tonic, long dominant' },
    { id: 'mn-c-daybreak', moods: ['bright', 'nostalgic'], mode: 'minor', role: 'chorus', chords: ['VI', 'III', 'VII', 'iv', 'VI', 'III', ['iv', 'VII'], 'III'], note: 'hopeful: closes on the relative major' },
    { id: 'mn-c-harbour', moods: ['bright', 'nostalgic', 'dreamy'], mode: 'minor', role: 'chorus', chords: ['iv', 'VII', 'III', 'VI', 'iv', 'i6', 'VI', 'VII'], note: 'fifths, then a rise by step' },

    // ---- minor, bridge ----
    { id: 'mn-b-plateau', moods: ['heroic', 'bright'], mode: 'minor', role: 'bridge', chords: ['VI', 'VI', 'VII', 'VII', 'III', 'III', 'iv', 'V'], note: 'wide two-bar steps to the relative major, then back' },
    { id: 'mn-b-confession', moods: ['dark', 'nostalgic'], mode: 'minor', role: 'bridge', chords: ['iv', 'i6', 'VI', 'III', 'VI', 'iv', 'V/V', 'V'], note: 'iv rises by semitones into V/V, which tightens into the dominant' },
    { id: 'mn-b-meadow', moods: ['bright', 'nostalgic'], mode: 'minor', role: 'bridge', chords: ['III', 'VII', 'VI', 'III6', 'iv', 'VI', 'VII', 'V'], note: 'relative major with a falling bass; VII hardens to V' },
    { id: 'mn-b-abyss', moods: ['dark'], mode: 'minor', role: 'bridge', chords: ['iv', 'iv', 'bII', 'bII', 'VI', 'iv', 'V', 'V'], note: 'sinks to the Neapolitan, then a long V' },
    { id: 'mn-b-slow-glass', moods: ['dreamy', 'nostalgic'], mode: 'minor', role: 'bridge', chords: ['VImaj7', 'IIImaj7', 'iv7', 'v7', 'VImaj7', 'v7', 'iv7', 'VII'], note: 'floats up, floats down, VII at the door' },
    { id: 'mn-b-recall', moods: ['nostalgic', 'heroic', 'bright'], mode: 'minor', role: 'bridge', chords: ['VII', 'III', 'V/iv', 'iv', 'VII', 'III', 'VI', 'V'], note: 'the tonic turned major pulls to iv' },
    { id: 'mn-b-cave', moods: ['dark', 'dreamy'], mode: 'minor', role: 'bridge', chords: ['v', 'VI', 'v', 'iv', 'v', 'VI', 'VII', 'V'], note: 'mysterious: circles v, then rises out' },
    { id: 'mn-b-skylight', moods: ['heroic', 'bright'], mode: 'minor', role: 'bridge', chords: ['IV', 'VII', 'IV', 'VI', 'III', 'VII', 'iv', 'V'], note: 'the dorian IV lets light in, then the minor iv shuts it' },
    { id: 'mn-b-last-stand', moods: ['dark', 'heroic'], mode: 'minor', role: 'bridge', chords: ['III', 'v', 'VI', 'iv', 'VII', 'VI', ['iv', 'V/V'], 'V'], note: 'falls in thirds, quick V/V at the end' },
    { id: 'mn-b-afterglow', moods: ['dreamy', 'bright'], mode: 'minor', role: 'bridge', chords: ['iv7', 'iv7', 'VII', 'VII', 'VImaj7', 'VImaj7', 'v7', 'VII'], note: 'modal and still: two bars a chord' },

    // ---- dorian, verse ----
    { id: 'do-v-back-room', moods: ['nostalgic', 'dreamy'], mode: 'dorian', role: 'verse', chords: ['i7', 'IV7', 'i7', 'v7', 'IIImaj7', 'IV7', 'ii7', 'VII'], note: 'lazy jazz: the dorian vamp, then it leaves' },
    { id: 'do-v-highland', moods: ['heroic', 'bright'], mode: 'dorian', role: 'verse', chords: ['i', 'VII', 'IV', 'III', 'i', 'VII', 'ii', 'v'], note: 'folk and wide; ii v asks at the end' },
    { id: 'do-v-watcher', moods: ['dark', 'dreamy'], mode: 'dorian', role: 'verse', chords: ['i', 'ii', 'i', 'VII', 'i', 'ii', 'III', 'IV'], note: 'mysterious: creeps by step, farther the second time' },
    { id: 'do-v-trail', moods: ['bright', 'heroic'], mode: 'dorian', role: 'verse', chords: ['i', 'III', 'IV', 'VII', 'III', 'IV', 'ii', 'VII'], note: 'hopeful: the second half starts on III' },
    { id: 'do-v-drone', moods: ['dreamy'], mode: 'dorian', role: 'verse', chords: ['i', 'ii', 'III', 'ii', 'i', 'IV', 'VII', 'IV'], pedal: true, note: 'modal: planing triads over a held tonic' },
    { id: 'do-v-dusk', moods: ['dark', 'nostalgic'], mode: 'dorian', role: 'verse', chords: ['i', 'v', 'IV', 'iv', 'i', 'v', 'VII', 'IV'], note: 'aching: the sixth is lowered once, then raised again' },
    { id: 'do-v-still-lake', moods: ['dreamy', 'nostalgic'], mode: 'dorian', role: 'verse', chords: ['i', 'i', 'IV', 'IV', 'III', 'III', 'v', 'VII'], note: 'modal and still: two bars a chord, quicker at the end' },
    { id: 'do-v-watchtower', moods: ['dark', 'heroic'], mode: 'dorian', role: 'verse', chords: ['i', 'III', 'VII', 'IV', 'v', 'III', 'IV', 'V'], note: 'the v of bar 5 comes back as a major V' },
    { id: 'do-v-reel', moods: ['bright', 'nostalgic'], mode: 'dorian', role: 'verse', chords: ['i', 'VII', 'i', 'v', 'III', 'VII', 'i', 'VII'], note: 'a fiddle tune: a strain and its turn' },

    // ---- dorian, chorus ----
    { id: 'do-c-sails', moods: ['heroic', 'bright'], mode: 'dorian', role: 'chorus', chords: ['III', 'IV', 'i', 'v', 'III', 'IV', 'v', 'VII'], note: 'steps up and falls back to i, then steps up past it' },
    { id: 'do-c-hearth', moods: ['heroic', 'nostalgic'], mode: 'dorian', role: 'chorus', chords: ['IV', 'i', 'VII', 'III', 'IV', 'v', 'VII', 'i'], note: 'a modal close by VII i' },
    { id: 'do-c-ridge', moods: ['heroic', 'dark'], mode: 'dorian', role: 'chorus', chords: ['i', 'VII', 'III', 'IV', 'i', 'VII', 'ii', 'V'], note: 'swings wide; ii V leaves it open' },
    { id: 'do-c-smoke', moods: ['dreamy', 'nostalgic'], mode: 'dorian', role: 'chorus', chords: ['ii7', 'v7', 'i7', 'IV7', 'ii7', 'v7', 'IIImaj7', 'VII'], note: 'lazy jazz: fifths home, then an evasion' },
    { id: 'do-c-hammer', moods: ['dark', 'heroic'], mode: 'dorian', role: 'chorus', chords: ['i', 'i', 'III', 'IV', 'VII', 'VII', 'IV', 'V'], note: 'long home, long VII, a rise to a true V' },
    { id: 'do-c-festival', moods: ['bright'], mode: 'dorian', role: 'chorus', chords: ['VII', 'IV', 'i', 'v', 'VII', 'IV', 'III', 'i'], note: 'starts bright on VII; the second time III falls home' },
    { id: 'do-c-spell', moods: ['dark', 'dreamy'], mode: 'dorian', role: 'chorus', chords: ['i', 'v', 'III', 'ii', 'i', 'v', 'IV', 'bVI'], note: 'mysterious: the lowered sixth closes over the raised one' },
    { id: 'do-c-green-hill', moods: ['nostalgic', 'bright'], mode: 'dorian', role: 'chorus', chords: ['III', 'VII', 'ii', 'IV', 'v', 'VII', ['ii', 'v'], 'i'], note: 'a late close after a quick ii v' },

    // ---- dorian, bridge ----
    { id: 'do-b-pass', moods: ['heroic', 'bright'], mode: 'dorian', role: 'bridge', chords: ['IV', 'IV', 'v', 'v', 'III', 'IV', 'VII', 'VII'], note: 'two-bar steps, a held VII leads home' },
    { id: 'do-b-torchlight', moods: ['dark', 'heroic'], mode: 'dorian', role: 'bridge', chords: ['ii', 'III', 'IV', 'v', 'ii', 'III', 'VII', 'V'], note: 'climbs by step twice; a major V at the end' },
    { id: 'do-b-mill', moods: ['nostalgic', 'bright'], mode: 'dorian', role: 'bridge', chords: ['VII', 'III', 'ii', 'v', 'VII', 'III', 'IV', 'VII'], note: 'turns through fifths, brighter the second time' },
    { id: 'do-b-cloud', moods: ['dreamy'], mode: 'dorian', role: 'bridge', chords: ['ii7', 'IV7', 'ii7', 'v7', 'IIImaj7', 'IIImaj7', 'IV7', 'VII'], note: 'still, then a held III opens' },
    { id: 'do-b-eclipse', moods: ['dark', 'dreamy'], mode: 'dorian', role: 'bridge', chords: ['v', 'IV', 'v', 'bVI', 'III', 'VII', 'IV', 'v'], note: 'mysterious: one borrowed bVI is the turning point' },
    { id: 'do-b-orchard', moods: ['nostalgic', 'dreamy'], mode: 'dorian', role: 'bridge', chords: ['III', 'IV', 'III', 'ii', 'III', 'v', ['ii', 'IV'], 'VII'], note: 'sways round III, quickens to VII', status: 'rejected', reason: 'sways on III without a goal' },

    // ---- mixolydian, verse ----
    { id: 'mx-v-tavern', moods: ['bright', 'heroic'], mode: 'mixolydian', role: 'verse', chords: ['I', 'VII', 'IV', 'VII', 'I', 'v', 'ii', 'VII'], note: 'folk-bright; minor v and ii shade the answer' },
    { id: 'mx-v-ferry', moods: ['nostalgic', 'dreamy'], mode: 'mixolydian', role: 'verse', chords: ['I', 'v', 'ii', 'IV', 'I', 'v', 'vi', 'VII'], note: 'soft minor v, then a rise by step' },
    { id: 'mx-v-pipes', moods: ['bright', 'dreamy'], mode: 'mixolydian', role: 'verse', chords: ['I', 'I', 'VII', 'VII', 'IV', 'IV', 'VII', 'v'], pedal: true, note: 'a bagpipe drone, two bars a chord' },
    { id: 'mx-v-longship', moods: ['heroic'], mode: 'mixolydian', role: 'verse', chords: ['I', 'ii', 'VII', 'IV', 'I', 'ii', 'v', 'VII'], note: 'a rowing pattern that darkens at v' },
    { id: 'mx-v-omen', moods: ['dark'], mode: 'mixolydian', role: 'verse', chords: ['I', 'VII', 'v', 'ii', 'I', 'VII', 'iv7', 'V'], note: 'mysterious: iv and a true V cloud the second half' },
    { id: 'mx-v-porch', moods: ['nostalgic', 'dreamy'], mode: 'mixolydian', role: 'verse', chords: ['I7', 'v7', 'I7', 'IV', 'ii7', 'v7', 'IVmaj7', 'VII'], note: 'lazy: the flat seventh as a resting colour' },
    { id: 'mx-v-fair', moods: ['bright', 'nostalgic'], mode: 'mixolydian', role: 'verse', chords: ['I', 'vi', 'VII', 'IV', 'I', 'vi', 'v', 'VII'], note: 'vi leads up to VII, then down to v' },
    { id: 'mx-v-moor', moods: ['dark', 'heroic'], mode: 'mixolydian', role: 'verse', chords: ['vi', 'VII', 'I', 'IV', 'vi', 'VII', 'ii', 'v'], note: 'starts in minor, home only passes by' },

    // ---- mixolydian, chorus ----
    { id: 'mx-c-bonfire', moods: ['bright', 'heroic'], mode: 'mixolydian', role: 'chorus', chords: ['IV', 'VII', 'I', 'v', 'IV', 'VII', 'ii', 'VII'], note: 'fourths home, then left open' },
    { id: 'mx-c-standard', moods: ['bright', 'heroic'], mode: 'mixolydian', role: 'chorus', chords: ['I', 'IV', 'VII', 'IV', 'I', 'vi', 'VII', 'I'], note: 'triumphant: closes by VII I' },
    { id: 'mx-c-last-summer', moods: ['nostalgic'], mode: 'mixolydian', role: 'chorus', chords: ['VII', 'IV', 'I', 'v', 'ii', 'IV', 'VII', 'v'], note: 'aching: both halves sink to minor v' },
    { id: 'mx-c-outlaw', moods: ['dark', 'nostalgic', 'heroic'], mode: 'mixolydian', role: 'chorus', chords: ['vi', 'IV', 'VII', 'ii', 'vi', 'v', 'IV', 'VII'], note: 'minor-leaning; a fall by step turns up at VII' },
    { id: 'mx-c-vapour', moods: ['dreamy'], mode: 'mixolydian', role: 'chorus', chords: ['IVmaj7', 'v7', 'I', 'VII', 'IVmaj7', 'vi7', 'ii7', 'VII'], note: 'floats round a tonic it touches once' },
    { id: 'mx-c-warlord', moods: ['dark', 'heroic'], mode: 'mixolydian', role: 'chorus', chords: ['I', 'v', 'VII', 'IV', 'ii', 'v', 'bVI', 'VII'], note: 'one borrowed bVI, marching up to I' },
    { id: 'mx-c-river', moods: ['dreamy', 'nostalgic'], mode: 'mixolydian', role: 'chorus', chords: ['I', 'VII', 'vi', 'v', 'IV', 'I', 'ii', 'VII'], note: 'falls by step for five bars' },

    // ---- mixolydian, bridge ----
    { id: 'mx-b-bluff', moods: ['heroic', 'bright'], mode: 'mixolydian', role: 'bridge', chords: ['IV', 'v', 'vi', 'VII', 'vi', 'IV', 'ii', 'VII'], note: 'climbs by step, then falls in thirds and VII leads home' },
    { id: 'mx-b-veranda', moods: ['nostalgic', 'dreamy'], mode: 'mixolydian', role: 'bridge', chords: ['vi', 'vi', 'IV', 'IV', 'v', 'ii', 'VII', 'VII'], note: 'slow minor side, held VII' },
    { id: 'mx-b-stampede', moods: ['bright', 'heroic'], mode: 'mixolydian', role: 'bridge', chords: ['ii', 'v', 'VII', 'IV', 'ii', 'vi', 'VII', 'V'], note: 'VII hardens into a true V' },
    { id: 'mx-b-badlands', moods: ['dark', 'heroic'], mode: 'mixolydian', role: 'bridge', chords: ['v', 'bIII', 'VII', 'IV', 'v', 'ii', 'VII', 'V'], note: 'one borrowed bIII drops the floor' },
    { id: 'mx-b-haze', moods: ['dreamy'], mode: 'mixolydian', role: 'bridge', chords: ['IVmaj7', 'vi7', 'v7', 'IVmaj7', 'ii7', 'vi7', 'IVmaj7', 'VII'], note: 'modal and still: sevenths that share their tones', status: 'rejected', reason: 'three IVmaj7 and two vi7: never travels' },
    { id: 'mx-b-embers', moods: ['nostalgic', 'dark'], mode: 'mixolydian', role: 'bridge', chords: ['vi', 'ii', 'v', 'IV', 'vi', 'VII', 'v', 'iv7'], note: 'aching: iv sinks home plagally' },

    // ---- jazz (overnight 10, Jazz-hop): ii-V turnarounds, every chord a seventh. Tagged twoFive: only a style
    // that asks for them (its table's twoFive) draws them, and it draws them first ----
    // major: ii7 V7 Imaj7, and the secondary dominants that make the longer way round
    { id: 'mj-v-jh-stroll', moods: ['nostalgic', 'dreamy', 'bright'], mode: 'major', role: 'verse', tags: ['twoFive'], chords: ['Imaj7', 'vi7', 'ii7', 'V7', 'iii7', 'vi7', 'ii7', 'V7'], note: 'the turnaround twice, the second time from iii' },
    { id: 'mj-v-jh-backstep', moods: ['nostalgic', 'dark', 'dreamy'], mode: 'major', role: 'verse', tags: ['twoFive'], chords: ['ii7', 'V7', 'Imaj7', 'IVmaj7', 'iii7', 'V7/ii', 'ii7', 'V7'], note: 'starts on the ii V; V7/ii pulls bar 6 back to ii' },
    { id: 'mj-c-jh-lamplit', moods: ['bright', 'nostalgic', 'dreamy'], mode: 'major', role: 'chorus', tags: ['twoFive'], chords: ['IVmaj7', 'V7', 'iii7', 'vi7', 'ii7', 'V7', 'Imaj7', ['ii7', 'V7']], note: 'IV V lifts, iii vi falls, a full ii V I and a quick turn back' },
    { id: 'mj-c-jh-crosstown', moods: ['bright', 'dreamy', 'dark'], mode: 'major', role: 'chorus', tags: ['twoFive'], chords: ['Imaj7', 'V7/ii', 'ii7', 'V7', 'V7/vi', 'vi7', ['ii7', 'V7'], 'Imaj7'], note: 'two dominants of their own lead into ii and vi; it closes home' },
    { id: 'mj-b-jh-detour', moods: ['nostalgic', 'dreamy', 'dark', 'bright'], mode: 'major', role: 'bridge', tags: ['twoFive'], chords: ['IVmaj7', 'iv7', 'iii7', 'vi7', 'ii7', 'V7/V', 'ii7', 'V7'], note: 'IV darkens to iv, falls by fifths, V/V and the ii V lead home' },
    // minor: the relative major's ii V I (iv7 VII7 IIImaj7), then the minor's own (iiø7 V7 i7)
    { id: 'mn-v-jh-leaves', moods: ['nostalgic', 'dark', 'dreamy'], mode: 'minor', role: 'verse', tags: ['twoFive'], chords: ['iv7', 'VII7', 'IIImaj7', 'VImaj7', 'iiø7', 'V7', 'i7', 'i7'], note: 'the circle of fifths down to the relative major, then home through the minor ii V' },
    { id: 'mn-v-jh-subway', moods: ['dark', 'nostalgic'], mode: 'minor', role: 'verse', tags: ['twoFive'], chords: ['i7', 'i7', 'iv7', 'VII7', 'IIImaj7', 'VImaj7', 'iiø7', 'V7'], note: 'home held, then the whole circle; the V7 asks for bar 1' },
    { id: 'mn-c-jh-midnight', moods: ['dark', 'dreamy', 'nostalgic'], mode: 'minor', role: 'chorus', tags: ['twoFive'], chords: ['VImaj7', 'VII7', 'IIImaj7', 'VImaj7', 'iiø7', 'V7', 'i7', ['iiø7', 'V7']], note: 'the major side first, then the minor ii V I and a quick one back' },
    { id: 'mn-c-jh-rainline', moods: ['dark', 'nostalgic', 'dreamy'], mode: 'minor', role: 'chorus', tags: ['twoFive'], chords: ['i7', 'iv7', 'VII7', 'IIImaj7', 'iv7', 'V7', 'i7', 'V7'], note: 'one ii V I to the relative major, then iv V i home' },
    { id: 'mn-b-jh-overpass', moods: ['dark', 'nostalgic', 'dreamy'], mode: 'minor', role: 'bridge', tags: ['twoFive'], chords: ['IIImaj7', 'VImaj7', 'iv7', 'VII7', 'IIImaj7', 'VImaj7', 'iiø7', 'V7'], note: 'stays in the relative major, then the minor ii V leads home' },
    // dorian: i7 IV7 is its own ii V (to the bVII); v7 I7 a borrowed one onto the IV
    { id: 'do-v-jh-steam', moods: ['nostalgic', 'dreamy', 'dark'], mode: 'dorian', role: 'verse', tags: ['twoFive'], chords: ['i7', 'IV7', 'VIImaj7', 'IIImaj7', 'i7', 'IV7', 'v7', 'IV7'], note: 'the ii V lands on VII, the second time it rocks back on IV' },
    { id: 'do-v-jh-alley', moods: ['dark', 'nostalgic'], mode: 'dorian', role: 'verse', tags: ['twoFive'], chords: ['i7', 'v7', 'i7', 'IV7', 'IIImaj7', 'ii7', 'v7', ['i7', 'IV7']], note: 'minor sevenths a fifth apart, then a step down to the turn' },
    { id: 'do-c-jh-uptown', moods: ['bright', 'nostalgic', 'dreamy'], mode: 'dorian', role: 'chorus', tags: ['twoFive'], chords: ['IIImaj7', 'IV7', 'v7', 'I7', 'IV7', 'VIImaj7', 'i7', 'IV7'], note: 'the climb III IV v, v I7 a ii V onto IV, and the home ii V to close' },
    { id: 'do-c-jh-skyline', moods: ['dreamy', 'dark', 'nostalgic'], mode: 'dorian', role: 'chorus', tags: ['twoFive'], chords: ['i7', 'VIImaj7', 'IIImaj7', 'IV7', 'v7', 'I7', 'IV7', ['ii7', 'v7']], note: 'down to VII and up again, then a ii V onto IV' },
    { id: 'do-b-jh-ferry', moods: ['dreamy', 'nostalgic', 'dark'], mode: 'dorian', role: 'bridge', tags: ['twoFive'], chords: ['VIImaj7', 'IIImaj7', 'ii7', 'v7', 'VIImaj7', 'IIImaj7', 'i7', 'IV7'], note: 'off home in the relative major; the ii V at its end leads back' },
    // mixolydian: v7 I7, its tonic a dominant seventh
    { id: 'mx-v-jh-porch', moods: ['bright', 'nostalgic'], mode: 'mixolydian', role: 'verse', tags: ['twoFive'], chords: ['I7', 'IVmaj7', 'v7', 'I7', 'VIImaj7', 'IVmaj7', 'v7', 'I7'], note: 'a bluesy tonic, the ii V twice' },
    { id: 'mx-c-jh-boardwalk', moods: ['bright', 'dreamy', 'nostalgic'], mode: 'mixolydian', role: 'chorus', tags: ['twoFive'], chords: ['IVmaj7', 'I7', 'VIImaj7', 'IVmaj7', 'v7', 'I7', 'ii7', ['v7', 'I7']], note: 'plagal swing first, then the ii V and a quick one' },
    { id: 'mx-b-jh-arcade', moods: ['dreamy', 'bright', 'nostalgic'], mode: 'mixolydian', role: 'bridge', tags: ['twoFive'], chords: ['IVmaj7', 'vi7', 'ii7', 'VIImaj7', 'IVmaj7', 'vi7', 'v7', 'v7'], note: 'the minor side; v7 held leads home to I7' },
];

const libraryProgressions5 =
[
    // ---- verse ----
    { id: 'p5-v-lift', moods: ['bright', 'heroic'], role: 'verse', chords: [0, 2, 3, 4, 0, 2, 4, 3], note: 'climbs, then climbs past and steps back' },
    { id: 'p5-v-plain', moods: ['bright'], role: 'verse', chords: [0, 0, 2, 3, 4, 2, 3, 3], note: 'home held, a longer way round, 3 held' },
    { id: 'p5-v-mist', moods: ['dreamy'], role: 'verse', chords: [0, 0, 2, 2, 4, 4, 3, 3], note: 'still: two bars a chord' },
    { id: 'p5-v-lilies', moods: ['dreamy', 'nostalgic'], role: 'verse', chords: [0, 4, 2, 3, 0, 4, 1, 2], note: 'degree 1 is the surprise in bar 7' },
    { id: 'p5-v-footpath', moods: ['nostalgic'], role: 'verse', chords: [0, 3, 4, 2, 0, 3, 1, 4], note: 'the same start, a lower answer' },
    { id: 'p5-v-shrine', moods: ['dark'], role: 'verse', chords: [0, 0, 4, 3, 1, 1, 4, 3], note: 'the second half starts on degree 1 (in-sen: the flat second)' },
    { id: 'p5-v-patrol', moods: ['dark', 'heroic'], role: 'verse', chords: [0, 4, 1, 4, 0, 2, 4, 3], note: 'rocks below home, then steps out' },
    { id: 'p5-v-pilgrim', moods: ['heroic', 'bright'], role: 'verse', chords: [0, 3, 2, 4, 0, 1, 4, 3], note: 'opens to 4; the second time goes by 1 and leans on 3' },
    { id: 'p5-v-lacquer', moods: ['dark', 'dreamy'], role: 'verse', chords: [0, 1, 0, 4, 0, 1, 2, 3], note: 'mysterious: a neighbour chord, then a climb' },
    { id: 'p5-v-window', moods: ['nostalgic', 'bright'], role: 'verse', chords: [4, 2, 0, 3, 4, 1, 2, 3], note: 'starts off home, the second half climbs from 1' },

    // ---- chorus ----
    { id: 'p5-c-banner', moods: ['bright', 'heroic'], role: 'chorus', chords: [2, 3, 0, 4, 2, 3, 4, 0], note: 'lands home late the second time' },
    { id: 'p5-c-causeway', moods: ['heroic'], role: 'chorus', chords: [0, 4, 2, 1, 4, 2, 3, 0], note: 'one long sentence, closed' },
    { id: 'p5-c-kites', moods: ['bright'], role: 'chorus', chords: [3, 2, 0, 4, 3, 2, 4, 3], note: 'falls home, then stays up' },
    { id: 'p5-c-bells', moods: ['dreamy'], role: 'chorus', chords: [2, 2, 4, 4, 0, 0, 2, 3], note: 'two bars a chord, home late, quicker at the turn' },
    { id: 'p5-c-autumn', moods: ['nostalgic', 'dreamy'], role: 'chorus', chords: [4, 3, 2, 3, 4, 3, 1, 0], note: 'falls by step and turns back; the second fall reaches home' },
    { id: 'p5-c-blade', moods: ['dark'], role: 'chorus', chords: [0, 4, 2, 4, 1, 4, 3, 0], note: 'degree 1 opens the second half' },
    { id: 'p5-c-warning', moods: ['dark', 'heroic'], role: 'chorus', chords: [4, 3, 0, 1, 4, 3, 2, 3], note: 'the second time refuses home' },
    { id: 'p5-c-lantern', moods: ['nostalgic', 'bright'], role: 'chorus', chords: [2, 4, 0, 3, 2, 4, 3, 0], note: 'the last two swap, so it closes' },
    { id: 'p5-c-drums', moods: ['heroic', 'dark'], role: 'chorus', chords: [0, 2, 4, 2, 3, 4, 1, 1], note: 'two arcs, the second hangs on 1 (in-sen: the flat second, falling home)' },
    { id: 'p5-c-veil', moods: ['dreamy', 'dark'], role: 'chorus', chords: [1, 0, 4, 2, 1, 0, 2, 3], note: 'mysterious: starts on the neighbour' },

    // ---- bridge ----
    { id: 'p5-b-terrace', moods: ['bright', 'heroic'], role: 'bridge', chords: [2, 2, 3, 3, 1, 2, 4, 3], note: 'two-bar steps, then quicker to 3' },
    { id: 'p5-b-well', moods: ['dark'], role: 'bridge', chords: [4, 4, 1, 1, 2, 4, 1, 3], note: 'sinks to degree 1, 3 leads home' },
    { id: 'p5-b-ridge', moods: ['heroic', 'bright'], role: 'bridge', chords: [3, 4, 2, 4, 3, 1, 2, 3], note: 'circles 4, dips to 1, climbs back' },
    { id: 'p5-b-heron', moods: ['dreamy'], role: 'bridge', chords: [1, 2, 4, 2, 1, 2, 3, 4], note: 'an arch, then a longer climb' },
    { id: 'p5-b-old-gate', moods: ['nostalgic'], role: 'bridge', chords: [4, 2, 1, 3, 4, 1, 3, 3], note: 'two falls; the second is shorter' },
    { id: 'p5-b-ambush', moods: ['dark', 'heroic'], role: 'bridge', chords: [2, 1, 4, 3, 2, 4, 1, 3], note: 'down to 1 and across, then by 1 again to 3' },
    { id: 'p5-b-garden', moods: ['nostalgic', 'bright'], role: 'bridge', chords: [2, 4, 3, 2, 1, 4, 2, 3], note: 'wanders, with 1 as the far point', status: 'rejected', reason: 'wanders without a goal: no chord is arrived at' },
    { id: 'p5-b-reed', moods: ['dreamy', 'nostalgic'], role: 'bridge', chords: [3, 3, 2, 2, 4, 4, 1, 3], note: 'still, then two quick chords home' },
];
