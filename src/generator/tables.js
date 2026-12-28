'use strict';

///////////////////////////////////////////////////////////////////////////////
// tables.js - what every style draws from
//
// Scales, keys, song names, and the small helpers the generator shares: random picks and
// Euclidean rhythms. Nothing here makes a song.
//
// Called from: studio.js, styles.js, generate.js, the bench and DJ mode.
///////////////////////////////////////////////////////////////////////////////

// every style, by its key: styles.js adds them (see generate.js for what a style is)
const musicStyles = {};

// a style by its name, or nothing (a name from a file is never trusted to be one of ours)
const musicStyleNamed = name => Object.prototype.hasOwnProperty.call(musicStyles, name) ? musicStyles[name] : undefined;

// scales as semitones from the key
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

// random helpers: an integer under n, one of a list, a number between a and b
const musicInt = (rng, n) => rng()*n|0;
const musicPick = (rng, list) => list[musicInt(rng, list.length)];
const musicRange = (rng, a, b) => Math.round((a + (b - a)*rng())*1000)/1000;

// a seeded random function (mulberry32)
function musicSeeded(seed)
{
    let s = seed | 0;
    return () =>
    {
        s = s + 0x6D2B79F5 | 0;
        let t = Math.imul(s ^ s >>> 15, 1 | s);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0)/4294967296;
    };
}

// a Euclidean rhythm, as bits: hits spread as evenly as possible over steps, rotated right by rotate
function blockEuclid(hits, steps, rotate = 0)
{
    steps = Math.max(0, steps | 0);
    hits = Math.max(0, Math.min(steps, hits | 0));
    const bits = [];
    for (let i = 0; i < steps; ++i)
        bits.push(i*hits%steps < hits ? 1 : 0);
    const r = steps ? ((rotate | 0)%steps + steps)%steps : 0;
    return bits.map((b, i) => bits[(i - r + steps)%steps]);
}

// a dial's setting from anywhere made safe: [hits 0-32, steps 1-32, rotation], or null
function blockEuclidSetting(x)
{
    if (!Array.isArray(x))
        return null;
    const [h, n, r] = x.map(v => Math.round(+v) || 0);
    const steps = Math.max(1, Math.min(32, n));
    return [Math.max(0, Math.min(32, h)), steps, ((r%steps) + steps)%steps];
}

// the steps that are hits
const blockOnsets = bits => bits.reduce((list, b, i) => (b && list.push(i), list), []);

// a song's name: two words
const musicNameWords =
[
    ['Neon', 'Midnight', 'Velvet', 'Chrome', 'Hollow', 'Crystal', 'Static', 'Solar', 'Lunar', 'Electric',
     'Silent', 'Golden', 'Distant', 'Broken', 'Frozen', 'Burning', 'Paper', 'Glass', 'Iron', 'Radiant', 'Drifting',
     'Hidden', 'Wild', 'Amber', 'Ashen', 'Autumn', 'Borrowed', 'Copper', 'Coral', 'Early', 'Emerald', 'Fading', 'Faraway',
     'Gentle', 'Hazel', 'Indigo', 'Ivory', 'Jade', 'Last', 'Little', 'Marble', 'Midwinter', 'Misty', 'Moonlit',
     'Northern', 'Open', 'Painted', 'Pale', 'Quiet', 'Restless', 'Rusted', 'Scarlet', 'Secret', 'Slow', 'Smoky', 'Soft',
     'Southern', 'Spare', 'Starlit', 'Stolen', 'Summer', 'Sunken', 'Tidal', 'Tilted', 'Twilight', 'Unspoken', 'Violet',
     'Wandering', 'Weightless', 'Winter'],
    ['Harbor', 'Circuit', 'Garden', 'Engine', 'Horizon', 'Tide', 'Canyon', 'Arcade', 'Orbit', 'Relay', 'Lantern',
     'Meadow', 'Tunnel', 'Station', 'Current', 'Signal', 'Voyage', 'Summit', 'Mirage', 'Pulse', 'Echo', 'Frontier',
     'Reverie', 'Skyline', 'Alley', 'Anthem', 'Atlas', 'Avenue', 'Balcony', 'Beacon', 'Bridge', 'Cascade', 'Causeway',
     'Compass', 'Corridor', 'Courtyard', 'Delta', 'Driveway', 'Ember', 'Fable', 'Ferry', 'Hours', 'Island', 'Lagoon',
     'Ledger', 'Lighthouse', 'Mirror', 'Motel', 'Orchard', 'Parade', 'Passage', 'Pavilion', 'Postcard', 'Quarry',
     'Rooftop', 'Season', 'Shoreline', 'Staircase', 'Stories', 'Terrace', 'Tramline', 'Valley', 'Veranda', 'Village',
     'Window', 'Workshop'],
];
const musicName = rng => musicPick(rng, musicNameWords[0]) + ' ' + musicPick(rng, musicNameWords[1]);
