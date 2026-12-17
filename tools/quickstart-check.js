'use strict';

// Quick start on a busy machine (overnight 10, the user: a Synthwave song "just stopped right in
// the middle of the verse"). In real Chrome with the CPU slowed (DevTools CPU throttling), each
// song is loaded quick (its opening baked first, played while the rest bakes) and played from the
// top; the output's level is read every 25 ms, and the longest silence after the first sound
// (before the song's own end) is reported, with how far the song moved on across it. A quick
// start must never jump past music not heard, and at a light load must never go silent.
//   node tools/quickstart-check.js [throttle, default 6] [songs, default 4]
// Exits 1 if a song skips more than 2.5 s across a gap, or (throttle 2 or less) has a gap over 0.5 s.

const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const { serve } = require('./serve.js');

const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
const throttle = +process.argv[2] || 6, count = +process.argv[3] || 4, port = 8135, debug = 9337;
const wait = ms => new Promise(r => setTimeout(r, ms));

async function cdp(url)
{
    const ws = new WebSocket(url), pending = new Map;
    let id = 0;
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    ws.onmessage = m => { const msg = JSON.parse(m.data); msg.id && pending.has(msg.id) && (pending.get(msg.id)(msg), pending.delete(msg.id)); };
    const send = (method, params = {}) => new Promise(res => { const n = ++id; pending.set(n, res); ws.send(JSON.stringify({ id: n, method, params })); });
    const evaluate = async expression =>
    {
        const r = (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result || {};
        if (r.exceptionDetails)
            throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
        return r.result && r.result.value;
    };
    return { send, evaluate, close: () => ws.close() };
}

// in the page: one song, quick, from the top; the longest silence after the first sound
const probe = (style, seed, seconds) => `new Promise(resolve =>
{
    const context = new AudioContext, analyser = context.createAnalyser(), sink = context.createGain();
    analyser.fftSize = 2048; sink.gain.value = 0; analyser.connect(sink); sink.connect(context.destination);
    let s = ${seed}; const rng = () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0, ((s >>> 0) % 1e6)/1e6);
    const song = generate('${style}', {}, rng), t0 = performance.now();
    const music = musicLoad(song, { quick: true, ending: true, context, destination: analyser });
    music.play(0);
    const buf = new Float32Array(analyser.fftSize), log = [];
    let first = 0, lastSound = 0, lastTime = 0, gap = 0, gapAt = 0, skipped = 0, readyAt = 0, previewAt = 0;
    const timer = setInterval(() =>
    {
        const now = (performance.now() - t0)/1e3;
        analyser.getFloatTimeDomainData(buf);
        let e = 0; for (const x of buf) e += x*x;
        const loud = Math.sqrt(e/buf.length) > 1e-4;
        music.preview && !previewAt && (previewAt = now);
        music.ready && !readyAt && (readyAt = now);
        if (loud) { first ||= now; if (lastSound && now - lastSound > .3) { now - lastSound > gap && (gap = now - lastSound, gapAt = lastTime); skipped = Math.max(skipped, music.time - lastTime); } lastSound = now; lastTime = music.time; }
        if (now > ${seconds} || readyAt && now > readyAt + 8)
        {
            clearInterval(timer); music.stop(); context.close();
            resolve({ style: '${style}', seed: ${seed}, firstSound: +first.toFixed(2), preview: +music.preview.toFixed(1), previewBakedAt: +previewAt.toFixed(1),
                wholeBakedAt: +readyAt.toFixed(1), longestGap: +gap.toFixed(2), gapAtSongSecond: +gapAt.toFixed(1), songSkippedOverGap: +skipped.toFixed(2), songSeconds: +(song && music.layout ? music.layout.length/musicRate : 0).toFixed(0) });
        }
    }, 25);
})`;

async function main()
{
    const server = await serve(port), profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-qs-'));
    const browser = spawn(chrome, ['--headless=new', `--remote-debugging-port=${debug}`, `--user-data-dir=${profile}`,
        '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
    let failed = 0;
    try
    {
        let targets;
        for (let t = 0; t < 50 && !targets; ++t)
            try { targets = await (await fetch(`http://127.0.0.1:${debug}/json/list`)).json(); } catch (e) { await wait(200); }
        const c = await cdp(targets.find(t => t.type == 'page').webSocketDebuggerUrl);
        await c.send('Page.enable');
        await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/dj.html` });
        for (let t = 0; t < 100 && await c.evaluate('document.readyState').catch(() => '') != 'complete'; ++t)
            await wait(100);
        await c.send('Emulation.setCPUThrottlingRate', { rate: throttle });
        console.log(`CPU throttled ${throttle}x`);
        const styles = ['synthwave', 'dnb', 'lofi', 'ambient', 'chiptune', 'techno', 'jazzhop'];
        for (let i = 0; i < count; ++i)
        {
            const r = await c.evaluate(probe(styles[i % styles.length], 101 + i, 150));
            // a gap may happen on a machine too slow to bake in time, but the song must pick up where it
            // paused (under a bar skipped), and at a light load there must be no gap at all
            const bad = r.songSkippedOverGap > 2.5 || throttle <= 2 && r.longestGap > .5;
            bad && ++failed;
            console.log((bad ? 'FAIL ' : 'PASS ') + JSON.stringify(r));
        }
        c.close();
    }
    finally
    {
        browser.kill();
        server.close();
    }
    process.exit(failed ? 1 : 0);
}

main().catch(e => { console.error(e); process.exit(1); });
