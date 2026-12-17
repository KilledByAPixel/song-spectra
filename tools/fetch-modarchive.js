'use strict';

// Overnight 5, task 16: ProTracker modules from The Mod Archive (https://modarchive.org) whose own
// page says "Licensed under the Public Domain license": draw-from reference material (the
// user's ruling: public domain may be drawn from directly). Only .mod files (tools/mod.js reads
// them); nothing ships yet.
//   node tools/fetch-modarchive.js [pages] [max]   -> tools/.cache/modarchive/ (git-ignored)
// Every module is checked on its own page before it is fetched (the listing is not trusted), and
// read by tools/mod.js after; files.json records each id, file, size, SHA-256, the licence line
// as read, and whether it parsed. The downloads are untrusted data: read as bytes, never run.
// Polite: one request at a time, a second apart.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const { readMod } = require('./mod.js');
const dir = path.join(__dirname, '.cache', 'modarchive'), pages = +(process.argv[2] || 8), max = +(process.argv[3] || 40);
fs.mkdirSync(dir, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));
const get = (url, file) => { execFileSync('curl', ['-sSfL', '--max-time', '60', '-A', 'Mozilla/5.0 (compatible; music-tool)', '-o', file, url]); return fs.readFileSync(file); };
const page = (url, name) => get(url, path.join(dir, name)).toString('latin1');

(async () =>
{
    const found = new Map;
    for (let p = 1; p <= pages && found.size < max*2; ++p)
    {
        const html = page(`https://modarchive.org/index.php?request=view_by_license&query=publicdomain&page=${p}`, `list-${p}.html`);
        for (const m of html.matchAll(/downloads\.php\?moduleid=(\d+)#([^"<>\s]+)/g))
            /\.mod$/i.test(m[2]) && !found.has(m[1]) && found.set(m[1], m[2]);
        await wait(1000);
    }
    const out = [];
    for (const [id, name] of [...found].slice(0, max))
    {
        const text = page(`https://modarchive.org/index.php?request=view_by_moduleid&query=${id}`, `module-${id}.html`).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
        const licence = (text.match(/Licensed under the [^.]{1,60}? license/) || [''])[0];
        await wait(1000);
        if (licence != 'Licensed under the Public Domain license')
        {
            out.push({ id, name, licence, fetched: false });
            continue;
        }
        const file = path.join(dir, id + '.mod'), bytes = get(`https://api.modarchive.org/downloads.php?moduleid=${id}`, file);
        let parsed = null;
        try { const m = readMod(new Uint8Array(bytes)); parsed = { title: m.title, channels: m.channels, patterns: m.patterns.length, order: m.order.length }; }
        catch (e) { parsed = { error: e.message }; }
        out.push({ id, name, licence, fetched: true, file: id + '.mod', size: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), parsed });
        console.log(id, name, bytes.length, parsed.error || `${parsed.channels} ch, ${parsed.patterns} patterns`);
        await wait(1000);
    }
    fs.writeFileSync(path.join(dir, 'files.json'), JSON.stringify({ source: 'https://modarchive.org, browse by licence: publicdomain; each module page checked', made: new Date().toISOString(), modules: out }, null, 1));
    const ok = out.filter(m => m.fetched && !m.parsed.error);
    console.log(`${found.size} .mod listed; ${out.filter(m => m.fetched).length} fetched after their pages were checked; ${ok.length} read; ${out.filter(m => !m.fetched).length} skipped (their page did not say Public Domain)`);
})();
