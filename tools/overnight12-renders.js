'use strict';

// Overnight 12: the A/B cards for tonight's sound-only fixes, and the page to hear them on (renders/overnight-12/listen.html).
//   node tools/overnight12-renders.js ab [NAME]     the A/B cards (A: the start of the night, B: now), excerpts from the first chorus/drop
//   node tools/overnight12-renders.js page          the page, from what is rendered
// Before: BEFORE_TREE (default .superpowers/o12-base, master at the start of the night); out: RENDERS (default renders/overnight-12). Only the sound changed tonight
// (tools/note-identity.js): A and B play the same notes. A pair is level-matched (tools/judge/render.js writeMatched), so a
// louder B does not win by loudness; each card names what changed and by how much, measured in the song (the part
// soloed with its effects and the master, over the excerpt: its 1-3 / 3-6 / 6-12 kHz shares and its level over the mix).
// To add a card: add an entry to `changes` (the part's instrument slots in `parts`), then `ab NAME` and `page`.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), dest = process.env.RENDERS ? path.resolve(process.env.RENDERS) : path.join(root, 'renders/overnight-12'), out = path.join(dest, 'songs');
const R = require('./judge/render.js'), { profile } = require('./judge/mix-profile.js');
const beforeDir = process.env.BEFORE_TREE ? path.resolve(process.env.BEFORE_TREE) : path.join(root, '.superpowers/o12-base');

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

const make = (t, style, seed) => t.P.songValidate(t.P.generate(style, {}, t.seeded(seed)));
const energy = (samples, from, to) => { let e = 0; for (const ch of samples) for (let i = from; i < Math.min(to, ch.length); ++i) e += ch[i]*ch[i]; return e; };
const dB = x => 10*Math.log10(Math.max(x, 1e-30));

// an excerpt of `seconds` from the first section matching `from`, baked as a preview (options.until); and the
// part's numbers there: it soloed (every other slot silent, the same effects and master) against the whole mix
function excerpt(song, P, parts, seconds, from)
{
    const l = P.songLayout(song), match = l.sections.find(s => from.test(song.sections[s.section].name || '')) || l.sections[0];
    const at = match.start, to = Math.min(l.length, at + seconds*44100);
    const mix = P.musicBake(song, { ending: true, until: to }).samples;
    const solo = P.musicBake(song, { ending: true, until: to, silence: song.instruments.map((_, k) => k).filter(k => !parts.includes(k)) }).samples;
    const cut = x => x.map(ch => ch.slice(at, to)), bands = profile(cut(solo), 44100).bands;
    return { samples: cut(mix), at: +(at/44100).toFixed(1), section: song.sections[match.section].name,
        part: { uppermid: bands.uppermid, presence: bands.presence, brilliance: bands.brilliance, overMix: dB(energy(solo, at, to)/energy(mix, at, to)) } };
}

// THE A/B CARDS (Task 2): what changed, the seeds (3 matched, songs that play the changed sound), the part's slots
const changes = [
    { name: 'techno-lead', style: 'techno', parts: [4, 5], seeds: [1001, 1005, 1008], from: /drop/i, seconds: 25,
        what: 'Techno lead (slead, both slots): its hot level draw 1.3, not 1.8 (-2.8 dB on the lead in the third of songs that drew it; these three did). The saw/square/triangle and the filter sweep are as they were. From the first drop' },
    { name: 'lofi-rhodes', style: 'lofi', parts: [5], seeds: [1011, 82005, 82006], from: /chorus/i, seconds: 25,
        what: 'Lo-fi Rhodes lead (fmpiano, the Rhodes palette): tone .3, its FM piano softened from 3 kHz, not 4 (a gentler top and tine). From the first chorus' },
    { name: 'house-counter', style: 'house', parts: [7], seeds: [1002, 1005, 1009], from: /drop|chorus/i, seconds: 25,
        what: 'House counter (fmpiano): tone .3, its FM piano softened from 3 kHz, not 4 (dry brightest take -31.5 -> -40.3 dB 6-12 kHz). From the first drop/chorus' },
    { name: 'jazzhop-lead', style: 'jazzhop', parts: [5], seeds: [1002, 1005, 1006], from: /chorus/i, seconds: 25,
        what: 'Jazz-hop lead (fmpiano, the Corner palette): tone .3, its FM piano softened from 3 kHz, not 4 (dry brightest take -33.4 -> -42.2 dB 6-12 kHz). From the first chorus' },
];

const f1 = x => (x >= 0 ? '+' : '') + x.toFixed(1);
function write(base, list, meta)
{
    fs.mkdirSync(out, { recursive: true });
    const gains = R.writeMatched(list.map(v => ({ file: path.join(out, `${base}-${v.tag}.wav`), samples: v.samples })));
    list.forEach((v, k) => fs.writeFileSync(path.join(out, `${base}-${v.tag}.json`), JSON.stringify({ ...meta, tag: v.tag, at: v.at, section: v.section,
        part: v.part, gainDb: +(20*Math.log10(gains[k])).toFixed(2), file: `${base}-${v.tag}.wav` }, null, 1)));
    console.log(base);
}

function ab(only)
{
    const now = tree(root), was = tree(beforeDir);
    for (const c of changes.filter(c => !only || c.name == only))
        for (const seed of c.seeds)
        {
            const A = excerpt(make(was, c.style, seed), was.P, c.parts, c.seconds, c.from), B = excerpt(make(now, c.style, seed), now.P, c.parts, c.seconds, c.from);
            const nums = ['uppermid', 'presence', 'brilliance', 'overMix'].map(k => `${{ uppermid: '1-3 kHz', presence: '3-6 kHz', brilliance: '6-12 kHz', overMix: 'level over the mix' }[k]} ${f1(A.part[k])} -> ${f1(B.part[k])} dB`).join('; ');
            write(`ab-${c.name}-${seed}`, [{ tag: '0-A', ...A }, { tag: '1-B', ...B }],
                { change: c.name, style: c.style, seed, what: `${c.what}. Measured here (the part soloed in the song, A -> B): ${nums}.` });
        }
}

function page()
{
    const all = fs.readdirSync(out).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')));
    const cards = {};
    for (const x of all)
    {
        const id = x.file.replace(/-[^-]+-[^-]+\.wav$/, '');
        // (the listening page's template wants a name, length, sections and instruments on every version: without them its
        // script stopped after the first card)
        const wav = fs.readFileSync(path.join(out, x.file)), seconds = (wav.length - 44)/(wav.readUInt32LE(28) || 1);
        Object.assign(x, { name: `${x.style} ${x.seed} ${x.tag.replace(/^\d-/, '')}`, seconds,
            sections: [{ name: `from the ${x.section || 'song'}`, at: 0 }], instruments: [] });
        (cards[id] = cards[id] || { id, style: x.style, seed: x.seed, change: x.change, what: x.what, versions: [] }).versions.push(x);
    }
    const names = changes.map(c => c.name), rank = c => names.includes(c.change) ? names.indexOf(c.change) : 99;
    const list = Object.values(cards).map(c => ({ ...c, versions: c.versions.sort((a, b) => a.tag < b.tag ? -1 : 1) }))
        .sort((a, b) => rank(a) - rank(b) || a.style.localeCompare(b.style) || a.seed - b.seed);
    const html = fs.readFileSync(path.join(__dirname, 'overnight10-listen.html'), 'utf8')
        .replace(/<title>[^<]*<\/title>/, '<title>Song Spectra, overnight 12</title>')
        .replace(/<h1>[^<]*<\/h1>/, '<h1>Overnight 12: the harsh leads, softened (sound only)</h1>')
        .replace(/Seeds 91001 on, which nothing tonight was tuned on\./, 'Only the sound changed: A and B play the same notes. Start with the Techno lead and the Lo-fi lead; each card says what changed and by how much.')
        .replace('${now.name}, ${now.bpm} bpm, ', "${now.name}, ${now.bpm ? now.bpm + ' bpm, ' : ''}").replace(/'o10-'/g, "'o12-'").replace('/*SONGS*/[]', JSON.stringify(list));
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'listen.html'), html);
    console.log(list.length + ' cards on ' + path.join(dest, 'listen.html'));
}

module.exports = { changes, excerpt };
if (require.main == module)
{
    const [mode, ...rest] = process.argv.slice(2);
    mode == 'ab' ? ab(rest[0]) : mode == 'page' ? page() : console.log('node tools/overnight12-renders.js ab [NAME] | page');
}
