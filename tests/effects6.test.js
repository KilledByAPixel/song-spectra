'use strict';
// Overnight 6, section 4: the effects and voices that make a sound richer (docs/plan-overnight-6.md).
// For every effect: level within 1 dB on and off, the mono sum loses under 3 dB, absent is
// bit-identical, zero is absent, finite, a preview is the song's opening, the tail ends.
const test = require('node:test'), assert = require('node:assert');
const P = require('./load.js').loadPlayer(['songValidate', 'songLayout', 'musicBake', 'instrumentTypes', 'instrumentRender', 'instrumentInfo',
    'musicRenderContext', 'musicRate']);

const RATE = 44100, STEP = 5513, BAR = 16*STEP;
const rms = (s, from = 0, to = s.length) => { let e = 0; for (let i = from; i < to; ++i) e += s[i]*s[i]; return Math.sqrt(e/Math.max(1, to - from)); };
const db = x => 20*Math.log10(x);
const worst = (a, b, to) => { let w = 0; for (let c = 0; c < a.length; ++c) for (let i = 0; i < to; ++i) w = Math.max(w, Math.abs(a[c][i] - b[c][i])); return w; };
const same = (a, b, what) => a.forEach((s, c) => { assert.strictEqual(s.length, b[c].length, what); for (let i = 0; i < s.length; ++i) s[i] === b[c][i] || assert.fail(`${what}: differs at ${c}/${i}`); });
const both = s => Math.sqrt((rms(s[0])**2 + rms(s[1])**2)/2), mid = s => { let e = 0; for (let i = 0; i < s[0].length; ++i) e += ((s[0][i] + s[1][i])/2)**2; return Math.sqrt(e/s[0].length); };

// two bars of chords, then two more
const song = (inst = {}, more = {}) => ({ v: 1, bpm: 120, seed: 3, scale: [0, 2, 4, 5, 7, 9, 11], master: { drive: 0, mixRev: 4 },
    instruments: [{ type: 'spad', knobs: [.5, .2, .3], vol: .4, voiceRev: 2, ...inst }],
    patterns: [{ inst: 0, bars: 2, notes: [[0, 0, 14, .9], [0, 2, 14, .7], [0, 4, 14, .8], [16, -2, 16, .9], [16, 1, 16, .6], [16, 3, 16, .5]] }],
    sections: [{ bars: 2, patterns: [0] }], order: [0, 0], loop: 1, ...more });
const bake = (s, o = { ending: true }) => P.musicBake(s, o).samples;

// the rules every effect keeps, for a field of an instrument
function rules(field, types, stereo)
{
    test(`${field}: validated, absent by default`, () =>
    {
        const of = x => P.songValidate(song({ [field]: x })).instruments[0];
        assert.strictEqual(of(.4)[field], .4);
        assert.strictEqual(of(7)[field], 1);
        for (const bad of [undefined, 0, -1, NaN, 'x', null, {}])
            assert.ok(!(field in of(bad)), String(bad));
    });
    test(`${field}: nothing asked, nothing changed; on, it is heard, the same each time`, () =>
    {
        for (const type of types)
        {
            const plain = bake(song({ type })), on = bake(song({ type, [field]: .7 }));
            same(bake(song({ type, [field]: 0 })), plain, type);
            assert.ok(worst(on, plain, Math.min(on[0].length, plain[0].length)) > .005, type + ': heard');
            same(bake(song({ type, [field]: .7 })), on, type + ' again');
            assert.ok(on.every(s => s.every(isFinite)));
        }
    });
    test(`${field}: the level holds within 1 dB, and the mono sum within 3`, () =>
    {
        for (const type of types)
            for (const amount of [.3, .7, 1])
            {
                const plain = bake(song({ type })), on = bake(song({ type, [field]: amount }));
                const level = db(both(on)/both(plain)), mono = db(mid(on)/mid(plain));
                assert.ok(Math.abs(level) < 1, `${type} ${amount}: ${level.toFixed(2)} dB`);
                assert.ok(mono > -3, `${type} ${amount}: mono ${mono.toFixed(2)} dB`);
                stereo || assert.ok(Math.abs(mono) < 1);
            }
    });
    test(`${field}: a preview is the song's opening; the ending falls silent; the loop joins`, () =>
    {
        for (const type of types)
        {
            const s = song({ type, [field]: .8 }), whole = bake(s), until = Math.round(2.2*RATE), preview = bake(s, { until });
            assert.ok(worst(whole, preview, until) < 1e-6, type + ' preview: ' + worst(whole, preview, until));
            assert.ok(rms(whole[0], whole[0].length - 400) < 1e-3, type + ' tail');
            const b = P.musicBake({ ...s, loop: 0 }), [l] = b.samples; // (an intro's own ring would be in the loop's top)
            let most = 0;
            for (let i = b.layout.loopStart + 1; i < l.length; ++i)
                most = Math.max(most, Math.abs(l[i] - l[i - 1]));
            assert.ok(Math.abs(l[b.layout.loopStart] - l[l.length - 1]) <= most, type + ' loop');
        }
    });
}

// ---- ensemble ----
rules('ensemble', ['spad', 'strings'], true);

test('ensemble: wide, and in tune: a held tone\'s pitch averages to its own within 2 cents', () =>
{
    const s = song({ type: 'sub', knobs: [0, 0, .5], ensemble: 1 });
    s.patterns[0].notes = [[0, 0, 64, 1]], s.sections[0].bars = 4, s.patterns[0].bars = 4, s.order = [0], s.loop = 0;
    const [l, r] = bake(s);
    let side = 0, m = 0;
    for (let i = RATE; i < 3*BAR; ++i)
        side += ((l[i] - r[i])/2)**2, m += ((l[i] + r[i])/2)**2;
    assert.ok(Math.sqrt(side/m) > .15, 'side to mid ' + Math.sqrt(side/m));
    // the phase of the 220 Hz tone, followed along: its slope is the pitch
    const phase = at =>
    {
        let a = 0, b = 0;
        for (let i = 0; i < 4410; ++i)
        {
            const w = .5 - .5*Math.cos(2*Math.PI*i/4410), x = 2*Math.PI*220*(at + i)/RATE;
            a += w*l[at + i]*Math.cos(x), b += w*l[at + i]*Math.sin(x);
        }
        return Math.atan2(-b, a);
    };
    let last = phase(RATE), turns = 0, n = 0;
    for (let at = RATE + 2205; at < 3*BAR; at += 2205, ++n)
    {
        let d = phase(at) - last;
        last += d;
        d -= 2*Math.PI*Math.round(d/(2*Math.PI));
        turns += d;
    }
    const cents = 1200*Math.log2((220 + turns/(2*Math.PI)/(n*.05))/220);
    assert.ok(Math.abs(cents) < 2, cents + ' cents');
});

test('ensemble takes the chorus\'s place, and moves with curves', () =>
{
    const s = song({ ensemble: .6, chorus: .5 }), t = song({ ensemble: .6 });
    same(bake(s), bake(t), 'ensemble over chorus');
    t.sections[0].auto = [{ inst: 0, param: 'vol', points: [[0, 0], [2, 0]] }];
    assert.strictEqual(rms(bake(t)[0]), 0);
});

// ---- grit ----
rules('grit', ['sbass', 'slead', 'keys', 'spad'], false);

test('grit adds harmonics, and as many to a quiet part as to a loud one', () =>
{
    // a sine: what is not its fundamental, against it
    const distortion = (vel, grit) =>
    {
        const s = song({ type: 'sub', knobs: [0, 0, .5], octave: -1, ...(grit ? { grit } : {}) });
        s.patterns[0].notes = [[0, 0, 32, vel]], s.order = [0], s.loop = 0;
        const [l] = bake(s), n = 44100;
        let a = 0, b = 0, e = 0;
        for (let i = 0; i < n; ++i)
        {
            const x = l[8820 + i], w = 2*Math.PI*110*i/RATE;
            a += x*Math.cos(w), b += x*Math.sin(w), e += x*x;
        }
        const f = 2*(a*a + b*b)/n;
        return Math.sqrt(Math.max(0, e - f)/f);
    };
    const none = distortion(1, 0), some = distortion(1, .5), soft = distortion(.2, .5), full = distortion(1, 1);
    assert.ok(some > none + .05, `${none} to ${some}`);
    assert.ok(full > 1.2*some && full < .5, 'and ' + full);
    assert.ok(Math.abs(soft/some - 1) < .15, `${soft} soft, ${some} loud`);
});

test('grit is part of the kept track', () =>
{
    const stems = new Map, o = { ending: true, stems }, a = song({ type: 'sbass' }), b = song({ type: 'sbass', grit: .6 });
    bake(a, o);
    same(bake(b, o), bake(b), 'grit after none');
    assert.strictEqual(stems.size, 2);
});


// ---- the event voices ----

const voice = (type, knobs = [.5, .5, .5], seconds = 4, pitch = 0, vel = 2) => P.instrumentRender({ type, knobs, voiceRev: 2 }, pitch, seconds, vel, P.musicRenderContext());
// how loud a sound is: its loudest .4 s, weighted as hearing is (BS.1770's two filters, by the
// bilinear transform at 44.1 kHz), in dB
function loud(x)
{
    const biquad = (s, b0, b1, b2, a0, a1, a2) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return s.map(v => { const y = (b0*v + b1*x1 + b2*x2 - a1*y1 - a2*y2)/a0; x2 = x1, x1 = v, y2 = y1, y1 = y; return y; }); };
    let K = Math.tan(Math.PI*1681.97/RATE), Q = .7072, V = 10**(4/20), B = V**.4997;
    let s = biquad(Float64Array.from(x), V + B*K/Q + K*K, 2*(K*K - V), V - B*K/Q + K*K, 1 + K/Q + K*K, 2*(K*K - 1), 1 - K/Q + K*K);
    K = Math.tan(Math.PI*38.135/RATE), Q = .5003;
    s = biquad(s, 1, -2, 1, 1 + K/Q + K*K, 2*(K*K - 1), 1 - K/Q + K*K);
    let best = 0;
    for (let at = 0; at < s.length; at += 4410)
        best = Math.max(best, rms(s, at, Math.min(s.length, at + 17640)));
    return db(best);
}
const bright = s => { let d = 0, e = 0; for (let i = 1; i < s.length; ++i) d += (s[i] - s[i - 1])**2, e += s[i]**2; return Math.sqrt(d/e); };
const events = ['revswell', 'downlifter', 'impact', 'airbed', 'drone'];

test('the event voices: registered as the riser is, finite, no click at either end, no offset', () =>
{
    for (const type of events)
    {
        const info = P.instrumentInfo({ type });
        assert.deepStrictEqual([info.drum, info.hold], [type != 'drone', type != 'impact'], type);
        assert.strictEqual(P.instrumentTypes[type].knobNames.length, 3);
        for (const knobs of [[0, 0, 0], [.5, .5, .5], [1, 1, 1], [1, 0, 1]])
            for (const [seconds, pitch] of [[.05, 0], [2, 0], [4, -12], [2, 36]])
            {
                const s = voice(type, knobs, seconds, type == 'drone' ? pitch - 12 : pitch);
                assert.ok(s.length > 0 && s.every(isFinite), type);
                const peak = s.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
                assert.ok(peak > .005 && peak < .9, type + ' ' + knobs + ' ' + seconds + ' ' + pitch + ': peak ' + peak);
                assert.ok(Math.abs(s[0]) < .01 && Math.abs(s[s.length - 1]) < .01, type + ': ends');
                assert.ok(Math.abs(s.reduce((a, x) => a + x, 0)/s.length) < .01, type + ': offset');
            }
        assert.deepStrictEqual(voice(type), voice(type), type + ': the same each time');
    }
});

test('the event voices: each within 3 dB of the riser, over their knobs within 6', () =>
{
    const riser = loud(voice('riser'));
    for (const type of events)
    {
        const at = k => loud(voice(type, k, 4, type == 'drone' ? -12 : 0)) - riser;
        assert.ok(Math.abs(at([.5, .5, .5])) < 3, type + ': ' + at([.5, .5, .5]).toFixed(1));
        for (const k of [[.2, .2, .2], [.8, .2, .5], [.2, .8, .5], [.8, .8, .8]])
            assert.ok(Math.abs(at(k)) < 6, type + ' ' + k + ': ' + at(k).toFixed(1));
    }
});

test('a reverse swell rises to its end and is cut there; a downlifter falls, in level and in colour', () =>
{
    const up = voice('revswell'), down = voice('downlifter'), part = (s, a, b) => s.subarray(Math.round(a*s.length), Math.round(b*s.length));
    assert.ok(Math.abs(up.length - 4*RATE) < 10 && Math.abs(down.length - 4*RATE) < 10);
    for (let q = 0; q < 3; ++q)
    {
        assert.ok(rms(part(up, (q + 1)/4, (q + 2)/4)) > 1.3*rms(part(up, q/4, (q + 1)/4)), 'swell ' + q);
        assert.ok(rms(part(down, (q + 1)/4, (q + 2)/4)) < .8*rms(part(down, q/4, (q + 1)/4)), 'fall ' + q);
        assert.ok(bright(part(down, (q + 1)/4, (q + 2)/4)) < bright(part(down, q/4, (q + 1)/4)), 'colour ' + q);
    }
    assert.ok(rms(up, up.length - 2000, up.length - 400) > .9*rms(part(up, .9, 1)), 'loud to the end');
});

test('an impact is low and has air: energy under 100 Hz first, noise over it', () =>
{
    const s = voice('impact', [.5, .5, .5]), lows = (x, hz) => { let y = 0, e = 0; const a = 1 - Math.exp(-2*Math.PI*hz/RATE); for (const v of x) y += a*(v - y), e += y*y; return Math.sqrt(e/x.length); };
    assert.ok(lows(s.subarray(0, RATE/2), 100) > .5*rms(s, 0, RATE/2), 'the boom');
    assert.ok(bright(s) > bright(voice('impact', [.5, 0, .5])), 'the air');
    assert.ok(voice('impact', [.5, .5, 1]).length > 1.5*voice('impact', [.5, .5, 0]).length);
});

test('an air bed repeated back to back is one steady bed', () =>
{
    const s = song({ type: 'airbed', knobs: [.5, 0, .3] });
    s.patterns[0].notes = [[0, 0, 16, 1], [16, 3, 16, 1]];
    const [l] = bake(s), levels = [];
    for (let at = RATE; at < 3.8*BAR; at += 4410)
        levels.push(rms(l, at, at + 13230));
    assert.ok(Math.max(...levels) < 1.5*Math.min(...levels), Math.min(...levels) + ' to ' + Math.max(...levels));
});

test('a drone follows the key and turns slowly', () =>
{
    const period = s => { // the strongest of the lags around an octave, by autocorrelation
        let best = 0, at = 0;
        for (let lag = 200; lag < 500; ++lag) { let e = 0; for (let i = 0; i < 6000; ++i) e += s[2*RATE + i]*s[2*RATE + i + lag]; e > best && (best = e, at = lag); }
        return at; };
    const a = period(voice('drone', [.2, 0, 0], 4, -12)), b = period(voice('drone', [.2, 0, 0], 4, -5));
    assert.ok(Math.abs(RATE/a - 110) < 1.5, RATE/a + ' Hz');
    assert.ok(Math.abs(RATE/b - 164.8) < 2.5, RATE/b + ' Hz');
    const s = voice('drone', [.8, 1, .5], 12, -12), c = [2, 4, 6, 8, 10].map(t => bright(s.subarray(t*RATE, t*RATE + RATE)));
    assert.ok(Math.max(...c) > 1.15*Math.min(...c), c.join(' '));
});


// ---- expression ----

test('velocity opens the sound: each harder tier is brighter, in every revised melodic voice', () =>
{
    for (const type of ['slead', 'brass', 'strings', 'spad', 'keys', 'sbass', 'sub', 'reese', 'pluck', 'bell'])
    {
        const at = v => bright(voice(type, [.6, .5, .5], .6, 0, v).subarray(400)), tiers = [0, 1, 2, 3].map(at);
        for (let v = 0; v < 3; ++v)
            assert.ok(tiers[v + 1] > tiers[v], type + ': ' + tiers.map(x => x.toFixed(4)).join(' '));
        assert.ok(tiers[3] > 1.015*tiers[0], type + ': ' + tiers.map(x => x.toFixed(4)).join(' '));
    }
});

// a voice's pitch along it, in cents from its own, every 10 ms (the whole wave's, by autocorrelation)
const { measureF0 } = require('./pitch.js');
const pitchLine = (s, hz) => Array.from({ length: Math.floor((s.length/RATE - .2)*100) }, (_, j) =>
    [j/100 + .03, 1200*Math.log2(measureF0(s, RATE, j*441, j*441 + Math.round(.06*RATE), hz).hz/hz)]);

test('a held lead, brass or string note sings: steady first, then a vibrato of about 5 Hz and 7 cents (overnight 7: shallower, the user heard the leads as harsh), about its pitch', () =>
{
    for (const type of ['slead', 'brass', 'strings'])
        for (const pitch of [0, 7])
        {
            // (no unison and no ensemble, so the pitch is one pitch)
            const hz = 220*2**(pitch/12), line = pitchLine(voice(type, type == 'strings' ? [0, 0, 0] : [.2, 0, 0], 4, pitch, 2), hz);
            const of = (a, b) => line.filter(([t]) => t > a && t < b).map(x => x[1]), mean = x => x.reduce((p, q) => p + q, 0)/x.length;
            const early = of(.12, .24), late = of(1, 3.4), centre = mean(late), swing = (Math.max(...late) - Math.min(...late))/2;
            assert.ok(Math.abs(centre) < 3, type + ' ' + pitch + ': centred at ' + centre.toFixed(2));
            assert.ok((Math.max(...early) - Math.min(...early))/2 < 5, type + ': steady at first ' + early.map(x => x.toFixed(1)));
            assert.ok(swing > 4.2 && swing < 11.4, type + ' ' + pitch + ': swings ' + swing.toFixed(1));
            let turns = 0;
            for (let i = 1; i < late.length; ++i)
                late[i - 1] - centre < 0 && late[i] - centre >= 0 && ++turns;
            assert.ok(turns/2.4 > 4.2 && turns/2.4 < 6.2, type + ': ' + turns/2.4 + ' Hz');
        }
});

test('a note struck again takes the other shade; the third is the first again; nothing past one copy is made', () =>
{
    const s = song({ type: 'pluck', knobs: [.5, .1, .6] });
    s.patterns[0].notes = [0, 8, 16, 24].map(step => [step, 0, 4, 1]), s.order = [0], s.loop = 0;
    const [l] = bake(s), at = k => l.subarray(8*k*STEP, 8*k*STEP + 12000);
    assert.ok(worst([at(0)], [at(1)], 12000) > .003, 'another shade');
    assert.ok(worst([at(0)], [at(2)], 12000) < 2e-3, 'and back');
    assert.ok(Math.abs(db(rms(at(1))/rms(at(0)))) < 1, 'about as loud');
    assert.ok(bright(at(1)) < bright(at(0)) && bright(at(1)) > .75*bright(at(0)), 'a shade darker');
    // a kick, a snare and the first revision are struck the same each time
    for (const inst of [{ type: 'akick' }, { type: 'woodsnare' }, { type: 'pluck', knobs: [.5, .1, .6], voiceRev: 1 }])
    {
        const t = song(inst);
        t.patterns[0].notes = [0, 8].map(step => [step, 0, 4, 1]), t.order = [0], t.loop = 0;
        const [x] = bake(t);
        assert.ok(worst([x.subarray(0, 12000)], [x.subarray(8*STEP, 8*STEP + 12000)], 12000) < 2e-3, inst.type);
    }
});

// ---- the plate, on the master bus ----

test('the plate on the master bus: finite, a preview is its opening, it ends, mono too, about as loud as the room', () =>
{
    const s = mode => song({ reverb: .4 }, { master: { drive: 0, mixRev: 4, glue: .3, reverbSize: .6, reverbDamp: .4, reverbCut: .2, ...(mode ? { reverbMode: mode } : {}) } });
    const whole = bake(s('plate')), room = bake(s()), until = 3*RATE, preview = bake(s('plate'), { until });
    assert.ok(whole.every(x => x.every(isFinite)) && bake(s('plate'), { mono: true, ending: true })[0].every(isFinite));
    assert.ok(worst(whole, preview, until) < 1e-6);
    assert.ok(worst(whole, room, 3*RATE) > .01, 'it is another reverb');
    assert.ok(Math.abs(db(both(whole)/both(room))) < 1.5);
    assert.ok(rms(whole[0], whole[0].length - 400) < 1e-3 && whole[0].length < 4*BAR + 10*RATE);
});


// ---- phaser ----
rules('phaser', ['spad', 'strings', 'keys'], false);

test('phaser: notches travel through a sound', () =>
{
    const noise = { v: 1, bpm: 120, seed: 1, master: { drive: 0, mixRev: 4 }, instruments: [{ type: 'airbed', knobs: [.5, 0, 0], vol: .5, phaser: 1 }],
        patterns: [{ inst: 0, bars: 4, notes: [[0, 0, 64, 1]] }], sections: [{ bars: 4, patterns: [0] }], order: [0] };
    const on = bake(noise)[0], off = bake({ ...noise, instruments: [{ ...noise.instruments[0], phaser: 0 }] })[0];
    // the gain around 740 Hz in windows of 80 ms: it comes and goes
    const band = (s, at) => { let a = 0; for (let h = 600; h < 900; h += 20) { let c = 0, d = 0; for (let i = 0; i < 3528; ++i) { const w = (.5 - .5*Math.cos(2*Math.PI*i/3528))*s[at + i], x = 2*Math.PI*h*i/RATE; c += w*Math.cos(x), d += w*Math.sin(x); } a += c*c + d*d; } return a; };
    const gains = [];
    for (let at = RATE; at < 3*BAR; at += 5000)
        gains.push(10*Math.log10(band(on, at)/band(off, at)));
    assert.ok(Math.max(...gains) - Math.min(...gains) > 6, gains.map(x => x.toFixed(1)).join(' '));
});
