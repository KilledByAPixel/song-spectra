'use strict';

// overnight 10, Q2 (the user: "the more voices we have, the more there's a chance that things are
// going to go wrong"): at most 9 parts sound in a song, and at most 4 melodic lines in a bar: bass, lead,
// chords, and one more (arp or second voice); in the last chorus, the fullest place of a song, one more still
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const A = loadAll(['generate', 'instrumentType', 'musicStyles', 'arrangeLast']);

// per section: the melodic parts sounding, and in each bar the melodic parts sounding there; per song: every part sounding
// (read by the bar: one part handing over to another half way through a section is one line)
function voices(song)
{
    // (steps in a bar; a song that sets none plays the player's 4 beats of 4 steps, songValidate in validate.js: Techno sets neither)
    const used = new Set, bars = [], bs = (song.beatsPerBar || 4)*(song.stepsPerBeat || 4);
    for (const s of song.sections)
    {
        const at = [...Array(s.bars)].map(() => new Set);
        for (const e of s.patterns)
        {
            const [q, from = 0, to] = Array.isArray(e) ? e : [e], p = song.patterns[q], inst = p && song.instruments[p.inst];
            if (!p || !p.notes || !p.notes.length || !inst || inst.type == 'none')
                continue;
            // (a pumping song's pad, studio-pump.js, holds only notes its chords play: tests/pump27.test.js. It is no line of its own)
            const id = p.inst == 10 ? 6 : p.inst, t = A.instrumentType(inst.type), end = to ?? from + p.bars;
            used.add(id);
            if (t && t.drum)
                continue;
            // (each bar a note sounds in, from its start to its end, as the pattern repeats through its entry)
            for (let o = from; o < end; o += p.bars)
                for (const x of p.notes)
                {
                    const a = o*bs + x[0], z = Math.min(end*bs, a + Math.max(1, x[2] || 1));
                    for (let b = Math.floor(a/bs); b*bs < z && b < s.bars; ++b)
                        at[b].add(id);
                }
        }
        bars.push(at);
    }
    return { used, bars };
}

// what a song breaks of the cap
const lastPeak = trace => trace.map(t => !!t.peak).lastIndexOf(true);
function overCap(song, trace)
{
    const bad = [], { used, bars } = voices(song), last = lastPeak(trace);
    used.size > 9 && bad.push(`${used.size} parts`);
    bars.forEach((list, i) =>
    {
        const most = Math.max(0, ...list.map(b => b.size));
        most > (i == last ? 5 : 4) && bad.push(`section ${i}: ${most} lines in a bar`);
    });
    return bad;
}

for (const style of Object.keys(A.musicStyles))
    test(`${style}: at most 9 parts a song, at most 4 melodic lines in any bar, 5 in the last chorus`, () =>
    {
        const bad = [];
        for (let seed = 1; seed <= 40; ++seed)
            bad.push(...overCap(A.generate(style, {}, seeded(seed)), A.arrangeLast()).map(m => `${seed} ${m}`));
        assert.deepStrictEqual(bad.slice(0, 8), [], bad.length + ' over');
    });

// (a check that never fails is no check: a second voice copied into a free slot of a bar that has four is seen)
test('the per-bar check sees one line too many in a bar', () =>
{
    // (the first House song with four lines in a bar before its last chorus, and a free slot)
    const full = [...Array(40).keys()].map(k => k + 1).find(seed => { const s = A.generate('house', {}, seeded(seed)); return s.instruments.some(i => i.type == 'none') && s.sections.some((x, i) => voices(s).bars[i].some(b => b.size == 4) && i != lastPeak(A.arrangeLast())); });
    const song = A.generate('house', {}, seeded(full)), free = song.instruments.findIndex(i => i.type == 'none');
    assert.deepStrictEqual(overCap(song, A.arrangeLast()), []);
    const at = song.sections.findIndex((s, i) => voices(song).bars[i].some(b => b.size == 4) && i != lastPeak(A.arrangeLast()));
    const entry = song.sections[at].patterns.find(([p]) => song.patterns[p].inst == 6 && song.patterns[p].notes.length);
    assert.ok(free >= 0 && entry, 'a free slot and a chords pattern');
    song.instruments[free] = { ...song.instruments[6] };
    song.patterns.push({ ...song.patterns[entry[0]], inst: free });
    song.sections[at].patterns.push([song.patterns.length - 1, ...entry.slice(1)]);
    assert.ok(overCap(song, A.arrangeLast()).some(m => /lines in a bar/.test(m)));
});

// (the cap may not hang a part on another part's draw: a new set of chords or drums moves no other part)
const R = loadAll(['generate', 'reroll', 'musicStyleNamed']);
test('techno: a chords or drums reroll moves no other part in or out of a section under the cap', () =>
{
    const st = R.musicStyleNamed('techno'), bad = [];
    const sets = (song, keep) => song.sections.map(s => [...new Set(s.patterns.map(e => { const p = song.patterns[Array.isArray(e) ? e[0] : e]; return p && p.notes.length ? p.inst : -1; }))]
        .filter(keep).sort((a, b) => a - b).join()).join('|');
    for (const part of ['chords', 'drums'])
    {
        const own = new Set(st.partInstruments[part] || []), keep = i => i >= 0 && !own.has(i);
        for (let seed = 1; seed <= 30; ++seed)
        {
            const a = R.generate('techno', {}, seeded(seed)), b = R.reroll(a, part, seeded(seed + 1000));
            sets(a, keep) == sets(b, keep) || bad.push(`${part} reroll, seed ${seed}`);
        }
    }
    assert.deepStrictEqual(bad, []);
});

// (the wrap-up after overnight 10: a part named in voices.counted that the cap took out still counted, so a Techno
// song past 9 parts never fell under 9 and generate() hung; run in a child so a hang fails here, not the suite)
test('techno: the cap always finishes (40 seeds, each generate under its time limit)', () =>
{
    const { spawnSync } = require('node:child_process');
    const code = `const { loadAll, seeded } = require(${JSON.stringify(require.resolve('./load.js'))});
        const { generate } = loadAll(['generate']);
        for (let seed = 1; seed <= 40; ++seed) generate('techno', {}, seeded(seed));
        console.log('done');`;
    const r = spawnSync(process.execPath, ['-e', code], { timeout: 90000, encoding: 'utf8' });
    assert.equal((r.stdout || '').trim(), 'done', r.error ? 'timed out: the cap loop never ended' : r.stderr);
});
