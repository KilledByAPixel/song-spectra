'use strict';
// DJ mode's filter (src/bench/dj-filter.js) and its visuals (dj-visuals.js and the six files after it), loaded whole after dj.js, as dj.html loads them, on a
// stand-in page with a stand-in for WebGL: each visual starts and draws a song's frames without an error. What they look like is for the eye.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { playerFiles, generatorFiles, seeded } = require('./load.js');

const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8'),
    pageFiles = [...read('dj.html').matchAll(/<script src="?(src\/bench\/[^">\s]+)/g)].map(m => m[1]),
    code = [...playerFiles.map(f => `src/player/${f}.js`), 'src/player/playback.js', ...generatorFiles.map(f => `src/generator/${f}.js`), ...pageFiles].map(read).join('\n');
const near = (a, b, by, what) => assert(Math.abs(a - b) <= by, `${what}: ${a}, wanted ${b}`);

// a page with DJ mode on it, its clock and its frames moved by hand
function dj()
{
    const byId = {}, listeners = {}, said = [], on = (type, f) => (listeners[type] ||= []).push(f), fire = (type, e = {}) => (listeners[type] || []).forEach(f => f({ preventDefault() {}, target: new Element, ...e }));
    class Element { closest() { return null; } }
    const anything = (more = {}) => new Proxy(function() {}, { get: (t, k) => k in more ? more[k] : k === Symbol.toPrimitive ? () => 1 : anything(), set: () => true, apply: () => anything() });
    // (a program's uniforms are asked for by name: none here. Numbers where the code reckons with them)
    const numbers = { drawingBufferWidth: 640, drawingBufferHeight: 360 }, drawn = { gl: 0, c: 0 };
    const gl = new Proxy({}, { get: (t, k) => k in numbers ? numbers[k] : k == 'getExtension' ? name => /^OES/.test(name) ? {} : null : k == 'getProgramParameter' ? (p, what) => what === 'ACTIVE_UNIFORMS' ? 0 : true : k == 'getParameter' ? () => [1, 64] :
        k == 'isContextLost' ? () => false : k == 'isProgram' ? p => !!p : k == 'getShaderInfoLog' || k == 'getProgramInfoLog' ? () => '' : k == 'getAttribLocation' ? () => 0 : /^create/.test(String(k)) ? () => ({}) :
        k == 'drawArrays' ? (mode, first, count) => { assert(count > 0), ++drawn.gl; } : /^uniform/.test(String(k)) ? (place, ...values) => values.flat(Infinity).forEach(v => typeof v == 'number' && assert(Number.isFinite(v), String(k))) :
        k === k.toUpperCase() ? k : () => {} });
    const canvas2d = new Proxy({}, { get: (t, k) => k in t ? t[k] : /^create/.test(String(k)) ? () => ({ addColorStop() {} }) : (...a) => { a.forEach(v => typeof v == 'number' && assert(Number.isFinite(v), String(k))), /^(fill|stroke)/.test(String(k)) && ++drawn.c; }, set: (t, k, v) => (t[k] = v, true) });
    const element = id =>
    {
        const lit = new Set, e = { id, style: {}, dataset: {}, attrs: {}, hidden: id != 'start', textContent: '', value: '0', width: 1, height: 1, classList: { toggle: (c, set = !lit.has(c)) => set ? lit.add(c) : lit.delete(c), contains: c => lit.has(c) },
            setAttribute: (k, v) => e.attrs[k] = String(v), addEventListener(type, f) { e['on_' + type] = f; }, blur() {}, querySelectorAll: () => e.buttons || [], getContext: kind => kind == 'webgl' ? gl : canvas2d };
        return e;
    };
    const get = id => byId[id] ||= element(id);
    const param = v => { const p = { value: v, sets: [], setTargetAtTime(v, t) { p.value = v, p.sets.push(['to', v, t]); }, setValueAtTime(v, t) { p.sets.push(['at', v, t]); }, linearRampToValueAtTime(v, t) { p.value = v, p.sets.push(['line', v, t]); }, cancelScheduledValues() {} }; return p; },
        node = (kind, more) => { const n = { kind, to: [], connect: x => (n.to.push(x), x), disconnect: x => n.to = n.to.filter(y => x && y != x), ...more }; return n; };
    const context = { state: 'running', currentTime: 0, sampleRate: 44100, destination: node('speakers'), createGain: () => node('gain', { gain: param(1) }), createWaveShaper: () => node('shaper'),
        createBiquadFilter: () => node('filter', { frequency: param(350), Q: param(1), getFrequencyResponse: (hz, mag) => mag.fill(1) }),
        createAnalyser: () => node('analyser', { frequencyBinCount: 1024, fftSize: 2048, getByteFrequencyData: a => a.fill(90), getByteTimeDomainData: a => a.fill(128) }), resume: () => Promise.resolve(), suspend: () => Promise.resolve() };
    const styles = get('styles');
    Object.defineProperty(styles, 'innerHTML', { set(text) { styles.buttons = [...text.matchAll(/data-style=(\w+)/g)].map(m => Object.assign(element(), { dataset: { style: m[1] } })); } });
    const document = { getElementById: get, documentElement: { style: { setProperty() {} } }, body: element('body'), createElement: element, addEventListener: on, hidden: false };
    const clock = { ms: 0 }, frames = [], math = Object.create(Math, { random: { value: seeded(5) } });
    for (const k of Object.getOwnPropertyNames(Math))
        k != 'random' && Object.defineProperty(math, k, { value: Math[k] });
    const names = ['djVisuals', 'djFilterAt', 'djFilterMake', 'djFilterDead', 'djF', 'djFilter', 'djFilterSet', 'djFilterHold', 'djFilterFrame', 'djFrame', 'djSetVisual', 'djSetAuto', 'djVisualId', 'djParticleCount', 'djParticleNaN', 'generate', 'songLayout', 'songValidate', 'musicRate', 'master', 'analyser', 'typeHue'];
    const page = new Function('document', 'AudioContext', 'addEventListener', 'Element', 'requestAnimationFrame', 'setTimeout', 'setInterval', 'clearTimeout', 'localStorage', 'location', 'matchMedia', 'performance', 'devicePixelRatio', 'innerWidth', 'innerHeight', 'Path2D', 'console', 'Math',
        `let onkeydown;\n${code}\n;return { ${names.join()}, play(entry) { now = entry; } };`)(
        document, function() { return context; }, on, Element, f => frames.push(f), () => 0, () => 0, () => {}, {}, { search: '' }, () => ({ matches: false }), { now: () => clock.ms }, 1, 640, 360,
        function() { return { moveTo() {}, lineTo() {}, closePath() {} }; }, { ...console, warn: e => said.push(e) }, math);
    return { ...page, $: get, context, clock, drawn, said, fire, on: e => e.classList.contains('on') };
}

///////////////////////////////////////////////////////////////////////////////
// the filter

test('the filter: off in the middle, the highs close to the left, the bass goes to the right', () =>
{
    const { djFilterAt, djFilterDead } = dj(), at = (x, ring = 0) => djFilterAt(x, ring, 48000);
    for (const x of [0, djFilterDead, -djFilterDead])
        assert.equal(at(x).on, false);
    assert(at(-.03).on && at(.03).on);
    near(at(-1).low, 120, .01, 'shut'), near(at(1).high, 4500, .01, 'thinnest');
    let low = Infinity, high = 0;
    for (let x = .03; x <= 1; x += .01)
    {
        const left = at(-x), right = at(x);
        assert(left.low < low && right.high > high, 'further the further it is moved, at ' + x);
        low = left.low, high = right.high;
        // (the pair not in use rests past hearing)
        assert(left.high <= 10 && right.low >= 20000);
    }
    // ringing: only on the side in use, and turned down for it
    assert(at(-.5, 1).lowQ > at(-.5, 0).lowQ && at(-.5, 1).highQ == at(-.5, 0).highQ);
    assert(at(.5, 1).highQ > at(.5, 0).highQ && at(.5, 1).lowQ == at(.5, 0).lowQ);
    assert(at(.5, 1).level < at(.5, 0).level);
    // (a low sample rate has no 20 kHz)
    assert(djFilterAt(.5, 0, 22050).low < 22050/2);
});
test('the filter: one of its two ways is heard, the songs untouched while it is open', () =>
{
    const { djFilterSet, djFilter, master, analyser, context } = dj(), gains = master.to.filter(n => n.kind == 'gain'), dry = gains.find(n => n.to.includes(analyser));
    assert.equal(gains.length, 1), assert(dry, 'one way straight to the analyser');
    // (the other: through the filters, its own gain, the ceiling and a mute)
    let n = djFilter.wet, mute = null;
    while (n != analyser) mute = n, [n] = n.to;
    djFilterSet(0);
    assert.equal(dry.gain.value, 1);
    for (const [x, heard] of [[-.5, 0], [.5, 0], [0, 1], [.8, 0], [.01, 1]])
    {
        context.currentTime += 1, djFilterSet(x);
        assert.equal(dry.gain.value, heard, 'dry at ' + x), assert.equal(mute.gain.value, 1 - heard, 'wet at ' + x);
    }
    // the ceiling: silence stays silence, and nothing over full level
    const { curve } = djFilter.wet.to[0];
    assert.equal(curve[curve.length >> 1], 0), assert(curve.every(v => Math.abs(v) < 1));
});
test('the filter by hand: an arrow key moves it, and let go it glides open unless it is held', () =>
{
    const p = dj(), go = seconds => { for (let i = 0; i < seconds*60; ++i) p.djFilterFrame(p.clock.ms += 1000/60); };
    p.$('start').hidden = true;
    go(.1), p.fire('keydown', { code: 'ArrowLeft' }), go(.5);
    near(p.djF.x, -.45, .05, 'half a second to the left'), assert.match(p.$('filter').attrs['aria-valuetext'], /^highs cut \d+%$/);
    p.fire('keyup', { code: 'ArrowLeft' }), go(1);
    assert.equal(p.djF.x, 0), assert.equal(p.$('filter').attrs['aria-valuetext'], 'off');
    p.fire('keydown', { code: 'ArrowRight' }), go(.5), p.fire('keyup', { code: 'ArrowRight', shiftKey: true });
    const kept = p.djF.x;
    go(2), assert(kept > .3), assert.equal(p.djF.x, kept, 'Shift as it is let go keeps it'), assert.equal(p.$('hold').attrs['aria-pressed'], 'true');
    p.$('hold').onclick(), go(1), assert.equal(p.djF.x, 0);
});
test('the filter by hand: a drag moves it from where it stands, a tap does not', () =>
{
    const p = dj();
    p.fire('pointerdown', { pointerId: 1, clientX: 300, clientY: 200 }), p.fire('pointermove', { pointerId: 1, clientX: 400, clientY: 200 });
    assert.equal(p.djF.x, 0, 'not on the start screen'), p.$('start').hidden = true;
    p.fire('pointerdown', { pointerId: 1, clientX: 300, clientY: 200 }), p.fire('pointermove', { pointerId: 1, clientX: 303, clientY: 200 });
    assert.equal(p.djF.x, 0), p.fire('pointermove', { pointerId: 1, clientX: 320, clientY: 200 }), p.fire('pointermove', { pointerId: 1, clientX: 320 + 144, clientY: 200 });
    near(p.djF.x, .5, .001, 'a quarter of the width and a bit'), p.fire('pointermove', { pointerId: 1, clientX: 5000, clientY: 200 }), assert.equal(p.djF.x, 1);
    p.fire('pointerup', { pointerId: 1 }), assert(!p.djF.held);
});

///////////////////////////////////////////////////////////////////////////////
// the visuals

// a song playing, as far as a visual sees it
function playing(p, song, style)
{
    const layout = p.songLayout(p.songValidate(song));
    const music = { playing: true, time: 0, notes: layout.notes, layout };
    p.play({ song, style, hue: 200, music, layout, gain: { gain: { value: 1 } }, start: 0, length: layout.length/p.musicRate, loopStart: layout.loopStart/p.musicRate, end: 1e9 });
    return music;
}
test('every visual starts and draws a song, with the filter open and shut', () =>
{
    const p = dj();
    assert.deepEqual(p.djVisuals.map(v => v.id).sort(), ['aurora', 'kaleidoscope', 'landscape', 'notes', 'particles', 'ring', 'tunnel']);
    const music = playing(p, p.generate('house', { pump: 1 }, seeded(4)), 'house');
    for (const v of p.djVisuals)
    {
        assert(p.djSetVisual(v.id), v.id);
        const before = p.drawn[v.gl ? 'gl' : 'c'];
        for (let i = 0; i < 180; ++i)
            i%60 || p.djFilterSet([0, -.7, .7][i/60]), p.clock.ms += 1000/60, music.time += 1/60, p.djFrame();
        p.djFilterSet(0);
        assert.deepEqual(p.said, [], v.id + ' draws without a word');
        assert(p.djVisualId() == v.id && !v.broken, v.id + ' is the one showing');
        assert(p.drawn[v.gl ? 'gl' : 'c'] - before >= 170, v.id + ' drew each frame');
    }
});
test('particles: a held pad is two large soft orbs, whichever of our pads it is', () =>
{
    const p = dj(), v = p.djVisuals.find(v => v.id == 'particles');
    p.djSetVisual('particles'), p.djFrame();
    const thrown = type =>
    {
        const before = p.djParticleCount();
        v.frame({ dt: 1e-4, w: 640, h: 360, dpr: 1, hue: 190, chordHue: 190, kick: 0, energy: .5, struck: [{ type, hue: 140, drum: false, lane: -1, pitch01: .5, vel: .8 }] });
        return p.djParticleCount() - before;
    };
    for (const type of ['spad', 'strings', 'warmpoly', 'stringer', 'polybrass'])
        assert.equal(thrown(type), 2, type);
    assert(thrown('filterpluck') > 2, 'a pluck is a burst'), assert(!p.djParticleNaN());
});

test('DJ mode says which styles are on, and whether Auto visual is', () =>
{
    const p = dj(), buttons = p.$('styles').buttons, first = buttons[0];
    for (const b of buttons)
        assert.equal(b.attrs['aria-pressed'], 'true', b.dataset.style);
    p.$('styles').onclick({ target: first });
    assert.equal(first.attrs['aria-pressed'], 'false'), assert(!p.on(first));
    p.djSetAuto(true), assert.equal(p.$('auto').attrs['aria-pressed'], 'true');
    p.djSetAuto(false), assert.equal(p.$('auto').attrs['aria-pressed'], 'false');
});
