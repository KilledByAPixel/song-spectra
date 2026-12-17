'use strict';
// Overnight 8: the song cores (src/generator/library/cores-*.js), each checked against
// docs/reference/core-format.md: reachable, breathing, varied in rhythm, shaped, clean, no near-twins.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['libraryCores', 'musicStyles', 'musicScales', 'arrangeChord', 'proofRead', 'generate', 'arrangeLast']);

const kept = P.libraryCores.filter(c => c.status != 'rejected');
const parent = { minorPentatonic: 'minor', majorPentatonic: 'major' };
const barOf = c => c.meter == 3 ? 12 : 16;
const halves = c => c.role == 'bridge' ? [c] : [c.verse, c.chorus];

// steps no tune note sounds, as runs [start, length]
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
    return { total, runs, share: runs.reduce((s, r) => s + r[1], 0)/total };
}
const barRhythms = (half, bar) => half.chords.map((x, b) => half.tune.filter(n => n[0] >= b*bar && n[0] < (b + 1)*bar).map(n => n[2]).join('-') || 'rest');
const stepShare = tune => { const d = tune.slice(1).map((n, k) => Math.abs(n[1] - tune[k][1])).filter(x => x > 0); return d.length ? d.filter(x => x <= 2).length/d.length : 0; };
const chordsOf = (half, bar, scale) => half.chords.flatMap((x, b) => Array.isArray(x) ? [[b*bar, P.arrangeChord(x[0], scale)], [b*bar + bar/2, P.arrangeChord(x[1], scale)]] : [[b*bar, P.arrangeChord(x, scale)]]);

// the proofreader on the core alone: its tune over its chords, held as a pad an octave and more below
function proof(half, bar, mode)
{
    const scale = P.musicScales[mode], segs = chordsOf(half, bar, scale), steps = bar*half.chords.length;
    const at = step => segs.filter(s => s[0] <= step).pop()[1];
    const notes = half.tune.map(([step, pitch, len]) => ({ part: 'lead', step, len, pitch, ring: 0 }));
    segs.forEach(([step, ch], k) => ch.tones.forEach(t => notes.push({ part: 'p6', step, len: (k + 1 < segs.length ? segs[k + 1][0] : steps) - step, pitch: ch.root - 24 + ((t - ch.root + 12) % 12), ring: 0 })));
    return P.proofRead(notes, steps, s => at(s).tones);
}

test('every kept core and bridge is reachable: its style draws its mode (a pentatonic draw takes its parent) and its meter', () =>
{
    const dead = kept.filter(c =>
    {
        const st = P.musicStyles[c.style];
        return !st.scales.map(s => parent[s] || s).includes(c.mode) || !(st.beats || [4]).includes(c.meter);
    });
    assert.deepStrictEqual(dead.map(c => c.id + ' ' + c.mode + ' ' + c.meter + '/4'), []);
});

test('a pentatonic song can get a core: DnB in minor pentatonic, over 160 seeds', () =>
{
    let penta = 0, cored = 0;
    for (let seed = 1; seed <= 160; ++seed)
    {
        const s = P.generate('dnb', {}, seeded(seed));
        if (s.edit.draws.scale != 'minorPentatonic')
            continue;
        ++penta, P.arrangeLast().core && ++cored;
    }
    assert.ok(penta >= 20, 'pentatonic draws ' + penta);
    assert.ok(cored >= penta*.25, `cores in ${cored} of ${penta} pentatonic songs`);
});

test('every kept core and bridge breathes: 10% rest in each half, a rest of an eighth or more in every 4-bar phrase', () =>
{
    const bad = [];
    for (const c of kept)
        for (const h of halves(c))
        {
            const bar = barOf(c), r = rests(h, bar);
            r.share < .1 && bad.push(`${c.id} rest ${(100*r.share).toFixed(0)}%`);
            for (let p = 0; p < h.chords.length; p += 4)
                r.runs.some(([s, n]) => n >= 2 && s >= p*bar && s < (p + 4)*bar) || bad.push(`${c.id} phrase at bar ${p + 1} never rests`);
        }
    assert.deepStrictEqual(bad, []);
});

test('rhythm varies: each core has 2 or more bar rhythms, and no bar rhythm is over 35% of a style\'s bank', () =>
{
    const bad = [], bank = {};
    for (const c of kept)
    {
        const all = halves(c).flatMap(h => barRhythms(h, barOf(c)));
        new Set(all).size < 2 && bad.push(c.id + ' one rhythm');
        const b = bank[c.style] = bank[c.style] || {};
        all.forEach(r => b[r] = (b[r] || 0) + 1);
    }
    for (const [style, b] of Object.entries(bank))
    {
        const n = Object.values(b).reduce((s, x) => s + x, 0), [top, count] = Object.entries(b).sort((x, y) => y[1] - x[1])[0];
        count/n > .35 && bad.push(`${style}: ${top} is ${(100*count/n).toFixed(0)}%`);
    }
    assert.deepStrictEqual(bad, []);
});

test('shape: the chorus peaks above the verse, steps .55-.85, 2.5-7 notes a bar, the chorus ends on the tonic', () =>
{
    const bad = [];
    for (const c of kept.filter(c => c.role != 'bridge'))
    {
        const top = h => Math.max(...h.tune.map(n => n[1]));
        top(c.chorus) > top(c.verse) || bad.push(c.id + ' chorus not higher');
        const tune = [...c.verse.tune, ...c.chorus.tune], ss = stepShare(c.verse.tune.concat(c.chorus.tune));
        (ss < .55 || ss > .85) && bad.push(`${c.id} stepShare ${ss.toFixed(2)}`);
        const perBar = tune.length/(c.verse.chords.length + c.chorus.chords.length);
        (perBar < 2.5 || perBar > 7) && bad.push(`${c.id} ${perBar.toFixed(1)} notes a bar`);
        const last = [].concat(c.chorus.chords[c.chorus.chords.length - 1]).pop();
        P.arrangeChord(last, P.musicScales[c.mode]).degree == 0 || bad.push(`${c.id} ends on ${last}`);
    }
    assert.deepStrictEqual(bad, []);
});

test('clean: alone over its chords no core holds a clash, and its passing clashes stay under the corpus median (5.1%)', () =>
{
    const bad = [];
    for (const c of kept)
        for (const h of halves(c))
        {
            const r = proof(h, barOf(c), c.mode).share;
            (r.held > 0 || r.clash > .051) && bad.push(`${c.id} held ${(100*r.held).toFixed(1)}% clash ${(100*r.clash).toFixed(1)}%`);
        }
    assert.deepStrictEqual(bad, []);
});

// interval-and-rhythm 4-grams of a tune, and the share two tunes have in common (Jaccard)
const grams = c => { const t = [...c.verse.tune, ...c.chorus.tune], tok = t.slice(1).map((n, k) => (n[1] - t[k][1]) + ':' + t[k][2]); return new Set(tok.slice(3).map((x, k) => tok.slice(k, k + 4).join(' '))); };
const similar = (a, b) => { let n = 0; for (const g of a) b.has(g) && ++n; return n/(a.size + b.size - n || 1); };
// (the highest similarity between any two of Overnight 7's 64 cores, measured 2026-12-04 before any new core)
const twinBound = 0.044; // (adv-a01 and adv-a03: 0.0439)

test('no near-twins in a style: never both halves\' chords the same, tunes no closer than Overnight 7\'s closest pair', () =>
{
    const bad = [], cores = kept.filter(c => c.role != 'bridge'), g = new Map(cores.map(c => [c, grams(c)]));
    for (let i = 0; i < cores.length; ++i)
        for (let j = i + 1; j < cores.length; ++j)
        {
            const a = cores[i], b = cores[j];
            if (a.style != b.style)
                continue;
            JSON.stringify([a.verse.chords, a.chorus.chords]) == JSON.stringify([b.verse.chords, b.chorus.chords]) && bad.push(`${a.id} ${b.id} same chords`);
            const s = similar(g.get(a), g.get(b));
            s > twinBound && bad.push(`${a.id} ${b.id} tunes ${s.toFixed(3)}`);
        }
    assert.deepStrictEqual(bad, []);
});
