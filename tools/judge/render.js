'use strict';

// Overnight 8: renders for the judge. A song (style, seed) from a tree, as an excerpt of its first verse onward
// (32 seconds, the verse and the chorus after it in most songs), optionally changed first:
//   skeleton            only the tune, the bass and the chords, dry (as tools/overnight7-renders.js)
//   corrupt: <kind>     one planted fault, across the excerpt (tools/grader-pack.js's six, for audio):
//                         cadence  every 4-bar phrase's last tune note a step up, off its harmony
//                         collide  the chords two octaves up, into the tune
//                         mud      the chords an octave down
//                         loop     every tune bar replaced by the section's first tune bar
//                         legato   every tune note held to the next: no breaths
//                         wrong    a sixth of the tune's notes a tritone off
//   core: 'off' | id    the song with no core, or with that core (tools only: arrange.js d.coreForce)
// The synth piano as the bench plays it. Written as 16-bit WAV; a batch of files level-matched to each other.
//   node tools/judge/render.js STYLE SEED OUT.wav [kind]    one file, for a look
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../..');
const { wavBytes } = require(path.join(root, 'src/wav.js'));
const trees = {};
function tree(dir = root)
{
    if (trees[dir])
        return trees[dir];
    const L = require(path.join(dir, 'tests/load.js')), P = L.loadAll(['generate', 'songValidate', 'songLayout', 'musicBake', 'musicRegisterPack', 'musicBuild', 'musicStyleOf', 'musicClone', 'instrumentInfo', 'arrangeLast']);
    for (const f of fs.readdirSync(path.join(root, 'packs')).filter(f => f.endsWith('.mgpk')))
        P.musicRegisterPack(fs.readFileSync(path.join(root, 'packs', f)));
    return trees[dir] = { P, seeded: L.seeded };
}

const skeletonSlots = style => style == 'techno' ? [3, 4, 5, 6] : style == 'piano' ? [0, 1] : [4, 5, 6];
const tuneSlot = style => style == 'techno' ? 4 : style == 'piano' ? 1 : 5, chordSlot = style => style == 'techno' ? 6 : style == 'piano' ? 0 : 6;

// the six faults, on a validated song's patterns (their notes: [step, degree, length, velocity, accidental])
function corrupt(song, style, kind, seed)
{
    const bar = song.beatsPerBar*song.stepsPerBeat, tune = new Set(song.patterns.map((p, k) => p.inst == tuneSlot(style) ? k : -1).filter(k => k >= 0));
    let r = seed >>> 0 || 1;
    const rnd = () => (r = (r*1103515245 + 12345) >>> 0)/4294967296;
    if (kind == 'collide' || kind == 'mud')
    {
        const i = song.instruments[chordSlot(style)];
        i.octave = (i.octave || 0) + (kind == 'collide' ? 2 : -1);
        return song;
    }
    for (const k of tune)
    {
        const p = song.patterns[k], notes = p.notes.slice().sort((a, b) => a[0] - b[0]);
        if (!notes.length)
            continue;
        if (kind == 'cadence')
            for (let ph = 0; ph*4*bar < p.length*bar || ph*4*bar <= notes[notes.length - 1][0]; ++ph)
            {
                const last = notes.filter(n => n[0] >= ph*4*bar && n[0] < (ph + 1)*4*bar).pop();
                last && (last[1] += 1);
            }
        else if (kind == 'loop')
        {
            const first = notes.filter(n => n[0] < bar), span = Math.max(...notes.map(n => n[0] + n[2]));
            p.notes = [];
            for (let at = 0; at < span; at += bar)
                first.forEach(n => p.notes.push([n[0] + at, ...n.slice(1)]));
            continue;
        }
        else if (kind == 'legato')
            notes.forEach((n, j) => notes[j + 1] && (n[2] = Math.max(n[2], notes[j + 1][0] - n[0])));
        else if (kind == 'wrong')
            notes.forEach(n => rnd() < 1/6 && (n[4] = (n[4] || 0) + 6));
        p.notes = notes;
    }
    return song;
}

// a song, changed as asked: its samples, and where its first verse starts (in samples)
function make(style, seed, how = {}, dir = root)
{
    const t = tree(dir), first = t.P.generate(style, {}, t.seeded(seed));
    let raw = first;
    if (how.core)
    {
        const draws = t.P.musicClone(first.edit.draws);
        draws.coreForce = how.core;
        raw = t.P.musicBuild(t.P.musicStyleOf(first), draws, t.P.musicClone(first.edit.pinned));
    }
    const song = t.P.songValidate(raw);
    song.instruments.forEach(i => i.type == 'piano' && (i.type = 'mpiano', delete i.pack));
    if (how.skeleton)
        song.instruments.forEach((x, i) =>
        {
            if (!skeletonSlots(style).includes(i))
                return void (x.vol = 0);
            for (const k of ['move', 'ensemble', 'grit', 'phaser', 'chorus', 'echo'])
                delete x[k];
            x.reverb = 0;
        });
    how.corrupt && corrupt(song, style, how.corrupt, seed);
    const l = t.P.songLayout(song), { samples } = t.P.musicBake(song, { ending: !how.excerpt });
    const verse = l.sections.find(s => /verse|groove|state/i.test(song.sections[s.section].name)) || l.sections[Math.min(1, l.sections.length - 1)];
    return { samples, verseAt: verse ? verse.start : 0, song };
}

// an excerpt of samples: from `at`, `seconds` long
const cut = (samples, at, seconds) => samples.map(ch => ch.slice(at, at + Math.round(seconds*44100)));
const active = s => { let e = 0, n = 0; for (const ch of s) for (const x of ch) Math.abs(x) > .00316 && (e += x*x, ++n); return n ? Math.sqrt(e/n) : 0; };
const peakOf = s => s.reduce((p, ch) => ch.reduce((q, x) => Math.max(q, Math.abs(x)), p), 0);

// write a batch of sample sets to files, level-matched to each other (one gain each, same active RMS, none past -1 dBFS)
function writeMatched(list)
{
    const target = Math.min(...list.map(v => active(v.samples)).filter(x => x > 0));
    let gains = list.map(v => active(v.samples) ? target/active(v.samples) : 1);
    const over = Math.max(...list.map((v, k) => peakOf(v.samples)*gains[k]/.891));
    over > 1 && (gains = gains.map(g => g/over));
    list.forEach((v, k) => { fs.mkdirSync(path.dirname(v.file), { recursive: true }); fs.writeFileSync(v.file, wavBytes(v.samples.map(ch => ch.map(x => x*gains[k])))); });
    return gains;
}

// one excerpt: the song from its first verse, `seconds` long
function excerpt(style, seed, how = {}, seconds = 32, dir = root)
{
    const m = make(style, seed, { ...how, excerpt: true }, dir);
    return { ...m, samples: cut(m.samples, m.verseAt, seconds) };
}

module.exports = { make, excerpt, writeMatched, corrupt, cut, tree };

if (require.main == module)
{
    const [style, seed, out, kind] = process.argv.slice(2);
    if (!out)
        return void console.log('node tools/judge/render.js STYLE SEED OUT.wav [cadence|collide|mud|loop|legato|wrong|skeleton]');
    const how = kind == 'skeleton' ? { skeleton: true } : kind ? { corrupt: kind } : {};
    const e = excerpt(style, +seed, how);
    writeMatched([{ file: out, samples: e.samples }]);
    console.log(out, (e.samples[0].length/44100).toFixed(1) + 's');
}
