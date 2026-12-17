'use strict';

// Overnight 11: listening renders, and the page to hear them on (renders/overnight-11/listen.html).
//   node tools/overnight11-renders.js ab [NAME]            the A/B cards (A: the start of the night, B: now), 40 s excerpts
//   node tools/overnight11-renders.js song STYLE SEED...   whole songs of one style, tonight's code (the new cores)
//   node tools/overnight11-renders.js picks [STYLES]       the judge's picks: per style, its top and bottom seed of 40 (a dev
//                                                         report, NOT calibrated: do your ears agree with it?)
//   node tools/overnight11-renders.js page                 the page, from what is rendered
// Before: the detached worktree BEFORE_TREE (default .superpowers/baseline-overnight-11, the start of tonight, efd7107).
// A pair is level-matched (tools/judge/render.js writeMatched); metadata beside each WAV (.json).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'renders/overnight-11/songs');
const R = require('./judge/render.js');
const beforeDir = process.env.BEFORE_TREE ? path.resolve(process.env.BEFORE_TREE) : path.join(root, '.superpowers/baseline-overnight-11');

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

// an excerpt: `seconds` from the first section matching `from` (default the first verse-like one), or the top
function excerpt(song, P, seconds = 40, from = /verse|groove|state/i, last = false)
{
    const l = P.songLayout(song), { samples } = P.musicBake(song, { ending: true });
    const match = l.sections.filter(s => from.test(song.sections[s.section].name)), v = last ? match[match.length - 1] : match[0];
    const at = v ? Math.max(0, v.start - (last ? 4*44100 : 0)) : 0;
    return samples.map(ch => ch.slice(at, at + seconds*44100));
}

const make = (t, style, seed) => t.P.songValidate(t.P.generate(style, {}, t.seeded(seed)));

// THE A/B CARDS: tonight's code against the start of the night, the same seed. The songs differ wherever
// generation changed tonight: judge what the card names. `from`/`last`: where the excerpt starts.
const changes = [
    { name: 'returns', what: 'Task 3a: a returning verse or chorus plays its drums, bass and chords another way (it was a copy). Excerpt from the LAST chorus/drop',
        songs: [['house', 1101], ['synthwave', 1102], ['dnb', 1103], ['lofi', 1104], ['jazzhop', 1105]], from: /chorus|drop/i, last: true },
    { name: 'lift', what: 'Task 3d: the last chorus lifts (fuller, the lead up, fullest drums; and, rarely, a key lift of 1-2 semitones in Synthwave, House, Chiptune, DnB: all four of these songs have one). From the last chorus/drop',
        songs: [['house', 1109], ['dnb', 1111], ['synthwave', 1113], ['chiptune', 1112]], from: /chorus|drop/i, last: true },
    { name: 'motion', what: 'Task 3c: the sound moves inside long choruses, drops and verses (slow filter breathing, pan drift, echo blooms on a held part). From the first chorus/drop',
        songs: [['synthwave', 1121], ['ambient', 1122], ['jazzhop', 1123], ['lofi', 1124]], from: /chorus|drop/i },
    { name: 'techno', what: 'Task 3 Techno: a later drop varies its groove/bass/pad, the last drop lifts, the last lead note is held. From the last drop',
        songs: [['techno', 1131], ['techno', 1132], ['techno', 1133]], from: /drop/i, last: true },
    { name: 'piano', what: 'Task 3 Piano: the sound breathes with the sections (reverb swell, pan, shading) and the last A lifts. From the last A',
        songs: [['piano', 1141], ['piano', 1142], ['piano', 1143]], from: /^A/, last: true },
    { name: 'counters', what: 'Task 4 fixes, House and Lo-fi: the chorus/drop counter-melody is a real line now (House drops: an arpeggio or a riff in the gaps, and chords no thinner than the verse; Lo-fi: was about 1 note a bar). From the first chorus/drop',
        songs: [['house', 1011], ['house', 1008], ['lofi', 1009], ['lofi', 1030]], from: /chorus|drop/i },
    { name: 'slead', what: 'Task 4 fix, Techno and Synthwave: the saw/brass lead no longer harsh at its brightest (it read up to -17 dB in the 6-12 kHz band; the gate is -35). From the first chorus/drop',
        songs: [['techno', 1027], ['synthwave', 1022], ['synthwave', 1003]], from: /chorus|drop|lead/i },
    { name: 'mallets', what: 'Task 4 fix, mallet leads (marimba, vibes) ring without souring against the chords (DnB, House). From the first chorus/drop',
        songs: [['dnb', 1010], ['dnb', 1027], ['house', 1007]], from: /chorus|drop/i },
    { name: 'jazzhop', what: 'Task 4 fix, Jazz-hop: in a long first chorus the second voice takes over at bar 9 (before: one texture for 16 bars); fills into the chorus are heard. From the first chorus',
        songs: [['jazzhop', 1001], ['jazzhop', 1021], ['jazzhop', 1003]], from: /chorus/i, seconds: 50 },
    { name: 'chiptune', what: 'Task 4 fix, Chiptune: the chords change rhythm by section (stabs, tresillo arpeggio, held-then-broken) instead of eighths everywhere. Whole song from the first verse',
        songs: [['chiptune', 1030], ['chiptune', 1009]], seconds: 60 },
    { name: 'tail', what: 'Task 4 fix, Lo-fi: a shorter ending, the beat carries on to the held chord (before: up to 8 bars fading with no drums). The last 40 s',
        songs: [['lofi', 1022], ['lofi', 1004]], from: /chorus/i, last: true, seconds: 70 },
    { name: 'walk', what: 'Task 4 fix, Piano: every section walks into the next, 10-bar ones too (before: a 10-bar A\' or A\'\' never handed over). From the second A',
        songs: [['piano', 1003], ['piano', 1001]], from: /^A'/ },
];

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
    const now = tree(root), was = tree(beforeDir);
    for (const c of changes.filter(c => !only || c.name == only))
        for (const [style, seed] of c.songs)
        {
            const A = make(was, style, seed), B = make(now, style, seed), x = (s, t) => excerpt(s, t.P, c.seconds || 40, c.from, c.last);
            write(`ab-${c.name}-${style}-${seed}`, [{ tag: '0-A', song: A, P: was.P, samples: x(A, was) }, { tag: '1-B', song: B, P: now.P, samples: x(B, now) }],
                { change: c.name, what: c.what, style, seed });
        }
}

// whole songs, tonight's code
function song(style, seeds)
{
    const t = tree(root);
    for (const seed of seeds)
    {
        const s = make(t, style, seed), { samples } = t.P.musicBake(s, { ending: true });
        write(`${style}-${seed}`, [{ tag: '9-song', song: s, P: t.P, samples }], { style, seed, change: 'cores', what: 'The new House / Jazz-hop cores (36 per style now): whole songs' });
    }
}

// the judge's picks: its best and worst of 40 seeds per style, 45 s from the first chorus/drop
function picks(styles)
{
    const J = require('./judge/song-judge.js'), t = tree(root);
    for (const style of styles)
    {
        const rows = J.styleReport(style, 40, 1001).rows.sort((a, b) => b.overall - a.overall), top = rows[0], bottom = rows[rows.length - 1];
        const list = [[top, '0-top'], [bottom, '1-bottom']].map(([r, tag]) => { const s = make(t, style, r.seed); return { tag, style, song: s, P: t.P, samples: excerpt(s, t.P, 45, /chorus|drop|^B/i) }; });
        write(`picks-${style}`, list, { change: 'picks', what: `The judge's pick in ${style}: its top seed ${top.seed} (${top.overall}) vs its bottom seed ${bottom.seed} (${bottom.overall}, sank on ${bottom.sank}). Not calibrated: does your ear agree?`, style, seed: top.seed });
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
    const names = [...changes.map(c => c.name), 'cores', 'picks'], rank = c => names.includes(c.change) ? names.indexOf(c.change) : 99;
    const list = Object.values(cards).map(c => ({ ...c, versions: c.versions.sort((a, b) => a.tag < b.tag ? -1 : 1) }))
        .sort((a, b) => rank(a) - rank(b) || a.style.localeCompare(b.style) || a.seed - b.seed);
    const html = fs.readFileSync(path.join(__dirname, 'overnight10-listen.html'), 'utf8')
        .replace(/<h1>[^<]*<\/h1>/, '<h1>Overnight 11: songs that develop</h1>')
        .replace(/Then Jazz-hop against Lo-fi[^<]*/, 'Then whole House and Jazz-hop songs on the new cores, and the judge\'s picks (its best and worst seed per style; it is NOT calibrated, so say whether your ears agree).')
        .replace(/Seeds 91001 on, which nothing tonight was tuned on\./, 'Seeds 1101 on (the fixes\' own cards use the seeds the critics found).')
        .replace(/'o10-'/g, "'o11-'").replace('/*SONGS*/[]', JSON.stringify(list));
    fs.writeFileSync(path.join(root, 'renders/overnight-11/listen.html'), html);
    console.log(list.length + ' cards on renders/overnight-11/listen.html');
}

const ALL = ['techno', 'synthwave', 'dnb', 'house', 'jazzhop', 'lofi', 'ambient', 'piano', 'chiptune'];
const [mode, ...rest] = process.argv.slice(2);
mode == 'ab' ? ab(rest[0]) : mode == 'song' ? song(rest[0], rest.slice(1).map(Number)) : mode == 'picks' ? picks(rest.length ? rest : ALL) : mode == 'page' ? page() :
    console.log('node tools/overnight11-renders.js ab [NAME] | song STYLE SEED... | picks [STYLES] | page');
