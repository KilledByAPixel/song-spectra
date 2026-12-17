'use strict';
// Overnight 8, task 3: variation inside a core. Two songs that share a core sing it recognisably (the contour
// of their first sung verse correlates .6 or more) but not as a copy (under 70% of its notes the same, in step
// and pitch class from the key), the medians of 40 pairs a style. Read on Overnight 7's code first: a copy.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'musicBuild', 'musicStyleOf', 'musicClone', 'songValidate', 'songLayout', 'arrangeLast', 'libraryCores']);
const med = a => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
const parent = { minorPentatonic: 'minor', majorPentatonic: 'major' };

// a song forced to a core; its first sung verse (else chorus) as [step from the section, pitch from the key]
function sung(style, seed, id, op)
{
    const first = P.generate(style, {}, seeded(seed)), draws = P.musicClone(first.edit.draws);
    draws.coreForce = id;
    const song = P.songValidate(P.musicBuild(P.musicStyleOf(first), draws, P.musicClone(first.edit.pinned))), trace = P.arrangeLast();
    const l = P.songLayout(song), si = trace.findIndex(s => s.op == op);
    const at = l.sections.find(x => x.section == si);
    if (si < 0 || !at)
        return null;
    const end = at.start + song.sections[si].bars*l.barSteps*l.stepSamples;
    return l.notes.filter(n => n.inst == 5 && n.time >= at.start && n.time < end)
        .map(n => [Math.round((n.time - at.start)/l.stepSamples), n.pitch - song.key, Math.max(1, Math.round(n.length/l.stepSamples))]);
}
// the pitch at every step (held through rests), and the share of one's notes the other has at the same step and pitch class
function contour(notes, steps) { const out = []; let k = 0, p = notes.length ? notes[0][1] : 0; for (let s = 0; s < steps; ++s) { while (k < notes.length && notes[k][0] <= s) p = notes[k++][1]; out.push(p); } return out; }
function corr(a, b) { const n = a.length, ma = a.reduce((s, x) => s + x, 0)/n, mb = b.reduce((s, x) => s + x, 0)/n; let ab = 0, aa = 0, bb = 0; for (let i = 0; i < n; ++i) ab += (a[i] - ma)*(b[i] - mb), aa += (a[i] - ma)**2, bb += (b[i] - mb)**2; return aa && bb ? ab/Math.sqrt(aa*bb) : (aa == bb ? 1 : 0); }
const same = (a, b) => { const set = new Set(b.map(x => x[0] + ':' + (((x[1] % 12) + 12) % 12))); return a.length ? a.filter(x => set.has(x[0] + ':' + (((x[1] % 12) + 12) % 12))).length/a.length : 1; };

function pairs(style)
{
    // seeds whose songs share a mode and a meter, paired in order; each pair forced to a core of that mode and meter
    const seen = {}, out = [];
    for (let seed = 3001; out.length < 40 && seed < 3600; ++seed)
    {
        const d = P.generate(style, {}, seeded(seed)).edit.draws, key = (parent[d.scale] || d.scale) + d.beats;
        const pool = P.libraryCores.filter(c => c.style == style && c.role != 'bridge' && c.status != 'rejected' && c.mode == (parent[d.scale] || d.scale) && c.meter == d.beats);
        if (!pool.length)
            continue;
        if (seen[key])
            out.push([seen[key], seed, pool[out.length % pool.length].id]), delete seen[key];
        else
            seen[key] = seed;
    }
    return out;
}

for (const style of ['synthwave', 'lofi', 'dnb', 'house', 'jazzhop'])
    test(`${style}: two songs that share a core sing it recognisably, not as a copy (40 pairs)`, () =>
    {
        const c = [], s = [];
        for (const [a, b, id] of pairs(style))
        {
            for (const op of ['state', 'lift'])
            {
                const x = sung(style, a, id, op), y = sung(style, b, id, op);
                if (!x || !y || x.length < 6 || y.length < 6)
                    continue;
                const steps = Math.max(...x.map(n => n[0] + n[2]), ...y.map(n => n[0] + n[2]));
                c.push(corr(contour(x, steps), contour(y, steps))), s.push((same(x, y) + same(y, x))/2);
                break;
            }
        }
        assert.ok(c.length >= 30, `${style}: only ${c.length} pairs sang`);
        const mc = med(c), ms = med(s);
        console.log(`${style}: ${c.length} pairs, contour ${mc.toFixed(2)}, same notes ${(100*ms).toFixed(0)}%`);
        assert.ok(mc >= .6, `${style}: contour correlation ${mc.toFixed(2)}`);
        assert.ok(ms < .7, `${style}: ${(100*ms).toFixed(0)}% of the notes the same`);
    });

// (the morning after: Lo-fi's verses are ten bars in many songs, and there the core went unsung, the theme's operations
// on its cells instead; its chords are the core's eight and the last two again, so the tune can be too)
test('a ten-bar verse sings its core: its first eight bars follow the core\'s verse (contour .6 or more, the median of 20), its last two are sung', () =>
{
    const c = [];
    let tagged = 0;
    for (let seed = 3001; c.length < 20 && seed < 3800; ++seed)
    {
        const first = P.generate('lofi', {}, seeded(seed)), d = first.edit.draws, mode = parent[d.scale] || d.scale;
        const pool = P.libraryCores.filter(x => x.style == 'lofi' && x.role != 'bridge' && x.status != 'rejected' && x.mode == mode && x.meter == d.beats);
        if (!pool.length)
            continue;
        const core = pool[seed % pool.length], draws = P.musicClone(d);
        draws.coreForce = core.id;
        const song = P.songValidate(P.musicBuild(P.musicStyleOf(first), draws, P.musicClone(first.edit.pinned))), trace = P.arrangeLast();
        const si = trace.findIndex(s => s.op == 'state');
        if (si < 0 || song.sections[si].bars != 10)
            continue;
        const l = P.songLayout(song), at = l.sections.find(x => x.section == si), bar = l.barSteps;
        const notes = l.notes.filter(n => n.inst == 5 && n.time >= at.start && n.time < at.start + 10*bar*l.stepSamples)
            .map(n => [Math.round((n.time - at.start)/l.stepSamples), n.pitch - song.key, Math.max(1, Math.round(n.length/l.stepSamples))]);
        const head = notes.filter(n => n[0] < 8*bar), written = core.verse.tune.map(x => [x[0], x[1], x[2]]);
        if (head.length < 6)
            continue;
        c.push(corr(contour(head, 8*bar), contour(written, 8*bar)));
        notes.some(n => n[0] >= 8*bar) && ++tagged;
    }
    assert.ok(c.length >= 20, `only ${c.length} ten-bar verses sang`);
    const mc = med(c);
    console.log(`lofi ten-bar verses: ${c.length}, contour against the core ${mc.toFixed(2)}, ${tagged} sing their last two bars`);
    assert.ok(mc >= .6, `contour against the core ${mc.toFixed(2)}`);
    assert.ok(tagged >= .9*c.length, `${tagged} of ${c.length} sing their last two bars`);
});

// (the critics of round 1: a recap sang the core's verse cells, never its chorus; and a 16-bar chorus sang its 8 bars
// twice, note for note, where the octave lift had no room)
function sections(style, seed, mode, n)
{
    const first = P.generate(style, {}, seeded(seed)), d = first.edit.draws, m = parent[d.scale] || d.scale;
    const pool = P.libraryCores.filter(x => x.style == style && x.role != 'bridge' && x.status != 'rejected' && x.mode == m && x.meter == d.beats);
    if (!pool.length)
        return null;
    const core = pool[seed % pool.length], draws = P.musicClone(d);
    draws.coreForce = core.id;
    const song = P.songValidate(P.musicBuild(P.musicStyleOf(first), draws, P.musicClone(first.edit.pinned))), trace = P.arrangeLast(), l = P.songLayout(song);
    return { core, list: l.sections.map(at => ({ t: trace[at.section], bars: song.sections[at.section].bars, bar: l.barSteps,
        notes: l.notes.filter(x => x.inst == 5 && x.time >= at.start && x.time < at.end).map(x => [Math.round((x.time - at.start)/l.stepSamples), x.pitch - song.key, Math.max(1, Math.round(x.length/l.stepSamples))]) })) };
}

test('a recap sings its core\'s chorus: contour .6 or more against the written chorus, the median of 24 songs', () =>
{
    const c = [];
    for (const style of ['synthwave', 'dnb', 'lofi', 'house', 'jazzhop'])
        for (let seed = 3101, got = 0; got < 8 && seed < 3400; ++seed)
        {
            const s = sections(style, seed);
            const r = s && s.list.find(x => x.t && x.t.op == 'recap' && x.notes.length >= 6);
            if (!r)
                continue;
            const head = r.notes.filter(n => n[0] < 8*r.bar), written = s.core.chorus.tune.map(x => [x[0], x[1], x[2]]);
            head.length >= 6 && (c.push(corr(contour(head, 8*r.bar), contour(written, 8*r.bar))), ++got);
        }
    assert.ok(c.length >= 20, `only ${c.length} recaps`);
    const mc = med(c);
    console.log(`recaps: ${c.length}, contour against the core's chorus ${mc.toFixed(2)}`);
    assert.ok(mc >= .6, `recap contour against the core's chorus ${mc.toFixed(2)}`);
});

test('a core section of 16 bars does not sing its 8 bars twice note for note: under 85% the same (median), contour .6 or more', () =>
{
    const c = [], s = [];
    for (const style of ['dnb', 'synthwave', 'lofi', 'house', 'jazzhop'])
        for (let seed = 3101; seed < 3300 && c.length < 40; ++seed)
        {
            const x = sections(style, seed);
            for (const sec of x ? x.list : [])
            {
                if (sec.bars != 16 || !sec.t || !['state', 'lift', 'recap'].includes(sec.t.op))
                    continue;
                const a = sec.notes.filter(n => n[0] < 8*sec.bar), b = sec.notes.filter(n => n[0] >= 8*sec.bar).map(n => [n[0] - 8*sec.bar, n[1], n[2]]);
                if (a.length < 6 || b.length < 6)
                    continue;
                const lifted = Math.round((b.reduce((q, n) => q + n[1], 0)/b.length - a.reduce((q, n) => q + n[1], 0)/a.length)/12) != 0;
                if (lifted)
                    continue; // (lifted an octave: already not the same)
                c.push(corr(contour(a, 8*sec.bar), contour(b, 8*sec.bar))), s.push((same(a, b) + same(b, a))/2);
            }
        }
    assert.ok(c.length >= 20, `only ${c.length} unlifted 16-bar core sections`);
    const mc = med(c), ms = med(s);
    console.log(`16-bar core sections: ${c.length}, second 8 against the first: contour ${mc.toFixed(2)}, same ${(100*ms).toFixed(0)}%`);
    assert.ok(mc >= .6, `contour ${mc.toFixed(2)}`);
    assert.ok(ms < .85, `${(100*ms).toFixed(0)}% the same`);
});

// (round 2's critic heard a core note moved early, fitted to the chord it started in, ring a beat into a reharmonised
// chord a semitone off it: Overnight 7's code had 13 such notes in 188, tonight's 115 in 349)
test('a sung core note that rings a beat or more into the next chord is no semitone off it (under 5% of such notes)', () =>
{
    const m12 = x => ((x % 12) + 12) % 12;
    let bad = 0, n = 0;
    for (const style of ['lofi', 'synthwave', 'dnb', 'house', 'jazzhop'])
        for (let seed = 3101; seed < 3131; ++seed)
        {
            const first = P.generate(style, {}, seeded(seed)), d = first.edit.draws, mode = parent[d.scale] || d.scale;
            const pool = P.libraryCores.filter(x => x.style == style && x.role != 'bridge' && x.status != 'rejected' && x.mode == mode && x.meter == d.beats);
            if (!pool.length)
                continue;
            const draws = P.musicClone(d);
            draws.coreForce = pool[seed % pool.length].id;
            const song = P.songValidate(P.musicBuild(P.musicStyleOf(first), draws, P.musicClone(first.edit.pinned))), tr = P.arrangeLast(), l = P.songLayout(song), ss = l.stepSamples;
            for (const sec of l.sections)
            {
                const t = tr[sec.section];
                if (!t || !t.events)
                    continue;
                const from = Math.round(sec.start/ss), key = song.key + (song.sections[sec.section].key || 0);
                for (const x of l.notes.filter(x => x.inst == 5 && x.time >= sec.start && x.time < sec.end))
                {
                    const s = Math.round(x.time/ss) - from, len = Math.round(x.length/ss), pc = m12(x.pitch);
                    const change = t.events.find(e => e.at > s && e.at < s + len && s + len - e.at >= 4);
                    if (!change)
                        continue;
                    ++n;
                    const tones = (change.chord.pad || change.chord.tones).map(q => m12(q + key));
                    !tones.includes(pc) && tones.some(q => m12(pc - q) == 1 || m12(q - pc) == 1) && ++bad;
                }
            }
        }
    console.log(`notes ringing a beat into the next chord: ${n}, a semitone off it: ${bad}`);
    assert.ok(bad <= .05*n, `${bad} of ${n} a semitone off the chord they ring into`);
});

// (round 2's critics: in core songs the last chorus or drop was the first again, note for note)
test('a recap is not its first chorus again: under 85% of its first 8 bars\' notes the same (median of core songs)', () =>
{
    const s = [];
    for (const style of ['synthwave', 'dnb', 'lofi', 'house', 'jazzhop'])
        for (let seed = 3101; seed < 3200 && s.length < 40*(['synthwave', 'dnb', 'lofi', 'house', 'jazzhop'].indexOf(style) + 1)/5; ++seed)
        {
            const x = sections(style, seed);
            const lift = x && x.list.find(q => q.t && q.t.op == 'lift' && q.notes.length >= 6), recap = x && x.list.find(q => q.t && q.t.op == 'recap' && q.notes.length >= 6);
            if (!lift || !recap)
                continue;
            const a = lift.notes.filter(n => n[0] < 8*lift.bar), b = recap.notes.filter(n => n[0] < 8*recap.bar);
            if (a.length < 6 || b.length < 6)
                continue;
            const key = n => n[0] + ':' + (((n[1] % 12) + 12) % 12), sb = new Set(b.map(key)), sa = new Set(a.map(key));
            s.push((a.filter(n => sb.has(key(n))).length/a.length + b.filter(n => sa.has(key(n))).length/b.length)/2);
        }
    assert.ok(s.length >= 20, `only ${s.length} songs with a lift and a recap`);
    const ms = med(s);
    console.log(`recap against the first chorus: ${s.length} songs, ${(100*ms).toFixed(0)}% the same`);
    assert.ok(ms < .85, `${(100*ms).toFixed(0)}% the same`);
});

// (round 2's critics: a core whose verse and chorus together span more than the lead's register went down an octave,
// pair and all; the tune's floor then lifted the verse back alone, and the chorus sang under it)
test('a core song\'s first chorus sings above its stated verse: its top higher in 9 songs of 10 at least', () =>
{
    let n = 0, under = 0;
    for (const style of ['synthwave', 'dnb', 'lofi', 'house', 'jazzhop'])
        for (let seed = 3101; seed < 3141; ++seed)
        {
            const x = sections(style, seed);
            const verse = x && x.list.find(q => q.t && q.t.op == 'state' && q.notes.length >= 6), chorus = x && x.list.find(q => q.t && ['lift', 'recap'].includes(q.t.op) && q.notes.length >= 6);
            if (!verse || !chorus)
                continue;
            ++n, Math.max(...chorus.notes.map(q => q[1])) <= Math.max(...verse.notes.map(q => q[1])) && ++under;
        }
    console.log(`core songs: ${n}, first chorus no higher than the verse: ${under}`);
    assert.ok(n >= 100, `only ${n} songs`);
    assert.ok(under <= .1*n, `${under} of ${n} choruses no higher than their verse`);
});

// (the whole-diff review: a 16-bar recap or ornamented chorus sang its varied 8 bars twice, the same array, where the
// lift had no room; synthwave 8 of 13 such sections)
test('a 16-bar recap or ornamented chorus that is not lifted does not sing its 8 bars twice note for note (one in ten at most)', () =>
{
    let n = 0, copies = 0;
    for (const style of ['synthwave', 'dnb', 'lofi', 'house', 'jazzhop'])
        for (let seed = 3101; seed < 3400; ++seed)
        {
            const x = sections(style, seed);
            for (const sec of x ? x.list : [])
            {
                if (sec.bars != 16 || !sec.t || !['recap', 'liftOrn'].includes(sec.t.op))
                    continue;
                const a = sec.notes.filter(q => q[0] < 8*sec.bar), b = sec.notes.filter(q => q[0] >= 8*sec.bar).map(q => [q[0] - 8*sec.bar, q[1], q[2]]);
                if (a.length < 6 || b.length < 6 || Math.round((b.reduce((q, m) => q + m[1], 0)/b.length - a.reduce((q, m) => q + m[1], 0)/a.length)/12))
                    continue;
                ++n, same(a, b) == 1 && same(b, a) == 1 && ++copies;
            }
        }
    console.log(`unlifted 16-bar recaps and ornamented choruses: ${n}, sung twice note for note: ${copies}`);
    assert.ok(n >= 8, `only ${n} such sections`);
    assert.ok(copies <= .1*n, `${copies} of ${n} sing their 8 bars twice`);
});

// (the whole-diff review: a shuffle by sort with a random comparator is the engine's to order: Chrome and Firefox could
// make different songs of one seed. A song must not change when sort is another correct, stable algorithm)
test('a core song is the same whatever correct sort algorithm the engine has', () =>
{
    const native = Array.prototype.sort;
    const insertion = function (cmp = (a, b) => String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0)
    {
        for (let i = this.length - 2; i >= 0; --i) // (from the end: the comparator called in another order than V8's)
        {
            const v = this[i];
            let j = i;
            while (j + 1 < this.length && cmp(v, this[j + 1]) > 0)
                this[j] = this[j + 1], ++j;
            this[j] = v;
        }
        return this;
    };
    let diff = 0, n = 0;
    for (const style of ['synthwave', 'lofi', 'house', 'jazzhop'])
        for (let seed = 3101; seed < 3141; ++seed)
        {
            const make = () => { const s = P.generate(style, {}, seeded(seed)); return { tr: P.arrangeLast(), json: JSON.stringify(s) }; };
            const a = make();
            if (!a.tr.core)
                continue;
            Array.prototype.sort = insertion;
            let b;
            try { b = make(); } finally { Array.prototype.sort = native; }
            ++n, a.json != b.json && ++diff;
        }
    assert.ok(n >= 6, `only ${n} core songs`);
    assert.strictEqual(diff, 0, `${diff} of ${n} core songs change with the sort algorithm`);
});
