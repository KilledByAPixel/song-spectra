'use strict';

///////////////////////////////////////////////////////////////////////////////
// fetch-sources.js - downloads the CC0 sample sources approved for Overnight 4
//
// The sources and folders the run may fetch (docs/plan-overnight-4.md, "Done before the
// run": approved by the user, 2026-11-26). Each source lands in its own directory under
// tools/.cache/ (git-ignored), under its repository paths, at one pinned commit; nothing
// outside the listed folders is fetched. As tools/fetch-piano-sources.js does it: every
// file is checked against the git blob hash the pinned tree lists for it, and files.json
// records each path, size, git blob SHA-1 and SHA-256. Re-running skips a file already
// present whose hash matches. The licence file is fetched first and its text checked to be
// CC0 1.0 before anything else is fetched.
//
// The downloads are untrusted data: this script only reads and hashes them; nothing in a
// download is run.
//
// Uses curl. No npm dependencies.
//   node tools/fetch-sources.js [source ...]      (default: every source)
///////////////////////////////////////////////////////////////////////////////

const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');

const sources =
{
    // VSCO-2 CE, the commit the piano was taken from: the orchestral folders
    'vsco2-orch': { repo: 'sgossner/VSCO-2-CE', commit: '440300901dfe9275fd84e0b7763af1f8443ae62e', licence: 'LICENSE',
        extra: ['README.md', 'Readme.txt'],
        folders: ['Strings/Violin Section/susVib/', 'Strings/Viola Section/susvib/', 'Strings/Cello Section/susvib/',
            'Strings/Violin Section/Spic/', 'Strings/Viola Section/spic/', 'Strings/Cello Section/spic/',
            'Strings/Violin Section/Pizz/', 'Strings/Viola Section/pizz/', 'Strings/Cello Section/pizzT/',
            'Percussion/Timpani/', 'Brass/F Horn/sus/', 'Brass/F Horn/stac/',
            'Strings/Solo Contrabass/Pizz/'] },
    // VCSL, its commit of 2026-01-14 (the newest when fetched): a modern snare and the hi-hat
    'vcsl-kit': { repo: 'sgossner/VCSL', commit: 'c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e', licence: 'LICENSE', extra: ['README.md'],
        folders: ['Membranophones/Struck Membranophones/Snare Drum, Modern 1/', 'Idiophones/Struck Idiophones/Hi-Hat Cymbal/'] },
};

const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex'),
    gitBlob = bytes => crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex'),
    // (three tries: this curl's own --retry skips TLS errors, and it has no --retry-all-errors)
    curl = (url, out) => { for (let k = 0;; ++k) try { return execFileSync('curl', ['-sSfL', '--retry', '3', '-o', out, url], { stdio: ['ignore', 'inherit', 'inherit'] }); } catch (e) { if (k == 2) throw e; execFileSync('node', ['-e', 'setTimeout(()=>{},3000)']); } },
    raw = (repo, commit, p) => `https://raw.githubusercontent.com/${repo}/${commit}/${p.split('/').map(encodeURIComponent).join('/')}`;

function fetchSource(name, s)
{
    const cache = path.join(__dirname, '.cache', name);
    fs.mkdirSync(cache, { recursive: true });
    const treeFile = path.join(cache, 'tree.json');
    if (!fs.existsSync(treeFile))
        curl(`https://api.github.com/repos/${s.repo}/git/trees/${s.commit}?recursive=1`, treeFile);
    const tree = JSON.parse(fs.readFileSync(treeFile, 'utf8'));
    if (tree.sha != s.commit || tree.truncated)
        throw new Error(`${name}: tree.json is not the complete pinned tree; delete it and re-run`);
    const blobs = tree.tree.filter(e => e.type == 'blob');

    const take = entry =>
    {
        const out = path.join(cache, ...entry.path.split('/'));
        let bytes = fs.existsSync(out) && fs.readFileSync(out), fresh = 0;
        if (!bytes || gitBlob(bytes) != entry.sha)
        {
            fs.mkdirSync(path.dirname(out), { recursive: true });
            curl(raw(s.repo, s.commit, entry.path), out);
            bytes = fs.readFileSync(out);
            if (gitBlob(bytes) != entry.sha)
                throw new Error(`${entry.path}: git blob hash mismatch (got ${gitBlob(bytes)}, tree says ${entry.sha})`);
            fresh = 1;
        }
        return { file: { path: entry.path, bytes: bytes.length, gitSha1: entry.sha, sha256: sha256(bytes) }, fresh, bytes };
    };

    // the licence first: it must be the CC0 1.0 text, or nothing more is fetched
    const licenceEntry = blobs.find(e => e.path == s.licence);
    if (!licenceEntry)
        throw new Error(`${name}: no ${s.licence} in the pinned tree`);
    const licence = take(licenceEntry), text = licence.bytes.toString('utf8');
    if (!/CC0 1\.0 Universal/.test(text) || !/waives, abandons, and surrenders/.test(text))
        throw new Error(`${name}: ${s.licence} is not the CC0 1.0 text; stopping`);

    const wanted = blobs.filter(e => e.path != s.licence && ((s.extra || []).includes(e.path) || s.folders.some(f => e.path.startsWith(f))));
    for (const f of s.folders)
        if (!wanted.some(e => e.path.startsWith(f)))
            throw new Error(`${name}: no files under ${f}`);
    const files = [licence.file];
    let fetched = licence.fresh, kept = 1 - licence.fresh;
    for (const entry of wanted)
    {
        const r = take(entry);
        files.push(r.file);
        r.fresh ? ++fetched : ++kept;
    }
    files.sort((a, b) => a.path < b.path ? -1 : 1);
    const combined = sha256(files.map(f => `${f.sha256}  ${f.path}\n`).join(''));
    fs.writeFileSync(path.join(cache, 'files.json'), JSON.stringify({
        repo: `https://github.com/${s.repo}`, commit: s.commit, licence: s.licence, folders: s.folders, combinedSha256: combined, files }, null, 1));
    const mb = files.reduce((t, f) => t + f.bytes, 0)/1e6;
    console.log(`${name}: ${files.length} files, ${mb.toFixed(0)} MB (${fetched} fetched, ${kept} already present); combined SHA-256 ${combined}`);
}

const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(sources);
for (const name of names)
{
    if (!sources[name])
        throw new Error('no source named ' + name);
    fetchSource(name, sources[name]);
}
