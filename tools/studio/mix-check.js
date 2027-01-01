'use strict';
// Overnight 16: the audio itself, measured (no judge): each section's level, the peak, each part's level in the
// chorus, and the brilliance (6-12 kHz share, dB) of the chorus's pitched parts together, their filter curves and effects on.
//   node tools/studio/mix-check.js STYLE [--draws N | --palettes] [--from SEED] [--wav DIR]
// --palettes: one song a palette (the same notes). Wanted: a break 2 dB under the chorus or more, a chorus 1 dB over the
// verse or more, the last chorus no quieter than the first, peak under .99.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..');
const { songWith, seeded } = require('./studio-check.js'), { profile } = require('../judge/mix-profile.js'), { wavBytes } = require(path.join(root, 'src/wav.js'));
const Q = require('../../tests/load.js').loadAll(['musicBake', 'musicRate', 'musicRegisterPack', 'songValidate', 'songLayout', 'studioLibrary', 'musicClone', 'generate', 'arrangeLast']);
for (const f of fs.readdirSync(path.join(root, 'packs')).filter(f => f.endsWith('.mgpk')))
    Q.musicRegisterPack(fs.readFileSync(path.join(root, 'packs', f)));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const db = x => 20*Math.log10(Math.max(1e-9, x));
const rms = (ch, a, b) => { let s = 0; for (const c of ch) for (let i = a; i < b; ++i) s += c[i]*c[i]; return Math.sqrt(s/Math.max(1, (b - a)*ch.length)); };
const names = ['kick', 'snare', 'hat', 'perc', 'bass', 'lead', 'chords', 'arp', '', 'second'];

// a song as the tool plays it: its pianos on the synth piano, unless the recorded one is asked for (bench.js)
function heard(song)
{
    const v = Q.musicClone(song);
    v.instruments.forEach(i => i.type == 'piano' && (i.type = 'mpiano', delete i.pack));
    return Q.songValidate(v);
}

function measure(song)
{
    const v = heard(song), l = Q.songLayout(v), b = Q.musicBake(v, { ending: true }), ch = b.samples;
    let peak = 0;
    for (const c of ch) for (let i = 0; i < c.length; ++i) peak = Math.max(peak, Math.abs(c[i]));
    const secs = l.sections.map(s => ({ name: v.sections[s.section].name, start: s.start, end: Math.min(s.end, ch[0].length), db: db(rms(ch, s.start, Math.min(s.end, ch[0].length))) }));
    const peaks = secs.filter(s => /chorus|drop/.test(s.name)), verse = secs.filter(s => /verse|groove/.test(s.name)), brk = secs.filter(s => s.name == 'break');
    // (a last chorus that opens on the chords and the tune alone is measured from where the band comes back)
    const bare = song.edit.draws.sBare === 0 ? 0 : (Q.studioLibrary[song.edit.style] || {}).finalBare || 0, last = peaks[peaks.length - 1], at = secs.indexOf(last);
    if (bare && at && /chorus|drop/.test(secs[at - 1].name))
        last.start += Math.round(bare*l.barSteps*l.stepSamples), last.db = db(rms(ch, last.start, last.end));
    const mean = a => a.reduce((t, s) => t + s.db, 0)/Math.max(1, a.length), first = peaks[0], k = v.sections.findIndex(x => /chorus|drop/.test(x.name));
    // (its pitched parts only: the hats live up there, and are meant to)
    const dry = Q.musicClone(v); dry.order = [k], dry.loop = 0, dry.loopEnd = 1, dry.instruments.forEach((x, j) => j < 4 && (x.vol = 0));
    const cut = Q.musicBake(Q.songValidate(dry), { ending: true }).samples;
    return { ch, v, l, peak, secs, first, all: db(rms(ch, 0, l.loopEnd)), verse: mean(verse), chorus: first.db, brk: mean(brk), final: peaks[peaks.length - 1].db, brilliance: profile(cut.length > 1 ? cut : [cut[0], cut[0]], Q.musicRate).bands.brilliance };
}
// each part alone over the first chorus that plays it, dry of the master's drive: its level while it sounds
function stems(song, m)
{
    const v = m.v, peaks = v.sections.map((x, k) => /chorus|drop/.test(x.name) ? k : -1).filter(k => k >= 0), out = {};
    v.instruments.forEach((inst, i) =>
    {
        const k = names[i] && inst.type != 'none' ? peaks.find(k => v.sections[k].patterns.some(([p]) => v.patterns[p].inst == i)) : undefined;
        if (k === undefined)
            return;
        const one = Q.musicClone(v);
        one.order = [k], one.loop = 0, one.loopEnd = 1, one.master = { ...one.master, drive: 0, glue: 0 };
        one.instruments.forEach((x, j) => j != i && (x.vol = 0));
        const b = Q.musicBake(Q.songValidate(one), { ending: true }).samples, win = 4410, levels = [];
        for (let a = 0; a + win < b[0].length; a += win) levels.push(rms(b, a, a + win));
        // (the mean power of its windows within 20 dB of its loudest)
        const top = Math.max(...levels), loud = levels.filter(x => x > top*.1);
        out[names[i]] = db(Math.sqrt(loud.reduce((t, x) => t + x*x, 0)/loud.length));
    });
    return out;
}
module.exports = { measure, stems, heard, Q };

if (require.main == module)
{
    const style = process.argv[2], from = +arg('from', 1001), lib = Q.studioLibrary[style], pal = process.argv.includes('--palettes'), wav = arg('wav');
    if (!lib)
        console.error(`usage: node tools/studio/mix-check.js STYLE [--draws N | --palettes] [--from SEED] [--wav DIR]\nstyles: ${Object.keys(Q.studioLibrary).join(', ')}`), process.exit(1);
    const jobs = pal ? lib.palettes.map(p => ({ palette: p.name })) : [...Array(+arg('draws', 6)).keys()].map(k => k);
    const all = [];
    let bad = 0;
    jobs.forEach((job, k) =>
    {
        // (a tune in every palette's song, so the lead is measured)
        const song = pal ? songWith(style, { ...job, sHook: arg('hook', lib.hooks.find(h => h.strategy == 'cell').id), sForm: 'quick' }, from).song : Q.generate(style, {}, seeded(from + k));
        const m = measure(song), why = [];
        m.verse > m.chorus - 1 && why.push('chorus under 1 dB over the verse');
        m.v.sections.some(x => x.name == 'break') && m.brk > m.chorus - 2 && why.push('break under 2 dB below the chorus');
        m.final < m.chorus - .3 && why.push('last chorus quieter');
        m.peak >= .99 && why.push('peak');
        m.brilliance > -35 && why.push('bright');
        bad += why.length, all.push(m.all);
        console.log(`${style} ${pal ? job.palette : from + k} ${song.edit.palette}: song ${m.all.toFixed(1)} dB, peak ${m.peak.toFixed(2)}, verse ${m.verse.toFixed(1)}, chorus ${m.chorus.toFixed(1)}, break ${m.brk.toFixed(1)}, last ${m.final.toFixed(1)}, brilliance ${m.brilliance.toFixed(1)}${why.length ? '  <-- ' + why.join(', ') : ''}`);
        if (pal || process.argv.includes('--stems'))
            console.log('   ' + Object.entries(stems(song, m)).map(([n, x]) => `${n} ${x.toFixed(1)}`).join('  '));
        if (wav)
            fs.mkdirSync(wav, { recursive: true }), fs.writeFileSync(path.join(wav, `${style}-${pal ? job.palette.replace(/\W+/g, '-') : from + k}.wav`), Buffer.from(wavBytes(m.ch, Q.musicRate)));
    });
    console.log(`${style}: ${jobs.length} songs, spread ${(Math.max(...all) - Math.min(...all)).toFixed(1)} dB (3 wanted), ${bad} misses`);
    process.exitCode = bad ? 1 : 0;
}
