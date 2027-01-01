'use strict';
// Overnight 16: the hook floor and shape rules, read off a song's layout.
// A FLOOR against known faults, never evidence that a hook is good: on Overnight 15's rejected songs the
// floor alone passed about half.
//   node tools/studio/hook-check.js DIR [first] [count]   pass rates of the player.js/generator.js in DIR
// read(song, {songValidate, songLayout}) -> one reading a chorus or drop
const fs = require('fs'), path = require('path'), { rulesOf } = require('./rules.js');

// rules: the style's row of tools/studio/rules.js (none: Overnight 16's own numbers)
function readHooks(song, P, rules = rulesOf())
{
    const phrase = rules.phrase*16;
    const v = P.songValidate(JSON.parse(JSON.stringify(song))), l = P.songLayout(v), out = [];
    l.sections.forEach((s, k) =>
    {
        const sec = v.sections[s.section];
        if (!/chorus|drop/i.test(sec.name))
            return;
        const first = Math.round(s.start/l.stepSamples), N = sec.bars*l.barSteps;
        // (lengths as written, by stepAt: a ritard stretches the samples)
        const on = l.notes.filter(n => n.position == k && n.inst == 5)
            .map(n => ({ at: n.step - first, len: Math.max(1, Math.round(l.stepAt(n.time + n.length) - l.stepAt(n.time))), p: Math.round(n.pitch), v: n.vel })).sort((a, b) => a.at - b.at || b.p - a.p);
        const r = { section: k, bars: sec.bars, notes: on.length, npb: on.length/sec.bars, fails: [] };
        out.push(r);
        if (!on.length)
            return;
        // (a drop that comes back on its riff and sings from its third or fifth bar: part of a tune is no tune to judge; the song's other drops sing it whole)
        if (on[0].at >= N/4)
            return;
        const sound = new Set;
        on.forEach(n => { for (let i = 0; i < n.len; ++i) n.at + i < N && sound.add(n.at + i); });
        r.rest = 1 - sound.size/N;
        const b0 = Math.floor(on[0].at/16)*16, two = on.filter(n => n.at >= b0 && n.at < b0 + phrase);
        r.degrees = new Set(two.map(n => (n.p%12 + 12)%12)).size;
        const strong = on.filter(n => n.len >= 4 || n.v >= .8);
        r.grid = strong.length ? strong.filter(n => n.at%2 == 0).length/strong.length : 1;
        // floor
        r.npb < rules.npb[0] || r.npb > rules.npb[1] ? r.fails.push('density') : 0;
        r.rest < rules.rest && r.fails.push('rest');
        r.degrees > rules.degrees && r.fails.push('degrees');
        r.grid < .75 && r.fails.push('grid');
        r.floor = !r.fails.length;
        // shape: long against short in each 2-bar phrase with 3 notes or more
        for (let b = 0; b < N; b += phrase)
        {
            const ph = on.filter(n => n.at >= b && n.at < b + phrase), lens = ph.map(n => n.len);
            if (ph.length >= 3 && Math.max(...lens) < 3*Math.min(...lens)) { r.fails.push('even'); break; }
        }
        // shape: four equal notes, evenly spaced, one way by a step or a third
        for (let i = 0; i + 3 < on.length; ++i)
        {
            const q = on.slice(i, i + 4), gaps = [1, 2, 3].map(j => q[j].at - q[j - 1].at), d = [1, 2, 3].map(j => q[j].p - q[j - 1].p);
            if (gaps.every(g => g == gaps[0]) && (d.every(x => x > 0 && x <= 4) || d.every(x => x < 0 && x >= -4))) { r.fails.push('run'); break; }
        }
        // shape: the opening bar's cell (its notes and rhythm) comes back at least twice more in 8 bars
        const bar = b => on.filter(n => n.at >= b*16 && n.at < b*16 + 16).map(n => (n.at - b*16) + ':' + n.p).join(), b1 = Math.floor(on[0].at/16);
        const cell = bar(b1);
        let back = 0;
        for (let b = b1 + 1; b < Math.min(sec.bars, b1 + rules.window); ++b)
            bar(b) == cell && ++back;
        r.back = back;
        r.shape = !r.fails.some(f => f == 'even' || f == 'run');
    });
    return out;
}
module.exports = { readHooks };

if (require.main == module)
{
    const dir = path.resolve(process.argv[2] || ''), first = +(process.argv[3] || 151001), count = +(process.argv[4] || 40);
    if (!process.argv[2] || !['player.js', 'generator.js'].every(f => fs.existsSync(path.join(dir, f))))
        console.error('usage: node tools/studio/hook-check.js DIR [first] [count]   (DIR: a folder with a player.js and a generator.js)'), process.exit(1);
    const { seeded } = require('../../tests/load.js');
    const P = new Function(fs.readFileSync(dir + '/player.js', 'utf8') + '\n' + fs.readFileSync(dir + '/generator.js', 'utf8') + '\nreturn {generate, songValidate, songLayout};')();
    for (const style of ['synthwave', 'house', 'lofi'])
    {
        let floor = 0, shape = 0, cell = 0, n = 0;
        const why = {};
        for (let s = first; s < first + count; ++s)
        {
            const r = readHooks(P.generate(style, {}, seeded(s)), P).filter(x => x.notes);
            if (!r.length) continue;
            ++n;
            const f = r.every(x => x.floor), sh = f && r.every(x => x.shape), c = sh && r.every(x => x.back >= 2);
            floor += f, shape += sh, cell += c;
            for (const w of new Set(r.flatMap(x => x.fails))) why[w] = (why[w] || 0) + 1;
        }
        console.log(style.padEnd(10), `floor ${floor}/${n}  floor+shape ${shape}/${n}  +cell returns ${cell}/${n}  fails`, JSON.stringify(why));
    }
}
