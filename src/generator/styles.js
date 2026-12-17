'use strict';

///////////////////////////////////////////////////////////////////////////////
// styles.js - the band styles: synthwave, chiptune, drum and bass, ambient,
// lo-fi (overnight 9: Adventure and Action retired), deep house and jazz-hop (overnight 10)
//
// Each is a table of choices for musicBandStyle (band.js), tuned around the
// dedicated DSP voices (synth.js), high-pass mix cleanup, stereo chorus,
// kick-triggered sidechain ducking, filtered echo, and low-cut reverb.
//
// Called from: generate.js (through musicStyles).
//
// WHAT THE ARRANGEMENT DOES (overnight 10): the arranger (arrange.js, arrange-sound.js, band.js)
// reads a style's ways from these properties of its table, never from its key, so a new style
// opts in by its table. Each is off (undefined) unless set; off is every other style's way.
//   soft              harmony: no Neapolitan (bII) progressions                   ambient, lofi
//   gentle            dynamics gentler (section levels at 60% of the swing), endings mostly
//                     fades, and a build's snare never rolls up                    ambient, lofi
//   slowArrival       the first peak may come after 45 s (sections before it keep their length)
//                                                                                  ambient
//   introBars         the intro's bar counts drawn from (default [4, 4, 2, 2])     ambient [4, 4, 2], house [4, 4, 4, 2]
//   longEnough        seconds the form is cut down to (default 155)                ambient 210, lofi 180
//   majorSevenths     a seventh/ninth voicing adds the major seventh to a major triad
//                                                                                  dnb, ambient, lofi, house
//   wanderLines       counter and second voice wander and lead (plucked lines move, arpeggios
//                     led), and a relayed seam is sung by the second voice   synthwave, dnb, ambient, lofi, house
//   buildLift         semitones a later build's lead centres above the verse's    synthwave 3, dnb 3, house 2
//   hatsPerBar        hats thinned to the loudest N a bar                          ambient 6
//   lazyBass          the bass's pulse played lazy, its shape changes every other bar, and a
//                     weak note is dropped 14% of the time (default 3%)            lofi
//   breathingBass     the bass held long everywhere (no dotted peak, no turnaround runs); in
//                     4/4 it breathes in two-bar figures, rocking at a peak        ambient
//   peakRoll          a 4/4 peak's bass rolls                                      dnb
//   answeringBass     a walking/arpeggio/syncopated/dotted bass is a two-bar line, the second
//                     bar answering the first                                      chiptune
//   bassOutBeforeDrop what leads into a peak gives up its bass: a verse's last bar (70%), a
//                     build's second half                                          dnb
//   sustainedPads     every chord rhythm held, and repeated voicings merged into one chord
//                                                                                  ambient
//   compTurns         a drawn 'held' chord rhythm is comped (comp, comp2, long2), and every
//                     fourth bar the comp plays its turn figure                    lofi
//   pushedPeakPads    in 4/4, a drawn 'held' rhythm's peak pads are pushed: one of these rhythms
//                                                                                  dnb
//   peakComp          in 4/4, a peak's chords by the drawn rhythm: one of these, never fewer hits than
//                     the verse's                                                house
//   rootless          the chords part voiced rootless                              dnb, lofi, house
//   rootlessEnding    the ending's chords voiced rootless                          lofi
//   chordToneLines    counter and second voice move among the chord's own pitch classes
//                                                                                  dnb, lofi, house
//   counterRoles      the counter's roles in turn outside peaks (default answer, arp, pedal)
//                                                    dnb [answer arp line], ambient [line answer arp],
//                                                    lofi and house [answer line answer]
//   peakCounters      a peak's counter drawn from these roles                      lofi [line, arp, pedal], house [arp, pedal]
//   peakCounterVel    (W8) a peak's counter's velocities scaled by this              house .6
//   pluckedLine       a peak's counter line is plucked (figures on its tones), whatever its sound   lofi
//   peakArp           a peak's counter is always the arpeggio                      ambient
//   brokenVerseFree   a verse's broken chords don't make the peak's counter pedal or arp
//                                                                                  chiptune
//   arpEvery          the counter's arpeggio a note every N steps (default 1-2)    ambient 4
//   laterSecond       a later non-peak section's second voice role (default answer) lofi 'line'
//   noForcedSecond    a long peak doesn't gain the second voice half way           lofi
//   secondLift        semitones the second voice centres higher                    lofi 5
//   leadSettlesEighths the lead's off-beat eighths settle against the chord (arrangeSettle)   synthwave
//   lines             melodic lines a section may sound (default 4: generate.js)          ambient 3
//   glide             [chance, amount]: the slead lead glides in that share of songs    synthwave [.4, .4]
//   leadThin          share of the tune's short off-beat notes left out, rests           ambient .5, house .3
//   twoFive           harmony: the bank's jazz progressions (tagged twoFive, ii-V turnarounds), three times in
//                     four, and always the bank, never a vamp; no other style draws them    jazzhop
//   writtenNinths     a written seventh chord takes its (major) ninth too, where the voicing is ninths   jazzhop
//   drums.again       (overnight 11) the ways a returning section plays its groove, shuffled once a song from the
//                     drums' seed, two a return, all but one of those but 'turn' in the last peak (all where two or
//                     fewer): 'hats' the neighbour groove's (or its own filled in), 'ghost' ghost snares (never on a
//                     clap), 'push' a kick pushed onto an off-beat, 'turn' the phrase from its other half; the last peak's
//                     percussion doubled too (toms a pickup, others an eighth later, never onto a beat; never a
//                     cymbal)                                                  every band style
//                     (house: no 'push', its four on the floor stays; ambient: hats and turn)
//   drums.fillBeats   (review) how many of a bar's last beats a return's hats fill with sixteenths (default the
//                     bar)                                                     lofi, jazzhop: 1
//   bass.again        (overnight 11) a return's bass ladder: { method: [neighbours] }, shuffled once a song from the
//                     bass's seed, each return of a kind the next (a break or bridge stays held); the shape moves on
//                     too, and half the returns answer their roots an octave up      every band style but ambient
///////////////////////////////////////////////////////////////////////////////

const bandForms =
{
    song: [
        [['intro', 1], ['verse', 2], ['chorus', 4], ['verse', 2], ['break', 1], ['chorus', 4]],
        [['intro', 1], ['verse', 2], ['build', 3], ['chorus', 4], ['break', 2], ['chorus', 4]],
        [['intro', 2], ['verse', 3], ['chorus', 4], ['verse', 2], ['chorus', 4], ['outro', 1]],
        [['intro', 1], ['verse', 2], ['verse', 3], ['chorus', 4], ['break', 1], ['build', 3], ['chorus', 4]],
    ],
    drops: [
        [['intro', 1], ['build', 2], ['drop', 4], ['break', 1], ['build', 3], ['drop', 4]],
        [['intro', 1], ['verse', 2], ['drop', 4], ['break', 2], ['drop', 4]],
        [['intro', 2], ['build', 3], ['drop', 4], ['verse', 2], ['break', 1], ['drop', 4]],
    ],
    // (overnight 3, from the style notes: forms of their own, each keeping one plain song shape)
    // lo-fi: no builds (a beat tape does not build; it loops and breathes)
    lofi: [
        [['intro', 1], ['verse', 2], ['chorus', 3], ['verse', 2], ['break', 1], ['chorus', 3]],
        [['intro', 1], ['verse', 2], ['verse', 3], ['chorus', 3], ['break', 1], ['chorus', 3]],
        [['intro', 1], ['chorus', 3], ['verse', 2], ['chorus', 3], ['verse', 2], ['chorus', 3]], // (overnight 5: the hook first, at a chorus's energy: it was 2, a verse's)
        [['intro', 1], ['verse', 2], ['chorus', 4], ['verse', 2], ['break', 1], ['chorus', 4]],
    ],
    // chiptune: the game loop, A B A B, short intros
    chiptune: [
        [['intro', 1], ['verse', 2], ['chorus', 4], ['verse', 2], ['chorus', 4]],
        [['intro', 1], ['verse', 3], ['chorus', 4], ['break', 2], ['chorus', 4]],
        [['intro', 1], ['verse', 2], ['verse', 3], ['chorus', 4], ['break', 1], ['chorus', 4]],
        [['intro', 1], ['verse', 2], ['chorus', 4], ['verse', 2], ['break', 1], ['chorus', 4]],
    ],
    // deep house: long intros (DJs mix in on the drums), a breakdown to the chords, two or three drops
    house: [
        [['intro', 1], ['verse', 2], ['drop', 4], ['break', 1], ['build', 3], ['drop', 4]],
        [['intro', 1], ['build', 2], ['drop', 4], ['verse', 2], ['break', 1], ['drop', 4], ['outro', 1]],
        [['intro', 1], ['verse', 2], ['chorus', 4], ['break', 1], ['chorus', 4], ['drop', 4]],
    ],
    drift: [
        [['intro', 1], ['verse', 2], ['chorus', 3], ['break', 1], ['chorus', 4], ['outro', 2]],
        [['intro', 1], ['verse', 1], ['verse', 2], ['chorus', 3], ['verse', 2], ['chorus', 4]],
        [['intro', 1], ['verse', 2], ['chorus', 3], ['verse', 1], ['chorus', 4]],
    ],
};
// Synthwave's plans (writeRev 2, overnight 2): each with a real intro, a peak reached by a
// build or a verse that steps up, a breakdown, and a developed return (band.js bandStage and
// bandVary write the staging and the returns). A song drawn before keeps its own form.
const synthwaveForms = [
    [['intro', 1], ['verse', 2], ['build', 3], ['chorus', 4], ['break', 1], ['build', 3], ['chorus', 4]], // classic
    [['intro', 2], ['verse', 2], ['chorus', 4], ['verse', 2], ['chorus', 4], ['break', 1], ['chorus', 4]], // drive: two rounds, then the breakdown
    [['intro', 1], ['verse', 2], ['verse', 3], ['chorus', 4], ['break', 2], ['chorus', 4], ['outro', 1]], // slow burn: the verse steps up
    [['intro', 1], ['build', 3], ['drop', 4], ['break', 1], ['verse', 2], ['build', 3], ['drop', 4]], // drop first, then the story
    [['intro', 1], ['verse', 2], ['chorus', 3], ['break', 1], ['verse', 2], ['build', 3], ['chorus', 4]], // late peak: the first chorus held back
];
// (overnight 5: intros of 2 or 4 bars, 8 in about one song in six: "8 bars is probably too long
// for an intro for a lot of these", the user, 2026-11-27)
const bandBars ={ intro: [2, 4, 4, 4, 2, 8], verse: [8, 8, 16], build: [4, 8], chorus: [8, 8, 16], drop: [8, 16], break: [4, 8], outro: [4, 8] };

// ============================================================================
// SYNTHWAVE
// ============================================================================
musicStyles.synthwave = musicBandStyle({
    key: 'synthwave', name: 'Synthwave',
    keyLift: .15, // (overnight 11: the last peak a whole tone (or a semitone) up in some songs, its last bar home's dominant, into the loop and the home-key ending)
    wanderLines: true, buildLift: 3, // (what the arrangement does: the properties at the top)
    // (overnight 9: curated palettes, one a song from its variation seed: sounds that go together, from
    // the good-rated rows, and the master EQ [low, low-mid, high dB] that suits them (band.js))
    palettes: [{ name: 'Neon', lead: 'slead', chords: 'spad', counter: 'pluck', eq: [0, -1.5, -2] },
               { name: 'Sunset', lead: 'brass', chords: 'strings', counter: 'vibes', eq: [1, -1.5, -2.5] },
               { name: 'Midnight', lead: 'slead', chords: 'strings', counter: 'vibes', eq: [.5, -2, -2] }],
    kits: { punch: 2, boom: 1 }, // overnight 3: drum kits (band.js bandKits; 'style': the sounds below)
    voiceRev: 2, // Pass 3: revised voices (synth.js) and mix (effects.js, master.mixRev)
    writeRev: 3, // overnight 2: registers by absolute pitch and a staged arrangement (band.js bandStage)
    glide: [.4, .4], // overnight 10 (Q7): the slead glides in two songs of five (a step of 5 semitones or less)
    leadSettlesEighths: true, // overnight 10 (Q4): the lead's off-beat eighths settled against the chord too
    bpm: [88, 118], swing: [0, 0, 0],
    scales: ['minor', 'minor', 'dorian', 'major'], moods: ['nostalgic', 'dark', 'heroic', 'dreamy'],
    sounds: {
        kick:    { type: 'akick',  knobs: [[.55, .85], [.4, .65], [.28, .48]], vol: 1.0 },
        // (overnight 3: the 80s gated snare, its own room shut after a hold: effects.js effectGateSteps;
        // overnight 9: barely sent to the song's room as well, so the gate is what's heard)
        snare:   { type: 'asnare', knobs: [[.45, .75], [.45, .75], [.5, .8]], reverb: .03, gate: .6, vol: .95 },
        hat:     { type: 'ahat',   knobs: [[.05, .2], [.45, .75], [.35, .65]], pan: .3, vol: .7 },
        perc:    [{ type: 'clap',  knobs: [[.35, .7], [.35, .6], [.35, .7]], reverb: .16, pan: -.28, vol: .78 },
                  { type: 'tom',   knobs: [[.25, .55], [.35, .65], [.4, .7]], reverb: .14, pan: -.25, vol: .85 }],
        bass:    { type: 'sbass',  knobs: [[.45, .8], [.35, .7], [.15, .32]], octave: -2, pump: .55, pumpMode: 'kick', sweep: .45, vol: .95 },
        // (overnight 3: the lead read as harsh and a little out of tune: a softer tone, a
        // narrower unison and half the chorus, so its pitch moves less)
        lead:    [{ type: 'slead', knobs: [[.75, .95], [.15, .4], [.1, .45]], vol: 1.12, hp: .25, chorus: .22, reverb: .3, echo: .42, pump: .2, pumpMode: 'kick' },
                  { type: 'brass', knobs: [[.4, .75], [.2, .5], [.1, .45]],  vol: 1.05, hp: .25, chorus: .28, reverb: .35, echo: .38 }],
        // (overnight 3: the string machine as a second pad)
        chords:  [{ type: 'spad',   knobs: [[.35, .75], [.35, .65], [.45, .85]], octave: -1, hp: .35, chorus: .8, reverb: .45, pump: .5, pumpMode: 'kick', sweep: .65, vol: .85 },
                  { type: 'strings', knobs: [[.3, .7], [.3, .6], [.45, .9]], octave: -1, hp: .3, chorus: .25, reverb: .45, pump: .45, pumpMode: 'kick', sweep: .55, vol: .82 }],
        counter: [{ type: 'pluck', knobs: [[.4, .8], [.2, .45], [.4, .75]],   octave: 1, hp: .42, echo: .45, pan: .38, vol: .55 }, // (overnight 9: the bell out: "harsh")
                  { type: 'vibes', knobs: [.5, .5, .5], octave: 1, hp: .35, chorus: .2, reverb: .3, echo: .4, pan: .3, vol: .55 }], // (overnight 9: sampled vibes, CC0 VCSL)
    },
    drums:   { grooves: { backbeat: 3, fourFloor: 3, halfTime: 1 }, hats: { eighths: 2, sixteenths: 2, offbeat: 1 }, density: [.45, .8], fills: .75, again: ['hats', 'ghost', 'push', 'turn'] },
    bass:    { methods: { octave: 5, pulse: 2, arpeggio: 1, follow: 1 }, density: [.45, .8], again: { octave: ['arpeggio', 'syncopated', 'gallop'], pulse: ['octave', 'syncopated'], arpeggio: ['octave', 'syncopated'], follow: ['octave', 'syncopated'], dotted: ['octave', 'syncopated'] } },
    melody:  { methods: { motif: 3, callResponse: 3, contour: 2, riff: 1, cells: 2 }, density: [.35, .62], octaves: [0, 0, 1] }, // (overnight 5: cells, public-domain phrases: blocks.js)
    counter: { methods: { arpeggio: 3, gaps: 3 }, density: [.45, .85] },
    chords:  { rhythms: { held: 4, pulse: 2, stabs: 1 }, voicings: { triad: 2, seventh: 2, open: 1, sus: .5 } },
    enter:   { kick: 2, snare: 2, hat: 2, perc: 3, bass: 1, lead: 2, chords: 1, counter: 3 },
    forms:   synthwaveForms, bars: { ...bandBars, verse: [8, 12, 16], chorus: [8, 16, 16] },
    master:  { drive: [.28, .42], echoSteps: [3, 3, 6], echoFeedback: [.28, .42], echoTone: [.45, .65], reverbSize: [.55, .78], reverbDamp: [.4, .6], reverbCut: .38, tone: [.84, .94], wobble: [0, .1], echoPump: .4, glue: [.35, .6], loudness: -1.5 }, // (overnight 10: 1.5 dB of headroom: past the soft clip's knee .146% -> .024% of samples)
});

// ============================================================================
// CHIPTUNE
// ============================================================================
musicStyles.chiptune = musicBandStyle({
    key: 'chiptune', name: 'Chiptune',
    keyLift: .15, // (overnight 11: the last peak a whole tone (or a semitone) up in some songs, its last bar home's dominant, into the loop and the home-key ending)
    answeringBass: true, brokenVerseFree: true, // (what the arrangement does: the properties at the top)
    voiceRev: 2, // overnight 3: revised voices (synth.js) and mix (effects.js, master.mixRev)
    writeRev: 3, // overnight 3: the staged arrangement, registers by pitch, closes, the lead against its harmony (band.js)
    registers: { verse: 14, chorus: 19, lo: 0, hi: 36 }, // (console leads sit high, about B4/E5, up to A6: docs/gates/style-chiptune.md)
    ending: { kinds: ['cadence', 'cadence', 'hit'] }, // (a game cue ends on its hit, never a fade)
    bpm: [122, 162], beats: [4, 4, 4, 3],
    scales: ['major', 'major', 'minor', 'dorian', 'majorPentatonic'], moods: ['bright', 'heroic', 'nostalgic', 'dark'],
    sounds: {
        kick:    { type: 'akick',  knobs: [[.7, .95], [.1, .28], [.45, .68]], vol: 1.0 },
        snare:   { type: 'asnare', knobs: [[.6, .9], [.12, .28], [.7, .95]],  vol: .85 },
        hat:     { type: 'ahat',   knobs: [[.02, .14], [.55, .85], [.65, .95]], pan: .2, vol: .58 },
        perc:    { type: 'tom',    knobs: [[.35, .7], [.12, .28], [.45, .8]], pan: -.2, vol: .7 },
        bass:    { type: 'chip',   knobs: [[.85, 1], [0, .1], [.1, .35]], octave: -2, vol: 1.05 },
        // (after listening, 2026-11-27: the lead was harsh, its highs too loud: 25% and 50% pulses,
        // never the thin 12.5%; less crush; lower in the mix; the master tone eases the top)
        lead:    [{ type: 'chip',  knobs: [[.3, .66], [0, .08], [.15, .45]], vol: .88, hp: .2, echo: .22, pan: -.1 },
                  { type: 'chip',  knobs: [[.4, .75], [0, .08], [.1, .4]],  vol: .85,  hp: .2, echo: .25, pan: .1 }],
        counter: { type: 'chip',   knobs: [[.3, .5], [0, .1], [.45, .8]], octave: 1, hp: .35, pan: .25, vol: .48 },
        // overnight 5: the console arpeggio, the chord broken in the middle register under the
        // lead, from the choruses up (the middle was empty: no pads, the counter an octave up)
        chords:  { type: 'chip',   knobs: [[.3, .55], [0, .08], [.2, .45]], octave: 0, hp: .3, pan: -.22, vol: .42 },
    },
    drums:   { grooves: { chipMarch: 3, backbeat: 2, fourFloor: 1, driving: 1 }, hats: { eighths: 3, sixteenths: 1, euclid: 1 }, density: [.45, .8], fills: .75, again: ['hats', 'ghost', 'push', 'turn'] },
    bass:    { methods: { octave: 3, arpeggio: 2, walking: 2, pulse: 2, syncopated: 1 }, density: [.5, .82], again: { octave: ['arpeggio', 'gallop'], arpeggio: ['octave', 'walking'], walking: ['arpeggio', 'octave'], pulse: ['octave', 'arpeggio'], syncopated: ['octave', 'arpeggio'] } },
    melody:  { methods: { motif: 3, riff: 3, callResponse: 3, contour: 1 }, density: [.45, .78], octaves: [0, 1] },
    counter: { methods: { arpeggio: 4, gaps: 2 }, density: [.65, .95] },
    chords:  { rhythms: { broken: 1 }, voicings: { triad: 1 },
               // (overnight 11: the console arpeggio was straight eighths in every section of every song. Now a figure for the
               // verses, the peaks and the bridges, each song its own (the chords' seed): arrange.js, figures)
               figures: { verse: { broken: 3, thirds: 2, tresillo: 2, heldBroken: 2, offbeat: 1 }, peak: { brokenUp: 3, thirds: 2, tresillo: 2 },
                          away: { heldBroken: 3, offbeat: 2, stabs: 2, tresillo: 1, thirds: 1 } },
               // the chord broken a bar at a time: [step, length, tone from the bottom (past the top the bottom an octave up; -1 the chord)]
               shapes: { thirds:     [[0, 4, 0], [3, 2, 1], [4, 4, 1], [7, 2, 2], [8, 4, 0], [11, 2, 1], [12, 4, 1], [15, 2, 3]], // (broken thirds, dotted; each rings into the next)
                         tresillo:   [[0, 6, 0], [3, 5, 1], [6, 2, 2], [8, 6, 3], [11, 5, 2], [14, 2, 1]], // (3+3+2, up and back; each rings on)
                         heldBroken: [[0, 8, -1], [8, 2, 0], [10, 2, 1], [12, 2, 2], [14, 2, 3]] } }, // (struck and held, then broken)
    enter:   { kick: 2, snare: 2, hat: 3, perc: 4, bass: 1, lead: 2, chords: 4, counter: 3 },
    forms:   bandForms.chiptune, bars: bandBars,
    master:  { drive: [.2, .35], echoSteps: [3, 2], echoFeedback: [.15, .28], echoTone: [.65, .85], reverbSize: [.12, .28], reverbDamp: .65, reverbCut: .4, tone: [.72, .85], wobble: 0, glue: [.2, .4] },
});

// ============================================================================
// DRUM AND BASS
// ============================================================================
musicStyles.dnb = musicBandStyle({
    key: 'dnb', name: 'Drum and bass',
    keyLift: .15, // (overnight 11: the last peak a whole tone (or a semitone) up in some songs, its last bar home's dominant, into the loop and the home-key ending)
    wanderLines: true, majorSevenths: true, rootless: true, chordToneLines: true, buildLift: 3, // (what the arrangement does: the properties at the top)
    peakRoll: true, bassOutBeforeDrop: true, pushedPeakPads: ['dotted', 'dotted', 'comp', 'stabs', 'offbeat'], counterRoles: ['answer', 'arp', 'line'],
    registers: { verse: 14, chorus: 18, lo: 3 }, // (overnight 7: a floor at C4, so a pad fits under it)
    // (its lead above the pads)
    // (overnight 9: curated palettes, one a song from its variation seed: sounds that go together, from
    // the good-rated rows, and the master EQ [low, low-mid, high dB] that suits them (band.js))
    palettes: [{ name: 'Liquid', lead: 'keys', bass: 'reese', eq: [0, -1.5, -1.5] },
               { name: 'Mallets', lead: 'vibes', bass: 'sub', eq: [1, -1.5, -2] },
               { name: 'Roller', lead: 'marimba', bass: 'sbass', eq: [.5, -1, -2] }],
    kits: { punch: 2, style: 1 }, // overnight 3: drum kits (band.js bandKits; 'style': the sounds below)
    writeRev: 3, // overnight 3: the staged arrangement, registers by pitch, closes, the lead against its harmony (band.js)
    ending: { kinds: ['hit', 'hit', 'cadence'], ritard: 0 },
    fillKinds: ['roll', 'roll', 'snareBuild', 'cut', 'pickup'], // (rolls and cuts, no tom runs: docs/gates/style-dnb.md) // (no slowing at 170 bpm: docs/gates/style-dnb.md)
    voiceRev: 2, // overnight 3: revised voices (synth.js) and mix (effects.js, master.mixRev)
    bpm: [166, 176],
    scales: ['minor', 'dorian', 'minor', 'minorPentatonic'], moods: ['dark', 'dreamy', 'nostalgic'],
    sounds: {
        kick:    { type: 'akick',  knobs: [[.65, .9], [.2, .4], [.35, .52]], vol: 1.05 },
        snare:   { type: 'asnare', knobs: [[.65, .92], [.22, .42], [.55, .82]], reverb: .02, vol: .95 }, // (overnight 9: drier drums under its long plate; it was .22)
        hat:     { type: 'ahat',   knobs: [[.04, .18], [.6, .9], [.45, .75]], pan: .22, vol: .62, vary: { vel: .3, time: 0, drop: .04 } },
        perc:    { type: 'shaker', knobs: [[.1, .35], [.55, .88], [.2, .5]], pan: -.28, vol: .68, vary: { vel: .35, time: 0, drop: .08 } },
        bass:    [{ type: 'sub',   knobs: [[.2, .55], [.2, .45], [.35, .65]], octave: -2, pump: .45, pumpMode: 'kick', vol: 1.05 },
                  { type: 'sbass', knobs: [[.55, .9], [.25, .55], [.25, .55]], octave: -2, pump: .42, pumpMode: 'kick', sweep: .65, cutoff: .82, chorus: .25, vol: 1.0 },
                  { type: 'reese', knobs: [[.35, .85], [.25, .6], [.2, .6]], octave: -2, pump: .4, pumpMode: 'kick', sweep: .5, glide: .45, vol: .95 }], // (overnight 3: the reese, gliding)
        lead:    [{ type: 'keys',  knobs: [[.3, .65], [.3, .6], [.15, .45]], vol: .95, hp: .3, chorus: .35, reverb: .42, echo: .42 },
                  { type: 'vibes', knobs: [.5, .5, .5], vol: .95, hp: .3, chorus: .25, reverb: .4, echo: .42 },
                  { type: 'marimba', knobs: [.5, .5, .5], vol: .95, hp: .28, reverb: .35, echo: .4 }], // (overnight 9: the bell and the pluck out of the lead, rated bad; sampled vibes and marimba in, CC0 VCSL)
        chords:  { type: 'spad',   knobs: [[.35, .75], [.5, .85], [.45, .85]], octave: -1, hp: .38, chorus: .75, reverb: .58, sweep: .55, vol: .72 },
        counter: { type: 'bell',   knobs: [[.2, .5], [.3, .6], [.25, .6]], octave: 1, hp: .42, reverb: .4, echo: .35, pan: .25, vol: .5 }, // (overnight 9: the bell the user liked as the second, for the keys: "harsh")
    },
    drums:   { grooves: { breakbeat: 3, amen: 3, twoStep: 2, halfTime: 1 }, hats: { sixteenths: 2, euclid: 2, eighths: 1 }, density: [.55, .9], fills: .75, again: ['hats', 'ghost', 'push', 'turn'], // (overnight 3: amen, half-time)
             // (overnight 5: the drums' feel, rules written from what real drummers do: the Groove MIDI
             // Dataset's averages for the genre and tempo (docs/reference/groove-stats.json, study only),
             // rounded to .05: each drum's velocity at each sixteenth, scaled to its top level; ghost
             // snares, onsets a bar at each sixteenth; how much a fill rises)
             // (a break is funk at speed: funk's velocities and ghosts, no human push or pull at 170)
             feel: { from: 'funk mid', kick: [.60, .20, .55, .40, .50, .50, .35, .40, .55, .35, .55, .40, .65, .45, .45, .25],
             snare: [.25, .35, .50, .50, .90, .40, .40, .40, .35, .45, .55, .50, .85, .50, .65, .40],
             hat: [.60, .25, .50, .30, .70, .30, .45, .35, .55, .35, .65, .35, .60, .35, .55, .35],
             ghostAt: [.15, .20, .05, .00, .00, .20, .20, .25, .15, .20, .05, .10, .00, .15, .10, .25], ghostVel: [.18, .3], fillRamp: .25 } },
    bass:    { methods: { long: 3, syncopated: 2, follow: 2 }, density: [.3, .6], again: { long: ['dotted', 'syncopated'], syncopated: ['dotted', 'follow'], follow: ['syncopated', 'dotted'], dotted: ['syncopated', 'long'] } },
    melody:  { methods: { callResponse: 3, contour: 2, motif: 2, riff: 1 }, density: [.22, .46], octaves: [0, 1] },
    counter: { methods: { gaps: 3, arpeggio: 2 }, density: [.3, .55] },
    chords:  { rhythms: { held: 5, comp: 2 }, voicings: { seventh: 3, ninth: 2, triad: 1, open: 1 } },
    enter:   { kick: 2, snare: 2, hat: 3, perc: 3, bass: 2, lead: 3, chords: 1, counter: 2 },
    forms:   bandForms.drops, bars: { ...bandBars, drop: [16, 16, 8], intro: [4, 4, 2, 4, 8, 4] },
    master:  { drive: [.32, .48], echoSteps: [3, 6], echoFeedback: [.25, .38], echoTone: [.45, .65], reverbSize: [.55, .78], reverbCut: .42, tone: [.84, .92], wobble: 0, echoPump: .35, glue: [.55, .85] },
});

// ============================================================================
// AMBIENT
// ============================================================================
musicStyles.ambient = musicBandStyle({
    key: 'ambient', name: 'Ambient',
    soft: true, gentle: true, wanderLines: true, majorSevenths: true, slowArrival: true, longEnough: 210, introBars: [4, 4, 2], // (what the arrangement does: the properties at the top)
    lines: 3, leadThin: .5, // overnight 10 (Q5): sparser: three melodic lines at most, half the tune's short off-beat notes rest
    hatsPerBar: 6, breathingBass: true, sustainedPads: true, peakArp: true, arpEvery: 4, counterRoles: ['line', 'answer', 'arp'],
    // (overnight 9: curated palettes, one a song from its variation seed: sounds that go together, from
    // the good-rated rows, and the master EQ [low, low-mid, high dB] that suits them (band.js))
    palettes: [{ name: 'Glass', lead: 'bell', counter: 'vibes', eq: [0, -1, -2] },
               { name: 'Felt', lead: 'piano', counter: 'vibes', eq: [1, -1.5, -2.5] },
               { name: 'Tines', lead: 'keys', counter: 'bell', eq: [.5, -1, -1.5] }],
    kits: { wood: 1, boom: 1, style: 3 }, // overnight 3: drum kits (band.js bandKits; 'style': the sounds below)
    writeRev: 3, // overnight 3: the staged arrangement, registers by pitch, closes, the lead against its harmony (band.js)
    registers: { verse: 14, chorus: 19, lo: 3 }, // (overnight 7: a floor at C4, so a pad fits under it)
    // (its bell and pluck leads sat high: about B4 and E5)
    riser: .28, // (a soft riser into its peaks)
    dropBeat: false, // (no dropped beat: it drifts)
    chordHold: 2, // (a chord every two bars, not every bar: docs/gates/style-ambient.md)
    closeLast: true, ending: { kinds: ['fade'] }, // (it drifts: only its last section closes, and it fades: docs/gates/style-ambient.md)
    voiceRev: 2, // overnight 3: revised voices (synth.js) and mix (effects.js, master.mixRev)
    bpm: [62, 82], beats: [4, 4, 3],
    scales: ['major', 'dorian', 'majorPentatonic', 'suspended', 'minor'], moods: ['dreamy', 'nostalgic', 'bright'],
    sounds: {
        kick:    { type: 'akick',  knobs: [[.1, .28], [.55, .85], [.18, .35]], vol: .52 },
        hat:     { type: 'shaker', knobs: [[.3, .75], [.25, .55], [.1, .35]], pan: .28, vol: .52, vary: { vel: .4, time: .25, drop: .2 } },
        perc:    { type: 'suscymbal', knobs: [.5, .5, .5], vol: .45, hp: .45, reverb: .45 }, // (overnight 9: a sampled suspended cymbal, CC0 VCSL: the synthesized one "fake")
        bass:    { type: 'sub',    knobs: [[.05, .25], [0, .15], [.65, 1]], octave: -2, vol: .82 },
        lead:    [{ type: 'bell',  knobs: [[.1, .45], [.55, .95], [.3, .7]],  reverb: .65, echo: .5, hp: .32, vol: .82 },
                  { type: 'keys',  knobs: [[.15, .5], [.55, .95], [.15, .45]], reverb: .6, echo: .45, hp: .3, chorus: .4, vol: .85 },
                  { type: 'piano', knobs: [[.3, .55], [.2, .45], [.65, .95]], reverb: .65, echo: .4, hp: .25, vol: .82 },
                  { type: 'vibes', knobs: [.5, .5, .5], reverb: .6, echo: .45, hp: .3, chorus: .25, vol: .82 }],
        chords:  { type: 'spad',   knobs: [[.2, .55], [.7, 1], [.45, .9]], octave: -1, hp: .35, chorus: .82, reverb: .75, sweep: .45, vol: .85 },
        counter: [{ type: 'bell',  knobs: [[.1, .38], [.5, .9], [.35, .7]], octave: 1, hp: .42, reverb: .65, echo: .48, pan: -.3, vol: .46 },
                  { type: 'vibes', knobs: [.5, .5, .5], octave: 1, hp: .4, reverb: .6, echo: .45, pan: .3, vol: .46 }], // (overnight 9: vibes for the pluck, rated bad)
    },
    drums:   { grooves: { sparse: 3, halfTime: 1 }, hats: { euclid: 3, eighths: 1 }, density: [.12, .32], fills: 0, again: ['hats', 'turn'] },
    bass:    { methods: { long: 5, pulse: 1 }, density: [0, .25] },
    melody:  { methods: { contour: 3, callResponse: 2, motif: 2, cells: 1 }, density: [.08, .3], octaves: [0, 1] }, // (overnight 5: cells, public-domain phrases: blocks.js)
    counter: { methods: { gaps: 4, arpeggio: 2 }, density: [.1, .38] },
    chords:  { rhythms: { held: 6, broken: 2 }, voicings: { open: 3, seventh: 2, ninth: 2, sus: 1 } },
    enter:   { kick: 4, snare: 9, hat: 3, perc: 4, bass: 2, lead: 2, chords: 1, counter: 3 },
    forms:   bandForms.drift, bars: { ...bandBars, intro: [4, 4, 2, 4, 8, 4], verse: [8, 16], chorus: [8, 16] },
    master:  { drive: [.12, .24], echoSteps: [6, 8, 12], echoFeedback: [.38, .52], echoTone: [.4, .6], reverbSize: [.78, .96], reverbDamp: [.25, .48], reverbCut: .42, tone: [.68, .82], wobble: [0, .18], loudness: -4, glue: [.1, .3] },
});

// ============================================================================
// LO-FI
// ============================================================================
musicStyles.lofi = musicBandStyle({
    key: 'lofi', name: 'Lo-fi',
    soft: true, gentle: true, wanderLines: true, majorSevenths: true, longEnough: 180, lazyBass: true, compTurns: true, // (what the arrangement does: the properties at the top)
    rootless: true, rootlessEnding: true, chordToneLines: true, counterRoles: ['answer', 'line', 'answer'],
    // (overnight 11, critic lofi #1: a chorus's counter was about one note a bar, a sparse answer or a guide tone a chord. Now a
    // plucked line on its kalimba or piano, an arpeggio, or a two-tone riff in the tune's gaps)
    peakCounters: ['line', 'arp', 'pedal'], pluckedLine: true,
    laterSecond: 'line', noForcedSecond: true, secondLift: 5,
    // (overnight 9: curated palettes, one a song from its variation seed: sounds that go together, from
    // the good-rated rows, and the master EQ [low, low-mid, high dB] that suits them (band.js))
    palettes: [{ name: 'Tape', lead: 'keys', counter: 'kalimba', bass: 'sub', eq: [1, -1.5, -1] },
               { name: 'Upright', lead: 'piano', counter: 'kalimba', bass: 'sbass', eq: [.5, -1.5, -1] },
               { name: 'Rhodes', lead: 'fmpiano', counter: 'piano', bass: 'sub', eq: [1, -2, -1] }],
    kits: { wood: 1, studio: 2, style: 2 }, // overnight 3: drum kits (band.js bandKits; 'style': the sounds below); overnight 4: the studio kit; overnight 9: no 808 kit (the user: its kick "weak and muffled")
    writeRev: 3, // overnight 3: the staged arrangement, registers by pitch, closes, the lead against its harmony (band.js)
    riser: 0, // (no risers: not lo-fi's way)
    fillKinds: ['pickup', 'cut', 'cut'], // (a pickup or a dropout, never a build: docs/gates/style-lofi.md)
    ending: { fadeBars: [4, 6, 8] }, // (overnight 11: a fade's bars, home's two held included: it was always 8, a long drumless tail)
    registers: { verse: 8, chorus: 13, lo: 5, hi: 24 }, // (overnight 7: floor D4, a pad under it) (a lead lower than Synthwave's, about F4 and A#4: docs/gates/style-lofi.md)
    voiceRev: 2, // overnight 3: revised voices (synth.js) and mix (effects.js, master.mixRev)
    // (after listening, 2026-11-27: tightened as the Groove MIDI hip-hop drummers play
    // (docs/reference/groove-stats.json, 'hiphop slow'): swing under a tenth of a sixteenth where
    // it was .12 to .26, the snare 3 ms behind the kick where it was 20 ms; overnight 3's lazy
    // snare (26 ms) sounded late)
    bpm: [68, 88], swing: [.8, .04, .1],
    scales: ['dorian', 'minor', 'major', 'dorian', 'minor', 'major', 'majorPentatonic'], moods: ['nostalgic', 'dreamy', 'dark'], // (pentatonic now and then: its chords have no sevenths)
    sounds: {
        kick:    { type: 'akick',  knobs: [[.22, .45], [.42, .68], [.18, .35]], vol: .95, vary: { vel: .18, time: .22, drop: 0 } },
        snare:   [{ type: 'asnare', knobs: [[.2, .45], [.22, .45], [.35, .6]], reverb: .07, vol: .82, lag: 3, vary: { vel: .22, time: .28, drop: 0 } },
                  { type: 'clap',   knobs: [[.15, .4], [.22, .48], [.4, .75]], reverb: .08, vol: .78, lag: 3, vary: { vel: .22, time: .28, drop: 0 } }],
        hat:     { type: 'ahat',   knobs: [[.04, .2], [.2, .45], [.15, .4]], pan: .22, vol: .52, vary: { vel: .42, time: .32, drop: .08 } },
        perc:    { type: 'crackle', knobs: [[.25, .6], [.15, .45], [.25, .6]], vol: .85, pan: -.12, vary: { vel: .85, time: 1, drop: .5 } },
        bass:    [{ type: 'sub',   knobs: [[.3, .65], [.2, .45], [.25, .5]], octave: -2, vol: .95 },
                  { type: 'sbass', knobs: [[.12, .35], [.15, .38], [.25, .5]], octave: -2, cutoff: .55, vol: .9 }],
        lead:    [{ type: 'keys',  knobs: [[.2, .55], [.35, .7], [.25, .6]],  vol: .95, hp: .28, chorus: .35, reverb: .35, echo: .28, vary: { vel: .2, time: .35, drop: 0 } },
                  { type: 'piano', knobs: [[.22, .45], [.18, .4], [.45, .75]], vol: .9,  hp: .25, reverb: .38, echo: .25, vary: { vel: .22, time: .35, drop: 0 } },
                  { type: 'fmpiano', knobs: [.3, .5, .5], vol: .92, hp: .28, chorus: .3, reverb: .35, echo: .28, vary: { vel: .2, time: .35, drop: 0 } }],
                  // (overnight 12: the Rhodes at tone .3, its FM piano softened at 3 kHz, not 4: the Lo-fi lead the user heard harsh)
                  // (overnight 9: the pluck out: the user heard it "too harsh and fake"; a sampled FM electric piano in, CC0 VCSL)
        chords:  { type: 'keys',   knobs: [[.18, .48], [.45, .8], [.3, .65]], octave: -1, hp: .32, chorus: .48, reverb: .32, vol: .82, vary: { vel: .15, time: .35, drop: 0 } },
        counter: [{ type: 'piano',  knobs: [[.22, .45], [.18, .4], [.45, .75]], octave: 1, hp: .4, reverb: .38, echo: .28, pan: -.25, vol: .48 }, // (overnight 9: the piano for the pluck)
                  { type: 'kalimba', knobs: [.5, .5, .5], hp: .4, reverb: .38, echo: .3, pan: -.25, vol: .5 }], // (overnight 9: a sampled kalimba, CC0 VCSL)
    },
    drums:   { grooves: { boomBap: 5, halfTime: 2, backbeat: 1 }, hats: { eighths: 2, offbeat: 1, euclid: 1 }, density: [.35, .65], fills: .35, percEvery: 1, again: ['hats', 'ghost', 'push', 'turn'], fillBeats: 1,
             // (overnight 5: the drums' feel, rules written from what real drummers do: the Groove MIDI
             // Dataset's averages for the genre and tempo (docs/reference/groove-stats.json, study only),
             // rounded to .05: each drum's velocity at each sixteenth, scaled to its top level; ghost
             // snares, onsets a bar at each sixteenth; how much a fill rises)
             feel: { from: 'hiphop slow', kick: [.60, .30, .65, .35, .45, .25, .40, .30, .65, .30, .50, .40, .55, .40, .40, .25],
             snare: [.30, .60, .40, .40, .95, .40, .40, .40, .45, .55, .55, .40, .90, .60, .70, .50],
             hat: [.70, .35, .65, .35, .80, .35, .70, .40, .75, .35, .65, .35, .80, .40, .70, .35],
             ghostAt: [.05, .00, .05, .05, .00, .05, .10, .05, .05, .00, .05, .10, .00, .05, .05, .05], ghostVel: [.18, .3], fillRamp: .15 } },
    bass:    { methods: { walking: 1, follow: 3, pulse: 2, syncopated: 2 }, density: [.22, .48], again: { walking: ['syncopated', 'follow'], follow: ['walking', 'syncopated'], pulse: ['walking', 'syncopated'], syncopated: ['walking', 'pulse'] } },
    melody:  { methods: { callResponse: 3, motif: 3, contour: 2, cells: 2 }, density: [.22, .46], octaves: [0, 0, 1] }, // (overnight 5: cells, public-domain phrases: blocks.js)
    counter: { methods: { gaps: 4, arpeggio: 1 }, density: [.2, .42] },
    chords:  { rhythms: { comp: 4, held: 3, stabs: 1, offbeat: 1 }, voicings: { seventh: 3, ninth: 3, open: 1 } },
    enter:   { kick: 2, snare: 2, hat: 2, perc: 1, bass: 2, lead: 2, chords: 1, counter: 3 }, // (overnight 5: the lead from energy 2, so a quiet opening chorus has its tune; the counter-melody from the choruses, energy 3: it was 4, never)
    forms:   bandForms.lofi, bars: bandBars,
    master:  { drive: [.24, .38], echoSteps: [3, 6], echoFeedback: [.18, .32], echoTone: [.35, .52], reverbSize: [.38, .6], reverbCut: .38, tone: [.42, .65], wobble: [.2, .5], dusty: [.25, .75], loudness: -2, glue: [.3, .5] },
});

// ============================================================================
// DEEP HOUSE (overnight 10: docs/superpowers/specs/2026-12-06-deep-house-jazz-hop-design.md)
// ============================================================================
// Warm and musical, not Techno with chords: the kick on every beat, a clap on two and four, the
// open hat on every and (the perc slot, choked by the closed hats' sixteenths), minor-seventh and
// ninth stabs on keys, FM piano or a pad ducking to the kick, a warm sub, and a sparse, hooky
// mallet or keys tune. Breakdowns strip back to the chords (arrange.js); drops come back to the floor.
musicStyles.house = musicBandStyle({
    key: 'house', name: 'Deep house',
    keyLift: .15, // (overnight 11: the last peak a whole tone (or a semitone) up in some songs, its last bar home's dominant, into the loop and the home-key ending)
    wanderLines: true, majorSevenths: true, rootless: true, chordToneLines: true, buildLift: 2, // (what the arrangement does: the properties at the top)
    introBars: [4, 4, 4, 2], // (DJs mix in on the drums: 4-bar intros mostly, 8 in about one song in eight (arrangeForm), never 16: "8 bars is probably too long for an intro for a lot of these")
    leadThin: .3, // (the tune sparse and hooky: three in ten of its short off-beat notes rest)
    counterRoles: ['answer', 'line', 'answer'],
    // (overnight 11, critic house #2: the drop's counter a mallet arpeggio or a riff in the tune's gaps, not a sparse answer,
    // and its comp never fewer hits than the verse's: an off-beat comp went to comp2's three)
    peakCounters: ['arp', 'pedal'], peakComp: { offbeat: ['stabs2', 'stabs', 'eighths'], comp: ['stabs2', 'stabs', 'comp2'] },
    peakCounterVel: .6, // (W8 review: that moving drop counter as loud as the lead, 5.5 dB over before; at .6 of its velocity, about 5.5 dB under it as the other styles' are)
    // (curated palettes, one a song from its variation seed, and the master EQ [low, low-mid, high dB] that suits them (band.js))
    palettes: [{ name: 'Warehouse', lead: 'marimba', chords: 'keys', bass: 'sub', eq: [1, -1.5, -1.5] },
               { name: 'Velvet', lead: 'vibes', chords: 'fmpiano', bass: 'sbass', eq: [.5, -2, -1.5] },
               { name: 'Sunrise', lead: 'vibes', chords: 'spad', bass: 'sub', counter: 'kalimba', eq: [1, -1.5, -1] }],
    kits: { punch: 2, style: 2 }, // (the 909-style punch kit, or the style's own analogue drums; no wood, no 808)
    voiceRev: 2, // revised voices (synth.js) and mix (effects.js, master.mixRev)
    writeRev: 3, // the staged arrangement, registers by pitch, closes, the lead against its harmony (band.js)
    registers: { verse: 12, chorus: 17, lo: 3 }, // (a floor at C4, so the stabs fit under the tune)
    riser: 0, // (no risers: rated bad)
    fillKinds: ['snareBuild', 'pickup', 'cut', 'roll'],
    ending: { kinds: ['fade', 'cadence', 'hit'] }, // (a DJ's fade, or a last stab)
    bpm: [118, 124], swing: [.6, .04, .12], // (a light sixteenth lilt in three songs of five)
    scales: ['minor', 'dorian', 'minor', 'dorian', 'minor', 'major'], moods: ['dreamy', 'nostalgic', 'dark', 'bright'],
    sounds: {
        kick:    { type: 'akick',  knobs: [[.55, .8], [.45, .7], [.3, .5]], vol: 1.05 },
        snare:   [{ type: 'clap',  knobs: [[.4, .7], [.3, .55], [.35, .65]], reverb: .06, vol: .82 },
                  { type: 'asnare', knobs: [[.5, .8], [.25, .45], [.45, .75]], reverb: .05, vol: .85 }],
        // (the closed hats' sixteenths, or a shaker for them in a song on the style's own drums; one choke group with the open hat)
        hat:     [{ type: 'ahat',   knobs: [[.02, .12], [.45, .7], [.35, .6]], pan: .25, vol: .55, chokeGroup: 1, vary: { vel: .25, time: 0, drop: .03 } },
                  { type: 'shaker', knobs: [[.1, .3], [.45, .75], [.2, .5]], pan: .25, vol: .6, vary: { vel: .3, time: 0, drop: .04 } }],
        // the open hat on the off-beats (the perc slot), closed by the next closed hat
        perc:    { type: 'ahat',   knobs: [[.55, .7], [.4, .62], [.45, .6]], pan: -.18, vol: .6, chokeGroup: 1 },
        bass:    [{ type: 'sub',   knobs: [[.25, .55], [.3, .55], [.3, .55]], octave: -2, pump: .45, pumpMode: 'kick', vol: 1.0 },
                  { type: 'sbass', knobs: [[.2, .45], [.25, .5], [.25, .5]], octave: -2, pump: .42, pumpMode: 'kick', cutoff: .6, vol: .95 }],
        lead:    [{ type: 'marimba', knobs: [.5, .5, .5], vol: .95, hp: .28, reverb: .35, echo: .42 },
                  { type: 'vibes',   knobs: [.5, .5, .5], vol: .95, hp: .3, chorus: .2, reverb: .38, echo: .42 },
                  { type: 'fmpiano', knobs: [.5, .5, .5], vol: .92, hp: .28, chorus: .3, reverb: .35, echo: .38 },
                  { type: 'keys',    knobs: [[.3, .6], [.3, .6], [.2, .5]], vol: .95, hp: .3, chorus: .35, reverb: .35, echo: .4 }],
        // the stabs, ducking to the kick at about Synthwave's depth
        chords:  [{ type: 'keys',    knobs: [[.3, .6], [.25, .5], [.25, .55]], octave: -1, hp: .32, chorus: .45, reverb: .32, echo: .25, pump: .5, pumpMode: 'kick', vol: .82 },
                  { type: 'fmpiano', knobs: [.5, .5, .5], octave: -1, hp: .32, chorus: .3, reverb: .32, echo: .25, pump: .5, pumpMode: 'kick', vol: .82 },
                  { type: 'spad',    knobs: [[.35, .65], [.3, .55], [.4, .75]], octave: -1, hp: .35, chorus: .6, reverb: .45, pump: .55, pumpMode: 'kick', sweep: .5, vol: .78 }],
        counter: [{ type: 'kalimba', knobs: [.5, .5, .5], hp: .4, reverb: .38, echo: .38, pan: .3, vol: .5 },
                  { type: 'vibes',   knobs: [.5, .5, .5], octave: 1, hp: .38, reverb: .4, echo: .4, pan: -.3, vol: .5 },
                  { type: 'fmpiano', knobs: [.3, .5, .5], hp: .38, reverb: .36, echo: .35, pan: .3, vol: .5 }],
    },
    drums:   { grooves: { fourFloor: 5, backbeat: 1 }, hats: { sixteenths: 3, offbeat: 2 }, density: [.55, .85], fills: .6, again: ['hats', 'ghost', 'turn', 'perc'] }, // (no pushed kick: four on the floor stays; its off-beat hat doubled never onto the beat)
    bass:    { methods: { syncopated: 3, octave: 3, follow: 2, pulse: 1 }, density: [.4, .7], again: { syncopated: ['octave', 'follow'], octave: ['syncopated', 'follow'], follow: ['syncopated', 'octave'], pulse: ['octave', 'syncopated'] } },
    melody:  { methods: { motif: 3, callResponse: 3, riff: 2, cells: 1 }, density: [.25, .48], octaves: [0, 0, 1] },
    counter: { methods: { gaps: 3, arpeggio: 2 }, density: [.3, .55] },
    chords:  { rhythms: { stabs: 4, offbeat: 3, comp: 1, held: 1 }, voicings: { ninth: 3, seventh: 3, open: 1 } },
    enter:   { kick: 2, snare: 2, hat: 2, perc: 3, bass: 1, lead: 2, chords: 1, counter: 3 },
    forms:   bandForms.house, bars: { ...bandBars, intro: [4, 4, 4, 2, 8], drop: [16, 16, 8] },
    master:  { drive: [.28, .42], echoSteps: [3, 3, 6], echoFeedback: [.25, .38], echoTone: [.42, .6], reverbSize: [.45, .68], reverbDamp: [.4, .6], reverbCut: .4, tone: [.8, .9], wobble: 0, echoPump: .35, glue: [.45, .7] },
});

// JAZZ-HOP (overnight 10: docs/superpowers/specs/2026-12-06-deep-house-jazz-hop-design.md)
// ============================================================================
// A hip-hop beat under jazz harmony and jazz instruments, and clearly not Lo-fi: clean (no crackle,
// dusty or wobble), awake (85-98 bpm against Lo-fi's 68-88), crisp boom bap on the grid (the studio
// kit's sampled snare up front), ii-V turnarounds and ninths, the sampled upright bass walking, and
// vibes, FM piano or marimba up front in a drier, closer, brighter room with a little plate.
musicStyles.jazzhop = musicBandStyle({
    key: 'jazzhop', name: 'Jazz-hop',
    soft: true, wanderLines: true, majorSevenths: true, longEnough: 170, compTurns: true, answeringBass: true, // (what the arrangement does: the properties at the top)
    rootless: true, rootlessEnding: true, chordToneLines: true, twoFive: true, writtenNinths: true,
    // (curated palettes, one a song from its variation seed: the upright bass in every one; the master EQ
    // [low, low-mid, high dB] a little brighter than Lo-fi's)
    palettes: [{ name: 'Blue Note', lead: 'vibes', chords: 'fmpiano', bass: 'dbass', eq: [.5, -1.5, -.5] },
               { name: 'Corner', lead: 'fmpiano', chords: 'keys', counter: 'kalimba', bass: 'dbass', eq: [.5, -1.5, -.5] },
               { name: 'Mallet', lead: 'marimba', chords: 'piano', bass: 'dbass', eq: [.5, -1, -.5] }],
    kits: { studio: 3, style: 1 }, // (the studio kit's recorded snare and hats first; never the wood kit's felt toms and brushes)
    writeRev: 3, voiceRev: 2,
    riser: 0,
    fillKinds: ['pickup', 'pickup', 'cut', 'snareBuild'], // (a pickup or a dropout, now and then a short snare build: never a tom run)
    registers: { verse: 9, chorus: 15, lo: 5, hi: 28 }, // (a lead a little higher than Lo-fi's, up front, and its chorus clearly over the verse: about F#4 to C5)
    // (hip-hop swing a little more often than Lo-fi; the snare on the kick's grid, not behind it)
    bpm: [85, 98], swing: [.9, .04, .1],
    scales: ['dorian', 'minor', 'major', 'dorian', 'minor', 'major', 'mixolydian'], moods: ['nostalgic', 'dreamy', 'bright', 'dark'],
    sounds: {
        kick:    { type: 'akick',  knobs: [[.42, .65], [.32, .52], [.3, .5]], vol: 1.0, vary: { vel: .1, time: .08, drop: 0 } },
        snare:   [{ type: 'asnare', knobs: [[.5, .75], [.25, .45], [.45, .7]], reverb: .05, vol: .95, vary: { vel: .12, time: .1, drop: 0 } },
                  { type: 'clap',   knobs: [[.3, .55], [.2, .4], [.35, .6]], reverb: .05, vol: .85, vary: { vel: .12, time: .1, drop: 0 } }],
        hat:     { type: 'ahat',   knobs: [[.03, .15], [.4, .65], [.25, .5]], pan: .22, vol: .55, vary: { vel: .3, time: .12, drop: .04 } },
        perc:    { type: 'shaker', knobs: [[.1, .3], [.4, .65], [.2, .45]], pan: -.25, vol: .5, vary: { vel: .35, time: .1, drop: .1 } },
        bass:    { type: 'dbass',  knobs: [[.35, .7], [.35, .65], [.3, .6]], octave: -2, vol: 1.0 },
        lead:    [{ type: 'vibes', knobs: [.5, .5, .5], vol: .95, hp: .3, chorus: .15, reverb: .24, echo: .22, vary: { vel: .15, time: .12, drop: 0 } },
                  { type: 'fmpiano', knobs: [.3, .5, .5], vol: .92, hp: .28, chorus: .2, reverb: .24, echo: .22, vary: { vel: .15, time: .12, drop: 0 } },
                  { type: 'marimba', knobs: [.5, .5, .5], vol: .95, hp: .28, reverb: .22, echo: .2, vary: { vel: .15, time: .12, drop: 0 } }],
        chords:  [{ type: 'fmpiano', knobs: [.5, .5, .5], octave: -1, hp: .32, chorus: .25, reverb: .22, vol: .8, vary: { vel: .12, time: .12, drop: 0 } },
                  { type: 'keys',  knobs: [[.3, .6], [.35, .65], [.2, .5]], octave: -1, hp: .32, chorus: .35, reverb: .22, vol: .8, vary: { vel: .12, time: .12, drop: 0 } },
                  { type: 'piano', knobs: [[.3, .55], [.2, .45], [.45, .75]], octave: -1, hp: .3, reverb: .24, vol: .82, vary: { vel: .12, time: .12, drop: 0 } }],
        counter: [{ type: 'piano',   knobs: [[.3, .55], [.2, .45], [.45, .75]], octave: 1, hp: .4, reverb: .26, echo: .22, pan: -.25, vol: .48 },
                  { type: 'kalimba', knobs: [.5, .5, .5], hp: .4, reverb: .26, echo: .24, pan: -.25, vol: .5 },
                  { type: 'vibes',   knobs: [.5, .5, .5], octave: 1, hp: .38, reverb: .26, echo: .24, pan: .28, vol: .5 }],
    },
    drums:   { grooves: { boomBap: 5, backbeat: 2 }, hats: { eighths: 3, sixteenths: 1, offbeat: 1 }, density: [.45, .75], fills: .55, again: ['hats', 'ghost', 'push', 'turn'], fillBeats: 2,
             // (the drums' feel: the Groove MIDI Dataset's hip-hop drummers at the faster tempo
             // (docs/reference/groove-stats.json 'hiphop mid', study only), each drum's velocity at each sixteenth
             // rounded to .05; ghost snares, onsets a bar at each sixteenth (rate x ghost share); the data's fills
             // barely rise (.016): a small rise kept)
             feel: { from: 'hiphop mid', kick: [.70, .35, .55, .50, .55, .40, .60, .40, .55, .50, .70, .50, .55, .75, .60, .55],
             snare: [.70, .35, .80, .35, .95, .55, .40, .35, .50, .35, .80, .45, .95, .45, .85, .40],
             hat: [.70, .35, .50, .35, .75, .45, .50, .25, .60, .45, .60, .40, .70, .45, .65, .65],
             ghostAt: [.00, .15, .00, .05, .00, .05, .10, .20, .10, .25, .00, .10, .00, .20, .00, .15], ghostVel: [.18, .3], fillRamp: .1 } },
    bass:    { methods: { walking: 3, follow: 2, syncopated: 2, pulse: 1 }, density: [.35, .6], again: { walking: ['follow', 'pulse'], follow: ['pulse', 'walking'], syncopated: ['follow', 'pulse'], pulse: ['follow', 'syncopated'] } }, // (overnight 11: a return's bass mostly roots, never more passing tones: under ninth chords they crowd)
    melody:  { methods: { callResponse: 3, motif: 3, contour: 2, cells: 2 }, density: [.3, .55], octaves: [0, 0, 1] },
    counter: { methods: { gaps: 4, arpeggio: 1 }, density: [.25, .45] },
    chords:  { rhythms: { comp: 4, stabs: 2, held: 2, offbeat: 1 }, voicings: { ninth: 4, seventh: 3 } },
    enter:   { kick: 2, snare: 2, hat: 2, perc: 3, bass: 1, lead: 2, chords: 1, counter: 3 },
    forms:   bandForms.lofi, bars: bandBars,
    master:  { drive: [.22, .34], echoSteps: [3, 6], echoFeedback: [.15, .28], echoTone: [.45, .62], reverbSize: [.25, .42], reverbDamp: [.45, .6], reverbCut: .4, tone: [.6, .78], wobble: 0, glue: [.35, .55] },
});
