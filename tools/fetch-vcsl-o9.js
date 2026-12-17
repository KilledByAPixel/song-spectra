'use strict';

///////////////////////////////////////////////////////////////////////////////
// fetch-vcsl-o9.js - downloads the CC0 VCSL files for Overnight 9's mallet, kalimba, cymbal
// (and, only if its rights are clear, FM piano) packs
//
// The same repository and pinned commit as the kit packs (tools/fetch-sources.js, 'vcsl-kit':
// sgossner/VCSL at c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e), the tree read from the cached
// complete pinned tree (tools/.cache/vcsl/tree.json). Unlike fetch-sources.js it takes a list
// of single files, not whole folders, so only the files a pack uses are downloaded. As there:
// each file is checked against the git blob SHA-1 the pinned tree lists for it, files.json
// records each path, size, git blob SHA-1 and SHA-256; a file already present whose hash
// matches is kept. LICENSE is fetched first and must be the CC0 1.0 text.
//
// Downloads land in tools/.cache/samples-o9/vcsl/ (git-ignored). They are untrusted data:
// this script only reads and hashes them; nothing in a download is run.
//
//   node tools/fetch-vcsl-o9.js meta        LICENSE, README.md, Electrophones/TX81Z/Origin.txt
//   node tools/fetch-vcsl-o9.js <list.json> the meta files plus every path in the JSON array
///////////////////////////////////////////////////////////////////////////////

const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');

const repo = 'sgossner/VCSL', commit = 'c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e',
    cache = path.join(__dirname, '.cache', 'samples-o9', 'vcsl'),
    treeFile = path.join(__dirname, '.cache', 'vcsl', 'tree.json'),
    meta = ['LICENSE', 'README.md', 'Electrophones/TX81Z/Origin.txt'];

const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex'),
    gitBlob = bytes => crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex'),
    curl = (url, out) => { for (let k = 0;; ++k) try { return execFileSync('curl', ['-sSfL', '--retry', '3', '-o', out, url], { stdio: ['ignore', 'inherit', 'inherit'] }); } catch (e) { if (k == 2) throw e; } },
    raw = p => `https://raw.githubusercontent.com/${repo}/${commit}/${p.split('/').map(encodeURIComponent).join('/')}`;

const tree = JSON.parse(fs.readFileSync(treeFile, 'utf8'));
if (tree.sha != commit || tree.truncated)
    throw new Error('tree.json is not the complete pinned tree');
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

fs.mkdirSync(cache, { recursive: true });
const licence = take('LICENSE');
if (!/CC0 1\.0 Universal/.test(licence.text) || !/waives, abandons, and surrenders/.test(licence.text))
    throw new Error('LICENSE is not the CC0 1.0 text; stopping');
const arg = process.argv[2] || 'meta';
const wanted = arg == 'meta' ? meta : [...meta, ...JSON.parse(fs.readFileSync(arg, 'utf8'))];
const listFile = path.join(cache, 'files.json'), previous = fs.existsSync(listFile) ? JSON.parse(fs.readFileSync(listFile, 'utf8')).files : [];
const byPath = new Map(previous.map(f => [f.path, f]));
byPath.set('LICENSE', licence);
for (const p of wanted)
    byPath.set(p, take(p));
const files = [...byPath.values()].map(({ text, ...f }) => f).sort((a, b) => a.path < b.path ? -1 : 1);
const combined = sha256(files.map(f => `${f.sha256}  ${f.path}\n`).join(''));
fs.writeFileSync(listFile, JSON.stringify({ repo: `https://github.com/${repo}`, commit, licence: 'LICENSE', combinedSha256: combined, files }, null, 1));
console.log(`${files.length} files, ${(files.reduce((t, f) => t + f.bytes, 0)/1e6).toFixed(1)} MB; combined SHA-256 ${combined}`);
