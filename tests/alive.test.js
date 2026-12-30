'use strict';
// Overnight 6, sections 3: the open filter, the section curves (section.auto), the instrument
// movements (instrument.move), chord qualities and the section key.
const test = require('node:test'), assert = require('node:assert');
const P = require('./load.js').loadPlayer(['songValidate', 'songLayout', 'songUnroll', 'musicBake', 'musicBakeSteps', 'musicCurves',
    'effectFilter', 'effectFilterSteps', 'effectFilterHz', 'instrumentTypes', 'musicRate']);

const RATE = 44100;
const tone = (hz, length = RATE) => Float32Array.from({ length }, (_, i) => Math.sin(2*Math.PI*hz*i/RATE));
const rms = (s, from = 0, to = s.length) => { let e = 0; for (let i = from; i < to; ++i) e += s[i]*s[i]; return Math.sqrt(e/(to - from)); };
const db = x => 20*Math.log10(x);
const flat = (s, c) => [{ start: 0, end: s.length, from: c, to: c }];
const same = (a, b, what) =>
{
    assert.strictEqual(a.length, b.length, what);
    for (let c = 0; c < a.length; ++c)
    {
        assert.strictEqual(a[c].length, b[c].length, what + ': length');
        for (let i = 0; i < a[c].length; ++i)
            a[c][i] === b[c][i] || assert.fail(`${what}: channel ${c} differs at ${i} (${a[c][i]} against ${b[c][i]})`);
    }
};
const differs = (a, b) => a.some((s, c) => s.some((x, i) => x !== b[c][i]));
const worst = (a, b, from = 0, to = Math.min(a[0].length, b[0].length)) =>
{
    let w = 0;
    for (let c = 0; c < a.length; ++c)
        for (let i = from; i < to; ++i)
            w = Math.max(w, Math.abs(a[c][i] - b[c][i]));
    return w;
};
const clone = x => JSON.parse(JSON.stringify(x));

// ---- the filter ----

const through = (hz, c) => { const s = tone(hz), dry = rms(s, 4410); P.effectFilter(s, flat(s, c)); return db(rms(s, 4410)/dry); };

test('the filter, open, is the dry sound', () =>
{
    for (const hz of [60, 997, 6000, 15000])
    {
        const s = tone(hz), dry = s.slice();
        P.effectFilter(s, flat(s, 1));
        assert.deepStrictEqual(s, dry, hz + ' Hz');
    }
});

test('the filter\'s range: nearly open at .9, shut at .15, an exponential 70 Hz to 18 kHz', () =>
{
    assert.ok(Math.abs(P.effectFilterHz(0) - 70) < 1e-9 && Math.abs(P.effectFilterHz(1) - 18000) < 1e-6);
    assert.ok(through(6000, .9) > -3, '6 kHz at .9: ' + through(6000, .9));
    assert.ok(through(3000, .15) < -30, '3 kHz at .15: ' + through(3000, .15));
    // and it only ever opens: a 1 kHz tone grows from cutoff to cutoff below its own
    for (let c = 0, last = -Infinity; c < .45; c += .05)
        assert.ok(through(1000, c) > last, 'at ' + c), last = through(1000, c);
});

test('the filter closes into its bypass without a step', () =>
{
    // a tone through the filter opening across .98 to 1 and back: no sample jumps further than
    // the tone itself moves (2*pi*f/R a sample), and a little for the crossfade
    const n = RATE*2, s = tone(500, n), step = 2*Math.PI*500/RATE;
    P.effectFilter(s, [{ start: 0, end: n/2, from: .95, to: 1 }, { start: n/2, end: n, from: 1, to: .95 }]);
    let most = 0;
    for (let i = 200; i < n; ++i) // (past the onset, whose corner rings)
        most = Math.max(most, Math.abs(s[i] - s[i - 1]));
    assert.ok(most < 1.15*step, `${most} against ${step}`);
});

test('fast ramps stay finite and click-free', () =>
{
    const n = RATE*2, s = tone(110, n), segments = [];
    for (let at = 0, up = 0; at < n; at += 400, up ^= 1) // a full sweep every 9 ms
        segments.push({ start: at, end: Math.min(n, at + 400), from: up, to: 1 - up });
    P.effectFilter(s, segments);
    let most = 0, peak = 0;
    for (let i = 1; i < n; ++i)
        most = Math.max(most, Math.abs(s[i] - s[i - 1])), peak = Math.max(peak, Math.abs(s[i]));
    assert.ok(s.every(isFinite));
    assert.ok(peak < 4, 'peak ' + peak);
    assert.ok(most < .25, 'step ' + most);
});

test('the filter accepts a curve, on a grid counted from the top: a shorter buffer is the same sound', () =>
{
    const curve = i => .5 + .4*Math.sin(i/9000), a = tone(800, 60000), b = a.slice(0, 41234), c = a.slice();
    P.effectFilter(a, curve), P.effectFilter(b, curve);
    assert.ok(worst([a], [b]) === 0);
    let slices = 0;
    for (const s = P.effectFilterSteps(c, curve); !s.next().done; ++slices);
    assert.ok(slices >= 3);
    assert.deepStrictEqual(c, a);
});

// ---- songs for the curves ----

// 120 bpm: a step is 5513 samples, a bar 88208. One held lead over two sections of two bars
const STEP = 5513, BAR = 16*STEP;
const song = (more = {}, inst = {}) => ({ v: 1, bpm: 120, seed: 7, master: { drive: 0, mixRev: 4, echoFeedback: .4, echoSteps: 3 },
    instruments: [{ type: 'slead', knobs: [1, 0, 0], vol: .5, ...inst }],
    patterns: [{ inst: 0, bars: 2, notes: [[0, 0, 32, 1]] }],
    sections: [{ bars: 2, patterns: [0], ...more }, { bars: 2, patterns: [0] }], order: [0, 1], ...(more.song || {}) });
const bake = (s, o = { ending: true }) => P.musicBake(s, o).samples;
const auto = (...entries) => ({ auto: entries.map(([param, points, inst = 0]) => ({ inst, param, points })) });

// ---- validation ----

test('section.auto: a good entry is kept, sorted; a bad one is dropped; the lists are capped', () =>
{
    const good = { inst: 0, param: 'vol', points: [[2, .5], [0, 1]] };
    const of = list => P.songValidate(song({ auto: list })).sections[0].auto;
    assert.deepStrictEqual(of([good]), [{ inst: 0, param: 'vol', points: [[0, 1], [2, .5]] }]);
    assert.deepStrictEqual(of([{ ...good, inst: -1 }])[0].inst, -1);
    for (const bad of [null, 7, {}, { ...good, inst: 5 }, { ...good, inst: -2 }, { ...good, inst: .5 }, { ...good, param: 'toString' }, { ...good, param: 'drive' },
        { ...good, points: [[0, 1]] }, { ...good, points: 'x' }, { ...good, points: [[0, NaN], ['a', 1]] }])
        assert.strictEqual(of([bad]), undefined, JSON.stringify(bad));
    assert.strictEqual(P.songValidate(song()).sections[0].auto, undefined);
    assert.strictEqual(of(Array(99).fill(good)).length, 24);
    assert.strictEqual(of([{ ...good, points: Array.from({ length: 50 }, (_, i) => [i/50, 1]) }])[0].points.length, 16); // (8 until overnight 23: a filter that opens in steps takes two a step)
    const clamped = of([{ inst: 0, param: 'pan', points: [[-3, -9], [99, 9]] }, { inst: 0, param: 'cutoff', points: [[0, -1], [1, 2]] },
        { inst: 0, param: 'echo', points: [[0, -1], [1, 9]] }]);
    assert.deepStrictEqual(clamped.map(e => e.points), [[[0, -1], [2, 1]], [[0, 0], [1, 1]], [[0, 0], [1, 2]]]);
    const v = P.songValidate(song({ auto: [good] }));
    assert.deepStrictEqual(P.songValidate(clone(v)), v, 'saved and loaded');
});

test('instrument.move: good kept, bad dropped, at most three', () =>
{
    const good = { param: 'pan', shape: 'sine', bars: 4, depth: .5, phase: .25 };
    const of = move => P.songValidate(song({}, { move })).instruments[0].move;
    assert.deepStrictEqual(of([good]), [good]);
    assert.deepStrictEqual(of([{ ...good, phase: undefined, bars: 1000, depth: 7 }]), [{ ...good, phase: 0, bars: 64, depth: 1 }]);
    for (const bad of [null, 3, {}, { ...good, param: 'x' }, { ...good, shape: 'constructor' }, { ...good, depth: 0 }, { ...good, depth: NaN }])
        assert.strictEqual(of([bad]), undefined, JSON.stringify(bad));
    assert.strictEqual(of(Array(9).fill(good)).length, 3);
    assert.strictEqual(of(undefined), undefined);
});

test('section.key and section.qualities: validated, absent by default', () =>
{
    const of = more => P.songValidate(song(more)).sections[0];
    assert.strictEqual(of({ key: 3 }).key, 3);
    assert.strictEqual(of({ key: -99 }).key, -7);
    for (const key of [0, null, 'x', NaN])
        assert.ok(!('key' in of({ key })));
    assert.deepStrictEqual(of({ qualities: ['m7', 'a very long quality', 5] }).qualities, ['m7', 'a very l', '']);
    assert.strictEqual(of({ qualities: Array(500).fill('m') }).qualities.length, 64);
    for (const qualities of ['m', null, {}, []])
        assert.ok(!('qualities' in of({ qualities })));
});

// ---- nothing asked, nothing changed ----

test('a curve that changes nothing is the same samples; zero depth too', () =>
{
    for (const inst of [{}, { chorus: .5, echo: .3, reverb: .3 }, { cutoff: .6, echo: .2 }])
    {
        const plain = bake(song({}, inst));
        assert.ok(worst(bake(song(auto(['vol', [[0, 1], [2, 1]]]), inst)), plain) < 1e-6, 'vol 1');
        same(bake(song({}, { ...inst, move: [{ param: 'pan', shape: 'sine', bars: 1, depth: 0, phase: 0 }] })), plain, 'zero depth');
        same(bake(song({ auto: [], qualities: ['m'] }, inst)), plain, 'empty');
    }
});

// ---- the curves ----

test('vol: a held note swells, continuously', () =>
{
    const plain = bake(song()), s = bake(song(auto(['vol', [[0, 0], [2, 1]]])));
    const at = (x, bar) => rms(x[0], Math.round(bar*BAR), Math.round((bar + .1)*BAR));
    for (const bar of [.25, .5, 1, 1.5])
        assert.ok(Math.abs(at(s, bar)/at(plain, bar) - (bar + .05)/2) < .02, `bar ${bar}: ${at(s, bar)/at(plain, bar)}`);
    // held before the first point and after the last
    const h = bake(song(auto(['vol', [[.5, .5], [1, 1]]])));
    assert.ok(Math.abs(at(h, .2)/at(plain, .2) - .5) < .01);
    assert.ok(Math.abs(at(h, 1.5)/at(plain, 1.5) - 1) < 1e-3);
    // the section after, with no entry, is the plain one
    same(s.map(x => x.subarray(Math.round(2.3*BAR), 3*BAR)), plain.map(x => x.subarray(Math.round(2.3*BAR), 3*BAR)), 'after');
});

test('several entries multiply for vol; the last wins for pan', () =>
{
    const at = s => rms(s[0], BAR/2, BAR);
    const plain = bake(song()), two = bake(song(auto(['vol', [[0, .5], [2, .5]]], ['vol', [[0, .5], [2, .5]], -1])));
    assert.ok(Math.abs(at(two)/at(plain) - .25) < 1e-3);
    const pan = bake(song(auto(['pan', [[0, 1], [2, 1]], -1], ['pan', [[0, -1], [2, -1]]])));
    // (overnight 10: the one master makes the sides' bass mono, so a part hard left leaves a trace
    // on the right: the last pan wins when the song is the same, sample for sample, as the part
    // panned hard left of itself)
    const own = bake(song({}, { pan: -1 }));
    same(pan.map(x => x.subarray(0, BAR)), own.map(x => x.subarray(0, BAR)), 'all on the left'); // (the first bar: its section, clear of the ramp into the next)
    assert.ok(at(pan) > 1.6*at(plain), 'all on the left, louder: ' + (at(pan)/at(plain)).toFixed(3)); // (1.75x on the one master: its glue and soft clip take some of the pan law's lift; was 1.9 on rev 3)
});

test('a level that changes at a section, or twice at one bar, ramps over 8 ms and does not click', () =>
{
    // a sine bass held across the boundary, cut to nothing at it (or inside the section): no step
    // larger than the sound's own
    const held = more => ({ ...song(more, { type: 'sub', knobs: [0, 0, .5] }), patterns: [{ inst: 0, bars: 2, notes: [[0, 0, 64, 1]] }] });
    const step = x => { let m = 0; for (let i = 4000; i < 3.9*BAR; ++i) m = Math.max(m, Math.abs(x[i] - x[i - 1])); return m; };
    const [p] = bake({ ...held({}), sections: [{ bars: 2, patterns: [0] }, { bars: 2, patterns: [] }] });
    for (const [one, two] of [[[[0, 1], [2, 1]], [[0, 0], [2, 0]]], [[[0, 0], [1, 0], [1, 1], [2, 1]], [[0, 1], [1, 1], [1, 0], [2, 0]]]])
    {
        const s = held({});
        s.sections = [{ bars: 2, patterns: [0], ...auto(['vol', one]) }, { bars: 2, patterns: [], ...auto(['vol', two]) }];
        const [l] = bake(s);
        assert.ok(differs([l.slice(0, p.length)], [p]), 'it moved');
        assert.ok(step(l) < 1.3*step(p), `${step(l)} against ${step(p)}`);
    }
    // at a boundary the new value is already there: a hit on the first beat is not faded in
    const hit = { v: 1, bpm: 120, seed: 1, master: { drive: 0, mixRev: 4 }, instruments: [{ type: 'akick', vol: .5 }], patterns: [{ inst: 0, bars: 2, notes: [[0, 0, 1, 1]] }],
        sections: [{ bars: 2, patterns: [0], auto: [{ inst: -1, param: 'vol', points: [[0, 0], [2, 0]] }] }, { bars: 2, patterns: [0] }], order: [0, 1] };
    const [h] = bake(hit), [q] = bake({ ...hit, sections: hit.sections.map(x => ({ ...x, auto: [] })) });
    same([h.subarray(2*BAR, 2*BAR + 8000)], [q.subarray(2*BAR, 2*BAR + 8000)], 'the hit');
    assert.strictEqual(rms(h, 0, BAR), 0);
});

test('an echo throw on a dry part: silent before its beat, repeats after, the dry sound as it was', () =>
{
    const s = song(auto(['echo', [[0, 0], [1.5, 0], [1.5, 1], [2, 1]]])), plain = song();
    s.patterns[0].notes = plain.patterns[0].notes = [[0, 0, 1, 1], [24, 0, 1, 1]]; // beat 1, and bar 1.5
    const a = bake(s), b = bake(plain);
    const at = Math.round(1.5*BAR);
    same(a.map(x => x.subarray(0, at - 400)), b.map(x => x.subarray(0, at - 400)), 'before the throw');
    assert.ok(rms(a[0], at + 4*STEP, at + 7*STEP) > 10*rms(b[0], at + 4*STEP, at + 7*STEP), 'repeats after');
});

test('a one-beat echo throw on a dry lead: heard in the beats after, silent before, and only that beat thrown', () =>
{
    // a lead on every beat of two bars, the throw on beat 2 of bar 1 (bar 0.25 to 0.5)
    const line = throwIt => { const s = song(throwIt ? auto(['echo', [[0, 0], [.25, 0], [.25, 1], [.5, 1], [.5, 0], [2, 0]]]) : {});
        s.master.echoSteps = 6, s.master.echoFeedback = .5; // (a dotted quarter: between the beats)
        s.patterns[0].notes = [0, 4].map(step => [step, 0, 1, 1]);
        return s; };
    const a = bake(line(true)), b = bake(line(false)), wet = a.map((x, c) => x.map((v, i) => v - (b[c][i] || 0))), thrown = 4*STEP;
    assert.strictEqual(worst([wet[0].subarray(0, thrown - 420)], [new Float32Array(thrown - 420)]), 0, 'nothing before the throw');
    const level = step => Math.max(rms(wet[0], step*STEP, (step + 1)*STEP), rms(wet[1], step*STEP, (step + 1)*STEP)), dry = rms(b[0], 4*STEP, 5*STEP);
    assert.ok(level(10) > .25*dry, 'its first repeat: ' + level(10)/dry);
    assert.ok(level(16) > .1*dry, 'and its second: ' + level(16)/dry);
    assert.ok(level(6) < .01*dry, 'the note before the throw has no repeat: ' + level(6)/dry);
});

test('a reverb send that starts at 0 still has its room', () =>
{
    const s = song({ ...auto(['reverb', [[0, 0], [1, 1], [2, 1]]]), song: { order: [0] } }), [l] = bake(s), [p] = bake(song({ song: { order: [0] } }));
    assert.ok(l.length > p.length, 'it rings longer');
    assert.ok(worst([l], [p], BAR, 2*BAR) > .001);
});

test('a send the instrument has is multiplied', () =>
{
    const at = (more, inst) => { const s = song(more, inst); s.patterns[0].notes = [[0, 0, 1, 1]]; return bake(s)[0]; };
    const full = at({}, { echo: .4 }), half = at(auto(['echo', [[0, .5], [2, .5]]]), { echo: .4 }), twenty = at({}, { echo: .2 });
    const tail = x => rms(x, 4*STEP, 8*STEP);
    assert.ok(Math.abs(tail(half)/tail(twenty) - 1) < .001, `${tail(half)} against ${tail(twenty)}`);
    assert.ok(tail(full) > 1.9*tail(half));
});

test('cutoff: replaces the instrument\'s own and its sweep; section.sweep works as before', () =>
{
    const bright = s => { let e = 0; for (let i = 1; i < s.length; ++i) e += (s[i] - s[i - 1])**2; return Math.sqrt(e/s.length); };
    const part = (s, a, b) => s[0].subarray(Math.round(a*BAR), Math.round(b*BAR));
    const s = bake(song(auto(['cutoff', [[0, .1], [2, .9]]]), { cutoff: .3 }));
    assert.ok(bright(part(s, 1.6, 1.9)) > 4*bright(part(s, .1, .4)), 'opens');
    const swept = bake(song({ sweep: [.1, .9] }, { sweep: 1 })), curve = bake(song(auto(['cutoff', [[0, .1], [2, .9]]])));
    // the same line by either road: section 1 is the same sound (until its last 8 ms)
    assert.ok(worst(swept, curve, 0, 2*BAR - 400) < 1e-6, 'sweep and curve: ' + worst(swept, curve, 0, 2*BAR - 400));
});

test('bars follow the section\'s warped time, in 3/4 with a rubato and a ritardando', () =>
{
    const s = P.songValidate({ v: 1, bpm: 100, beatsPerBar: 3, seed: 3, instruments: [{ type: 'sub' }], patterns: [{ inst: 0, bars: 4, notes: [[0, 0, 12, 1], [24, 0, 12, 1]] }],
        sections: [{ bars: 4, patterns: [0], timeMap: { phrase: 4, amount: .15 }, auto: [{ inst: 0, param: 'vol', points: [[0, 0], [2, 1], [4, 0]] }] },
            { bars: 4, patterns: [0], ritard: .5, auto: [{ inst: 0, param: 'pan', points: [[0, 0], [2, 1], [4, 0]] }] }], order: [0, 1] });
    const l = P.songLayout(s), c = P.musicCurves(s, l, 0), second = l.notes[1].time, fourth = l.notes[3].time;
    assert.notStrictEqual(second, 24*l.stepSamples);
    assert.ok(Math.abs(c.vol(second) - 1) < 1e-9, 'the peak is where bar 2\'s note is: ' + c.vol(second));
    assert.ok(c.vol(second - 2000) < 1 && c.vol(second + 2000) < 1);
    assert.ok(Math.abs(c.pan(fourth) - 1) < 1e-9, 'and in the ritardando');
});

// ---- movement ----

test('a movement fits whole cycles into the loop: its end meets its start, in value and slope', () =>
{
    for (const shape of ['sine', 'tri', 'drift'])
        for (const bars of [.25, .7, 3, 5.3, 64])
        {
            const s = P.songValidate({ ...song({}, { move: [{ param: 'pan', shape, bars, depth: .6, phase: .3 }] }), loop: 1 });
            const l = P.songLayout(s), c = P.musicCurves(s, l, 0);
            assert.ok(l.loopStart > 0);
            assert.ok(Math.abs(c.pan(l.loopStart) - c.pan(l.loopEnd)) < 1e-6, `${shape} ${bars}`);
            assert.ok(Math.abs(c.pan(l.loopStart + 50) - c.pan(l.loopEnd + 50)) < 1e-6, `${shape} ${bars}: goes on`);
            let most = 0, least = 9, jump = 0, last = c.pan(0);
            for (let i = 0; i < l.length; i += 64)
            {
                const x = c.pan(i);
                most = Math.max(most, x), least = Math.min(least, x), jump = Math.max(jump, Math.abs(x - last)), last = x;
            }
            assert.ok(most <= .6 + 1e-9 && least >= -.6 - 1e-9 && most - least > .3, `${shape} ${bars}: ${least} to ${most}`);
            assert.ok(jump < .06, `${shape} ${bars}: continuous (${jump})`);
        }
});

test('drift: each instrument its own, the same every time; another seed another', () =>
{
    const of = (seed, k) => { const s = P.songValidate({ ...song({}, {}), seed, instruments: [0, 1].map(() => ({ type: 'sub', move: [{ param: 'pan', shape: 'drift', bars: 1, depth: 1, phase: 0 }] })) });
        return [0, 9000, 33333].map(P.musicCurves(s, P.songLayout(s), k).pan); };
    assert.deepStrictEqual(of(7, 0), of(7, 0));
    assert.notDeepStrictEqual(of(7, 0), of(7, 1));
    assert.notDeepStrictEqual(of(7, 0), of(8, 0));
});

test('movement: adds to pan, adds to cutoff and clamps, multiplies vol and sends', () =>
{
    const of = (param, inst, depth = 1) => { const s = P.songValidate(song({}, { ...inst, move: [{ param, shape: 'sine', bars: 1, depth, phase: .25 }] }));
        return P.musicCurves(s, P.songLayout(s), 0)[param](0); }; // (phase .25: the wave's at 1)
    assert.ok(Math.abs(of('pan', { pan: -.25 }, .5) - .25) < 1e-9);
    assert.strictEqual(of('pan', { pan: .5 }), 1);
    assert.ok(Math.abs(of('cutoff', { cutoff: .3 }, .5) - .8) < 1e-9);
    assert.strictEqual(of('cutoff', { cutoff: .3 }, 1), 1);
    assert.ok(Math.abs(of('vol', { vol: .5 }, .5) - .75) < 1e-9);
    assert.ok(Math.abs(of('echo', { echo: .2 }, .5) - .3) < 1e-9);
});

test('a movement and a curve together: one cutoff, the curve under the movement', () =>
{
    const s = P.songValidate(song(auto(['cutoff', [[0, .4], [2, .4]]]), { cutoff: .9, move: [{ param: 'cutoff', shape: 'sine', bars: 1, depth: .2, phase: .25 }] }));
    const c = P.musicCurves(s, P.songLayout(s), 0);
    assert.ok(Math.abs(c.cutoff(0) - .6) < 1e-9);
});

// ---- the contracts ----

// a song that uses everything at once
const everything = () => ({ v: 1, bpm: 133, seed: 11, loop: 1, master: { drive: .3, mixRev: 4, glue: .4, echoFeedback: .4, reverbSize: .3 },
    instruments: [{ type: 'slead', vol: .4, cutoff: .7, sweep: .5, move: [{ param: 'cutoff', shape: 'drift', bars: 2, depth: .3, phase: 0 }, { param: 'pan', shape: 'sine', bars: 1, depth: .5, phase: 0 }] },
        { type: 'spad', vol: .4, chorus: .5, reverb: .2, move: [{ param: 'vol', shape: 'tri', bars: 2, depth: .4, phase: .1 }, { param: 'reverb', shape: 'sine', bars: 3, depth: .5, phase: 0 }] },
        { type: 'akick', vol: .6 }],
    patterns: [{ inst: 0, bars: 1, notes: [[0, 0, 6, 1], [8, 2, 8, .7]] }, { inst: 1, bars: 2, notes: [[0, 0, 32, .8], [0, 2, 32, .8]] }, { inst: 2, bars: 1, notes: [[0], [8]] }],
    sections: [{ bars: 2, patterns: [0, 1], auto: [{ inst: -1, param: 'vol', points: [[0, .2], [2, 1]] }, { inst: 0, param: 'echo', points: [[0, 0], [1, .5]] }] },
        { bars: 4, patterns: [0, 1, 2], sweep: [.3, 1], auto: [{ inst: 1, param: 'cutoff', points: [[0, .2], [4, .9]] }, { inst: 1, param: 'echo', points: [[1, 0], [1.5, .6], [2, 0]] }] }], order: [0, 1] });

test('a preview is the exported song\'s opening; mono and stereo agree with themselves in slices', () =>
{
    const s = everything(), whole = bake(s), until = Math.round(3.37*RATE), preview = bake(s, { until });
    assert.ok(worst(whole, preview, 0, until) < 1e-6, 'differs by ' + worst(whole, preview, 0, until));
    assert.ok(bake(s, { mono: true, ending: true })[0].every(isFinite));
    same(bake(s), whole, 'again');
});

test('the loop has no seam: its end runs on into its start', () =>
{
    // two held tones through the loop's point, every parameter moving
    const s = everything(), b = P.musicBake(s), [l] = b.samples, a = b.layout.loopStart, e = b.layout.length;
    let most = 0;
    for (let i = a + 1; i < e; ++i)
        most = Math.max(most, Math.abs(l[i] - l[i - 1]));
    assert.ok(Math.abs(l[a] - l[e - 1]) < most, 'the join');
    // a looping curve past the song's end is the loop's start
    const v = P.songValidate(s), y = P.songLayout(v), c = P.musicCurves(v, y, 1, true);
    for (const at of [0, 1000, 50000])
        for (const p of ['vol', 'cutoff', 'echo'])
            assert.ok(Math.abs(c[p](y.length + at) - c[p](y.loopStart + at)) < 1e-6, `${p} at ${at}`);
});

test('a pan, vol or send edit changes the sound and reuses the track; a cutoff edit does not', () =>
{
    const stems = new Map, s = everything(), o = { ending: true, stems };
    same(bake(s, o), bake(s), 'cold');
    same(bake(s, o), bake(s), 'warm');
    const edit = (change, tracks, what) =>
    {
        const t = clone(s), before = new Set(stems.keys());
        change(t);
        const got = bake(t, o);
        same(got, bake(t), what);
        assert.ok(differs(got, bake(s)), what + ': heard');
        assert.strictEqual([...stems.keys()].filter(k => !before.has(k)).length, tracks, what + ': tracks rendered');
    };
    edit(t => t.instruments[0].move[1].depth = .9, 0, 'pan movement');
    edit(t => t.instruments[1].move[0].bars = 1, 0, 'vol movement');
    edit(t => t.sections[0].auto[0].points[0][1] = .7, 0, 'vol curve');
    edit(t => t.sections[0].auto[1].points[1][1] = 1, 0, 'echo curve');
    edit(t => t.instruments[0].move[0].depth = .1, 1, 'cutoff movement');
    edit(t => t.sections[1].auto[0].points[0][1] = .5, 1, 'cutoff curve');
    edit(t => t.seed = 12, 1, 'the seed: the drifting cutoff');
});

test('hostile curves bake, finite, in bounded time', () =>
{
    const s = everything();
    s.sections[0].auto = Array.from({ length: 500 }, (_, i) => ({ inst: -1, param: ['cutoff', 'vol', 'pan', 'echo', 'reverb'][i%5],
        points: Array.from({ length: 99 }, (_, j) => [j%3, j%2 ? 1e300 : -1e300]) }));
    s.sections[1].auto = [{ inst: 1, param: 'cutoff', points: [[0, 0], [0, 1], [0, 0], [0, 1], [1e-9, 0], [1e-9, 1]] }];
    s.instruments[2].move = Array(50).fill({ param: 'echo', shape: 'drift', bars: 1e-9, depth: 99, phase: -5 });
    const { ms, result: out } = require('./clock.js').bestTime(15000, () => bake(s));
    assert.ok(out.every(x => x.every(isFinite)));
    assert.ok(ms < 15000, ms.toFixed(0) + ' ms');
});

// ---- chord quality, section key ----

test('chordChanges: a change of quality counts; the same chords without qualities do not', () =>
{
    const of = section => P.songLayout(P.songValidate({ ...song(), sections: [{ bars: 4, patterns: [0], ...section }], order: [0] })).chordChanges;
    assert.deepStrictEqual(of({ chords: [0, 0, 0, 0], qualities: ['', 'm', 'm', ''] }), [BAR, 3*BAR]);
    assert.deepStrictEqual(of({ chords: [0, 0, 3, 3], qualities: ['', 'm', 'm', 'm'] }), [BAR, 2*BAR, 4*BAR]);
    assert.deepStrictEqual(of({ chords: [0, 0, 0, 0] }), []);
    assert.deepStrictEqual(of({ chords: [0, 0, 0, 0], qualities: ['m'] }), [BAR, 4*BAR], 'a missing quality is none');
});

test('section.key moves the pitched parts, not the kit; an unrolled song keeps it', () =>
{
    const s = P.songValidate({ v: 1, bpm: 120, instruments: [{ type: 'slead' }, { type: 'akick' }, { type: 'bell' }, { type: 'riser' }],
        patterns: [0, 1, 2, 3].map(inst => ({ inst, notes: [[0, 2]] })),
        sections: [{ bars: 1, patterns: [0, 1, 2, 3] }, { bars: 1, patterns: [0, 1, 2, 3], key: 3 }], order: [0, 1], loop: 0 });
    const shift = l => [0, 1, 2, 3].map(k => { const n = l.notes.filter(n => n.inst == k); return n[n.length - 1].pitch - n[0].pitch; });
    assert.deepStrictEqual(shift(P.songLayout(s)), [3, 0, 3, 0]);
    const u = P.songValidate(P.songUnroll(s, 1)), l = P.songLayout(u);
    assert.deepStrictEqual(l.notes.filter(n => n.inst == 0).map(n => n.pitch - l.notes.find(n => n.inst == 0).pitch), [0, 3, 0, 3]);
    assert.deepStrictEqual(shift(l), [3, 0, 3, 0]);
    // a key change is a change of chord: what rings is muted there
    assert.deepStrictEqual(P.songLayout(s).chordChanges, [BAR, 2*BAR]);
});

test('an unrolled song keeps its curves and movements', () =>
{
    const s = P.songValidate(everything()), u = P.songValidate(P.songUnroll(s, 1));
    assert.deepStrictEqual(u.sections, s.sections);
    assert.deepStrictEqual(u.instruments, s.instruments);
});
