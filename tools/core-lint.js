'use strict';

// Overnight 8: checks the song cores of one file against docs/reference/core-format.md, the same
// rules as tests/cores.test.js, so an author can check their own bank while others are still writing.
//   node tools/core-lint.js src/generator/library/cores-adventure-c.js
// Twins are looked for against every core of the style in every file. Bank-wide rhythm share is
// reported for the file and for the whole style. Exit code 1 if anything fails.
const fs = require('fs'), path = require('path');
const { loadAll } = require('../tests/load.js');
const file = process.argv[2];
if (!file)
    return void console.log('node tools/core-lint.js FILE');
const P = loadAll(['libraryCores', 'musicStyles', 'musicScales', 'arrangeChord', 'proofRead']);
// the file's own cores: evaluated alone
const own = new Function('var libraryCores = [];\n' + fs.readFileSync(path.resolve(file), 'utf8') + '\nreturn libraryCores;')();
const ids = new Set(own.map(c => c.id)), all = P.libraryCores.filter(c => !ids.has(c.id)).concat(own).filter(c => c.status != 'rejected');
const parent = { minorPentatonic: 'minor', majorPentatonic: 'major' };
const barOf = c => c.meter == 3 ? 12 : 16, halves = c => c.role == 'bridge' ? [c] : [c.verse, c.chorus];
function rests(half, bar)
{
    const total = bar*half.chords.length, on = new Array(total).fill(false), runs = [];
    for (const [s, , len] of half.tune)
        for (let k = s; k < Math.min(total, s + len); ++k)
            on[k] = true;
    for (let k = 0; k < total; ++k)
        if (!on[k])
        {
            let e = k;
            while (e < total && !on[e])
                ++e;
            runs.push([k, e - k]), k = e;
        }
    return { runs, share: runs.reduce((s, r) => s + r[1], 0)/total };
}
const barRhythms = (half, bar) => half.chords.map((x, b) => half.tune.filter(n => n[0] >= b*bar && n[0] < (b + 1)*bar).map(n => n[2]).join('-') || 'rest');
const stepShare = tune => { const d = tune.slice(1).map((n, k) => Math.abs(n[1] - tune[k][1])).filter(x => x > 0); return d.length ? d.filter(x => x <= 2).length/d.length : 0; };
const chordsOf = (half, bar, scale) => half.chords.flatMap((x, b) => Array.isArray(x) ? [[b*bar, P.arrangeChord(x[0], scale)], [b*bar + bar/2, P.arrangeChord(x[1], scale)]] : [[b*bar, P.arrangeChord(x, scale)]]);
function proof(half, bar, mode)
{
    const scale = P.musicScales[mode], segs = chordsOf(half, bar, scale), steps = bar*half.chords.length;
    const at = step => segs.filter(s => s[0] <= step).pop()[1];
    const notes = half.tune.map(([step, pitch, len]) => ({ part: 'lead', step, len, pitch, ring: 0 }));
    segs.forEach(([step, ch], k) => ch.tones.forEach(t => notes.push({ part: 'p6', step, len: (k + 1 < segs.length ? segs[k + 1][0] : steps) - step, pitch: ch.root - 24 + ((t - ch.root + 12) % 12), ring: 0 })));
    return P.proofRead(notes, steps, s => at(s).tones);
}
const grams = c => { const t = [...c.verse.tune, ...c.chorus.tune], tok = t.slice(1).map((n, k) => (n[1] - t[k][1]) + ':' + t[k][2]); return new Set(tok.slice(3).map((x, k) => tok.slice(k, k + 4).join(' '))); };
const similar = (a, b) => { let n = 0; for (const g of a) b.has(g) && ++n; return n/(a.size + b.size - n || 1); };

let fails = 0;
const say = (c, ok, what) => ok || (++fails, console.log('FAIL', c.id, what));
for (const c of own.filter(c => c.status != 'rejected'))
{
    const st = P.musicStyles[c.style], bar = barOf(c);
    if (!st)
    {
        say(c, false, 'unknown style ' + c.style);
        continue;
    }
    say(c, st.scales.map(s => parent[s] || s).includes(c.mode) && (st.beats || [4]).includes(c.meter), `not reachable: ${c.mode} ${c.meter}/4 (style draws ${st.scales} in ${st.beats || [4]})`);
    try
    {
        for (const h of halves(c))
        {
            const r = rests(h, bar), name = h == c.chorus ? 'chorus' : h == c.verse ? 'verse' : 'bridge';
            say(c, r.share >= .1, `${name} rest ${(100*r.share).toFixed(0)}% (need 10%)`);
            for (let p = 0; p < h.chords.length; p += 4)
                say(c, r.runs.some(([s, n]) => n >= 2 && s >= p*bar && s < (p + 4)*bar), `${name} bars ${p + 1}-${p + 4} never rest an eighth`);
            const pr = proof(h, bar, c.mode).share;
            say(c, pr.held == 0 && pr.clash <= .051, `${name} held clash ${(100*pr.held).toFixed(1)}%, clash ${(100*pr.clash).toFixed(1)}% (need 0 and 5.1%)`);
            for (const [s, p, len] of h.tune)
                say(c, s >= 0 && len > 0 && s + len <= bar*h.chords.length, `${name} note at ${s} runs outside the half`);
            h.tune.slice(1).forEach((n, k) => say(c, n[0] >= h.tune[k][0] + h.tune[k][2], `${name} note at ${n[0]} overlaps the one before`));
        }
        say(c, new Set(halves(c).flatMap(h => barRhythms(h, bar))).size >= 2, 'one bar rhythm only');
        if (c.role != 'bridge')
        {
            const top = h => Math.max(...h.tune.map(n => n[1]));
            say(c, top(c.chorus) > top(c.verse), `chorus top ${top(c.chorus)} not above verse top ${top(c.verse)}`);
            const ss = stepShare(c.verse.tune.concat(c.chorus.tune));
            say(c, ss >= .55 && ss <= .85, `stepShare ${ss.toFixed(2)} (need .55-.85)`);
            const perBar = (c.verse.tune.length + c.chorus.tune.length)/(c.verse.chords.length + c.chorus.chords.length);
            say(c, perBar >= 2.5 && perBar <= 7, `${perBar.toFixed(1)} notes a bar (need 2.5-7)`);
            const last = [].concat(c.chorus.chords[c.chorus.chords.length - 1]).pop();
            say(c, P.arrangeChord(last, P.musicScales[c.mode]).degree == 0, 'chorus ends on ' + last);
            for (const o of all.filter(o => o != c && o.style == c.style && o.role != 'bridge'))
            {
                say(c, JSON.stringify([c.verse.chords, c.chorus.chords]) != JSON.stringify([o.verse.chords, o.chorus.chords]), 'same chords as ' + o.id);
                const s = similar(grams(c), grams(o));
                say(c, s <= .044, `tune too close to ${o.id} (${s.toFixed(3)}, limit .044)`);
            }
        }
    }
    catch (e)
    {
        say(c, false, 'error: ' + e.message);
    }
}
// rhythm share, this file and the whole style
for (const [label, list] of [['this file', own], ['whole style', all.filter(c => own[0] && c.style == own[0].style)]])
{
    const b = {};
    list.filter(c => c.status != 'rejected').forEach(c => halves(c).flatMap(h => barRhythms(h, barOf(c))).forEach(r => b[r] = (b[r] || 0) + 1));
    const n = Object.values(b).reduce((s, x) => s + x, 0), top = Object.entries(b).sort((x, y) => y[1] - x[1]).slice(0, 3);
    console.log(label + ': top bar rhythms', top.map(([r, k]) => `${r} ${(100*k/n).toFixed(0)}%`).join(', '), '(limit 35%)');
    label == 'whole style' && top[0] && top[0][1]/n > .35 && (++fails, console.log('FAIL bank: ' + top[0][0] + ' over 35%'));
}
console.log(fails ? fails + ' failures' : 'all pass', '|', own.length, 'entries in', file);
process.exitCode = fails ? 1 : 0;
