'use strict';

// Loads piano-bench.html in headless Chrome and checks every method makes sound: each prepares,
// renders C2, C4 and C6 at three velocities, and reports its loudness (RMS of C4's first
// second) and any error. Not a listening test.
//   node tools/piano-bench-check.js
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const { serve } = require('./serve.js');
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () =>
{
    const server = await serve(8132), profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-pb-'));
    const browser = spawn(chrome, ['--headless=new', '--remote-debugging-port=9334', `--user-data-dir=${profile}`, '--autoplay-policy=no-user-gesture-required', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
    let ok = true;
    try
    {
        let targets;
        for (let t = 0; t < 50 && !targets; ++t)
            try { targets = await (await fetch('http://127.0.0.1:9334/json/list')).json(); } catch (e) { await wait(200); }
        const ws = new WebSocket(targets.find(t => t.type == 'page').webSocketDebuggerUrl), pending = new Map, errors = [];
        await new Promise(r => ws.onopen = r);
        let id = 0;
        ws.onmessage = m => { const x = JSON.parse(m.data); x.id ? pending.get(x.id)?.(x) : x.method == 'Runtime.exceptionThrown' && errors.push(x.params.exceptionDetails.exception?.description || x.params.exceptionDetails.text); };
        const send = (method, params = {}) => new Promise(r => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
        const evaluate = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); return r.result.result.value; };
        await send('Runtime.enable');
        await send('Page.navigate', { url: 'http://127.0.0.1:8132/piano-bench.html' });
        await wait(1500);
        const results = await evaluate(`(async () =>
        {
            const out = [];
            for (const m of methods)
            {
                try
                {
                    await m.prepare();
                    const notes = [];
                    for (const midi of [36, 60, 84])
                        for (const vel of [.25, .6, .9])
                        {
                            const n = await note(m, midi, vel);
                            const d = n.buffer.getChannelData(0);
                            let peak = 0; for (const x of d) peak = Math.max(peak, Math.abs(x));
                            notes.push(+(peak*n.gain).toFixed(3));
                        }
                    out.push({ id: m.id, ok: true, level: +(await levelOf(m)).toFixed(4), peaks: notes.join(' ') });
                }
                catch (e) { out.push({ id: m.id, ok: false, error: e.message }); }
            }
            await playPhrase(methods[0]);
            await playPhrase(methods.find(m => m.id == 'raw-up'));
            return out;
        })()`);
        for (const r of results)
        {
            console.log(r.ok ? 'PASS' : 'FAIL', r.id.padEnd(14), r.ok ? `level ${r.level}  peaks C2/C4/C6 x vel .25/.6/.9: ${r.peaks}` : r.error);
            r.ok || (ok = false);
        }
        console.log(errors.length ? 'page errors: ' + errors.join(' | ') : 'no page errors');
        errors.length && (ok = false);
        ws.close();
    }
    finally
    {
        browser.kill();
        server.close();
        await wait(300);
        try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {}
    }
    process.exit(ok ? 0 : 1);
})();
