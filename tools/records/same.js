'use strict';
// The same albums everywhere? Works out some next albums and songs in Node, Chrome (or Edge) and Firefox and compares them.   node tools/records/same.js FOLDER_FOR_PROFILES
if (!process.argv[2])
    console.error('usage: node tools/records/same.js FOLDER_FOR_PROFILES'), process.exit(1);
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process'), root = path.join(__dirname, '../..'), out = path.resolve(process.argv[2]);
const work = `const ids = ['SYNTH-04.2', 'DNB-01.3', 'AMB-03.4', 'PIANO-05.2', 'CHIP-02.6'], result = [];
for (const id of ids) { const a = recordFind(id); for (const x of recordChoose(a, recordAllowed(a))); result.push(id + ' ' + recordHash(JSON.stringify(a))); }
recordAlbums.forEach((a, i) => { const t = a.songs[i%a.songs.length], song = recordSong(a, t), l = songLayout(songValidate(song)); result.push(a.id + ' ' + recordHash(JSON.stringify([song.order, song.patterns, song.instruments, l.length, l.notes.length]))); });`;
const code = ['player', 'generator'].map(f => fs.readFileSync(path.join(root, f + '.js'), 'utf8')).concat(['fonts', 'covers', 'covers-more', 'bands', 'flow', 'collection', 'next'].map(f => fs.readFileSync(path.join(root, 'src/records', f + '.js'), 'utf8'))).join('\n');
const answers = {}, server = http.createServer((q, r) => { if (q.method == 'POST') { let b = ''; q.on('data', d => b += d), q.on('end', () => (answers[q.url.slice(1)] = JSON.parse(b), r.end())); return; } if (q.url == '/code.js') return r.setHeader('content-type', 'text/javascript'), r.end(code + '\n' + work + `\nfetch('/' + location.search.slice(1), { method: 'POST', body: JSON.stringify(result) });`); r.setHeader('content-type', 'text/html; charset=utf-8'), r.end('<!DOCTYPE html><meta charset=utf-8><script src=code.js></script>'); });
server.listen(8555, '127.0.0.1', async () =>
{
    const node = new Function(code + '\n' + work + '\nreturn result;')(), kids = [];
    const run = (name, exe, args) => { const at = [exe].flat().find(f => fs.existsSync(f)); if (!at) return console.log(name, 'is not here'); const dir = path.join(out, 'same-' + name); fs.mkdirSync(dir, { recursive: true }); kids.push([name, spawn(at, args(dir).concat('http://127.0.0.1:8555/?' + name), { stdio: 'ignore' })]); };
    run('chrome', ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'], d => ['--headless=new', '--user-data-dir=' + d, '--no-first-run']);
    run('firefox', 'C:/Program Files/Mozilla Firefox/firefox.exe', d => ['--headless', '--no-remote', '--profile', d]);
    for (let i = 0; i < 160 && kids.some(([n]) => !answers[n]); ++i) await new Promise(r => setTimeout(r, 500));
    for (const [n, k] of kids) { const a = answers[n]; console.log(n, !a ? 'NO ANSWER' : a.length == node.length && a.every((x, i) => x == node[i]) ? `the same as Node, all ${node.length}` : 'DIFFERENT: ' + node.filter((x, i) => x != a[i]).map(x => x.split(' ')[0]).join(' ')); spawn('taskkill', ['/pid', k.pid, '/t', '/f'], { stdio: 'ignore' }); }
    setTimeout(() => process.exit(0), 1500);
});
