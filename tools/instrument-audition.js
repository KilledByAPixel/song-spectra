'use strict';
// Overnight 9 prep: an instrument audition page, for the user to rate every sound the
// generator actually uses. It generates songs in each of the seven kept styles, takes every
// instrument as a song sets it up (type, knobs, effects, the song's own master and room),
// and renders a short demo of each alone: drums a soft and a loud hit then a bar of
// groove, a bass a line, a lead or counter a phrase, chords two held chords, effects one
// event. Two examples per sound (from different songs), loudness-matched so quality is
// compared and not level. The page has good / okay / bad per row, a note, and a button
// that copies the ratings to paste back.
//   node tools/instrument-audition.js      writes renders/instruments/ (index.html + WAVs)
//   node tools/instrument-audition.js --out DIR --was RATINGS.md
//                                          (overnight 9: the after page: into DIR, each row showing its
//                                          morning rating from RATINGS.md, saved apart from the first page's)
// (overnight 10) PREVIEWS: a voice no style plays yet gets a row too, played in a stand-in style's
// songs in place of the instrument it will replace (dbass, Jazz-hop's upright bass, in Lo-fi
// songs as their bass until Jazz-hop exists), with a fourth clip: its DSP fallback (the voice
// before its pack has loaded)
const fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('../tests/load.js');
const P = loadAll(['generate', 'musicBake', 'musicRate', 'musicRegisterPack', 'instrumentType']);
const { wavBytes } = require('../src/wav.js');

const root = path.join(__dirname, '..'), argv = process.argv.slice(2), arg = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const out = path.resolve(root, arg('--out') || 'renders/instruments');
// (the morning's ratings: "- Style / role / type: note" under "## bad", "## okay", "## good")
const was = {};
if (arg('--was'))
{
    let r = null;
    for (const line of fs.readFileSync(path.resolve(root, arg('--was')), 'utf8').split(/\r?\n/))
    {
        const h = line.match(/^## (bad|okay|good)\b/), m = line.match(/^- ([^/]+) \/ ([^/]+) \/ ([^:]+?)(?:: (.*))?$/);
        h ? r = h[1] : r && m && (was[[m[1], m[2], m[3]].map(x => x.trim()).join('/')] = { r, n: m[4] || '' });
    }
}
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(path.join(root, 'packs')).filter(f => f.endsWith('.mgpk')))
    P.musicRegisterPack(fs.readFileSync(path.join(root, 'packs', f)));

const styles = ['lofi', 'synthwave', 'techno', 'dnb', 'ambient', 'piano', 'chiptune', 'house', 'jazzhop'];
const names = { lofi: 'Lo-fi', synthwave: 'Synthwave', techno: 'Techno', dnb: 'DnB', ambient: 'Ambient', piano: 'Piano', chiptune: 'Chiptune', house: 'Deep house', jazzhop: 'Jazz-hop' };
const seeds = Array.from({ length: 24 }, (_, i) => 1001 + i), examples = 2;

// what each instrument slot is for, by style family (band.js slots; techno.js; piano.js)
const bandRoles = ['kick', 'snare', 'hat', 'perc', 'bass', 'lead', 'chords', 'counter', 'riser', 'second', 'bed'];
const technoRoles = ['kick', 'snare', 'hat', 'bass', 'lead', 'lead', 'pad', 'open hat', 'riser', 'second', 'perc', 'bed', 'impact', 'counter', 'clap', 'downlifter'];
const roleOf = (style, i) => style == 'piano' ? (i == 0 ? 'left hand' : 'right hand') :
    (style == 'techno' ? technoRoles : bandRoles)[i] || 'event';
const fxTypes = ['riser', 'revswell', 'downlifter', 'impact', 'airbed', 'drone', 'crackle'];

// the demo notes ([step, degree, steps, velocity]; 16 steps a bar) and bars for a role
function demo(role, type)
{
    const t = P.instrumentType(type) || {};
    if (fxTypes.includes(type))
        return { bars: 4, notes: [[0, 0, 32, .9]] };
    // a drum: one hit, cut once its ring (and room) has died away (a cymbal rings longer)
    if (t.drum)
        return { bars: 1, notes: [[0, 0, 1, 1]], seconds: type == 'cymbal' ? 3 : 1.5 };
    if (role == 'bass')
        return { bars: 2, notes: [[0, 0, 4, .9], [4, 0, 2, .7], [6, 7, 2, .8], [8, 4, 4, .85], [12, 3, 2, .7], [14, 2, 2, .75], [16, 0, 12, .95]] };
    if (role == 'chords' || role == 'pad' || role == 'bed' || role == 'left hand')
        return { bars: 2, notes: [0, 2, 4].map(d => [0, d, 15, .7]).concat([3, 5, 7].map(d => [16, d, 14, .75])) };
    // a lead, counter, second, keys, bell, right hand: a phrase
    return { bars: 2, notes: [[0, 4, 2, .8], [2, 5, 2, .65], [4, 7, 4, .9], [8, 6, 2, .7], [10, 4, 2, .75], [12, 2, 4, .8], [16, 4, 10, .9]] };
}

// a clip's level matched to the others (RMS over where it sounds), peaks kept under 0.95
function level(samples)
{
    let sum = 0, count = 0, peak = 0;
    for (const ch of samples)
        for (const x of ch)
        {
            const a = Math.abs(x);
            peak = Math.max(peak, a);
            a > 1e-4 && (sum += x*x, ++count);
        }
    const rms = Math.sqrt(sum/Math.max(1, count)), g = Math.min(.12/Math.max(rms, 1e-9), .95/Math.max(peak, 1e-9));
    return samples.map(ch => ch.map(x => x*g));
}

// dry: the voice alone (its own filter, chorus, grit kept), without the sends (reverb, echo, a
// snare's gated room) and without the song's master (drive, glue, tape, the room itself);
// wet: everything as the song sets it up
function render(song, inst, role, wet, player = P)
{
    const P = player;
    const { bars, notes, seconds } = demo(role, inst.type), i = { ...inst };
    i.vary && (i.vary = { ...i.vary, drop: 0 });
    wet || (delete i.reverb, delete i.echo, delete i.gate);
    const master = wet ? song.master : { mixRev: song.master.mixRev, drive: 0 };
    const b = P.musicBake({ v: 1, bpm: song.bpm, key: song.key, scale: song.scale, master,
        instruments: [i], patterns: [{ inst: 0, bars, notes, fixed: true }], sections: [{ bars, patterns: [0] }] }, { ending: true });
    const ch = b.samples.length > 1 ? b.samples : [b.samples[0], b.samples[0]];
    // (the tail cut at 2.5 s past the notes, or a drum's own length, faded)
    const R = P.musicRate, keep = Math.min(ch[0].length, Math.round((seconds || bars*4*60/song.bpm + 2.5)*R)), fade = Math.round(.3*R);
    return level(ch.map(c => { const s = c.slice(0, keep); for (let k = 0; k < fade && k < keep; ++k) s[keep - 1 - k] *= k/fade; return s; }));
}

const rows = [];
for (const style of styles)
{
    const found = new Map;
    for (const seed of seeds)
    {
        const song = P.generate(style, {}, seeded(seed));
        song.instruments.forEach((inst, i) =>
        {
            if (!inst || !inst.type || inst.type == 'none')
                return;
            const role = roleOf(style, i), key = role + '|' + inst.type;
            const row = found.get(key) || found.set(key, { style, role, type: inst.type, songs: new Set, takes: [] }).get(key);
            row.songs.add(seed);
            row.takes.length < examples && !row.takes.some(t => t.seed == seed) && row.takes.push({ seed, song, inst });
        });
    }
    const order = [...bandRoles, ...technoRoles, 'left hand', 'right hand', 'event'];
    for (const row of [...found.values()].sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role) || a.type.localeCompare(b.type)))
    {
        // A and B dry (two songs' knobs), then A as its song plays it
        const takes = [...row.takes.map((t, k) => ({ t, label: 'AB'[k], wet: false })), { t: row.takes[0], label: 'A in song', wet: true }];
        const files = takes.map(({ t, label, wet }) =>
        {
            const file = `${style}-${row.role.replace(/ /g, '')}-${row.type}-${label.replace(/ /g, '')}.wav`;
            fs.writeFileSync(path.join(out, file), wavBytes(render(t.song, t.inst, row.role, wet)));
            return { file, label, seed: t.seed, knobs: t.inst.knobs };
        });
        rows.push({ id: `${style}/${row.role}/${row.type}`, style: names[style], role: row.role, type: row.type, share: `${row.songs.size}/${seeds.length}`, files,
            was: arg('--was') ? was[[names[style], row.role, row.type].join('/')] || { r: 'new', n: '' } : undefined });
        console.log(row.role.padEnd(11), row.type.padEnd(12), `${row.songs.size}/${seeds.length} songs`, style);
    }
}

// the previews: { type, role, host style, the slot it takes, what the row is shown as }
// (overnight 10: none now: the upright bass, previewed in a Lo-fi song before, has Jazz-hop's own rows)
const previews = [];
const fallbackOf = type =>
{
    const F = loadAll(['musicBake', 'musicRate', 'musicRegisterPack', 'instrumentType']), own = P.instrumentType(type).sampled;
    for (const f of fs.readdirSync(path.join(root, 'packs')).filter(f => f.endsWith('.mgpk') && f != own + '.mgpk'))
        F.musicRegisterPack(fs.readFileSync(path.join(root, 'packs', f)));
    return F;
};
for (const p of previews)
{
    const takes = seeds.slice(0, examples).map(seed =>
    {
        const song = P.generate(p.host, {}, seeded(seed)), inst = { ...song.instruments[p.slot], type: p.type, knobs: [.5, .5, .5] };
        song.instruments[p.slot] = inst;
        return { seed, song, inst };
    });
    const F = fallbackOf(p.type);
    const files = [...takes.map((t, k) => ({ t, label: 'AB'[k], wet: false })), { t: takes[0], label: 'A in song', wet: true }, { t: takes[0], label: 'A DSP fallback', wet: false, player: F }]
        .map(({ t, label, wet, player }) =>
        {
            const file = `preview-${p.role.replace(/ /g, '')}-${p.type}-${label.replace(/ /g, '')}.wav`;
            fs.writeFileSync(path.join(out, file), wavBytes(render(t.song, t.inst, p.role, wet, player)));
            return { file, label, seed: t.seed, knobs: t.inst.knobs };
        });
    rows.push({ id: `preview/${p.role}/${p.type}`, style: p.style, role: p.role, type: p.type, share: 'not yet in a style', files,
        was: arg('--was') ? { r: 'new', n: '' } : undefined });
    console.log(p.role.padEnd(11), p.type.padEnd(12), 'preview in', p.host);
}

let page = fs.readFileSync(path.join(__dirname, 'instrument-audition.html'), 'utf8').replace('/*ROWS*/[]', JSON.stringify(rows));
arg('--was') && (page = page.replace("const store = 'o9-audition-';", "const store = 'o9-after-';"));
fs.writeFileSync(path.join(out, 'index.html'), page);
console.log(rows.length + ' sounds, ' + rows.reduce((n, r) => n + r.files.length, 0) + ' clips -> ' + path.join(out, 'index.html'));
