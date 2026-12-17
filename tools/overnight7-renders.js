'use strict';

// Overnight 7: listening renders, and the page to hear them on.
//   node tools/overnight7-renders.js song STYLE SEED     before, skeleton and after of one song
//   node tools/overnight7-renders.js page                renders/overnight-7/listen.html from what is rendered
// Before: the tree at the plan's commit (Overnight 6's code), a detached worktree given by BEFORE_TREE (default
// .superpowers/baseline-overnight-7); after: this tree. The skeleton is the after with only its tune, its bass and its chords (Techno: its
// lead's voices, its bass, its pad; Piano: both hands), each dry: no movement, ensemble, grit, phaser, chorus, echo
// or reverb; everything else silent. generate(style, {}, seeded(seed)), the synth piano as the bench plays it, baked
// with the written ending. A song's files are level-matched: one gain each, to the same active-span RMS (samples
// above -50 dBFS), all lowered together so nothing passes -1 dBFS. Metadata beside each WAV (.json).
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const root = path.join(__dirname, '..'), out = path.join(root, 'renders/overnight-7/songs');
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

// the skeleton's slots: the tune, the bass, the chords
const skeletonSlots = style => style == 'techno' ? [3, 4, 5, 6] : style == 'piano' ? [0, 1] : [4, 5, 6];
const skeleton = style => song => song.instruments.forEach((x, i) =>
{
    if (!skeletonSlots(style).includes(i))
        return void (x.vol = 0);
    for (const k of ['move', 'ensemble', 'grit', 'phaser', 'chorus', 'echo'])
        delete x[k];
    x.reverb = 0;
});

// one version of a song: samples and what it is
function make(t, style, seed, how)
{
    const raw = t.P.generate(style, {}, t.seeded(seed)), song = t.P.songValidate(raw);
    song.instruments.forEach(i => i.type == 'piano' && (i.type = 'mpiano', delete i.pack));
    how && how(song);
    const l = t.P.songLayout(song), { samples } = t.P.musicBake(song, { ending: true });
    return { samples, info: { style, seed, commit: t.commit, json: hash(JSON.stringify(song)), name: song.name, bpm: song.bpm, seconds: +(samples[0].length/44100).toFixed(2),
        journey: raw.edit && raw.edit.draws && raw.edit.draws.journey, instruments: song.instruments.filter(i => i.type != 'none' && i.vol).map(i => i.type),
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

const [mode, style, seed] = process.argv.slice(2);
if (mode == 'song')
{
    const after = tree(root), before = tree(process.env.BEFORE_TREE ? path.resolve(process.env.BEFORE_TREE) : path.join(root, '.superpowers/baseline-overnight-7'));
    write(`${style}-${seed}`, [{ tag: '0-before', ...make(before, style, +seed) }, { tag: '1-skeleton', ...make(after, style, +seed, skeleton(style)) }, { tag: '9-after', ...make(after, style, +seed) }]);
}
else if (mode == 'page')
{
    const all = fs.readdirSync(out).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')));
    const songs = {};
    for (const x of all)
        (songs[`${x.style}-${x.seed}`] = songs[`${x.style}-${x.seed}`] || []).push(x);
    const order = ['adventure', 'synthwave', 'lofi', 'dnb', 'action', 'ambient', 'techno', 'piano', 'chiptune'];
    const list = Object.entries(songs).map(([id, v]) => ({ id, style: v[0].style, seed: v[0].seed, versions: v.sort((a, b) => a.tag < b.tag ? -1 : 1), picture: false }))
        .sort((a, b) => order.indexOf(a.style) - order.indexOf(b.style) || a.seed - b.seed);
    const page = fs.readFileSync(path.join(__dirname, 'listen-page.html'), 'utf8').replace('/*SONGS*/[]', JSON.stringify(list)).replace(/overnight 6/g, 'overnight 7')
        .replace('<h1>Overnight 6: before and after</h1>', '<h1>Overnight 7: before, skeleton, after</h1>')
        .replace(/<p>Level-matched\.[^\n]*<\/p>\n<p>Start at the top;[^\n]*<\/p>/, '<p>Level-matched. Switching versions keeps the time you are at. <b>Skeleton</b> is the after with only its tune, bass and chords, dry: is the song itself good before any dressing? Same seed, same song: before and after can be compared bar by bar.</p>\n<p>Two each of Adventure, Synthwave, Lo-fi and DnB, then one each of Action, Ambient, Techno and Piano. Seeds 82001 and 82002, which nothing tonight was tuned on. Notes stay in this browser.</p>')
        .replace(/'o6-'/g, "'o7-'");
    fs.writeFileSync(path.join(root, 'renders/overnight-7/listen.html'), page);
    console.log(list.length + ' songs on renders/overnight-7/listen.html');
}
else
    console.log('node tools/overnight7-renders.js song STYLE SEED | page');
