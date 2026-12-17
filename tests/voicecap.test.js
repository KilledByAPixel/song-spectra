'use strict';

// overnight 10, Q2 (the user: "the more voices we have, the more there's a chance that things are
// going to go wrong"): at most 9 parts sound in a song (the Techno lead's stereo twin is one), and
// at most 4 melodic lines sound in a section: bass, lead, chords or pad, and one more (counter,
// second voice, stab or colour). Never Techno's stabs and its colour line in one section.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const A = loadAll(['generate', 'instrumentType', 'musicStyles']);

// per section: the melodic parts sounding, and in each bar the melodic parts sounding there; per song: every part sounding
// (overnight 11: read by the bar, so the counter handing over to the second voice half way through a chorus is one line)
function voices(style, song)
{
    // (steps in a bar; a song that sets none plays the player's 4 beats of 4 steps, songValidate in validate.js: Techno sets neither)
    const used = new Set, sections = [], bars = [], bs = (song.beatsPerBar || 4)*(song.stepsPerBeat || 4);
    for (const s of song.sections)
    {
        const here = new Set, at = [...Array(s.bars)].map(() => new Set);
        for (const e of s.patterns)
        {
            const [q, from = 0, to] = Array.isArray(e) ? e : [e], p = song.patterns[q], inst = p && song.instruments[p.inst];
            if (!p || !p.notes || !p.notes.length || !inst || inst.type == 'none')
                continue;
            const id = style == 'techno' && p.inst == 5 ? 4 : p.inst, t = A.instrumentType(inst.type), end = to ?? from + p.bars;
            used.add(id);
            if (t && t.drum)
                continue;
            here.add(id);
            // (each bar a note sounds in, from its start to its end, as the pattern repeats through its entry)
            for (let o = from; o < end; o += p.bars)
                for (const x of p.notes)
                {
                    const a = o*bs + x[0], z = Math.min(end*bs, a + Math.max(1, x[2] || 1));
                    for (let b = Math.floor(a/bs); b*bs < z && b < s.bars; ++b)
                        at[b].add(id);
                }
        }
        sections.push(here), bars.push(at);
    }
    return { used, sections, bars };
}

// what a song breaks of the cap
function overCap(style, song)
{
    const bad = [], { used, sections, bars } = voices(style, song);
    used.size > 9 && bad.push(`${used.size} parts`);
    sections.forEach((h, i) =>
    {
        const most = Math.max(0, ...bars[i].map(b => b.size));
        most > 4 && bad.push(`section ${i}: ${most} lines in a bar`);
        style == 'techno' && h.has(9) && h.has(13) && bad.push(`section ${i}: stabs and colour`);
    });
    return bad;
}

for (const style of Object.keys(A.musicStyles))
    test(`${style}: at most 9 parts a song, at most 4 melodic lines in any bar`, () =>
    {
        const bad = [];
        for (let seed = 1; seed <= 40; ++seed)
            bad.push(...overCap(style, A.generate(style, {}, seeded(seed))).map(m => `${seed} ${m}`));
        assert.deepStrictEqual(bad.slice(0, 8), [], bad.length + ' over');
    });

// (overnight 12: a Techno song sets no beatsPerBar, so the bar was NaN steps long and no Techno bar was ever counted.
// A song made to break the per-bar cap, and only that, must be caught: a fifth melodic line, a pad, joins a section
// where four sound, and the clap leaves the song so it stays at 9 parts)
test('techno: the per-bar check sees a fifth melodic line in a bar', () =>
{
    const song = A.generate('techno', {}, seeded(1)), fifth = song.instruments.findIndex(i => i.type == 'none');
    const bad0 = overCap('techno', song);
    assert.deepStrictEqual(bad0, [], 'the unmodified song is already over the cap');
    // (the section where the most melodic parts sound: four, bass, lead, pad and colour)
    const lines = sec => new Set(sec.patterns.map(e => song.patterns[Array.isArray(e) ? e[0] : e]).filter(p => p.notes.length &&
        song.instruments[p.inst].type != 'none' && !(A.instrumentType(song.instruments[p.inst].type) || {}).drum).map(p => p.inst == 5 ? 4 : p.inst)).size;
    const at = song.sections.map(lines).indexOf(Math.max(...song.sections.map(lines)));
    assert.equal(lines(song.sections[at]), 4, 'the test song has no section with four melodic lines');
    const pad = song.patterns.findIndex(p => p.inst == 6 && p.notes.length && p.bars == song.sections[at].bars);
    assert.ok(fifth >= 0 && pad >= 0, 'test song has no free instrument or no pad pattern');
    song.instruments[fifth] = { ...song.instruments[6] };
    song.patterns.push({ ...song.patterns[pad], inst: fifth, notes: song.patterns[pad].notes.map(x => x.slice()) });
    song.sections[at].patterns.push([song.patterns.length - 1, 0, song.sections[at].bars]);
    const clap = song.instruments.findIndex(i => i.type == 'clap');
    clap >= 0 && song.sections.forEach(s => s.patterns = s.patterns.filter(e => song.patterns[Array.isArray(e) ? e[0] : e].inst != clap));
    const bad = overCap('techno', song);
    assert.ok(!bad.some(m => / parts$/.test(m)), 'the test song should stay at 9 parts: ' + bad);
    assert.ok(bad.some(m => /lines in a bar/.test(m)), 'a Techno bar with 5 melodic lines passed the per-bar check: ' + JSON.stringify(bad));
});

// (the final review: whether a Techno song went over 9 parts hung on its stabs, a chords draw, and its perc, a
// drums draw, so rerolling the chords took the perc drum out or put it back, and a drums reroll moved the colour)
const R = loadAll(['generate', 'reroll', 'musicStyleNamed']);
test('techno: a chords or drums reroll moves no other part in or out of a section under the cap', () =>
{
    const st = R.musicStyleNamed('techno'), twin = st.voices.twin || {}, bad = [];
    const sets = (song, keep) => song.sections.map(s => [...new Set(s.patterns.map(e => { const p = song.patterns[Array.isArray(e) ? e[0] : e]; return p && p.notes.length ? p.inst : -1; }))]
        .filter(keep).sort((a, b) => a - b).join()).join('|');
    for (const part of ['chords', 'drums'])
    {
        const own = new Set(st.partInstruments[part] || []), keep = i => i >= 0 && !own.has(i) && !own.has(twin[i]);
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

// (the wrap-up after overnight 10, verified by two reviewers: counting the stabs and perc always kept every Techno song
// over 9 parts, so the cap took the perc and the colour out of every song. Beside the 8 parts every song has, one more
// fits: a song features one of stabs, perc or the colour line, chosen with the form, so no part's reroll moves another)
test('techno: each song features at most one of stabs, perc and colour, and over 80 seeds each of the three is heard', () =>
{
    const heard = { 9: 0, 10: 0, 13: 0 }, bad = [];
    for (let seed = 1; seed <= 80; ++seed)
    {
        const song = A.generate('techno', {}, seeded(seed)), on = new Set;
        for (const s of song.sections)
            for (const e of s.patterns)
            {
                const p = song.patterns[Array.isArray(e) ? e[0] : e], i = p && song.instruments[p.inst];
                p && p.notes.length && i && i.type != 'none' && [9, 10, 13].includes(p.inst) && on.add(p.inst);
            }
        on.size > 1 && bad.push(`seed ${seed}: ${[...on]}`);
        on.forEach(i => ++heard[i]);
    }
    assert.deepEqual(bad, [], 'more than one featured part');
    for (const i in heard)
        assert.ok(heard[i] >= 8, `part ${i} featured in only ${heard[i]} of 80 songs`);
});
