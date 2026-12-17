'use strict';

///////////////////////////////////////////////////////////////////////////////
// tables.js - what every style draws from
//
// Scales, SP13KTRA's step patterns and grooves, song names, and the small random helpers
// the styles share. A style picks from these; nothing here makes a song.
//
// Called from: techno.js and the other styles, generate.js, the bench.
///////////////////////////////////////////////////////////////////////////////

// every style, by its key: each style's file adds itself (see generate.js for what a style is)
const musicStyles = {};

// a style by its name, or nothing (a name from a file is never trusted to be one of ours)
const musicStyleNamed = name => Object.prototype.hasOwnProperty.call(musicStyles, name) ? musicStyles[name] : undefined;

// scales as semitones from the key; the first four are SP13KTRA's
const musicScales =
{
    minorPentatonic: [0,3,5,7,10],
    majorPentatonic: [0,2,4,7,9],
    inSen:           [0,1,5,7,8],   // the flat second: dark
    suspended:       [0,2,5,7,10],
    minor:           [0,2,3,5,7,8,10],
    major:           [0,2,4,5,7,9,11],
    dorian:          [0,2,3,5,7,9,10],
    mixolydian:      [0,2,4,5,7,9,10], // the flat seventh: major, folk-bright (overnight 2: the Piano's modes)
};
const musicScaleNames =
{
    minorPentatonic: 'minor pentatonic', majorPentatonic: 'major pentatonic', inSen: 'in-sen',
    suspended: 'suspended', minor: 'minor', major: 'major', dorian: 'dorian', mixolydian: 'mixolydian',
};

// the name of a song's scale, if it is one of ours
const musicScaleOf = scale => Object.keys(musicScales).find(k => musicScales[k].join() == scale.join());

// key 0 is A
const musicKeyNames = ['A','B♭','B','C','C♯','D','E♭','E','F','F♯','G','A♭'];
const musicKeyName = key => musicKeyNames[(key%12 + 12)%12];

// SP13KTRA's eight 16-step patterns: bit i is the sixteenth i of the bar
const musicStepPatterns = [0x4444,0xAAAA,0x6DB6,0xFFFF,0x2222,0x5555,0x8888,0x9999];

// SP13KTRA's grooves, a kick and a snare pattern as a pair so they agree
const musicGrooves =
[
    { name: 'four on the floor', kick: 0x1111, snare: 0x1010 },
    { name: 'two-step',          kick: 0x0401, snare: 0x1010 },
    { name: 'half time',         kick: 0x0409, snare: 0x0100 },
    { name: 'busy floor',        kick: 0x5111, snare: 0x9010 },
    { name: 'electro',           kick: 0x0441, snare: 0x1010 },
    { name: 'broken beat',       kick: 0x0821, snare: 0x9010 },
    { name: 'heartbeat',         kick: 0x0101, snare: 0 },
    { name: 'barely there',      kick: 0x0001, snare: 0x1000 },
];

// the steps set in a bit pattern
const musicBits = (bits, steps = 16) => [...Array(steps).keys()].filter(i => bits>>i&1);

// random helpers: an integer under n, one of a list, a number between a and b
const musicInt = (rng, n) => rng()*n|0;
const musicPick = (rng, list) => list[musicInt(rng, list.length)];
const musicRange = (rng, a, b) => Math.round((a + (b - a)*rng())*1000)/1000;

// a song's name: two words
const musicNameWords =
[
    ['Neon','Midnight','Velvet','Chrome','Hollow','Crystal','Signal','Static','Solar','Lunar','Electric','Silent',
     'Golden','Distant','Broken','Frozen','Burning','Paper','Glass','Iron','Radiant','Drifting','Hidden','Wild'],
    ['Harbor','Circuit','Garden','Engine','Horizon','Tide','Canyon','Arcade','Orbit','Relay','Lantern','Meadow',
     'Tunnel','Station','Current','Signal','Voyage','Summit','Mirage','Pulse','Echo','Frontier','Reverie','Skyline'],
];
const musicName = rng => musicPick(rng, musicNameWords[0]) + ' ' + musicPick(rng, musicNameWords[1]);
