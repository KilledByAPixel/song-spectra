'use strict';

// Quick start: a preview bake (options.until) and note renders kept between bakes
// (options.renders), and musicLoad playing the preview then handing over to the whole
// song, through a pretend AudioContext that records what is scheduled.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { loadAll, seeded, playerFiles, generatorFiles } = require('./load.js');
const { generate, reroll, musicBake, musicRate } = loadAll(['generate', 'reroll', 'musicBake', 'musicRate']);

// a lo-fi song with every master effect on: echo, reverb, tone and tape wobble
const lofi = () =>
{
    const song = generate('lofi', {}, seeded(7));
    Object.assign(song.master, { wobble: .4, tone: .5 });
    return song;
};

test('a preview is the whole bake\'s sound up to the loop point, at its own loudness', () =>
{
    // (up to the intro's last 100 ms: there the bus eases the intro into the loop's own state, effects.js)
    const song = lofi(), whole = musicBake(song), until = Math.min(whole.layout.loopStart - Math.round(.1*musicRate), 6*musicRate);
    const preview = musicBake(song, { until });
    assert.strictEqual(preview.samples[0].length, until);
    assert.ok(preview.gain > 0 && whole.gain > 0);
    const ratio = whole.gain/preview.gain;
    let worst = 0;
    for (let c = 0; c < 2; ++c)
        for (let i = 0; i < until; ++i)
            worst = Math.max(worst, Math.abs(preview.samples[c][i]*ratio - whole.samples[c][i]));
    assert.ok(worst < 1e-5, `differs by ${worst}`);
});

test('a preview longer than the song is the whole bake', () =>
{
    const song = generate('chiptune', {}, seeded(3)), whole = musicBake(song);
    assert.deepStrictEqual(musicBake(song, { until: 1e9 }).samples[0].length, whole.samples[0].length);
});

test('renders kept between bakes give the same samples as a fresh bake', () =>
{
    const renders = new Map, song = lofi(), next = reroll(song, 'drums', seeded(4));
    musicBake(song, { until: 4*musicRate, renders });
    musicBake(song, { renders });
    assert.ok(renders.size > 0);
    assert.deepStrictEqual(musicBake(next, { renders }).samples, musicBake(next).samples);
});

// a pretend Web Audio: a clock that is set by hand, and every start and stop recorded
function audio()
{
    const log = [];
    const param = () => ({ value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime(v, t) { this.ramp = [v, t]; } });
    const context =
    {
        currentTime: 0, state: 'running', destination: {},
        resume: () => Promise.resolve(),
        createGain: () => ({ gain: param(), connect: x => x }),
        createBuffer: (channels, length) => ({ length, getChannelData: () => ({ set() {} }) }),
        createBufferSource()
        {
            const source = { connect: x => x, start(when, offset) { log.push({ start: when, offset, length: source.buffer.length, loop: !!source.loop, fader: source.fader }); },
                stop(when) { log.push({ stop: when, length: source.buffer.length }); } };
            return source;
        },
    };
    return { context, log };
}

const source = [...playerFiles, 'playback'].map(f => fs.readFileSync(path.join(__dirname, '../src/player', f + '.js'), 'utf8')).join('\n') + '\n' +
    generatorFiles.map(f => fs.readFileSync(path.join(__dirname, '../src/generator', f + '.js'), 'utf8')).join('\n');
const player = () => new Function(source + '\nreturn { musicLoad, generate };')();

test('quick: a play starts on the preview, then the whole song takes over where it is', () =>
{
    const { musicLoad, generate } = player(), { context, log } = audio();
    const song = generate('techno', {}, seeded(5)), events = [];
    const music = musicLoad(song, { manual: true, quick: true, context,
        onpreview: () => events.push('preview'), onready: () => events.push('ready') });
    music.play();
    assert.strictEqual(music.playing, false); // nothing to play yet
    while (!music.preview)
        music.bakeStep(50);
    assert.deepStrictEqual(events, ['preview']);
    assert.strictEqual(music.playing, true);
    const first = log.find(e => 'start' in e);
    assert.deepStrictEqual([first.start, first.offset, first.loop], [0, 0, false]);
    assert.ok(first.length < music.preview*musicRate + 1 && music.preview >= 6);

    context.currentTime = 2.5; // the preview has played this long when the song is ready
    assert.ok(Math.abs(music.time - 2.5) < 1e-9);
    while (!music.bakeStep(50));
    assert.deepStrictEqual(events, ['preview', 'ready']);
    const handOver = log.filter(e => 'start' in e)[1], stopped = log.find(e => 'stop' in e);
    assert.ok(handOver.loop && handOver.length == music.layout.length);
    assert.ok(Math.abs(handOver.start - 2.55) < 1e-9 && Math.abs(handOver.offset - 2.55) < 1e-9, 'in step, a moment ahead');
    assert.ok(stopped.length == first.length && stopped.stop > 2.55, 'the preview fades out after');
    assert.ok(Math.abs(music.time - 2.5) < 1e-9 && music.playing);
});

test('quick: a play from past the preview waits for the whole song', () =>
{
    const { musicLoad, generate } = player(), { context, log } = audio();
    const song = generate('techno', {}, seeded(6)), music = musicLoad(song, { manual: true, quick: true, context });
    while (!music.preview)
        music.bakeStep(50);
    music.play((music.preview + 5)*song.bpm/60); // (five seconds past it)
    assert.strictEqual(log.length, 0);
    while (!music.bakeStep(50));
    assert.strictEqual(log.length, 1);
    assert.ok(log[0].loop && log[0].offset > music.preview);
});

test('a stop fades out rather than cutting off', () =>
{
    const { musicLoad, generate } = player(), { context, log } = audio();
    const music = musicLoad(generate('chiptune', {}, seeded(8)), { manual: true, context });
    while (!music.bakeStep(50));
    music.play();
    context.currentTime = 1;
    music.stop();
    assert.strictEqual(music.playing, false);
    assert.ok(Math.abs(log.find(e => 'stop' in e).stop - 1.015) < 1e-9);
});

// (the final review: a preview held at its last bar line, the song not yet ready, reported time running on
// through the silence, so the bench's playhead ran ahead and the DJ's song ended early by the stall)
test('quick: while a preview is held at its bar line, time holds there and the stall is counted', () =>
{
    const { musicLoad, generate } = player(), { context, log } = audio();
    const song = generate('techno', {}, seeded(5)), music = musicLoad(song, { manual: true, quick: true, context });
    music.play();
    while (!music.preview)
        music.bakeStep(50);
    // (the player places bar lines on its own step grid, a fraction of a millisecond from bar*n: 2 ms is the tolerance)
    const bar = 4*60/song.bpm, heldAt = Math.floor((music.preview - .3)/bar)*bar, near = (a, b) => Math.abs(a - b) < 2e-3;
    context.currentTime = music.preview + 3; // the preview ran out, held 3 s and more: the song still baking
    assert.ok(near(music.time, heldAt), `time ${music.time} held at ${heldAt}`);
    const stall = context.currentTime - heldAt;
    assert.ok(near(music.stalled, stall), `stalled ${music.stalled} of ${stall}`);
    while (!music.bakeStep(50));
    const resumed = log.filter(e => 'start' in e)[1], baked = context.currentTime;
    assert.ok(near(resumed.offset, heldAt), 'resumed from the held bar');
    assert.ok(resumed.start > baked, 'the resume is scheduled a moment ahead');
    // (overnight 11: the resume is scheduled a moment ahead; until it sounds the time still holds at the bar
    // and the stall runs on to it, never past: time once stepped back 50 ms there, the stall 50 ms ahead)
    assert.ok(near(music.time, heldAt), `time ${music.time} still held at ${heldAt} until the resume`);
    assert.ok(near(music.stalled, stall), `stalled ${music.stalled} of ${stall} until the resume`);
    // through the hand-over, at 10 ms steps: time never runs backwards, nor faster than the clock; the
    // stall grows only up to the resume moment, and never faster than the clock
    let time = music.time, stalled = music.stalled;
    for (let i = 1; i <= 30; ++i)
    {
        context.currentTime = baked + i*.01;
        const t = music.time, w = music.stalled;
        assert.ok(t >= time - 1e-9 && t - time <= .01 + 1e-6, `time ${time} to ${t} at ${context.currentTime - baked} s`);
        assert.ok(w >= stalled - 1e-9 && w - stalled <= .01 + 1e-6, `stalled ${stalled} to ${w} at ${context.currentTime - baked} s`);
        context.currentTime >= resumed.start + 1e-6 && assert.ok(near(w, stall + resumed.start - baked), 'the stall stops at the resume');
        time = t, stalled = w;
    }
    // a second after the bake: the song has played from the held bar since the resume moment
    context.currentTime = baked + 1;
    assert.ok(near(music.time, heldAt + context.currentTime - resumed.start), `time ${music.time} runs from the held bar at the resume`);
    assert.ok(near(music.stalled, stall + resumed.start - baked), `the stall stays counted: ${music.stalled}`);
});

// (overnight 11: the song ready just before the preview's bar line, the resume falls a moment past it: the
// time runs up to the bar, holds there until the resume, and runs on; it never steps back)
test('quick: a song ready just before the preview\'s bar line resumes there, time never running backwards', () =>
{
    const { musicLoad, generate } = player(), { context, log } = audio();
    const song = generate('techno', {}, seeded(5)), music = musicLoad(song, { manual: true, quick: true, context });
    music.play();
    while (!music.preview)
        music.bakeStep(50);
    const bar = 4*60/song.bpm, heldAt = Math.floor((music.preview - .3)/bar)*bar, near = (a, b) => Math.abs(a - b) < 2e-3;
    context.currentTime = heldAt - .02; // 20 ms before the preview fades out at its bar line
    const before = music.time;
    assert.ok(near(before, heldAt - .02), `time ${before}`);
    while (!music.bakeStep(50));
    const resumed = log.filter(e => 'start' in e)[1], baked = context.currentTime;
    assert.ok(near(resumed.offset, heldAt) && resumed.start > heldAt, 'resumed from the held bar, past it');
    let time = music.time, stalled = music.stalled;
    assert.ok(near(time, before), `time ${time} where it was, ${before}`);
    for (let i = 1; i <= 20; ++i)
    {
        context.currentTime = baked + i*.005;
        const t = music.time, w = music.stalled;
        assert.ok(t >= time - 1e-9 && t - time <= .005 + 1e-6, `time ${time} to ${t} at ${context.currentTime - baked} s`);
        assert.ok(w >= stalled - 1e-9 && w - stalled <= .005 + 1e-6, `stalled ${stalled} to ${w}`);
        time = t, stalled = w;
    }
    context.currentTime = baked + 1;
    assert.ok(near(music.time, heldAt + context.currentTime - resumed.start), `time ${music.time}`);
    assert.ok(near(music.stalled, resumed.start - heldAt), `stalled ${music.stalled}`);
});

// (overnight 11's review: a mute's load took over from the one playing by stopping it (a 15 ms fade) and starting
// at full level at once, so for those 15 ms the two near-identical mixes were heard together, up to twice the level
// (a +6 dB burst, clipped), and the new one started a little late (at a time already past). Now music.play(beat,
// other) takes over from another load of the song playing on the same context as a hand-over does: a moment ahead,
// where that one is then, the one fading out as the other fades in, so the two never add past full level)
// a pretend Web Audio that keeps every automation of every fader, so a level can be read at any time
function automatedAudio()
{
    const log = [];
    const param = () => ({ value: 1, events: [],
        cancelScheduledValues(t) { this.events = this.events.filter(e => e.t < t); },
        setValueAtTime(v, t) { this.events.push({ kind: 'set', v, t }); },
        linearRampToValueAtTime(v, t) { this.events.push({ kind: 'ramp', v, t }); },
        // (the level at time t: the events in time order, as Web Audio plays them)
        at(t)
        {
            let v = 1, from = -Infinity;
            for (const e of [...this.events].sort((a, b) => a.t - b.t))
            {
                if (e.t > t)
                    return e.kind == 'ramp' ? v + (e.v - v)*(t - from)/(e.t - from) : v;
                v = e.v, from = e.t;
            }
            return v;
        } });
    const context =
    {
        currentTime: 0, state: 'running', destination: {},
        resume: () => Promise.resolve(),
        createGain: () => ({ gain: param(), connect: x => x }),
        createBuffer: (channels, length) => ({ length, getChannelData: () => ({ set() {} }) }),
        createBufferSource()
        {
            const source = { connect: x => (source.fader = x, x), start(when, offset) { source.when = when, source.offset = offset; log.push(source); }, stop(when) { source.end = when; } };
            return source;
        },
    };
    // the level a source plays at, time t (0 before it starts and after it stops)
    const level = (s, t) => t < s.when || s.end != null && t >= s.end ? 0 : s.fader.gain.at(t);
    return { context, log, level };
}

test('a load taking over from another of the song playing (the bench\'s mute) crossfades there, a moment ahead, never past full level', () =>
{
    const { musicLoad, generate } = player(), { context, log, level } = automatedAudio();
    const song = generate('techno', {}, seeded(5));
    const old = musicLoad(song, { manual: true, context, ending: true });
    while (!old.bakeStep(50));
    old.play();
    context.currentTime = 10;
    const was = old.time, next = musicLoad(song, { manual: true, context, ending: true, silence: [0] });
    while (!next.bakeStep(50));
    next.play(old.position, old);
    const [a, b] = log;
    assert.ok(b && b.when >= context.currentTime + .02, `the new one is scheduled ahead of now (${b && b.when}), not at a time already past`);
    assert.ok(Math.abs(b.offset - (was + b.when - context.currentTime)) < 1e-9, `in step with the old one there (${b.offset})`);
    assert.ok(!old.playing && next.playing && Math.abs(next.time - was) < 1e-9, 'the new one is the music now, at the same place');
    let most = 0;
    for (let t = context.currentTime; t < b.when + 1; t += 1e-3)
        most = Math.max(most, level(a, t) + level(b, t));
    assert.ok(most <= 1 + 1e-9, `the two together never past full level (${most})`);
    assert.ok(level(b, b.when + .5) == 1 && level(a, b.when + .5) == 0 && a.end <= b.when + .5, 'then the new one alone, at full level');
    assert.ok(level(a, b.when - 1e-3) == 1, 'the old one plays on at full level until the hand-over');
});

// (overnight 11's final review: a mute clicked while the song rang out past its end took over at the place clamped to
// the song's end, the ring-out's start: it played again from there. The place is in the ring-out, and the whole song
// of an ending plays from there as from anywhere)
test('a load taking over from another in its ending\'s ring-out carries on there, never back to the ring-out\'s start', () =>
{
    const { musicLoad, generate } = player(), { context, log, level } = automatedAudio();
    const song = generate('techno', {}, seeded(1)); // (one that ends on a held chord: a stab's ring-out is under a second)
    const old = musicLoad(song, { manual: true, context, ending: true });
    while (!old.bakeStep(50));
    const seconds = old.layout.length/musicRate, end = old.samples[0].length/musicRate;
    assert.ok(end - seconds > 1, `a ring-out to take over in (${end - seconds} s)`);
    old.play();
    context.currentTime = seconds + .5;
    const was = old.time, next = musicLoad(song, { manual: true, context, ending: true, silence: [0] });
    assert.ok(old.playing && was > seconds, 'the old one rings out past the song\'s end');
    while (!next.bakeStep(50));
    next.play(old.position, old);
    const [a, b] = log;
    assert.ok(Math.abs(b.offset - (was + b.when - context.currentTime)) < 1e-9, `in step with the old one there (${b.offset}, not ${was + b.when - context.currentTime})`);
    assert.ok(next.playing && Math.abs(next.time - was) < 1e-9, `the new one is the music now, at the same place (${next.time}, not ${was})`);
    assert.ok(level(b, b.when + .5) == 1 && level(a, b.when + .5) == 0, 'then the new one alone');
    context.currentTime = end - .01;
    assert.ok(next.playing, 'it plays the ring-out on to its end');
    context.currentTime = end + .01;
    assert.ok(next.ended && !next.playing, 'and ends when the ring-out does, not a ring-out later');
});

// (overnight 11's review: the bench gave up a mute's bake while its window played, and cancel stopped the window, a
// drop to silence until the next mute's window was baked. cancel(true) gives up the bake only: the window plays on,
// and holds at its end, for the next load to take over from)
test('a load cancelled to play on keeps playing its window (and bakes no more); a plain cancel stops it', () =>
{
    const { musicLoad, generate } = player(), { context, log, level } = automatedAudio();
    const song = generate('techno', {}, seeded(5)), cache = { stems: new Map, renders: new Map };
    const whole = musicLoad(song, { manual: true, context, ending: true, ...cache });
    while (!whole.bakeStep(50));
    const beat = 40*song.bpm/60, windowed = () => musicLoad(song, { manual: true, context, ending: true, quick: true, window: true, quickBeat: beat, silence: [0], ...cache });
    for (const playOn of [true, false])
    {
        const m = windowed();
        while (!m.preview)
            m.bakeStep(50);
        assert.ok(m.previewFrom > 0 && !m.ready, 'a window');
        m.play(beat);
        const source = log[log.length - 1];
        assert.ok(m.playing && level(source, source.when + .5) == 1);
        m.cancel(playOn);
        for (let k = 0; k < 20; ++k)
            m.bakeStep(50);
        assert.ok(!m.ready, 'no more is baked');
        assert.strictEqual(m.playing, playOn, playOn ? 'it plays on' : 'it stops');
        assert.strictEqual(level(source, source.when + .5), playOn ? 1 : 0, playOn ? 'still heard' : 'faded out');
        m.stop();
    }
});

// (overnight 11's review: a fade out scheduled while a fade in is under way took the level now, or, with
// cancelAndHoldAtTime in Chrome, began at the last ramp's end, seconds early; now it goes on from the level the voice
// has then, with no jump)
test('a stop scheduled while a voice is still fading in falls from where it is then, with no jump', () =>
{
    const { musicLoad, generate } = player(), { context, log, level } = automatedAudio();
    const song = generate('techno', {}, seeded(5)), old = musicLoad(song, { manual: true, context, ending: true });
    while (!old.bakeStep(50));
    old.play();
    context.currentTime = 10;
    const next = musicLoad(song, { manual: true, context, ending: true });
    while (!next.bakeStep(50));
    next.play(old.position, old);
    const b = log[1], mid = b.when + .05;
    next.stop(.2, mid);
    const near = (a, x) => Math.abs(a - x) < 2e-3;
    assert.ok(near(level(b, mid - 1e-3), .49) && near(level(b, mid), .5), `still fading in up to then (${level(b, mid - 1e-3)}, ${level(b, mid)})`);
    assert.ok(near(level(b, mid + .1), .25) && level(b, mid + .2) == 0, `then down from there (${level(b, mid + .1)})`);
});
