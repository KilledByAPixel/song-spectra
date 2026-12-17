'use strict';

// DJ mode in a real browser, under Chrome's normal autoplay rule (a sound needs a user gesture):
// one real click on the start screen must start the music, with no second click.
//   node tools/dj-check.js [--shots] [path to chrome.exe]
// Prints PASS/FAIL lines; exits 1 on a failure.
// Checks (overnight 10, the visuals): song #1 plays its sample packs (preloaded while the start
// screen shows); every visual runs 3 s with no error and a lit canvas, and its frame() CPU is
// under 2 ms; V cycles and is remembered; H hides the HUD for video (H or Esc restores);
// switching before the first song plays, across skip(), after a 60 s frame gap, after a lost
// WebGL context and with ?nogl; an old djStyles leaves unseen styles enabled.
// (overnight 11) an old djStyles keeps switched-off styles off; start-screen toggles apply to song #1;
// the HUD comes back by mouse or touch (a corner button); a visual that threw is not drawn again.
// --shots: 1920x1080 screenshots of each visual, with HUD and in video mode, to
// renders/overnight-10/dj/ (and an index.html gallery there).

const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const { serve } = require('./serve.js');

const args = process.argv.slice(2), shots = args.includes('--shots');
const chrome = args.find(a => !a.startsWith('--')) || ['C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
const port = +(process.env.DJ_PORT || 8132), debug = +(process.env.DJ_DEBUG_PORT || 9334);
const wait = ms => new Promise(r => setTimeout(r, ms));
const shotDir = path.resolve(__dirname, '../renders/overnight-10/dj');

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
    const evaluate = async expression =>
    {
        const r = (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result || {};
        if (r.exceptionDetails)
            throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
        return r.result && r.result.value;
    };
    return { send, evaluate, events, close: () => ws.close() };
}

async function main()
{
    const server = await serve(port), profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-dj-'));
    const browser = spawn(chrome, [...(process.env.DJ_HEADED ? ['--window-position=-2400,0', '--window-size=900,700'] : ['--headless=new']), `--remote-debugging-port=${debug}`, `--user-data-dir=${profile}`,
        '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
        '--autoplay-policy=user-gesture-required', '--mute-audio', '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
    let failed = 0;
    const check = (name, ok, detail) => { ok || ++failed; console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? ': ' + JSON.stringify(detail) : '')); };
    try
    {
        let targets;
        for (let t = 0; t < 50 && !targets; ++t)
            try { targets = await (await fetch(`http://127.0.0.1:${debug}/json/list`)).json(); } catch (e) { await wait(200); }
        const c = await cdp(targets.find(t => t.type == 'page').webSocketDebuggerUrl);
        await c.send('Runtime.enable');
        await c.send('Page.enable');
        // (uncaught errors, but for the one the broken-visual check throws on purpose)
        const errors = () => c.events.filter(e => e.method == 'Runtime.exceptionThrown').map(e => e.params.exceptionDetails.exception ? e.params.exceptionDetails.exception.description : e.params.exceptionDetails.text)
            .filter(m => !/dj-check: a deliberate throw/.test(m));
        const open = async query =>
        {
            await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/dj.html${query || ''}` });
            await wait(300);
            for (let t = 0; t < 100 && await c.evaluate('document.readyState').catch(() => '') != 'complete'; ++t)
                await wait(100);
            await wait(500);
        };
        const click = async () =>
        {
            for (const type of ['mousePressed', 'mouseReleased'])
                await c.send('Input.dispatchMouseEvent', { type, x: 300, y: 300, button: 'left', clickCount: 1 });
        };
        const key = async (code, k) =>
        {
            for (const type of ['keyDown', 'keyUp'])
                await c.send('Input.dispatchKeyEvent', { type, code, key: k, windowsVirtualKeyCode: k.length == 1 ? k.toUpperCase().charCodeAt(0) : 27 });
            await wait(50);
        };
        // until the page's now song plays past `seconds`
        const playing = async (seconds = 1) =>
        {
            let state;
            for (let t = 0; t < 600; ++t)
            {
                await wait(100);
                state = await c.evaluate(`({ context: context.state, song: !!now, playing: !!(now && now.music.playing), time: now ? +now.music.time.toFixed(2) : 0, paused, button: document.getElementById('pause').textContent })`);
                if (state.playing && state.time > seconds)
                    break;
            }
            return state;
        };
        // the visual now drawing: how lit and how varied its canvas is (a probe at the next frame)
        const probe = () => c.evaluate('djProbe()');
        const lit = p => p && p.max > 40 && p.spread > 2;
        const allVisuals = await (async () => { await open(); return c.evaluate('djVisuals.map(v => ({ id: v.id, gl: v.gl }))'); })();

        // --- before the click: the packs are already on their way
        const preload = await c.evaluate('({ loads: musicPackLoads.size + musicPackRegistry.size, now: now === null })');
        check('the sample packs preload while the start screen shows', preload.loads > 0, preload);
        check('the kit registers notes first, then the tunnel, the ring and the particles', allVisuals.map(v => v.id).join() == 'notes,tunnel,ring,particles', allVisuals);
        await c.evaluate("djSetVisual('notes')");

        const clickedAt = Date.now();
        await click();
        // switching visuals while the first song is still starting (now === null)
        const early = await c.evaluate('now === null');
        for (let i = 0; i < allVisuals.length + 1; ++i)
            await key('KeyV', 'v');
        check('switching visuals before the first song plays does not throw', early && !errors().length, { nowWasNull: early, errors: errors() });
        await c.evaluate("djSetVisual('notes')");

        const state = await playing(1);
        state.secondsToSound = +((Date.now() - clickedAt)/1000 - state.time).toFixed(3);
        check('one click starts the music, and it plays on', state.playing && state.time > 1 && state.context == 'running' && !state.paused, state);
        check('time to sound stays under 3 s', state.secondsToSound < 3, state.secondsToSound);
        check('the button offers Pause while it plays', state.button == 'Pause', state.button);
        const voices = await c.evaluate(`now.song.instruments.map((x, i) => [x.type, now.music.voiceModes[i]]).filter(([t]) => instrumentType(t) && instrumentType(t).sampled)`);
        check('song #1 plays its sample packs, not the DSP fallbacks', voices.every(([, m]) => /^sampled/.test(m)), voices);
        const hue = await c.evaluate(`({ hue: getComputedStyle(document.documentElement).getPropertyValue('--hue').trim(), kick: typeHue[now.song.instruments[0].type], style: now.style })`);
        check('--hue comes from the song, not its kick', hue.hue !== '' && +hue.hue != hue.kick, hue);
        const missing = await c.evaluate(`['vibes', 'marimba', 'kalimba', 'fmpiano', 'suscymbal', 'dbass', 'strings', 'reese', 'kitsnare', 'kithat'].filter(t => typeHue[t] === undefined)
            .concat(['suscymbal', 'kitsnare', 'kithat'].filter(t => drumLane[t] === undefined).map(t => 'lane:' + t))`);
        check('every voice has a hue, every drum a lane', !missing.length, missing);

        // a song change: the outgoing song's begun notes scroll on after its audio stops
        const handover = await c.evaluate(`new Promise(r =>
        {
            const t0 = performance.now(), poll = () =>
            {
                if (performance.now() - t0 > 60000) return r({ timedOut: true, trails: trails.length });
                if (next && next.ready && !now.skipped) now.skipped = 1, skip();
                if (trails.length)
                {
                    const w = canvas.width, h = canvas.height, e = trails[0];
                    return r({ shownAfterStop: drawNotes(e, true, w, h, 6, .3), secondsSinceStop: +(context.currentTime - e.stoppedAt).toFixed(2) });
                }
                setTimeout(poll, 20);
            };
            poll();
        })`);
        check("after a song change, the old song's notes still scroll off", handover.shownAfterStop > 0, handover);
        for (let t = 0; t < 200 && await c.evaluate('trails.length'); ++t) await wait(100); // (a long pad note takes a while to scroll off)
        const left = await c.evaluate(`(() => { const e = trails[0]; return e ? { left: trails.length, shown: drawNotes(e, true, canvas.width, canvas.height, 6, .3), w: canvas.width, h: canvas.height, playing: e.music.playing, t: e.stoppedTime + context.currentTime - e.stoppedAt, len: e.length, hidden: document.hidden } : { left: 0 }; })()`);
        check('a stopped song is let go once its notes are off the screen', !left.left, left);
        check('no uncaught error', !errors().length, errors());

        // --- every visual: 3 s with no error, a lit canvas, and its frame() CPU
        const renderer = await c.evaluate('djRenderer()');
        console.log('WebGL renderer: ' + renderer);
        const cpu = {};
        for (const v of allVisuals)
        {
            const before = errors().length;
            const set = await c.evaluate(`djSetVisual('${v.id}')`);
            await c.evaluate('djFrameStats(true)');
            await wait(3000);
            const p = await probe(), stats = await c.evaluate('djFrameStats()');
            cpu[v.id] = stats[v.id];
            check(`${v.id}: runs 3 s with no error and a lit canvas`, set && errors().length == before && lit(p) && p.visual == v.id, { probe: p, errors: errors().slice(before) });
            check(`${v.id}: mean frame() CPU under 2 ms`, stats[v.id] && stats[v.id].mean < 2, stats[v.id]);
        }
        console.log('frame() CPU per visual (ms): ' + JSON.stringify(cpu));

        // --- (the final review) leaving a WebGL visual fades from its last frame, not from a cleared (black) buffer
        {
            await c.evaluate("djSetVisual('tunnel')");
            await wait(1500);
            const fade = await c.evaluate(`new Promise(r => { djSetVisual('ring'); requestAnimationFrame(() => requestAnimationFrame(() =>
            {
                const d = djFadeC.getImageData(0, 0, djFade.width, djFade.height).data;
                let sum = 0, max = 0;
                for (let i = 0; i < d.length; i += 4) { const y = (d[i] + d[i + 1] + d[i + 2])/3; sum += y; max = Math.max(max, y); }
                r({ mean: +(sum/(d.length/4)).toFixed(1), max, shown: djFade.style.display });
            })); })`);
            check('leaving the tunnel, the crossfade starts from its last frame (not black)', fade.shown == 'block' && fade.mean > 8 && fade.max > 60, fade);
        }

        // --- every visual survives a song change
        for (const v of allVisuals)
        {
            const before = errors().length;
            await c.evaluate(`djSetVisual('${v.id}')`);
            const changed = await c.evaluate(`new Promise(r =>
            {
                const t0 = performance.now(), was = now;
                const poll = () =>
                {
                    if (performance.now() - t0 > 60000) return r(false);
                    if (now !== was) return r(true);
                    next && next.ready && skip();
                    setTimeout(poll, 50);
                };
                poll();
            })`);
            await wait(1000);
            const p = await probe();
            check(`${v.id}: survives skip() to the next song`, changed && errors().length == before && lit(p), { changed, probe: p, errors: errors().slice(before) });
        }

        // --- skip pressed once while the song is held at a bar line, still baking (its stall growing at clock speed):
        // the next song takes over within the fade (the wrap-up review: endOf moved away as fast as the clock did)
        const heldSkip = await c.evaluate(`new Promise(r =>
        {
            const t0 = performance.now();
            const ready = () =>
            {
                if (performance.now() - t0 > 60000) return r({ ready: false });
                if (!(now && next && next.ready)) return setTimeout(ready, 50);
                const was = now, from = context.currentTime, base = was.music.stalled || 0;
                Object.defineProperty(was.music, 'stalled', { configurable: true, get: () => base + context.currentTime - from });
                skip();
                const s0 = performance.now();
                const poll = () =>
                {
                    if (now !== was) return r({ ready: true, changed: true, after: +((performance.now() - s0)/1000).toFixed(2), fade });
                    if (performance.now() - s0 > (fade + 3)*1000) return r({ ready: true, changed: false, fade });
                    setTimeout(poll, 50);
                };
                poll();
            };
            ready();
        })`);
        check('skip pressed once during a held preview still moves to the next song within the fade', heldSkip.ready && heldSkip.changed, heldSkip);

        // --- H: video mode
        const hud = () => c.evaluate(`[...document.querySelectorAll('.hud, .keys')].map(e => getComputedStyle(e).display != 'none' && getComputedStyle(e).visibility != 'hidden')`);
        await key('KeyH', 'h');
        const hidden = await hud();
        await key('KeyH', 'h');
        const shownH = await hud();
        await key('KeyH', 'h');
        await key('Escape', 'Escape');
        const shownEsc = await hud();
        check('H hides the HUD and the keys line; H or Esc restores them', hidden.length == 2 && hidden.every(x => !x) && shownH.every(x => x) && shownEsc.every(x => x), { hidden, shownH, shownEsc });

        // --- (Overnight 11, #4) the HUD without a keyboard: Hide by mouse; then a click or a tap on the view shows a small
        // corner button that fades out after a few seconds, and that button brings the HUD back (real pointer events)
        {
            const corner = () => c.evaluate(`(() =>
            {
                const b = document.getElementById('show');
                if (!b) return { exists: false, visible: false };
                const s = getComputedStyle(b), r = b.getBoundingClientRect();
                return { exists: true, visible: s.display != 'none' && s.visibility != 'hidden' && +s.opacity > .3, opacity: s.opacity, x: r.x + r.width/2, y: r.y + r.height/2, w: r.width };
            })()`);
            const centre = sel => c.evaluate(`(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); return { x: r.x + r.width/2, y: r.y + r.height/2 }; })()`);
            const mouseAt = async ({ x, y }) =>
            {
                for (const type of ['mousePressed', 'mouseReleased'])
                    await c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
                await wait(100);
            };
            const tapAt = async ({ x, y }) =>
            {
                await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
                await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
                await wait(100);
            };
            await c.evaluate("window.djCheckPointers = []; addEventListener('pointerdown', e => djCheckPointers.push(e.pointerType), true)");
            await mouseAt(await centre('#hide'));
            const hiddenByMouse = await hud();
            await mouseAt({ x: 300, y: 300 });
            await wait(500);
            const clicked = await corner();
            await wait(4500);
            const faded = await corner();
            await tapAt({ x: 300, y: 300 });
            await wait(500);
            const tapped = await corner();
            tapped.exists && await tapAt(tapped);
            await wait(300);
            const back = await hud(), pointers = await c.evaluate('djCheckPointers');
            check('no keyboard: Hide by mouse; a click or a tap shows a corner button that fades; tapping it brings the HUD back',
                hiddenByMouse.every(x => !x) && clicked.visible && clicked.w > 0 && !faded.visible && tapped.visible && back.every(x => x) && pointers.includes('mouse') && pointers.includes('touch'),
                { hiddenByMouse, clicked, faded, tapped, back, pointers });
            // H and Esc still work, and a tap in normal view leaves no button about
            await key('KeyH', 'h');
            const hiddenAgain = await hud();
            await key('Escape', 'Escape');
            await tapAt({ x: 300, y: 300 });
            await wait(500);
            const normal = await corner(), shownAgain = await hud();
            check('after the tap control, H still hides and Esc restores; no corner button in normal view', hiddenAgain.every(x => !x) && shownAgain.every(x => x) && !normal.visible, { hiddenAgain, shownAgain, normal });
        }

        // --- a tab hidden a minute: one 60 s frame gap
        await c.evaluate("djSetVisual('particles')");
        await wait(1500);
        await c.evaluate('djClockSkew += 60000');
        await wait(1000);
        const gap = await c.evaluate(`(() =>
        {
            const s = djLastState, bad = [];
            for (const k in s) if (typeof s[k] == 'number' && !Number.isFinite(s[k])) bad.push(k);
            return { dt: s.dt, maxDt: djMaxDt, bad, particles: djParticleCount(), nan: djParticleNaN() };
        })()`);
        check('a 60 s frame gap: dt capped, no NaN, the particle cap kept', gap.maxDt <= .1 && !gap.bad.length && !gap.nan && gap.particles <= 4000, gap);

        // --- auto visual: each song change advances the visual
        await c.evaluate("djSetVisual('notes'); djSetAuto(true)");
        const auto = await c.evaluate(`new Promise(r =>
        {
            const t0 = performance.now(), was = now, from = djVisualId();
            const poll = () =>
            {
                if (performance.now() - t0 > 60000) return r({ timedOut: true });
                if (now !== was) return r({ from, to: djVisualId(), saved: localStorage.djVisualAuto });
                next && next.ready && skip();
                setTimeout(poll, 50);
            };
            poll();
        })`);
        await c.evaluate('djSetAuto(false)');
        check('Auto visual advances the visual on each song change', auto.to && auto.to != auto.from && auto.saved == '1', auto);

        // --- a lost WebGL context: the page moves to a 2D visual and keeps running
        if (allVisuals.some(v => v.gl) && await c.evaluate('!!djGL'))
        {
            const before = errors().length;
            await c.evaluate("djSetVisual('tunnel')");
            await wait(500);
            await c.evaluate("djGL.getExtension('WEBGL_lose_context').loseContext()");
            await wait(800);
            const after = await c.evaluate('({ visual: djVisualId(), lost: djGLLost })');
            await key('KeyV', 'v');
            await key('KeyV', 'v');
            await wait(300);
            const p = await probe();
            check('a lost WebGL context: a 2D visual takes over, V skips the WebGL ones', after.lost && !djIsGl(allVisuals, after.visual) && !djIsGl(allVisuals, p.visual) && lit(p) && errors().length == before, { after, probe: p, errors: errors().slice(before) });
        }

        // --- screenshots, 1920x1080, with the HUD and in video mode
        if (shots)
        {
            // (a band style, so every part has something to show: DJ_SHOT_STYLE, Synthwave by default)
            await c.evaluate(`localStorage.djStyles = '${process.env.DJ_SHOT_STYLE || 'synthwave'}'; localStorage.djKnown = styleKeys.join()`);
            await open();
            await c.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
            await click();
            await playing(1);
            await c.evaluate("djSetVisual('notes')");
            // mid-song: once the whole song is baked, a little into its busiest section (play takes a beat)
            for (let t = 0; t < 300 && !await c.evaluate('now.music.ready'); ++t)
                await wait(100);
            await c.evaluate(`(() =>
            {
                const info = djSongInfo(now), L = now.layout, i = info.energy.indexOf(Math.max(...info.energy)), at = L.sections[i].start/musicRate + 4;
                now.music.play(at*musicRate/L.beatSamples);
                now.start = context.currentTime - at, now.end = context.currentTime + 600;
            })()`);
            fs.mkdirSync(shotDir, { recursive: true });
            for (const v of allVisuals)
            {
                await c.evaluate(`djSetVisual('${v.id}')`);
                await wait(2500);
                for (const video of [false, true])
                {
                    await c.evaluate(`djSetVideo(${video})`);
                    await wait(400);
                    const shot = await c.send('Page.captureScreenshot', { format: 'png' });
                    const file = path.join(shotDir, v.id + (video ? '-video' : '') + '.png');
                    fs.writeFileSync(file, Buffer.from(shot.result.data, 'base64'));
                    console.log('wrote ' + file);
                }
                await c.evaluate('djSetVideo(false)');
            }
            const song = await c.evaluate('now.song.name + " (" + musicStyles[now.style].name + ")"');
            fs.writeFileSync(path.join(shotDir, 'index.html'), `<!DOCTYPE html><meta charset=utf-8><title>DJ visuals, overnight 10</title>
<style>body{background:#08070d;color:#ddd;font:15px system-ui;margin:24px}img{width:100%;max-width:960px;display:block;margin:6px 0 22px;border:1px solid #333}h2{font-weight:500}</style>
<h1>Song Spectra DJ visuals</h1><p>1920x1080, mid-song, ${song}; WebGL renderer: ${renderer}</p>
${allVisuals.map(v => `<h2>${v.id}</h2><img src="${v.id}.png"><img src="${v.id}-video.png">`).join('\n')}`);
            await c.send('Emulation.clearDeviceMetricsOverride');
        }

        // --- V is remembered across a reload; an old djStyles leaves unseen styles enabled
        await open();
        await c.evaluate("djSetVisual('ring')");
        await key('KeyV', 'v');
        const chosen = await c.evaluate('({ id: djVisualId(), saved: localStorage.djVisual })');
        await c.evaluate("localStorage.djStyles = 'lofi'; localStorage.removeItem('djKnown')");
        await open();
        const reloaded = await c.evaluate(`({ id: djVisualId(), enabled: [...enabled].sort().join(), all: styleKeys.slice().sort().join(), known: localStorage.djKnown })`);
        check('V cycles the visual and it is remembered across a reload', chosen.id != 'ring' && chosen.saved == chosen.id && reloaded.id == chosen.id, { chosen, reloaded: reloaded.id });
        // (Overnight 11, #6) a djStyles saved before djKnown existed saw the DJ's first seven styles: the ones it
        // left out the user switched off, and they stay off; the styles added since (House, Jazz-hop) start lit
        const legacy = ['techno', 'synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'piano'], all = reloaded.all.split(','), on = reloaded.enabled.split(',');
        const unseen = all.filter(k => !legacy.includes(k)), switchedOff = legacy.filter(k => k != 'lofi' && all.includes(k));
        check("an old djStyles ('lofi') leaves every style it never saw enabled", unseen.length > 0 && unseen.every(k => on.includes(k)) && on.includes('lofi') && !!reloaded.known, { unseen, ...reloaded });
        check("an old djStyles ('lofi') keeps the styles it switched off, off", switchedOff.every(k => !on.includes(k)), { switchedOff, ...reloaded });
        // ...and a djStyles with its djKnown: exactly the styles it lit, as long as djKnown names them all
        await c.evaluate("localStorage.djStyles = 'lofi,piano'; localStorage.djKnown = styleKeys.join()");
        await open();
        const current = await c.evaluate('[...enabled].sort().join()');
        check('a djStyles saved with djKnown lights exactly its own styles', current == 'lofi,piano', current);

        // --- (Overnight 11, #9) style toggles changed on the start screen apply to song #1: song #1 is drawn while the
        // start screen shows (from lofi and piano here); the toggles then light Synthwave alone (a click, as Tab and Enter give)
        {
            for (let t = 0; t < 50 && await c.evaluate('first === null && !document.getElementById("start").hidden'); ++t)
                await wait(100);
            const drawn = await c.evaluate(`(() =>
            {
                const was = first && first.style, button = k => document.querySelector('[data-style=' + k + ']');
                button('synthwave').click(), button('lofi').click(), button('piano').click();
                return { was, enabled: [...enabled].join(), startShown: !document.getElementById('start').hidden };
            })()`);
            await click();
            await playing(.5);
            const song1 = await c.evaluate('now && now.style');
            check('style toggles changed on the start screen apply to song #1', drawn.startShown && drawn.enabled == 'synthwave' && song1 == 'synthwave', { ...drawn, song1 });
        }

        // --- (Overnight 11) a WebGL visual throws, and before the next frame a V (not a quick switch) lands: the
        // crossfade must not draw the broken visual once more for its snapshot (djTakeOver)
        if (allVisuals.some(v => v.gl) && await c.evaluate('!!djGL && !djGLLost'))
        {
            const before = errors().length;
            await c.evaluate("djSetVisual('tunnel')");
            await wait(800);
            const r = await c.evaluate(`new Promise(r =>
            {
                const v = djVisuals.find(v => v.id == 'tunnel'), frame = v.frame;
                let thrown = false, after = 0;
                v.frame = function (state)
                {
                    if (thrown)
                        return ++after, frame.call(this, state);
                    thrown = true;
                    queueMicrotask(() => djCycle()); // (V, after the throw and before the next frame)
                    throw new Error('dj-check: a deliberate throw');
                };
                setTimeout(() => r({ thrown, after, broken: !!v.broken, visual: djVisualId(), active: djActive && djActive.id }), 800);
            })`);
            const p = await probe();
            check('a visual that threw is not drawn again by the switch that follows (V before the next frame)', r.thrown && r.broken && r.after == 0 && r.active && r.active != 'tunnel' && lit(p) && errors().length == before,
                { ...r, probe: p, errors: errors().slice(before) });
        }

        // --- ?nogl: no WebGL; V cycles the 2D visuals only and the music plays on
        {
            const before = errors().length;
            await open('?nogl');
            await click();
            await playing(1);
            const seen = new Set;
            for (let i = 0; i < 6; ++i)
            {
                await key('KeyV', 'v');
                await wait(200);
                seen.add(await c.evaluate('djVisualId()'));
            }
            const p = await probe(), st = await c.evaluate('({ gl: !!djGL, playing: now.music.playing })');
            check('?nogl: V skips the WebGL visuals, the page keeps running', !st.gl && st.playing && [...seen].every(id => !djIsGl(allVisuals, id)) && seen.size >= 2 && lit(p) && errors().length == before, { seen: [...seen], probe: p, st, errors: errors().slice(before) });
        }

        check('no uncaught error, all told', !errors().length, errors());
        c.close();
    }
    finally
    {
        browser.kill();
        server.close();
    }
    process.exit(failed ? 1 : 0);
}

function djIsGl(visuals, id)
{
    const v = visuals.find(v => v.id == id);
    return !v || v.gl;
}

main().catch(e => { console.error(e); process.exit(1); });
