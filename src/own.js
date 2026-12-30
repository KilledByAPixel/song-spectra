'use strict';

///////////////////////////////////////////////////////////////////////////////
// own.js - a person's own sound as an instrument: a recording, or one out of a tracker module (modules.js)
//
// A tool's file, not the player's. The sound stays in this browser tab: it is never sent anywhere, and a song names it by a mark of its bytes alone
// (user:1234abcd), which plays only where the sound itself has been given (instruments.js musicRegisterOwn).
//
//   ownPitch(data, rate) -> the pitch heard in it, semitones from A3 (220 Hz), or null: noise, a drum, a chord
//   ownRecording(channels, rate, name) -> a sound of a decoded recording (Float32Arrays): one channel, from where it begins
//   ownPack(sound, { loop, drum }) -> a sample pack as the sampler plays it (sampler.js samplerDecode's own form), tuned and with its loop made to fit
//   ownCanLoop(sound), ownHasLoop(sound): could it go on while a note is held; does it come with a loop of its own
//   ownIsCut(sound): is it longer than is kept of it (ownMaxSeconds)
//
// TUNING. A recording is tuned by the pitch heard in it; where none is heard a module's by the key it was made for, any other as middle C. A sound of
// several recordings is moved as a whole, by the one in the middle.
// LOOPS. The sampler wants 32 samples before a loop and 64 in it, forward only. A module's loop is laid out so: there and back becomes one way, a short one is
// repeated until it is long enough, and once round goes before the loop, so that nothing of the attack is heard at the join. A recording without one gets
// one, where a stretch near its end is most like one further back, faded into it.
//
// Called from: src/bench/bench.js, tests/own24.test.js. Needs samplerHash and samplerKernelTable (sampler.js).
///////////////////////////////////////////////////////////////////////////////

const ownMaxSeconds = 20, ownMaxBytes = 32*1024*1024; // (one recording's length; all the sounds kept, together)

// the loudest it gets in steps of 10 ms: [level (rms, 0..1)...]
function ownLevels(data, rate)
{
    const hop = Math.max(1, Math.round(rate/100)), out = [];
    for (let i = 0; i < data.length; i += hop)
    {
        let sum = 0;
        const to = Math.min(data.length, i + hop);
        for (let k = i; k < to; ++k) sum += data[k]*data[k];
        out.push(Math.sqrt(sum/(to - i))/32768);
    }
    return { hop, levels: out };
}

// the pitch of a stretch by how like itself it is one period on (the normalised square difference): [frequency, how sure 0..1]
function ownPeriod(data, from, n, rate)
{
    const most = Math.min(n >> 1, Math.floor(rate/38)), least = Math.max(4, Math.floor(rate/2200)), like = new Float32Array(most + 2);
    for (let lag = 1; lag <= most + 1; ++lag)
    {
        let sum = 0, all = 0;
        for (let i = from, end = from + n - most - 1; i < end; ++i) sum += data[i]*data[i + lag], all += data[i]*data[i] + data[i + lag]*data[i + lag];
        like[lag] = all ? 2*sum/all : 0;
    }
    // the first peak nearly as high as the highest, once it has been under 0 or well down
    let top = 0, lag = 1;
    while (lag <= most && like[lag] > .5) ++lag;
    for (let k = Math.max(lag, least); k <= most; ++k) top = Math.max(top, like[k]);
    if (top < .7)
        return null;
    for (let k = Math.max(lag, least); k <= most; ++k)
        if (like[k] > .93*top && like[k] >= like[k - 1] && like[k] >= like[k + 1])
        {
            const a = like[k - 1], b = like[k], c = like[k + 1], bend = a - 2*b + c;
            return [rate/(k + (bend ? .5*(a - c)/bend : 0)), b];
        }
    return null;
}

function ownPitch(data, rate, loop)
{
    // (a loop is what a held note is: heard round and round, however short)
    if (loop)
    {
        const once = Array.from(data.subarray(loop.from, loop.to)), lap = loop.back ? once.concat(once.slice().reverse()) : once;
        if (lap.length < .25*rate)
            data = Int16Array.from({ length: Math.ceil(.3*rate) }, (_, i) => lap[i%lap.length]);
    }
    // (at 22 kHz or less: a pitch is far under that)
    const skip = Math.max(1, Math.floor(rate/20000));
    if (skip > 1)
        data = Int16Array.from({ length: Math.floor(data.length/skip) }, (_, i) => { let sum = 0; for (let k = 0; k < skip; ++k) sum += data[i*skip + k]; return sum/skip; }), rate /= skip;
    const { hop, levels } = ownLevels(data, rate), top = Math.max(...levels), found = [];
    if (!top || data.length < 64)
        return null;
    // (places from just past its loudest on, while it is within 20 dB of that; and all along a held note, in shorter looks too: a voice slides and trembles,
    // and in a long look at a low one no two waves are alike)
    const peak = levels.indexOf(top);
    let end = peak, from = peak;
    while (end < levels.length && levels[end] > top*.1) ++end;
    while (from > 0 && levels[from - 1] > top*.35) --from;
    const held = (end - from)*hop > .5*rate, looks = held ? 13 : 5;
    for (let k = 0; k < looks; ++k)
    {
        const place = held ? from + 2 + (end - from)*k/(looks + 1) : peak + 2 + (Math.min(end, peak + 100) - peak)*k/6;
        for (const long of held ? [.11, .06] : [.11])
        {
            const n = Math.min(data.length, Math.round(long*rate)), at = Math.min(data.length - n, Math.round(place*hop)), p = at >= 0 && ownPeriod(data, at, n, rate);
            if (p)
            {
                found.push(p[0]);
                break;
            }
        }
    }
    if (found.length < Math.max(3, looks*.4))
        return null;
    const middle = found.sort((a, b) => a - b)[found.length >> 1];
    return found.filter(f => Math.abs(12*Math.log2(f/middle)) < (held ? 1 : .6)).length >= Math.max(3, found.length*.6) ? 12*Math.log2(middle/220) : null;
}

// a module's loop as the sampler wants it
function ownLaidLoop(data, { from, to, back })
{
    let once = Array.from(data.subarray(from, to));
    // (there and back: the way there has just been played, so the way back comes first)
    back && (once = once.slice().reverse().concat(once));
    let lap = once;
    while (lap.length < 128) lap = lap.concat(once);
    const out = new Int16Array(to + 2*lap.length);
    out.set(data.subarray(0, to)), out.set(lap, to), out.set(lap, to + lap.length);
    return { data: out, loopStart: to + lap.length, loopEnd: to + 2*lap.length };
}

// a loop for a recording that has none, or null: the stretch it keeps is where it holds its level best
function ownMadeLoop(data, rate)
{
    const { hop, levels } = ownLevels(data, rate), top = Math.max(...levels), peak = levels.indexOf(top);
    let end = levels.length - 1;
    while (end > peak && levels[end] < top*.18) --end;
    const a = (peak + 3)*hop, b = Math.min(data.length, end*hop), window = Math.round(.02*rate);
    if (b - a < .22*rate)
        return null;
    const from = Math.round(a + (b - a)*.35), want = Math.round(a + (b - a)*.96);
    let best = want, most = -Infinity;
    for (let to = Math.max(from + Math.round(.1*rate), want - Math.round(.06*rate)); to <= Math.min(want, data.length - 1); ++to)
    {
        let sum = 0, all = 1;
        for (let i = 1; i <= window; i += 2) { const x = data[from - i], y = data[to - i]; sum += x*y, all += x*x + y*y; }
        2*sum/all > most && (most = 2*sum/all, best = to);
    }
    const fade = Math.min(Math.round(.12*rate), from - 1, best - from >> 1), out = data.slice(0, best);
    for (let i = 0; i < fade; ++i)
    {
        // (alike: a straight fade keeps the level; unlike: an even-power one does)
        const x = i/fade, w = most > .5 ? [1 - x, x] : [Math.cos(x*Math.PI/2), Math.sin(x*Math.PI/2)];
        out[best - fade + i] = data[best - fade + i]*w[0] + data[from - fade + i]*w[1];
    }
    return { data: out, loopStart: from, loopEnd: best };
}
// a decoded recording: its channels as one (the left alone if they cancel out), its silence before it begins cut, as loud as it can be
function ownRecording(channels, rate, name)
{
    const left = channels[0], n = left.length, sum = x => { let s = 0; for (let i = 0; i < n; i += 7) s += x(i)**2; return s; }, both = i => { let v = 0; for (const c of channels) v += c[i]; return v/channels.length; },
        at = channels.length > 1 && sum(both) > .1*sum(i => left[i]) ? both : i => left[i];
    let top = 0, from = 0;
    for (let i = 0; i < n; ++i) top = Math.max(top, Math.abs(at(i)) || 0);
    if (!(top > 1e-3))
        throw new Error('there is no sound in it');
    while (Math.abs(at(from)) < .01*top) ++from;
    from = Math.max(0, from - Math.round(.002*rate));
    return { name, cut: n - from > Math.round(ownMaxSeconds*rate), zones: [{ data: Int16Array.from({ length: Math.min(n - from, Math.round(ownMaxSeconds*rate)) }, (_, i) => (at(from + i) || 0)*32000/top), rate, root: 3, lo: -72, hi: 84, volume: 1, loop: null }] };
}
const ownIsCut = sound => !!sound.cut || sound.zones.some(z => z.data.length > Math.round(ownMaxSeconds*z.rate));
const ownHasLoop = sound => sound.zones.some(z => z.loop);
const ownCanLoop = sound => ownHasLoop(sound) || !!ownMadeLoop(sound.zones[sound.zones.length >> 1].data, sound.zones[sound.zones.length >> 1].rate);

function ownPack(sound, { loop = false, drum = false } = {})
{
    // each recording cut to its limit, as loud as it can be (all of a sound's by the same amount), its loop laid out
    const cut = sound.zones.map(z => ({ ...z, data: z.data.subarray(0, Math.round(ownMaxSeconds*z.rate)) })), rate = Math.max(8000, Math.min(96000, Math.round(cut[0].rate)));
    let top = 0;
    for (const z of cut) for (const v of z.data) top = Math.max(top, Math.abs(v)*z.volume);
    if (top < 30)
        throw new Error('there is no sound in it');
    const middle = cut[cut.length >> 1], heard = drum ? null : ownPitch(middle.data, middle.rate, middle.loop), move = heard === null ? 0 : heard - middle.root;
    const zones = cut.map(z =>
    {
        const held = loop && !drum ? z.loop && z.loop.to <= z.data.length ? ownLaidLoop(z.data, z.loop) : ownMadeLoop(z.data, z.rate) : null,
            // (a drum plays as it is on its own key; all else where its pitch is, told in the pack's one rate)
            root = (drum ? 0 : z.root + move) + 12*Math.log2(rate/z.rate), key = Math.round(root);
        return { root: key, cents: (root - key)*100, lo: drum ? -72 : Math.round(z.lo + move), hi: drum ? 84 : Math.round(z.hi + move), layers: [{ gain: z.volume*32000/top, ...(held || { data: z.data.slice() }) }] };
    });
    if (zones[0].layers[0].data.length < 16)
        throw new Error('there is no sound in it');
    const bytes = new Uint8Array(zones.reduce((sum, z) => sum + z.layers[0].data.byteLength + 16, 0));
    let at = 0;
    for (const z of zones)
    {
        const l = z.layers[0];
        bytes.set(new Uint8Array(l.data.buffer, l.data.byteOffset, l.data.byteLength), at), at += l.data.byteLength;
        new DataView(bytes.buffer).setFloat32(at, z.root + z.cents/100), new DataView(bytes.buffer).setFloat32(at + 4, l.gain), new DataView(bytes.buffer).setInt32(at + 8, l.loopStart || 0), new DataView(bytes.buffer).setInt32(at + 12, l.loopEnd || 0), at += 16;
    }
    samplerKernelTable();
    const hash = samplerHash(bytes);
    return { id: 'user:' + hash, rev: 1, hash, decoderRev: 1, sampleRate: rate, velMap: [0, 0, 0, 0], zones: drum ? zones.slice(0, 1) : zones, pitch: heard, bytes: bytes.length };
}

if (typeof module == 'object')
    module.exports = { ownPitch, ownRecording, ownPack, ownCanLoop, ownHasLoop, ownIsCut };
