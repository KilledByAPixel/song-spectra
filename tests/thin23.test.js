'use strict';
// Overnight 23: a part's bass filtered out along a curve (section.auto hp), and curves of up to sixteen points
const test = require('node:test'), assert = require('assert'), { loadAll, seeded } = require('./load.js');
const g = loadAll(['generate', 'songValidate', 'songLayout', 'musicBake', 'musicCurves', 'effectHighpassSteps', 'musicRate', 'songLimits']), R = g.musicRate;
const run = steps => { for (;;) if (steps.next().done) return; }, tone = (n, f = 60) => Float32Array.from({ length: n }, (_, i) => .5*Math.sin(2*Math.PI*f*i/R)), level = (x, a, b) => Math.sqrt(x.slice(a, b).reduce((s, v) => s + v*v, 0)/(b - a));

test('at 0 the sound is untouched, bit for bit, before and after a sweep', () =>
{
    const n = 4*R, x = tone(n), y = x.slice();
    run(g.effectHighpassSteps(y, i => i < R ? 0 : i < 2*R ? .75*(i - R)/R : 0));
    assert.deepEqual(y.slice(0, R - 64), x.slice(0, R - 64)), assert.deepEqual(y.slice(2*R + 400), x.slice(2*R + 400));
    assert(level(y, 2*R - 4000, 2*R - 200) < .06*level(x, 2*R - 4000, 2*R - 200), 'the bass is gone at its end');
});
test('no click where it begins, moves or drops the bass back in', () =>
{
    const n = 3*R, x = tone(n), y = x.slice(), bend = z => { let w = 0; for (let i = 2; i < z.length; ++i) w = Math.max(w, Math.abs(z[i] - 2*z[i - 1] + z[i - 2])); return w; };
    run(g.effectHighpassSteps(y, i => i < R ? 0 : i < 2*R - 353 ? .75*(i - R)/R : i < 2*R ? .75*(2*R - i)/353 : 0)); // (the player's jumps take 8 ms)
    // (a corner of a 6 ms fade of this tone is some .002, as the mixer's own 8 ms fades make; a cut would be .1 and more)
    assert(bend(y) < .0025, `${bend(y)} against ${bend(x)}`);
});
test('held at a number it is the plain high-pass', () =>
{
    const x = tone(R, 200), a = x.slice(), b = x.slice(); run(g.effectHighpassSteps(a, .4)), run(g.effectHighpassSteps(b, () => .4));
    let w = 0; for (let i = 0; i < R; ++i) w = Math.max(w, Math.abs(a[i] - b[i])); assert(w < 1e-6, String(w));
});
test('in a song: only the part and the section it is written for change, and the kept tracks know it', () =>
{
    const song = g.songValidate(g.generate('house', { move: 0 }, seeded(5))), l = g.songLayout(song), k = l.sections.findIndex((s, i) => i && l.notes.some(n => n.position == i && n.inst == 4)), at = l.sections[k], bars = song.sections[at.section].bars;
    const thin = g.songValidate({ ...song, sections: song.sections.map((s, i) => i == at.section ? { ...s, auto: [...(s.auto || []), { inst: 4, param: 'hp', points: [[0, 0], [bars - 2, 0], [bars, .8]] }] } : s) });
    assert.equal(thin.sections[at.section].auto.at(-1).param, 'hp');
    const solo = song.instruments.map((x, i) => i).filter(i => i != 4), stems = new Map, renders = new Map, bake = s => g.musicBake(s, { ending: true, silence: solo, stems, renders, premaster: true }).samples[0], a = bake(song), b = bake(thin);
    let first = a.findIndex((v, i) => v !== b[i]), last = a.length - 1; while (a[last] === b[last]) --last;
    const from = l.timeAt(k, bars - 2);
    assert(first > from - 200 && first < at.end, `${first} ${from}`), assert(level(b, at.end - 6000, at.end - 500) < .5*level(a, at.end - 6000, at.end - 500) || level(a, at.end - 6000, at.end - 500) < 1e-3);
});
test('a curve keeps sixteen points', () =>
{
    const song = g.generate('techno', {}, seeded(3)); song.sections[1].auto = [{ inst: 6, param: 'cutoff', points: [...Array(20)].map((x, i) => [i*song.sections[1].bars/20, i%2]) }];
    assert.equal(g.songValidate(song).sections[1].auto[0].points.length, 16), assert.equal(g.songLimits.autoPoints, 16);
});
