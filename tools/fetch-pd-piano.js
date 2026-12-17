'use strict';

// Public-domain piano scores for the library's skeletons (plan §3.3 D.2): solo-piano pieces from
// the Mutopia Project whose EDITION is licensed Public Domain (the listing's own licence field;
// CC BY / BY-SA editions are left out, whatever the composer's dates). Their MIDI files (made
// by LilyPond from the score: quantised, one track a staff) are downloaded into
// tools/.cache/pd-piano/ (git-ignored) with each file's SHA-256 and listing entry in index.json.
//   node tools/fetch-pd-piano.js <list.json>     (the list: entries with id, title, composer,
//                                                licence, mid; made from Mutopia's piano listing)
// Re-runnable: files already present with a recorded hash are kept. One request at a time.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const dir = path.join(__dirname, '.cache/pd-piano'), wait = ms => new Promise(r => setTimeout(r, ms));

(async () =>
{
    const list = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).filter(e => e.licence == 'Public Domain' && e.for == 'for Piano');
    fs.mkdirSync(dir, { recursive: true });
    const indexFile = path.join(dir, 'index.json'), index = fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile, 'utf8')) : {};
    let got = 0, kept = 0, failed = 0;
    for (const e of list)
    {
        const file = path.join(dir, e.id + '.mid');
        if (index[e.id] && fs.existsSync(file)) { ++kept; continue; }
        try
        {
            const r = await fetch(e.mid, { headers: { 'User-Agent': 'music-gen-research/1.0' } });
            if (!r.ok) throw new Error(r.status);
            const bytes = Buffer.from(await r.arrayBuffer());
            if (bytes.toString('latin1', 0, 4) != 'MThd') throw new Error('not a MIDI file');
            fs.writeFileSync(file, bytes);
            index[e.id] = { ...e, file: e.id + '.mid', bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), fetched: new Date().toISOString() };
            ++got;
        }
        catch (err) { ++failed; console.log('failed', e.id, e.title, err.message); }
        await wait(300);
    }
    fs.writeFileSync(indexFile, JSON.stringify(index, null, 1));
    console.log(`fetched ${got}, kept ${kept}, failed ${failed}; ${Object.keys(index).length} in ${dir}`);
})();
