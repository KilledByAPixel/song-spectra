'use strict';

// Hand-built songs for tests/score-print.test.js: a band song in A major (key 0) with the
// band's slots 0 kick, 1 snare, 2 hat, 3 perc, 4 bass, 5 lead, 6 chords, 7 counter, then (for
// ten slots and more) 8 riser, 9 second voice, 10 bed. Notes: [step, degree, length, velocity].
// Two bars: I (A C# E) then IV (D F# A) in the chords; the counter, riser, second and bed play
// notes outside both chords, so any of them counted as harmony would rename the chords.
const types = ['akick', 'asnare', 'ahat', 'clap', 'sbass', 'slead', 'spad', 'pluck', 'strings', 'strings', 'spad'];
function bandSong({ slots = 10, style = 'synthwave', lead, counter, second, edit = true } = {})
{
    const parts = {
        0: [[0, 0, 1, .9], [8, 0, 1, .9], [16, 0, 1, .9], [24, 0, 1, .9]],
        1: [[4, 0, 1, .9], [12, 0, 1, .9], [20, 0, 1, .9], [28, 0, 1, .9]],
        4: [[0, 0, 8, .7], [8, 0, 8, .7], [16, 3, 8, .7], [24, 3, 8, .7]],
        5: lead || [[0, 4, 4, .7], [6, 5, 2, .7], [8, 7, 4, .7], [16, 5, 4, .7], [22, 7, 2, .7], [24, 8, 6, .7]],
        6: [[0, 0, 16, .5], [0, 2, 16, .5], [0, 4, 16, .5], [16, 3, 16, .5], [16, 5, 16, .5], [16, 7, 16, .5]],
        7: counter || [[0, 8, 8, .5], [8, 6, 8, .5], [16, 6, 8, .5], [24, 8, 8, .5]],
        8: [[0, 1, 32, .4]],
        9: second || [[0, 13, 16, .5], [16, 13, 16, .5]],
        10: [[0, 6, 32, .3]],
    };
    const instruments = types.slice(0, slots).map((type, k) => ({ type, ...(k == 4 ? { octave: -2 } : k == 6 ? { octave: -1 } : {}) }));
    const patterns = [];
    for (let k = 0; k < slots; ++k)
        parts[k] && patterns.push({ inst: k, bars: 2, fixed: true, notes: parts[k] });
    return {
        v: 1, bpm: 120, key: 0, scale: [0, 2, 4, 5, 7, 9, 11], beatsPerBar: 4, seed: 1,
        instruments, patterns,
        sections: [{ name: 'chorus', bars: 2, chords: [0, 3], patterns: patterns.map((_, k) => k) }], order: [0],
        ...(edit ? { edit: { style, pinned: {}, draws: {} } } : {}),
    };
}

// the two-hand piano song of tests/score-print.test.js, one phrase with a pedal
const pianoSong = () => ({
    v: 1, bpm: 90, key: 0, scale: [0, 2, 4, 5, 7, 9, 11], beatsPerBar: 4, seed: 1,
    instruments: [{ type: 'piano', octave: -1, voiceRev: 2, pedalGroup: 1 }, { type: 'piano', octave: 0, voiceRev: 2, pedalGroup: 1 }],
    patterns: [{ inst: 0, bars: 2, fixed: true, notes: [[0, -7, 16, .5], [0, -5, 16, .5], [0, -3, 16, .5], [16, -4, 16, .5], [16, -2, 16, .5], [16, 0, 16, .5]], pedals: [[1, 32]] },
        { inst: 1, bars: 2, fixed: true, notes: [[0, 9, 4, .6], [4, 8, 4, .6], [8, 11, 12, .6], [20, 7, 4, .6], [24, 9, 8, .6]] }],
    sections: [{ name: 'A', bars: 2, chords: [0, 3], patterns: [0, 1] }], order: [0],
    edit: { style: 'piano', pinned: {}, draws: {} },
});

module.exports = { bandSong, pianoSong };
