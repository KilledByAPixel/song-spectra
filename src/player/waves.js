'use strict';

///////////////////////////////////////////////////////////////////////////////
// waves.js - voices of layered waves, and a mono synth with a ladder filter
//
// Adapted from drip by Dotan J. Nahum, https://github.com/jondot/dripsynth (core/waves.blood, core/mono.blood):
//   MIT License. Copyright (c) 2026 Dotan J. Nahum. The whole notice: THIRD-PARTY.md
//
// THE WAVES (sax, altosax, horns, trumpet, flugelhorn, clarinet, cello, fingerbass). Each is a formula, no recording: how loud each harmonic is as a note begins and how loud later on, with the horn's
// own body staying where it is in hertz while the notes move; a knock at the start; a breath that stays. A note's two waves are worked out
// for its own pitch (waveTable) and one turns into the other.
// A VOICE is up to four of them, each with a level and an envelope of its own, through one low-pass and one envelope (waveVoices).
//
// THE MONO SYNTH (fatbass, growlbass, acidbass, rubberbass, hollowbass, fatlead, softlead, filterpluck, dubstab, warmpoly, polybrass, stringer). Three oscillators that wander a little, driven into a ladder of four stages that give way as they are
// pushed. It runs at twice the rate, as its bends make overtones.
//
// Called from: instruments.js (through instrumentTypes).
///////////////////////////////////////////////////////////////////////////////

// a random function of a text's own, 0 up to 1: a note is the same each time it is made
function waveRandom(text)
{
    let seed = 0;
    for (const c of text)
        seed = Math.imul(seed ^ c.charCodeAt(0), 0x5BD1E995) + 0x6D2B79F5 | 0;
    return () =>
    {
        seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0)/4294967296;
    };
}

const waveHump = (hz, middle, width) => 1/(1 + ((hz - middle)/width)**2);
const waveUnder = (hz, corner) => 1/(1 + (hz/corner)**2); // (12 dB an octave above the corner)

// how loud harmonic n is, at hz: as the note begins, and late in it
const waveTones =
{
    brass: (n, hz, late) => late ? n**-.55*waveUnder(hz, 2600)*(.6 + .8*waveHump(hz, 1200, 600)) : n**-1.8*waveUnder(hz, 900),
    sax: (n, hz, late) => late ? n**-.65*(.12 + waveHump(hz, 600, 220) + .7*waveHump(hz, 1350, 350) + .1*waveHump(hz, 2900, 700)) : n**-1.4*waveUnder(hz, 1100),
    muted: (n, hz, late) => late ? n**-.5*waveUnder(hz, 2600)*(.12 + waveHump(hz, 1500, 420) + .35*waveHump(hz, 700, 300)) : n**-1.5*waveUnder(hz, 1200),
    // (a clarinet's tube sounds the odd harmonics, and the even ones only high up)
    clarinet: (n, hz) => (n%2 ? 1 : .06 + .3*Math.min(1, n/12))/n**1.05*waveUnder(hz, 2200)*(.7 + .5*waveHump(hz, 1400, 500)),
    finger: (n, hz, late) => late ? n**-1.7*waveUnder(hz, 600) : n**-.9*waveUnder(hz, 1500),
    flugel: (n, hz, late) => late ? n**-1*waveUnder(hz, 1500)*(.5 + waveHump(hz, 650, 350)) : n**-1.9*waveUnder(hz, 800),
    alto: (n, hz, late) => late ? n**-.8*waveUnder(hz, 2400)*(.18 + waveHump(hz, 750, 260) + .55*waveHump(hz, 1500, 380)) : n**-1.5*waveUnder(hz, 1100),
    bowed: (n, hz) => n**-.95*waveUnder(hz, 2000)*(.35 + waveHump(hz, 280, 120) + .7*waveHump(hz, 600, 220) + .35*waveHump(hz, 1300, 400)),
};
// morph: seconds from the first wave to the second; knock: how loud, how long, how high; air: how loud, how high
const waveKinds =
{
    brass: { morph: .055, knock: [.1, .03, 1200] },
    sax: { morph: .04, knock: [.25, .03, 1600], air: [.02, 2400] },
    muted: { morph: .05, knock: [.12, .03, 1500], air: [.012, 2400] },
    clarinet: { knock: [.1, .03, 1300], air: [.012, 2000] },
    finger: { morph: .14, knock: [.35, .025, 900] },
    flugel: { morph: .07, knock: [.06, .03, 1000], air: [.014, 1900] },
    alto: { morph: .035, knock: [.2, .03, 1500], air: [.016, 2200] },
    bowed: { air: [.01, 2200] },
    breath: { air: [1, 1800] },
};

// a wave's two tables at a pitch, a turn of 2048 samples each (and the first again, to read between the last two)
const waveTurn = 2048, waveTables = new Map;
function waveTable(wave, hz)
{
    const key = wave + '|' + hz.toFixed(3), old = waveTables.get(key);
    if (old)
        return old;
    const tone = waveTones[wave], most = Math.max(1, Math.min(220, Math.floor(Math.min(16000, musicRate*.45)/hz))), tables = [false, true].map(late =>
    {
        const t = new Float64Array(waveTurn + 1);
        let power = 0;
        for (let n = 1; n <= most; ++n)
        {
            const a = tone(n, n*hz, late);
            if (!a)
                continue;
            power += a*a;
            // (scattered phases, so no wave has one tall peak; both waves' the same, so one turns into the other without a dip)
            const turn = 2*Math.PI*n*n*.38196601, w = 2*Math.PI*n/waveTurn, c = Math.cos(w), s = Math.sin(w);
            let x = a*Math.sin(turn), y = a*Math.cos(turn);
            for (let i = 0; i < waveTurn; ++i)
            {
                t[i] += x;
                const next = x*c + y*s;
                y = y*c - x*s, x = next;
            }
        }
        const gain = .5/Math.sqrt(Math.max(power, 1e-9));
        for (let i = 0; i < waveTurn; ++i)
            t[i] *= gain;
        t[waveTurn] = t[0];
        return t;
    });
    waveTables.size > 200 && waveTables.delete(waveTables.keys().next().value);
    waveTables.set(key, tables);
    return tables;
}

const waveFall = Math.log(100); // (a fall's time is to a hundredth)

// The voices. layers: [wave, level, { tune: semitones, a: seconds in, d: seconds to fall, s: what stays, wide: how far three copies lean apart, late: seconds }].
// a, d, s, r: the envelope of them all. cut: the low-pass, in octaves over 18 Hz (it follows the keys by half); env: octaves the envelope opens it by.
// vib: cents. Knobs: tone (the low-pass, an octave and a half either way), soft (slower in, longer out), blend (every layer but the first)
const waveVoices =
{
    sax: { layers: [['sax', .85, {}], ['breath', .08, { d: .3, s: .2 }]], a: .025, d: 2.5, s: .85, r: .12, cut: 6.4, env: .5, vib: 15, gain: .5 },
    horns: { layers: [['brass', .8, { wide: .24, a: .05 }], ['brass', .3, { tune: -12, wide: .2, a: .1 }]], a: .04, d: 2.5, s: .8, r: .22, cut: 5.9, env: .7, gain: .55 },
    trumpet: { layers: [['muted', .85, {}]], a: .025, d: 2.5, s: .85, r: .12, cut: 6.7, env: .4, vib: 12, gain: .5 },
    clarinet: { layers: [['clarinet', .85, {}]], a: .035, d: 3, s: .9, r: .12, cut: 6.9, env: .2, vib: 6, gain: .5 },
    fingerbass: { layers: [['finger', .95, { d: 2.2, s: .12 }]], a: .003, d: 3, s: .8, r: .09, cut: 6.4, env: .5, gain: .75 },
    flugelhorn: { layers: [['flugel', .85, {}]], a: .04, d: 3, s: .88, r: .16, cut: 6.4, env: .4, vib: 10, gain: .5 },
    altosax: { layers: [['alto', .85, {}], ['breath', .06, { d: .3, s: .2 }]], a: .025, d: 2.5, s: .85, r: .12, cut: 6.5, env: .4, vib: 14, gain: .5 },
    cello: { layers: [['bowed', .8, { wide: .12 }]], a: .09, d: 3, s: .9, r: .3, cut: 7.3, env: .3, vib: 11, gain: .5 },
};
const waveSteps = name => function* (k, pitch, seconds)
{
    const v = waveVoices[name], [tone, soft, blend] = k, ease = 4**(soft - .5), rel = Math.max(.02, v.r*4**(soft - .5)), attack = Math.max(.0015, v.a*8**(soft - .5)), hold = Math.max(.03, seconds),
        n = Math.round((hold + rel)*musicRate), holdSamples = Math.round(hold*musicRate), out = new Float32Array(n), sum = new Float64Array(n), vibrato = v.vib ? synthVibrato(pitch, v.vib) : null, semis = pitch + 57;
    for (const [at, [wave, level, l]] of v.layers.entries())
    {
        const kind = waveKinds[wave], hz = synthHz(pitch + (l.tune || 0)), g = level*level*(at ? 2*blend : 1), a = 1/(((l.a || 0)*ease + .001)*musicRate), d = l.d ? Math.exp(-waveFall/(l.d*musicRate)) : 1, stays = l.s ?? 1;
        if (g <= 0 || hz > musicRate*.45)
            continue;
        const random = waveRandom(name + at + pitch), env = new Float64Array(n); // (its envelope, for all that follows)
        for (let i = 0, e = 0, up = true; i < n; ++i)
            up ? (e += a) >= 1 && (e = 1, up = false) : l.d && (e = stays + (e - stays)*d), env[i] = e*g;
        if (waveTones[wave])
        {
            const [first, second] = waveTable(wave, hz), copies = l.wide ? 3 : 1, lean = l.wide ? l.wide*l.wide*.018 + .0006 : 0, morph = kind.morph || 0, fade = morph ? Math.exp(-1/(morph*musicRate)) : 0;
            for (let c = 0; c < copies; ++c)
            {
                const inc = hz/musicRate*waveTurn*(1 + [0, lean, -lean*.91][c]), gain = copies > 1 ? .6 : 1;
                let p = random()*waveTurn, m = morph ? 1 : 0, step = inc;
                for (let from = 0; from < n; from += synthYield)
                {
                    for (let i = from, stop = Math.min(n, from + synthYield); i < stop; ++i)
                    {
                        vibrato && i%16 == 0 && (step = inc*(1 + vibrato(i)));
                        p += step;
                        p >= waveTurn && (p -= waveTurn);
                        const j = p | 0, f = p - j, y1 = second[j] + (second[j + 1] - second[j])*f;
                        m *= fade;
                        sum[i] += (m > 1e-4 ? y1 + (first[j] + (first[j + 1] - first[j])*f - y1)*m : y1)*env[i]*gain;
                    }
                    yield;
                }
            }
        }
        // the knock, and the breath
        for (const [[loud, time, high], stays] of [kind.knock && [kind.knock, false], kind.air && [kind.air, true]].filter(Boolean))
        {
            const f = Math.min(.9, 2*Math.sin(Math.PI*Math.min(.2, (stays ? time : high)*2**((semis + (l.tune || 0) - 60)/(stays ? 30 : 36))/musicRate))), damp = stays ? .5 : .9, sink = stays ? 1 : Math.exp(-waveFall/(time*2*musicRate));
            let n1 = 0, n2 = 0, level = stays ? 1 : loud;
            for (let i = 0; i < n && level > 1e-4; ++i)
            {
                const x = (random()*2 - 1)*level;
                n1 += f*n2, n2 += f*(x - n1 - n2*damp), level *= sink;
                sum[i] += n2*(stays ? env[i]*loud*1.5 : g*.9);
            }
        }
        yield;
    }
    // all of it through one envelope and one low-pass
    const lp = synthSVF(), up = 1/(attack*musicRate), down = Math.exp(-waveFall/(v.d*musicRate)), off = Math.exp(-waveFall/(rel*musicRate));
    for (let i = 0, e = 0, rising = true; i < n; ++i)
    {
        i >= holdSamples ? e *= off : rising ? (e += up) >= 1 && (e = 1, rising = false) : e = v.s + (e - v.s)*down;
        i%16 || synthSVFSet(lp, Math.min(16000, 18*2**(v.cut + 3*(tone - .5) + (v.env || 0)*e + (semis - 48)/24)), .7);
        out[i] = synthSVFLp(lp, sum[i])*e*v.gain;
        if (i%synthYield == 0)
            yield;
    }
    for (let i = 0, fade = Math.min(n, 256); i < fade; ++i) // (from a hundredth to nothing)
        out[n - 1 - i] *= i/fade;
    return out;
};

// The mono voices. osc: [shape (saw, pulse), semitones, level]; cut: the ladder's corner in octaves over 10 Hz, env: octaves its contour adds, falling to s of
// that in d seconds; reso: 4 sings; push: into the ladder. Knobs: tone (the corner), bite (the contour), push
const monoVoices =
{
    fatbass: { osc: [['saw', 0, .8], ['saw', .07, .65], ['pulse', -12, .7]], cut: 4, env: 3.2, d: .5, s: .18, a: .002, reso: 1.3, push: 1.5, r: .06, gain: .5 },
    fatlead: { osc: [['saw', 0, .75], ['saw', -.05, .65], ['pulse', -12, .4]], cut: 5, env: 1.6, d: .9, s: .45, a: .012, reso: 1.2, push: 1.2, r: .16, vib: 10, gain: .42 },
    growlbass: { osc: [['saw', 0, .8], ['saw', .22, .75], ['saw', -.19, .6]], cut: 5.3, env: 1, d: 1.2, s: .4, a: .004, reso: 1.7, push: 1.8, r: .08, gain: .42 },
    acidbass: { osc: [['saw', 0, .95]], cut: 3.9, env: 3.6, d: .3, s: .06, a: .002, reso: 3.1, push: 1.7, r: .05, gain: .6 },
    rubberbass: { osc: [['pulse', 0, .8], ['pulse', -12, .45]], cut: 3.2, env: 2.4, d: .2, s: .12, a: .003, reso: 1, push: 1.2, r: .07, gain: .65 },
    filterpluck: { osc: [['saw', 0, .8], ['pulse', .05, .5]], cut: 3.2, env: 4, d: .32, s: 0, a: .002, reso: 1.5, push: 1, r: .25, gain: .45 },
    warmpoly: { osc: [['saw', 0, .75], ['saw', .09, .65], ['pulse', -12, .3]], cut: 5.3, env: 1.5, d: 1.6, s: .45, a: .09, reso: .7, push: .8, r: .6, gain: .36 },
    hollowbass: { osc: [['pulse', 0, .8], ['pulse', .11, .7], ['pulse', -12, .35]], cut: 4.9, env: 1.9, d: .45, s: .35, a: .003, reso: .9, push: 1, r: .08, gain: .5 },
    softlead: { osc: [['saw', 0, .6], ['pulse', -12, .5]], cut: 5.5, env: 1.6, d: .8, s: .5, a: .02, reso: .6, push: .8, r: .2, vib: 12, gain: .5 },
    dubstab: { osc: [['saw', 0, .8], ['saw', .08, .6], ['pulse', -12, .25]], cut: 4.9, env: 2.9, d: .38, s: .04, a: .003, reso: 1.7, push: 1.1, r: .22, gain: .42 },
    polybrass: { osc: [['saw', 0, .8], ['saw', -.08, .7]], cut: 5.1, env: 2.5, d: 1.1, s: .5, a: .035, reso: .7, push: .9, r: .28, gain: .38 },
    stringer: { osc: [['saw', 0, .6], ['saw', .13, .55], ['saw', -.12, .55]], cut: 6.6, env: .5, d: 2, s: .7, a: .22, reso: .4, push: .6, r: .8, gain: .42 },
};
const monoGive = x => { const a = Math.min(x*x, 90); return ((a + 105)*a + 945)/((15*a + 420)*a + 945); }; // (tanh(x)/x: what a stage passes of a small change when it is pushed to x)
const monoHalf = [.311051, -.08622, .035115, -.013235, .003719, -.00043]; // (a low-pass at half the rate, every second tap but the middle)
const monoSteps = name => function* (k, pitch, seconds, velBucket, rev, pack, glide)
{
    const v = monoVoices[name], [tone, bite, pushed] = k, sr = 2*musicRate, hold = Math.max(.03, seconds), n = Math.round((hold + v.r)*musicRate), holdSamples = Math.round(hold*musicRate), out = new Float32Array(n), random = waveRandom(name + pitch),
        phase = v.osc.map(() => random()), lean = v.osc.map(() => 0), vibrato = v.vib ? synthVibrato(pitch, v.vib) : null, push = v.push*4**(pushed - .5), line = new Float64Array(24), reso = v.reso, inc = [0, 0, 0],
        up = 1/(v.a*musicRate), off = Math.exp(-waveFall/(v.r*musicRate)), down = Math.exp(-waveFall/(v.d*musicRate)), loopBy = 2*Math.PI*28/sr, blockBy = 2*Math.PI*8/sr, restBy = 2*Math.PI*5/musicRate, off2 = glide ? Math.exp(-1/(glide.time*musicRate)) : 0;
    let s1 = 0, s2 = 0, s3 = 0, s4 = 0, low = 0, block = 0, e = 0, contour = 1, g = 0, slid = glide ? glide.from - pitch : 0, w = 0, rest = 0;
    for (let i = 0; i < n; ++i)
    {
        i >= holdSamples ? e *= off : e < 1 && (e = Math.min(1, e + up));
        contour = v.s + (contour - v.s)*down;
        if (i%16 == 0)
        {
            // (warm parts wander, some cents)
            const bend = (slid ? slid : 0)/12 + (vibrato ? vibrato(i)*1.44 : 0);
            for (let o = 0; o < v.osc.length; ++o)
                lean[o] += (random() - .5)*.0005 - lean[o]*.004, inc[o] = Math.min(.4, 220*2**((pitch + v.osc[o][1])/12 + bend + lean[o])/sr);
            const open = v.cut + 3*(tone - .5) + v.env*(.3 + 1.4*bite)*contour + (pitch + 21)/24;
            g = Math.tan(Math.min(1.1, Math.PI*10*2**Math.min(open, 10.6)/sr));
        }
        slid && (slid *= off2, Math.abs(slid) < .01 && (slid = 0));
        for (let j = 0; j < 2; ++j)
        {
            let x = 0;
            for (let o = 0; o < v.osc.length; ++o)
            {
                const [shape, , level] = v.osc[o], d = inc[o];
                let p = phase[o] + d;
                p >= 1 && (p -= 1);
                phase[o] = p;
                if (shape == 'saw')
                    x += (2*p - 1 - synthBlep(p, d))*level;
                else
                {
                    const q = p + .52 >= 1 ? p - .48 : p + .52;
                    x += ((p < .48 ? 1 : -1) + synthBlep(p, d) - synthBlep(q, d) + .04)*level;
                }
            }
            x *= push, block += (x - block)*blockBy, x -= block;
            // the ladder: for one sample at a time its stages are taken as straight, then all four and the way back are solved at once
            const t0 = monoGive(x - reso*(s4 - low)), t1 = monoGive(s1), t2 = monoGive(s2), t3 = monoGive(s3), t4 = monoGive(s4), d1 = 1/(1 + g*t1), d2 = 1/(1 + g*t2), d3 = 1/(1 + g*t3), d4 = 1/(1 + g*t4),
                a4 = d4*g*t3, a3 = d3*g*t2, a2 = d2*g*t1, a1 = d1*g*t0, rest = d4*s4 + a4*(d3*s3 + a3*d2*s2),
                y1 = (d1*s1 + a1*(x + reso*(low - rest)))/(1 + a1*reso*a2*a3*a4), y2 = d2*s2 + a2*y1, y3 = d3*s3 + a3*y2, y4 = d4*s4 + a4*y3;
            s1 = 2*y1 - s1, s2 = 2*y2 - s2, s3 = 2*y3 - s3, s4 = 2*y4 - s4, low += (y4 - low)*loopBy;
            line[w = (w + 1)%24] = y4;
        }
        let y = line[(w + 24 - 11)%24]*.5;
        for (let t = 0; t < 6; ++t)
            y += monoHalf[t]*(line[(w + 24 - 10 + 2*t)%24] + line[(w + 24 - 12 - 2*t)%24]);
        // (stages pushed harder to one side than the other leave the whole wave standing off the middle: brought back, from under 5 Hz, before the envelope)
        rest += (y - rest)*restBy;
        out[i] = (y - rest)*e*v.gain;
        if (i%synthYield == 0)
            yield;
    }
    for (let i = 0, fade = Math.min(n, 128); i < fade; ++i)
        out[n - 1 - i] *= i/fade;
    return out;
};

for (const name of Object.keys(waveVoices))
    instrumentTypes[name] = { hold: 1, knobNames: ['tone', 'soft', 'blend'], renderSteps: waveSteps(name) };
for (const name of Object.keys(monoVoices))
    instrumentTypes[name] = { hold: 1, glides: 1, glideSpan: 5, knobNames: ['tone', 'bite', 'push'], renderSteps: monoSteps(name) };
