'use strict';
// How a pump sounds: effects.js effectSidechainSteps with back (instrument.pumpBack), and the room that goes down with it (master.roomPump)
const test = require('node:test'), assert = require('assert'), g = require('./load.js').loadAll(['musicBake', 'musicRate']), R = g.musicRate;

// ---- the sound: a held tone under four kicks a bar ----
const tone = (extra, master = {}) => ({ v: 1, bpm: 120, seed: 1, master: { drive: 0, mixRev: 4, reverbSize: .5, ...master }, instruments: [{ type: 'akick' }, { type: 'sub', knobs: [0, 0, .5], ...extra }],
    patterns: [{ inst: 0, notes: [[0], [4], [8], [12]] }, { inst: 1, bars: 2, notes: [[0, 7, 32, 1]] }], sections: [{ bars: 2, patterns: [0, 1] }, { bars: 2, patterns: [0, 1] }], order: [0, 1], loop: 0 });
const bake = (song, o = {}) => g.musicBake(song, { silence: [0], premaster: true, ...o }).samples[0], rms = (x, a, n) => { let s = 0; for (let i = a; i < a + n; ++i) s += x[i]*x[i]; return Math.sqrt(s/n); }, db = x => 20*Math.log10(x);
test('a pumping part goes down with the kick and comes back over most of the beat; without pumpBack it is back at once', () =>
{
    const plain = bake(tone({})), short = bake(tone({ pump: .7, pumpMode: 'kick' })), long = bake(tone({ pump: .7, pumpMode: 'kick', pumpBack: .8 })), beat = R/2, w = Math.round(.02*R);
    const down = (x, at) => db(rms(x, Math.round(5*beat + at*beat), w)/rms(plain, Math.round(5*beat + at*beat), w));
    assert(down(long, .01) < -9 && down(long, .2) < -5 && down(long, .4) < -2 && Math.abs(down(long, .85)) < .3, [.01, .2, .4, .85].map(t => down(long, t).toFixed(1)).join());
    assert(down(long, .01) > -10.6); assert(Math.abs(down(short, .45)) < .2 && down(short, .2) > -3);
});
test('no click: a pump starts from where the last one had got to, also over the loop', () =>
{
    // (kicks a half beat apart: the part is not back yet)
    const song = tone({ pump: .9, pumpMode: 'kick', pumpBack: 1 }); song.patterns[0].notes = [[0], [2], [4], [7], [10], [12], [13]];
    const x = bake(song), y = bake(tone({})), most = v => { let m = 0; for (let i = 1; i < v.length; ++i) m = Math.max(m, Math.abs(v[i] - v[i - 1])); return m; };
    assert(most(x) < most(y)*1.35, `${most(x)} against ${most(y)}`); assert(Math.abs(x[0] - x[x.length - 1]) < most(y)*1.35);
});
test('the room pumps too, and a preview from the middle is the whole song there', () =>
{
    const pump = { pump: .7, pumpMode: 'kick', pumpBack: .8 }, song = tone({ reverb: .8, ...pump }, { roomPump: .6 }), still = tone({ reverb: .8, ...pump }), a = bake(song), w = Math.round(.02*R);
    // (the room by itself: with it less without it. In one channel too, the quicker bake)
    for (const mono of [false, true])
    {
        const dry = bake(tone(pump), { mono }), room = s => bake(s, { mono }).map((v, i) => v - dry[i]), moving = room(song), whole = room(still), down = at => db(rms(moving, Math.round(R/2*(9 + at)), w)/rms(whole, Math.round(R/2*(9 + at)), w));
        assert(down(.01) < -6 && down(.01) > -8.2 && down(.3) < -2 && Math.abs(down(.9)) < .2, [.01, .3, .9].map(t => down(t).toFixed(1)).join());
    }
    const o = { ending: true }, whole = g.musicBake(song, o).samples[0], from = Math.round(4*R), part = g.musicBake(song, { ...o, from, until: Math.round(6*R) }), x = part.samples[0], start = part.from ?? from;
    let worst = 0, top = 0; for (let i = 0; i < x.length - 200; ++i) worst = Math.max(worst, Math.abs(x[i] - whole[start + i])), top = Math.max(top, Math.abs(x[i]));
    assert(top > .05 && worst < top*.02, 'differs by ' + worst + ' of ' + top);
});
