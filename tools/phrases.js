'use strict';

// The four diagnostic phrases of the Pass 3 sound reel: short, original (written for this
// project, no imported material), each made to expose one thing a listener judges in 5 s.
// Each is a first-revision song; tools/strip-rev.js addRev makes its candidate (the same
// notes, the revised voices, the piano's pedal).
//   1 piano-chorale   a pedalled four-chord chorale, both hands: sustain, register, blend
//   2 piano-velocity  one key at four velocities in three registers: timbre against force
//   3 synth-lead      a lead climbing to A5 over a held pad and bass: high-note harshness,
//                     the bass roughening the lead through the master (IMD)
//   4 synth-groove    kick, snare, hats, bass bounce and a pluck counter-line: gain staging

const major = [0, 2, 4, 5, 7, 9, 11], minor = [0, 2, 3, 5, 7, 8, 10];

function chorale()
{
    // I vi IV V | I IV V I, a chord each half bar (8 steps); the right hand's top voice moves
    const chords = [0, 5, 3, 4, 0, 3, 4, 0], top = [4, 5, 5, 4, 4, 5, 6, 7];
    const left = [], right = [];
    chords.forEach((r, k) =>
    {
        const s = k*8;
        left.push([s, r - 7, 8, .55], [s, r, 8, .42]);
        right.push([s, r + 2 - (r > 3 ? 7 : 0), 8, .38], [s, r + 4 - (r > 3 ? 7 : 0), 8, .38], [s, top[k], 8, .6]);
    });
    return {
        v: 1, name: 'chorale', bpm: 72, key: 3, scale: major, beatsPerBar: 4, seed: 1,
        instruments: [
            { type: 'piano', knobs: [.42, .32, .72], vol: 1.05, octave: -1, pan: -.2, reverb: .36 },
            { type: 'piano', knobs: [.5, .38, .7], vol: 1.3, pan: .15, hp: .15, reverb: .36 }],
        patterns: [{ inst: 0, bars: 4, fixed: true, notes: left }, { inst: 1, bars: 4, fixed: true, notes: right }],
        sections: [{ bars: 4, chords: [0], patterns: [0, 1] }], order: [0],
        master: { drive: 0, echoFeedback: 0, reverbSize: .62, reverbDamp: .42, reverbCut: .35 },
    };
}
// its pedal: down a step after each chord is struck, up as the next is
const choralePedals = song => song.patterns[0].pedals = Array.from({ length: 8 }, (_, k) => [k*8 + 1, k*8 + 8]);

function velocity()
{
    // A3, then A5, then A1, each at .2, .4, .6, .85: a note every 4 steps at 140 bpm
    const notes = [];
    [0, 14, -14].forEach((d, r) => [.2, .4, .6, .85].forEach((v, k) => notes.push([(r*4 + k)*4, d, 4, v])));
    return {
        v: 1, name: 'velocity', bpm: 140, key: 0, scale: major, beatsPerBar: 4, seed: 1,
        instruments: [{ type: 'piano', knobs: [.5, .4, .7], vol: 1.2, reverb: .25 }],
        patterns: [{ inst: 0, bars: 4, fixed: true, notes }],
        sections: [{ bars: 4, chords: [0], patterns: [0] }], order: [0],
        master: { drive: 0, echoFeedback: 0, reverbSize: .5, reverbDamp: .45, reverbCut: .35 },
    };
}

// Synthwave's instruments as its style sets them (styles.js), knobs mid-range
const synthMaster = { drive: .35, echoSteps: 3, echoFeedback: .35, echoTone: .55, reverbSize: .66, reverbDamp: .5, reverbCut: .38, tone: .94, echoPump: .4 };

function lead()
{
    // over a held minor pad and bass: eighths climbing A4 to A5 and back, hard
    const melody = [7, 9, 10, 11, 12, 13, 14, 14, 13, 12, 11, 10, 9, 8, 7, 7].map((d, k) => [k*2, d, 2, .9]);
    return {
        v: 1, name: 'lead', bpm: 110, key: 0, scale: minor, beatsPerBar: 4, seed: 1,
        instruments: [
            { type: 'slead', knobs: [.72, .22, .55], vol: 1.12, hp: .25, chorus: .45, reverb: .3, echo: .42 },
            { type: 'spad', knobs: [.55, .5, .65], vol: .85, octave: -1, hp: .35, chorus: .8, reverb: .45 },
            { type: 'sbass', knobs: [.62, .52, .24], vol: .95, octave: -2 }],
        patterns: [{ inst: 0, bars: 2, fixed: true, notes: melody },
            { inst: 1, bars: 2, fixed: true, notes: [[0, 0, 32, .7], [0, 2, 32, .7], [0, 4, 32, .7]] },
            { inst: 2, bars: 2, fixed: true, notes: [[0, 0, 15, .85], [16, 0, 15, .85]] }],
        sections: [{ bars: 2, chords: [0], patterns: [0, 1, 2] }], order: [0, 0],
        master: { ...synthMaster },
    };
}

function groove()
{
    const kick = [0, 4, 8, 12].map(s => [s, 0, 1, 1]), snare = [4, 12].map(s => [s, 0, 1, .9]),
        hat = [2, 6, 10, 14].map(s => [s, 0, 1, .7]),
        bass = Array.from({ length: 8 }, (_, k) => [k*2, k%2 ? 7 : 0, 2, k%2 ? .75 : .9]),
        pluck = Array.from({ length: 16 }, (_, k) => [k, [0, 2, 4, 7][k%4], 1, k%4 ? .6 : .8]);
    return {
        v: 1, name: 'groove', bpm: 112, key: 0, scale: minor, beatsPerBar: 4, seed: 1,
        instruments: [
            { type: 'akick', knobs: [.7, .52, .38], vol: 1 },
            { type: 'asnare', knobs: [.6, .6, .65], vol: .95, reverb: .42 },
            { type: 'ahat', knobs: [.12, .6, .5], vol: .7, pan: .3 },
            { type: 'sbass', knobs: [.62, .52, .24], vol: .95, octave: -2, pump: .55, pumpMode: 'kick' },
            { type: 'pluck', knobs: [.6, .32, .58], vol: .55, octave: 1, hp: .42, echo: .45, pan: .38 }],
        patterns: [{ inst: 0, bars: 1, notes: kick }, { inst: 1, bars: 1, notes: snare }, { inst: 2, bars: 1, notes: hat },
            { inst: 3, bars: 1, fixed: true, notes: bass }, { inst: 4, bars: 1, fixed: true, notes: pluck }],
        sections: [{ bars: 3, chords: [0], patterns: [0, 1, 2, 3, 4] }], order: [0],
        master: { ...synthMaster },
    };
}

module.exports = {
    phrases: [
        { name: 'piano-chorale', song: chorale, pedals: choralePedals },
        { name: 'piano-velocity', song: velocity },
        { name: 'synth-lead', song: lead },
        { name: 'synth-groove', song: groove },
    ],
};
