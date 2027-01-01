'use strict';
// The harshness of every melodic voice the generator writes: each style's
// (role, type) rendered dry, and its brilliance (6-12 kHz share, dB) read by the profiler (tools/judge/mix-profile.js), the
// measure that matched the user's "harsh" ratings (AUC .979). Over -35 dB reads as harsh; the
// good-rated tops sat in [-63, -38].
// (overnight 11) Every drawn variant is heard, at every register it plays, and the worst one gates:
// the first 3 takes and their mean hid Techno's saw lead (tone 1, -17 dB) and the Synthwave chorus
// lead (an octave over the phrase, -29 dB). A row's max is its verdict.
//   node tools/brilliance.js [style...] [--seeds N] [--type T]
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const L = require('../tests/load.js'), { profile } = require('./judge/mix-profile.js');
const P = L.loadAll(['generate', 'musicBake', 'musicRate', 'musicRegisterPack', 'instrumentType', 'songValidate', 'songLayout']);
for (const f of fs.readdirSync(path.join(root, 'packs')).filter(f => f.endsWith('.mgpk')))
    P.musicRegisterPack(fs.readFileSync(path.join(root, 'packs', f)));

const bandRoles = ['kick', 'snare', 'hat', 'perc', 'bass', 'lead', 'chords', 'counter', 'none', 'second', 'pad'];
const roleOf = (style, i) => bandRoles[i] || 'event';
const melodic = ['lead', 'counter', 'second', 'chords', 'pad'];

// the dry two-bar phrase, its pitches moved up by shift semitones (the key and octave moved together, so pitch is exact)
function phraseSong(song, inst, role, shift = 0)
{
    const chords = role == 'chords' || role == 'pad', bars = 2,
        notes = chords ? [0, 2, 4].map(d => [0, d, 15, .7]).concat([3, 5, 7].map(d => [16, d, 14, .75])) :
            [[0, 4, 2, .8], [2, 5, 2, .65], [4, 7, 4, .9], [8, 6, 2, .7], [10, 4, 2, .75], [12, 2, 4, .8], [16, 4, 10, .9]];
    const i = { ...inst }, total = song.key + shift, key = (total%12 + 12)%12;
    delete i.reverb, delete i.echo, delete i.gate;
    i.vary && (i.vary = { ...i.vary, drop: 0 });
    i.octave = (inst.octave || 0) + (total - key)/12;
    return { v: 1, bpm: song.bpm, key, scale: song.scale, master: { mixRev: song.master.mixRev, drive: 0 },
        instruments: [i], patterns: [{ inst: 0, bars, notes, fixed: true }], sections: [{ bars, patterns: [0] }] };
}

function render(song, inst, role, shift = 0)
{
    const bars = 2, b = P.musicBake(phraseSong(song, inst, role, shift), { ending: true });
    const keep = Math.min(b.samples[0].length, Math.round((bars*4*60/song.bpm + 2.5)*P.musicRate));
    return (b.samples.length > 1 ? b.samples : [b.samples[0], b.samples[0]]).map(c => c.slice(0, keep));
}

const median = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

// (overnight 11) the registers a part plays, as shifts of the phrase: 0, and the semitones from the phrase's
// median pitch up to the median of the part's highest section (a Synthwave chorus lead: about an octave)
function registers(song, layout, k, inst, role)
{
    const by = new Map;
    for (const n of layout.notes)
        n.inst == k && (by.get(n.position) || by.set(n.position, []).get(n.position)).push(n.pitch);
    if (!by.size)
        return [0];
    const top = Math.max(...[...by.values()].map(median)),
        own = median(P.songLayout(P.songValidate(phraseSong(song, inst, role))).notes.map(n => n.pitch)), up = Math.round(top - own);
    return up > 0 ? [0, up] : [0];
}

// every (style, role, type) over seeds 1001..: one take per distinct drawn variant (its whole sound: knobs,
// octave, cutoff...) at each register it plays, up to takes per row; its mean, and its max (the verdict)
function measure(styles, seedCount = 8, onlyType = null, takes = Infinity)
{
const rows = [];
for (const style of styles)
{
    const found = new Map;
    for (let seed = 1001; seed < 1001 + seedCount; ++seed)
    {
        // (the pad only a pumping song has is heard in every style that can pump: in the song itself, or in the same song pumping)
        const own = P.generate(style, {}, L.seeded(seed)), pumping = own.instruments[10] ? own : P.generate(style, { pump: 1 }, L.seeded(seed));
        for (const song of new Set([own, pumping]))
        {
            // (a part with a slow wave has its filter set down by the wave's depth, overnight 22: its sound is read where the wave has it brightest)
            for (const x of song.instruments.filter(x => x && x.move)) x.move.forEach(m => m.param == 'cutoff' && (x.cutoff = Math.min(1, (x.cutoff ?? 1) + m.depth))), x.move = x.move.filter(m => m.param != 'cutoff');
            const layout = P.songLayout(P.songValidate(JSON.parse(JSON.stringify(song))));
            song.instruments.forEach((inst, k) =>
            {
                const role = roleOf(style, k);
                if (!inst || song != own && role != 'pad' || !melodic.includes(role) || inst.type == 'none' || (onlyType && inst.type != onlyType))
                    return;
                const key = role + '|' + inst.type, row = found.get(key) || found.set(key, { style, role, type: inst.type, values: [], takes: [], heard: new Set }).get(key);
                for (const shift of registers(song, layout, k, inst, role))
                {
                    const variant = JSON.stringify({ ...inst, pan: 0, vol: 0 }) + '|' + song.key + '|' + shift;
                    if (row.values.length >= takes || row.heard.has(variant))
                        continue;
                    row.heard.add(variant);
                    const v = profile(render(song, inst, role, shift), P.musicRate).bands.brilliance;
                    row.values.push(v), row.takes.push({ seed, shift, knobs: inst.knobs, octave: inst.octave || 0, v });
                }
            });
        }
    }
    for (const { heard, ...row } of found.values())
    {
        const mean = row.values.reduce((a, b) => a + b, 0)/row.values.length, max = Math.max(...row.values);
        rows.push({ ...row, mean, max, worst: row.takes.find(t => t.v == max) });
    }
}
return rows;
}
module.exports = { measure, harsh: -35, render, registers, P };
if (require.main == module)
{
    const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
    const seedCount = +(opt('--seeds') || 8), onlyType = opt('--type');
    for (const r of measure(args.length ? args : ['lofi', 'synthwave', 'techno', 'dnb', 'ambient', 'piano', 'chiptune', 'house', 'jazzhop'], seedCount, onlyType))
        console.log(`${r.style.padEnd(10)} ${r.role.padEnd(11)} ${r.type.padEnd(10)} max ${r.max.toFixed(1).padStart(6)} dB (seed ${r.worst.seed}, +${r.worst.shift}) mean ${r.mean.toFixed(1).padStart(6)} n${r.values.length}${r.max > -35 ? '  HARSH' : r.max > -38 ? '  edge' : ''}`);
}
