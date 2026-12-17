'use strict';

// Overnight 8: listening renders, and the page to hear them on.
//   node tools/overnight8-renders.js pick                the songs (seeds 85001 on): which seeds sing a core and which don't
//   node tools/overnight8-renders.js song STYLE SEED [CORE]   before, skeleton, after (and, for a core song, after without
//                                                         its core); CORE forces a core (a same-core pair's second song)
//   node tools/overnight8-renders.js page                renders/overnight-8/listen.html from what is rendered
// Before: Overnight 7's code, the detached worktree BEFORE_TREE (default .superpowers/baseline-overnight-8, the start of
// tonight); after: this tree. The skeleton is the after with only its tune, its bass and its chords, dry (as Overnight 7's
// tool). "No core" is the same song with d.coreForce 'off': the user can hear what the core gives. A song's files are
// level-matched together (tools/judge/render.js writeMatched); metadata beside each WAV (.json), with the core's id and
// the variation that ran.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const root = path.join(__dirname, '..'), out = path.join(root, 'renders/overnight-8/songs');
const R = require('./judge/render.js');
const sh = (cmd, cwd = root) => execSync(cmd, { cwd, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
const beforeDir = process.env.BEFORE_TREE ? path.resolve(process.env.BEFORE_TREE) : path.join(root, '.superpowers/baseline-overnight-8');

function trees()
{
    const after = R.tree(root), before = R.tree(beforeDir);
    return { after, before, A: after.P };
}

// one version: samples and what it is (the core and its variation read from the arranger's trace of that very song)
function version(t, dir, style, seed, how, A)
{
    const m = R.make(style, seed, how, dir), tr = A && A.arrangeLast ? A.arrangeLast() : null, song = m.song, l = (dir == root ? t.after : t.before).P.songLayout(song);
    const core = tr && tr.core ? `core ${tr.core}${tr.coreSung ? '' : ' (not sung)'}${tr.coreVary ? ', varied: ' + tr.coreVary.join(' ') : ''}` : 'no core';
    return { samples: m.samples, info: { style, seed, commit: sh('git rev-parse --short HEAD', dir), name: song.name, bpm: song.bpm, seconds: +(m.samples[0].length/44100).toFixed(2),
        journey: song.edit && song.edit.draws && song.edit.draws.journey, instruments: song.instruments.filter(i => i.type != 'none' && i.vol).map(i => i.type),
        sections: l.sections.map(s => ({ name: song.sections[s.section].name, at: +(s.start/44100).toFixed(2), bars: song.sections[s.section].bars })),
        note: dir == root && ['techno', 'piano'].indexOf(style) < 0 ? core : '' } };
}

function song(style, seed, force)
{
    const t = trees(), how = force ? { core: force } : {};
    const after = version(t, root, style, seed, how, t.A), list = [];
    !force && list.push({ tag: '0-before', ...version(t, beforeDir, style, seed, {}, null) });
    list.push({ tag: '1-skeleton', ...version(t, root, style, seed, { ...how, skeleton: true }, t.A) }, { tag: '9-after', ...after });
    after.info.note.startsWith('core') && !force && list.push({ tag: '8-no-core', ...version(t, root, style, seed, { core: 'off' }, t.A) });
    const base = `${style}-${seed}${force ? '-' + force : ''}`;
    fs.mkdirSync(out, { recursive: true });
    const gains = R.writeMatched(list.map(v => ({ file: path.join(out, `${base}-${v.tag}.wav`), samples: v.samples })));
    list.forEach((v, k) =>
    {
        fs.writeFileSync(path.join(out, `${base}-${v.tag}.json`), JSON.stringify({ ...v.info, tag: v.tag, pair: force || undefined, gainDb: +(20*Math.log10(gains[k])).toFixed(2), file: `${base}-${v.tag}.wav` }, null, 1));
        console.log(base, v.tag, v.info.name, v.info.seconds + 's', v.info.note);
    });
}

// seeds from 85001: per core style, the first two whose song sings a core and the first that has none
function pick()
{
    const L = require(path.join(root, 'tests/load.js')), P = L.loadAll(['generate', 'arrangeLast']);
    for (const style of ['adventure', 'synthwave', 'lofi', 'dnb', 'action'])
    {
        const sung = [], none = [];
        for (let seed = 85001; seed < 85200 && (sung.length < 2 || !none.length); ++seed)
        {
            const s = P.generate(style, {}, L.seeded(seed)), tr = P.arrangeLast();
            tr.core && tr.coreSung ? sung.length < 2 && sung.push(seed + ' ' + tr.core + ' ' + s.edit.draws.scale + ' ' + s.edit.draws.beats) : !tr.core && !none.length && none.push(seed);
        }
        console.log(style, 'core songs:', sung.join(', '), '| no core:', none.join(', '));
    }
}

const [mode, style, seed, force] = process.argv.slice(2);
if (mode == 'song')
    song(style, +seed, force);
else if (mode == 'pick')
    pick();
else if (mode == 'page')
{
    const all = fs.readdirSync(out).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')));
    const songs = {};
    for (const x of all)
    {
        const id = `${x.style}-${x.seed}${x.pair ? '-' + x.pair : ''}`;
        (songs[id] = songs[id] || []).push(x);
    }
    const order = ['adventure', 'synthwave', 'lofi', 'dnb', 'action', 'ambient', 'techno', 'piano', 'chiptune'];
    const list = Object.entries(songs).map(([id, v]) => ({ id, style: v[0].style, seed: v[0].seed, pair: v[0].pair, versions: v.sort((a, b) => a.tag < b.tag ? -1 : 1), picture: false }))
        .sort((a, b) => order.indexOf(a.style) - order.indexOf(b.style) || a.seed - b.seed || (a.pair ? 1 : 0) - (b.pair ? 1 : 0));
    const page = fs.readFileSync(path.join(__dirname, 'listen-page.html'), 'utf8').replace('/*SONGS*/[]', JSON.stringify(list)).replace(/overnight 6/g, 'overnight 8')
        .replace('<h1>Overnight 6: before and after</h1>', '<h1>Overnight 8: before, skeleton, after, and without its core</h1>')
        .replace('${now.instruments.join(\' \')}`', '${now.instruments.join(\' \')}${now.note ? \' · \' + now.note : \'\'}`')
        .replace(/<p>Level-matched\.[^\n]*<\/p>\n<p>Start at the top;[^\n]*<\/p>/, '<p>Level-matched. Switching versions keeps the time you are at. <b>Before</b> is last night\'s code; <b>skeleton</b> the after with only its tune, bass and chords, dry; <b>no-core</b> the after made without its core (the same song otherwise), to hear what a core gives. Each song says its core and the variation that ran.</p>\n<p>Two core songs and one without for Adventure, Synthwave, Lo-fi and DnB; Action\'s new cores; one Techno and one Piano. A song listed twice with a core id after its seed is a same-core pair: another song made to sing the core of the one above it, to hear what the variation does. Seeds 85001 on, which nothing tonight was tuned on. Notes stay in this browser.</p>')
        .replace(/'o6-'/g, "'o8-'");
    fs.writeFileSync(path.join(root, 'renders/overnight-8/listen.html'), page);
    console.log(list.length + ' songs on renders/overnight-8/listen.html');
}
else
    console.log('node tools/overnight8-renders.js pick | song STYLE SEED [CORE] | page');
