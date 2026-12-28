'use strict';

// The studio styles (src/generator/studio.js, overnight 16): whole bands from hand-written layers. The parser, every
// layer, random combinations of them, and the verbs.
const test = require('node:test'), assert = require('node:assert'), path = require('path');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'reroll', 'rearrange', 'mutate', 'repin', 'randomizeInstrument', 'setEuclid', 'setVolume', 'musicBuild', 'musicBake', 'musicRate', 'musicStyles', 'musicClone',
    'songValidate', 'songLayout', 'arrangeLast', 'studioLibrary', 'studioResolve', 'studioDrums', 'studioComp', 'studioLine', 'studioChord', 'studioVoicings', 'studioQualities', 'musicScales']);
const check = require('../tools/studio/studio-check.js');
const styles = Object.keys(P.studioLibrary);
// the pairs in a song's draws, as it plays them, that its library says not to play together
const clash = (lib, draws) =>
{
    const l = P.studioResolve(lib, draws), ids = [l.hook, l.pocket, l.bass, l.comp, l.intro].map(x => x.id);
    return (lib.avoid || []).filter(p => p.every(id => ids.includes(id))).concat(l.hook.basses && !l.hook.basses.includes(l.bass.id) ? [[l.hook.id, l.bass.id]] : []);
};
const played = (song, insts) => JSON.stringify(P.songLayout(P.songValidate(song)).notes.filter(n => insts.includes(n.inst)).map(n => [n.time, n.pitch]));

test('the pattern format: what it reads, and that it refuses the rest', () =>
{
    assert.deepStrictEqual(P.studioDrums('X..o ..x. .... ....').notes, [[0, .95], [3, .4], [6, .74]]);
    const line = P.studioLine('5! - - . 7b^ . . . 1_~ - . . . . . . | - - 3 . . . . . . . . . . . . .');
    assert.deepStrictEqual(line.notes.map(x => [x.at, x.len, x.degree, x.alter, x.octave, x.vel]), [[0, 3, 5, 0, 0, .92], [4, 1, 7, -1, 1, .76], [8, 2, 1, 0, -1, .56], [18, 1, 3, 0, 0, .76]]);
    assert.strictEqual(line.bars, 2);
    // a note held over the bar line
    assert.strictEqual(P.studioLine('. . . . . . . . . . . . 1 - - - | - - . . . . . . . . . . . . . .').notes[0].len, 6);
    const comp = P.studioComp('X--.x---......P-|--..............').hits;
    assert.deepStrictEqual(comp.map(h => [h.at, h.len, h.push]), [[0, 3, false], [4, 4, false], [14, 4, true]]);
    const broken = P.studioComp('1-2-3---........').hits;
    assert.deepStrictEqual(broken.map(h => [h.at, h.len, h.voice]), [[0, 8, 0], [2, 6, 1], [4, 4, 2]], 'a broken chord rings under itself');
    for (const [read, text] of [[P.studioDrums, 'X...'], [P.studioDrums, 'X..y............'], [P.studioLine, '1 2 3'], [P.studioLine, '8 . . . . . . . . . . . . . . .'], [P.studioLine, '1+ . . . . . . . . . . . . . . .'], [P.studioComp, 'X--6............']])
        assert.throws(() => read(text), /studio:/, text);
    assert.throws(() => P.studioChord('i9', P.musicScales.minor), /no chord/);
});

test('no chord quality holds a semitone or a stray major seventh, voiced in any key', () =>
{
    for (const mode of ['minor', 'dorian', 'major'])
        for (const kind of Object.keys(P.studioQualities))
            for (let key = -5; key <= 6; ++key)
            {
                const c = P.studioChord((kind[0] == 'm' ? 'ii' : 'IV') + kind.slice(1), P.musicScales[mode]), [v] = P.studioVoicings([c], key, [-8, 8, 0]);
                for (const a of v)
                    for (const b of v)
                    {
                        const d = b - a, root = ((a - key - c.root)%12 + 12)%12 == 0;
                        assert.ok(d <= 0 || d%12 != 1 && (d%12 != 11 || root), `${kind} in ${mode}, key ${key}: ${v}`);
                    }
            }
});

for (const style of styles)
{
    test(`${style}: the library keeps its rules`, () => assert.deepStrictEqual(check.lint(style), []));

    test(`${style}: sixty random combinations pass the craft floor, every hook among them`, () =>
    {
        const lib = P.studioLibrary[style], bad = [];
        for (let k = 0; k < Math.max(60, lib.hooks.length*2); ++k)
        {
            const made = check.songWith(style, k%3 ? { sHook: lib.hooks[k%lib.hooks.length].id } : {}, 7001 + k);
            check.judge(style, made).forEach(w => bad.push(`${7001 + k} ${JSON.stringify(made.trace.studio)}: ${w}`));
        }
        assert.deepStrictEqual(bad.slice(0, 5), []);
    });

    test(`${style}: Randomize opens differently: twenty openings or more in thirty songs`, () =>
    {
        const seen = new Set;
        for (let k = 0; k < 30; ++k)
        {
            const l = P.songLayout(P.songValidate(P.generate(style, {}, seeded(8001 + k)))), end = l.stepSamples*128;
            seen.add(l.notes.filter(n => n.time < end).map(n => n.inst + ':' + n.step).join());
        }
        assert.ok(seen.size >= 20, seen.size + ' openings');
    });

    test(`${style}: the same dice make the same song, and it survives validation`, () =>
    {
        for (let k = 0; k < 10; ++k)
        {
            const a = P.generate(style, {}, seeded(k)), b = P.generate(style, {}, seeded(k)), v = P.songValidate(a);
            assert.deepStrictEqual(a, b);
            assert.deepStrictEqual(v.patterns, a.patterns);
            assert.deepStrictEqual(v.sections.map(s => [s.bars, s.patterns, s.chords, s.qualities, s.auto]), a.sections.map(s => [s.bars, s.patterns, s.chords, s.qualities, s.auto]));
        }
    });

    // (Piano has no drums)
    const has = part => !!P.musicStyles[style].parts[part];
    test(`${style}: a reroll draws another layer of its part and moves no other part`, () =>
    {
        const rng = seeded(31);
        for (let k = 0; k < 12; ++k)
        {
            const song = P.generate(style, {}, rng);
            for (const [part, own, others] of [['drums', [0, 1, 2, 3], [4, 5, 6, 7, 9]], ['bass', [4], [0, 1, 2, 3, 5, 6, 7, 9]], ['melody', [5, 7, 9], [0, 1, 2, 3, 4]], ['chords', [6], [0, 1, 2, 3, 5]]].filter(([part]) => has(part))) // (the bass goes with a chord that comes in early)
            {
                // (one keyboard, Piano: an inner note gives way where the left hand takes its key, and a note or two of the arp and the
                // answers where two hands could not reach them all; the tune never does)
                const next = P.reroll(song, part, rng), one = P.studioLibrary[style].hands && part == 'bass', stay = one ? others.filter(i => i < 6) : others;
                for (const i of one ? [7, 9] : [])
                {
                    const [was, now] = [song, next].map(x => JSON.parse(played(x, [i])).map(String)), moved = was.filter(x => !now.includes(x)).length + now.filter(x => !was.includes(x)).length;
                    assert(moved <= 4, `bass moved ${moved} notes of part ${i}`);
                }
                assert.strictEqual(played(next, stay), played(song, stay), `${part} moved another part`);
                assert.notStrictEqual(played(next, own), played(song, own), `${part} did not change`);
                assert.deepStrictEqual([next.bpm, next.key, next.edit.palette], [song.bpm, song.key, song.edit.palette]);
            }
        }
    });

    test(`${style}: layers that do not go together are not drawn together, and a hook keeps the basses it names`, () =>
    {
        const rng = seeded(41), lib = P.studioLibrary[style];
        for (let k = 0; k < 400; ++k)
            assert.deepStrictEqual(clash(lib, P.musicStyles[style].draw({}, rng)), []);
    });

    test(`${style}: after a change of scale the stand-ins keep the library's rules, and every part's reroll is heard`, () =>
    {
        const rng = seeded(42), lib = P.studioLibrary[style];
        for (let k = 0; k < 40; ++k)
        {
            const song = P.generate(style, {}, rng), other = P.repin(song, { scale: song.edit.draws.scale == 'major' ? 'minor' : 'major' });
            assert.deepStrictEqual(clash(lib, other.edit.draws), []);
            assert.deepStrictEqual(P.repin(other, { scale: song.edit.draws.scale }).patterns, song.patterns, 'changing back brings the song back');
            for (const [part, own] of [['drums', [0, 1, 2, 3]], ['bass', [4]], ['melody', [5, 7, 9]], ['chords', [6]]].filter(([part]) => has(part)))
                assert.notStrictEqual(played(P.reroll(other, part, rng), own), played(other, own), `${part} did not change`);
        }
    });

    test(`${style}: a reroll keeps the library's rules where it can, and a small change is always heard`, () =>
    {
        const rng = seeded(43), lib = P.studioLibrary[style], count = { all: 0, clash: 0 };
        for (let k = 0; k < 300; ++k)
        {
            const song = P.generate(style, {}, rng);
            for (const part of ['drums', 'melody', 'chords'].filter(has))
                ++count.all, clash(lib, P.reroll(song, part, rng).edit.draws).length && ++count.clash;
            const next = P.mutate(song, rng);
            assert.notDeepStrictEqual([next.patterns, next.sections, next.instruments], [song.patterns, song.sections, song.instruments], 'nothing changed');
        }
        // (a part with no other layer that goes with the rest takes one that does not: the person asked for a change)
        assert.ok(count.clash <= .05*count.all, `${count.clash} of ${count.all} rerolls clash`);
    });

    // (each of these written into the library is heard: taken out of it, songs change)
    test(`${style}: the engine plays what the library says of verses, breaks and last choruses`, () =>
    {
        const lib = P.studioLibrary[style], songs = Array.from({ length: 40 }, (x, k) => P.generate(style, {}, seeded(500 + k)));
        const without = (list, key) =>
        {
            const had = list.map(x => x[key]);
            list.forEach(x => delete x[key]);
            const changed = songs.filter(s => JSON.stringify(P.repin(s, {}).patterns) != JSON.stringify(s.patterns)).length;
            list.forEach((x, i) => had[i] !== undefined && (x[key] = had[i]));
            return changed;
        };
        // (a style may never thin its last drop: drum and bass)
        assert.ok(!lib.finalBare || without([lib], 'finalBare') > 0, 'finalBare');
        for (const [list, key] of [[lib.loops, 'break'], [lib.loops, 'close'], [lib.hooks, 'verse2'], [lib.hooks, 'last'], [lib.hooks, 'again'], [lib.basses, 'lift'], [lib.comps, 'lift'], [lib.pockets, 'lift']])
            list.some(x => x[key]) && assert.ok(without(list, key) > 0, key);
        assert.strictEqual(songs.filter(s => JSON.stringify(P.repin(s, {}).patterns) != JSON.stringify(s.patterns)).length, 0, 'put back');
    });

    test(`${style}: every other verb works, under any pinned scale and at the slowest tempo`, () =>
    {
        const rng = seeded(32);
        for (let k = 0; k < 6; ++k)
        {
            const song = P.generate(style, {}, rng);
            for (const next of [P.rearrange(song, rng), P.mutate(song, rng), P.randomizeInstrument(song, 6, rng), P.setVolume(song, 5, .5), ...(P.musicStyles[style].euclidRows || []).filter(row => row == 'bass' || row == 'kick').map(row => P.setEuclid(song, row, row == 'bass' ? [5, 16, 0] : [3, 16, 0])),
                ...Object.keys(P.musicScales).map(scale => P.repin(song, { scale, bpm: 40, key: 5 }))])
            {
                const l = P.songLayout(P.songValidate(next));
                assert.ok(l.notes.length > 100 && l.length/P.musicRate < 300 && next.sections.length >= 5 && next.sections[next.sections.length - 1].name == 'ending');
            }
        }
    });

    test(`${style}: a palette changes the sounds and not one note`, () =>
    {
        const song = P.generate(style, {}, seeded(33)), pitched = [0, 1, 2, 3, 4, 5]; // (a palette has its own hand on the chords, and its own way to hold the second voice)
        for (const p of P.musicStyles[style].palettes)
        {
            const d = P.musicClone(song.edit.draws);
            d.palette = p.name;
            const next = P.musicBuild(P.musicStyles[style], d, {});
            assert.strictEqual(played(next, pitched), played(song, pitched), p.name);
            assert.strictEqual(next.edit.palette, p.name);
        }
    });

    // (a filter curve replaces an instrument's own cutoff: one that ended past it would take off the lid)
    test(`${style}: no filter curve opens past its instrument's own cutoff`, () =>
    {
        for (let k = 0; k < 20; ++k)
        {
            const song = P.generate(style, {}, seeded(k));
            for (const s of song.sections)
                for (const a of s.auto || [])
                    a.param == 'cutoff' && a.points.forEach(([, v]) => assert.ok(v <= (song.instruments[a.inst].cutoff ?? 1) + 1e-6, `${s.name}: ${v}`));
        }
    });

    test(`${style}: a song has its arc: the break under the chorus, the chorus over the verse, no clipping`, () =>
    {
        const { measure } = require('../tools/studio/mix-check.js');
        const m = measure(P.generate(style, {}, seeded(34)));
        assert.ok(m.brk < m.chorus - 2, `break ${m.brk.toFixed(1)}, chorus ${m.chorus.toFixed(1)}`);
        assert.ok(m.verse < m.chorus - 1, `verse ${m.verse.toFixed(1)}, chorus ${m.chorus.toFixed(1)}`);
        assert.ok(m.peak < .99 && m.brilliance < -35, `peak ${m.peak}, brilliance ${m.brilliance}`);
    });
}

test('House: claps on two and four, nowhere else, fills and all', () =>
{
    for (let k = 0; k < 40; ++k)
    {
        const l = P.songLayout(P.songValidate(P.generate('house', {}, seeded(k))));
        assert.ok(l.notes.filter(n => n.inst == 1).every(n => n.step%16 == 4 || n.step%16 == 12), 'seed ' + k);
    }
});

// (rulings kept from the first engine's songs: listening-1.test.js)
test('Lo-fi is tight and dusty, not sloppy: the snare 5 ms behind at most, swing a tenth at most, the crackle several pops', () =>
{
    for (let k = 0; k < 40; ++k)
    {
        const song = P.generate('lofi', {}, seeded(k)), [kick, snare] = song.instruments;
        assert.ok(!kick.lag && (snare.lag || 0) <= 5 && song.swing <= .1, `lag ${snare.lag}, swing ${song.swing}`);
        const pops = song.patterns.filter(p => p.inst == 3 && song.instruments[3].type == 'crackle');
        assert.ok(pops.every(p => new Set(p.notes.map(n => n[0]%16)).size >= 2), 'one pop repeated');
    }
});

test('a song develops: no verse and no chorus is a copy of the one before', () =>
{
    for (const style of styles)
        for (let k = 0; k < 20; ++k)
        {
            const song = P.generate(style, {}, seeded(k)), seen = new Set;
            for (const s of song.sections)
            {
                const key = s.name + JSON.stringify(s.patterns);
                assert.ok(!seen.has(key), `${style} ${k}: a ${s.name} twice`), seen.add(key);
            }
        }
});

// the notes of one section, each with its step from the section's start
const inSection = (song, k) => { const l = P.songLayout(P.songValidate(song)), first = Math.round(l.sections[k].start/l.stepSamples); return l.notes.filter(n => n.position == k).map(n => ({ inst: n.inst, step: n.step - first, pitch: Math.round(n.pitch) })); };

test('the bass goes with a chord that comes in early', () =>
{
    let heard = 0;
    for (const style of styles)
    {
        const lib = P.studioLibrary[style];
        for (const comp of lib.comps)
            for (let k = 0; k < 4; ++k)
            {
                const { song, trace } = check.songWith(style, { sComp: comp.id }, 300 + k), i = trace.findIndex(x => x.kind == 'chorus' || x.kind == 'drop'), section = trace[i];
                if (trace.studio.comp != comp.id)
                    continue;
                const { bars, hits } = P.studioComp(comp.chorus), notes = inSection(song, i).filter(n => n.inst == 4);
                for (let b = 0; b < section.bars - 1; ++b)
                    for (const h of hits.filter(h => h.push && Math.floor(h.at/16) == b%bars))
                        for (const n of notes.filter(n => n.step >= b*16 + h.at%16 && n.step < b*16 + 16))
                            ++heard, assert.strictEqual(((n.pitch - song.key)%12 + 12)%12, section.events.find(e => e.at == (b + 1)*16).chord.root, `${style} ${comp.id} ${300 + k}: bar ${b + 1} step ${n.step%16}`);
            }
    }
    assert.ok(heard > 20, heard + ' bass notes under a push');
});

test('a break keeps its kick for the chorus it leads to; the arp waits for a first verse to pass', () =>
{
    for (const style of styles)
        for (let k = 0; k < 20; ++k)
        {
            const song = P.generate(style, {}, seeded(600 + k)), L = P.studioResolve(P.studioLibrary[style], song.edit.draws);
            song.sections.forEach((x, i) => x.name == 'break' && ['chorus', 'drop'].includes((song.sections[i + 1] || {}).name) && assert.ok(!inSection(song, i).some(n => n.inst == 0 && n.step >= (x.bars - 1)*16), `${style} ${600 + k}: a kick in the break's last bar`));
            // (a library of replies answers the tune from its first words)
            if (P.studioLibrary[style].verseArp || P.studioLibrary[style].replies)
                continue;
            if (song.sections.findIndex(x => x.name == 'verse') > song.sections.findIndex(x => x.name == 'chorus' || x.name == 'drop'))
                continue;
            const verse = song.sections.findIndex(x => x.name == 'verse');
            // (a form that names its parts has no verse)
            if (verse < 0)
                continue;
            const thin = L.arp.thin ? P.studioLine(L.arp.thin) : null, most = thin ? Math.ceil(song.sections[verse].bars/thin.bars)*thin.notes.length : 0;
            assert.ok(inSection(song, verse).filter(n => n.inst == 7).length <= most, `${style} ${600 + k}: the arp runs in the first verse`);
        }
});

test('the last chorus has something the one before it did not: new notes, eight or more', () =>
{
    for (const style of styles)
        for (let k = 0; k < 20; ++k)
        {
            const song = P.generate(style, {}, seeded(700 + k)), peaks = song.sections.map((x, i) => x.name == 'chorus' || x.name == 'drop' ? i : -1).filter(i => i >= 0);
            // (an Ambient plan may have one peak only)
            if (style == 'ambient' && peaks.length < 2)
                continue;
            const last = inSection(song, peaks[peaks.length - 1]), was = inSection(song, peaks[peaks.length - 2]), had = new Set(was.map(n => [n.inst, n.step, n.pitch].join())), fresh = last.filter(n => !had.has([n.inst, n.step, n.pitch].join())).length;
            assert.ok(fresh >= 8, `${style} ${700 + k}: ${fresh} new notes`);
        }
});
