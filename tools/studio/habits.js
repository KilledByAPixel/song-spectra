'use strict';
// Run 17: what a style's songs all do alike in their shape.  node tools/studio/habits.js [STYLES] [--from 60001] [--count 100] [--list]
// the ending's kind, last choruses that open bare, what tune a break sings, an arp that changes octave under a chord that
// stays, and break bars where next to nothing sounds. --list: the seeds of each
const { P, seeded } = require('./studio-check.js'), arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const from = +arg('from', 60001), count = +arg('count', 100), named = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2].split(',') : Object.keys(P.studioLibrary);
const mod = (a, n) => ((a%n) + n)%n, list = process.argv.includes('--list');

// (places counted in bars, lengths by stepAt: a ritard moves and stretches the samples. To a hundredth of a step: samples are whole, and a length read back a hair short)
// a song's sections with their notes by slot: at (step in the section), len (steps), p (pitch)
function read(song)
{
    const v = P.songValidate(song), l = P.songLayout(v);
    return l.sections.map((s, k) =>
    {
        const first = l.sections.slice(0, k).reduce((n, x) => n + v.sections[x.section].bars*16, 0), notes = l.notes.filter(n => n.position == k), sec = v.sections[s.section];
        return { sec, name: sec.name, bars: sec.bars, of: inst => notes.filter(n => n.inst == inst).map(n => ({ at: n.step - first, len: Math.round((l.stepAt(n.time + n.length) - l.stepAt(n.time))*100)/100, p: Math.round(n.pitch) })).sort((a, b) => a.at - b.at) };
    });
}
// the ending by its notes: what is struck, and for how long
function endingOf(s)
{
    const kicks = s.of(0).length, chords = s.of(6), held = Math.max(0, ...chords.map(x => x.len)), at = Math.max(0, ...chords.map(x => x.at));
    return s.bars == 4 && s.sec.gain[1] < .2 ? 'fade' : held && held < 6 ? 'stab' : kicks > 2 || s.of(1).length + s.of(2).length ? 'beat' : at >= 32 ? 'run' : at ? 'rolled' : 'hold';
}
const isPeak = s => /^(chorus|drop)$/.test(s.name);
// the tune over bars from..to, as places and pitches
const tune = (s, a, b) => s.of(5).filter(x => x.at >= a*16 && x.at < b*16).map(x => x.at - a*16 + ':' + x.p);

function habits(song)
{
    const all = read(song), end = all[all.length - 1], peaks = all.filter(isPeak), last = peaks[peaks.length - 1], at = all.indexOf(last), out = { ending: endingOf(end), breaks: [], drops: [], empty: [] };
    out.bare = at > 0 && isPeak(all[at - 1]) && last.bars >= 4 && [0, 4].every(i => last.of(i).every(x => x.at >= 32)) && last.of(5).length + last.of(6).length > 0;
    for (const s of all.filter(s => s.name == 'break'))
    {
        const chorus = peaks[0], open = new Set(tune(chorus, 0, 2)), said = [...Array(s.bars).keys()].filter(b => b%2 == 0).map(b => tune(s, b, b + 2)).filter(x => x.length);
        said.length && out.breaks.push(said.every(x => x.filter(y => open.has(y)).length >= x.length*.7) ? 'opening' : 'other');
        for (let b = 0; b < s.bars; ++b)
        {
            const on = new Set;
            for (const i of [5, 6, 7, 9]) for (const x of s.of(i)) for (let k = 0; k < x.len; ++k) Math.floor((x.at + k)/16) == b && on.add(Math.floor(x.at + k));
            on.size < 4 && out.empty.push(b + 1);
        }
    }
    all.forEach((s, k) =>
    {
        const arp = s.of(7), of = b => new Map(arp.filter(x => x.at >= b*16 && x.at < b*16 + 16).map(x => [x.at%16, x.p]));
        for (let b = 1; b < s.bars; ++b)
            if (s.sec.chords[b] == s.sec.chords[b - 1] && s.sec.qualities[b] == s.sec.qualities[b - 1])
            {
                const x = of(b - 1), y = of(b), same = [...x].filter(([at, p]) => y.has(at) && mod(p - y.get(at), 12) == 0);
                same.length >= 3 && same.filter(([at, p]) => p != y.get(at)).length > same.length/2 && out.drops.push(k + ':' + b);
            }
    });
    return out;
}
module.exports = { read, endingOf, habits };

if (require.main == module)
    for (const style of named)
    {
        const ends = {}, bare = [], opening = [], other = [], drops = [], empty = []; let sung = 0;
        for (let seed = from; seed < from + count; ++seed)
        {
            const h = habits(P.generate(style, {}, seeded(seed))), brk = P.arrangeLast().studio.breakdown;
            (ends[h.ending] ||= []).push(seed), h.bare && bare.push(seed), h.breaks.length && ++sung, h.breaks.length && (h.breaks.includes('other') ? other : opening).push(seed + ' ' + brk);
            h.drops.length && drops.push(seed + ' ' + h.drops.join()), h.empty.length && empty.push(seed + ' ' + brk + ' ' + h.empty.join());
        }
        console.log(`${style.padEnd(10)} endings ${Object.entries(ends).map(([k, x]) => k + ' ' + x.length).join(', ')} | bare last chorus ${bare.length} | a break sings in ${sung}: the hook's opening only ${opening.length}, something else ${other.length} | arp octave under one chord ${drops.length} | breaks with a near-empty bar ${empty.length}`);
        list && console.log(JSON.stringify({ ends, bare, other, drops, empty }));
    }
