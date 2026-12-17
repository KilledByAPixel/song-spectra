'use strict';

// Overnight 6: listening renders, and the page to hear them on.
//   node tools/overnight6-renders.js pair STYLE SEED [NAME]   before and after of one song (resumable: kept if its commit is the same)
//   node tools/overnight6-renders.js variants STYLE SEED      before, after, and the after with one thing taken away: its motion
//                                                            (moves, curves, ensembles, grit, phaser, events), its levels (trim), half its levels
//   node tools/overnight6-renders.js page                     renders/overnight-6/listen.html from what is rendered
// Before: the detached worktree .superpowers/baseline-overnight-6; after: this tree. generate(style, {},
// seeded(seed)), the synth piano as the bench plays it, baked with the written ending. Every file of a song is
// level-matched to the others: one gain each, to the same active-span RMS (samples above -50 dBFS), all lowered
// together so nothing passes -1 dBFS. Metadata beside each WAV (.json).
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const root = path.join(__dirname, '..'), out = path.join(root, 'renders/overnight-6/songs');
const sh = (cmd, cwd = root) => execSync(cmd, { cwd, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
const crypto = require('crypto'), hash = x => crypto.createHash('sha256').update(x).digest('hex').slice(0, 12);
const { wavBytes } = require('../src/wav.js');
fs.mkdirSync(out, { recursive: true });

function tree(dir)
{
    const L = require(path.join(dir, 'tests/load.js')), P = L.loadAll(['generate', 'songValidate', 'songLayout', 'musicBake', 'musicRegisterPack']);
    for (const f of fs.readdirSync(path.join(root, 'packs')).filter(f => f.endsWith('.mgpk')))
        P.musicRegisterPack(fs.readFileSync(path.join(root, 'packs', f)));
    return { P, seeded: L.seeded, commit: sh('git rev-parse --short HEAD', dir) };
}
const active = s => { let e = 0, n = 0; for (const ch of s) for (const x of ch) Math.abs(x) > .00316 && (e += x*x, ++n); return n ? Math.sqrt(e/n) : 0; };
const peakOf = s => s.reduce((p, ch) => ch.reduce((q, x) => Math.max(q, Math.abs(x)), p), 0);

// one version of a song: samples and what it is
function make(t, style, seed, how)
{
    const raw = t.P.generate(style, {}, t.seeded(seed)), song = t.P.songValidate(raw);
    song.instruments.forEach(i => i.type == 'piano' && (i.type = 'mpiano', delete i.pack));
    how && how(song);
    const l = t.P.songLayout(song), { samples } = t.P.musicBake(song, { ending: true });
    return { samples, info: { style, seed, commit: t.commit, json: hash(JSON.stringify(song)), name: song.name, bpm: song.bpm, seconds: +(samples[0].length/44100).toFixed(2),
        journey: raw.edit.draws.journey, opening: raw.edit.draws.opening, instruments: song.instruments.filter(i => i.type != 'none').map(i => i.type),
        sections: l.sections.map(s => ({ name: song.sections[s.section].name, at: +(s.start/44100).toFixed(2), bars: song.sections[s.section].bars })) } };
}
function write(base, versions)
{
    const target = Math.min(...versions.map(v => active(v.samples)));
    let gains = versions.map(v => target/active(v.samples));
    const over = Math.max(...versions.map((v, k) => peakOf(v.samples)*gains[k]/.891));
    over > 1 && (gains = gains.map(g => g/over));
    versions.forEach((v, k) =>
    {
        const file = path.join(out, `${base}-${v.tag}`);
        fs.writeFileSync(file + '.wav', wavBytes(v.samples.map(ch => ch.map(x => x*gains[k]))));
        fs.writeFileSync(file + '.json', JSON.stringify({ ...v.info, tag: v.tag, gainDb: +(20*Math.log10(gains[k])).toFixed(2), file: path.basename(file) + '.wav' }, null, 1));
        console.log(base, v.tag, v.info.name, v.info.seconds + 's', v.info.commit, (20*Math.log10(gains[k])).toFixed(1) + ' dB');
    });
}

const [mode, style, seed, extra] = process.argv.slice(2);
if (mode == 'pair' || mode == 'variants')
{
    const after = tree(root), before = tree(path.join(root, '.superpowers/baseline-overnight-6'));
    const versions = [{ tag: '0-before', ...make(before, style, +seed) }];
    if (mode == 'variants')
        versions.push({ tag: '6-no motion', ...make(after, style, +seed, v => { v.instruments.forEach(x => { delete x.move, delete x.ensemble, delete x.grit, delete x.phaser; ['impact', 'revswell', 'downlifter', 'airbed', 'drone'].includes(x.type) && (x.vol = 0); }); v.sections.forEach(x => x.auto = (x.auto || []).filter(a => a.inst == -1)); }) },
            { tag: '7-old levels', ...make(after, style, +seed, v => v.instruments.forEach(x => delete x.trim)) },
            { tag: '8-half levels', ...make(after, style, +seed, v => v.instruments.forEach(x => x.trim && (x.trim = Math.sqrt(x.trim)))) });
    versions.push({ tag: '9-after', ...make(after, style, +seed) });
    write(`${style}-${seed}`, versions);
}
else if (mode == 'page')
{
    const all = fs.readdirSync(out).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')));
    const songs = {};
    for (const x of all)
        (songs[`${x.style}-${x.seed}`] = songs[`${x.style}-${x.seed}`] || []).push(x);
    const order = ['adventure', 'synthwave', 'techno', 'lofi', 'action', 'dnb', 'ambient', 'piano', 'chiptune'];
    const list = Object.entries(songs).map(([id, v]) => ({ id, style: v[0].style, seed: v[0].seed, versions: v.sort((a, b) => a.tag < b.tag ? -1 : 1), picture: fs.existsSync(path.join(root, 'renders/overnight-6/sheets', id + '.png')) }))
        .sort((a, b) => a.seed - b.seed || order.indexOf(a.style) - order.indexOf(b.style));
    fs.writeFileSync(path.join(root, 'renders/overnight-6/listen.html'), fs.readFileSync(path.join(__dirname, 'listen-page.html'), 'utf8').replace('/*SONGS*/[]', JSON.stringify(list)));
    console.log(list.length + ' songs on renders/overnight-6/listen.html');
}
