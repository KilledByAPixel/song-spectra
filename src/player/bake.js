'use strict';

///////////////////////////////////////////////////////////////////////////////
// bake.js - a song baked into one stereo buffer
//
// Never a live scheduler: baking makes timing sample exact with no lookahead code, and a
// baked song is one buffer to loop. The bake lays the song out (layout.js), then takes
// the instruments one at a time through a single work buffer: its notes rendered and
// added in, its filter and pump, then into the mix at its volume and pan and into the
// echo and the reverb at their sends. The echo, the reverb and the finish run over the
// whole mix (effects.js). The reverb's buffers are made only when something is sent to it.
//
// Each distinct note of an instrument is rendered once and reused.
// A pan p is (1-p) of the sound on the left and (1+p) on the right, as SP13KTRA's.
//
// THE LOOP: the buffers run on past the song's end by a tail (four seconds, more in a
// large room) so notes, echoes and the reverb ring out; then the tail is folded back onto
// the loop, from the loop point on, round and round if the loop is shorter than the tail.
// Playing the song on a loop is then seamless. The price: the very first pass through the
// loop point already carries the tail of an ending that has not played yet.
//
// musicBakeSteps is a generator that yields between slices of work, so a caller can spread
// a bake over frames; musicBake runs it to the end at once.
//
// Called from: playback.js musicLoad, and tools.
///////////////////////////////////////////////////////////////////////////////

// MONO (options.mono): one channel. Pan is ignored, the echo cannot ping-pong and the
// reverb runs one side, so a mono bake is also the quicker one. A mono buffer stands in
// for both sides below (left == right), and the effects check for that.

// A PREVIEW (options.until, in samples): only the song's first stretch, baked quickly so it
// can start playing while the whole song bakes. It is the same sound as the whole bake,
// sample for sample, up to where it stops: the same layout, the same effects timed the same
// way. What differs: no tail is folded back (so near a loop point at the top it lacks the
// ending's ring), and notes are cut where it stops. The master bus needs no look at the
// whole song (effects.js effectMasterSteps), so the gain it returns is the whole bake's.

// AN ENDING (options.ending): the song once through for a file, not a loop. The tail is kept
// after the end instead of folded onto the loop, so the last notes, echoes and the reverb
// ring out; the ring-out is measured out of the loudness (the song plays as loud as its
// loop), faded over its last second and trimmed where it falls silent. Up to the song's
// end it is the loop's sound but for the fold (no ring of the ending at the loop point).

// SILENCE (options.silence, overnight 11: the bench's mute and solo): instruments left out of what is
// heard, and of nothing else. Whatever they drive is as in the whole song: a silent kick still pumps the
// parts that duck on it, a silent hat still chokes the open one, a silent piano still holds the pedal, and
// the tail is as long. So the bake is the whole song's mix less those parts, every other track the same (read
// from the instrument cache: a mute renders nothing), through the same master. (Only a song past its work
// budgets can differ more, as a silent part spends none: a made-up file, never a song the generator writes. See
// THE WORK BUDGETS.)

// A WINDOW (options.from, with options.until and an ending, overnight 11): the whole bake's samples from
// `from` to `until` alone, quickly, for the bench to hear a mute at once wherever the song is playing
// (playback.js A WINDOW). Every track is read from the instrument cache (one not there is made whole, and
// kept); only the window is mixed, echoed, reverberated and mastered, from options.warm seconds before it
// (musicWindowWarm by default)
// (on a boundary of musicWindowGrid samples, where every effect's blocks and waves fall as the whole bake's do:
// the glue's 16, the mix's 64, the limiter's and the plate's 256).
// Its error is the warm-up's: the echo, the plate and the master start from silence there, so what rang on
// from before is missing, the plate's tail most, falling the further the window goes: about -80 dB of the
// song's peak with 3 s, -36 dB at its start with 1 s and -60 dB a second in (tests/mute.test.js bounds both). Returns {samples, layout, song, gain, from}.
// (Not for a looping bake: its tail is folded onto the loop.)
const musicWindowWarm = 3, musicWindowGrid = 256;

// A WINDOW FROM A MIX (options.mix, a whole bake's {mix, silence} kept with options.keepMix): the window is that
// bake's mix before the master, with the parts that differ in what is silent added or taken away (their tracks
// mixed, echoed and reverberated alone, signed: all of it is linear before the master), then mastered. A mute
// works one part instead of every part, and only that part's echo and reverb from before the warm-up are missing.
// The mix must be of the same song (the bench checks), heard with the same options.

// PREMASTER (options.premaster, for zzfxm.js and tests): the mix before the master's work on it (musicFinishSteps), with
// an ending's tail (a looping bake's is folded onto its loop by then).
// KEEPMIX (options.keepMix, a whole bake's): the result also holds mix, a copy of that, and silence.

// returns {samples, layout, song, gain, dropped}: the audio ([left, right], or [mono]), the note
// list it was made from, the validated song, the finish's gain, and how many notes the work budgets
// left out (0 but for a hostile file: musicBakeSteps, THE WORK BUDGETS)
// options.renders: a Map to keep note renders in from one bake to the next (a preview's,
// then its whole song's; a song, then the song with new drums), up to musicRenderKeep
// samples (or the Map's own keep_). A render taken from it is the one this bake would have made.
const musicRenderKeep = 8e6;

// the most samples a bake mixes, note by note, and the part of each work budget no other instrument
// can take from one (musicBakeSteps, THE WORK BUDGETS)
const musicMixBudget = 1e9, musicBudgetShare = 1/32;

// THE INSTRUMENT CACHE (overnight 4): options.stems, a
// Map that keeps each instrument's finished track (its notes rendered and its own effects run:
// filter, high-pass, gate, pump; before its volume, pan, chorus and sends) from one full bake
// to the next, up to musicStemKeep samples, the oldest out first. A track is known by
// everything that made it (musicStemKey), so a bake with it is the bake without it, sample for
// sample: a change to one instrument renders that one again, and a change to its volume, pan,
// chorus, echo or reverb send renders none. Only a full bake keeps or reads tracks (a preview
// stops part way). The bake's work budgets are kept exact: a track remembers what it spent,
// and is taken only if the budget left would have covered it.
// MEMORY: a track is the song's length in Float32, about 53 MB for five minutes. Over the cap,
// tracks no bake has used lately go first, and never one this bake has used (else a song with
// more tracks than fit would push out, every bake, what the next one needs); a new track that
// still does not fit is not kept. (Overnight 11: a Map may set its own cap, stems.keep_, in samples: the bench's
// fast mute needs every track of a song at hand, and a three-minute song's nine or ten are 80 million samples.
// A window, or a mute, missing one renders it whole, as long as a whole bake's render of it.)
const musicStemKeep = 6e7; // (240 MB of Float32)
const musicStemMix = ['vol', 'pan', 'chorus', 'ensemble', 'echo', 'reverb', 'move', 'trim']; // (fields read after the track; a moving cutoff has its own place in the key)

// CURVES AND MOVEMENT (overnight 6). A section's curves (section.auto) and an instrument's slow
// waves (instrument.move) both move five things: its cutoff, vol, pan, echo and reverb.
//   section.auto, {inst (-1 all), param, points [[bar, value], ...]}: a line through the points,
//     held before the first and after the last, its bars through the section's own warped time.
//     A cutoff replaces the instrument's (and its sweep) in that section, a pan its pan (the last
//     entry wins); a vol, echo or reverb multiplies its own (several multiply together), but the
//     send of an instrument that has none is the value itself (at most 1): a throw on a dry part.
//     Where the section's curve ends or jumps, the value changes over the 8 ms before (so a hit
//     on the beat is already in the new place; a block early, as the mix reads it in blocks).
//   instrument.move, {param, shape, bars, depth, phase}: a wave of -1 to 1 times depth, added to
//     the pan and the cutoff, multiplying the rest by 1 + depth*wave. Its period is fitted so a
//     whole number of cycles fills the loop (loopStart to loopEnd), and it is a function of the
//     place in the layout, from the loop's start, so it runs on through the intro and the ending,
//     and a preview's is its song's. drift: three sines of different whole cycles, their phases
//     from the song's seed and the instrument's number.
// Returns { hp, cutoff, vol, pan, echo, reverb }, each a function of the sample giving the value
// itself (vol in place of instrument.vol, and so on), or null for a thing that never moves (the
// cutoff's is null only where there is nothing to filter); and cutoffKey, what makes the cutoff
// what it is, for the instrument cache. looping: past the song's end is the loop's start again.
const musicCurveRamp = Math.round(.008*musicRate), musicMixGrid = 64;
function musicCurves(song, layout, k, looping = false)
{
    const instrument = song.instruments[k], sections = layout.sections, last = sections.length - 1, loop = Math.max(1, layout.length - layout.loopStart),
        moveLoop = Math.max(1, layout.loopEnd - layout.loopStart), barSamples = layout.barSteps*layout.stepSamples, curves = {};

    // a wave: -1 to 1
    const wave = m =>
    {
        const cycles = Math.max(1, Math.round(moveLoop/(m.bars*barSamples))), turn = 1/moveLoop;
        if (m.shape != 'drift')
        {
            const at = i => cycles*turn*(i - layout.loopStart) + m.phase;
            return m.shape == 'sine' ? i => Math.sin(2*Math.PI*at(i)) :
                i => { const x = at(i) + .25; return 1 - 4*Math.abs(x - Math.floor(x) - .5); };
        }
        const second = Math.max(cycles + 1, Math.round(cycles*1.618)), third = Math.max(second + 1, Math.round(cycles*2.618)),
            parts = [[cycles, .5], [second, .3], [third, .2]].map(([c, level], j) =>
                [2*Math.PI*c*turn, level, 2*Math.PI*(m.phase + hashRandom(song.seed, k, j, hashDrift))]);
        return i =>
        {
            let s = 0;
            for (const [w, level, phase] of parts)
                s += level*Math.sin(w*(i - layout.loopStart) + phase);
            return s;
        };
    };

    for (const param of Object.keys(songCurveRange))
    {
        const low = param == 'hp', own = low ? instrument.hp || 0 : instrument[param], cutoff = param == 'cutoff', pan = param == 'pan', product = !cutoff && !pan && !low, moves = (instrument.move || []).filter(m => m.param == param);

        // each section's entries for this: [times, values]
        const places = sections.map(({ section }, position) =>
        {
            const entries = (song.sections[section].auto || []).filter(a => a.param == param && (a.inst < 0 || a.inst == k)).map(a =>
            {
                const times = a.points.map(p => layout.timeAt(position, p[0])), values = a.points.map(p => p[1]);
                for (let j = times.length - 2; j >= 0; --j)
                    times[j] = Math.min(times[j], times[j + 1] - musicCurveRamp); // (a jump takes 8 ms)
                return [times, values];
            });
            return product ? entries : entries.slice(-1); // (the last wins)
        });
        const entered = places.some(p => p.length), filtered = cutoff && (instrument.sweep > 0 || instrument.cutoff < 1);
        curves[param] = null;
        cutoff && (curves.cutoffKey = null);
        if (!entered && !moves.length && !filtered)
            continue;

        const line = ([times, values], i) =>
        {
            let j = 0;
            while (j < times.length && times[j] <= i)
                ++j;
            return j == 0 ? values[0] : j == times.length ? values[j - 1] :
                values[j - 1] + (values[j] - values[j - 1])*(i - times[j - 1])/(times[j] - times[j - 1]);
        };
        // the value a section asks for at a sample
        const local = (p, i) =>
        {
            const entries = places[p];
            if (product)
            {
                let f = 1;
                for (const e of entries)
                    f *= line(e, i);
                f = Math.min(4, f);
                return own || param == 'vol' ? own*f : entries.length ? Math.min(1, f) : 0;
            }
            if (entries.length)
                return line(entries[0], i);
            if (pan || low)
                return own;
            const { section, start, end } = sections[p], sweep = song.sections[section].sweep,
                a = sweep ? sweep[0] + (sweep[1] - sweep[0])*Math.min(1, Math.max(0, (i - start)/(end - start))) : 1;
            return own*(1 - instrument.sweep + instrument.sweep*a);
        };
        // the value each section starts with, and what the one before ramps to
        const starts = sections.map((s, p) => local(p, s.start)), next = p => p < last ? starts[p + 1] : looping ? starts[song.loop] : null;
        let p = 0;
        const base = !entered && !filtered ? () => own : i =>
        {
            looping && i >= layout.length && (i = layout.loopStart + (i - layout.length)%loop);
            while (p < last && i >= sections[p].end)
                ++p;
            while (p > 0 && i < sections[p].start)
                --p;
            const x = local(p, i), from = sections[p].end - musicCurveRamp - musicMixGrid, to = i > from ? next(p) : null;
            return to === null ? x : x + (to - x)*Math.min(1, (i - from)/musicCurveRamp);
        };
        const waves = moves.map(m => [m.depth, wave(m)]);
        curves[param] = i =>
        {
            let x = base(i);
            for (const [depth, w] of waves)
                product ? x *= Math.max(0, 1 + depth*w(i)) : x += depth*w(i);
            return cutoff || low ? Math.min(1, Math.max(0, x)) : pan ? Math.min(1, Math.max(-1, x)) : x;
        };
        if (low)
            curves.hpKey = [sections.map((s, p) => [s.start, s.end, places[p]]), moves, [layout.loopStart, layout.loopEnd], moves.length ? [song.seed, k] : null, looping, song.loop];
        if (cutoff)
            curves.cutoffKey = [sections.map((s, p) => [s.start, s.end, song.sections[s.section].sweep || null, places[p]]), moves,
                moves.length ? [layout.loopStart, layout.loopEnd] : null, moves.some(m => m.shape == 'drift') ? [song.seed, k] : null, looping, song.loop];
    }
    return curves;
}

// a moving mix: the four gains (left, right, the echo's and the reverb's send) at a block's start
// (l0, r0, s0, v0) and end (l1 ...), from the curves where there are any. read(i): the block
// starting at i (a multiple of grid). Null when nothing moves. offset: what i is counted from (a window's start)
function musicMixGains(curves, instrument, mono, offset = 0, sign = 1)
{
    const { vol, pan, echo, reverb } = curves;
    if (!vol && !pan && !echo && !reverb)
        return null;
    const gains = { grid: musicMixGrid, l0: 0, r0: 0, s0: 0, v0: 0, l1: 0, r1: 0, s1: 0, v1: 0 };
    let have = -1; // the block end already read
    const end = at =>
    {
        const i = at + offset, v = (vol ? vol(i) : instrument.vol)*(instrument.trim || 1)*sign, p = pan ? pan(i) : instrument.pan;
        gains.l1 = v*(mono ? 1 : 1 - p), gains.r1 = v*(1 + p);
        gains.s1 = echo ? echo(i) : instrument.echo, gains.v1 = reverb ? reverb(i) : instrument.reverb;
        have = at;
    };
    gains.read = i =>
    {
        have == i || end(i);
        gains.l0 = gains.l1, gains.r0 = gains.r1, gains.s0 = gains.s1, gains.v0 = gains.v1;
        end(i + musicMixGrid);
    };
    return gains;
}

// THE PEDAL (Pass 3): when a damped note of an instrument in a
// pedal group lets go, as a Map from layout note to sample. Key-off under a pedal already
// down (start < off < end) holds until the pedal lifts at end; a later strike of the same
// pitch in the group ends it there. Notes not in the map let go at their own end.
// song: validated; layout: its songLayout. (Also read by tools/score-print.js, so the score
// shows what the bake plays.)
function musicPedalReleases(song, layout)
{
    const release = new Map, groups = {};
    for (const note of layout.notes)
    {
        const inst = song.instruments[note.inst];
        inst.pedalGroup && inst.vol && instrumentInfo(inst).damp && (groups[inst.pedalGroup] ||= []).push(note);
    }
    // the first entry of a sorted list past x (binary search)
    const firstAfter = (list, x, key) =>
    {
        let lo = 0, hi = list.length;
        while (lo < hi)
        {
            const mid = lo + hi >> 1;
            key(list[mid]) > x ? hi = mid : lo = mid + 1;
        }
        return list[lo];
    };
    for (const group in groups)
    {
        const pedals = layout.pedals[group] || [], strikes = new Map;
        for (const note of groups[group])
            strikes.has(note.pitch) ? strikes.get(note.pitch).push(note.time) : strikes.set(note.pitch, [note.time]);
        for (const note of groups[group])
        {
            const off = note.time + note.length, pedal = firstAfter(pedals, off, p => p[1]);
            let at = pedal && pedal[0] < off ? pedal[1] : off;
            const next = firstAfter(strikes.get(note.pitch), note.time, t => t);
            next !== undefined && next < at && (at = next);
            release.set(note, at);
        }
    }
    return release;
}

// a render's second shade (musicBakeSteps, SHADES): above about 1.8 kHz some 1.5 dB less
const musicShadeDrums = ['ahat', 'kithat', 'shaker'];
function musicShade(samples)
{
    const out = new Float32Array(samples.length), a = 1 - Math.exp(-2*Math.PI*1800/musicRate);
    let low = 0;
    for (let i = 0; i < out.length; ++i)
    {
        low += a*(samples[i] - low);
        out[i] = samples[i] + .18*(low - samples[i]);
    }
    return out;
}

// the kick voices: their hits drive the kick-triggered sidechain (pumpMode 'kick'), as do those of any other sound in a kick's place (instrument.kick)
const musicKickTypes = ['akick', 'boomkick', 'punchkick', 'woodkick'];

// THE KICKS as they are heard, which is what a part goes down under: { times, levels }, a hit's level how loud its curves and waves have the kick there,
// beside its own volume (1 at most). One at 0, as where a big build stops the kick for its last beat, is none at all, nor is any with the kick's own volume at
// 0. (Silenced from outside, options.silence, it is still one: see SILENCE.) looping: the loop's kicks again past the song's end, over the tail, so what rings
// over the wrap ducks on them, and the song's last moment eases out for the first
function musicKicks(song, layout, looping, tail)
{
    const hits = new Map, loop = layout.length - layout.loopStart;
    song.instruments.forEach((x, k) =>
    {
        if (!x.vol || !x.kick && !musicKickTypes.includes(x.type))
            return;
        const { vol } = musicCurves(song, layout, k, looping);
        for (const note of layout.notes)
        {
            // (just after it is struck: one played a little before its bar line is the new section's, and a curve that jumps there has arrived)
            const level = note.inst != k ? 0 : vol ? Math.min(1, vol(note.time + musicCurveRamp + musicMixGrid)/x.vol) : 1;
            level > .01 && hits.set(note.time, Math.max(level, hits.get(note.time) || 0));
        }
    });
    const once = [...hits], all = once.slice();
    for (let round = loop; looping && once.length && round < loop + tail; round += loop)
        all.push(...once.filter(([t]) => t >= layout.loopStart).map(([t, level]) => [t + round, level]));
    all.sort((a, b) => a[0] - b[0]);
    return { times: all.map(x => x[0]), levels: all.map(x => x[1]) };
}

// a track's key: the instrument but for its mix fields, its voice mode (which names a pack's
// hash), its notes as laid out (time, pitch, length, velocity, section gain), when each lets
// go under the pedal, where each is choked, the kicks it pumps on and how loud each is, what its cutoff follows
// (musicCurves), and the buffer's length and timing. Anything else that reaches the track belongs here.
function musicStemKey(instrument, renderCtx, notes, release, nextChoke, kicks, layout, length, changes, cutoffKey, nextMono, hpKey)
{
    const own = {};
    for (const k of Object.keys(instrument).sort())
        musicStemMix.includes(k) || (own[k] = instrument[k]);
    return JSON.stringify([own, instrumentVoiceMode(instrument, renderCtx), length, musicRate, layout.beatSamples, layout.stepSamples, layout.barSteps, // (the bar: shades and moving cutoffs count in bars)
        notes.map(n => [n.time, n.pitch, n.length, n.vel, n.gain, release.has(n) ? release.get(n) : null,
            instrument.chokeGroup ? nextChoke(instrument.chokeGroup, n.time) : nextMono ? nextMono(n.time) : null]),
        instrument.pump && instrument.pumpMode == 'kick' ? [kicks.times, kicks.levels] : null,
        cutoffKey, instrument.phaser ? [layout.loopStart, layout.loopEnd] : null,
        instrumentInfo(instrument).mute == 'chord' ? changes : null, hpKey || null]);
}

// THE SAMPLE LOOPS (the overnight 6 performance pass): plain functions, not loops inside
// musicBakeSteps. A generator that yields is resumed in its slow code and its loops must be
// entered again; a plain function runs at full speed from its first sample.

// (each returns how many samples it mixed, which is what the note costs the bake's mix budget)

// one buffer's stretch onto another
function musicAddAll(from, to, at, end)
{
    for (let i = at; i < end; ++i)
        to[i] += from[i];
}

// a render's stretch (from to end, counted from the note) into a track at a level. What falls
// past the track's end is dropped
function musicAdd(work, time, samples, amp, from, end)
{
    end = Math.min(end, work.length - time);
    for (let i = from; i < end; ++i)
        work[time + i] += samples[i]*amp;
    return Math.max(0, end - from);
}

// the same under the revised damper (a table of its fall, read at speed from sustain)
function musicAddDamped(work, time, samples, amp, from, end, sustain, speed, damper)
{
    end = Math.min(end, work.length - time);
    for (let i = from; i < end; ++i)
        work[time + i] += samples[i]*amp*damper[Math.round((i - sustain)*speed)];
    return Math.max(0, end - from);
}

// a mono voice's note (overnight 10): whole until its end (damped over endFade) or the next
// note (cut over nextFade), whichever silences it first
function musicAddMono(work, time, samples, amp, end, endFade, next, nextFade)
{
    const stop = Math.min(samples.length, end + endFade, next + nextFade, work.length - time), whole = Math.min(stop, end, next);
    let i = 0;
    for (; i < whole; ++i)
        work[time + i] += samples[i]*amp;
    for (; i < stop; ++i)
        work[time + i] += samples[i]*amp*Math.min(i < end ? 1 : 1 - (i - end)/endFade, i < next ? 1 : 1 - (i - next)/nextFade);
    return i;
}

// a render cut off: whole up to cut, then faded out in a line over fade
function musicAddCut(work, time, samples, amp, cut, fade)
{
    const end = Math.min(samples.length, cut + fade, work.length - time), whole = Math.min(end, cut);
    let i = 0;
    for (; i < whole; ++i)
        work[time + i] += samples[i]*amp;
    for (; i < end; ++i)
        work[time + i] += samples[i]*amp*(1 - (i - cut)/fade);
    return i;
}

// a track's stretch into the mix and the sends (right: null in mono; roomLeft: null with no reverb)
function musicMixStill(work, from, stop, l, r, send, left, right, sendLeft, sendRight, room, roomLeft, roomRight)
{
    if (!room && !send && right)
        for (let i = from; i < stop; ++i)
        {
            left[i] += work[i]*l;
            right[i] += work[i]*r;
        }
    else for (let i = from; i < stop; ++i)
    {
        const x = work[i];
        if (x)
        {
            left[i] += x*l;
            sendLeft[i] += x*l*send;
            room && (roomLeft[i] += x*l*room);
            if (right)
            {
                right[i] += x*r;
                sendRight[i] += x*r*send;
                room && (roomRight[i] += x*r*room);
            }
        }
    }
}

// the same, the gains moving (musicMixGains; from is at a multiple of its grid)
function musicMixMoving(work, from, stop, gains, left, right, sendLeft, sendRight, roomLeft, roomRight)
{
    for (let b = from; b < stop; b += musicMixGrid)
    {
        gains.read(b);
        const { l0, r0, s0, v0 } = gains, dl = (gains.l1 - l0)/musicMixGrid, dr = (gains.r1 - r0)/musicMixGrid,
            ds = (gains.s1 - s0)/musicMixGrid, dv = (gains.v1 - v0)/musicMixGrid, wet = roomLeft && (v0 || gains.v1), sent = s0 || gains.s1;
        // (each bus its own loop: a few places in memory at a time)
        const count = Math.min(stop, b + musicMixGrid) - b;
        for (let j = 0; j < count; ++j)
            left[b + j] += work[b + j]*(l0 + dl*j);
        if (sent)
            for (let j = 0; j < count; ++j)
                sendLeft[b + j] += work[b + j]*(l0 + dl*j)*(s0 + ds*j);
        if (wet)
            for (let j = 0; j < count; ++j)
                roomLeft[b + j] += work[b + j]*(l0 + dl*j)*(v0 + dv*j);
        if (!right)
            continue;
        for (let j = 0; j < count; ++j)
            right[b + j] += work[b + j]*(r0 + dr*j);
        if (sent)
            for (let j = 0; j < count; ++j)
                sendRight[b + j] += work[b + j]*(r0 + dr*j)*(s0 + ds*j);
        if (wet)
            for (let j = 0; j < count; ++j)
                roomRight[b + j] += work[b + j]*(r0 + dr*j)*(v0 + dv*j);
    }
}

function* musicBakeSteps(input, options = {})
{
    const mono = !!options.mono, shared = options.renders instanceof Map && options.renders,
        stemsOption = options.stems instanceof Map && options.stems,
        // what revised voices render with, fixed for the whole bake (a preview and its whole
        // song are handed the same one by musicLoad)
        renderCtx = options.renderCtx || musicRenderContext();
    // (options.laid: the song validated and laid out already, by musicLoad: once for every bake it starts)
    const song = options.laid ? options.laid.song : songValidate(input), layout = options.laid ? options.laid.layout : songLayout(song),
        windowed = options.from != null && !!options.ending && options.until > options.from, // (A WINDOW)
        until = !windowed && options.until > 0 ? Math.min(layout.length, Math.ceil(options.until)) : 0,
        ending = !!options.ending && !until,
        stems = !until && stemsOption, // (a preview stops part way: it neither keeps nor reads tracks)
        silence = new Set(options.silence || []),
        // (a window from a mix: each instrument's sign, +1 heard now and silent in the mix, -1 the other way, 0 the same)
        mixFrom = windowed && options.mix && options.mix.mix, was = mixFrom && new Set(options.mix.silence || []),
        signOf = k => !mixFrom ? (silence.has(k) ? 0 : 1) : silence.has(k) == was.has(k) ? 0 : silence.has(k) ? -1 : 1,
        bakeMark = stems ? (stems.bakes_ = (stems.bakes_ || 0) + 1) : 0, // (which bake used a track last)
        // (a section's curve can open a reverb send that starts at 0)
        reverb = song.instruments.some((i, k) => i.vol && (i.reverb || layout.sections.some(s => (song.sections[s.section].auto || []).some(a =>
            a.param == 'reverb' && (a.inst < 0 || a.inst == k) && a.points.some(p => p[1] > 0))))),
        // (a preview renders the master bus's limiter lookahead past its end, and drops it)
        tail = until ? Math.round(.003*musicRate) + 1 : Math.round(musicRate*(4 + (reverb ? 8*song.master.reverbSize : 0))),
        length = (until || layout.length) + tail; // (the song's own length is layout.length)
    // the stretch worked: the whole buffer, or a window's [from, to) from base (its warm-up) to stop (past to by
    // the limiter's lookahead; never the song's end, which a wobble would take for the loop's)
    const windowFrom = windowed ? Math.min(layout.length, Math.max(0, Math.floor(options.from))) : 0,
        windowTo = windowed ? Math.min(layout.length, Math.max(windowFrom, Math.ceil(options.until))) : 0,
        base = windowed ? Math.max(0, Math.floor((windowFrom - (options.warm ?? musicWindowWarm)*musicRate)/musicWindowGrid)*musicWindowGrid) : 0,
        worked = (!windowed ? length : windowTo + 2048 == layout.length ? windowTo + 2049 : Math.min(length, windowTo + 2048)) - base;
    yield;

    const channel = () => new Float32Array(worked);
    const left = channel(); yield;
    const right = mono ? left : channel(); if (!mono) yield;
    const sendLeft = channel(); yield;
    const sendRight = mono ? sendLeft : channel(); if (!mono) yield;
    // (the instrument's track, the song's length: a window makes one only for a track not in the cache)
    let work = windowed ? null : channel(); yield;
    const roomLeft = reverb && channel(); if (reverb) yield;
    const roomRight = reverb && (mono ? roomLeft : channel()); if (reverb && !mono) yield;

    // the kicks the kick-triggered ducking follows (a preview's are its song's)
    const kicks = musicKicks(song, layout, !ending, tail);

    // the pedal: when each pedalled note lets go (musicPedalReleases)
    const release = musicPedalReleases(song, layout);

    // CHOKE GROUPS (overnight 3): every hit in a group (instrument.chokeGroup: closed and open
    // hats, say) cuts whatever of the group still rings, the dry sound fading over 10 ms from
    // the next hit; hits at the same moment do not cut each other, and what has already
    // reached the echo or the reverb rings on. A looping bake also hears the next time round:
    // a hit ringing past the song's end is cut by the loop's first hits, where the fold puts it.
    const chokeFade = Math.round(.01*musicRate), chokeOnsets = [], muteFade = Math.round(.2*musicRate),
        // where a plucked or struck voice is muted (overnight 5): the chord changes; the loop's wrap
        // (a change at the song's end) only where the song loops: an ending rings out, a preview stops
        muteChanges = ending || until ? layout.chordChanges.filter(t => t < layout.length) : layout.chordChanges.slice(), round = layout.length - layout.loopStart;
    // (and the changes of the next time round, over the tail: what is struck before the seam rings up to the first of them)
    for (let by = round; !ending && !until && by < round + tail; by += round)
        muteChanges.push(...layout.chordChanges.filter(t => t > layout.loopStart).map(t => t + by));
    for (const note of layout.notes)
    {
        const g = song.instruments[note.inst].chokeGroup;
        g && song.instruments[note.inst].vol && (chokeOnsets[g] ||= []).push(note.time);
    }
    for (const list of chokeOnsets)
        if (list)
        {
            list.sort((a, b) => a - b);
            if (!ending && !until)
                list.push(...list.filter(t => t >= layout.loopStart).map(t => t + layout.length - layout.loopStart));
        }
    // the next hit in a group after a time, or Infinity (a binary search)
    const nextChoke = (g, time) =>
    {
        const list = chokeOnsets[g];
        let lo = 0, hi = list ? list.length : 0;
        while (lo < hi)
        {
            const mid = (lo + hi) >> 1;
            list[mid] <= time ? lo = mid + 1 : hi = mid;
        }
        return lo < (list ? list.length : 0) ? list[lo] : Infinity;
    };

    // MONO VOICES (overnight 10: instrumentInfo mono, the upright bass): a note rings until the
    // instrument's next onset, cut over 20 ms (as the hand stops the string to pluck again;
    // notes struck together do not cut each other), or is damped at its own end over 80 ms. A
    // looping bake hears the loop's first notes as the next after the song's end, as a choke.
    const monoFade = Math.round(.02*musicRate), monoRelease = Math.round(.08*musicRate), monoOnsets = new Map;
    for (const note of layout.notes)
        instrumentInfo(song.instruments[note.inst]).mono && (monoOnsets.get(note.inst) || monoOnsets.set(note.inst, []).get(note.inst)).push(note.time);
    for (const list of monoOnsets.values())
    {
        list.sort((a, b) => a - b);
        if (!ending && !until)
            list.push(...list.filter(t => t >= layout.loopStart).map(t => t + layout.length - layout.loopStart));
    }
    // the instrument's next onset after a time, or Infinity
    const nextMono = (k, time) =>
    {
        const list = monoOnsets.get(k) || [];
        let lo = 0, hi = list.length;
        while (lo < hi)
        {
            const mid = (lo + hi) >> 1;
            list[mid] <= time ? lo = mid + 1 : hi = mid;
        }
        return lo < list.length ? list[lo] : Infinity;
    };
    // STEP DAMPING (overnight 11: instrumentInfo stepDamp, the mallets): a note is damped where its
    // instrument next strikes a note a second from it (one or two semitones), over 80 ms, as a
    // vibes player damps a run's passing tones; a leap away, or the same note, lets it ring
    // (overnight 12: each instrument's strikes by pitch, each pitch's times in order, so a note looks only at the
    // pitches a second from it and finds the first strike after it in each by halving. Walking every later note up
    // to the next chord change was n² where no chord changes and no note a second away comes: a hostile mallet song)
    const stepFade = Math.round(.08*musicRate), stepNotes = new Map;
    for (const note of layout.notes)
        if (instrumentInfo(song.instruments[note.inst]).stepDamp)
        {
            const by = stepNotes.get(note.inst) || stepNotes.set(note.inst, new Map).get(note.inst);
            (by.get(note.pitch) || by.set(note.pitch, []).get(note.pitch)).push(note.time);
        }
    for (const [k, by] of stepNotes)
    {
        by.forEach(times => times.sort((a, b) => a - b));
        stepNotes.set(k, { pitches: [...by.keys()].sort((a, b) => a - b), by });
    }
    // the time of the instrument's first strike after a note a second from it, before a time, or Infinity
    const nextStep = (k, note, before) =>
    {
        const { pitches, by } = stepNotes.get(k) || { pitches: [] }, pitch = note.pitch;
        let first = Infinity, lo = 0, hi = pitches.length;
        while (lo < hi)
        {
            const mid = (lo + hi) >> 1;
            pitches[mid] < pitch - 3 ? lo = mid + 1 : hi = mid;
        }
        // (the pitches a little past a second each way, then a second exactly as it was: one or two semitones)
        for (; lo < pitches.length && pitches[lo] <= pitch + 3; ++lo)
        {
            if (!(Math.abs(pitches[lo] - pitch) >= .5 && Math.abs(pitches[lo] - pitch) <= 2.5))
                continue;
            const times = by.get(pitches[lo]);
            let a = 0, z = times.length;
            while (a < z)
            {
                const mid = (a + z) >> 1;
                times[mid] <= note.time ? a = mid + 1 : z = mid;
            }
            a < times.length && times[a] < first && (first = times[a]);
        }
        return first < before ? first : Infinity;
    };

    // THE WORK BUDGETS: the most rendering and mixing a bake does, in samples, so a small hostile file
    // cannot hold a machine for minutes. The render budget is spent by each new sound's whole length, the mix
    // budget (musicMixBudget) by what each note really mixes, up to where it is cut or damped. Both are past
    // any song the generator writes, at any tempo and extended to five minutes. (The most measured: 70 million
    // rendered, Ambient at 40 bpm, of 120; 340 million mixed, Lo-fi at 240 bpm, of a billion. The renders of a
    // short song are nearly a long one's: a Piano song of under two minutes makes 38 million, of 60.)
    // An instrument may spend all that is left but a share (musicBudgetShare of the whole) for each one
    // still to come, and always its own share: a song over a budget loses the later notes of its
    // hungriest parts, never the parts that happen to be baked last. How many notes were left out is
    // the result's dropped.
    const renderAll = Math.max(Math.min(12*length, 1.2e8), 48e6), renderShare = renderAll*musicBudgetShare, mixShare = musicMixBudget*musicBudgetShare;
    let renderBudget = renderAll, mixBudget = musicMixBudget, dropped = 0;
    const all = song.instruments.map((instrument, k) => ({ k, instrument, sign: signOf(k), notes: [] }));
    for (const note of layout.notes)
        note.time < length && all[note.inst].notes.push(note);
    const parts = all.filter(({ notes, instrument, sign }) => notes.length && instrument.vol && sign);
    for (const [turn, { k, instrument, sign, notes }] of parts.entries())
    {
        // the notes. A held note is rendered no longer than the buffer has room for; each
        // render is kept only until its last note, and the bake as a whole renders and mixes
        // no more than its budgets (a small hostile file can ask for hours of sound)
        const { drum, hold, damp, mute, whole, mono: monoVoice, stepDamp, tail: ringOut } = instrumentInfo(instrument), renders = new Map, uses = new Map, fade = Math.round(.12*musicRate),
            // (a sound shaped over its whole length (whole: a riser) is rendered whole even where a preview cuts it)
            held = note => whole ? note.length : Math.min(note.length, length - note.time),
            // a revised voice's render depends on the note's velocity tier as well
            rev2 = instrument.voiceRev == 2, bucket = note => rev2 ? musicVelBucket(note.vel) : 2,
            keyOf = note => (hold && !damp ? note.pitch + '/' + held(note) : note.pitch) + (rev2 ? '|' + bucket(note) : ''),
            // the revised damper: a raised-cosine fall, longer for a lower string (the felt
            // stops a thin high string at once, a heavy bass string over a moment): 100 ms at
            // A5 and above, 350 ms at A1 and below. One table, read at each note's own speed.
            damperMax = Math.round(.35*musicRate),
            damper = rev2 && damp ? Float32Array.from({ length: damperMax + 1 }, (_, i) => .5 + .5*Math.cos(Math.PI*i/damperMax)) : null,
            damperOf = pitch => Math.round(musicRate*(.1 + .25*Math.min(1, Math.max(0, (24 - pitch)/48))));
        // GLIDE (overnight 3; instrument.glide, a held voice that glides): a note that starts while
        // the instrument's previous note still sounds (or within half a step of its end) slides
        // from that note's pitch; its render is known by that pitch as well
        // (a voice may glide only across a step, its type's glideSpan in semitones: the slead's 5; a leap is struck)
        const glideFrom = new Map, glideSpan = (instrumentType(instrument.type) || {}).glideSpan ?? Infinity;
        if (instrument.glide > 0 && hold && rev2)
            notes.forEach((note, i) =>
            {
                const prev = notes[i - 1];
                prev && prev.time < note.time && prev.time + prev.length >= note.time - layout.stepSamples/2 && prev.pitch != note.pitch && Math.abs(prev.pitch - note.pitch) <= glideSpan && glideFrom.set(note, prev.pitch);
            });
        // SHADES (overnight 6): a revised voice's note struck again at the same pitch within two bars
        // takes the other of two shades, so a repeated note is not one sample stamped twice: the
        // render itself, or a copy of it a little darker (musicShade), made once
        const shaded = new Set;
        if (rev2 && !damp && (!drum || musicShadeDrums.includes(instrument.type)))
        {
            const before = new Map; // by pitch: the last strike's time, and its shade
            for (const note of notes)
            {
                const b = before.get(note.pitch), again = b && note.time - b[0] <= 2*layout.barSteps*layout.stepSamples;
                const shade = !again ? 0 : b[0] == note.time ? b[1] : 1 - b[1];
                shade && shaded.add(note);
                before.set(note.pitch, [note.time, shade]);
            }
        }
        const glideKey = note => glideFrom.has(note) ? '|g' + glideFrom.get(note) : '';
        for (const note of notes)
            for (const key of [keyOf(note) + glideKey(note), ...(shaded.has(note) ? [keyOf(note) + glideKey(note) + '|s'] : [])])
                uses.set(key, (uses.get(key) || 0) + 1);

        // what moves (the cutoff's curve is part of the track; the rest is mixed below)
        const curves = musicCurves(song, layout, k, !ending), gains = musicMixGains(curves, instrument, mono, base, sign);

        // the instrument cache: this track's key, and the track if it is kept (see musicStemKeep)
        const stemKey = stems && musicStemKey(instrument, renderCtx, notes, release, nextChoke, kicks, layout, length, muteChanges, curves.cutoffKey,
            monoVoice ? time => nextMono(k, time) : null, curves.hpKey);
        let stem = stemKey && stems.get(stemKey);
        // (what this instrument may spend: down to these the budgets may fall)
        const later = parts.length - 1 - turn, renderStop = Math.min(renderBudget - renderShare, later*renderShare),
            mixStop = Math.min(mixBudget - mixShare, later*mixShare);
        if (stem && (stem.render >= renderBudget - renderStop || stem.mix >= mixBudget - mixStop))
            stem = undefined; // (a fresh bake would have run out part way: render it as one)
        const budgetBefore = [renderBudget, mixBudget], droppedBefore = dropped;
        if (stem)
        {
            stems.delete(stemKey), stems.set(stemKey, stem); // (the newest last)
            stem.bake = bakeMark;
            renderBudget -= stem.render, mixBudget -= stem.mix;
            yield;
        }
        else
            for (let at = 0, made = work ||= new Float32Array(length); at < length; at += 262144)
            {
                made.fill(0, at, Math.min(length, at + 262144));
                yield;
            }
        let done = 0; // samples of work since the last yield
        // (a render kept between bakes is known by everything that made it)
        // a revised voice's renders are known also by its revision and resolved voice mode
        // (which names the sample pack's id, revision, content hash and decoder), never by a
        // requested pack id alone: a fallback render and a sampled one never share a key
        const sound = shared && instrument.type + '|' + instrument.knobs +
            (rev2 ? '|r2|' + instrumentVoiceMode(instrument, renderCtx) : '') + (instrument.glide ? '|gl' + instrument.glide : '');
        for (const note of stem ? [] : notes)
        {
            if (mixBudget <= mixStop)
            {
                ++dropped; // past the budget (see THE WORK BUDGETS)
                continue;
            }
            const key = keyOf(note) + glideKey(note);
            let samples = renders.get(key);
            if (!samples)
            {
                if (renderBudget <= renderStop)
                {
                    ++dropped; // past the budget: this instrument's new sounds are silent from here
                    continue;
                }
                const kept = shared && sound + '|' + note.pitch + '|' + held(note) + (rev2 ? '|' + bucket(note) : '') + glideKey(note);
                samples = shared && shared.get(kept);
                if (samples)
                    shared.delete(kept), shared.set(kept, samples); // (the newest last: the oldest go first)
                else
                {
                    samples = yield* instrumentRenderSteps(instrument, note.pitch, held(note)/musicRate, bucket(note), renderCtx, glideFrom.get(note));
                    if (shared)
                    {
                        // (another bake running between this one's slices may have kept the same render: it is replaced, and counted once)
                        shared.size_ = (shared.size_ || 0) - (shared.get(kept) || []).length + samples.length;
                        shared.delete(kept), shared.set(kept, samples);
                        for (const [k, s] of shared)
                        {
                            if (shared.size_ <= (shared.keep_ || musicRenderKeep))
                                break;
                            shared.delete(k);
                            shared.size_ -= s.length;
                        }
                    }
                }
                renderBudget -= samples.length;
                renders.set(key, samples);
                yield;
            }
            uses.set(key, uses.get(key) - 1);
            uses.get(key) || renders.delete(key);
            if (shaded.has(note))
            {
                const dark = key + '|s', plain = samples;
                samples = renders.get(dark);
                if (!samples)
                    samples = musicShade(plain), renderBudget -= samples.length; // (a copy costs what a render does)
                renders.set(dark, samples);
                uses.set(dark, uses.get(dark) - 1);
                uses.get(dark) || renders.delete(dark);
            }
            // the note's amplitude: its velocity, and its section's dynamics (if any)
            const amp = note.gain === undefined ? note.vel : note.vel*note.gain;
            let mixed; // how many samples of it were mixed
            if (damper)
            {
                // the revised damper: held until the key (or the pedal) lets go, then a
                // raised-cosine fall
                const sustain = release.has(note) ? release.get(note) - note.time : note.length, fall = damperOf(note.pitch),
                    end = Math.min(samples.length, sustain + fall), hold = Math.min(end, sustain), speed = damperMax/fall;
                mixed = musicAdd(work, note.time, samples, amp, 0, hold) +
                    musicAddDamped(work, note.time, samples, amp, hold, end, sustain, speed, damper);
            }
            else if (damp)
            {
                // the damper: the whole ring, faded out over 120 ms from the note's end (or
                // where the pedal lets it go)
                const sustain = release.has(note) ? release.get(note) - note.time : note.length;
                mixed = musicAddCut(work, note.time, samples, amp, sustain, fade);
            }
            else if (monoVoice)
                mixed = musicAddMono(work, note.time, samples, amp, note.length, monoRelease, nextMono(k, note.time) - note.time, monoFade);
            else if (mute == 'chord' && (muteChanges.length || stepDamp))
            {
                // overnight 5: rings until the first chord change half a beat or more after its
                // start (a pickup rings into the new chord), then is muted over 200 ms
                // (a voice whose notes are held is never muted before a note's written end: a tune may tie over the change)
                const changes = muteChanges, after = note.time + layout.beatSamples/2;
                let lo = 0, hi = changes.length;
                while (lo < hi) { const mid = (lo + hi) >> 1; changes[mid] < after ? lo = mid + 1 : hi = mid; }
                const change = lo < changes.length ? Math.max(changes[lo], hold ? note.time + note.length : 0) : Infinity, step = Math.min(stepDamp ? nextStep(k, note, change) : Infinity, ringOut ? note.time + note.length + ringOut(instrument.knobs || [])*musicRate : Infinity);
                // (overnight 11: or damped sooner, where its voice next strikes a second away)
                mixed = step < change ? musicAddCut(work, note.time, samples, amp, step - note.time, stepFade) : musicAddCut(work, note.time, samples, amp, change - note.time, muteFade);
            }
            else if (instrument.chokeGroup)
            {
                // choked: cut at the group's next hit, over chokeFade
                mixed = musicAddCut(work, note.time, samples, amp, nextChoke(instrument.chokeGroup, note.time) - note.time, chokeFade);
            }
            else
                mixed = musicAdd(work, note.time, samples, amp, 0, samples.length);
            mixBudget -= mixed;
            if ((done += mixed) > effectSlice)
            {
                done = 0;
                yield;
            }
        }
        yield;

        // the grit, before the filter (which then shapes the harmonics it makes)
        if (!stem && instrument.grit > 0)
            yield* effectGritSteps(work, instrument.grit);

        // the filter: one, on whatever moves the cutoff (a curve, a movement, the section's sweep)
        if (!stem && curves.cutoff)
        {
            yield* effectFilterSteps(work, curves.cutoff, instrument.peak);
            yield;
        }

        // the phaser, after the filter: a sweep every two bars
        if (!stem && instrument.phaser > 0)
            yield* effectPhaserSteps(work, instrument.phaser, 2*layout.barSteps*layout.stepSamples, layout.loopStart, layout.loopEnd);

        if (!stem && (curves.hp || instrument.hp > 0))
            yield* effectHighpassSteps(work, curves.hp || instrument.hp);

        // the gated reverb (overnight 3), on this instrument's own hits
        !stem && instrument.gate > 0 && (yield* effectGateSteps(work, notes.map(n => n.time).sort((a, b) => a - b), instrument.gate));

        // (a part that follows the kick stays up where there is none)
        if (!stem && instrument.pump)
            yield* (instrument.pumpMode == 'kick'
                ? effectSidechainSteps(work, kicks.times, instrument.pump, layout.beatSamples, instrument.pumpBack, kicks.levels)
                : effectPumpSteps(work, layout.beatSamples, instrument.pump));

        // the track kept for the next bake, if it was made whole (no budget ran out on it)
        if (stemKey && !stem && dropped == droppedBefore)
        {
            const entry = { track: work.slice(0, length), render: budgetBefore[0] - renderBudget, mix: budgetBefore[1] - mixBudget, bake: bakeMark };
            // (a track another bake kept meanwhile is replaced, and counted once)
            stems.size_ = (stems.size_ || 0) - (stems.has(stemKey) ? length : 0) + length;
            stems.delete(stemKey), stems.set(stemKey, entry);
            for (const [k, v] of stems)
            {
                if (stems.size_ <= (stems.keep_ || musicStemKeep))
                    break;
                if (v.bake == bakeMark)
                    continue; // (this bake's own tracks stay)
                stems.delete(k);
                stems.size_ -= v.track.length;
            }
            stems.size_ > (stems.keep_ || musicStemKeep) && (stems.delete(stemKey), stems.size_ -= length); // (it does not fit)
            yield;
        }

        // into the mix and the echo (with optional seamless stereo chorus; gains: the mix moves). The track as
        // worked (a window's stretch of it: every place in it counted from base, and the waves timed to match)
        const track = (stem ? stem.track : work).subarray(base, base + worked), loopStart = layout.loopStart - base,
            level = instrument.vol*(instrument.trim || 1)*sign, // (trim: the voice's own level, apart from the volume a person sets)
            l = level*(mono ? 1 : 1 - instrument.pan), r = level*(1 + instrument.pan),
            send = instrument.echo, room = instrument.reverb;
        if (!mono && (instrument.chorus > 0 || instrument.ensemble > 0))
            yield* effectChorusMixSteps(track, left, right, sendLeft, sendRight, roomLeft, roomRight,
                gains ? 1 : l, gains ? 1 : r, send, room, instrument.chorus, loopStart, layout.length - base, gains, instrument.ensemble);
        else if (gains)
            for (let at = 0; at < worked; at += effectSlice)
            {
                const stop = Math.min(worked, at + effectSlice);
                if (effectSilent(track, at, stop))
                    continue;
                musicMixMoving(track, at, stop, gains, left, mono ? null : right, sendLeft, sendRight, reverb ? roomLeft : null, roomRight);
                yield;
            }
        else
            for (let at = 0; at < worked; at += effectSlice)
            {
                const stop = Math.min(worked, at + effectSlice);
                if (effectSilent(track, at, stop))
                    continue;
                musicMixStill(track, at, stop, l, r, send, left, mono ? null : right, sendLeft, sendRight, room, roomLeft, roomRight);
                yield;
            }
    }

    // the echo (a window's from its first beat, so the repeats duck on the song's beats)
    const beat = Math.ceil(base/layout.beatSamples)*layout.beatSamples - base, onBeat = b => beat ? b.subarray(beat) : b,
        echoLeft = onBeat(left), echoSendLeft = onBeat(sendLeft);
    yield* effectEchoSteps(echoSendLeft, mono ? echoSendLeft : onBeat(sendRight), echoLeft, mono ? echoLeft : onBeat(right), song.master.echoSteps*layout.stepSamples,
        song.master.echoFeedback, layout.beatSamples, song.master.echoPump, song.master.echoTone ?? 1);
    // (a window with nothing sent to the room: none)
    if (reverb && !(windowed && effectSilent(roomLeft, 0, worked) && (mono || effectSilent(roomRight, 0, worked))))
    {
        // (overnight 9: the room answers reverbPre seconds after the hit, its attack clear of the room)
        const pre = Math.round((song.master.reverbPre || 0)*musicRate);
        if (pre > 0)
            for (const room of mono ? [roomLeft] : [roomLeft, roomRight])
            {
                room.copyWithin(pre, 0, room.length - pre), room.fill(0, 0, pre);
                yield;
            }
        if (song.master.reverbCut > 0)
        {
            yield* effectHighpassSteps(roomLeft, song.master.reverbCut);
            if (!mono)
                yield* effectHighpassSteps(roomRight, song.master.reverbCut);
        }
        // (a room that pumps is made by itself, goes down under each kick, and then joins the mix)
        const pumps = song.master.roomPump > 0 && kicks.times.length, wetLeft = pumps ? new Float32Array(left.length) : left, wetRight = !pumps ? right : mono ? wetLeft : new Float32Array(right.length);
        yield* (song.master.reverbMode == 'plate' ?
            effectPlateSteps(roomLeft, roomRight, wetLeft, wetRight, song.master.reverbSize, song.master.reverbDamp, layout.loopStart - base, layout.length - base) :
            effectReverbSteps(roomLeft, roomRight, wetLeft, wetRight, song.master.reverbSize, song.master.reverbDamp));
        if (pumps)
            for (const [wet, out] of mono ? [[wetLeft, left]] : [[wetLeft, left], [wetRight, right]])
            {
                yield* effectSidechainSteps(wet, kicks.times.map(t => t - base), song.master.roomPump, layout.beatSamples, .85, kicks.levels);
                for (let at = 0; at < out.length; at += effectSlice)
                {
                    musicAddAll(wet, out, at, Math.min(out.length, at + effectSlice));
                    yield;
                }
            }
    }

    // fold the tail onto the loop (in slices so large reverb tails never stall a frame;
    // a preview has none)
    const end = until || layout.length, loopLength = end - layout.loopStart;
    for (let at = 0; !ending && !until && at < tail; at += effectSlice)
    {
        const stop = Math.min(tail, at + effectSlice);
        for (let i = at; i < stop; ++i)
        {
            const to = layout.loopStart + i%loopLength;
            left[to] += left[end + i];
            mono || (right[to] += right[end + i]);
        }
        yield;
    }

    // (the master bus's preview is processed with its lookahead, then cut back to until)
    const keep = ending ? worked : end, span = until ? length : keep,
        processed = mono ? [left.subarray(0, span)] : [left.subarray(0, span), right.subarray(0, span)],
        both = [processed[0], processed[mono ? 0 : 1]];
    // (a window from a mix: that mix added)
    for (let c = 0; mixFrom && c < processed.length; ++c)
    {
        const mine = processed[c], theirs = mixFrom[c];
        for (let i = 0; i < worked; ++i)
            mine[i] += theirs[base + i];
        yield;
    }
    if (options.premaster)
        return { samples: processed, layout, song, dropped };
    const kept = options.keepMix && !windowed && !until ? { mix: processed.map(x => x.slice()), silence: [...silence] } : {};
    const gain = yield* musicFinishSteps(...both, song, layout, !ending && !until ? { start: layout.loopStart, end } : null, base);
    if (windowed)
        return { samples: processed.map(s => s.subarray(windowFrom - base, windowTo - base)), layout, song, gain, dropped, from: windowFrom };
    const samples = processed.map(s => s.subarray(0, keep));
    if (!ending)
        return { samples, layout, song, gain, dropped, ...kept };

    // the ring-out: trimmed where it falls under -80 dB, the last second of it faded
    let last = keep;
    while (last > end && Math.abs(both[0][last - 1]) < 1e-4 && Math.abs(both[1][last - 1]) < 1e-4)
        --last;
    const fade = Math.min(musicRate, last - end), out = samples.map(s => s.subarray(0, last));
    for (const s of out)
        for (let i = 0; i < fade; ++i)
            s[last - fade + i] *= .5 + .5*Math.cos(Math.PI*(i + 1)/fade);
    return { samples: out, layout, song, gain, dropped, ...kept };
}

// the master's work on a mix (in place; mono: the same buffer twice): the tone, the wobble, the dust and the master
// bus (effects.js effectMasterSteps: overnight 4's, in its fourth revision, overnight 9's). loop: {start, end} for a
// looping bake, else null; base: where the buffers start in the song (a window's). Returns the master's gain.
function* musicFinishSteps(left, right, song, layout, loop = null, base = 0)
{
    yield* effectToneSteps(left, right, song.master.tone, loop);
    yield* effectWobbleSteps(left, right, song.master.wobble, layout.loopStart - base, layout.length - base);
    yield* effectDustySteps(left, right, song.master.dusty, base, loop);
    return yield* effectMasterSteps(left, right, song.master.drive, song.master.glue || 0, song.master.loudness || 0, loop, { eq: song.master.eq });
}

// bake a song at once
function musicBake(input, options)
{
    for (const steps = musicBakeSteps(input, options);;)
    {
        const s = steps.next();
        if (s.done)
            return s.value;
    }
}
