'use strict';

// A real-browser smoke check of the bench (index.html), driven headless through Chrome's
// DevTools protocol. Not a listening test: it checks that the pages run in a real browser
// engine, and compares what the browser computes with what Node computes.
//   node tools/browser-smoke.js [path to chrome.exe]
// Checks:
//   - index.html and dj.html load with no uncaught error
//   - the sample pack is fetched and registered; the bench's facts name the voice mode
//   - time to first sound: a quick-start Piano song's preview, from musicLoad to play()
//   - cancel: a bake cancelled part way never reports ready or an error
//   - reroll: a verb's song bakes
//   - stem cache: Randomize, a style change and loading a file keep no track of the song before
//   - missing pack: a bad URL rejects within its timeout; a song naming an approved pack
//     that is not registered bakes on the DSP fallback
//   - decoder parity: the pack's decoded integer samples hash the same in browser and Node
//   - render parity: a Techno, a Synthwave and a sampled Piano song render to the same
//     FNV-1a hash in browser and Node (reported, with the largest difference if not)
// Writes renders/pass-3/browser-smoke.json and prints a summary.

const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const { serve } = require('./serve.js');
const { loadAll, seeded } = require('../tests/load.js');

const chrome = process.argv[2] || ['C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
const port = 8131, debug = 9333, root = path.resolve(__dirname, '..');
// the pack the browser checks use: the shipped one, else the cached candidate
const shipped = fs.existsSync(path.join(root, 'packs/piano-upright.mgpk')),
    packRel = shipped ? 'packs/piano-upright.mgpk' : 'tools/.cache/packs/piano-upright-ima4.mgpk',
    packFile = path.join(root, packRel);
const wait = ms => new Promise(r => setTimeout(r, ms));

// the hash used for parity: FNV-1a 32 over bytes (the same code runs in the page)
const fnvSource = `(arrays => { let h = 0x811C9DC5; for (const a of arrays) { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < b.length; ++i) h = Math.imul(h ^ b[i], 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); })`;
const fnv = eval(fnvSource);
// (in the page) tests/load.js seeded, mulberry32: a song the same in every run
const seededSource = `seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296; }`;
// (in the page) the instruments the bench leaves out of what is heard: muted, or not soloed while a row is
// (overnight 11: the bench's silence, bake.js SILENCE; it was the instruments it set to volume 0 in what is heard)
const silentSource = `silenced()`;

// the songs both sides render (made in Node, sent to the page as JSON)
function paritySongs()
{
    const P = loadAll(['generate']);
    return {
        techno: P.generate('techno', {}, seeded(11)),
        // overnight 3: every new voice and effect in one short song (kits, choke, riser, strings,
        // reese, the gated snare, the late snare, dusty)
        voices: { v: 1, bpm: 120, key: 0, scale: [0, 2, 3, 5, 7, 8, 10], master: { mixRev: 2, dusty: .5 },
            instruments: [{ type: 'boomkick', knobs: [.4, .5, .5], voiceRev: 2 }, { type: 'punchsnare', knobs: [.5, .6, .4], voiceRev: 2, gate: .6, lag: 20 },
                { type: 'ahat', knobs: [.05, .6, .5], voiceRev: 2, chokeGroup: 1 }, { type: 'ahat', knobs: [.7, .6, .5], voiceRev: 2, chokeGroup: 1 },
                { type: 'reese', knobs: [.6, .4, .4], voiceRev: 2, octave: -2 }, { type: 'strings', knobs: [.5, .4, .7], voiceRev: 2, octave: -1 },
                { type: 'riser', knobs: [.6, .4, .5], voiceRev: 2 }, { type: 'punchkick', knobs: [.5, .4, .7], voiceRev: 2 }, { type: 'boomsnare', knobs: [.5, .6, .5], voiceRev: 2 }],
            patterns: [{ inst: 0, notes: [[0], [8]] }, { inst: 1, notes: [[4], [12]] }, { inst: 2, notes: [[0], [4], [8], [12]] }, { inst: 3, notes: [[2], [6], [10], [14]] },
                { inst: 4, notes: [[0, 0, 6], [8, 3, 6]] }, { inst: 5, notes: [[0, 0, 16], [0, 2, 16], [0, 4, 16]] }, { inst: 6, bars: 2, notes: [[0, 0, 32]] },
                { inst: 7, notes: [[0], [10]] }, { inst: 8, notes: [[4], [12]] }],
            sections: [{ bars: 2, patterns: [0, 1, 2, 3, 4, 5, 6] }, { bars: 2, patterns: [7, 8, 2, 3, 4, 5] }] },
        synthwave: P.generate('synthwave', {}, seeded(11)),
        piano: P.generate('piano', {}, seeded(11)),
        // overnight 4: the master bus (glue, trim, limiter), the looped strings, a tom, brass (overnight 9: the orchestral packs retired),
        // the studio kit's snare and choked hats on their packs, and the measured piano
        overnight4: { v: 1, bpm: 110, key: -3, scale: [0, 2, 3, 5, 7, 8, 10], master: { mixRev: 3, glue: .6, loudness: -2, drive: .3 },
            instruments: [{ type: 'strings', knobs: [.5, .5, .5], voiceRev: 2, octave: -1, reverb: .4 }, { type: 'tom', knobs: [.5, .5, .5], voiceRev: 2, octave: -1 },
                { type: 'brass', knobs: [.5, .5, .5], voiceRev: 2, octave: -1 }, { type: 'kitsnare', knobs: [.5, .5, .5], voiceRev: 2 },
                { type: 'kithat', knobs: [.05, .5, .5], voiceRev: 2, chokeGroup: 1 }, { type: 'mpiano', knobs: [.5, .5, .5], voiceRev: 2, pedalGroup: 1 }],
            patterns: [{ inst: 0, bars: 4, notes: [[0, 0, 64], [0, 2, 64], [0, 4, 64]] }, { inst: 1, notes: [[0, 0], [8, 4], [14, 0], [15, 0]] },
                { inst: 2, bars: 2, notes: [[0, 2, 32], [0, 4, 32]] }, { inst: 3, notes: [[4, 0, 1, .4], [12, 0, 1, .9]] },
                { inst: 4, notes: [[0, 0, 1, .3], [2, 0, 1, .5], [4, 0, 1, .7], [6, 0, 1, .95]] }, { inst: 5, bars: 2, notes: [[0, 7, 8, .8], [8, 9, 8, .4], [16, 11, 16, .7]], pedals: [[0, 32]] }],
            sections: [{ bars: 4, patterns: [0, 1, 2, 3, 4, 5] }] },
    };
}

async function cdp(url)
{
    const ws = new WebSocket(url), pending = new Map, events = [];
    let id = 0;
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    ws.onmessage = m =>
    {
        const msg = JSON.parse(m.data);
        if (msg.id && pending.has(msg.id))
            pending.get(msg.id)(msg), pending.delete(msg.id);
        else if (msg.method)
            events.push(msg);
    };
    const send = (method, params = {}) => new Promise(res => { const n = ++id; pending.set(n, res); ws.send(JSON.stringify({ id: n, method, params })); });
    const evaluate = async (expression, timeout = 120000) =>
    {
        const r = await Promise.race([send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }),
            wait(timeout).then(() => ({ result: { exceptionDetails: { text: 'timed out' } } }))]);
        const res = r.result || {};
        if (res.exceptionDetails)
            throw new Error((res.exceptionDetails.exception && res.exceptionDetails.exception.description) || res.exceptionDetails.text);
        return res.result && res.result.value;
    };
    return { send, evaluate, events, close: () => ws.close() };
}

async function main()
{
    if (!chrome)
        throw new Error('no Chrome or Edge found');
    const server = await serve(port), profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-chrome-'));
    const browser = spawn(chrome, ['--headless=new', `--remote-debugging-port=${debug}`, `--user-data-dir=${profile}`,
        '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
    const report = { browser: chrome, checks: [] };
    const check = (name, ok, detail) => { report.checks.push({ name, ok: !!ok, detail }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? ': ' + JSON.stringify(detail) : '')); };
    try
    {
        let targets;
        for (let t = 0; t < 50 && !targets; ++t)
            try { targets = await (await fetch(`http://127.0.0.1:${debug}/json/list`)).json(); } catch (e) { await wait(200); }
        const page = targets.find(t => t.type == 'page');
        const c = await cdp(page.webSocketDebuggerUrl);
        await c.send('Runtime.enable');
        await c.send('Page.enable');
        report.version = (await (await fetch(`http://127.0.0.1:${debug}/json/version`)).json()).Browser;

        const errors = () => c.events.filter(e => e.method == 'Runtime.exceptionThrown').map(e => e.params.exceptionDetails.exception ? e.params.exceptionDetails.exception.description : e.params.exceptionDetails.text);
        const open = async file =>
        {
            c.events.length = 0;
            await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/${file}` });
            for (let t = 0; t < 100; ++t)
            {
                await wait(100);
                try { if (await c.evaluate('document.readyState') == 'complete') break; } catch (e) {}
            }
        };

        // --- dj.html ---
        await open('dj.html');
        await wait(1500);
        check('dj.html loads with no uncaught error', !errors().length, errors());

        // --- index.html ---
        await open('index.html');
        const packState = await c.evaluate(`new Promise(r => { const t = performance.now(), poll = () => packNote != 'loading' || performance.now() - t > 20000 ? r(packNote) : setTimeout(poll, 100); poll(); })`);
        check('index.html loads with no uncaught error', !errors().length, errors());
        // a shipped pack must load; with none shipped, the bench must say it plays the fallback
        check(shipped ? 'the shipped sample pack is fetched and registered' : 'no pack shipped: the bench reports it unavailable',
            shipped ? packState == 'ready' : packState == 'unavailable', packState);
        // the facts, for a Piano song (the bench opens on whatever style its menu shows): on the
        // synth piano by default, on the samples with 'Real piano samples' ticked (2026-11-27)
        const factsWith = real => c.evaluate(`new Promise(r => { document.getElementById('realpiano').checked = ${real}; document.getElementById('style').value = 'piano'; randomize(); setTimeout(() => r({ text: document.getElementById('facts').textContent,
            style: view.edit && view.edit.style, modes: (baking || music).voiceModes, revs: view.instruments.map(i => i.voiceRev), status: document.getElementById('status').textContent }), 4000); })`);
        const synthFacts = await factsWith(false), synthVoices = (synthFacts.text.match(/Voices.*$/) || [''])[0];
        check('the bench plays the synth piano by default, and says so', /synth piano/.test(synthVoices), { voices: synthVoices, modes: synthFacts.modes, errors: errors() });
        const facts = await factsWith(true), voices = (facts.text.match(/Voices.*$/) || [''])[0];
        check('the bench facts name the piano\'s voice mode (real piano samples ticked)', shipped ? /sampled/.test(voices) : /DSP fallback \(samples unavailable\)/.test(voices), { voices, style: facts.style, modes: facts.modes, revs: facts.revs, errors: errors(), status: facts.status });
        await c.evaluate(`document.getElementById('realpiano').checked = false`);

        // Extend: ticked, the song as heard grows (the end of its loop again at least) and the
        // facts say what was added; unticked, it plays once through again
        const extend = await c.evaluate(`new Promise(r => { const box = document.getElementById('loops'), before = heard.order.length;
            box.checked = true; box.onchange(); const on = { length: heard.order.length, text: (document.getElementById('facts').textContent.match(/Extended.*?(?=[A-Z][a-z]+ |$)/) || [''])[0] };
            box.checked = false; box.onchange(); r({ before, on, after: heard.order.length }); })`);
        check('Extend lengthens the song and says how; unticked it plays once through', extend.on.length > extend.before && /Extended/.test(extend.on.text) && extend.after == extend.before, { ...extend, errors: errors() });

        // the pattern grid follows Randomize: after each new song it shows that song's notes
        const grid = await c.evaluate(`new Promise(async r =>
        {
            const out = [];
            for (let k = 0; k < 4; ++k)
            {
                randomize();
                await new Promise(z => setTimeout(z, 300));
                const cells = [...document.querySelectorAll('#grid .cell')].map(e => e.classList.contains('on') ? 1 : 0).join('');
                // what the grid should show: the busiest section's first bar of the song showing
                const busiest = layout.sections.reduce((a, b) => view.sections[b.section].patterns.length > view.sections[a.section].patterns.length ? b : a, layout.sections[0]);
                const bar = busiest.start/layout.stepSamples/layout.barSteps|0, from = bar*layout.barSteps;
                const expect = rowsOf(view).map(([, g]) => [...Array(layout.barSteps).keys()].map(s => layout.notes.some(n => n.inst == g[0] && n.step - from == s) ? 1 : 0).join('')).join('');
                out.push(cells == expect);
            }
            r(out);
        })`);
        check('the pattern grid shows each new song after Randomize', grid.every(Boolean), grid);

        // overnight 12: Randomize, a style change (it randomizes) and loading a file forget the tracks kept for the songs
        // before (stems: up to 480 MB, a tab's memory on a small laptop or a phone after a few Randomizes). Once the new
        // song is baked, no track of the old one is kept, and the count of samples kept is the tracks' own
        const forget = await c.evaluate(`(async () =>
        {
            const wait = ms => new Promise(z => setTimeout(z, ms)), until = async (ok, ms) => { const t = performance.now(); while (!ok() && performance.now() - t < ms) await wait(50); };
            const baked = () => !baking && music && music.ready, out = {};
            const step = async (name, act) =>
            {
                await until(baked, 60000);
                const before = new Set(stems.keys()), was = music;
                act();
                await until(() => music !== was && baked(), 60000);
                out[name] = { before: before.size, after: stems.size, kept: [...stems.keys()].filter(k => before.has(k)).length,
                    size: stems.size_ || 0, sum: [...stems.values()].reduce((a, v) => a + v.track.length, 0), baked: !!baked() };
            };
            const style = document.getElementById('style');
            style.value = 'synthwave';
            await step('randomize', () => randomize());
            await step('style change', () => { style.value = 'lofi'; style.onchange(); });
            await step('load a file', () => open(new File([JSON.stringify(generate('house', {}, (${seededSource})(5)))], 'smoke.json')));
            return out;
        })()`);
        check('Randomize, a style change and loading a file keep no track of the song before (the bench\'s stem cache)',
            Object.values(forget).every(x => x.baked && x.before > 0 && x.after > 0 && x.kept == 0 && x.size == x.sum), { ...forget, errors: errors() });

        // overnight 10, Q6: a row label mutes its part (the output's level falls), shift-click solos it (only
        // its instruments heard), shift-click again brings everything back (the same sound as before)
        const mute = await c.evaluate(`(async () =>
        {
            const baked = async was => { const t = performance.now(); while ((music === was || !music || !music.ready || baking) && performance.now() - t < 60000) await new Promise(z => setTimeout(z, 100)); return music; };
            const level = m => { const x = m.samples[0]; let e = 0; for (let i = 0; i < x.length; i += 7) e += x[i]*x[i]; return Math.sqrt(7*e/x.length); };
            const click = (k, shiftKey) => document.querySelector('#grid [data-mute="' + k + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey }));
            const style = document.getElementById('style'), was = style.value;
            // (overnight 11: one seeded song, not Randomize's: in some songs the lead sits so low under the master's
            // glue that muting it moved the level less than the bound, and the check failed at random)
            style.value = 'synthwave'; muted = new Set, soloed = null; commit(generate('synthwave', {}, (${seededSource})(1)), 'smoke', 'new');
            let m = await baked(null);
            const all = level(m), lead = rowsOf(view).find(r => /lead/.test(r[0]))[1], k = lead[0];
            click(k, false); m = await baked(m);
            const mutedLevel = level(m), mutedShown = document.querySelector('#grid [data-mute="' + k + '"]').classList.contains('muted');
            click(k, false); m = await baked(m);
            click(k, true); m = await baked(m);
            const silent = ${silentSource}, soloHeard = heard.instruments.map((x, i) => x.type == 'none' || !x.vol || silent.includes(i) ? -1 : i).filter(i => i >= 0), soloShown = document.querySelector('#grid [data-mute="' + k + '"]').classList.contains('solo');
            click(k, true); m = await baked(m);
            const back = level(m);
            style.value = was; randomize();
            return { all, mutedLevel, mutedShown, lead, soloHeard, soloShown, back };
        })()`);
        // overnight 10, Q8: while a new song bakes, the timeline shades what cannot play yet; baked, nothing is shaded
        const shade = await c.evaluate(`(async () =>
        {
            const style = document.getElementById('style'), was = style.value, seen = [];
            style.value = 'lofi'; randomize();
            const t = performance.now();
            while (performance.now() - t < 60000 && !(music && music.ready && !baking)) { seen.push(parseFloat(document.getElementById('wait').style.left)); await new Promise(z => setTimeout(z, 50)); }
            await new Promise(z => setTimeout(z, 100));
            const after = parseFloat(document.getElementById('wait').style.left);
            style.value = was; randomize();
            return { least: Math.min(...seen), after };
        })()`);
        check('while a song bakes the timeline shades what cannot play yet; baked, none', shade.least < 100 && shade.after == 100, shade);
        check('mute lowers the output, solo leaves only that row heard, shift-click again restores all',
            mute.mutedLevel < .995*mute.all && mute.mutedShown && mute.soloShown && mute.soloHeard.every(i => mute.lead.includes(i)) && Math.abs(mute.back - mute.all) < 1e-6*Math.max(1, mute.all), mute);

        // overnight 11, #8: after undo or redo, the mute and solo state is the song showing's: a row that
        // song does not have is dropped (never a solo on a row that is gone, never a mute moved onto another
        // instrument), a row it has stays as it was; what is heard and what the labels show agree
        const undoMute = await c.evaluate(`(async () =>
        {
            const style = document.getElementById('style'), was = style.value, tap = id => document.getElementById(id).click();
            const click = (name, shiftKey) => document.querySelector('#grid [data-mute="' + rowsOf(view).find(r => r[0] == name)[1][0] + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey }));
            // the state showing: each row's label, and the instruments silent in what is heard
            const state = () =>
            {
                const silent = ${silentSource};
                return { style: view.edit.style, rows: rowsOf(view).map(([name, group]) =>
                {
                    const b = document.querySelector('#grid [data-mute="' + group[0] + '"]');
                    return [name, b.classList.contains('solo') ? 'solo' : b.classList.contains('muted') ? 'muted' : '', group.some(i => silent.includes(i)) ? 'silent' : ''];
                }) };
            };
            const out = {};
            style.value = 'synthwave'; randomize();
            style.value = 'techno'; randomize();
            click('bass', true); out.soloed = state();          // (techno's bass row is the band styles' perc)
            tap('undo'); out.undoSolo = state();
            tap('redo'); out.redoSolo = state();
            click('lead', false); out.muted = state();          // (techno's lead row is the band styles' bass)
            tap('undo'); out.undoMute = state();
            // the same style: a row it still has keeps its mute through a change and its undo
            style.value = 'synthwave'; randomize();
            click('lead', false); tap('mutate'); out.kept = state();
            tap('undo'); out.undoKept = state();
            style.value = was; randomize();
            return out;
        })()`);
        // (a label says what is heard: muted or not soloed while one is, silent; else heard)
        const agrees = s => s.rows.every(([, label, silent]) => (label == 'muted' || label == '' && s.rows.some(r => r[1] == 'solo')) == (silent == 'silent'));
        const only = (s, name, label) => s.rows.every(([n, l]) => n == name ? l == label : l == '');
        check('#8 after undo or redo the mute and solo state is the song showing\'s (gone rows dropped, kept rows kept)',
            Object.values(undoMute).every(agrees) && undoMute.soloed.rows.every(([n, l]) => l == (n == 'bass' ? 'solo' : 'muted')) && only(undoMute.undoSolo, null, '') && only(undoMute.redoSolo, null, '') &&
            only(undoMute.muted, 'lead', 'muted') && only(undoMute.undoMute, null, '') && only(undoMute.kept, 'lead', 'muted') && only(undoMute.undoKept, 'lead', 'muted'), undoMute);

        // overnight 11, Task 6: a mute or solo is heard within 300 ms of the click (the target is 250) on a 3-minute
        // Synthwave song, deep in it: a window from the place takes over there (no restart, no jump), and the whole
        // song after it with no hold (bake.js A WINDOW; the window's sound is tests/mute.test.js's)
        // (heard: the hand-over begins musicLead after the bench takes over, playback.js FROM ANOTHER LOAD, so ms counts
        // to then, not to the takeover alone; the crossfade, musicFollowFade, follows. Overnight 11's final review)
        const fast = await c.evaluate(`(async () =>
        {
            const wait = ms => new Promise(z => setTimeout(z, ms)), until = async (ok, ms) => { const t = performance.now(); while (!ok() && performance.now() - t < ms) await wait(20); };
            const click = (name, shiftKey) => document.querySelector('#grid [data-mute="' + rowsOf(view).find(r => r[0] == name)[1][0] + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey }));
            const style = document.getElementById('style'), was = style.value;
            style.value = 'synthwave'; muted = new Set, soloed = null; commit(generate('synthwave', {}, (${seededSource})(19)), 'smoke', 'new');
            const seconds = layout.length/musicRate;
            // the whole song baked (its tracks kept), then playing from 40% in
            play(0);
            await until(() => music && music.ready && !baking, 90000);
            play(Math.round(.4*layout.length/layout.beatSamples));
            await wait(1500);
            const out = [];
            for (const [name, shift] of [['lead', false], ['lead', false], ['bass', true], ['bass', true]])
            {
                const old = music, before = old.time, t0 = performance.now();
                click(name, shift);
                while (music === old && performance.now() - t0 < 10000)
                    await new Promise(z => setTimeout(z, 1));
                const ms = performance.now() - t0, m = music, x = { click: (shift ? 'shift-' : '') + name, ms: Math.round(ms + 1e3*musicLead), takeover: Math.round(ms), window: m.previewFrom > 0 && !m.ready,
                    playing: m.playing, jump: +(m.time - before - ms/1e3).toFixed(3), silent: silenced().length };
                await until(() => music.ready && !baking, 60000);
                x.whole = Math.round(performance.now() - t0), x.held = +music.stalled.toFixed(3);
                out.push(x);
                await wait(500);
            }
            stop();
            style.value = was; randomize();
            return { seconds, out };
        })()`, 300000);
        check('fast mute/solo: heard within 300 ms of the click (target 250) on a 3-minute Synthwave song, from a window at the place, no restart, no hold',
            fast.seconds > 170 && fast.out.length == 4 && fast.out.every(x => x.ms < 300 && x.window && x.playing && Math.abs(x.jump) < .1 && !x.held), fast);

        // overnight 11's final review: a mute or solo clicked while the song rings out past its end (an ending's tail, the
        // last seconds the bench plays). The place was taken round to the song's top, a window baked there took over,
        // could not play from the ring-out and stopped the old song: silence for the whole bake while the bench showed
        // playing, then the ring-out again from its start. Now the ring-out plays on (or the whole bake takes over in it,
        // where it is): the place never goes back, nothing is silent while the bench plays, the song ends where its
        // ring-out does, and nothing plays again after
        // (an edit there too, a knob turned: the notes heard change, so the place was taken round to the top the same way)
        const ringOutWith = act => c.evaluate(`(async () =>
        {
            const wait = ms => new Promise(z => setTimeout(z, ms)), until = async (ok, ms) => { const t = performance.now(); while (!ok() && performance.now() - t < ms) await wait(20); };
            const style = document.getElementById('style'), was = style.value;
            style.value = 'ambient'; muted = new Set, soloed = null; commit(generate('ambient', {}, (${seededSource})(1)), 'smoke', 'new');
            const seconds = layout.length/musicRate;
            play(0);
            await until(() => music && music.ready && !baking, 90000);
            const tail = music.samples[0].length/musicRate - seconds;
            play(Math.round((seconds - 1)*musicRate/layout.beatSamples));
            await until(() => music.time > seconds + 1, 10000);
            const from = music.time, heads = [], t0 = performance.now();
            ${act}
            // (the place while the bench plays: -1 for nothing sounding, an ending played out aside)
            while (playing && performance.now() - t0 < 30000)
            {
                music && (music.playing || !music.ended) && heads.push(music.playing ? music.time : -1);
                await wait(10);
            }
            const ms = performance.now() - t0;
            await until(() => !baking, 60000);
            await wait(300);
            let back = 0, lost = 0, prev = -1;
            for (const h of heads)
                h < 0 ? ++lost : (prev >= 0 && (back = Math.min(back, h - prev)), prev = h); // (back: against the last place heard, across a silence)
            const out = { seconds: +seconds.toFixed(2), tail: +tail.toFixed(2), from: +from.toFixed(3), left: +(seconds + tail - from).toFixed(3), ms: Math.round(ms),
                last: heads.length ? +heads[heads.length - 1].toFixed(3) : null, back: +back.toFixed(3), notPlaying: lost, after: { playing, sounding: !!music.playing, playFrom } };
            stop();
            style.value = was; randomize();
            return out;
        })()`, 300000);
        const ringOut = await ringOutWith(`document.querySelector('#grid [data-mute="' + rowsOf(view)[0][1][0] + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));`);
        const ringEdit = await ringOutWith(`{ const i = rowsOf(view)[0][1][0]; setKnobs(i, view.instruments[i].knobs.map(k => Math.min(1, k + .15))); }`);
        check('a mute clicked in a song\'s ring-out: the ring-out plays on to its end, never silent, never back to its start, and nothing plays again after',
            ringOut.tail > 2 && ringOut.from > ringOut.seconds + .5 && ringOut.back > -.05 && !ringOut.notPlaying && ringOut.ms < 1e3*ringOut.left + 500 &&
            !ringOut.after.playing && !ringOut.after.sounding && ringOut.after.playFrom == 0, ringOut);
        check('an edit (a knob turned) in a song\'s ring-out: the same, the ring-out plays on to its end, never silent, never back, nothing again after',
            ringEdit.tail > 2 && ringEdit.from > ringEdit.seconds + .5 && ringEdit.back > -.05 && !ringEdit.notPlaying && ringEdit.ms < 1e3*ringEdit.left + 500 &&
            !ringEdit.after.playing && !ringEdit.after.sounding && ringEdit.after.playFrom == 0, ringEdit);

        // overnight 11's review: what a mute or solo sounds like as it takes over. (1) The hand-over is a crossfade: the
        // levels of every song and window sounding, read from what was scheduled on their faders, never add up past full
        // (the old code stopped the old mix over 15 ms and started the new one at full level, the two near-identical
        // mixes heard together, up to twice the level). (2) Quick clicks, each while the one before's window plays and
        // bakes on: the bench's output (a tap on its master gain on the audio thread, block by block) never falls far
        // under the last song baked there, and the playhead never jumps back or stops (the old code cut the window
        // playing, then replayed from the earlier click's place; a third click in that gap was silent until the whole
        // bake was done). It also caught two faults of the hand-overs after: the whole song's buffer was filled after
        // the time to start it was read, so it started late and the one before had faded (a moment of silence); and a
        // window's fade out to the longer one began at its fade in's end, seconds early (playback.js fadeOut).
        const handover = await c.evaluate(`(async () =>
        {
            const wait = ms => new Promise(z => setTimeout(z, ms)), until = async (ok, ms) => { const t = performance.now(); while (!ok() && performance.now() - t < ms) await wait(10); };
            const click = (name, shiftKey) => document.querySelector('#grid [data-mute="' + rowsOf(view).find(r => r[0] == name)[1][0] + '"]').dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey }));
            const style = document.getElementById('style'), was = style.value;
            style.value = 'synthwave'; muted = new Set, soloed = null; commit(generate('synthwave', {}, (${seededSource})(19)), 'smoke', 'new');
            play(0);
            await until(() => music && music.ready && !baking, 90000);
            // every source started from here on, and every level its fader was given (the bench's context, wrapped)
            const sources = [], makeSource = context.createBufferSource, makeGain = context.createGain;
            // (a fader's level at time t: its events in time order, as Web Audio plays them)
            const levelAt = (g, t) =>
            {
                let v = g.first, from = -Infinity;
                for (const e of [...g.events].sort((a, b) => a.t - b.t))
                {
                    if (e.t > t)
                        return e.kind == 'ramp' && from > -Infinity ? v + (e.v - v)*(t - from)/(e.t - from) : v;
                    v = e.v, from = e.t;
                }
                return v;
            };
            context.createGain = function()
            {
                const g = makeGain.call(context), p = g.gain;
                g.events = [], g.first = p.value;
                for (const k of ['setValueAtTime', 'linearRampToValueAtTime'])
                {
                    const real = p[k].bind(p);
                    p[k] = (v, t) => (g.events.push({ kind: k == 'setValueAtTime' ? 'set' : 'ramp', v, t }), real(v, t));
                }
                for (const k of ['cancelScheduledValues', 'cancelAndHoldAtTime'])
                {
                    const real = p[k] && p[k].bind(p);
                    real && (p[k] = t => { const v = levelAt(g, t); g.events = g.events.filter(e => e.t < t); k == 'cancelAndHoldAtTime' && g.events.push({ kind: 'set', v, t }); return real(t); });
                }
                // (a value set straight: from now)
                const real = Object.getOwnPropertyDescriptor(AudioParam.prototype, 'value');
                Object.defineProperty(p, 'value', { get: () => real.get.call(p), set: v => { real.set.call(p, v); g.events.length || (g.first = v); } });
                return g;
            };
            context.createBufferSource = function()
            {
                const s = makeSource.call(context), connect = s.connect.bind(s), start = s.start.bind(s), stop = s.stop.bind(s);
                s.connect = x => (s.fader = x, connect(x));
                s.start = (when, offset) => (sources.push(s), s.when = Math.max(when, context.currentTime), start(when, offset));
                s.stop = when => (s.end = when ?? context.currentTime, stop(when));
                return s;
            };
            const sounding = t => sources.reduce((sum, s) => sum + (t < s.when || s.end != null && t >= s.end || !s.fader || !s.fader.events ? 0 : levelAt(s.fader, t)), 0);
            // the tap: every block's peak and RMS (1024 frames), at its time on the context's clock, measured on the audio
            // thread (an AudioWorklet: a ScriptProcessor on the page's thread misses blocks while a bake holds it)
            const blocks = [], code = 'registerProcessor("r11tap", class extends AudioWorkletProcessor { constructor() { super(); this.n = 0; this.peak = 0; this.sum = 0; this.t = 0; }' +
                ' process(inputs) { const x = inputs[0]; if (!this.n) this.t = currentTime; for (const ch of x) for (let i = 0; i < ch.length; ++i) { this.peak = Math.max(this.peak, Math.abs(ch[i])); this.sum += ch[i]*ch[i]; }' +
                ' this.n += 128; if (this.n >= 1024) { this.port.postMessage({ t: this.t, peak: this.peak, rms: Math.sqrt(this.sum/(Math.max(1, x.length)*1024)) }); this.n = 0; this.peak = 0; this.sum = 0; } return true; } });';
            await context.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
            const tap = new AudioWorkletNode(context, 'r11tap', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] }), sink = context.createGain();
            sink.gain.value = 0;
            tap.port.onmessage = e => blocks.push(e.data);
            master.connect(tap); tap.connect(sink); sink.connect(context.destination);
            // the playhead against the clock, every 10 ms
            const heads = [];
            let tracking = true;
            (async () => { while (tracking) { heads.push({ t: context.currentTime, song: music && music.playing ? music.time : -1 }); await wait(10); } })();
            play(Math.round(.4*layout.length/layout.beatSamples));
            await wait(2000);
            const t0 = context.currentTime;
            // (1) a mute and an unmute, each let finish
            for (const name of ['lead', 'lead'])
            {
                const old = music;
                click(name, false);
                await until(() => music !== old, 10000);
                await until(() => music.ready && !baking, 60000);
                await wait(600);
            }
            const t1 = context.currentTime;
            let most = 0;
            for (let t = t0; t < t1; t += 5e-4)
                most = Math.max(most, sounding(t));
            // (2) three quick clicks: the second as soon as the first one's window is heard (its bake going on), the
            // third 60 ms after the second
            const quick = [];
            for (const [name, then] of [['lead', 'heard'], ['bass', 60], ['hat', 'heard']])
            {
                const old = music, playingWindow = !!(old && old === baking && old.playing && !old.ready && old.previewFrom > 0);
                click(name, false);
                quick.push({ click: name, playingWindow, at: context.currentTime });
                then == 'heard' ? (await until(() => music !== old && music.playing, 10000), await wait(60)) : await wait(then);
            }
            await until(() => music.ready && !baking, 60000);
            await wait(800);
            const t2 = context.currentTime, final = music.samples, ref = { t: context.currentTime, song: music.time };
            tracking = false;
            master.disconnect(tap); tap.disconnect(); tap.port.onmessage = null;
            context.createBufferSource = makeSource, context.createGain = makeGain;
            stop();
            style.value = was; randomize();
            // what was heard over the quick clicks, block by block (23 ms), against the last song baked there (all three
            // rows muted: the least that should be heard): a drop-out is a run of blocks far under it
            const after = blocks.filter(b => b.t >= t0 && b.t < t2), gap = blocks.filter(b => b.t >= t1 && b.t < t2);
            const expected = t =>
            {
                const i = Math.round((ref.song + t - ref.t)*musicRate);
                let e = 0;
                for (let c = 0; c < final.length; ++c) for (let k = Math.max(0, i); k < Math.min(final[c].length, i + 1024); ++k) e += final[c][k]**2;
                return Math.sqrt(e/(final.length*1024));
            };
            // the playhead: song time less the clock, from one reading to the next (a jump back or a stall shows)
            let back = 0, stalled = 0, lost = 0;
            const run = heads.filter(h => h.t >= t1 && h.t < t2);
            for (let i = 1; i < run.length; ++i)
            {
                if (run[i].song < 0) { ++lost; continue; }
                if (run[i - 1].song < 0) continue;
                const d = (run[i].song - run[i - 1].song) - (run[i].t - run[i - 1].t);
                back = Math.min(back, d), stalled = Math.max(stalled, -d);
            }
            let quiet = 0, quietRun = 0, quietAt = null;
            for (const b of gap)
            {
                const want = expected(b.t);
                quietRun = want > .02 && b.rms < .3*want ? quietRun + 1 : 0;
                quietRun > quiet && (quiet = quietRun, quietAt = +(b.t - t1).toFixed(3));
            }
            quick.forEach(q => q.at = +(q.at - t1).toFixed(3));


            return { blocks: blocks.length, sources: sources.length, together: +most.toFixed(4), peak: +Math.max(...after.map(b => b.peak)).toFixed(4),
                quietBlocksInARow: quiet, quietAt, quick, back: +back.toFixed(3), stalled: +stalled.toFixed(3), notPlaying: lost };
        })()`, 300000);
        check('a mute\'s hand-over is a crossfade (the levels sounding never add past full); quick clicks over a playing window never drop out or jump back',
            handover.blocks > 100 && handover.sources >= 4 && handover.together <= 1 + 1e-6 && handover.quick[1].playingWindow && handover.quietBlocksInARow < 3 && handover.back > -.05 && handover.stalled < .05 && !handover.notPlaying, handover);

        // overnight 11, Task 6b: the palette name on the bench is a button that cycles the style's palettes (every style that
        // has them, round to the first again): the sounds change and the notes do not (the layout's notes the same, note for
        // note), the name shown changes with it, and the song bakes with no error
        const paletteErrors = errors().length;
        const palettes = await c.evaluate(`(async () =>
        {
            const wait = ms => new Promise(z => setTimeout(z, ms)), button = document.getElementById('palette'), style = document.getElementById('style'), was = style.value, out = {};
            const notes = () => JSON.stringify(layout.notes.map(n => [n.time, n.pitch, n.inst, n.length, n.vel])), sounds = () => JSON.stringify([view.instruments, view.master.eq]);
            for (const name of Object.keys(musicStyles).filter(k => (musicStyleNamed(k).palettes || []).length > 1))
            {
                style.value = name; muted = new Set, soloed = null; commit(generate(name, {}, (${seededSource})(3)), 'smoke', 'new');
                const first = view.edit.palette, steps = [];
                for (let k = 0; k < musicStyleNamed(name).palettes.length; ++k)
                {
                    const before = { notes: notes(), sounds: sounds(), palette: view.edit.palette };
                    if (!button || button.hidden)
                        break;
                    button.click();
                    steps.push({ from: before.palette, to: view.edit.palette, label: button.textContent, notes: notes() == before.notes, sounds: sounds() != before.sounds });
                }
                const t = performance.now();
                while (!(music && music.ready && !baking) && performance.now() - t < 60000)
                    await wait(50);
                out[name] = { first, steps, back: view.edit.palette == first, baked: !!(music && music.ready && !music.error) };
            }
            style.value = was; randomize();
            return { button: !!button, out };
        })()`, 600000);
        const paletteNew = [...errors().slice(paletteErrors), ...c.events.filter(e => e.method == 'Runtime.consoleAPICalled' && e.params.type == 'error').map(e => e.params.args.map(a => a.value ?? a.description).join(' '))];
        check('the palette button cycles the palettes of the style: sounds change, notes do not, the name shown changes, no error',
            palettes.button && Object.keys(palettes.out).length >= 6 && !paletteNew.length && Object.values(palettes.out).every(p => p.back && p.baked && p.steps.length > 1 &&
                p.steps.every(x => x.notes && x.sounds && x.to != x.from && x.label.includes(x.to))), { ...palettes, errors: paletteNew });

        // overnight 11's review: after a palette click, the next verb (here the kick's volume, from its slider: the
        // generator builds the whole song again from the draws) keeps every note and the palette heard. (The draws had
        // taken the new palette, so that build moved the notes of parts nobody touched in most songs: 22 of 36 in Node.)
        const palEdit = await c.evaluate(`(async () =>
        {
            const style = document.getElementById('style'), was = style.value, out = [];
            const notes = () => JSON.stringify(layout.notes.map(n => [n.time, n.pitch, n.inst, n.length, n.vel]));
            for (const name of Object.keys(musicStyles).filter(k => (musicStyleNamed(k).palettes || []).length > 1))
                for (let seed = 1; seed <= 3; ++seed)
                {
                    style.value = name; muted = new Set, soloed = null; commit(generate(name, {}, (${seededSource})(seed)), 'smoke', 'new');
                    document.getElementById('palette').click();
                    const before = { notes: notes(), palette: view.edit.palette, sounds: JSON.stringify(view.instruments.slice(1)) };
                    const kick = (rowsOf(view).find(r => r[0] == 'kick') || [0, [0]])[1][0], slider = document.querySelector('#insts [data-vol="' + kick + '"]');
                    slider.value = .5;
                    slider.dispatchEvent(new Event('change', { bubbles: true }));
                    out.push({ style: name, seed, palette: before.palette, volume: view.instruments[kick].vol, notes: notes() == before.notes,
                        kept: view.edit.palette == before.palette && JSON.stringify(view.instruments.slice(1)) == before.sounds });
                }
            const t = performance.now();
            while (!(music && music.ready && !baking) && performance.now() - t < 60000)
                await new Promise(z => setTimeout(z, 50));
            const baked = !!(music && music.ready && !music.error);
            style.value = was; randomize();
            return { out, baked, moved: out.filter(x => !x.notes).map(x => x.style + ' ' + x.seed), lost: out.filter(x => !x.kept).map(x => x.style + ' ' + x.seed) };
        })()`, 600000);
        check('after a palette click, a volume change (a whole rebuild from the draws) keeps every note and the palette heard',
            palEdit.out.length >= 18 && palEdit.baked && !palEdit.moved.length && !palEdit.lost.length && palEdit.out.every(x => Math.abs(x.volume - .5) < 1e-9), palEdit);

        // overnight 9, Audition: a button on every row of every style's song; each click renders
        // and plays with no error. (clickAll: every audition button in turn, each awaited)
        const consoleErrors = () => c.events.filter(e => e.method == 'Runtime.consoleAPICalled' && e.params.type == 'error').map(e => e.params.args.map(a => a.value ?? a.description).join(' '));
        const clickAll = `async () =>
        {
            // (each row's button found again at its click: a pack that arrives meanwhile bakes the song again and
            // redraws the rows, and a button from before is no longer on the page, so a click on it does nothing)
            const out = [], buttons = () => [...document.querySelectorAll('#insts [data-audition]')];
            for (const id of buttons().map(b => b.dataset.audition))
            {
                const b = buttons().find(e => e.dataset.audition == id);
                if (!b)
                {
                    out.push({ row: 'row ' + id + ' gone', ok: false });
                    continue;
                }
                window.__lastAudition = null;
                const t = performance.now(), row = b.closest('.inst').querySelector('h3').textContent;
                b.click();
                while (!window.__lastAudition && performance.now() - t < 20000)
                    await new Promise(z => setTimeout(z, 50));
                out.push({ row, ok: !!window.__lastAudition, ...(window.__lastAudition || {}), ms: Math.round(performance.now() - t) });
            }
            auditionStop();
            return out;
        }`;
        const auditions = await c.evaluate(`(async () =>
        {
            const out = {};
            for (const style of Object.keys(musicStyles))
            {
                document.getElementById('style').value = style;
                randomize();
                await new Promise(z => setTimeout(z, 300));
                const rows = rowsOf(view).map(r => r[0]), buttons = [...document.querySelectorAll('#insts .inst')].map(e => !!e.querySelector('[data-audition]'));
                out[style] = { rows: rows.length, buttons: buttons.filter(Boolean).length, allRows: buttons.length == rows.length && buttons.every(Boolean), clicks: await (${clickAll})() };
            }
            return out;
        })()`, 600000);
        const auditionErrors = [...errors(), ...consoleErrors()];
        check('an Audition button on every active row of every style', Object.values(auditions).every(a => a.allRows && a.rows > 0), Object.fromEntries(Object.entries(auditions).map(([k, a]) => [k, `${a.buttons}/${a.rows}`])));
        check('every Audition click renders and plays, with no console error', !auditionErrors.length && Object.values(auditions).every(a => a.clicks.every(x => x.ok && x.seconds > 0)),
            { errors: auditionErrors, failed: Object.entries(auditions).flatMap(([k, a]) => a.clicks.filter(x => !x.ok || !(x.seconds > 0)).map(x => k + ': ' + x.row)), clicks: Object.values(auditions).reduce((n, a) => n + a.clicks.length, 0) });

        // a sampled voice is auditioned from its pack, not its fallback: a fresh page (only the
        // piano's pack asked for), a song of every sampled type, each clicked
        await open('index.html');
        await c.evaluate(`new Promise(r => { const t = performance.now(), poll = () => packNote != 'loading' || performance.now() - t > 20000 ? r(packNote) : setTimeout(poll, 100); poll(); })`);
        const sampledTypes = ['vibes', 'marimba', 'kalimba', 'fmpiano', 'suscymbal', 'kitsnare', 'kithat', 'piano'];
        const sampledSong = { v: 1, bpm: 100, key: 0, scale: [0, 2, 4, 5, 7, 9, 11],
            instruments: sampledTypes.map(type => ({ type, knobs: [.5, .5, .5], voiceRev: 2, vol: .8 })),
            patterns: sampledTypes.map((_, inst) => ({ inst, notes: [[0, 0, 4]] })), sections: [{ bars: 1, patterns: sampledTypes.map((_, k) => k) }] };
        const sampled = await c.evaluate(`(async () =>
        {
            document.getElementById('realpiano').checked = true;
            const before = ${JSON.stringify(sampledTypes)}.map(t => instrumentType(t).sampled).filter(id => musicPackRegistry.has(id));
            commit(${JSON.stringify(sampledSong)}, 'smoke', 'new');
            await new Promise(z => setTimeout(z, 100));
            const clicks = await (${clickAll})();
            const registered = ${JSON.stringify(sampledTypes)}.map(t => [t, musicPackRegistry.has(instrumentType(t).sampled)]);
            document.getElementById('realpiano').checked = false;
            return { before, clicks, registered };
        })()`, 300000);
        const sampledErrors = [...errors(), ...consoleErrors()];
        check('a sampled voice auditions from its pack (registered, mode sampled), with no console error',
            !sampledErrors.length && sampled.clicks.length == sampledTypes.length && sampled.clicks.every(x => x.ok && (x.modes || []).every(m => /^sampled:/.test(m))) && sampled.registered.every(r => r[1]),
            { errors: sampledErrors, alreadyRegistered: sampled.before, clicks: sampled.clicks.map(x => `${x.row}: ${(x.modes || ['none']).join(',')} ${x.ms} ms`) });

        const songs = paritySongs();
        await c.evaluate(`window.__songs = ${JSON.stringify(songs)}; true`);

        // the sampled path: with no shipped pack, the cached candidate (tools/.cache, built by
        // tools/build-piano-pack.js) is registered by hand, so the browser's sampler is tested
        report.packUsed = packRel;
        const registered = await c.evaluate(`musicLoadPack(${JSON.stringify(packRel)}).then(e => e.id + '@' + e.rev + ':' + e.hash, e => 'failed: ' + e.message)`);
        check('the candidate pack registers in the browser (' + packRel + ')', !/^failed/.test(registered), registered);

        // time to first sound: a quick Piano song, from musicLoad to a running buffer source
        const first = await c.evaluate(`new Promise((resolve, reject) =>
        {
            const ctx = new AudioContext, t0 = performance.now();
            const m = musicLoad(__songs.piano, { context: ctx, quick: true,
                // (the play waiting starts just after onpreview returns)
                onpreview: () => setTimeout(() => resolve({ ms: Math.round(performance.now() - t0), playing: m.playing, time: m.time, state: ctx.state, modes: m.voiceModes, preview: m.preview }), 0),
                onerror: e => reject(e) });
            m.play();
            setTimeout(() => reject(new Error('no preview in 20 s')), 20000);
        })`);
        check('time to first sound (quick Piano, sampled)', first.playing && first.ms < 5000, first);

        // cancel
        const cancelled = await c.evaluate(`new Promise(resolve =>
        {
            let ready = 0, error = 0;
            const m = musicLoad(__songs.synthwave, { onready: () => ready++, onerror: () => error++ });
            setTimeout(() => m.cancel(), 40);
            setTimeout(() => resolve({ ready, error }), 3000);
        })`);
        check('a cancelled bake never reports ready or an error', !cancelled.ready && !cancelled.error, cancelled);

        // reroll then bake
        const rerolled = await c.evaluate(`new Promise((resolve, reject) =>
        {
            const s = reroll(__songs.synthwave, 'melody'), t0 = performance.now();
            musicLoad(s, { onready: m => resolve({ ms: Math.round(performance.now() - t0), length: m.samples[0].length }), onerror: reject });
        })`);
        check('a rerolled song bakes', rerolled.length > 0, rerolled);

        // missing pack
        const missing = await c.evaluate(`musicLoadPack('packs/no-such-pack.mgpk', { timeout: 3000 }).then(() => 'resolved', e => 'rejected: ' + e.message)`);
        check('a missing pack rejects', /^rejected/.test(missing), missing);
        const fallback = await c.evaluate(`new Promise((resolve, reject) =>
        {
            const s = JSON.parse(JSON.stringify(__songs.piano));
            s.instruments.forEach(i => i.pack = 'upright-nr1');
            const m = musicLoad(s, { onready: m => resolve({ modes: m.voiceModes, length: m.samples[0].length }), onerror: reject });
        })`);
        check('an unregistered approved pack plays the DSP fallback', fallback.modes.every(x => x == 'dsp'), fallback);

        // decoder parity
        if (fs.existsSync(packFile))
        {
            const P = loadAll(['samplerDecode']), node = P.samplerDecode(new Uint8Array(fs.readFileSync(packFile)));
            const nodeHash = fnv(node.zones.flatMap(z => z.layers.map(l => l.data)));
            const pageHash = await c.evaluate(`fetch(${JSON.stringify(packRel)}).then(r => r.arrayBuffer()).then(b =>
                { const p = samplerDecode(new Uint8Array(b)); return ${fnvSource}(p.zones.flatMap(z => z.layers.map(l => l.data))); })`);
            check('decoded pack samples: browser == Node (bit-exact integers)', nodeHash == pageHash, { node: nodeHash, browser: pageHash });
        }
        else
            check('decoded pack samples: browser == Node', false, 'no pack at ' + packRel);

        // render parity
        const P = loadAll(['musicBake', 'musicRegisterPack']);
        fs.existsSync(packFile) && P.musicRegisterPack(fs.readFileSync(packFile));
        // (overnight 4: the orchestral and kit packs, on both sides, before their song)
        const extra = ['kitsnare', 'kithat', 'vibes', 'marimba', 'kalimba', 'fmpiano', 'cymbal']; // (overnight 9: the orchestral packs retired; every shipped pack on both sides, as the bench may have fetched any)
        const loaded = await c.evaluate(`Promise.all(${JSON.stringify(extra)}.map(id => musicLoadPack('packs/' + id + '.mgpk').then(e => e.id, e => 'failed: ' + e.message)))`);
        check('the shipped packs register in the browser', loaded.every(x => !/^failed/.test(x)), loaded);
        for (const id of extra)
            P.musicRegisterPack(fs.readFileSync(path.join(root, 'packs', id + '.mgpk')));
        for (const name of ['techno', 'synthwave', 'piano', 'voices', 'overnight4'])
        {
            const b = P.musicBake(songs[name]), nodeHash = fnv(b.samples);
            const page = await c.evaluate(`(() => { const b = musicBake(__songs.${name}); window.__last = b.samples; return { hash: ${fnvSource}(b.samples), length: b.samples[0].length }; })()`);
            let detail = { node: nodeHash, browser: page.hash }, worst = 0;
            if (page.hash != nodeHash)
            {
                // the largest difference, over every 5th sample of both sides (transfer is slow)
                for (let ch = 0; ch < b.samples.length; ++ch)
                {
                    const theirs = await c.evaluate(`Array.from(__last[${ch}].filter((_, i) => i % 5 == 0))`);
                    theirs.forEach((v, k) => worst = Math.max(worst, Math.abs(v - b.samples[ch][k*5])));
                }
                detail.maxDiff = worst;
            }
            // the declared cross-engine tolerance (plan §1: no promise of bit identity across JS
            // engines for transcendental DSP): 1e-6, -120 dBFS
            check(`render parity, ${name}: browser == Node ${page.hash == nodeHash ? 'bit for bit' : 'within 1e-6'}`, page.hash == nodeHash || worst <= 1e-6, detail);
        }
        c.close();
    }
    finally
    {
        browser.kill();
        server.close();
        await wait(300);
        try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {}
        fs.mkdirSync(path.join(root, 'renders/pass-3'), { recursive: true });
        fs.writeFileSync(path.join(root, 'renders/pass-3/browser-smoke.json'), JSON.stringify(report, null, 1));
    }
    const failed = report.checks.filter(c => !c.ok).length;
    console.log(`${report.checks.length - failed}/${report.checks.length} passed in ${report.version}`);
    process.exit(failed ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(2); });
