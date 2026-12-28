'use strict';
// Overnight 20: how hard a tune part may ring, for each kind of style. Ring is tools/studio/harsh.js's.
// Known by ear, one Lo-fi chorus: -17.5 harsh, -25 not soft enough, -29 and -32 good. The rest is a starting point.
const calm = ['lofi', 'jazzhop', 'ambient', 'piano'], bright = ['synthwave', 'chiptune'];
const strikes = ['vibes', 'kalimba', 'bell', 'marimba', 'piano', 'mpiano', 'pluck'];   // struck, and fading at once
// (a saw lead, in Synthwave and out of it: at -18 Techno's went dull, -84 dB of brilliance where -66 was the floor since overnight 19, and at -15 on their
// highest tunes (overnight 21) Synthwave's lost 15 to 20 dB of top end. Overnight 20's rang -11 to -13 there, and the ear that asked for less harshness was content)
const ringLimit = (style, type) => calm.includes(style) ? strikes.includes(type) ? -24 : -28 : type == 'slead' && !calm.includes(style) ? -13 : bright.includes(style) ? -15 : -18;
// (chords: several notes at once under the tune; in a calm style no harder than its struck sounds)
const chordLimit = style => calm.includes(style) ? -24 : ringLimit(style, 'bell');
module.exports = { ringLimit, chordLimit, calm, strikes, floor: -36 };
