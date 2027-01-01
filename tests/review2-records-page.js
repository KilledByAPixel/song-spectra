'use strict';
// The Records page for a test, without a browser: records.html and its scripts as the page lists them (the built files as their sources), on a small stand-in
// for a browser. Time, sound and baking are stand-ins too: nothing happens until the test lets time pass.
//
// browser() -> { open(hash), kept(), keep(x), settle() }: pages opened from one browser share what it keeps (localStorage), each seeing another's change only
// when settle, or time passing in any of them, brings it, as in Chrome.
// open() -> a page: run(code) in the page; $(selector), $$(selector); pass(seconds); press(key, options), click(element, { mouse }); back(); shut(), freeze(), thaw().
const fs = require('fs'), path = require('path'), { playerFiles, generatorFiles } = require('./load.js'), root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('records.html'), scripts = [...html.matchAll(/<script src="?([^">\s]+)/g)].map(m => m[1]);
const sources = { 'player.js': [...playerFiles, 'playback'].map(f => `src/player/${f}.js`), 'generator.js': generatorFiles.map(f => `src/generator/${f}.js`) };
// (all in one function, so each page has its own; what a browser would have standing about it comes in by name)
const code = scripts.map(name => (sources[name] || [name]).filter(f => fs.existsSync(path.join(root, f))).map(read).join('\n') + (/play\.js$/.test(name) ? '\nstandIns();' : '')).join('\n');

// ---- a document ----

const matches = (e, selector) => selector.split(',').some(s => fits(e, s.trim().split(/\s+/)));
function fits(e, parts)
{
    const tests = parts[parts.length - 1].match(/^[a-z0-9]+|[#.][\w-]+|\[[^\]]+\]/gi) || [];
    const one = t =>
    {
        if (t[0] == '#') return e.attrs.id == t.slice(1);
        if (t[0] == '.') return e.classList.contains(t.slice(1));
        if (t[0] != '[') return e.tag == t.toLowerCase();
        const [, name, , value] = /^\[([\w-]+)(="?([^"\]]*)"?)?\]$/.exec(t);
        return name in e.attrs && (value === undefined || e.attrs[name] === value);
    };
    if (!tests.every(one))
        return false;
    for (let up = e.parentNode; parts.length > 1 && up; up = up.parentNode)
        if (fits(up, parts.slice(0, -1)))
            return true;
    return parts.length < 2;
}
class Element
{
    constructor(tag, page)
    {
        Object.assign(this, { tag, page, attrs: {}, childNodes: [], parentNode: null, listeners: {}, offsetWidth: 200, offsetHeight: 76, offsetLeft: 0, scrollLeft: 0, drawn: [] });
        const style = {}, list = () => (this.attrs.class || '').split(' ').filter(Boolean), set = l => { this.attrs.class = l.join(' '); };
        this.style = { setProperty: (k, v) => { style[k] = v; }, getPropertyValue: k => style[k] || '' };
        this.dataset = new Proxy({}, { get: (t, k) => this.attrs['data-' + k] });
        this.classList = { contains: c => list().includes(c), add: (...c) => set([...new Set([...list(), ...c])]), remove: (...c) => set(list().filter(x => !c.includes(x))),
            toggle: (c, on = !list().includes(c)) => on ? this.classList.add(c) : this.classList.remove(c) };
    }
    get children() { return this.childNodes.filter(x => x instanceof Element); }
    get firstChild() { return this.childNodes[0]; }
    get id() { return this.attrs.id || ''; }
    get hidden() { return 'hidden' in this.attrs; }
    set hidden(v) { v ? this.attrs.hidden = '' : delete this.attrs.hidden; }
    get value() { return String(this.attrs.value ?? ''); }
    set value(v) { this.attrs.value = String(v); }
    get max() { return String(this.attrs.max ?? ''); }
    set max(v) { this.attrs.max = String(v); }
    get textContent() { return this.childNodes.map(x => x instanceof Element ? x.textContent : x).join(''); }
    set textContent(v) { this.replaceChildren(String(v)); }
    get isConnected() { let e = this; while (e.parentNode) e = e.parentNode; return e == this.page.top; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
    removeAttribute(k) { delete this.attrs[k]; }
    append(...l) { for (const x of l) x instanceof Element ? (x.remove(), x.parentNode = this, this.childNodes.push(x)) : this.childNodes.push(String(x)); }
    replaceChildren(...l) { for (const x of this.children) x.parentNode = null; this.childNodes = [], this.append(...l); }
    remove() { this.parentNode && (this.parentNode.childNodes = this.parentNode.childNodes.filter(x => x != this), this.parentNode = null); }
    *all() { for (const x of this.children) yield x, yield* x.all(); }
    querySelectorAll(s) { return [...this.all()].filter(e => matches(e, s)); }
    querySelector(s) { for (const e of this.all()) if (matches(e, s)) return e; return null; }
    matches(s) { return matches(this, s); }
    closest(s) { let e = this; while (e && !matches(e, s)) e = e.parentNode; return e; }
    focus() { this.isConnected && !this.closest('[hidden]') && (this.page.focused = this); }
    blur() { this.page.focused == this && (this.page.focused = null); }
    getBoundingClientRect() { return { left: 0, top: 0, width: 200, height: 200 }; }
    scrollIntoView() {}
    animate() {}
    addEventListener(type, f) { (this.listeners[type] ||= []).push(f); }
    // an event here, then up to the window (what a listener promised is done before the next one is called, so after a click's own handler the window's waits)
    dispatch(type, props = {})
    {
        const event = { type, target: this, defaultPrevented: false, preventDefault() { event.defaultPrevented = true; }, ...props };
        for (let e = this; e; e = e.parentNode)
            e['on' + type] && e['on' + type](event), (e.listeners[type] || []).forEach(f => f(event));
        const top = () => this.page.fire(type, event);
        type == 'click' ? Promise.resolve().then(() => 0).then(() => 0).then(() => 0).then(top) : top();
        return event;
    }
    getContext()
    {
        const stops = () => ({ addColorStop() {} }), known = { canvas: this, measureText: () => ({ width: 10 }), createLinearGradient: stops, createRadialGradient: stops };
        return this.context ||= new Proxy(known, { get: (t, k) => k in t ? t[k] : (...of) => { this.drawn.push([k, ...of]); } });
    }
    toDataURL() { return 'data:'; }
}
function parse(text, page)
{
    const top = new Element('html', page), open = [top];
    for (const [, close, name, attrs, self, words] of text.matchAll(/<(\/?)([a-z0-9]+)((?:\s+[^\s=>\/]+(?:=(?:"[^"]*"|[^\s>"]+))?)*)\s*(\/?)>|([^<]+)/gi))
    {
        if (words !== undefined)
        {
            words.trim() && open[open.length - 1].append(words.trim());
            continue;
        }
        const tag = name.toLowerCase();
        if (close)
        {
            while (open.length > 1 && open.pop().tag != tag);
            continue;
        }
        const e = new Element(tag, page);
        for (const [, k, , quoted, plain] of attrs.matchAll(/([^\s=]+)(=(?:"([^"]*)"|([^\s"]+)))?/g))
            e.attrs[k] = quoted ?? plain ?? '';
        open[open.length - 1].append(e);
        self || /^(input|meta|link)$/.test(tag) || open.push(e);
    }
    return top;
}

// ---- a browser ----

// a bake is an opening of 20 s, then the rest as page.baking says ('held': not yet, as it is at first; 'open': at once; 'fails': once); an album's songs take a few
// seconds to choose
const standIns = `
let scrollY = 0;
function standIns()
{
    const songs = recordFind('LOFI-03').songs;
    coverDraw = () => {}, coverFontsLoad = () => page.fonts, musicWantPacks = () => [];
    musicBakeSteps = function*(input, o)
    {
        yield 0;
        if (o.until)
            return { samples: [new Float32Array(20*musicRate)], from: 0 };
        while (page.baking == 'held')
            page.now += 2, yield 0;
        if (page.baking == 'fails')
            throw page.baking = 'held', new RangeError('no memory');
        return { samples: [new Float32Array(Math.ceil(o.laid.layout.length + 1.5*musicRate))], layout: o.laid.layout, song: o.laid.song };
    };
    recordChoose = function*(album)
    {
        for (let i = 0; i < 2000; ++i)
            page.now += 1, yield;
        album.songs = album.tracks.map((t, k) => ({ ...songs[k%songs.length], title: t, sounds: album.sounds }));
    };
}
`;

function browser()
{
    const pages = [], writes = [];
    let disk; // (what is kept once every page's writes have arrived)
    const box =
    {
        writes: 0,
        kept: () => disk === undefined ? undefined : JSON.parse(disk),
        keep: x => { disk = typeof x == 'string' ? x : JSON.stringify(x); },
        // every page hears of what the others wrote
        async settle()
        {
            while (writes.length)
            {
                const { from, value } = writes.shift();
                disk = value;
                for (const p of pages)
                    if (p != from && !p.frozen)
                    {
                        // (a page that has written since does not see it, but is told)
                        writes.some(w => w.from == p) || (p.cache = value);
                        p.fire('storage', { key: 'songSpectraRecords', newValue: value });
                    }
                await new Promise(setImmediate);
            }
        },
        async open(hash = '', { fonts = true } = {})
        {
            const page = { cache: disk, frozen: false, focused: null, baking: 'held', sound: [], now: 0, timers: [], events: {}, errors: [], entries: [{ hash: hash && '#' + hash, state: null }], entry: 0, left: false };
            pages.push(page);
            let ids = 0;
            const later = (f, ms, every) => (page.timers.push({ id: ++ids, at: page.now + Math.max(1, ms || 0), f, every: every && Math.max(1, ms) }), ids), stop = id => { page.timers = page.timers.filter(t => t.id != id); };
            page.fire = (type, event = {}) => [...page.events[type] || []].forEach(f => f({ type, ...event }));
            const top = page.top = parse(html.replace(/<!DOCTYPE[^>]*>/, '').replace(/<head>[\s\S]*<\/head>/, '').replace(/<script[\s\S]*?<\/script>/g, ''), page), body = top.querySelector('body');
            const document = page.document =
            {
                documentElement: top, body, title: '', hidden: false, addEventListener() {},
                get activeElement() { return page.focused && page.focused.isConnected && !page.focused.closest('[hidden]') ? page.focused : body; },
                getElementById: id => top.querySelector('#' + id), querySelector: s => top.querySelector(s), querySelectorAll: s => top.querySelectorAll(s), createElement: tag => new Element(tag, page),
            };
            const moved = () => later(() => page.fire('hashchange'), 1);
            const location =
            {
                get hash() { const h = page.entries[page.entry].hash; return h == '#' ? '' : h; },
                get href() { return 'http://page/records.html' + page.entries[page.entry].hash; },
                set hash(v)
                {
                    v = '#' + String(v).replace(/^#/, '');
                    if (v == (page.entries[page.entry].hash || '#'))
                        return;
                    page.entries.splice(++page.entry, Infinity, { hash: v, state: null });
                    v == '#' && (page.scroll = 0); // (the browser's own way to the top)
                    moved();
                },
            };
            const history =
            {
                get state() { return page.entries[page.entry].state; },
                replaceState(s) { page.entries[page.entry].state = JSON.parse(JSON.stringify(s)); },
                back() { later(() => page.entry ? (--page.entry, moved()) : page.left = true, 1); },
            };
            page.back = () => history.back();
            const param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime(v) { this.value = v; } });
            class AudioContext
            {
                constructor() { Object.assign(this, { state: 'suspended', currentTime: 0, destination: {}, onstatechange: null, told: [] }), page.context = this; }
                become(state)
                {
                    return new Promise(yes => later(() =>
                    {
                        const was = this.state;
                        this.state = state, yes();
                        if (was != state)
                            page.sound.push(state), this.onstatechange && this.onstatechange(), this.told.slice().forEach(f => f());
                    }, 3));
                }
                resume() { return this.become('running'); }
                suspend() { return this.become('suspended'); }
                addEventListener(type, f) { this.told.push(f); }
                removeEventListener(type, f) { this.told = this.told.filter(x => x != f); }
                createGain() { return { gain: param(), connect() {}, disconnect() {} }; }
                createBuffer(c, n) { return { numberOfChannels: c, length: n, getChannelData: () => ({ length: 0, set() {} }) }; }
                createBufferSource() { return { connect() {}, start() {}, stop() {} }; }
            }
            const store =
            {
                get songSpectraRecords() { return page.cache; },
                set songSpectraRecords(v) { String(v) == page.cache || (page.cache = String(v), ++box.writes, writes.push({ from: page, value: page.cache })); },
            };
            const win = { page, document, location, history, AudioContext, AbortController, MessageChannel: undefined, localStorage: store, navigator: {}, console: { ...console, warn() {} }, innerWidth: 1400, innerHeight: 900, devicePixelRatio: 2,
                performance: { now: () => page.now += .01 }, setTimeout: (f, ms) => later(f, ms), setInterval: (f, ms) => later(f, ms, true), clearTimeout: stop, clearInterval: stop,
                matchMedia: () => ({ matches: false }), getComputedStyle: () => ({ gridTemplateColumns: '1px 1px 1px' }), fetch: () => Promise.reject(new Error('no')), scrollTo: to => { page.scroll = to.top; },
                addEventListener: (type, f) => (page.events[type] ||= []).push(f), removeEventListener: (type, f) => { page.events[type] = (page.events[type] || []).filter(x => x != f); },
                IntersectionObserver: class { observe() {} unobserve() {} }, ResizeObserver: class { constructor(f) { (page.resized ||= []).push(f); } observe() {} } };
            
            page.get = code => { const v = JSON.stringify(page.run(code)); return v === undefined ? undefined : JSON.parse(v); };
            page.$ = s => top.querySelector(s), page.$$ = s => top.querySelectorAll(s);
            page.fonts = fonts ? Promise.resolve(0) : new Promise(yes => page.fontsCome = () => yes(0));
            let clock = 0;
            const move = to => { page.now = Math.max(page.now, to), page.context && page.context.state == 'running' && (page.context.currentTime += (page.now - clock)/1e3), clock = page.now; };
            // time passes: timers in their order, the sound's clock with it while it runs; what was promised, and what other pages wrote, between
            page.pass = async seconds =>
            {
                for (const end = page.now + seconds*1e3; page.now < end;)
                {
                    const to = Math.min(end, page.now + 100);
                    for (let t; t = page.timers.filter(t => t.at <= to).sort((a, b) => a.at - b.at || a.id - b.id)[0];)
                    {
                        move(t.at);
                        t.every ? t.at = Math.max(page.now, t.at) + t.every : stop(t.id);
                        try { t.f(); } catch (e) { page.errors.push(e); }
                        await null;
                    }
                    move(to);
                    await new Promise(setImmediate), await box.settle();
                }
            };
            // a key: what the page does with it, then what the browser does by itself (Space and Enter press a button)
            page.press = (key, props = {}) =>
            {
                const at = document.activeElement, event = at.dispatch('keydown', { key, code: key == ' ' ? 'Space' : key.length == 1 ? 'Key' + key.toUpperCase() : key, repeat: false, ...props });
                event.defaultPrevented || at.tag != 'button' || key != ' ' && key != 'Enter' || page.click(at, { mouse: false });
                return event;
            };
            page.click = (e, { mouse = true } = {}) =>
            {
                if (mouse)
                    e.dispatch('pointerdown'), /^(button|a|input)$/.test(e.tag) && e.focus(), e.dispatch('pointerup');
                e.dispatch('click', { detail: mouse ? 1 : 0 });
                e.tag == 'a' && /^#/.test(e.attrs.href) && (location.hash = e.attrs.href);
            };
            page.shut = () => { page.fire('pagehide', { persisted: false }), pages.splice(pages.indexOf(page), 1), page.timers = []; };
            // (kept for the Back button: nothing runs and nothing is heard of until it is shown again)
            page.freeze = () => { page.fire('pagehide', { persisted: true }), page.frozen = true; };
            page.thaw = () => { page.frozen = false, page.cache = disk, page.fire('pageshow', { persisted: true }); };
            page.run = new Function(...Object.keys(win), `'use strict';\n${standIns}\n${code}\nreturn code => eval(code);`)(...Object.values(win));
            Object.defineProperty(page, 'scroll', { get: () => page.run('scrollY'), set: v => page.run('scrollY = ' + v) });
            await new Promise(setImmediate);
            return page;
        },
    };
    return box;
}
module.exports = { browser, scripts };
