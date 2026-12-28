'use strict';
// Run 17: what the checker asks of each studio style, one row a style.
// Floors against known faults, never evidence that the music is good.
//   npb      the tune's notes a bar in a chorus or drop, least and most     rest   least share of it at rest
//   window   bars in which the opening cell must come back                  back   how many times it must
//   phrase   bars to a phrase (the long-against-short and degrees rules)    degrees  most in the first phrase
//   seconds  a song's length                                                snare  the only steps a backbeat may fall on
//   tune     false: a riff style; the tune rules give way to "the riff comes back on the same notes"
const base = { npb: [1.2, 3.2], rest: .3, window: 8, back: 2, phrase: 2, degrees: 5, seconds: [70, 142], snare: null, tune: true };
const rules =
{
    synthwave: {}, lofi: {},
    house: { snare: [4, 12] },
    dnb: { npb: [.5, 2], window: 16, phrase: 4, seconds: [70, 142] },
    jazzhop: { npb: [1.5, 3.5], degrees: 6 },
    chiptune: { npb: [2, 5], rest: .15, degrees: 6, seconds: [60, 142] },
    techno: { tune: false, npb: [0, 12], rest: 0, seconds: [75, 185] },
    ambient: { npb: [.3, 1.2], rest: .2, window: 16, back: 1, phrase: 4, seconds: [140, 230] },
    piano: { npb: [1.5, 5], rest: .1, degrees: 6, seconds: [75, 220] },
};
const rulesOf = style => ({ ...base, ...(rules[style] || {}) });
module.exports = { rulesOf };
