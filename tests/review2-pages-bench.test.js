'use strict';
// The bench page itself (src/bench/bench.js), run whole on a stand-in page with a stand-in for musicLoad: sample packs that come late, bakes that fail,
// what it says of Pump, and a WAV of the song that is showing.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { playerFiles, generatorFiles, seeded } = require('./load.js');

const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8'),
    // (each file's own exports for Node taken off: the page has none)
    joined = (folder, files) => files.map(f => read(`src/${folder}${f}.js`).replace(/if \(typeof module == 'object'\)[^]*?;\s*$/, '')).join('\n'),
    code = [joined('player/', [...playerFiles, 'playback']), joined('generator/', generatorFiles), joined('', ['wav', 'mp3', 'midi', 'zzfxm-player', 'zzfxm', 'modules', 'own']), joined('bench/', ['bench-logic', 'bench'])].join('\n');
const sleep = ms => new Promise(r => setTimeout(r, ms)), until = async (f, ms = 20000) => { for (const end = Date.now() + ms; !f() && Date.now() < end;) await sleep(20); return f(); };

// an element that takes whatever is done to it, and is another's every child
function element(id)
{
    const on = new Set, e = { id, value: '', textContent: '', checked: false, disabled: false, dataset: {}, children: [1], attributes: [], style: { setProperty() {} }, attrs: {},
        classList: { add: c => on.add(c), remove: c => on.delete(c), contains: c => on.has(c), toggle: (c, set = !on.has(c)) => (set ? on.add(c) : on.delete(c), set) },
        addEventListener() {}, setAttribute(k, v) { e.attrs[k] = String(v); }, removeAttribute(k) { delete e.attrs[k]; }, insertAdjacentHTML() {}, querySelector: () => element(), querySelectorAll: () => [], contains: () => false, closest: () => null,
        getBoundingClientRect: () => ({ left: 0, right: 10, width: 10 }), getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), click() { e.onclick && e.onclick(); } };
    return e;
}

// the page, on a song of a style. packs: the fetches of sample packs, each answered when the test says (come, fail)
function page(style, seed = 3)
{
    const byId = {}, found = {}, get = id => byId[id] ||= element(id), find = s => found[s] ||= Object.assign(element(), { dataset: Object.fromEntries([...s.matchAll(/\[data-([a-z]+)="?([^"\]]*)"?\]/g)].map(m => [m[1], m[2]])) }),
        pins = ['bpm', 'key', 'scale', 'swing', 'pump'].map(k => find(`[data-pin=${k}]`)),
        document = { getElementById: get, querySelector: find, querySelectorAll: s => s == '.pin' ? pins : [], documentElement: element(), createElement: element, activeElement: null, addEventListener() {} };
    const param = () => ({ value: 1, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }), node = x => ({ connect: y => y, disconnect() {}, gain: param(), ...x });
    const context = { state: 'running', currentTime: 0, destination: {}, createAnalyser: () => node({ frequencyBinCount: 512, getByteFrequencyData() {} }), createGain: node, resume: () => Promise.resolve() };
    const packs = [], loads = [], bakes = [], wavs = [], out = {};
    const fetch = url => new Promise((ok, no) => packs.push({ url, come: () => ok({ ok: true, arrayBuffer: () => Promise.resolve(read8(url)) }), fail: () => no(new Error('no network')) }));
    // a bake under way: the test says what comes of it. (Its voices are the ones it would render with now, as playback.js takes them)
    const load = modes => (song, options) =>
    {
        if (out.full)
            throw new RangeError('no memory');
        const m = { song, options, voiceModes: modes(song), playing: false, position: 0, time: 0, ready: false, preview: 0, previewFrom: 0, plays: [], wanted: false,
            play(beat, other) { if (m.noRoom) throw new RangeError('no memory'); m.wanted = true, m.plays.push([beat, other]), m.playing = m.ready || m.preview > 0, m.position = beat, other && other.stop(); },
            stop() { m.playing = m.wanted = false; }, cancel(on) { on || m.stop(), m.cancelled = true; },
            finish() { m.ready = true, m.playing = m.wanted, m.samples = [new Float32Array(4)], options.onready(m); },
            fail(e = new RangeError('Array buffer allocation failed')) { m.error = e, options.onerror ? options.onerror(e) : 0; } };
        loads.push(m);
        return m;
    };
    get('outvol').value = '.8', get('style').value = style;
    const math = Object.create(Math, { random: { value: seeded(seed) } }), names = ['randomize', 'change', 'play', 'stop', 'tick', 'exportWav', 'setVolume', 'reroll', 'repin', 'musicPackRegistry', 'musicPackLoads', 'musicVoiceModes', 'instrumentTypes'];
    for (const k of Object.getOwnPropertyNames(Math))
        k != 'random' && Object.defineProperty(math, k, { value: Math[k] });
    const api = new Function('document', 'AudioContext', 'navigator', 'localStorage', 'addEventListener', 'requestAnimationFrame', 'devicePixelRatio', 'window', 'fetch', 'Math', 'load', 'bakes', 'wavs', 'setTimeout',
        `let onpointermove, onpointerup, onpointercancel, onkeydown;
        const musicVoiceModes = song => song.instruments.map(i => instrumentVoiceMode(i, musicRenderContext()));\n${code}
        \n;return { ${names.join()}, get baking() { return baking; }, get music() { return music; }, get view() { return view; }, get heard() { return heard; }, get song() { return song; }, get playing() { return playing; } };`
            // (before the page's own code runs: its first song is baked as it loads)
            .replace("const $ = id =>", `musicLoad = load(musicVoiceModes), musicBake = (song, options) => (bakes.push({ song, options, modes: musicVoiceModes(song) }), { samples: [new Float32Array(4)] }), wavBytes = samples => (wavs.push(samples), samples);\nconst $ = id =>`))(
        document, function() { return context; }, { deviceMemory: 8 }, { getItem: () => null, setItem() {} }, () => {}, () => {}, 1, {}, fetch, math, load, bakes, wavs,
        (f, ms) => { const t = setTimeout(f, ms); ms > 5000 && t.unref(); return t; }); // (the page's own long waits do not keep the test going)
    return Object.assign(Object.defineProperties(out, Object.getOwnPropertyDescriptors(api)), { $: get, find, context, packs, loads, bakes, wavs, said: () => get('status').textContent, wrong: () => get('status').classList.contains('error') });
}
const read8 = f => new Uint8Array(fs.readFileSync(path.join(root, f)));
// what of a song plays on a stand-in though its samples are here (a part with no note is not heard)
const stale = (p, m = p.baking || p.music) => p.musicVoiceModes(m.song).filter((mode, i) => mode != m.voiceModes[i]);
const quiet = async f => { const warn = console.warn; console.warn = () => {}; try { return await f(); } finally { console.warn = warn; } };

///////////////////////////////////////////////////////////////////////////////
// sample packs

test('a song shown while another song\'s samples are on their way is made again when they come', async () =>
{
    const p = page('jazzhop');
    p.randomize();
    const before = p.loads.length, song = p.song;
    assert(p.packs.length > 2, 'packs asked for');
    p.packs.forEach(k => k.come());
    await sleep(300);
    assert.equal(p.song, song);
    assert.deepEqual(stale(p), [], 'no part is left on a stand-in');
    assert.equal(p.loads.length - before, 1, 'made again once, however many packs came together');
});
test('packs that come one after another: one bake for them all', async () =>
{
    const p = page('jazzhop');
    p.randomize();
    const before = p.loads.length;
    for (const k of p.packs)
        k.come(), await sleep(60);
    await sleep(300);
    assert.deepEqual(stale(p), []);
    assert.equal(p.loads.length - before, 1);
});
test('a pack that never comes does not keep the others from being heard', () => quiet(async () =>
{
    const p = page('jazzhop');
    p.randomize();
    const before = p.loads.length, slow = p.packs.find(k => /fmpiano|kitsnare|dbass/.test(k.url));
    p.packs.forEach(k => k != slow && k.come());
    await until(() => p.loads.length > before);
    assert.equal(p.loads.length - before, 1, 'after a moment');
    assert.deepEqual(stale(p), []);
    slow.fail(), await sleep(100);
    assert.equal(p.loads.length - before, 1, 'nothing new to hear');
}));
test('a song that plays no samples is left alone when packs come', async () =>
{
    const p = page('synthwave'), sampled = () => p.heard.instruments.some(i => p.instrumentTypes[i.type] && p.instrumentTypes[i.type].sampled);
    for (let i = 0; i < 40 && sampled(); ++i)
        p.randomize();
    assert(!sampled());
    const before = p.loads.length;
    p.packs.forEach(k => k.come());
    await sleep(300);
    assert.equal(p.loads.length, before);
});
test('samples that come while a song plays: it plays on until the new one takes over from it', async () =>
{
    const p = page('jazzhop');
    p.randomize(), p.play(), p.baking.finish();
    const old = p.music;
    assert(old.playing), old.position = 40;
    p.packs.forEach(k => k.come());
    await sleep(300);
    assert.equal(p.music, old), assert(old.playing, 'it still plays');
    const next = p.baking;
    next.finish();
    assert.equal(p.music, next), assert.deepEqual(next.plays, [[40, old]]);
});
test('Real piano samples, ticked on a later song while they load', async () =>
{
    const p = page('piano');
    p.randomize(), p.$('realpiano').checked = true, p.$('realpiano').onchange();
    const before = p.loads.length;
    p.packs.forEach(k => k.come());
    await sleep(300);
    assert.equal(p.loads.length - before, 1);
    assert(p.baking.voiceModes.some(m => /^sampled:upright/.test(m)));
});
test('a WAV waits for the samples on their way', async () =>
{
    for (const extent of ['song', 'loop'])
    {
        const p = page('jazzhop');
        p.randomize(), p.baking.finish();
        p.$('extent').value = extent, p.$('channels').value = 'stereo';
        p.exportWav(), await sleep(50);
        assert.equal(p.wavs.length, 0, extent + ': not on the stand-ins');
        p.packs.forEach(k => k.come());
        await until(() => p.wavs.length || p.wrong());
        assert.equal(p.wavs.length, 1, extent + ': ' + p.said());
        const [{ modes }] = p.bakes;
        assert(modes.some(m => /^sampled/.test(m)) && p.packs.length == p.musicPackRegistry.size);
    }
});
test('a WAV asked for is of the song that was showing then', async () =>
{
    const p = page('jazzhop');
    p.randomize(), p.baking.finish();
    const asked = p.heard;
    p.$('extent').value = 'song', p.$('channels').value = 'stereo';
    p.exportWav(), await sleep(20), p.randomize();
    p.packs.forEach(k => k.come()), await until(() => p.wavs.length || p.wrong());
    assert.equal(p.bakes.length, 1, p.said()), assert.equal(p.bakes[0].song, asked);
});

///////////////////////////////////////////////////////////////////////////////
// a bake that fails

test('a bake that fails says so, and the song can be asked for again', () =>
{
    const p = page('chiptune');
    p.loads.at(-1).fail();
    assert(!p.baking, 'it is not baking any more'), assert(p.wrong() && /could not be made.*Array buffer allocation failed/.test(p.said()), p.said());
    const before = p.loads.length;
    p.play();
    assert.equal(p.loads.length, before + 1, 'Play tries again');
    p.baking.preview = 9, p.baking.options.onpreview(), p.baking.finish();
    assert(p.music.ready && p.playing && !p.wrong());
    // (and a change that brings the same song back: here a setting pinned and let go)
    p.change(s => p.setVolume(s, 5, .4)), p.baking.fail();
    const tried = p.loads.length;
    p.change(s => p.repin(s, { ...s.edit.pinned, key: s.key }));
    assert.equal(p.loads.length, tried + 1, 'not "nothing to hear changed"');
});
test('a change that fails to bake leaves the song before it playing', async () =>
{
    const p = page('chiptune');
    p.packs.forEach(k => k.come()), await until(() => p.packs.length == p.musicPackRegistry.size), await sleep(50);
    p.loads.at(-1).finish(), p.play(), p.music.position = 12;
    const old = p.music;
    p.change(s => p.setVolume(s, 5, .4)), p.baking.fail();
    p.tick();
    assert(p.playing && p.music == old && old.playing && p.wrong());
    // a WAV now is of the change, not of what still sounds
    p.$('extent').value = 'song', p.$('channels').value = 'stereo', p.exportWav();
    await until(() => p.wavs.length || p.wrong() && !/Press Play/.test(p.said()));
    assert.equal(p.bakes.length, 1, 'baked for the file');
});
test('a bake that fails on its opening: the opening plays out, then the page is stopped', () =>
{
    const p = page('chiptune');
    p.play();
    const m = p.baking;
    m.preview = 9, m.playing = true, m.runsOutAt = 8, m.fail();
    p.context.currentTime = 5, p.tick();
    assert(p.playing, 'the opening is heard to its end');
    p.context.currentTime = 8.1, p.tick();
    assert(!p.playing);
    p.change(s => p.setVolume(s, 5, .4)), p.play(), p.baking.fail(), p.tick();
    assert(!p.playing, 'with no opening, at once');
});
test('a finished bake with no memory to take over: the song before it plays on', () =>
{
    const p = page('chiptune');
    p.loads.at(-1).finish(), p.play();
    const old = p.music;
    for (const moment of ['opening', 'whole'])
    {
        p.change(s => p.setVolume(s, 5, moment == 'whole' ? .4 : .6));
        const m = p.baking;
        m.noRoom = true;
        if (moment == 'opening')
            m.preview = 99, m.options.onpreview();
        else
            m.finish();
        assert(!p.baking && p.wrong(), moment), assert.equal(p.music, old, moment), assert(old.playing && p.playing, moment);
    }
});
test('a bake that cannot even begin: said, and tried again', () =>
{
    const p = page('chiptune');
    p.loads.at(-1).finish(), p.play(), p.full = true;
    p.randomize(), p.tick();
    assert(!p.baking && p.wrong() && !p.playing, p.said());
    p.full = false, p.play();
    assert(p.baking && p.playing);
});
test('a song ready to play with no memory left to play it: said, and stopped', () =>
{
    const p = page('chiptune');
    p.loads.at(-1).finish(), p.music.noRoom = true;
    p.play();
    assert(p.wrong() && !p.playing, p.said());
    const before = p.loads.length;
    p.play();
    assert.equal(p.loads.length, before + 1);
});

///////////////////////////////////////////////////////////////////////////////
// Pump

test('a song that cannot pump says why, and its pin can always be let go', () =>
{
    for (const [style, why] of [['ambient', /^Ambient songs do not pump$/], ['piano', /^Piano songs do not pump$/]])
    {
        const p = page(style);
        assert.match(p.$('pump').title, why);
        assert(p.find('[data-pin=pump]').disabled, 'nothing to pin');
    }
    const p = page('house');
    p.change(s => p.repin(s, { ...s.edit.pinned, pump: 2 }));
    assert(p.song.edit.pumps && !p.find('[data-pin=pump]').disabled);
    p.$('style').value = 'ambient', p.randomize();
    assert.equal(p.song.edit.pinned.pump, 2, 'the pin is kept for the next songs');
    const pin = p.find('[data-pin=pump]');
    assert(!pin.disabled && pin.classList.contains('on')), pin.onclick();
    assert.equal(p.song.edit.pinned.pump, undefined), assert(pin.disabled);
});
test('a song of a style that pumps, without a kick, says that', () =>
{
    const p = page('house');
    p.change(s => { const t = JSON.parse(JSON.stringify(s)); delete t.edit.pumps; return t; });
    assert.equal(p.$('pump').title, 'This song has no kick drum to pump on');
});
test('a pin says whether it is on', () =>
{
    const p = page('house'), pin = p.find('[data-pin=bpm]');
    assert.equal(pin.attrs['aria-pressed'], 'false');
    pin.onclick(), assert.equal(pin.attrs['aria-pressed'], 'true');
    pin.onclick(), assert.equal(pin.attrs['aria-pressed'], 'false');
});
