'use strict';

///////////////////////////////////////////////////////////////////////////////
// effects.js - what makes a bake sound produced
//
// Passes over whole-song buffers (Float32Array), each in place. The filter and the pump
// are SP13KTRA's post pass (music.js), split up so each instrument has its own; the echo
// is its echo as a shared stereo send; the reverb and the master bus are new.
//
// Each effect is a generator (effectXSteps) that yields every effectSlice samples, so a
// bake can be spread over frames, and a plain function of the same name without Steps
// that runs it at once. The yields sit between chunks, never inside a sample loop: a
// yield there made the whole bake 40% slower.
// The loops themselves are plain functions (effectXRun, effectXBlock), given the state they
// carry on from: a generator resumed after a yield runs its slow code until its loop is
// entered again, a plain function its fast code from the first sample.
//
// Called from: bake.js musicBakeSteps.
///////////////////////////////////////////////////////////////////////////////

const effectSlice = 16384; // samples of work between yields

// is a stretch of a buffer all zero? (most of an instrument's buffer is silence: the
// passes below skip it, which halves a bake)
function effectSilent(buffer, from, to)
{
    for (let i = from; i < to; ++i)
        if (buffer[i])
            return false;
    return true;
}

// run a generator to its end
function effectRun(steps)
{
    while (!steps.next().done);
}

// the filter's cutoff in Hz, 0 to 1: exponential, 70 Hz to 18 kHz
const effectFilterHz = c => 70*(18000/70)**c;

// a lowpass (overnight 6: the trapezoidal state variable filter Andrew Simper published,
// stable however fast it moves; a Chamberlin filter before, which could not open past 3 kHz).
// cutoff: a curve, or segments. A curve is a function of the sample position (called with
// positions that only grow). Segments are [{start, end, from, to}], in samples, each a ramp.
// The cutoff is 0 to 1 (effectFilterHz); from .98 the dry sound crossfades in, and at 1 the
// output is the input. It is read every effectFilterGrid samples, at positions counted from the
// buffer's start (so a shorter buffer is the same sound), the coefficients a line between.
// peak: 0 to 1, how much it rings at its cutoff: none at 0 (a smooth slope, -3 dB there), +8 dB at 1. (Until overnight 19 every
// filter had all of it, and closing one made a sound harder, not softer: it is a sound's own choice now, instrument.peak)
const effectFilterGrid = 32, effectFilterDamp = peak => Math.SQRT2 + (.4 - Math.SQRT2)*peak;
function* effectFilterSteps(buffer, cutoff, peak = 0)
{
    const curve = typeof cutoff == 'function' ? cutoff : effectSegmentCurve(cutoff), k = effectFilterDamp(peak);
    // the coefficients at a position, into an object
    const read = (i, o) =>
    {
        const c = Math.min(1, Math.max(0, curve(i)));
        if (c == o.c)
            return o;
        const g = Math.tan(Math.PI*effectFilterHz(c)/musicRate);
        o.c = c;
        o.dry = c >= 1 ? 1 : c > .98 ? (c - .98)/.02 : 0;
        o.a1 = 1/(1 + g*(g + k)), o.a2 = g*o.a1, o.a3 = g*o.a2;
        return o;
    };
    const state = new Float64Array(2); // (the filter's two integrators)
    let p = {}, q = {}, have = false; // (p, q: the coefficients at a block's ends)
    for (let at = 0; at < buffer.length; at += effectSlice)
    {
        const stop = Math.min(buffer.length, at + effectSlice);
        // silence in and a filter at rest is silence out
        if (Math.abs(state[0]) + Math.abs(state[1]) < 1e-9 && effectSilent(buffer, at, stop))
        {
            state[0] = state[1] = 0, have = false;
            continue;
        }
        have || read(at, p), have = true;
        for (let b = at; b < stop; b += effectFilterGrid)
        {
            read(b + effectFilterGrid, q);
            const end = Math.min(stop, b + effectFilterGrid);
            if (p.dry == 1 && q.dry == 1)
            {
                // open: the input; the filter, at rest on it, will start from here
                state[0] = 0, state[1] = buffer[end - 1];
            }
            else
                effectFilterBlock(buffer, b, end, p, q, state);
            const t = p;
            p = q, q = t;
        }
        yield;
    }
}

// one block of the filter, its coefficients a line from p's to q's
function effectFilterBlock(buffer, from, end, p, q, state)
{
    const s1 = (q.a1 - p.a1)/effectFilterGrid, s2 = (q.a2 - p.a2)/effectFilterGrid, s3 = (q.a3 - p.a3)/effectFilterGrid, sd = (q.dry - p.dry)/effectFilterGrid;
    let a1 = p.a1, a2 = p.a2, a3 = p.a3, dry = p.dry, ic1 = state[0], ic2 = state[1];
    for (let i = from; i < end; ++i, a1 += s1, a2 += s2, a3 += s3, dry += sd)
    {
        const x = buffer[i], v3 = x - ic2, v1 = a1*ic1 + a2*v3, v2 = ic2 + a2*ic1 + a3*v3;
        ic1 = 2*v1 - ic1;
        ic2 = 2*v2 - ic2;
        buffer[i] = v2 + (x - v2)*dry;
    }
    state[0] = ic1, state[1] = ic2;
}

// segments ([{start, end, from, to}]) as a curve: held before the first and after the last
function effectSegmentCurve(segments)
{
    let j = 0;
    return i =>
    {
        while (j < segments.length - 1 && i >= segments[j].end)
            ++j;
        const s = segments[j];
        return s.from + (s.to - s.from)*Math.min(1, Math.max(0, (i - s.start)/(s.end - s.start)));
    };
}
const effectFilter = (...a) => effectRun(effectFilterSteps(...a));

// GRIT (overnight 6; instrument.grit 0..1, 0 off): soft saturation of one instrument, at its own
// level. What drives the curve (a tanh) is the sound against its own peak, followed (up at once,
// down over 150 ms), so a quiet part is as gritty as a loud one and no peak ever passes the
// peak it had; what comes out is brought back to the level that went in, by the two powers
// followed over 120 ms. The harmonics added are rolled off from 6 kHz. Causal, nothing measured
// over the song, so a preview is its song's.
function* effectGritSteps(buffer, grit)
{
    const drive = .4 + 5*grit, norm = 1/Math.tanh(drive), release = Math.exp(-1/(.15*musicRate)), follow = Math.exp(-1/(.12*musicRate)), roll = 1 - Math.exp(-2*Math.PI*6000/musicRate);
    const state = new Float64Array([0, 0, 0, 0, 1, 1]); // (the peak, the roll-off's low-pass, the two powers, the gain's ramp)
    for (let at = 0; at < buffer.length; at += effectSlice)
    {
        const stop = Math.min(buffer.length, at + effectSlice);
        if (state[0] < 1e-7 && effectSilent(buffer, at, stop))
        {
            state.fill(0, 0, 4).fill(1, 4);
            continue;
        }
        effectGritRun(buffer, at, stop, state, drive, norm, release, follow, roll);
        yield;
    }
}

function effectGritRun(buffer, start, stop, state, drive, norm, release, follow, roll)
{
    let [peak, low, pIn, pOut, from, to] = state;
    for (let i = start; i < stop; ++i)
    {
        const j = i & 31;
        if (!j)
            from = to, to = pOut > 1e-14 ? Math.min(1.5, Math.sqrt(pIn/pOut)) : 1;
        const x = buffer[i], a = Math.abs(x);
        peak = a > peak ? a : peak*release;
        const s = peak > 1e-9 ? peak*Math.tanh(drive*x/peak)*norm : x;
        low += roll*(s - x - low);
        const y = x + low;
        pIn = follow*pIn + (1 - follow)*x*x;
        pOut = follow*pOut + (1 - follow)*y*y;
        buffer[i] = y*(from + (to - from)*j/32);
    }
    state[0] = peak, state[1] = low, state[2] = pIn, state[3] = pOut, state[4] = from, state[5] = to;
}

// PHASER (overnight 6; instrument.phaser 0..1, 0 off): four allpass stages swept together between
// about 250 Hz and 2.2 kHz, mixed with the dry sound, so two notches travel through it, and brought
// back to the level that went in (the two powers followed over 200 ms). The sweep takes about
// period samples, fitted so whole sweeps fill the loop, and is counted from the loop's start.
function* effectPhaserSteps(buffer, amount, period, loopStart, loopEnd)
{
    const loop = Math.max(1, loopEnd - loopStart), w = 2*Math.PI*Math.max(1, Math.round(loop/period))/loop, depth = .9*amount,
        follow = Math.exp(-1/(.2*musicRate)), coefficient = i => { const g = Math.tan(Math.PI*740*3**Math.sin(w*(i - loopStart))/musicRate); return (g - 1)/(g + 1); };
    let s1 = 0, s2 = 0, s3 = 0, s4 = 0, pIn = 0, pOut = 0, a = 0, step = 0, from = 1, to = 1;
    for (let at = 0; at < buffer.length; at += effectSlice)
    {
        const stop = Math.min(buffer.length, at + effectSlice);
        if (Math.abs(s1) + Math.abs(s2) + Math.abs(s3) + Math.abs(s4) < 1e-9 && effectSilent(buffer, at, stop))
        {
            s1 = s2 = s3 = s4 = pIn = pOut = 0, from = to = 1;
            continue;
        }
        for (let i = at; i < stop; ++i)
        {
            const j = i & 31;
            if (!j)
            {
                a = coefficient(i), step = (coefficient(i + 32) - a)/32;
                from = to, to = pOut > 1e-14 ? Math.min(1.6, Math.max(.6, Math.sqrt(pIn/pOut))) : 1;
            }
            // (each stage: y = a*x + s, s = x - a*y)
            const c = a + step*j, x = buffer[i];
            let y = c*x + s1, z;
            s1 = x - c*y;
            z = c*y + s2, s2 = y - c*z;
            y = c*z + s3, s3 = z - c*y;
            z = c*y + s4, s4 = y - c*z;
            const mixed = x + depth*z;
            pIn = follow*pIn + (1 - follow)*x*x;
            pOut = follow*pOut + (1 - follow)*mixed*mixed;
            buffer[i] = mixed*(from + (to - from)*j/32);
        }
        yield;
    }
}

// the pump's gain at a sample: out over the last 10 ms before a beat, in over 50 ms after
// (a cut to zero at the beat clicks on anything still sounding there)
function effectPumpGain(i, beatSamples)
{
    const p = i%beatSamples;
    return Math.min(1, p/2205, (beatSamples - p)/441);
}

// duck a buffer on every beat; depth 1 is the whole pump, 0 none
function* effectPumpSteps(buffer, beatSamples, depth)
{
    for (let at = 0; at < buffer.length; at += effectSlice)
    {
        const stop = Math.min(buffer.length, at + effectSlice);
        if (effectSilent(buffer, at, stop))
            continue;
        effectPumpRun(buffer, at, stop, beatSamples, depth);
        yield;
    }
}
function effectPumpRun(buffer, from, stop, beatSamples, depth)
{
    for (let i = from; i < stop; ++i)
        buffer[i] *= 1 - depth + depth*effectPumpGain(i, beatSamples);
}
const effectPump = (...a) => effectRun(effectPumpSteps(...a));

// the echo: what was sent comes back `delay` samples later at `feedback`, again and
// again, each repeat crossing to the other side (a ping-pong; anything centred stays
// centred). The repeats are added to left and right. The send buffers are used as the
// echo's memory and are not the sends afterwards.
// pump: how far the repeats duck on the beat, as the instruments do
// mono: pass the same buffer as sendLeft and sendRight, and as left and right, and
// feedback lands once (the ping-pong has nowhere to go)
function* effectEchoSteps(sendLeft, sendRight, left, right, delay, feedback, beatSamples, pump, tone = 1)
{
    const mono = sendLeft == sendRight, warm = tone < .999;
    const lpA = warm ? Math.exp(-2*Math.PI*900*2**(tone*3.5)/musicRate) : 0, lpB = 1 - lpA;
    const hpA = warm ? Math.exp(-2*Math.PI*150/musicRate) : 0;
    const state = new Float64Array(6); // (each side's low-pass, high-pass and the high-pass's last input)
    for (let at = delay; at < left.length; at += effectSlice)
    {
        const stop = Math.min(left.length, at + effectSlice);
        if (mono)
            effectEchoMonoRun(sendLeft, left, at, stop, delay, feedback, beatSamples, pump, warm, lpA, lpB, hpA, state);
        else
            effectEchoStereoRun(sendLeft, sendRight, left, right, at, stop, delay, feedback, beatSamples, pump, warm, lpA, lpB, hpA, state);
        yield;
    }
}
function effectEchoMonoRun(send, out, from, stop, delay, feedback, beatSamples, pump, warm, lpA, lpB, hpA, state)
{
    let lp = state[0], hp = state[2], prev = state[4];
    for (let i = from; i < stop; ++i)
    {
        const g = pump ? feedback*(1 - pump + pump*effectPumpGain(i, beatSamples)) : feedback;
        let l = g*send[i - delay];
        if (warm)
        {
            lp = lpB*l + lpA*lp;
            hp = hpA*(hp + lp - prev);
            prev = lp;
            l = hp;
        }
        send[i] += l;
        out[i] += l;
    }
    state[0] = lp, state[2] = hp, state[4] = prev;
}
function effectEchoStereoRun(sendLeft, sendRight, left, right, from, stop, delay, feedback, beatSamples, pump, warm, lpA, lpB, hpA, state)
{
    // nothing sent and nothing ringing: nothing comes back
    if (!state[0] && !state[1] && !state[2] && !state[3] && effectSilent(sendLeft, from - delay, stop - delay) && effectSilent(sendRight, from - delay, stop - delay))
        return;
    let lpL = state[0], lpR = state[1], hpL = state[2], hpR = state[3], prevL = state[4], prevR = state[5];
    for (let i = from; i < stop; ++i)
    {
        const g = pump ? feedback*(1 - pump + pump*effectPumpGain(i, beatSamples)) : feedback;
        let l = g*sendRight[i - delay], r = g*sendLeft[i - delay];
        if (warm)
        {
            lpL = lpB*l + lpA*lpL; hpL = hpA*(hpL + lpL - prevL); prevL = lpL; l = hpL;
            lpR = lpB*r + lpA*lpR; hpR = hpA*(hpR + lpR - prevR); prevR = lpR; r = hpR;
        }
        sendLeft[i] += l;
        sendRight[i] += r;
        left[i] += l;
        right[i] += r;
    }
    state[0] = lpL, state[1] = lpR, state[2] = hpL, state[3] = hpR, state[4] = prevL, state[5] = prevR;
}
const effectEcho = (...a) => effectRun(effectEchoSteps(...a));

// THE MASTER BUS (overnight 4; its fourth revision,
// master.mixRev = 4, overnight 9; every song's since overnight 10, the older ones gone):
// needing no look at the whole song, so a preview is its song's opening sample for sample.
// In order:
//   1. one fixed gain (effectMasterGain, calibrated once for every style: no measurement);
//   2. drive (0..1): a soft knee rounding the peaks (linear up to 1 - drive, then rounding
//      off towards 1);
//   2b. the EQ (opts.eq: [low, lowMid, high] dB): a low shelf (100 Hz), a low-mid bell (280 Hz)
//       and a high shelf (6 kHz); and the bass made mono: the side (L-R) high-passed at 120 Hz,
//       24 dB an octave (a kick or a bass never wanders off the middle);
//   3. the glue compressor (glue 0..1, 0 off): a stereo-linked RMS detector, a soft knee, a
//      gentle ratio, attack about 20 ms, release about 250 ms; its makeup is the gain it
//      takes at the target level, fixed, so a typical song keeps its loudness; its detector
//      listens through a high-pass at 100 Hz (a kick's sub never pumps the whole mix);
//   4. the loudness trim (master.loudness, dB), after the compressor, so it moves the level
//      by exactly what it says;
//   4b. a soft clip after the trim, just under the ceiling: a short peak is rounded, not
//       limited (the limiter's hold ducked what followed it); the limiter stays, a guard;
//   5. the limiter: a 3 ms lookahead, a ceiling of -1 dBFS. Its gain at a sample is the mean
//      over the last L+1 positions of a held minimum, each of whose windows covers that
//      sample, so no sample passes the ceiling; the hold releases over about 80 ms.
// LOOPING (loop = {start, end}): both are stateful, so the loop is processed in its steady
// state (the detectors run over the loop first, discarded) and the limiter reads past the
// loop's end into its start; the intro's last 100 ms blend into the compressor's gain at
// the loop point. A looping bake's preview matches it up to that blend. The EQ's filters are
// causal (a preview is still its opening); a loop's are primed over its last half second, so
// its seam meets, and the intro's last 10 ms ease into that state (inside the same 100 ms).
// The buffers are processed in place (mono: the same buffer twice). Returns the fixed gain.
const effectMasterGain = 1.3, effectLimitCeiling = .891; // (calibrated: every style's median active-span level at the starting commit's, -16.97 dBFS over seeds 1001-1040; 1.5 measured -16.09, 1.36 -16.59 (40 seeds), 1.3 -16.73 against -16.97 (seeds 1001-1010): stopped there)
const effectEqBands = [100, 280, 6000], effectMonoBelow = 120, effectGlueListen = 100, effectClipKnee = .8;
function* effectMasterSteps(left, right, drive = 0, glue = 0, loudness = 0, loop = null, opts = null)
{
    const n = left.length, mono = left == right, R = musicRate, gain = effectMasterGain,
        knee = drive > 0 ? Math.min(.9, Math.max(.5, 1 - drive)) : 0,
        looping = !!loop && loop.end > loop.start && loop.end <= n, start = looping ? loop.start : 0, end = looping ? loop.end : n;

    // 1, 2: the fixed gain, the drive
    for (let at = 0; at < n; at += effectSlice)
    {
        const stop = Math.min(n, at + effectSlice);
        effectDriveRun(left, at, stop, gain, knee);
        mono || effectDriveRun(right, at, stop, gain, knee);
        yield;
    }

    // 2b: the EQ, the mono bass
    {
        const eq = opts && opts.eq || [0, 0, 0], make = () => effectEqState(eq, !mono), run = function* (s, from, to, write)
        {
            for (let at = from; at < to; at += effectSlice)
            {
                effectEqRun(s, left, mono ? null : right, at, Math.min(to, at + effectSlice), write);
                yield;
            }
        };
        if (!looping)
            yield* run(make(), 0, n, true);
        else
        {
            // (overnight 10: the intro's state at the loop's top differs from the loop end's, which the loop is
            // run from so it meets itself: on the first pass that was a step. The intro's own filters run one
            // sample on, onto the loop's top, unwritten; the difference from what the loop starts on is eased
            // into the intro's last 10 ms, so the intro meets the loop and the loop still meets itself)
            const intro = make();
            start && (yield* run(intro, 0, start, true));
            const one = [Float32Array.of(left[start]), mono ? null : Float32Array.of(right[start])];
            start && effectEqRun({ ...intro, mid: intro.mid.slice(), sideEq: intro.sideEq.slice(), sideHp: intro.sideHp.slice() }, one[0], one[1], 0, 1, true);
            const warm = make();
            yield* run(warm, Math.max(start, end - Math.round(.5*R)), end, false);
            yield* run(warm, start, n, true);
            const ease = Math.min(start, Math.round(.01*R));
            for (const [ch, k] of mono ? [[left, 0]] : [[left, 0], [right, 1]])
            {
                const step = ch[start] - one[k][0];
                for (let j = 1; j <= ease; ++j)
                    ch[start - j] += step*(.5 + .5*Math.cos(Math.PI*j/(ease + 1)));
            }
        }
    }

    // 3, 4: the compressor and the trim
    const trim = 10**(loudness/20);
    if (glue > 0)
    {
        const target = -17, threshold = target + 4 - 6*glue, ratio = 1.5 + 1.5*glue, width = 6,
            curve = db => db < threshold - width/2 ? 0 : db > threshold + width/2 ? (db - threshold)*(1 - 1/ratio) :
                (1 - 1/ratio)*(db - threshold + width/2)**2/(2*width),
            makeup = curve(target),
            detect = Math.exp(-1/(.005*R)), attack = Math.exp(-1/(.02*R)), release = Math.exp(-1/(.25*R));
        // (effectGlueRun) a sample through the detector: the state {power, reduction in dB, the gain ramp}.
        // The power follows every sample; the gain is worked out every 16 samples (at positions
        // counted from the song's top, so a preview's are its song's) and ramps linearly to it
        // over the next 16: the log and the power once a block, not once a sample (the bus took
        // a third of a long song's bake)
        const block = effectGlueBlock, attackB = attack**block, releaseB = release**block;
        const listen = effectBiquad('hp', effectGlueListen, .7071);
        const glueState = s => ({ ...s, left, right: mono ? null : right, curve, makeup, detect, attackB, releaseB, trim, listen, l1: 0, l2: 0, r1: 0, r2: 0 });
        const apply = function* (s, from, to, keep)
        {
            const write = keep ? to - keep.length : to; // (from here the gains are kept: applied after, blended)
            for (let at = from; at < to; at += effectSlice)
            {
                const stop = Math.min(to, at + effectSlice);
                effectGlueRun(s, at, Math.min(stop, write), 1, null, 0);
                effectGlueRun(s, Math.max(at, write), stop, 0, keep, write);
                yield;
            }
        };
        const g0 = 10**(makeup/20), s = glueState({ power: 0, reduction: 0, from: g0, to: g0 });
        if (!looping)
            yield* apply(s, 0, n);
        else
        {
            const blend = Math.min(start, Math.round(.1*R)), tailGains = new Float32Array(blend);
            yield* apply(s, 0, start, blend ? tailGains : null);
            // the loop's steady state: twice over the loop, nothing written
            const w = { ...s };
            for (let pass = 0; pass < 2; ++pass)
                for (let at = start; at < end; at += effectSlice)
                {
                    effectGlueRun(w, at, Math.min(end, at + effectSlice), 0, null, 0);
                    yield;
                }
            const first = { ...w }, atLoop = effectGlueRun(first, start, start + 1, 0, null, 0); // the gain the loop starts on
            yield* apply(w, start, end);
            for (let k = 0; k < blend; ++k)
            {
                const i = start - blend + k, f = .5 - .5*Math.cos(Math.PI*(k + 1)/(blend + 1)), g = tailGains[k]*(1 - f) + atLoop*f;
                left[i] *= g*trim;
                mono || (right[i] *= g*trim);
            }
            for (let i = end; i < n; ++i) // (past a loop's end: nothing plays it; kept level)
            {
                left[i] *= trim;
                mono || (right[i] *= trim);
            }
        }
    }
    else if (trim != 1)
        for (let at = 0; at < n; at += effectSlice)
        {
            for (let i = at, stop = Math.min(n, at + effectSlice); i < stop; ++i)
            {
                left[i] *= trim;
                mono || (right[i] *= trim);
            }
            yield;
        }

    // 4b: the soft clip
    for (let at = 0; at < n; at += effectSlice)
    {
        const stop = Math.min(n, at + effectSlice);
        effectClipRun(left, at, stop, effectLimitCeiling);
        mono || effectClipRun(right, at, stop, effectLimitCeiling);
        yield;
    }

    // 5: the limiter
    const L =Math.max(1, Math.round(.003*R)), ceiling = effectLimitCeiling, hold = Math.exp(-1/(.08*R)),
        need = i => { const a = mono ? Math.abs(left[i]) : Math.max(Math.abs(left[i]), Math.abs(right[i])); return a > ceiling ? ceiling/a : 1; };
    // what the loop's top needs, before anything is limited (read when the loop's end looks ahead)
    const wrap = new Float32Array(L + 1).fill(1);
    if (looping)
        for (let k = 0; k <= L && start + k < end; ++k)
            wrap[k] = need(start + k);
    const needAt = p => p < end ? need(p) : looping ? wrap[p - end] : 1;
    // a stream: fed the need at each position, it gives the gain for the position L behind
    const limiter = () => ({ L, hold, dq: new Float64Array(L + 2), di: new Float64Array(L + 2), ring: new Float64Array(L + 1).fill(1), head: 0, tail: 0, fed: 0, held: 1, sum: L + 1, slot: 0, gains: new Float64Array(effectLimitBlock), needs: new Float64Array(effectLimitBlock) });
    // the needs of count positions from p, fed
    const feedAt = (feed, p, count) =>
    {
        if (p + count <= end)
            effectLimitNeeds(feed.needs, left, mono ? null : right, p, count, ceiling);
        else
            for (let j = 0; j < count; ++j)
                feed.needs[j] = needAt(p + j);
        effectLimitFeed(feed, count);
    };
    const limit = function* (feed, from, to)
    {
        for (let at = from; at < to; at += effectSlice)
        {
            for (let b = at, stop = Math.min(to, at + effectSlice); b < stop; b += effectLimitBlock)
            {
                const count = Math.min(stop, b + effectLimitBlock) - b;
                feedAt(feed, b + L, count);
                effectLimitApply(feed, left, mono ? null : right, b, count);
            }
            yield;
        }
    };
    const primed = (from, to) => { const f = limiter(); for (let p = from; p < to; p += effectLimitBlock) feedAt(f, p, Math.min(to, p + effectLimitBlock) - p); return f; };
    if (!looping)
        yield* limit(primed(0, L), 0, n);
    else
    {
        start && (yield* limit(primed(0, L), 0, start));
        // the loop's state: primed over its last half second and into its top
        const warm = limiter(), from = Math.max(start, end - Math.round(.5*R));
        for (let p = from; p < end + L; p += effectLimitBlock)
            feedAt(warm, p, Math.min(end + L, p + effectLimitBlock) - p);
        // (fed to end + L - 1: the next gain is for position end - 1 + 1 = the loop's top)
        // re-aim: the stream gives the gain for the position L behind the last fed, so the
        // first gain of the loop comes from feeding position start + L
        yield* limit(warm, start, end);
        for (let i = end; i < n; ++i) // (past a loop's end: nothing plays it, but never over)
        {
            const g = need(i);
            left[i] *= g;
            mono || (right[i] *= g);
        }
    }
    return gain;
}

// the fixed gain and the drive's soft knee; what is not finite is silence
function effectDriveRun(buffer, from, stop, gain, knee)
{
    for (let i = from; i < stop; ++i)
    {
        const v = buffer[i];
        let x = isFinite(v) ? v*gain : 0;
        if (knee)
        {
            const a = Math.abs(x);
            a <= knee || (x = Math.sign(x)*(knee + (1 - knee)*Math.tanh((a - knee)/(1 - knee))));
        }
        buffer[i] = x;
    }
}

// the glue compressor over a stretch: the gains written into the mix (write), or kept (keep, its
// first at keepFrom), or neither. Returns the last sample's gain
const effectGlueBlock = 16;
function effectGlueRun(s, from, stop, write, keep, keepFrom)
{
    const { left, right, curve, makeup, detect, attackB, releaseB, trim, listen } = s, block = effectGlueBlock;
    let { power, reduction, l1, l2, r1, r2 } = s, ramp = s.from, to = s.to, g = 0;
    for (let i = from; i < stop; ++i)
    {
        const l = left[i], r = right ? right[i] : 0;
        // (the detector hears above the bass; a direct-form-2 transposed high-pass)
        const { b0, b1, b2, a1, a2 } = listen, hl = b0*l + l1, hr = b0*r + r1;
        l1 = b1*l - a1*hl + l2, l2 = b2*l - a2*hl;
        r1 = b1*r - a1*hr + r2, r2 = b2*r - a2*hr;
        const p = right ? (hl*hl + hr*hr)/2 : hl*hl;
        power = detect*power + (1 - detect)*p;
        const j = i % block;
        if (!j)
        {
            const want = curve(10*Math.log10(power + 1e-12)), a = want > reduction ? attackB : releaseB;
            reduction = a*reduction + (1 - a)*want;
            ramp = to, to = 10**((makeup - reduction)/20);
        }
        g = ramp + (to - ramp)*(j + 1)/block;
        if (write)
        {
            left[i] = l*(g*trim);
            right && (right[i] = r*(g*trim));
        }
        else if (keep)
            keep[i - keepFrom] = g;
    }
    s.power = power, s.reduction = reduction, s.from = ramp, s.to = to;
    s.l1 = l1, s.l2 = l2, s.r1 = r1, s.r2 = r2;
    return g;
}

// a biquad's coefficients (RBJ's cookbook), normalized: 'hp' (q), 'low'/'high' shelf (db, slope 1),
// 'bell' (db, q)
function effectBiquad(kind, hz, q, db = 0)
{
    const w = 2*Math.PI*hz/musicRate, c = Math.cos(w), sn = Math.sin(w), A = 10**(db/40);
    let b0, b1, b2, a0, a1, a2;
    if (kind == 'hp')
    {
        const al = sn/(2*q);
        b0 = (1 + c)/2, b1 = -(1 + c), b2 = (1 + c)/2, a0 = 1 + al, a1 = -2*c, a2 = 1 - al;
    }
    else if (kind == 'bell')
    {
        const al = sn/(2*q);
        b0 = 1 + al*A, b1 = -2*c, b2 = 1 - al*A, a0 = 1 + al/A, a1 = -2*c, a2 = 1 - al/A;
    }
    else
    {
        const al = sn/2*Math.SQRT2, s = 2*Math.sqrt(A)*al, k = kind == 'low' ? 1 : -1;
        b0 = A*((A + 1) - k*(A - 1)*c + s), b1 = 2*k*A*((A - 1) - k*(A + 1)*c), b2 = A*((A + 1) - k*(A - 1)*c - s);
        a0 = (A + 1) + k*(A - 1)*c + s, a1 = -2*k*((A - 1) + k*(A + 1)*c), a2 = (A + 1) + k*(A - 1)*c - s;
    }
    return { b0: b0/a0, b1: b1/a0, b2: b2/a0, a1: a1/a0, a2: a2/a0 };
}
// the master's EQ and mono bass: its filters and their states. The EQ's bands at 0 dB are left out
function effectEqState(eq, stereo)
{
    const bands = [['low', effectEqBands[0], 0, eq[0]], ['bell', effectEqBands[1], 1.2, eq[1]], ['high', effectEqBands[2], 0, eq[2]]]
        .filter(b => b[3]).map(b => effectBiquad(...b));
    // (a 4th-order Butterworth: two sections, q .541 and 1.307)
    const side = stereo ? [effectBiquad('hp', effectMonoBelow, .5412), effectBiquad('hp', effectMonoBelow, 1.3066)] : [];
    return { bands, side, mid: new Float64Array(2*bands.length), sideEq: new Float64Array(2*bands.length), sideHp: new Float64Array(4) };
}
function effectBiquadRun(f, z, k, x)
{
    const y = f.b0*x + z[k];
    z[k] = f.b1*x - f.a1*y + z[k + 1], z[k + 1] = f.b2*x - f.a2*y;
    return y;
}
// a stretch through the EQ and the mono bass (in mid/side: the same EQ on both is the EQ on
// each side); written, or only the states moved
function effectEqRun(s, left, right, from, stop, write)
{
    const { bands, side, mid, sideEq, sideHp } = s, nb = bands.length;
    for (let i = from; i < stop; ++i)
    {
        let m = right ? (left[i] + right[i])/2 : left[i], d = right ? (left[i] - right[i])/2 : 0;
        for (let b = 0; b < nb; ++b)
            m = effectBiquadRun(bands[b], mid, 2*b, m);
        if (right)
        {
            d = effectBiquadRun(side[0], sideHp, 0, d), d = effectBiquadRun(side[1], sideHp, 2, d);
            for (let b = 0; b < nb; ++b)
                d = effectBiquadRun(bands[b], sideEq, 2*b, d);
        }
        if (write)
        {
            left[i] = m + d;
            right && (right[i] = m - d);
        }
    }
}
// the master's soft clip: below knee*ceiling untouched, above it rounded toward the ceiling, never past it
function effectClipRun(buffer, from, stop, ceiling)
{
    const k = effectClipKnee*ceiling, span = ceiling - k;
    for (let i = from; i < stop; ++i)
    {
        const v = buffer[i], a = Math.abs(v);
        a > k && (buffer[i] = Math.sign(v)*(k + span*Math.tanh((a - k)/span)));
    }
}

// the limiter, a block at a time: what each position needs (1, no limiting, or less)
const effectLimitBlock = 256;
function effectLimitNeeds(needs, left, right, from, count, ceiling)
{
    for (let j = 0; j < count; ++j)
    {
        let a = Math.abs(left[from + j]);
        if (right)
        {
            const r = Math.abs(right[from + j]);
            r > a && (a = r);
        }
        needs[j] = a > ceiling ? ceiling/a : 1;
    }
}
// the stream fed a block's needs, its gains into s.gains.
// (a need of 1, no limiting, is never a window's least: only needs under 1 are kept, and
// an empty window's least is 1; with nothing kept, nothing held and the ring all 1, the
// gain is 1 at once: the usual case, most of a song)
function effectLimitFeed(s, count)
{
    const { L, hold, dq, di, ring, gains, needs } = s, size = L + 2;
    let { head, tail, fed, held, sum, slot } = s;
    for (let k = 0; k < count; ++k)
    {
        const x = needs[k];
        if (x < 1)
        {
            while (tail > head && dq[(tail - 1)%size] >= x)
                --tail;
            dq[tail%size] = x, di[tail%size] = fed, ++tail;
        }
        const i = fed++ - L;
        while (tail > head && di[head%size] < i)
            ++head;
        if (i < 0 || (tail == head && held == 1 && sum == L + 1))
        {
            gains[k] = 1;
            continue;
        }
        const m = tail > head ? dq[head%size] : 1, v = held + (1 - held)*(1 - hold);
        held = m < v ? m : v;
        sum += held - ring[slot];
        ring[slot] = held;
        ++slot > L && (slot = 0);
        gains[k] = sum/(L + 1);
    }
    s.head = head, s.tail = tail, s.fed = fed, s.held = held, s.sum = sum, s.slot = slot;
}
function effectLimitApply(s, left, right, from, count)
{
    const { gains } = s;
    for (let j = 0; j < count; ++j)
        left[from + j] *= gains[j];
    if (right)
        for (let j = 0; j < count; ++j)
            right[from + j] *= gains[j];
}

// THE PLATE (Pass 3, optional: master.reverbMode = 'plate'): the plate reverb topology Jon
// Dattorro published ("Effect Design, Part 1", J. Audio Eng. Soc., 1997), implemented here
// independently. The input is band-limited and smeared by four allpasses, then circulates in
// a figure-eight "tank" of two branches (a modulated allpass, a delay, a damping lowpass and
// the decay, an allpass, a delay), each feeding the other; left and right are read from
// seven taps across the tank. The delays are the paper's (at 29761 Hz), scaled to our rate.
// LOOP-SAFE MODULATION: the tank's two allpasses wander (an LFO), which smooths the metallic
// ring of a static tank. The LFO makes a whole number of cycles per loop and is phased from
// the loop point, so the reverb at the loop point after the song's end is exactly the reverb
// at the loop point the first time round: the folded tail (bake.js THE LOOP) continues it
// seamlessly, and a preview and its whole song (the same loopStart and end) agree.
// size: 0 to 1 (the tank's decay .25 to .55: about 1.5 to 4 s to -60 dB, inside the bake's tail),
// damp: 0 to 1 (how fast the highs die)
const effectPlateScale = musicRate/29761,
    effectPlateDiffusers = [[142, .75], [107, .75], [379, .625], [277, .625]],
    // (each side reads mostly the other branch: [line, samples ago at 29761 Hz, sign])
    effectPlateTaps = { left: [[3, 266, 1], [3, 2974, 1], [4, 1913, -1], [5, 1996, 1], [0, 1990, -1], [1, 187, -1], [2, 1066, -1]],
        right: [[0, 353, 1], [0, 3627, 1], [1, 1228, -1], [2, 2673, 1], [3, 2111, -1], [4, 335, -1], [5, 121, -1]] };
// (overnight 6: worked a chunk at a time, every line of the tank being longer than a chunk: the
// same samples as one at a time, several times quicker)
const effectPlateChunk = 256;
function* effectPlateSteps(sendLeft, sendRight, left, right, size, damp, loopStart = 0, end = left.length)
{
    const mono = left == right, s = n => Math.round(n*effectPlateScale), line = n => ({ buffer: new Float32Array(n + 1), at: 0 }),
        decay = .25 + .3*size, damping = .12 + .6*damp, bandwidth = .72, excursion = 16*effectPlateScale,
        diffusers = effectPlateDiffusers.map(([n, g]) => ({ ...line(s(n)), g })),
        // the tank: [modulated allpass, delay, allpass, delay] for each branch
        mod = [line(s(672) + Math.ceil(excursion) + 2), line(s(908) + Math.ceil(excursion) + 2)],
        modLength = [s(672), s(908)],
        delays = [line(s(4453)), line(s(3720)), line(s(4217)), line(s(3163))],
        ap = [line(s(1800)), line(s(2656))], apGain = Math.min(.5, Math.max(.25, decay + .15)),
        // the taps read the branch-1 delay (0), allpass (1), delay (2), branch-2 delay (3), allpass (4), delay (5)
        lines = [delays[0], ap[0], delays[1], delays[2], ap[1], delays[3]],
        sides = [[left, effectPlateTaps.left], [right, effectPlateTaps.right]].slice(0, mono ? 1 : 2)
            .map(([out, taps]) => [out, taps.map(([t, ago, sign]) => [lines[t], s(ago), sign*.6])]),
        // the LFO: a whole number of cycles in the loop, about one a second
        loop = Math.max(1, end - loopStart), cycles = Math.max(1, Math.round(loop/musicRate)), w = 2*Math.PI*cycles/loop,
        x = new Float64Array(effectPlateChunk), back = [new Float64Array(effectPlateChunk), new Float64Array(effectPlateChunk)], feed = new Float64Array(effectPlateChunk),
        damped = [0, 0];
    let band = 0, lastBack = 0; // (lastBack: the second branch's last output, feeding the first)

    for (let at = 0; at < left.length; at += effectSlice/4)
    {
        const stop = Math.min(left.length, at + effectSlice/4);
        for (let c = at; c < stop; c += effectPlateChunk)
        {
            const count = Math.min(stop, c + effectPlateChunk) - c;
            // the input, band-limited and diffused
            for (let j = 0; j < count; ++j)
                x[j] = band += bandwidth*((sendLeft[c + j] + (mono ? 0 : sendRight[c + j]))*.5 - band);
            for (const d of diffusers)
            {
                const { buffer, g } = d, n = buffer.length;
                let p = d.at;
                for (let j = 0; j < count; ++j)
                {
                    const o = buffer[p], v = x[j] + g*o;
                    buffer[p] = v;
                    ++p == n && (p = 0);
                    x[j] = o - g*v;
                }
                d.at = p;
            }

            for (let b = 0; b < 2; ++b)
            {
                // what the other branch feeds in: the second's output a sample before, the first's now
                if (b)
                    feed.set(back[0]);
                else
                {
                    const { buffer, at: q } = delays[3], n = buffer.length;
                    for (let j = 0; j < count; ++j)
                        feed[j] = j ? buffer[(q + j)%n] : lastBack;
                }
                const M = mod[b].buffer, nM = M.length, A = ap[b].buffer, nA = A.length, D1 = delays[2*b].buffer, n1 = D1.length, D2 = delays[2*b + 1].buffer, n2 = D2.length, out = back[b],
                    turn = b*Math.PI/2, base = modLength[b];
                let pM = mod[b].at, pA = ap[b].at, p1 = delays[2*b].at, p2 = delays[2*b + 1].at, low = damped[b], delay = 0, step = 0;
                for (let j = 0; j < count; ++j)
                {
                    // the modulated allpass (coefficient -.7): its delay wanders by `excursion`
                    // (read every 32 samples, a line between)
                    if ((j & 31) == 0)
                    {
                        delay = base + excursion*(1 + Math.sin(w*(c + j - loopStart) + turn))/2;
                        step = (base + excursion*(1 + Math.sin(w*(c + j + 32 - loopStart) + turn))/2 - delay)/32;
                    }
                    const far = delay + step*(j & 31), whole = Math.floor(far), frac = far - whole;
                    let q = pM - whole;
                    q < 0 && (q += nM);
                    const d = M[q]*(1 - frac) + M[q ? q - 1 : nM - 1]*frac, win = x[j] + decay*feed[j] - .7*d;
                    M[pM] = win;
                    ++pM == nM && (pM = 0);
                    // the delay, the damping and the decay, the second allpass, the last delay
                    const next1 = p1 + 1 == n1 ? 0 : p1 + 1, z = D1[next1];
                    D1[p1] = d + .7*win;
                    p1 = next1;
                    low += (1 - damping)*(z - low);
                    const o = A[pA], v = low*decay - apGain*o;
                    A[pA] = v;
                    ++pA == nA && (pA = 0);
                    const next2 = p2 + 1 == n2 ? 0 : p2 + 1;
                    out[j] = D2[next2];
                    D2[p2] = o + apGain*v;
                    p2 = next2;
                }
                mod[b].at = pM, ap[b].at = pA, delays[2*b].at = p1, delays[2*b + 1].at = p2, damped[b] = low;
            }
            lastBack = back[1][count - 1];

            // the taps, each over the chunk
            for (const [out, taps] of sides)
                for (const [l, ago, gain] of taps)
                {
                    const buffer = l.buffer, n = buffer.length;
                    let p = l.at - count + 1 - ago;
                    p < 0 && (p += n);
                    for (let j = 0; j < count; ++j)
                    {
                        out[c + j] += buffer[p]*gain;
                        ++p == n && (p = 0);
                    }
                }
        }
        yield;
    }
}

// the reverb: Freeverb's design (Jezar at Dreampoint, public domain), eight damped comb
// filters into four allpasses a side, the right side's delays 23 samples longer so a
// centred sound spreads wide. Both sends are summed into one input, as Freeverb does; the
// wet sound alone is added to left and right. Mono: pass the same buffer as left and
// right, and the left side alone runs.
// size: 0 to 1, how long it rings (comb feedback .7 to .98)
// damp: 0 to 1, how fast the highs die away
const effectReverbCombs = [1116,1188,1277,1356,1422,1491,1557,1617], effectReverbAllpasses = [556,441,341,225];
function* effectReverbSteps(sendLeft, sendRight, left, right, size, damp)
{
    const feedback = .7 + .28*size, d1 = .4*damp, d2 = 1 - d1, mono = left == right,
        slice = effectSlice/4, // (24 filters a sample: a quarter of the usual slice is still more work)
        input = new Float32Array(slice), sum = new Float32Array(slice),
        sides = (mono ? [0] : [0, 23]).map(spread => ({
            out: spread ? right : left,
            combs: effectReverbCombs.map(n => ({ buffer: new Float32Array(n + spread), at: 0, store: 0 })),
            allpasses: effectReverbAllpasses.map(n => ({ buffer: new Float32Array(n + spread), at: 0 })) }));

    // a chunk at a time, each filter over the whole chunk in turn (one filter's loop is
    // far quicker than every filter for every sample)
    for (let at = 0; at < left.length; at += slice)
    {
        const count = Math.min(left.length, at + slice) - at;
        effectReverbInput(input, sendLeft, mono ? null : sendRight, at, count);

        for (const { out, combs, allpasses } of sides)
        {
            sum.fill(0);
            for (let c = 0; c < combs.length; c += 4)
                effectReverbFour(combs[c], combs[c + 1], combs[c + 2], combs[c + 3], input, sum, count, feedback, d1, d2);
            for (const a of allpasses)
                effectReverbAllpass(a, sum, count);
            effectAddRun(out, at, sum, count);
        }
        yield;
    }
}
function effectReverbInput(input, sendLeft, sendRight, at, count)
{
    if (sendRight)
        for (let i = 0; i < count; ++i)
            input[i] = (sendLeft[at + i] + sendRight[at + i])*.015;
    else
        for (let i = 0; i < count; ++i)
            input[i] = (sendLeft[at + i] + 0)*.015;
}
function effectAddRun(out, at, sum, count)
{
    for (let i = 0; i < count; ++i)
        out[at + i] += sum[i];
}
// four combs abreast (a comb's own loop waits on its store from sample to sample: four
// interleaved wait together), between the places one of them wraps. The sum is rounded to a
// float after each, as adding them in turn rounds it
function effectReverbFour(A, B, C, D, input, sum, count, feedback, d1, d2)
{
    const a = A.buffer, b = B.buffer, c = C.buffer, d = D.buffer;
    let pA = A.at, pB = B.at, pC = C.at, pD = D.at, sA = A.store, sB = B.store, sC = C.store, sD = D.store;
    for (let i = 0; i < count;)
    {
        const stop = Math.min(count, i + Math.min(a.length - pA, b.length - pB, c.length - pC, d.length - pD));
        for (; i < stop; ++i)
        {
            const x = input[i], yA = a[pA], yB = b[pB], yC = c[pC], yD = d[pD];
            sA = yA*d2 + sA*d1;
            sB = yB*d2 + sB*d1;
            sC = yC*d2 + sC*d1;
            sD = yD*d2 + sD*d1;
            a[pA++] = x + sA*feedback;
            b[pB++] = x + sB*feedback;
            c[pC++] = x + sC*feedback;
            d[pD++] = x + sD*feedback;
            sum[i] = Math.fround(Math.fround(Math.fround(sum[i] + yA) + yB) + yC) + yD;
        }
        pA == a.length && (pA = 0);
        pB == b.length && (pB = 0);
        pC == c.length && (pC = 0);
        pD == d.length && (pD = 0);
    }
    A.at = pA, B.at = pB, C.at = pC, D.at = pD;
    A.store = sA, B.store = sB, C.store = sC, D.store = sD;
}
function effectReverbAllpass(a, sum, count)
{
    const buffer = a.buffer, n = buffer.length;
    let p = a.at;
    for (let i = 0; i < count;)
    {
        const stop = Math.min(count, i + n - p);
        for (; i < stop; ++i, ++p)
        {
            const y = buffer[p], x = sum[i];
            buffer[p] = x + y*.5;
            sum[i] = y - x;
        }
        p == n && (p = 0);
    }
    a.at = p;
}
const effectReverb = (...a) => effectRun(effectReverbSteps(...a));

// A CAUSAL STAGE ROUND THE LOOP: a stage over the whole mix that remembers (the tone, the dust), run so a
// loop meets itself. loop: {start, end} for a looping bake, else null and the stage runs from the top. The
// loop starts in the state its own last `warm` samples leave (run first, on a copy), not in silence's or
// the intro's; the step that makes where the intro meets it is eased into the intro's last 10 ms, as the
// master's EQ does (effectMasterSteps).
// make(): a fresh state; run(state, left, right, from, stop): a stretch in place, right null in mono;
// join(state, intro): what the loop's state takes from the intro's (where the dust's holds fall)
function* effectRoundSteps(left, right, loop, warm, make, run, join)
{
    const mono = left == right, n = left.length, start = loop ? loop.start : 0, all = function* (state, from, to)
    {
        for (let at = from; at < to; at += effectSlice)
        {
            run(state, left, mono ? null : right, at, Math.min(to, at + effectSlice));
            yield;
        }
    };
    const state = make();
    if (!loop || loop.end <= start)
        return yield* all(state, 0, n);
    const from = Math.max(start, loop.end - warm), endLeft = left.slice(from, loop.end), endRight = mono ? null : right.slice(from, loop.end), round = make();
    for (let at = 0; at < endLeft.length; at += effectSlice)
    {
        run(round, endLeft, endRight, at, Math.min(endLeft.length, at + effectSlice));
        yield;
    }
    yield* all(state, 0, start);
    join && join(round, state);
    // (the intro's own state run one sample on, onto the loop's top: what the intro was heading for)
    const nextLeft = left.slice(start, start + 1), nextRight = mono ? null : right.slice(start, start + 1), ease = Math.min(start, Math.round(.01*musicRate));
    start && run(state, nextLeft, nextRight, 0, 1);
    yield* all(round, start, n);
    for (const [b, next] of mono ? [[left, nextLeft]] : [[left, nextLeft], [right, nextRight]])
        for (let j = 1, step = b[start] - next[0]; j <= ease; ++j)
            b[start - j] += step*(.5 + .5*Math.cos(Math.PI*j/(ease + 1)));
}

// the master tone: a gentle lowpass over the whole mix, for a dull, warm, worn sound.
// tone 1 is open (skipped), 0 about 1.2 kHz. Mono: pass the same buffer twice. loop: a looping bake's (effectRoundSteps)
function* effectToneSteps(left, right, tone, loop = null)
{
    if (tone >= .999)
        return;
    const a = Math.exp(-2*Math.PI*1200*2**(tone*4)/musicRate);
    yield* effectRoundSteps(left, right, loop, Math.round(.1*musicRate), () => ({ l: 0, r: 0 }), (s, l, r, from, stop) =>
    {
        s.l = effectToneRun(l, from, stop, a, s.l);
        r && (s.r = effectToneRun(r, from, stop, a, s.r));
    });
}

function effectToneRun(buffer, from, stop, a, y)
{
    const b = 1 - a;
    for (let i = from; i < stop; ++i)
        buffer[i] = y = b*buffer[i] + a*y;
    return y;
}

// THE GATED REVERB (overnight 3; instrument.gate 0..1, 0 off): the 80s snare. A dense room
// (four damped combs, two allpasses: Schroeder's network) on one instrument alone, so the
// pads and lead are not chopped, opened by each of its hits and shut hard after a hold of
// .22 to .42 s (closing over 15 ms). Causal, on the instrument's own note onsets.
// work: the instrument's dry sound (changed in place); onsets: its notes' times, sorted
function* effectGateSteps(work, onsets, gate)
{
    if (!(gate > 0) || !onsets.length)
        return;
    const combs = [1116, 1188, 1277, 1356].map(n => ({ line: new Float32Array(n), at: 0, low: 0 }));
    const passes = [556, 441].map(n => ({ line: new Float32Array(n), at: 0 }));
    const hold = Math.round((.22 + .2*gate)*musicRate), close = Math.round(.015*musicRate), wet = .55 + .35*gate;
    const state = { next: 0, since: Infinity };
    for (let at = 0; at < work.length; at += effectSlice)
    {
        effectGateRun(work, at, Math.min(work.length, at + effectSlice), onsets, state, combs, passes, hold, close, wet);
        yield;
    }
}

function effectGateRun(work, from, stop, onsets, state, combs, passes, hold, close, wet)
{
    const [A, B, C, D] = combs, [P, Q] = passes, a = A.line, b = B.line, c = C.line, d = D.line, e = P.line, f = Q.line;
    let { next, since } = state, pA = A.at, pB = B.at, pC = C.at, pD = D.at, pE = P.at, pF = Q.at, lA = A.low, lB = B.low, lC = C.low, lD = D.low;
    for (let i = from; i < stop; ++i)
    {
        while (next < onsets.length && onsets[next] <= i)
            since = i - onsets[next++];
        const x = work[i]*.25, yA = a[pA], yB = b[pB], yC = c[pC], yD = d[pD];
        lA = yA*.7 + lA*.3, a[pA] = x + lA*.82, ++pA == a.length && (pA = 0);
        lB = yB*.7 + lB*.3, b[pB] = x + lB*.82, ++pB == b.length && (pB = 0);
        lC = yC*.7 + lC*.3, c[pC] = x + lC*.82, ++pC == c.length && (pC = 0);
        lD = yD*.7 + lD*.3, d[pD] = x + lD*.82, ++pD == d.length && (pD = 0);
        let y = yA + yB + yC + yD;
        const g = e[pE], v = y + g*.5;
        e[pE] = v, ++pE == e.length && (pE = 0);
        y = g - v*.5;
        const h = f[pF], u = y + h*.5;
        f[pF] = u, ++pF == f.length && (pF = 0);
        y = h - u*.5;
        const open = since < hold ? 1 : since < hold + close ? 1 - (since - hold)/close : 0;
        work[i] += y*wet*open;
        ++since;
    }
    state.next = next, state.since = since;
    A.at = pA, B.at = pB, C.at = pC, D.at = pD, P.at = pE, Q.at = pF, A.low = lA, B.low = lB, C.low = lC, D.low = lD;
}

// DUSTY (overnight 3; master.dusty 0..1, 0 off): a sampler's character over the whole mix, in
// the manner of the small hardware samplers lo-fi was made on. Four stages, every one causal
// and on fixed levels (none measured from the song), so a preview and its whole song still
// differ only by the finish's gain:
//   - held samples: the mix read at a lower rate (32 to 22 kHz), each held until the next, so
//     a little aliasing comes through, as from a sampler without a good filter
//   - fewer bits: 14 down to 10, quantised against full scale
//   - a two-pole low-pass, 12 down to 7 kHz (the converter's filter)
//   - a slow compressor (10 ms attack, 250 ms release, from about -14 dB, ratio up to 3): the
//     glue that makes the drums breathe with the rest
// start: where the buffers start in the song (a window's, bake.js A WINDOW). The hold's phase is the song's there:
// counted up from the song's top as the whole bake counts it, sample by sample (the same sums, so the same holds,
// bit for bit), not from the window's start. (Overnight 11's review: counted from the window, every held sample of
// a Lo-fi song's window was another one than the whole bake's, about -15 dBFS of difference all through it.)
// loop: a looping bake's (effectRoundSteps), primed over two seconds, eight of the compressor's releases; the
// holds are counted from the song's top through it, so a preview's are its song's
function* effectDustySteps(left, right, amount, start = 0, loop = null)
{
    if (!(amount > 0))
        return;
    const rate = (32000 - 10000*amount)/musicRate, levels = 2**(13 - 4*amount);
    const att = Math.exp(-1/(.01*musicRate)), rel = Math.exp(-1/(.25*musicRate)), threshold = .2, ratio = 1 + 2*amount;
    let phase = 1; // (the hold's, at the buffers' start)
    for (let at = 0; at < start; at += 1 << 20)
    {
        for (let i = at, stop = Math.min(start, at + (1 << 20)); i < stop; ++i)
            (phase += rate) >= 1 && (phase -= 1);
        yield;
    }
    const make = () =>
    {
        const lp = [synthSVF(), synthSVF()];
        lp.forEach(f => synthSVFSet(f, 12000 - 5000*amount, .6));
        return { lp, held: new Float64Array([phase, 0, 0, 0]) }; // (the hold's phase, what it holds left and right, the level)
    };
    yield* effectRoundSteps(left, right, loop, 2*musicRate, make,
        (s, l, r, from, stop) => effectDustyRun(l, r || l, from, stop, s.held, rate, levels, s.lp[0], s.lp[1], att, rel, threshold, ratio),
        (round, intro) => round.held[0] = intro.held[0]);
}

function effectDustyRun(left, right, from, stop, state, rate, levels, lpL, lpR, att, rel, threshold, ratio)
{
    const mono = left == right, { a1, a2, a3 } = lpL; // (both sides' filters are set the same)
    let [phase, heldL, heldR, env] = state, l1 = lpL.ic1, l2 = lpL.ic2, r1 = lpR.ic1, r2 = lpR.ic2;
    for (let i = from; i < stop; ++i)
    {
        if ((phase += rate) >= 1)
        {
            phase -= 1;
            heldL = Math.round(left[i]*levels)/levels;
            mono || (heldR = Math.round(right[i]*levels)/levels);
        }
        // (synthSVFLp)
        let v3 = heldL - l2, v1 = a1*l1 + a2*v3;
        const l = l2 + a2*l1 + a3*v3;
        l1 = 2*v1 - l1, l2 = 2*l - l2;
        let r = l;
        if (!mono)
        {
            v3 = heldR - r2, v1 = a1*r1 + a2*v3;
            r = r2 + a2*r1 + a3*v3;
            r1 = 2*v1 - r1, r2 = 2*r - r2;
        }
        const level = Math.max(Math.abs(l), Math.abs(r));
        env = level > env ? att*env + (1 - att)*level : rel*env + (1 - rel)*level;
        const gain = env > threshold ? (threshold*(env/threshold)**(1/ratio))/env : 1;
        left[i] = l*gain;
        mono || (right[i] = r*gain);
    }
    state[0] = phase, state[1] = heldL, state[2] = heldR, state[3] = env;
    lpL.ic1 = l1, lpL.ic2 = l2, lpR.ic1 = r1, lpR.ic2 = r2;
}

// tape wobble: the mix read through a short delay that drifts slowly (wow) and quickly
// (flutter), bending its pitch. depth 0 is off (skipped), 1 a worn tape.
// THE LOOP stays seamless: both drifts turn a whole number of times over the loop, timed
// from the loop point, so the delay at the end meets the delay at the loop point; and a
// sample just after the loop point, whose delay reaches back before it, reads the loop's
// own end (as it will hear when the loop goes round), not the intro or silence.
// Done from the end backwards, in place: every sample read is earlier, so not yet changed
// (the loop's end is copied aside first, since it is changed before it is needed).
// end: where the song ends (the buffer's end; a preview, cut short, passes the song's so
// its drifts are timed as the whole song's are, and reads before its start plainly)
function* effectWobbleSteps(left, right, depth, loopStart, end = left.length)
{
    if (depth <= 0)
        return;
    const n = left.length, loop = Math.max(1, end - loopStart), mono = left == right,
        wow = depth*.0025*musicRate, flutter = depth*.0003*musicRate,
        w1 = 2*Math.PI*Math.max(1, Math.round(loop/(2*musicRate)))/loop,
        w2 = 2*Math.PI*Math.max(1, Math.round(7*loop/musicRate))/loop,
        k1 = 2*Math.cos(w1), k2 = 2*Math.cos(w2),
        reach = Math.min(loop, Math.ceil(2 + wow + 2*flutter) + 2),
        endLeft = left.slice(n - reach), endRight = mono ? endLeft : right.slice(n - reach);
    // a sample at k, for a sample after the loop point reaching back before it
    const wrap = (s, end, k) => k >= loopStart ? s[k] : k - loopStart + reach >= 0 ? end[k - loopStart + reach] : 0;
    // (chunks on fixed boundaries, multiples of effectSlice from the top, so a buffer of any
    // length restarts its recurrences at the same samples: a preview matches its song exactly)
    for (let at = n; at > 0; at = Math.floor((at - 1)/effectSlice)*effectSlice)
    {
        // the two drifts as sines by recurrence (sin(x - w) = 2 cos(w) sin(x) - sin(x + w)),
        // run backwards; each chunk starts again from Math.sin so errors never build
        let a1 = Math.sin(w1*(at - loopStart)), b1 = Math.sin(w1*(at - 1 - loopStart)),
            a2 = Math.sin(w2*(at - loopStart)), b2 = Math.sin(w2*(at - 1 - loopStart));
        effectWobbleRun(left, right, at, Math.floor((at - 1)/effectSlice)*effectSlice, a1, b1, a2, b2, k1, k2, wow, flutter, n == end ? loopStart : n, wrap, endLeft, endRight);
        yield;
    }
}

// one chunk, backwards (loopStart: where reads before it wrap, the buffer's end if none does)
function effectWobbleRun(left, right, at, stop, a1, b1, a2, b2, k1, k2, wow, flutter, loopStart, wrap, endLeft, endRight)
{
    const mono = left == right;
    for (let i = at - 1; i >= stop; --i)
    {
        const d = 2 + wow*(.5 + .5*b1) + flutter*(1 + b2), p = i - d, k = Math.floor(p), f = p - k;
        if (i >= loopStart && k < loopStart)
        {
            left[i] = wrap(left, endLeft, k)*(1 - f) + wrap(left, endLeft, k + 1)*f;
            mono || (right[i] = wrap(right, endRight, k)*(1 - f) + wrap(right, endRight, k + 1)*f);
        }
        else if (k < 0)
            left[i] = 0, mono || (right[i] = 0);
        else
        {
            left[i] = left[k]*(1 - f) + left[k + 1]*f;
            mono || (right[i] = right[k]*(1 - f) + right[k + 1]*f);
        }
        const c1 = k1*b1 - a1, c2 = k2*b2 - a2;
        a1 = b1; b1 = c1; a2 = b2; b2 = c2;
    }
}

// gentle 2-pole high-pass cleanup on an instrument or reverb bus (amount 0..1 -> 45..760 Hz)
// (amount a curve, a function of the sample, overnight 23: the bass thinning out before a drop. Where it is 0 the sound is untouched, bit for bit; the
// first .05 of it fades from the sound as it is to the filtered one, in 6 ms or more, so nothing clicks as it leaves 0 or comes back)
function* effectHighpassSteps(buffer, amount)
{
    if (typeof amount == 'function')
    {
        const state = new Float64Array(5); // (and how much of the filtered sound is heard)
        state[4] = Math.min(1, amount(0)*20);
        for (let at = 0; at < buffer.length; at += effectSlice)
        {
            const stop = Math.min(buffer.length, at + effectSlice);
            if (Math.abs(state[0]) + Math.abs(state[2]) < 1e-9 && effectSilent(buffer, at, stop))
                state.fill(0), state[4] = Math.min(1, amount(stop)*20);
            else
                effectHighpassMoving(buffer, at, stop, amount, state), yield;
        }
        return;
    }
    if (amount <= 0)
        return;
    const fc = 45*2**(amount*4.1), a = Math.exp(-2*Math.PI*fc/musicRate);
    const state = new Float64Array(4); // (y1, x1, y2, x2)
    for (let at = 0; at < buffer.length; at += effectSlice)
    {
        const stop = Math.min(buffer.length, at + effectSlice);
        if (Math.abs(state[0]) + Math.abs(state[2]) < 1e-9 && effectSilent(buffer, at, stop))
        {
            state.fill(0);
            continue;
        }
        effectHighpassRun(buffer, at, stop, a, state);
        yield;
    }
}

function effectHighpassMoving(buffer, from, stop, amount, state)
{
    let y1 = state[0], x1 = state[1], y2 = state[2], x2 = state[3], m0 = state[4];
    for (let at = from; at < stop; at += 64)
    {
        const end = Math.min(stop, at + 64), v = amount(end), m1 = Math.max(m0 - .25, Math.min(m0 + .25, 1, v*20)), a = Math.exp(-2*Math.PI*45*2**(v*4.1)/musicRate), step = (m1 - m0)/(end - at);
        for (let i = at, m = m0; i < end; ++i, m += step)
        {
            const s = buffer[i];
            y1 = a*(y1 + s - x1); x1 = s;
            y2 = a*(y2 + y1 - x2); x2 = y1;
            m0 == 1 && m1 == 1 ? buffer[i] = y2 : (m0 || m1) && (buffer[i] = s + (y2 - s)*m);
        }
        m0 = m1;
    }
    state[0] = y1, state[1] = x1, state[2] = y2, state[3] = x2, state[4] = m0;
}

function effectHighpassRun(buffer, from, stop, a, state)
{
    let y1 = state[0], x1 = state[1], y2 = state[2], x2 = state[3];
    for (let i = from; i < stop; ++i)
    {
        const s = buffer[i];
        y1 = a*(y1 + s - x1); x1 = s;
        y2 = a*(y2 + y1 - x2); x2 = y1;
        buffer[i] = y2;
    }
    state[0] = y1, state[1] = x1, state[2] = y2, state[3] = x2;
}

// kick-triggered sidechain ducking: ducks smoothly on actual kick hit times rather than
// blindly on every beat, so syncopated grooves (breakbeat, boom-bap, half-time) breathe cleanly.
// back: none, and the part is there again within a fifth of a second: room for the kick, not heard as a pump.
// Else how many beats it takes, slowly at first: the pump. A kick before it is back takes it down from where it is.
// levels: how far down each kick takes it, 0 to 1 of depth (none: all of them all the way; bake.js musicKicks)
function* effectSidechainSteps(buffer, kickTimes, depth, beatSamples, back, levels)
{
    if (!kickTimes.length || depth <= 0)
        return;
    const pre = 132, // ~3 ms pre-fade to avoid click
        slow = back > 0, release = back > 0 ? Math.round(beatSamples*back) : Math.min(Math.round(beatSamples*.62), Math.round(.2*musicRate));
    if (levels && levels.some(l => l < 1))
    {
        // (a soft kick while the part is still further down than it would take it: nothing to hear of it)
        const kept = [];
        kickTimes.forEach((t, i) =>
        {
            const j = kept[kept.length - 1], x = j === undefined ? 1 : (t - kickTimes[j])/release;
            (x >= 1 || levels[i] >= levels[j]*(1 - effectSidechainBack(x, slow))) && kept.push(i);
        });
        kickTimes = kept.map(i => kickTimes[i]), levels = kept.map(i => levels[i]);
    }
    else
        levels = kickTimes.map(() => 1);
    let k = 0;
    for (let at = 0; at < buffer.length; at += effectSlice)
    {
        const stop = Math.min(buffer.length, at + effectSlice);
        if (effectSilent(buffer, at, stop))
            continue;
        while (k < kickTimes.length && kickTimes[k] + release < at) ++k;
        k = effectSidechainRun(buffer, at, stop, kickTimes, levels, k, pre, release, depth, slow);
        yield;
    }
}

// how far back a part is, 0 to 1, t of the way: slowly at first, or quickly
const effectSidechainBack = (t, slow) => slow ? t*t*(3 - 2*t) : t*(2 - t);

// (the kick before i is kickTimes[k], if there is one. Returns which kick it got to)
function effectSidechainRun(buffer, from, stop, kickTimes, levels, k, pre, release, depth, slow)
{
    for (let i = from; i < stop; ++i)
    {
        while (k + 1 < kickTimes.length && kickTimes[k + 1] <= i) ++k;
        const d = i - kickTimes[k], t = d/release, to = d < 0 ? k : k + 1, next = kickTimes[to] - i;
        let down = d < 0 || t >= 1 ? 0 : levels[k]*(1 - effectSidechainBack(t, slow));
        if (next < pre)
            down += (levels[to] - down)*(1 - next/pre); // (from wherever it had got back to)
        if (down > 0)
            buffer[i] *= 1 - depth*down;
    }
    return k;
}

// seamless stereo chorus/widener: adds a gently modulated stereo spread (opposite L/R
// phases, whole number of LFO turns over the loop) directly into the mix & sends
// ENSEMBLE (overnight 6; instrument.ensemble 0..1, then the chorus is off): three voices, each a
// short delay swept by a slow (.5 Hz) and a small fast (5.5 Hz) wave a third of a turn from the
// next, so one is sharp as another is flat and the pitch stays centred; one sits left, one right,
// one in the centre. Each voice's pitch moves under 10 cents. The sweeps turn whole times in the
// loop. The dry part falls as the voices come in, so the power stays.
// gains: the curves of a moving mix (bake.js musicMixGains), or nothing; with them lGain and
// rGain are 1, and send and room are ignored
function* effectChorusMixSteps(work, left, right, sendLeft, sendRight, roomLeft, roomRight, lGain, rGain, send, room, depth, loopStart, end, gains, ensemble = 0)
{
    const n = work.length, loop = Math.max(1, end - loopStart);
    const center = Math.round(.011 * musicRate); // ~11 ms base delay
    const mod = .0045 * musicRate * depth;       // up to ±4.5 ms modulation
    const cycles = Math.max(1, Math.round(loop / (2.6 * musicRate)));
    const w = 2 * Math.PI * cycles / loop;
    const wet = .35 + .35 * depth, dry = 1 - .2 * depth;
    const wetL = lGain * wet, wetR = rGain * wet, dryL = lGain * dry, dryR = rGain * dry;

    const slice = effectSlice/2, outL = new Float64Array(musicMixGrid), outR = new Float64Array(musicMixGrid); // (a block of what goes in the mix)
    if (ensemble > 0)
    {
        const eDry = 1 - .3*ensemble, eSide = Math.sqrt((1 - eDry*eDry)/1.25), eMid = eSide/2, turns = hz => 2*Math.PI*Math.max(1, Math.round(loop*hz/musicRate))/loop,
            wSlow = turns(.5), wFast = turns(5.5), reach = Math.ceil(.016*musicRate),
            delayOf = (v, i) => musicRate*([.0093, .0131, .0117][v] + ensemble*(.0011*Math.sin(wSlow*(i - loopStart) + v*2*Math.PI/3) + .00006*Math.sin(wFast*(i - loopStart) + v*2*Math.PI/3))),
            d0 = [0, 0, 0], d1 = [0, 0, 0]; // (the delays at a block's ends, 32 samples apart: a line between)
        const taps = { eDry, eMid, eSide, lGain, rGain, d0, d1, delayOf };
        for (let at = 0; at < n; at += slice)
        {
            const stop = Math.min(n, at + slice);
            if (effectSilent(work, Math.max(0, at - reach), stop))
                continue;
            for (let b = at; b < stop; b += musicMixGrid)
            {
                const end = Math.min(stop, b + musicMixGrid);
                effectEnsembleBlock(work, b, end, taps, outL, outR);
                effectMixBlock(b, end, outL, outR, gains, left, right, sendLeft, sendRight, roomLeft, roomRight, send, room);
            }
            yield;
        }
        return;
    }

    for (let at = 0; at < n; at += slice)
    {
        const stop = Math.min(n, at + slice);
        // check slightly earlier window too for delay taps
        if (effectSilent(work, Math.max(0, at - center - Math.ceil(mod) - 4), stop))
            continue;
        for (let b = at; b < stop; b += musicMixGrid)
        {
            const end = Math.min(stop, b + musicMixGrid);
            effectChorusBlock(work, b, end, center, mod, w, loopStart, dryL, dryR, wetL, wetR, outL, outR);
            effectMixBlock(b, end, outL, outR, gains, left, right, sendLeft, sendRight, roomLeft, roomRight, send, room);
        }
        yield;
    }
}

// a block of the chorus (at most musicMixGrid samples), both sides
function effectChorusBlock(work, from, end, center, mod, w, loopStart, dryL, dryR, wetL, wetR, outL, outR)
{
    for (let i = from, j = 0; i < end; ++i, ++j)
    {
        const s = Math.sin(w * (i - loopStart)), pL = i - (center + mod * s), pR = i - (center - mod * s), x = work[i];
        // (both taps are behind i, so never past the end; before the start is silence)
        let tapL = 0, tapR = 0;
        if (pL >= 0)
        {
            const k = pL | 0, f = pL - k;
            tapL = work[k] * (1 - f) + work[k + 1] * f;
        }
        if (pR >= 0)
        {
            const k = pR | 0, f = pR - k;
            tapR = work[k] * (1 - f) + work[k + 1] * f;
        }
        outL[j] = x * dryL + tapL * wetL;
        outR[j] = x * dryR + tapR * wetR;
    }
}

// a block of the ensemble: the three voices' delays are lines across 32 samples
function effectEnsembleBlock(work, from, end, taps, outL, outR)
{
    const { eDry, eMid, eSide, lGain, rGain, d0, d1, delayOf } = taps;
    for (let b = from; b < end; b += 32)
    {
        for (let v = 0; v < 3; ++v)
            d0[v] = delayOf(v, b), d1[v] = delayOf(v, b + 32);
        const a0 = d0[0], a1 = d0[1], a2 = d0[2], s0 = d1[0] - a0, s1 = d1[1] - a1, s2 = d1[2] - a2;
        for (let i = b, stop = Math.min(end, b + 32); i < stop; ++i)
        {
            const t = (i - b)/32, p0 = i - (a0 + s0*t), p1 = i - (a1 + s1*t), p2 = i - (a2 + s2*t);
            let v0 = 0, v1 = 0, v2 = 0;
            if (p0 >= 0)
            {
                const k = p0 | 0, f = p0 - k;
                v0 = work[k]*(1 - f) + work[k + 1]*f;
            }
            if (p1 >= 0)
            {
                const k = p1 | 0, f = p1 - k;
                v1 = work[k]*(1 - f) + work[k + 1]*f;
            }
            if (p2 >= 0)
            {
                const k = p2 | 0, f = p2 - k;
                v2 = work[k]*(1 - f) + work[k + 1]*f;
            }
            const x = work[i]*eDry + v2*eMid;
            outL[i - from] = (x + v0*eSide)*lGain;
            outR[i - from] = (x + v1*eSide)*rGain;
        }
    }
}

// a block of both sides into the mix and the sends, at the moving gains if there are any
// (the block is then one of theirs)
function effectMixBlock(from, end, outL, outR, gains, left, right, sendLeft, sendRight, roomLeft, roomRight, send, room)
{
    const count = end - from;
    if (gains)
    {
        gains.read(from);
        const { l0, r0, s0, v0, grid } = gains, dl = gains.l1 - l0, dr = gains.r1 - r0, ds = gains.s1 - s0, dv = gains.v1 - v0,
            sent = s0 || gains.s1, wet = roomLeft && (v0 || gains.v1);
        for (let j = 0; j < count; ++j)
        {
            const t = j / grid, l = outL[j] * (l0 + dl * t), r = outR[j] * (r0 + dr * t);
            outL[j] = l, outR[j] = r;
            left[from + j] += l;
            right[from + j] += r;
        }
        if (sent)
            for (let j = 0; j < count; ++j)
            {
                const g = s0 + ds * (j / grid);
                sendLeft[from + j] += outL[j] * g;
                sendRight[from + j] += outR[j] * g;
            }
        if (wet)
            for (let j = 0; j < count; ++j)
            {
                const g = v0 + dv * (j / grid);
                roomLeft[from + j] += outL[j] * g;
                roomRight[from + j] += outR[j] * g;
            }
        return;
    }
    for (let j = 0; j < count; ++j)
    {
        left[from + j] += outL[j];
        right[from + j] += outR[j];
    }
    if (send)
        for (let j = 0; j < count; ++j)
        {
            sendLeft[from + j] += outL[j] * send;
            sendRight[from + j] += outR[j] * send;
        }
    if (room)
        for (let j = 0; j < count; ++j)
        {
            roomLeft[from + j] += outL[j] * room;
            roomRight[from + j] += outR[j] * room;
        }
}
