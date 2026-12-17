'use strict';

// Overnight 10: listening renders, and the page to hear them on (renders/overnight-10/listen.html).
//   node tools/overnight10-renders.js ab [NAME]            the A/B cards (A: as it was, B: tonight), 40 s excerpts
//   node tools/overnight10-renders.js vs A B SEED...       a style against another on the same seeds (Jazz-hop vs Lo-fi)
//   node tools/overnight10-renders.js song STYLE SEED...   whole songs of one style, tonight's code (the new styles)
//   node tools/overnight10-renders.js page                 the page, from what is rendered
// Before: the detached worktree BEFORE_TREE (default .superpowers/baseline-overnight-10, the start of tonight).
// A pair is level-matched (tools/judge/render.js writeMatched); metadata beside each WAV (.json).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'renders/overnight-10/songs');
const R = require('./judge/render.js');
const beforeDir = process.env.BEFORE_TREE ? path.resolve(process.env.BEFORE_TREE) : path.join(root, '.superpowers/baseline-overnight-10');

// a tree's player and generator, with the packs it approves
const trees = {};
function tree(dir)
{
    if (trees[dir])
        return trees[dir];
    const L = require(path.join(dir, 'tests/load.js')), P = L.loadAll(['generate', 'songValidate', 'songLayout', 'musicBake', 'musicRegisterPack']);
    for (const f of fs.readdirSync(path.join(dir, 'packs')).filter(f => f.endsWith('.mgpk')))
        try { P.musicRegisterPack(fs.readFileSync(path.join(dir, 'packs', f))); } catch (e) {}
    return trees[dir] = { P, seeded: L.seeded };
}

function info(song, samples, P)
{
    const l = P.songLayout(song);
    return { name: song.name, bpm: song.bpm, seconds: +(samples[0].length/44100).toFixed(2), palette: song.edit && song.edit.palette,
        instruments: song.instruments.filter(i => i.type != 'none' && i.vol).map(i => i.type),
        sections: l.sections.map(s => ({ name: song.sections[s.section].name, at: +(s.start/44100).toFixed(2) })) };
}

// an excerpt: 40 s from the first verse-like section (or the top)
function excerpt(song, P, seconds = 40)
{
    const l = P.songLayout(song), { samples } = P.musicBake(song, { ending: true });
    const v = l.sections.find(s => /verse|groove|state/i.test(song.sections[s.section].name)), at = v ? v.start : 0;
    return samples.map(ch => ch.slice(at, at + seconds*44100));
}

const clone = x => JSON.parse(JSON.stringify(x));
const make = (t, style, seed) => t.P.songValidate(t.P.generate(style, {}, t.seeded(seed)));

// THE A/B CARDS: tonight's code against the start of the night (the songs differ a little where
// generation changed: judge what the card names), or one switch in tonight's tree
const changes = [
    { name: 'parts', what: 'Q2, at most 9 parts and 4 melodic lines (counter and second voice take turns by section). Start of the night vs now, the same seed',
        songs: [['chiptune', 91001], ['chiptune', 91002], ['synthwave', 91003], ['lofi', 91004], ['dnb', 91005], ['techno', 91006]], before: true },
    { name: 'techno', what: 'Q3, Techno\'s "random notes": a phrygian walking bass, stabs and colour never together. Start of the night vs now',
        songs: [['techno', 91011], ['techno', 91012]], before: true },
    { name: 'synthwave', what: 'Q4 and 6b, Synthwave: fewer rubs (the lead settles on chord tones), a clearer lead (-59 to -43 dB brilliance), 1.5 dB more headroom. Start of the night vs now',
        songs: [['synthwave', 91021], ['synthwave', 91022]], before: true },
    { name: 'ambient', what: 'Q5, Ambient sparser: three lines, a thinned lead outside the peak. Start of the night vs now',
        songs: [['ambient', 91031], ['ambient', 91032]], before: true },
    { name: 'glide', what: 'Q7, glide on the lead: off vs on (the same song; Synthwave about 4 songs in 10)', glide: ['synthwave', 5] },
];

function pair(c)
{
    if (c.glide)
    {
        // the first seed from 91041 whose song glides
        const t = tree(root), [style, slot] = c.glide;
        let seed = 91041, song;
        while (seed < 91200 && !(song = make(t, style, seed)).instruments[slot].glide)
            ++seed;
        const a = clone(song);
        delete a.instruments[slot].glide;
        return [{ style, seed, A: a, B: song }];
    }
    return c.songs.map(([style, seed]) => ({ style, seed, A: make(tree(beforeDir), style, seed), B: make(tree(root), style, seed), aTree: tree(beforeDir) }));
}

function write(base, list, meta)
{
    fs.mkdirSync(out, { recursive: true });
    const gains = R.writeMatched(list.map(v => ({ file: path.join(out, `${base}-${v.tag}.wav`), samples: v.samples })));
    list.forEach((v, k) => fs.writeFileSync(path.join(out, `${base}-${v.tag}.json`), JSON.stringify({ ...info(v.song, v.samples, v.P), ...meta, style: v.style || meta.style,
        tag: v.tag, gainDb: +(20*Math.log10(gains[k])).toFixed(2), file: `${base}-${v.tag}.wav` }, null, 1)));
    console.log(base);
}

function ab(only)
{
    const t = tree(root);
    for (const c of changes.filter(c => !only || c.name == only))
        for (const p of pair(c))
        {
            const aP = (p.aTree || t).P;
            write(`ab-${c.name}-${p.style}-${p.seed}`, [{ tag: '0-A', song: p.A, P: aP, samples: excerpt(p.A, aP) }, { tag: '1-B', song: p.B, P: t.P, samples: excerpt(p.B, t.P) }],
                { change: c.name, what: c.what, style: p.style, seed: p.seed });
        }
}

// one style against another, the same seeds (they share nothing but the seed: judge the character)
function vs(a, b, seeds)
{
    const t = tree(root);
    for (const seed of seeds)
    {
        const list = [a, b].map((style, k) => { const song = make(t, style, seed); return { tag: k + '-' + style, style, song, P: t.P, samples: excerpt(song, t.P, 45) }; });
        write(`vs-${a}-${b}-${seed}`, list, { change: `${b} vs ${a}`, what: `${b} against ${a}, the same seed: 45 s from the first verse`, style: b, seed });
    }
}

// whole songs, tonight's code
function song(style, seeds)
{
    const t = tree(root);
    for (const seed of seeds)
    {
        const s = make(t, style, seed), { samples } = t.P.musicBake(s, { ending: true });
        write(`${style}-${seed}`, [{ tag: '9-song', song: s, P: t.P, samples }], { style, seed });
    }
}

function page()
{
    const all = fs.readdirSync(out).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')));
    const cards = {};
    for (const x of all)
    {
        const id = x.file.replace(/-[^-]+-[^-]+\.wav$/, '').replace(/-9-song\.wav$/, '');
        (cards[id] = cards[id] || { id, style: x.style, seed: x.seed, change: x.change, what: x.what, versions: [] }).versions.push(x);
    }
    const names = changes.map(c => c.name), rank = c => c.change ? names.includes(c.change) ? names.indexOf(c.change) : 50 : 99;
    const list = Object.values(cards).map(c => ({ ...c, versions: c.versions.sort((a, b) => a.tag < b.tag ? -1 : 1) }))
        .sort((a, b) => rank(a) - rank(b) || a.style.localeCompare(b.style) || a.seed - b.seed);
    const html = fs.readFileSync(path.join(__dirname, 'overnight10-listen.html'), 'utf8').replace('/*SONGS*/[]', JSON.stringify(list));
    fs.writeFileSync(path.join(root, 'renders/overnight-10/listen.html'), html);
    console.log(list.length + ' cards on renders/overnight-10/listen.html');
}

const [mode, ...rest] = process.argv.slice(2);
mode == 'ab' ? ab(rest[0]) : mode == 'vs' ? vs(rest[0], rest[1], rest.slice(2).map(Number)) : mode == 'song' ? song(rest[0], rest.slice(1).map(Number)) : mode == 'page' ? page() :
    console.log('node tools/overnight10-renders.js ab [NAME] | vs A B SEED... | song STYLE SEED... | page');
