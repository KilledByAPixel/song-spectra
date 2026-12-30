'use strict';
const test = require('node:test'), assert = require('node:assert');
const { effectFilter, effectPumpGain, effectPump, effectEcho } = require('./load.js')
    .loadPlayer(['effectFilter', 'effectPumpGain', 'effectPump', 'effectEcho']);

const RATE = 44100;
const tone = (hz, length = RATE) => Float32Array.from({ length }, (_, i) => Math.sin(2*Math.PI*hz*i/RATE));
const rms = (s, from = 0, to = s.length) => Math.sqrt(s.slice(from, to).reduce((e, x) => e + x*x, 0)/(to - from));
const whole = (s, from, to) => [{ start: 0, end: s.length, from, to }];

test('the filter passes lows and cuts highs', () =>
{
    const low = tone(60), high = tone(6000);
    effectFilter(low, whole(low, .3, .3));
    effectFilter(high, whole(high, .3, .3));
    assert.ok(rms(low, 4410) > .5, 'a 60 Hz tone comes through: ' + rms(low, 4410));
    assert.ok(rms(high, 4410) < .05, 'a 6 kHz tone does not: ' + rms(high, 4410));
});

test('the filter opens over a segment', () =>
{
    const s = tone(1500, RATE*2);
    effectFilter(s, whole(s, 0, 1));
    assert.ok(rms(s, 0, RATE/2) < .05, 'closed at the start: ' + rms(s, 0, RATE/2));
    assert.ok(rms(s, RATE*1.5) > .4, 'open at the end: ' + rms(s, RATE*1.5));
});

test('the filter runs on across segments and stays finite at both ends of its range', () =>
{
    const s = tone(200, RATE);
    effectFilter(s, [{ start: 0, end: RATE/2, from: 0, to: 1 }, { start: RATE/2, end: RATE, from: 1, to: 0 }]);
    assert.ok(s.every(isFinite));
    assert.ok(Math.abs(s[RATE/2] - s[RATE/2 - 1]) < .1, 'no jump at the join');
});

test('the pump is silent on the beat and back within 50 ms', () =>
{
    const beat = 21000;
    assert.strictEqual(effectPumpGain(0, beat), 0);
    assert.strictEqual(effectPumpGain(beat*3, beat), 0);
    assert.strictEqual(effectPumpGain(2205, beat), 1);
    assert.strictEqual(effectPumpGain(10000, beat), 1);
    assert.strictEqual(effectPumpGain(beat - 441, beat), 1);
    assert.ok(Math.abs(effectPumpGain(beat - 220, beat) - 220/441) < 1e-9);
});

test('the pump\'s depth is how far it ducks', () =>
{
    const ones = () => new Float32Array(42000).fill(1);
    const none = ones(), half = ones(), full = ones();
    effectPump(none, 21000, 0);
    effectPump(half, 21000, .5);
    effectPump(full, 21000, 1);
    assert.ok(none.every(x => x == 1));
    assert.strictEqual(half[21000], .5);
    assert.strictEqual(full[21000], 0);
    assert.strictEqual(full[10000], 1);
});

test('the echo repeats what was sent, quieter each time, crossing sides', () =>
{
    const n = 5000, sendLeft = new Float32Array(n), sendRight = new Float32Array(n),
        left = new Float32Array(n), right = new Float32Array(n);
    sendLeft[0] = 1; // one click, sent on the left only
    effectEcho(sendLeft, sendRight, left, right, 1000, .5, 21000, 0);
    assert.deepStrictEqual([right[1000], left[1000]], [.5, 0]);   // the first repeat is on the right
    assert.deepStrictEqual([left[2000], right[2000]], [.25, 0]);  // the second is back on the left
    assert.deepStrictEqual([right[3000], left[3000]], [.125, 0]);
    assert.strictEqual(left[0], 0); // the echo adds only the repeats, never the sound itself
});

test('a centred sound echoes in the centre', () =>
{
    const n = 3000, sendLeft = new Float32Array(n), sendRight = new Float32Array(n),
        left = new Float32Array(n), right = new Float32Array(n);
    sendLeft[10] = sendRight[10] = 1;
    effectEcho(sendLeft, sendRight, left, right, 1000, .5, 21000, 0);
    assert.deepStrictEqual([...left], [...right]);
    assert.strictEqual(left[1010], .5);
});

test('the echo can duck on the beat', () =>
{
    const n = 3000, sendLeft = new Float32Array(n).fill(1), sendRight = new Float32Array(n).fill(1),
        left = new Float32Array(n), right = new Float32Array(n);
    effectEcho(sendLeft, sendRight, left, right, 1000, .5, 2000, 1);
    assert.strictEqual(left[2000], 0);   // a repeat landing on a beat is ducked away
    assert.ok(left[1500] > 0);
});

test('an echo longer than the song does nothing', () =>
{
    const left = new Float32Array(100), right = new Float32Array(100);
    effectEcho(new Float32Array(100).fill(1), new Float32Array(100).fill(1), left, right, 5000, .5, 21000, 0);
    assert.ok(left.every(x => x == 0));
});

test('each effect can be taken a slice at a time, to the same result', () =>
{
    const { effectFilterSteps, effectPumpSteps, effectEchoSteps } = require('./load.js')
        .loadPlayer(['effectFilterSteps', 'effectPumpSteps', 'effectEchoSteps']);
    const n = 100000, source = tone(300, n);
    const slices = steps => { let k = 0; while (!steps.next().done) ++k; return k; };

    const a = Float32Array.from(source), b = Float32Array.from(source);
    effectFilter(a, whole(a, 0, 1));
    assert.ok(slices(effectFilterSteps(b, whole(b, 0, 1))) >= 3);
    assert.deepStrictEqual(a, b);

    const c = Float32Array.from(source), d = Float32Array.from(source);
    effectPump(c, 21000, .7);
    assert.ok(slices(effectPumpSteps(d, 21000, .7)) >= 3);
    assert.deepStrictEqual(c, d);

    const e = [0,1,2,3].map(() => Float32Array.from(source)), f = [0,1,2,3].map(() => Float32Array.from(source));
    effectEcho(...e, 5000, .4, 21000, .5);
    assert.ok(slices(effectEchoSteps(...f, 5000, .4, 21000, .5)) >= 3);
    assert.deepStrictEqual(e, f);
});

// the reverb of one click, sent from both sides (or one), over `seconds`
function reverbOf(size, damp, seconds = 4, sides = 2)
{
    const { effectReverb } = require('./load.js').loadPlayer(['effectReverb']);
    const n = RATE*seconds, sendLeft = new Float32Array(n), sendRight = new Float32Array(n),
        left = new Float32Array(n), right = new Float32Array(n);
    sendLeft[100] = 1;
    sides == 2 && (sendRight[100] = 1);
    effectReverb(sendLeft, sendRight, left, right, size, damp);
    return [left, right];
}

test('the reverb rings on after a click, longer for a larger room', () =>
{
    const [small] = reverbOf(.1, .5), [large] = reverbOf(.9, .5);
    assert.ok(rms(small, 0, RATE/2) > 0, 'a small room still rings');
    assert.ok(rms(large, RATE*2, RATE*3) > 4*rms(small, RATE*2, RATE*3),
        `two seconds on: large ${rms(large, RATE*2, RATE*3)} small ${rms(small, RATE*2, RATE*3)}`);
    assert.ok(large.every(isFinite) && large.every(x => Math.abs(x) < 1));
});

test('the reverb adds only its tail: the click itself is not in it', () =>
{
    const [left] = reverbOf(.5, .5);
    assert.strictEqual(left[100], 0);
});

test('more damping gives a darker tail', () =>
{
    // high frequencies show in the difference from one sample to the next
    const bright = x => rms(x.map((v, i) => i ? v - x[i-1] : 0), RATE/4, RATE)/rms(x, RATE/4, RATE);
    const [open] = reverbOf(.7, 0), [damped] = reverbOf(.7, 1);
    assert.ok(bright(damped) < .7*bright(open), `damped ${bright(damped)} open ${bright(open)}`);
});

test('a centred click spreads wide: left and right tails differ', () =>
{
    const [left, right] = reverbOf(.6, .5);
    assert.notDeepStrictEqual(left, right);
    assert.ok(Math.abs(rms(left) - rms(right)) < .3*rms(left), 'but about as loud');
});

test('silence into the reverb is silence out', () =>
{
    const { effectReverb } = require('./load.js').loadPlayer(['effectReverb']);
    const n = 20000, z = () => new Float32Array(n), left = z(), right = z();
    effectReverb(z(), z(), left, right, .8, .2);
    assert.ok(left.every(x => x == 0) && right.every(x => x == 0));
});

test('the reverb can be taken a slice at a time, to the same result', () =>
{
    const { effectReverb, effectReverbSteps } = require('./load.js').loadPlayer(['effectReverb', 'effectReverbSteps']);
    const make = () => { const s = [tone(300, 70000), tone(450, 70000), new Float32Array(70000), new Float32Array(70000)]; return s; };
    const a = make(), b = make();
    effectReverb(...a, .6, .4);
    let k = 0;
    for (const steps = effectReverbSteps(...b, .6, .4); !steps.next().done;) ++k;
    assert.ok(k >= 2);
    assert.deepStrictEqual(a, b);
});

test('the master tone darkens the mix, the wobble bends it, and both are off by default', () =>
{
    const { musicBake, songValidate } = require('./load.js').loadPlayer(['musicBake', 'songValidate']);
    const song = master => ({ v: 1, instruments: [{ type: 'chip', knobs: [.5, 0, .5] }], patterns: [{ inst: 0, notes: [[0, 0, 16], [16, 4, 16]] }],
        sections: [{ bars: 2, patterns: [0] }], master });
    assert.deepStrictEqual([songValidate(song()).master.tone, songValidate(song()).master.wobble], [1, 0]);
    const plain = musicBake(song({ drive: 0 })).samples[0], dark = musicBake(song({ drive: 0, tone: .1 })).samples[0],
        bent = musicBake(song({ drive: 0, wobble: 1 })).samples[0];
    const bright = s => rms(s.map((v, i) => i ? v - s[i-1] : 0), 1000)/rms(s, 1000);
    assert.ok(bright(dark) < .5*bright(plain), `dark ${bright(dark)} plain ${bright(plain)}`);
    assert.notDeepStrictEqual(bent, plain);
    assert.ok(bent.every(isFinite) && Math.abs(rms(bent, 1000) - rms(plain, 1000)) < .3*rms(plain, 1000));
});

// one instrument (after any others given) holding one note a bar for two bars, as it enters the master bus
const heldBake = (instrument, { others = [], patterns = [], master = {}, silence, steps = 16 } = {}) => require('./load.js').loadPlayer(['musicBake']).musicBake({ v: 1,
    instruments: [...others, instrument], patterns: [...patterns, { inst: others.length, notes: [[0, 0, steps]] }],
    sections: [{ bars: 2, patterns: [...patterns.map((_, i) => i), patterns.length] }], master: { drive: 0, ...master } }, { premaster: true, silence }).samples;
const dbOf = x => 20*Math.log10(x);

test('an instrument\'s highpass takes its lows out and leaves its highs', () =>
{
    // the same sine low (55 Hz) and high (1760 Hz): how far the highpass turns each one down
    const cut = octave => { const [off, on] = [0, .5].map(hp => rms(heldBake({ type: 'sub', knobs: [0, 0, 0], octave, hp })[0])); return dbOf(on/off); };
    const low = cut(-2), high = cut(3);
    assert.ok(low < -12, `55 Hz goes down ${low.toFixed(1)} dB`);
    assert.ok(high > -1, `1760 Hz goes down ${high.toFixed(1)} dB`);
});

test('the chorus alone spreads a mono pad into stereo, about as loud', () =>
{
    const [dry, wide] = [0, .7].map(chorus => heldBake({ type: 'spad', knobs: [.5, .2, .5], chorus }));
    assert.deepStrictEqual(dry[0], dry[1], 'without it both sides are alike');
    const side = rms(wide[0].map((x, i) => x - wide[1][i]))/rms(wide[0]);
    assert.ok(side > .1, 'the sides differ: ' + side);
    assert.ok(wide.every(c => c.every(isFinite)) && Math.abs(dbOf(rms(wide[0])/rms(dry[0]))) < 6);
});

test('a kick ducks a bass set to pump on kicks, and only while it hits', () =>
{
    // the kick hits on the third beat of the first bar only, and is not heard itself: a silenced kick still pumps
    const bass = pump => heldBake({ type: 'sub', knobs: [0, 0, 0], pump, pumpMode: 'kick' }, { others: [{ type: 'akick' }], patterns: [{ inst: 0, bars: 2, notes: [[8]] }], silence: [0] })[0];
    const flat = bass(0), ducked = bass(1), beat = RATE/2, kick = 2*beat, level = (from, to) => rms(ducked, from, to)/rms(flat, from, to);
    assert.ok(level(kick, kick + RATE/50) < .3, 'the 20 ms from the kick: ' + level(kick, kick + RATE/50));
    assert.deepStrictEqual(ducked.slice(0, kick - RATE/100), flat.slice(0, kick - RATE/100), 'untouched before it');
    assert.deepStrictEqual(ducked.slice(kick + beat), flat.slice(kick + beat), 'and from the next beat on, where a pump on every beat would duck it again');
});

test('a warm echo turns down the highs of its repeats, not the middle', () =>
{
    // one short note: what is left a quarter of a second on is its echo
    const cut = instrument => { const [plain, warm] = [1, .3].map(echoTone => rms(heldBake({ ...instrument, echo: .8 }, { steps: 1, master: { echoTone } })[0], RATE/4, RATE*3/4)); assert.ok(plain > 1e-4, 'it echoes'); return dbOf(warm/plain); };
    const high = cut({ type: 'ahat' }), middle = cut({ type: 'sub', knobs: [0, 0, 0], octave: 1 });
    assert.ok(high < -6, `a hat's repeats go down ${high.toFixed(1)} dB`);
    assert.ok(middle > -2, `a 440 Hz note's go down ${middle.toFixed(1)} dB`);
});
