'use strict';

// DJ mode (src/bench/dj.js) and what it asks of playback.js, on stand-ins for the page and for Web Audio with a clock of
// its own: a song that fails to bake, pause against the browser, songs drawn ahead, a loop chosen during a preview.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { playerFiles, generatorFiles, seeded } = require('./load.js');

const read = (folder, files) => files.map(f => fs.readFileSync(path.join(__dirname, '../src', folder, f + '.js'), 'utf8')).join('\n');
const player = read('player', [...playerFiles, 'playback']), generator = read('generator', generatorFiles), dj = read('bench', ['dj']);

// an audio context whose changes of state come later, as a browser's do (settle), and which, as Chrome does, drops a
// resume() made before a suspend() has taken effect
function audio(state = 'running')
{
    const listeners = {}, sources = [], param = () =>
    {
        // (its automation, kept: silentBy asks it)
        const p = { value: 1, set: [], setValueAtTime(v, t) { p.set.push([v, t]); }, linearRampToValueAtTime(v, t) { p.set.push([v, t]); }, cancelScheduledValues(t) { p.set = p.set.filter(x => x[1] < t); } };
        return p;
    };
    let asked = null, waiting = [];
    const node = x => ({ connect: y => y, disconnect() {}, ...x });
    const context = {
        state, currentTime: 0, destination: {}, sampleRate: 44100, asks: 0,
        createGain: () => node({ gain: param() }),
        createAnalyser: () => node({ frequencyBinCount: 1024 }),
        createBuffer: (n, length) => { const rows = Array.from({ length: n }, () => new Float32Array(length)); return { numberOfChannels: n, length, getChannelData: c => rows[c] }; },
        createBufferSource: () => { const s = node({ connect: to => s.fader = to, start(when, offset) { Object.assign(s, { when, offset }); }, stop(at) { s.stopped = at; } }); sources.push(s); return s; },
        addEventListener: (type, f) => (listeners[type] ||= new Set).add(f),
        removeEventListener: (type, f) => listeners[type] && listeners[type].delete(f),
        suspend: () => (++context.asks, asked = 'suspended', Promise.resolve()),
        resume: () => new Promise(done => (++context.asks, waiting.push(done), asked != 'suspended' && (asked = 'running'))),
    };
    // the browser gets round to it, and to whatever is asked of it in answer
    const settle = async () =>
    {
        for (let i = 0; i < 5; ++i)
        {
            const to = asked;
            asked = null;
            to && to != context.state && change(to);
            await new Promise(r => setImmediate(r));
        }
    };
    // the state changes, whoever asked for it (a phone call: nobody)
    const change = to =>
    {
        context.state = to;
        to == 'running' && waiting.splice(0).forEach(done => done());
        context.onstatechange && context.onstatechange();
        [...listeners.statechange || []].forEach(f => f());
    };
    return { context, sources, settle, change };
}

// whether everything that has been started is silent from a time on (each source by its fader, or stopped, or not yet begun)
const silentFrom = (sources, t) => sources.every(s => s.stopped <= t || (([v, at]) => v === 0 && at <= t + 1e-6)([...s.fader.gain.set].sort((a, b) => a[1] - b[1]).at(-1) || [1, 0]));

// a page's own listeners: on(type, f, options), off(type, f), and fire(type, event)
function events()
{
    const all = [];
    return {
        on: (type, f, options) => all.some(x => x.type == type && x.f == f) || all.push({ type, f, once: options && options.once }),
        off: (type, f) => { const i = all.findIndex(x => x.type == type && x.f == f); i < 0 || all.splice(i, 1); },
        fire: (type, event = {}) => { for (const x of [...all].filter(x => x.type == type)) x.once && all.splice(all.indexOf(x), 1), x.f(event); },
        count: type => all.filter(x => x.type == type).length,
    };
}

///////////////////////////////////////////////////////////////////////////////
// playback.js

// four sections of one bar at 120: 2 s each
const song = { v: 1, bpm: 120, instruments: [{ type: 'akick' }, { type: 'sub' }], patterns: [{ inst: 0, notes: [[0], [4], [8]] }, { inst: 1, notes: [[0, 0, 14]] }],
    sections: [0, 1, 2, 3].map(k => ({ name: 'abcd'[k], bars: 1, patterns: [k % 2] })), order: [0, 1, 2, 3], loop: 1, loopEnd: 3 };
const longSong = { ...song, order: Array.from({ length: 16 }, (_, i) => i % 4), loop: 1, loopEnd: 15 }; // (32 s, long enough for a preview)
const near = (a, b, what) => assert(Math.abs(a - b) < .06, `${what}: ${a}, wanted ${b}`);
const loader = page => new Function('addEventListener', 'removeEventListener', player + '\nreturn { musicLoad, instrumentTypes, musicRate };')(page.on, page.off);
const baked = music => { while (!music.bakeStep(50)); return music; };
const previewed = music => { while (!music.preview) music.bakeStep(20); return music; };

test('a play waiting for a gesture lets go of the page\'s clicks and keys once the context runs, or the play is stopped', async () =>
{
    const page = events(), { musicLoad } = loader(page), { context, settle, change, sources } = audio('suspended');
    const music = baked(musicLoad(song, { manual: true, context }));
    music.play();
    assert.equal(page.count('keydown'), 1), assert.equal(page.count('pointerdown'), 1);
    await settle();
    assert.equal(context.state, 'running'), assert.equal(sources.length, 1, 'it plays');
    assert.equal(page.count('keydown') + page.count('pointerdown'), 0, 'no listener left behind');
    // (the page pauses: a key is not the player's to answer)
    change('suspended'), page.fire('keydown'), await settle();
    assert.equal(context.state, 'suspended');

    const other = audio('suspended'), stopped = baked(musicLoad(song, { manual: true, context: other.context }));
    stopped.play(), stopped.stop();
    assert.equal(page.count('keydown') + page.count('pointerdown'), 0, 'a stopped play waits for nothing');
});

test('a play waiting for a gesture starts when the page itself sets the context running', async () =>
{
    const page = events(), { musicLoad } = loader(page), { context, settle, change, sources } = audio('suspended');
    context.resume = () => new Promise(() => {}); // (refused for now)
    const music = baked(musicLoad(song, { manual: true, context }));
    music.play(), await settle();
    assert.equal(sources.length, 0);
    change('running');
    assert.equal(sources.length, 1), assert.equal(page.count('keydown'), 0);
});

test('a song says when what is baked of it runs out', () =>
{
    const { musicLoad } = loader(events()), { context } = audio(), music = musicLoad(longSong, { manual: true, quick: true, context });
    assert.equal(music.runsOutAt, undefined);
    context.currentTime = 5, music.play(), previewed(music);
    assert(music.runsOutAt > 5 + music.preview - 2.5 && music.runsOutAt < 5 + music.preview, `runs out at ${music.runsOutAt} of a preview of ${music.preview}`);
    baked(music);
    assert.equal(music.runsOutAt, undefined, 'the whole song never does');
});

test('no memory for the whole song\'s sound when it is baked: a failure like any other, said once, and what plays plays out', () =>
{
    const { musicLoad } = loader(events()), { context } = audio(), errors = [];
    const music = musicLoad(longSong, { manual: true, quick: true, context, onerror: e => errors.push(e.message), onready: () => errors.push('ready') });
    previewed(music), music.play();
    context.createBuffer = () => { throw new Error('no memory'); };
    for (let i = 0; i < 5000 && !music.error; ++i) music.bakeStep(50);
    assert.deepEqual(errors, ['no memory']);
    assert(music.runsOutAt > 3, 'the preview still runs out: ' + music.runsOutAt);
});

test('a loop chosen during a preview: the sound stops at its end, where the playhead goes back, and the song goes on from its start', () =>
{
    const { musicLoad } = loader(events()), { context, sources } = audio(), music = musicLoad(longSong, { manual: true, quick: true, ending: true, context });
    previewed(music); // (6 s or more, from the top)
    music.play();
    context.currentTime = 1, music.around = [4, 8]; // (2 s to 4 s)
    assert(silentFrom(sources, 4.01), 'the sound stops at the loop\'s end');
    context.currentTime = 3.9, near(music.time, 3.9, 'up to there');
    context.currentTime = 4.5, near(music.time, 2, 'then the playhead waits at its start');
    baked(music), context.currentTime = 5.55;
    near(sources.at(-1).offset, 2, 'the whole song goes on from the loop\'s start'), near(music.time, 3, 'and the playhead with it');
    assert(sources.at(-1).loop);
});

test('a loop let go during a preview: the sound goes on past where the loop ended', () =>
{
    const { musicLoad } = loader(events()), { context, sources } = audio(), music = musicLoad(longSong, { manual: true, quick: true, ending: true, context });
    previewed(music), music.around = [4, 8], music.play();
    assert(silentFrom(sources, 4.01), 'a play begun with the loop stops at its end');
    context.currentTime = 3, music.around = null;
    assert(!silentFrom(sources, 5), 'on to the preview\'s own end');
    context.currentTime = 4.5, near(music.time, 4.5, 'and the playhead');
});

test('a window from just before the loop\'s end waits there for the song: no window holds the loop\'s start', () =>
{
    const { musicLoad } = loader(events()), { context, sources } = audio();
    const old = baked(musicLoad(longSong, { manual: true, ending: true, context }));
    old.around = [4, 20], old.play(18.5); // (the loop is 2 s to 10 s; the place 9.25 s)
    const music = musicLoad(longSong, { manual: true, quick: true, window: true, ending: true, quickBeat: old.position, context });
    music.around = [4, 20], previewed(music), music.play(old.position, old);
    assert(silentFrom(sources, .8), 'the sound stops at the loop\'s end');
    context.currentTime = 1.5, near(music.time, 2, 'the playhead waits at the loop\'s start');
    baked(music);
    assert(sources.every(s => s.offset === undefined || s.offset >= 0), 'nothing is started before its buffer');
    near(sources.at(-1).offset, 2, 'the song goes on from there');
});

test('the same with the loop\'s end a tenth of a second away: the voice fading in is not left sounding past it', () =>
{
    const { musicLoad } = loader(events()), { context, sources } = audio();
    const old = baked(musicLoad(longSong, { manual: true, ending: true, context }));
    old.around = [4, 20], old.play(19.8);
    const music = musicLoad(longSong, { manual: true, quick: true, window: true, ending: true, quickBeat: old.position, context });
    music.around = [4, 20], previewed(music), music.play(old.position, old);
    assert(silentFrom(sources, .2), 'silent past the loop\'s end');
});

///////////////////////////////////////////////////////////////////////////////
// dj.js, whole, with a stand-in for musicLoad: each load is told when its opening is baked, or all of it, or that it failed

function stage({ state = 'running', styles, rng = seeded(7), generate = false } = {})
{
    const page = events(), sound = audio(state), loads = [], every = [], elements = {}, clock = { now: 0 };
    const element = () => ({ hidden: false, textContent: '', dataset: {}, style: { setProperty() {} }, classList: { toggle() {} }, getContext: () => ({}), setAttribute() {}, addEventListener() {}, querySelectorAll: () => [] });
    const document = { getElementById: id => elements[id] ||= element(), documentElement: element(), addEventListener() {}, body: element(), querySelectorAll: () => [] };
    const musicLoad = (song, options) =>
    {
        const { context } = sound, music = {
            preview: 0, at: null, stalled: 0,
            play() { music.at = context.currentTime; }, stop() { music.at = null; }, cancel() { music.cancelled = true; },
            get playing() { return music.at !== null; },
            get time() { return music.at === null ? 0 : context.currentTime - music.at; },
            get runsOutAt() { return music.at === null || music.ready ? undefined : music.at + music.preview; },
            opening() { music.preview = 12, options.onpreview(music); },
            whole() { music.opening(), music.ready = true, options.onready(music); },
            fail() { options.onerror(music.error = new Error('out of memory')); },
        };
        loads.push(music);
        return music;
    };
    // (a song of two minutes whose draws are its number, or a real one)
    let made = 0;
    const fresh = (style, pinned, heard) => ({ ...song, name: 'song ' + ++made, key: 0, scale: [0, 2, 3, 5, 7, 8, 10], sections: song.sections.map(s => ({ ...s, bars: 15 })), edit: { draws: { id: made } }, heard });
    const names = ['now', 'next', 'later', 'paused', 'leaving', 'heardDraws', 'enabled'];
    const make = new Function('document', 'AudioContext', 'addEventListener', 'removeEventListener', 'setInterval', 'clearInterval', 'setTimeout', 'localStorage', 'performance', 'load', 'fresh', 'styles',
        `${player}\n${generator}\n{ let onkeydown; musicLoad = load; musicWantPacks = () => []; fresh && (generateFresh = fresh);\n${dj}
        styles && (enabled = new Set(styles));
        return { start, pause, skip, tick, fill, drop, waits, key: e => onkeydown({ target: {}, preventDefault() {}, ...e }), get state() { return { ${names.join()} }; } }; }`);
    const page2 = make(document, function() { return sound.context; }, page.on, page.off, f => every.push(f), id => every[id - 1] = null, () => 0, {}, { now: () => clock.now }, musicLoad, generate ? null : fresh, styles);
    const random = Math.random;
    return { ...sound, page, loads, clock, elements, dj: page2,
        // (the page's timers go round; time passes for the audio and for the page)
        pass(seconds = .2)
        {
            Math.random = rng;
            try { for (const f of every) f && f(); } finally { Math.random = random; }
            sound.context.state == 'running' && (sound.context.currentTime += seconds), clock.now += seconds*1e3;
        } };
}
// started, with its first song playing on its opening and the ones ahead ready to
function started(options)
{
    const s = stage(options);
    s.dj.start(), s.loads[0].opening(), s.pass();
    assert(s.dj.state.now, 'the first song plays');
    s.loads.forEach(m => m.preview || m.opening());
    return s;
}

test('a song whose bake fails while it plays on its opening gives way to the next one', () =>
{
    const s = started(), first = s.dj.state.now;
    first.music.fail();
    s.pass(), assert.equal(s.dj.state.now, first, 'its opening is played first');
    for (let t = 0; t < 14; t += .2) s.pass();
    assert.notEqual(s.dj.state.now, first, 'the next song plays');
    assert(!s.dj.state.now.failed);
    assert(s.context.currentTime < 20);
});

test('a song there is no memory to play is passed over', () =>
{
    const s = started(), { next } = s.dj.state;
    next.music.play = () => { throw new Error('no memory'); };
    s.dj.skip();
    assert.equal(s.dj.state.now, next);
    for (let t = 0; t < 2; t += .2) s.pass();
    assert.notEqual(s.dj.state.now, next), assert(s.dj.state.now.music.playing);
});

test('a song playing whose bake has failed does not keep the next ones from baking', () =>
{
    const s = stage();
    s.dj.start(), s.loads[0].opening(), s.pass();
    const { now, next } = s.dj.state;
    now.music.fail();
    s.context.currentTime = 11.9; // (its opening nearly over)
    assert.equal(!!s.dj.waits(next), false, 'the next song\'s opening may bake');
});

test('when every bake fails, songs are tried again at a slowing pace, and one that works plays', () =>
{
    const s = stage();
    s.dj.start();
    // (each fails as soon as it is asked to bake, for a minute)
    for (let t = 0; t < 60; t += .2)
        s.loads.forEach(m => m.error || m.fail()), s.pass();
    assert(s.loads.length > 5 && s.loads.length < 25, s.loads.length + ' songs tried in a minute');
    const tried = s.loads.length;
    for (let t = 0; t < 12 && s.loads.length == tried; t += .2) s.pass();
    s.loads.at(-1).opening(), s.pass();
    assert(s.dj.state.now, 'the first that bakes plays');

    // the same with a song playing: none is drawn over and over
    const p = started();
    p.dj.state.now.music.whole();
    const before = p.loads.length;
    for (let t = 0; t < 60; t += .2)
        p.loads.forEach(m => m.ready || m.error || m.fail()), p.pass();
    assert(p.loads.length - before < 40, p.loads.length - before + ' songs tried in a minute');
});

test('a next song whose rest fails still stands by with its opening until another is ready', () =>
{
    const s = started(), { now, next } = s.dj.state;
    now.music.whole();
    const spare = s.dj.state.later;
    spare.forEach(e => e.ready = false);
    next.music.fail(), s.pass();
    assert.equal(s.dj.state.next, next, 'kept: nothing else can play yet');
    spare[0].ready = true, s.pass();
    assert.equal(s.dj.state.next, spare[0]);
    assert(next.music.cancelled);
});

test('pause and the sound agree, however fast the presses and whatever the browser does', async () =>
{
    const s = started(), agree = async (paused, what) => (await s.settle(), assert.equal(s.dj.state.paused, paused, what), assert.equal(s.context.state, paused ? 'suspended' : 'running', what));
    s.dj.pause(), await agree(true, 'pause');
    s.dj.pause(), await agree(false, 'play');
    s.dj.pause(), s.dj.pause(), await agree(false, 'two quick presses');
    s.dj.pause(), s.dj.pause(), s.dj.pause(), await agree(true, 'three quick presses');
    s.dj.skip(), await agree(false, 'Next while paused plays');
    s.dj.pause(), await agree(true, 'and pause after it pauses');
    s.page.fire('keydown', { code: 'KeyA' }), s.page.fire('pointerdown'), await agree(true, 'a key or a click leaves it paused');
    s.dj.pause(), await agree(false, 'play');
    s.dj.pause(), s.dj.skip(), s.dj.pause(), await agree(true, 'pause, Next, pause, all at once');
});

test('a phone call: the sound comes back by itself, or at the next touch, but not if it was paused', async () =>
{
    const s = started();
    s.change('interrupted'), await s.settle();
    assert.equal(s.context.state, 'running', 'asked for again at once');
    const { resume } = s.context;
    s.context.resume = () => Promise.reject(new Error('not now'));
    s.change('interrupted'), await s.settle();
    assert.equal(s.context.state, 'interrupted');
    s.context.resume = resume;
    s.page.fire('pointerdown'), await s.settle();
    assert.equal(s.context.state, 'running');
    s.dj.pause(), await s.settle();
    s.change('running'), await s.settle();
    assert.equal(s.context.state, 'suspended', 'a pause outlasts it');
});

test('a key held acts once, a shortcut of the browser\'s is left to it, and Space on a button is the button\'s', () =>
{
    const s = started(), button = { closest: () => button }, { now } = s.dj.state;
    for (let i = 0; i < 10; ++i) s.dj.key({ code: 'Space', repeat: i > 0 });
    assert.equal(s.dj.state.paused, true, 'held');
    s.dj.key({ code: 'Space', target: button }), assert.equal(s.dj.state.paused, true, 'on a button');
    for (const held of ['ctrlKey', 'metaKey', 'altKey']) s.dj.key({ code: 'KeyN', [held]: true });
    assert.equal(s.dj.state.now, now, 'Ctrl+N is no Next');
    for (let i = 0; i < 9; ++i) s.dj.key({ code: 'KeyN', repeat: i > 0 });
    assert.equal(s.dj.state.leaving.length, 1, 'one Next');
});

test('in one style, no song has the chords or the tune of the songs just before it', () =>
{
    for (const style of ['techno', 'piano', 'synthwave'])
    {
        const s = stage({ styles: [style], generate: true, rng: seeded(11) }), played = [];
        s.dj.start();
        while (played.length < 40)
        {
            s.loads.forEach(m => m.ready || m.whole());
            s.dj.state.now ? s.dj.skip() : 0;
            s.pass(.2);
            const { now } = s.dj.state;
            now && played.at(-1) != now.song && played.push(now.song);
        }
        const again = key => played.filter((x, i) => i && x.edit.draws[key] !== undefined && x.edit.draws[key] === played[i - 1].edit.draws[key]).length;
        assert.deepEqual([again('sLoop'), again('sHook')], [0, 0], style + ': chords, tunes heard twice running');
    }
});

test('a song drawn ahead counts as heard only while it is still to come', () =>
{
    const s = started({ styles: ['techno'] }), { now, next, later } = s.dj.state, ids = list => list.map(e => e.song.edit.draws.id);
    assert.deepEqual(later.at(-1).song.heard.map(d => d.id), ids([now, next, later[0]]));
    // (one let go, as when its style is switched off)
    s.dj.drop(later.shift()), s.dj.fill();
    assert.deepEqual(s.dj.state.later.at(-1).song.heard.map(d => d.id), ids([now, next, s.dj.state.later[0]]));
});
