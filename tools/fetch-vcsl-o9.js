'use strict';

///////////////////////////////////////////////////////////////////////////////
// fetch-vcsl-o9.js - downloads the CC0 VCSL files of the vibes, marimba, kalimba, fmpiano and
// cymbal packs, for tools/build-packs-o9.js
//
// The same repository and pinned commit as the kit packs (tools/fetch-sources.js, 'vcsl-kit':
// sgossner/VCSL at c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e). Unlike fetch-sources.js it takes
// single files, not whole folders: the ones build-packs-o9.js names, and no others. As there:
// each file is checked against the git blob SHA-1 the pinned tree lists for it, files.json
// records each path, size, git blob SHA-1 and SHA-256; a file already present whose hash
// matches is kept. LICENSE is fetched first and must be the CC0 1.0 text.
//
// Downloads land in tools/.cache/samples-o9/vcsl/ (git-ignored). They are untrusted data:
// this script only reads and hashes them; nothing in a download is run.
//
//   node tools/fetch-vcsl-o9.js
///////////////////////////////////////////////////////////////////////////////

const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const { packFiles } = require('./build-packs-o9.js');

const repo = 'sgossner/VCSL', commit = 'c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e',
    cache = path.join(__dirname, '.cache', 'samples-o9', 'vcsl'),
    treeFile = path.join(cache, 'tree.json'),
    meta = ['LICENSE', 'README.md', 'Electrophones/TX81Z/Origin.txt'];

const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex'),
    gitBlob = bytes => crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex'),
    curl = (url, out) => { for (let k = 0;; ++k) try { return execFileSync('curl', ['-sSfL', '--retry', '3', '-o', out, url], { stdio: ['ignore', 'inherit', 'inherit'] }); } catch (e) { if (k == 2) throw e; } },
    raw = p => `https://raw.githubusercontent.com/${repo}/${commit}/${p.split('/').map(encodeURIComponent).join('/')}`;

fs.mkdirSync(cache, { recursive: true });
if (!fs.existsSync(treeFile))
    curl(`https://api.github.com/repos/${repo}/git/trees/${commit}?recursive=1`, treeFile);
const tree = JSON.parse(fs.readFileSync(treeFile, 'utf8'));
if (tree.sha != commit || tree.truncated)
    throw new Error('tree.json is not the complete pinned tree; delete it and run again');
const blobs = new Map(tree.tree.filter(e => e.type == 'blob').map(e => [e.path, e]));

function take(p)
{
    const entry = blobs.get(p);
    if (!entry)
        throw new Error(`${p}: not in the pinned tree`);
    const out = path.join(cache, ...p.split('/'));
    let bytes = fs.existsSync(out) && fs.readFileSync(out);
    if (!bytes || gitBlob(bytes) != entry.sha)
    {
        fs.mkdirSync(path.dirname(out), { recursive: true });
        curl(raw(p), out);
        bytes = fs.readFileSync(out);
        if (gitBlob(bytes) != entry.sha)
            throw new Error(`${p}: git blob hash mismatch (got ${gitBlob(bytes)}, tree says ${entry.sha})`);
    }
    return { path: p, bytes: bytes.length, gitSha1: entry.sha, sha256: sha256(bytes), text: p.endsWith('.wav') ? undefined : bytes.toString('utf8') };
}

const licence = take('LICENSE');
if (!/CC0 1\.0 Universal/.test(licence.text) || !/waives, abandons, and surrenders/.test(licence.text))
    throw new Error('LICENSE is not the CC0 1.0 text; stopping');
const files = [licence, ...[...meta.slice(1), ...packFiles].map(take)].map(({ text, ...f }) => f).sort((a, b) => a.path < b.path ? -1 : 1);
const combined = sha256(files.map(f => `${f.sha256}  ${f.path}\n`).join(''));
fs.writeFileSync(path.join(cache, 'files.json'), JSON.stringify({ repo: `https://github.com/${repo}`, commit, licence: 'LICENSE', combinedSha256: combined, files }, null, 1));
console.log(`${files.length} files, ${(files.reduce((t, f) => t + f.bytes, 0)/1e6).toFixed(1)} MB; combined SHA-256 ${combined}`);
