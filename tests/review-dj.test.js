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
        return { start, pause, skip, tick, fill, drop, waits, get state() { return { ${names.join()} }; } }; }`);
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
