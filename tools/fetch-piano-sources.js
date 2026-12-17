'use strict';

///////////////////////////////////////////////////////////////////////////////
// fetch-piano-sources.js - downloads the two CC0 VSCO-2 CE upright pianos
//
// The only assets Pass 3 may fetch (docs/plan-pass-3.md §5): the folders
// `Keys/Upright Piano` and `Keys/Upright Nr1` of github.com/sgossner/VSCO-2-CE, at one
// pinned commit, plus the repository's licence and readme files and the folders' own
// notes (Upright Piano's MappingChart.txt is its pitch map). Nothing else is fetched.
//
// Files land in tools/.cache/vsco2/ (git-ignored) under their repository paths. Every
// file is checked against the git blob hash the pinned tree lists for it, and
// files.json records each path, size, git blob SHA-1 and SHA-256. Re-running skips a
// file already present whose hash matches.
//
// Uses curl (shipped with Windows 10+, macOS and Linux). No npm dependencies.
//
// Run: node tools/fetch-piano-sources.js
///////////////////////////////////////////////////////////////////////////////

const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');

const repo = 'sgossner/VSCO-2-CE', commit = '440300901dfe9275fd84e0b7763af1f8443ae62e',
    folders = ['Keys/Upright Piano/', 'Keys/Upright Nr1/'], extra = ['LICENSE', 'README.md', 'Readme.txt'],
    cache = path.join(__dirname, '.cache', 'vsco2');

const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex'),
    gitBlob = bytes => crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex'),
    curl = (url, out) => execFileSync('curl', ['-sSfL', '--retry', '3', '-o', out, url], { stdio: ['ignore', 'inherit', 'inherit'] });

fs.mkdirSync(cache, { recursive: true });

// the pinned tree (one API call; kept, so a re-run needs no API call at all)
const treeFile = path.join(cache, 'tree.json');
if (!fs.existsSync(treeFile))
    curl(`https://api.github.com/repos/${repo}/git/trees/${commit}?recursive=1`, treeFile);
const tree = JSON.parse(fs.readFileSync(treeFile, 'utf8'));
if (tree.sha != commit || tree.truncated)
    throw new Error('tree.json is not the complete pinned tree; delete it and re-run');

const wanted = tree.tree.filter(e => e.type == 'blob' && (extra.includes(e.path) || folders.some(f => e.path.startsWith(f))));
const files = [];
let fetched = 0, kept = 0;
for (const entry of wanted)
{
    const out = path.join(cache, ...entry.path.split('/'));
    let bytes = fs.existsSync(out) && fs.readFileSync(out);
    if (bytes && gitBlob(bytes) == entry.sha)
        ++kept;
    else
    {
        fs.mkdirSync(path.dirname(out), { recursive: true });
        const url = `https://raw.githubusercontent.com/${repo}/${commit}/${entry.path.split('/').map(encodeURIComponent).join('/')}`;
        process.stdout.write(`fetch ${entry.path}\n`);
        curl(url, out);
        bytes = fs.readFileSync(out);
        if (gitBlob(bytes) != entry.sha)
            throw new Error(`${entry.path}: git blob hash mismatch (got ${gitBlob(bytes)}, tree says ${entry.sha})`);
        ++fetched;
    }
    files.push({ path: entry.path, bytes: bytes.length, gitSha1: entry.sha, sha256: sha256(bytes) });
}

files.sort((a, b) => a.path < b.path ? -1 : 1);
// one hash for the whole set: SHA-256 over "sha256  path\n" lines in path order
const combined = sha256(files.map(f => `${f.sha256}  ${f.path}\n`).join(''));
fs.writeFileSync(path.join(cache, 'files.json'), JSON.stringify({
    repo: `https://github.com/${repo}`, commit, folders, combinedSha256: combined, files }, null, 1));
console.log(`${files.length} files (${fetched} fetched, ${kept} already present); combined SHA-256 ${combined}`);
