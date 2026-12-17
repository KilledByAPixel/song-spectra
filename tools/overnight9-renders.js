'use strict';

// Overnight 9: listening renders, and the page to hear them on (renders/overnight-9/listen.html).
//   node tools/overnight9-renders.js ab [NAME]          the per-change A/Bs (A: as it was, B: tonight), 40 s excerpts
//   node tools/overnight9-renders.js song STYLE SEED    a whole song: before (Overnight 8's code) and after
//   node tools/overnight9-renders.js page               the page, from what is rendered
// Before: the detached worktree BEFORE_TREE (default .superpowers/baseline-overnight-9, the start of tonight).
// A pair is level-matched (tools/judge/render.js writeMatched); metadata beside each WAV (.json).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'renders/overnight-9/songs');
const R = require('./judge/render.js');
const beforeDir = process.env.BEFORE_TREE ? path.resolve(process.env.BEFORE_TREE) : path.join(root, '.superpowers/baseline-overnight-9');

// a tree's player and generator, with the packs it approves
const trees = {};
function tree(dir)
{
    if (trees[dir])
        return trees[dir];
    const L = require(path.join(dir, 'tests/load.js')), P = L.loadAll(['generate', 'songValidate', 'songLayout', 'musicBake', 'musicRegisterPack', 'arrangeLast']);
    for (const f of fs.readdirSync(path.join(dir, 'packs')).filter(f => f.endsWith('.mgpk')))
        try { P.musicRegisterPack(fs.readFileSync(path.join(dir, 'packs', f))); } catch (e) {}
    return trees[dir] = { P, seeded: L.seeded };
}

function info(song, samples, extra = {})
{
    const t = tree(root), l = t.P.songLayout(song);
    return { name: song.name, bpm: song.bpm, seconds: +(samples[0].length/44100).toFixed(2), palette: song.edit && song.edit.palette,
        journey: song.edit && song.edit.draws && song.edit.draws.journey, instruments: song.instruments.filter(i => i.type != 'none' && i.vol).map(i => i.type),
        sections: l.sections.map(s => ({ name: song.sections[s.section].name, at: +(s.start/44100).toFixed(2) })), ...extra };
}

// an excerpt: 40 s from the first verse-like section (or the top)
function excerpt(song, P)
{
    const l = P.songLayout(song), { samples } = P.musicBake(song, { ending: true });
    const v = l.sections.find(s => /verse|groove|state/i.test(song.sections[s.section].name)), at = v ? v.start : 0;
    return samples.map(ch => ch.slice(at, at + 40*44100));
}

// THE PER-CHANGE A/Bs: each the same song made two ways in tonight's tree (A as it was, B as it is), or for
// what cannot be switched off in one tree, Overnight 8's tree for A
const clone = x => JSON.parse(JSON.stringify(x));
const changes = [
    { name: 'master', what: 'The master bus: last night\'s (rev 3) vs tonight\'s (rev 4: the compressor listens above the bass, mono bass, an EQ taking 2 dB off the top and 1.5 at 280 Hz, a soft clip before the limiter)',
        songs: [['synthwave', 90001], ['lofi', 90002], ['techno', 90003], ['dnb', 90004]],
        a: s => { s.master.mixRev = 3; delete s.master.eq; delete s.master.reverbPre; }, b: s => {} },
    { name: 'plate', what: 'The room: the old reverb vs the plate (now the room of every Synthwave, DnB, Techno and Piano song), both with tonight\'s pre-delay',
        songs: [['synthwave', 90011], ['dnb', 90012]], a: s => { delete s.master.reverbMode; }, b: s => { s.master.reverbMode = 'plate'; } },
    { name: 'predelay', what: 'The room\'s pre-delay: none vs 20 ms (the hit stands clear before the room answers)',
        songs: [['synthwave', 90021], ['lofi', 90022]], a: s => { delete s.master.reverbPre; }, b: s => {} },
    { name: 'palette-eq', what: 'The palette\'s master EQ: flat vs the palette\'s',
        songs: [['lofi', 90031], ['ambient', 90032]], a: s => { delete s.master.eq; }, b: s => {} },
    // a new sampled voice against the voice it replaced, the same notes and knobs
    { name: 'vibes', what: 'Ambient\'s counter: the pluck (rated bad) vs sampled vibes', style: 'ambient', slot: 7, type: 'vibes', old: 'pluck' },
    { name: 'kalimba', what: 'Lo-fi\'s counter: the old pluck vs a sampled kalimba', style: 'lofi', slot: 7, type: 'kalimba', old: 'pluck' },
    { name: 'fmpiano', what: 'Lo-fi\'s lead: the FM keys vs a sampled FM electric piano', style: 'lofi', slot: 5, type: 'fmpiano', old: 'keys' },
    { name: 'marimba', what: 'Techno\'s colour: the pluck (rated bad) vs sampled marimba', style: 'techno', slot: 13, type: 'marimba', old: 'pluck', oldVol: 2 },
    { name: 'suscymbal', what: 'Ambient\'s cymbal: the synthesized one ("fake") vs a sampled suspended cymbal', style: 'ambient', slot: 3, type: 'suscymbal', old: 'cymbal' },
    // what tonight changed in the voices and the drums: the same seed in last night's tree (the song differs a little: judge the sound)
    { name: 'tonight', what: 'Everything at once, the same seed: last night\'s code vs tonight\'s (the songs differ: listen to the sound, the drums\' room, the top end)',
        songs: [['synthwave', 90041], ['chiptune', 90042], ['dnb', 90043]], before: true },
];

function ab(only)
{
    const t = tree(root);
    fs.mkdirSync(out, { recursive: true });
    for (const c of changes.filter(c => !only || c.name == only))
    {
        let pairs = [];
        if (c.type)
        {
            // the first seed from 90101 whose song has the new voice in that slot
            let seed = 90101, song;
            while (seed < 90600 && ((song = t.P.songValidate(t.P.generate(c.style, {}, t.seeded(seed)))).instruments[c.slot] || {}).type != c.type)
                ++seed;
            const a = clone(song);
            a.instruments[c.slot].type = c.old, delete a.instruments[c.slot].pack, c.oldVol && (a.instruments[c.slot].vol *= c.oldVol);
            pairs.push({ style: c.style, seed, A: a, B: song });
        }
        else
            for (const [style, seed] of c.songs)
            {
                const song = t.P.songValidate(t.P.generate(style, {}, t.seeded(seed)));
                if (c.before)
                {
                    const b = tree(beforeDir);
                    pairs.push({ style, seed, A: b.P.songValidate(b.P.generate(style, {}, b.seeded(seed))), B: song, aTree: b });
                    continue;
                }
                const a = clone(song), bb = clone(song);
                c.a(a), c.b(bb);
                pairs.push({ style, seed, A: a, B: bb });
            }
        for (const p of pairs)
        {
            const base = `ab-${c.name}-${p.style}-${p.seed}`, A = excerpt(p.A, (p.aTree || t).P), B = excerpt(p.B, t.P);
            const gains = R.writeMatched([{ file: path.join(out, base + '-A.wav'), samples: A }, { file: path.join(out, base + '-B.wav'), samples: B }]);
            [['A', p.A, A], ['B', p.B, B]].forEach(([tag, song, s], k) =>
                fs.writeFileSync(path.join(out, `${base}-${tag}.json`), JSON.stringify({ ...info(song, s), change: c.name, what: c.what, style: p.style, seed: p.seed, tag: (k ? '1-' : '0-') + tag,
                    gainDb: +(20*Math.log10(gains[k])).toFixed(2), file: `${base}-${tag}.wav` }, null, 1)));
            console.log(base);
        }
    }
}

// a whole song before and after
function song(style, seed)
{
    const t = tree(root), b = tree(beforeDir), list = [];
    for (const [tag, tr] of [['0-before', b], ['9-after', t]])
    {
        const s = tr.P.songValidate(tr.P.generate(style, {}, tr.seeded(seed))), { samples } = tr.P.musicBake(s, { ending: true });
        list.push({ tag, s, samples });
    }
    fs.mkdirSync(out, { recursive: true });
    const base = `${style}-${seed}`, gains = R.writeMatched(list.map(v => ({ file: path.join(out, `${base}-${v.tag}.wav`), samples: v.samples })));
    list.forEach((v, k) => fs.writeFileSync(path.join(out, `${base}-${v.tag}.json`), JSON.stringify({ ...info(v.s, v.samples), style, seed, tag: v.tag, gainDb: +(20*Math.log10(gains[k])).toFixed(2), file: `${base}-${v.tag}.wav` }, null, 1)));
    console.log(base, list[1].s.name, list[1].s.edit && list[1].s.edit.palette || '');
}

function page()
{
    const all = fs.readdirSync(out).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')));
    const cards = {};
    for (const x of all)
    {
        const id = x.change ? `ab-${x.change}-${x.style}-${x.seed}` : `${x.style}-${x.seed}`;
        (cards[id] = cards[id] || { id, style: x.style, seed: x.seed, change: x.change, what: x.what, versions: [] }).versions.push(x);
    }
    const order = ['lofi', 'synthwave', 'techno', 'dnb', 'ambient', 'piano', 'chiptune'], names = changes.map(c => c.name);
    const list = Object.values(cards).map(c => ({ ...c, versions: c.versions.sort((a, b) => a.tag < b.tag ? -1 : 1) }))
        .sort((a, b) => (a.change ? 0 : 1) - (b.change ? 0 : 1) || names.indexOf(a.change) - names.indexOf(b.change) || order.indexOf(a.style) - order.indexOf(b.style) || a.seed - b.seed);
    const html = fs.readFileSync(path.join(__dirname, 'overnight9-listen.html'), 'utf8').replace('/*SONGS*/[]', JSON.stringify(list));
    fs.writeFileSync(path.join(root, 'renders/overnight-9/listen.html'), html);
    console.log(list.length + ' cards on renders/overnight-9/listen.html');
}

const [mode, a1, a2] = process.argv.slice(2);
mode == 'ab' ? ab(a1) : mode == 'song' ? song(a1, +a2) : mode == 'page' ? page() :
    console.log('node tools/overnight9-renders.js ab [NAME] | song STYLE SEED | page');
