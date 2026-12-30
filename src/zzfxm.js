'use strict';

///////////////////////////////////////////////////////////////////////////////
// zzfxm.js - a song as ZzFXM, the tiny music format of 13 KB games (JS13K)
//
// A tool's file, not the player's: a game plays the result with ZzFX and ZzFXM (zzfxm-player.js says where they are from).
//
// The notes are songLayout's, as heard, on the song's own steps: a ZzFXM row is a sixteenth. What is lost: swing and loose timing, sweeps, echo, room and
// the master. The sounds are ZzFX's: each part's is chosen by measuring one dry note of that part as this song has it (loudness, how fast it starts and
// dies away, how bright), and taking the ZzFX sound nearest to it (zzfxmVoice); a drum starts from a table fitted beforehand (tools/fit-zzfx.js).
//
// THE FORMAT (zzfxM's own source): [instruments, patterns, sequence, BPM]. A pattern is a list of channels, a channel [instrument, side, a note a row...]:
//   0 or nothing: what sounds goes on; 1 and up: a semitone each, 12 at the instrument's own frequency; -1: silence; a note's decimals: how much softer.
//   A channel plays one note at a time. The first channel's length is the pattern's. A sound rings on into the next pattern if its channel has the same
//   instrument there, all its rows written out: so a channel is left out of a pattern only where it is silent.
//
// SMALL (options.small): what a game can spare least last. Out go the second voice and the extra percussion; chords go down to their two telling notes (the
// bass has the root); the arp goes where a tune is sung, or stays where it is the hook. Kick, snare, hat, bass and tune always stay.
//
// Called from: the bench's Export ZzFXM and its Preview.
///////////////////////////////////////////////////////////////////////////////

// the drums' ZzFX sounds, by the voice they stand for (tools/fit-zzfx.js: the nearest found to our own at middling knobs)
const zzfxmDrums = /*FIT*/{
    akick: [1, 0, 290, 0.0041, 0.02, 0.12, 0, 0.73, -6.4, 0, 0, 0, 0, 0, 0, 0, 0, 0.33, 0.0018, 0, -3000],
    punchkick: [1, 0, 180, 0.0021, 0.001, 0.11, 0, 0.91, -3.2, 0, 0, 0, 0, 0, 0, 0, 0, 0.3, 0.11, 0, -260],
    woodkick: [1, 0, 64, 0.001, 0.001, 0.14, 0, 0.99, -0.18, 0, 0, 0, 0, 0.54, 0, 0, 0, 0.42, 0.0052, 0, -110],
    boomkick: [1, 0, 59, 0.0039, 0.001, 0.23, 0, 1, -0.19, 0, 0, 0, 0, 0.26, 0, 0, 0, 0.77, 0.0015, 0, -220],
    asnare: [1, 0, 330, 0.0022, 0.001, 0.1, 1, 3, 4.3, 0, 0, 0, 0, 10, 0, 0, 0, 0.44, 0.035, 0, -8100],
    punchsnare: [1, 0, 160, 0.0015, 0.017, 0.13, 0, 0.87, -3.4, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0.0036, 0, 3000],
    kitsnare: [1, 0, 440, 0.0017, 0.0045, 0.13, 0, 0.37, 1.9, 0, 0, 0, 0, 3.8, 0, 0, 0, 0.21, 0.046, 0, -3500],
    woodsnare: [1, 0, 240, 0.0034, 0.0012, 0.079, 0, 3, -1.9, 0, 0, 0, 0, 7.3, 0, 0, 0, 0.14, 0.035, 0, -3300],
    boomsnare: [1, 0, 75, 0.0081, 0.015, 0.096, 0, 2.3, -1.5, 0, 0, 0, 0, 0.073, 0, 0, 0, 0.17, 0.022, 0, 1700],
    clap: [1, 0, 590, 0.016, 0.013, 0.14, 4, 0.1, -0.34, 0, 0, 0, 0, 0, 0, 0, 0.027, 0.95, 0.011, 0, 610],
    ahat: [1, 0, 11000, 0, 0.0041, 0.019, 4, 0.1, 0.34, 0, 0, 0, 0, 0.2, 0, 0, 0, 0.24, 0.011, 0, 3100],
    kithat: [1, 0, 5900, 0.0051, 0.001, 0.14, 0, 1, -1.1, 0, 0, 0, 0, 1.5, 0, 0, 0, 0.62, 0.057, 0, 200],
    shaker: [1, 0, 8700, 0.0049, 0.0086, 0.043, 4, 0.57, 1.2, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0.0086, 0, 2200],
    crackle: [1, 0, 1400, 0.00079, 0.0016, 0.014, 4, 1.6, -5.1, 0, 0, 0, 0, 0, 0, 0, 0, 0.14, 0.0016, 0, 1200],
    cymbal: [1, 0, 3600, 0.000023, 1.6, 2.8, 4, 0.36, 2.4, 0, 0, 0, 0, 0, 0, 0, 0, 0.26, 0.27, 0, 2700],
    suscymbal: [1, 0, 1300, 0.031, 0.22, 1, 4, 3, -3.1, 0, 0, 0, 0, 0.89, 0, 0, 0, 0.65, 0.72, 0, -2200],
    tom: [1, 0, 250, 0.000002, 0.004, 0.14, 1, 0.74, -1.3, 0, 0, 0, 0, 0, 0, 0, 0, 0.33, 0.11, 0, -310],
    woodtom: [1, 0, 150, 0.0027, 0.001, 0.11, 0, 1, -0.055, 0, 0, 0, 0, 0, 0, 0, 0, 0.49, 0.042, 0, 300],
    tick: [1, 0, 740, 0.0078, 0.012, 0.053, 0, 2.3, -0.28, 0, 0, 0, 0, 0.39, 0, 0, 0, 0.24, 0.0024] }/*FIT*/;
// what a pitched voice may be made of: [shape, curve]; the rest is measured
const zzfxmShapes = [[0, 1], [0, .5], [1, 1], [1, 1.7], [2, 1], [0, 0]], zzfxmFilters = [0, 250, 400, 650, 1000, 1600, 2600, 4200];
// voices that go on for as long as they are held; the others die away by themselves
const zzfxmHeld = { sbass: 1, sub: 1, reese: 1, slead: 1, spad: 1, strings: 1, brass: 1, chip: 1, drone: 1 };

// a person's own sound (own.js) is held if it has a loop
const zzfxmGoesOn = x => musicPackRegistry.has(x.pack) && musicPackRegistry.get(x.pack).pack.zones.some(z => z.layers[0].loopStart !== undefined);

// how a sound goes: its loudest 50 ms (rms), when it is at its loudest, when it is 6, 12 and 25 dB under that (seconds from its start), and its spectrum
// from there, in half octaves (dB under the sum)
function zzfxmMeasure(x, rate = musicRate)
{
    const hop = Math.round(.005*rate), env = [];
    for (let i = 0; i + hop <= x.length; i += hop)
    {
        let sum = 0;
        for (let j = 0; j < hop; ++j) sum += x[i + j]*x[i + j];
        env.push(sum/hop);
    }
    const smooth = env.map((e, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 1); j <= Math.min(env.length - 1, i + 2); ++j) s += env[j], ++n; return s/n; });
    let top = 0;
    smooth.forEach((e, i) => e > smooth[top] && (top = i));
    const under = db => { const limit = smooth[top]*10**(-db/10); let i = smooth.length - 1; while (i > top && smooth[i] < limit) --i; return (i + 1)*hop/rate; };
    let loud = 0;
    for (let i = 0; i + 10 <= env.length || !i; ++i) loud = Math.max(loud, env.slice(i, i + 10).reduce((a, b) => a + b, 0)/10);
    // (the way up: when it is first within 2 dB of its loudest)
    const rise = smooth.findIndex(e => e >= smooth[top]*.63)*hop/rate;
    return { loud: Math.sqrt(loud), rise, fall6: under(6), fall12: under(12), fall25: under(25), bands: zzfxmBands(x, Math.max(0, Math.round(rise*rate)), rate) };
}
// the spectrum of 8192 samples from a place: the power of each of its 4096 frequencies
function zzfxmPower(x, from)
{
    const n = 8192, re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < n; ++i) re[i] = (x[from + i] || 0)*(.5 + .5*Math.cos(Math.PI*i/n)); // (from its start on: a drum is all there)
    for (let i = 1, j = 0; i < n; ++i) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { const t = re[i]; re[i] = re[j], re[j] = t; } }
    for (let size = 2; size <= n; size *= 2)
        for (let k = 0, half = size/2; k < half; ++k)
            for (let c = Math.cos(2*Math.PI*k/size), s = -Math.sin(2*Math.PI*k/size), a = k; a < n; a += size)
            {
                const b = a + half, r = re[b]*c - im[b]*s, q = re[b]*s + im[b]*c;
                re[b] = re[a] - r, im[b] = im[a] - q, re[a] += r, im[a] += q;
            }
    return re.subarray(0, n/2).map((r, i) => r*r + im[i]*im[i]);
}
// a spectrum in half octaves from 40 Hz up, dB under its sum; through: what a filter lets by of each frequency
function zzfxmHalves(power, rate, through)
{
    const bands = new Float64Array(18);
    for (let i = 1; i < power.length; ++i) { const band = Math.floor(2*Math.log2(i*rate/power.length/80)); band >= 0 && band < 18 && (bands[band] += power[i]*(through ? through[i] : 1)); }
    const all = bands.reduce((a, b) => a + b, 0) || 1;
    return [...bands].map(b => 10*Math.log10(b/all + 1e-6));
}
const zzfxmBands = (x, from, rate) => zzfxmHalves(zzfxmPower(x, from), rate);
// what ZzFX's low-pass lets by (zzfxG's own two poles at twice its number of Hz, quality 2)
const zzfxmThrough = zzfxmFilters.map(filter => filter && Float64Array.from({ length: 4096 }, (_, i) =>
{
    const w = 4*Math.PI*filter/musicRate, c = Math.cos(w), a = Math.sin(w)/4, v = Math.PI*i/4096, re = Math.cos(v), im = Math.sin(v),
        // (|H|^2 = |b0(1 + z)^2|^2 / |a0 + a1 z + a2 z^2|^2, z = e^-iv)
        top = ((1 - c)/2*(2 + 2*re))**2, x = 1 + a - 2*c*re + (1 - a)*Math.cos(2*v), y = 2*c*im - (1 - a)*Math.sin(2*v);
    return top/(x*x + y*y);
}));
// how unlike two spectra are: dB, what is loud in either counting most
const zzfxmUnlike = (a, b) => { let sum = 0, all = 0; a.forEach((x, i) => { const w = 10**(Math.max(x, b[i])/20); sum += w*Math.min(30, Math.abs(Math.max(x, -45) - Math.max(b[i], -45))), all += w; }); return sum/all; };

// one note of a part, dry, as loud as the song has it before its master (as written: none of its chance)
function zzfxmDry(song, i, pitch, seconds)
{
    const beat = 60/song.bpm, bars = Math.min(8, Math.ceil((seconds + 2)/beat/4)), mini = songValidate({ v: 1, bpm: song.bpm,
        instruments: [{ ...song.instruments[i], echo: 0, reverb: 0, chorus: 0, ensemble: 0, phaser: 0, move: [], pan: 0, glide: 0, vary: undefined }], patterns: [{ inst: 0, notes: [[0]] }], sections: [{ bars, patterns: [0] }], order: [0] }), layout = songLayout(mini);
    layout.notes = [{ ...layout.notes[0], time: 0, step: 0, pitch, length: Math.round(seconds*musicRate), vel: 1, gain: 1 }];
    return musicBake(mini, { laid: { song: mini, layout }, premaster: true, mono: true, ending: true }).samples[0];
}

// a part's ZzFX sound: [volume, 0, frequency, attack, sustain, release, shape, ...], how long it rings (seconds), and its base (the note that is pitch 0)
function zzfxmVoice(song, i, notes, held)
{
    const x = song.instruments[i], tidy = v => +v.toPrecision(2), sorted = notes.map(n => n.pitch).sort((a, b) => a - b), pitch = sorted[sorted.length >> 1];
    // (a drum of a person's own: the nearest of the table's)
    let fit = zzfxmDrums[x.type];
    if (x.type == 'ownhit')
    {
        const own = zzfxmMeasure(zzfxmDry(song, i, pitch, .2)), unlike = Object.values(zzfxmDrums).map(d => [zzfxmUnlike(own.bands, zzfxmMeasure(zzfxG(...d)).bands), d]);
        fit = unlike.reduce((a, b) => b[0] < a[0] ? b : a)[1];
    }
    if (fit)
    {
        // (a drum: the table's, tuned to this song's, then made as long and as loud)
        const own = zzfxmMeasure(zzfxmDry(song, i, pitch, .2)), tuned = by => fit.map((v, k) => v && (k == 2 || k == 8) ? tidy(v*by) : v);
        let sound = fit.slice(), was = zzfxmMeasure(zzfxG(...sound)), least = zzfxmUnlike(own.bands, was.bands) - .5;
        for (const by of [.5, .63, .8, 1.25, 1.6, 2])
        {
            const other = tuned(by), heard = zzfxmMeasure(zzfxG(...other)), unlike = zzfxmUnlike(own.bands, heard.bands);
            unlike < least && (least = unlike, sound = other, was = heard);
        }
        const long = Math.max(.5, Math.min(2, own.fall25/Math.max(.01, was.fall25)));
        for (const k of [4, 5, 18]) sound[k] && (sound[k] = tidy(sound[k]*long));
        const now = zzfxmMeasure(zzfxG(...sound));
        return { sound, gain: own.loud/(now.loud || 1), ring: (sound[3] || 0) + (sound[4] || 0) + (sound[5] ?? .1) + (sound[18] || 0), base: 12 - pitch, unlike: least };
    }
    const beat = 60/song.bpm, long = Math.min(4, Math.max(...notes.map(n => n.length))/musicRate), own = zzfxmMeasure(zzfxmDry(song, i, pitch, held ? Math.max(.5, Math.min(2, long)) : 1.5)), hz = 220*2**(pitch/12);
    // (its lowest note is 1 at least: whole octaves down from 220 Hz)
    const down = Math.max(0, Math.ceil((1 - 12 - sorted[0])/12)), frequency = +(220/2**down).toFixed(2), note = pitch + 12 + 12*down;
    let best = null, least = 1e9;
    for (const [shape, curve] of zzfxmShapes)
    {
        const power = zzfxmPower(zzfxG(1, 0, hz, 0, .2, 0, shape, curve), 0);
        zzfxmFilters.forEach((filter, k) =>
        {
            if (filter && filter*2 < hz*1.2)
                return;
            const unlike = zzfxmUnlike(own.bands, zzfxmHalves(power, musicRate, zzfxmThrough[k])) + (filter ? .3 : 0) + (curve == 1 ? 0 : .3);
            unlike < least && (least = unlike, best = [shape, curve, filter]);
        });
    }
    const [shape, curve, filter] = best, attack = own.rise > .012 ? tidy(own.rise) : 0, sound = held ?
        // (held: as long as its longest note; a shorter one is stopped)
        [1, 0, frequency, attack, tidy(Math.max(.05, long - attack)), .1] :
        // (dying away: fast to four tenths, then slower, as a string or a bar does)
        [1, 0, frequency, attack, 0, tidy(Math.max(.05, Math.min(3, own.fall25 - own.fall6*1.3)))];
    sound[6] = shape, sound[7] = curve;
    held || (sound[17] = .4, sound[18] = tidy(Math.max(.02, own.fall6*1.3 - attack)));
    filter && (sound[20] = -filter);
    const test = sound.slice(); test[2] = hz, held && (test[4] = Math.min(1, test[4]));
    return { sound, gain: own.loud/(zzfxmMeasure(zzfxG(...test)).loud || 1), ring: attack + (sound[4] || 0) + (sound[18] || 0) + sound[5], base: note - pitch, unlike: least };
}

// a list as short JavaScript: nothing for a zero, no zero before a point. (A comma after an empty last one: it counts)
const zzfxmText = list => '[' + list.map(v => Array.isArray(v) ? zzfxmText(v) : v ? String(v).replace(/^(-?)0\./, '$1.') : '').join() + (list.length && !Array.isArray(list[list.length - 1]) && !list[list.length - 1] ? ',' : '') + ']';

// a curve's value (section.auto) at a bar
const zzfxmCurve = (points, bar) => { const j = points.findIndex(p => p[0] > bar); return j < 0 ? points[points.length - 1][1] : !j ? points[0][1] : points[j - 1][1] + (points[j][1] - points[j - 1][1])*(bar - points[j - 1][0])/(points[j][0] - points[j - 1][0]); };

// song: from songValidate (songUnroll too). options: small; silence, the instruments left out; loop, only the loop (layout.js songLoopOnly); groove: its hook is
// a figure of the arp or the chords, no sung tune
// returns { song: [instruments, patterns, sequence, BPM], text (as JavaScript), channels, rows, from (the song's instrument each of its own stands for) }
function zzfxmSong(song, { small = false, silence = [], loop = false, groove = false, bars: most = zzfxmBars } = {})
{
    const layout = loop ? songLoopOnly(song).layout : songLayout(song), left = new Set(silence), perBar = layout.barSteps,
        // (a step of the song as it is written: rubato and a slowing end taken out)
        first = Math.round(layout.stepAt(loop ? layout.loopStart : 0)), stepOf = time => Math.round(layout.stepAt(time)) - first,
        blocks = layout.sections.filter(s => !loop || s.start >= layout.loopStart), total = blocks.reduce((sum, s) => sum + song.sections[s.section].bars, 0)*perBar,
        softer = small ? [0, .3, .6] : [0, .2, .4, .6, .8];

    // each part's notes: [row, rows, pitch, how loud]
    const parts = [];
    song.instruments.forEach((x, i) =>
    {
        if (left.has(i) || x.type == 'none' || !x.vol || small && [3, 8, 9].includes(i))
            return;
        let notes = layout.notes.filter(n => n.inst == i).map(n =>
        {
            const s = layout.sections[n.position], auto = (song.sections[s.section].auto || []).find(a => a.inst == i && a.param == 'vol'), bar = (layout.stepAt(n.time) - layout.stepAt(s.start))/perBar;
            const at = Math.max(0, Math.min(total - 1, stepOf(n.time)));
            return { at, rows: Math.max(1, stepOf(n.time + n.length) - at), pitch: n.pitch, length: n.length, vel: n.vel*(n.gain ?? 1)*(auto ? zzfxmCurve(auto.points, bar) : 1) };
        }).filter(n => n.vel > .02);
        notes.length && parts.push({ i, x, notes });
    });
    if (!parts.length)
        throw new Error('there is nothing to play: every part it would have is muted or silent');
    const has = i => parts.some(p => p.i == i), part = i => parts.find(p => p.i == i);
    if (small)
    {
        // (the arp is the hook, or there is no tune: it stays, and the chords go down to one note)
        const keep = groove || !has(5);
        !keep && has(7) && parts.splice(parts.indexOf(part(7)), 1);
        has(6) && (part(6).notes = zzfxmTelling(part(6).notes, has(4) ? part(4).notes : [], keep && has(7) ? 1 : 2));
    }

    // the channels: a part's notes, each to one that is free
    const instruments = [], from = [], channels = [];
    for (const { i, x, notes } of parts)
    {
        const drum = instrumentInfo(x).drum, held = !!zzfxmHeld[x.type] || x.type == 'own' && zzfxmGoesOn(x), voice = zzfxmVoice(song, i, notes, held), top = Math.max(...notes.map(n => n.vel)), mine = [], ring = Math.ceil(voice.ring/(layout.stepSamples/musicRate));
        voice.sound[0] = voice.gain*top;
        const voices = drum || i == 4 || small && i != 6 ? 1 : small ? 2 : 4, damped = instrumentInfo(x).hold;
        for (const n of notes.sort((a, b) => a.at - b.at || b.pitch - a.pitch))
        {
            const rows = drum ? 1 : n.rows;
            // (a free one; none: a new one, and past the most, the one whose note began first)
            let c = mine.find(c => c.until <= n.at) || (mine.length < voices ? null : mine.reduce((a, b) => b.last <= a.last ? b : a));
            c || mine.push(c = { instrument: instruments.length, side: Math.round(x.pan*5)/5, rows: new Array(total).fill(0), rings: new Array(total + 1).fill(0), until: 0, last: -1 });
            if (c.last == n.at)
                continue; // (two at once on one channel: the first, the higher, stays)
            const value = n.pitch + voice.base, soft = softer.reduce((a, b) => Math.abs(b - (1 - n.vel/top)) < Math.abs(a - (1 - n.vel/top)) ? b : a);
            c.rows[n.at] = value + soft;
            // (held longer than the note: stopped at its end, a next note stops it anyway)
            const end = n.at + rows, stops = !drum && held && ring > rows || !drum && !held && !small && damped && ring > rows*1.5 && rows > 1;
            stops && end < total && (c.rows[end] = -1);
            for (let k = n.at; k < Math.min(total, stops ? end : n.at + ring); ++k) c.rings[k] = 1;
            for (let k = stops ? end : n.at + ring; k < total && c.rings[k]; ++k) c.rings[k] = 0;
            c.until = drum ? n.at + 1 : end, c.last = n.at;
        }
        instruments.push(voice.sound), from.push(i);
        channels.push(...mine);
    }

    // the patterns: four bars each at most, one that has been there already used again
    const length = most*perBar, patterns = [], known = new Map, sequence = [];
    let at = 0;
    for (const s of blocks)
        for (let bars = song.sections[s.section].bars, b = 0; b < bars; b += most)
        {
            const to = at + Math.min(length, (bars - b)*perBar);
            const pattern = channels.map((c, k) =>
            {
                const rows = c.rows.slice(at, to);
                return k && !c.rings[at] && !rows.some(r => r) ? 0 : [c.instrument, c.side, ...rows];
            });
            while (pattern.length > 1 && !pattern[pattern.length - 1]) pattern.pop();
            const text = zzfxmText(pattern);
            known.has(text) || (known.set(text, patterns.length), patterns.push(pattern));
            sequence.push(known.get(text));
            at = to;
        }

    // (what a sound does not say is ZzFX's own default)
    for (const x of instruments)
        for (let k = 0; k < x.length; ++k)
            x[k] = x[k] ?? zzfxmDefaults[k];
    // the volumes: the fullest pattern, played, comes to just under full scale; two figures each
    const bpm = Math.round(song.bpm*10)/10, full = patterns.map((p, k) => [k, p.reduce((sum, c) => sum + (c ? instruments[c[0]][0]*c.slice(2).reduce((a, v) => a + (v > 0 ? 1 - v%1 : 0), 0)/c.length : 0), 0)]).reduce((a, b) => b[1] > a[1] ? b : a)[0];
    let peak = 0;
    for (const side of zzfxM(instruments, [patterns[full]], [0], bpm))
        for (const v of side) peak = Math.max(peak, Math.abs(v || 0));
    for (const x of instruments)
        x[0] = +(x[0]/(peak || 1)*.9).toPrecision(2) || .001;
    const out = [instruments, patterns, sequence, bpm];
    return { song: out, text: zzfxmOut(out), channels: channels.length, rows: total, from };
}
const zzfxmBars = 4; // (bars in a pattern)

// (a zero that is not the sound's own default is written: a randomness of 0, a curve of 0; and nothing where it is the default)
const zzfxmDefaults = [1, .05, 220, 0, 0, .1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
function zzfxmOut([instruments, patterns, sequence, bpm])
{
    const short = v => String(v).replace(/^(-?)0\./, '$1.'), sound = x => { const list = x.map((v, k) => v == zzfxmDefaults[k] ? '' : short(v)); while (list.length && !list[list.length - 1]) list.pop(); return '[' + list.join() + ']'; };
    // (a channel left out of a pattern: 0, which zzfxM takes as none)
    return `[[${instruments.map(sound).join()}],[${patterns.map(p => '[' + p.map(c => c ? zzfxmText(c) : 0).join() + ']').join()}],[${sequence.join()}],${bpm}]`;
}

// a chord's telling notes: not the root, which the bass has, but the third first, then the seventh, else the fifth; count of them
function zzfxmTelling(notes, bass, count)
{
    const by = new Map, out = [];
    for (const n of notes) by.has(n.at) ? by.get(n.at).push(n) : by.set(n.at, [n]);
    for (const [at, list] of by)
    {
        const under = bass.filter(b => b.at <= at).reduce((a, b) => !a || b.at >= a.at ? b : a, null), root = under ? under.pitch : Math.min(...list.map(n => n.pitch)),
            worth = n => ({ 3: 0, 4: 0, 10: 1, 11: 1, 7: 2, 6: 2, 9: 3, 5: 3, 2: 4, 8: 4, 1: 5, 0: 6 })[((n.pitch - root)%12 + 12)%12];
        const kept = []; // (one of each note of the scale)
        for (const n of list.sort((a, b) => worth(a) - worth(b) || a.pitch - b.pitch)) kept.length < count && !kept.some(k => (k.pitch - n.pitch)%12 == 0) && kept.push(n);
        out.push(...(list.length <= count ? list : kept));
    }
    return out;
}
