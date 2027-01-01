'use strict';
// Makes every song of the 54 albums whole, as the page plays it, and measures it: how loud, how high its peak, silences inside it, how it ends. Goes on where it stopped.
//   node tools/records/bake-check.js OUT.jsonl [--part 0/1] [--minutes 50]      then: node tools/records/bake-check.js OUT.jsonl --sum
if (!process.argv[2] || process.argv[2].startsWith('--'))
    console.error('usage: node tools/records/bake-check.js OUT.jsonl [--part 0/1] [--minutes 50] | OUT.jsonl --sum'), process.exit(1);
const fs = require('fs'), path = require('path'), { load } = require('./collection.js'), arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, out = process.argv[2];
const done = new Map(fs.existsSync(out) ? fs.readFileSync(out, 'utf8').trim().split('\n').filter(Boolean).map(l => { const x = JSON.parse(l); return [x.id + '/' + x.k + '/' + x.seed, x]; }) : []);
const g = load(), rate = g.musicRate;
// loudness by the broadcast measure (ITU-R BS.1770: K-weighted, gated), and the level of each tenth of a second
const biquads = () => { const t = f => Math.tan(Math.PI*f/rate); let K = t(1681.9744509555319), q = .7071752369554193; const V = 10**(3.99984385397/20), W = V**.499666774155, a = 1 + K/q + K*K, s = [(V + W*K/q + K*K)/a, 2*(K*K - V)/a, (V - W*K/q + K*K)/a, 2*(K*K - 1)/a, (1 - K/q + K*K)/a];
    K = t(38.13547087613982), q = .5003270373253953; const b = 1 + K/q + K*K; return [s, [1, -2, 1, 2*(K*K - 1)/b, (1 - K/q + K*K)/b]]; };
const db = p => 10*Math.log10(p + 1e-12);
function measure(channels)
{
    const hop = Math.round(.1*rate), n = Math.floor(channels[0].length/hop), power = new Float64Array(n), plain = new Float64Array(n); let peak = 0;
    for (const c of channels)
    {
        const x = Float64Array.from(c);
        for (let k = 0; k < n; ++k) for (let i = k*hop; i < (k + 1)*hop; ++i) plain[k] += c[i]*c[i]/hop, peak = Math.max(peak, Math.abs(c[i]));
        for (const [b0, b1, b2, a1, a2] of biquads()) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; ++i) { const v = x[i], y = b0*v + b1*x1 + b2*x2 - a1*y1 - a2*y2; x2 = x1, x1 = v, y2 = y1, y1 = y, x[i] = y; } }
        for (let k = 0; k < n; ++k) for (let i = k*hop; i < (k + 1)*hop; ++i) power[k] += x[i]*x[i]/hop;
    }
    const blocks = []; for (let k = 0; k + 4 <= n; ++k) blocks.push((power[k] + power[k + 1] + power[k + 2] + power[k + 3])/4);
    const mean = a => a.reduce((s, x) => s + x, 0)/Math.max(1, a.length), level = p => -.691 + db(p), loud = blocks.filter(p => level(p) > -70), gate = level(mean(loud)) - 10;
    let last = n; while (last && db(plain[last - 1]) < -60) --last;
    let hole = 0, run = 0; for (let k = 0; k < last; ++k) run = db(plain[k]) < -55 ? run + 1 : 0, hole = Math.max(hole, run);
    let first = 0; while (first < n && db(plain[first]) < -55) ++first;
    return { lufs: +level(mean(loud.filter(p => level(p) > gate))).toFixed(1), peak: +peak.toFixed(3), hole: hole/10, first: first/10, sounds: last/10, whole: +(channels[0].length/rate).toFixed(1), end: +db(plain[n - 1]).toFixed(0) };
}
if (process.argv.includes('--sum'))
{
    const all = g.recordAlbums.flatMap(a => a.songs.map((s, k) => ({ a, s, k, m: done.get(a.id + '/' + k + '/' + s.seed) }))), have = all.filter(x => x.m), say = (what, l) => console.log(what.padEnd(46), l.length, l.slice(0, 12).map(x => `${x.a.id}/${x.k + 1} ${JSON.stringify(x.m)}`).join('\n    '));
    console.log('measured', have.length, 'of', all.length);
    for (const st of g.recordStyles) { const l = have.filter(x => x.a.style == st).map(x => x.m.lufs).sort((a, b) => a - b); l.length && console.log(st.padEnd(10), 'loudness', l[0], 'to', l[l.length - 1], 'middle', l[l.length >> 1]); }
    // (songs next to each other on an album)
    const jumps = have.filter(x => x.k && done.get(x.a.id + '/' + (x.k - 1) + '/' + x.a.songs[x.k - 1].seed)).map(x => Math.abs(x.m.lufs - done.get(x.a.id + '/' + (x.k - 1) + '/' + x.a.songs[x.k - 1].seed).lufs)); console.log('from one song to the next: most', Math.max(...jumps).toFixed(1), 'dB; over 3 dB', jumps.filter(x => x > 3).length, 'of', jumps.length);
    say('failed', have.filter(x => x.m.failed)), say('peak at 1 or over', have.filter(x => x.m.peak >= 1)), say('silent over 1.5 s inside', have.filter(x => x.m.hole > 1.5)), say('starts after 1 s', have.filter(x => x.m.first > 1)), say('ends more than 3 s before its time', have.filter(x => x.m.sounds < x.s.seconds - 3)), say('cut off: still sounding at the end', have.filter(x => x.m.end > -45));
    return;
}
for (const f of fs.readdirSync(path.join(__dirname, '../../packs')).filter(f => f.endsWith('.mgpk'))) try { g.musicRegisterPack(new Uint8Array(fs.readFileSync(path.join(__dirname, '../../packs', f)))); } catch (e) { console.log(f, e.message); }
const [part, parts] = arg('part', '0/1').split('/').map(Number), until = Date.now() + 6e4*arg('minutes', 50); let i = 0;
// (the first song of every album, then the second of each...: a part of the work says something about all of them)
const jobs = g.recordAlbums.flatMap(a => a.songs.map((s, k) => [k, a, s])).sort((x, y) => x[0] - y[0]);
for (const [k, a, s] of jobs)
{
    if (i++%parts != part || done.has(a.id + '/' + k + '/' + s.seed)) continue;
    if (Date.now() > until) { console.log('out of time'); break; }
    let m; try { m = measure(g.musicBake(g.recordSong(a, s), { ending: true }).samples); } catch (e) { m = { failed: e.message }; }
    fs.appendFileSync(out, JSON.stringify({ id: a.id, k, seed: s.seed, ...m }) + '\n');
}
console.log('done');
