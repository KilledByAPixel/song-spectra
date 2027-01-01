'use strict';
// Run 17: what the studio engine gained for more styles (src/generator/studio.js). Each is tried on a finished library with
// one layer changed, put back afterwards.
const test = require('node:test'), assert = require('node:assert');
const { songWith, P, seeded } = require('../tools/studio/studio-check.js');
const Verbs = require('./load.js').loadAll(['generate', 'mutate', 'reroll']);
const mod = (a, n) => ((a%n) + n)%n;
const layout = song => { const v = P.songValidate(song); return { v, l: P.songLayout(v) }; };
function changed(object, changes, run)
{
    const was = Object.fromEntries(Object.keys(changes).map(k => [k, object[k]]));
    Object.assign(object, changes);
    try { run(); } finally { for (const k in was) was[k] === undefined ? delete object[k] : object[k] = was[k]; }
}

test('two chords in a bar: the band turns to the second at the half, and nothing of the first is held over it', () =>
{
    const lib = P.studioLibrary.lofi, loop = lib.loops.find(l => l.mode == 'major' && l.chords.length == 4), comp = lib.comps.find(c => P.studioFits(c, loop) && !/P/.test(c.verse + c.chorus + (c.lift || '')));
    const chords = loop.chords.slice();
    chords[1] = 'ii7+V7';
    changed(loop, { chords, top: undefined, chorus: undefined, chorusTop: undefined, last: undefined, lastTop: undefined }, () =>
    {
        let late = 0, bass = 0, held = 0;
        for (let seed = 1; seed <= 6; ++seed)
        {
            const { song } = songWith('lofi', { sHook: lib.hooks.find(h => h.loops.includes(loop.id)).id, sLoop: loop.id, sComp: comp.id }, seed), { v, l } = layout(song);
            l.sections.forEach((s, k) =>
            {
                const sec = v.sections[s.section], first = Math.round(s.start/l.stepSamples);
                if (!/verse|chorus/.test(sec.name))
                    return;
                // (a bass line that holds one note a bar plays the second chord's root too)
                const low = l.notes.filter(n => n.position == k && n.inst == 4 && n.step - first == 16 + 8);
                low.length && ++held;
                for (const n of l.notes.filter(n => n.position == k && (n.inst == 6 || n.inst == 4)))
                {
                    const at = n.step - first, bar = Math.floor(at/16), end = at + Math.round(n.length/l.stepSamples), half = bar*16 + 8, pc = mod(Math.round(n.pitch) - song.key, 12);
                    if (bar%4 != 1 || bar == sec.bars - 1)
                        continue;
                    assert(at >= half || end <= half, `seed ${seed} ${sec.name} bar ${bar + 1}: a note of slot ${n.inst} held from ${at%16} over the half`);
                    if (n.inst == 6)
                        assert((at >= half ? [7, 11, 2, 5] : [2, 5, 9, 0]).includes(pc), `seed ${seed} ${sec.name} bar ${bar + 1} step ${at%16}: ${pc} is not of its chord`), at >= half && ++late;
                    else if (at >= half && pc == 7)
                        ++bass;
                }
            });
        }
        assert(late > 20, 'the second chord is played: ' + late);
        assert(bass > 0, 'the bass goes to its root: ' + bass);
        assert(held > 0, 'and strikes there');
    });
    // a bass of one held note a bar
    changed(loop, { chords, top: undefined, chorus: undefined, chorusTop: undefined, last: undefined, lastTop: undefined }, () => changed(lib, { basses: [{ id: 'test-held', verse: '1 - - - - - - - - - - - - - . .', chorus: '1 - - - - - - - - - - - - - . .' }], avoid: [] }, () =>
    {
        const { song } = songWith('lofi', { sHook: lib.hooks.find(h => h.loops.includes(loop.id) && !h.basses).id, sLoop: loop.id, sComp: comp.id }, 3), { v, l } = layout(song);
        const k = l.sections.findIndex(s => v.sections[s.section].name == 'chorus'), first = Math.round(l.sections[k].start/l.stepSamples);
        const pcs = l.notes.filter(n => n.position == k && n.inst == 4 && n.step - first >= 16 && n.step - first < 32).map(n => (n.step - first - 16) + ':' + mod(Math.round(n.pitch) - song.key, 12));
        assert.deepEqual(pcs, ['0:2', '8:7'], 'ii, then V');
    }));
});

test('a build section: the tune waits, the bass lets go in its second half, the chords\' filter opens, and it is no chorus', () =>
{
    const lib = P.studioLibrary.house, form = { id: 'test-build', sections: [['intro', 4], ['verse', 8], ['build', 8], ['chorus', 8], ['break', 4], ['final', 16]] };
    changed(lib, { forms: [form] }, () =>
    {
        for (let seed = 1; seed <= 6; ++seed)
        {
            const { song } = songWith('house', { sForm: 'test-build' }, seed), { v, l } = layout(song), k = l.sections.findIndex(s => v.sections[s.section].name == 'build');
            assert(k > 0, 'the section is named build');
            const sec = v.sections[l.sections[k].section], first = Math.round(l.sections[k].start/l.stepSamples), of = inst => l.notes.filter(n => n.position == k && n.inst == inst).map(n => n.step - first);
            assert.equal(of(5).length, 0, 'the tune waits');
            assert(of(4).filter(x => x < 48).length > of(4).filter(x => x >= 64 && x < 112).length, 'the bass thins'); // (its last bar may climb: rise)
            assert(of(6).length > 0, 'the chords play');
            const open = sec.auto.find(a => a.inst == 6 && a.param == 'cutoff');
            assert(open && open.points[0][1] < open.points[open.points.length - 1][1], 'the filter opens');
        }
    });
});

test('a section that names its parts: only they play, each its own version, and the filter goes where it says', () =>
{
    const lib = P.studioLibrary.house, form = { id: 'test-parts', sections: [
        ['groove', 8, { with: 'kick hat', filter: { hat: [.5, 1] } }],
        ['groove', 8, { with: 'kick hat bass chords', filter: { chords: [.3, .6], bass: [.5, .9] } }],
        ['break', 8, { with: 'chords arp', gain: [.8, .85] }],
        ['drop', 16, { with: 'kick snare hat perc bass chords lead', play: 'chorus' }],
        ['drop', 16, { with: 'kick snare hat perc bass chords lead', play: 'lift' }]] };
    changed(lib, { forms: [form] }, () =>
    {
        const slots = ['kick', 'snare', 'hat', 'perc', 'bass', 'lead', 'chords', 'arp', null, 'second', 'chords']; // (the last: a pumping song's pad, which holds its chords)
        for (let seed = 1; seed <= 6; ++seed)
        {
            const { song } = songWith('house', { sForm: 'test-parts', sHook: lib.hooks.find(h => h.strategy == 'cell').id, sMove: 0 }, seed), { v, l } = layout(song);
            assert.equal(l.sections.length, form.sections.length + 1, 'the form as it is written, and an ending');
            form.sections.forEach(([kind, bars, o], k) =>
            {
                const heard = new Set(l.notes.filter(n => n.position == k).map(n => slots[n.inst])), want = o.with.split(' '), sec = v.sections[l.sections[k].section];
                assert.equal(sec.bars, bars);
                for (const p of heard) assert(want.includes(p), `section ${k}: ${p} plays unasked`);
                // (a pocket may have no percussion, a loop's feel may give an empty arp)
                for (const p of want.filter(p => p != 'perc' && p != 'arp')) assert(heard.has(p), `section ${k}: no ${p}`);
                for (const [slot, [a, b]] of Object.entries(o.filter || {}))
                {
                    const curve = (sec.auto || []).filter(x => x.inst == slots.indexOf(slot) && x.param == 'cutoff'), own = song.instruments[slots.indexOf(slot)].cutoff ?? 1;
                    assert.equal(curve.length, 1, `section ${k}: one filter curve for ${slot}`);
                    // (the chords' is taken further from open than it is written, never further open, and it goes the same way)
                    const ends = [curve[0].points[0][1]/own, curve[0].points.at(-1)[1]/own];
                    slot == 'chords' ? assert([a, b].every((v, i) => ends[i] <= v + .002 && (v < 1 || ends[i] > .998)) && (a < b ? ends[0] <= ends[1] : ends[0] >= ends[1]), `chords ${a} ${b}: ${ends}`)
                        : assert(Math.abs(ends[0] - a) < .003 && Math.abs(ends[1] - b) < .003, 'from and to, of its own cutoff');
                }
            });
            assert.equal(v.sections[l.sections[3].section].name, 'drop');
        }
    });
});

test('a drumless section that asks for the fill has it, in its last bar alone', () =>
{
    const lib = P.studioLibrary.house, form = { id: 'test-fill', sections: [['groove', 8, { with: 'kick hat bass' }], ['break', 8, { with: 'chords fill' }], ['drop', 16, { with: 'kick snare hat bass chords', play: 'chorus' }]] };
    changed(lib, { forms: [form] }, () =>
    {
        let hits = 0;
        for (let seed = 1; seed <= 6; ++seed)
        {
            const { song } = songWith('house', { sForm: 'test-fill' }, seed), { l } = layout(song), first = Math.round(l.sections[1].start/l.stepSamples);
            const drums = l.notes.filter(n => n.position == 1 && n.inst < 4).map(n => n.step - first);
            assert(drums.every(x => x >= 7*16), 'before its last bar: none'), hits += drums.length;
        }
        assert(hits > 0, 'and there, the fill');
    });
});

test('a fading end: no drum, no hit, four bars that die away; and no pullback where a style wants none', () =>
{
    const lib = P.studioLibrary.lofi;
    changed(lib, { fade: true, endings: undefined, pull: null }, () =>
    {
        for (let seed = 1; seed <= 4; ++seed)
        {
            const { song } = songWith('lofi', {}, seed), { v, l } = layout(song), last = l.sections.length - 1, end = v.sections[l.sections[last].section];
            assert.equal(end.bars, 4);
            assert(!l.notes.some(n => n.position == last && n.inst < 3), 'no drums');
            assert(end.gain[1] < .2 && end.gain[0] > .7, 'it dies away');
            // (the bar before a chorus keeps its bass and chords to the end of the bar)
            const k = l.sections.findIndex((s, i) => i && v.sections[s.section].name == 'chorus' && v.sections[l.sections[i - 1].section].name == 'verse');
            if (k > 0)
            {
                const from = Math.round(l.sections[k].start/l.stepSamples) - 8;
                assert(l.notes.some(n => n.position == k - 1 && (n.inst == 4 || n.inst == 6) && n.step + Math.round(n.length/l.stepSamples) > from + 1), 'the band plays on');
            }
        }
    });
});

test('a walking bass (walk: true) keeps its place in the loop wherever it comes in, over a break\'s own chords too', () =>
{
    const lib = P.studioLibrary.jazzhop, loop = lib.loops.find(l => l.chords.length == 8 || l.chords.length == 4), hook = lib.hooks.find(h => h.loops.includes(loop.id) && h.strategy == 'cell');
    // (each bar strikes on a step of its own: bar 1 on 1, bar 2 on 2 ...)
    const line = [...Array(8).keys()].map(b => [...Array(16).keys()].map(i => i == b ? '1' : '.').join(' ')).join(' | ');
    changed(hook, { basses: ['test-walk'] }, () => changed(lib, { basses: [{ id: 'test-walk', walk: true, verse: line, chorus: line }], avoid: [] }, () =>
    {
        let entered = 0;
        for (let seed = 1; seed <= 12; ++seed)
        {
            const { song } = songWith('jazzhop', { sHook: hook.id, sLoop: loop.id, sBass: 'test-walk' }, seed), { v, l } = layout(song);
            l.sections.forEach((s, k) =>
            {
                const name = v.sections[s.section].name, first = Math.round(s.start/l.stepSamples), at = l.notes.filter(n => n.position == k && n.inst == 4).map(n => n.step - first);
                if (/verse|chorus/.test(name) || name == 'break' && [true, 'chorus'].includes(lib.breaks.find(k => k.id == song.edit.draws.sBreak).bass))
                    for (const x of at)
                        assert.equal(x%16, Math.floor(x/16)%8, `seed ${seed} ${name}: bar ${Math.floor(x/16) + 1} plays another bar's line`), ++entered;
                else if (name == 'break')
                    assert(at.every(x => x%16 == 0 || x%16 == 8), 'a break that holds has its roots alone');
            });
        }
        assert(entered > 100);
    }));
});

test('a walk over chords it was not written over: its last step leads to the root that comes, and never stands a semitone from a tone its chord has and it is not', () =>
{
    const lib = P.studioLibrary.jazzhop, loop = lib.loops.find(l => l.id == 'jaz-l1'), hook = lib.hooks.find(h => h.loops.includes(loop.id) && h.strategy == 'cell'), home = P.musicScales.major;
    // (its last step is written a semitone over the root: over the chord it was written for it stays, right or wrong)
    const bar = '1 - - . . . . . 5 - . . 1# - . .', walk = Array(4).fill(bar).join(' | ');
    const chords = ['Imaj9', 'VI7', 'ii7', 'V9', 'Imaj9', 'IVmaj9+iv6', 'V9', 'V9'];
    changed(hook, { basses: ['test-walk'] }, () => changed(loop, { chords, top: undefined, chorus: undefined, chorusTop: undefined, last: undefined, lastTop: undefined, break: ['vi7', 'II9', 'ii7', 'V9'] }, () => changed(lib, { basses: [{ id: 'test-walk', walk: true, verse: walk, chorus: walk }], avoid: [] }, () =>
    {
        const seen = { kept: 0, led: 0, half: 0, over: 0 };
        for (let seed = 1; seed <= 12; ++seed)
        {
            const { song, trace } = songWith('jazzhop', { sHook: hook.id, sLoop: loop.id, sBass: 'test-walk' }, seed), all = sections(song), pc = x => mod(x - song.key, 12);
            all.forEach((s, k) =>
            {
                const away = s.name == 'break', walks = !away || [true, 'chorus'].includes(lib.breaks.find(x => x.id == song.edit.draws.sBreak).bass), bare = trace[k].finale ? lib.finalBare : 0;
                if (!/verse|chorus|break/.test(s.name) || !walks) return;
                for (let b = bare; b < s.bars; ++b)
                {
                    const c = P.studioBar((away ? loop.break : chords)[b], home), late = c.then || c, wrote = P.studioBar(chords[b%4], home), next = b + 1 < s.bars ? trace[k].events.find(e => e.at == (b + 1)*16) : trace[k + 1].events[0];
                    const last = s.of(4).find(n => n.at == b*16 + 12), half = s.of(4).find(n => n.at == b*16 + 8), root = mod(late.root, 12), to = next.chord.root, was = P.studioBar(chords[(b%4 + 1)%4], home).root;
                    if (!last) continue; // (the chords come in early there)
                    if (c.text == wrote.text && mod(was, 12) == to) { assert.equal(pc(last.p), mod(root + 1, 12), 'as written'), ++seen.kept; continue; }
                    const from = mod(pc(last.p) - to, 12), who = `seed ${seed} ${s.name} bar ${b + 1}: ${c.text}, then a root on ${to}: ${pc(last.p)}`;
                    const tones = late.tones.map(x => mod(x, 12)), at = pc(last.p);
                    assert(tones.includes(at) || !tones.includes(mod(at - 1, 12)) && !tones.includes(mod(at + 1, 12)), who + ' stands a semitone from its chord');
                    assert([1, 2, 5, 7, 10, 11].includes(from), who + ' leads nowhere'), ++seen.led, away && ++seen.over;
                    c.then && !wrote.then && (assert.equal(pc(half.p), root, who + ': the second chord has its root'), ++seen.half);
                }
            });
        }
        assert(seen.kept > 40 && seen.led > 40 && seen.half > 10 && seen.over > 4, JSON.stringify(seen));
    })));
});

test('a walk that goes down from a low root, over a chord it was not written over, is played an octave up, the bar whole', () =>
{
    const lib = P.studioLibrary.jazzhop, loop = lib.loops.find(l => l.id == 'jaz-l1'), hook = lib.hooks.find(h => h.loops.includes(loop.id) && h.strategy == 'cell');
    const down = '1 - - . 7_ - . . 5_ - . . 3_ - . .', plain = '1 - - . . . . . . . . . . . . .', walk = [plain, down, plain, plain].join(' | '), low = lib.registers.bass[0];
    changed(hook, { basses: ['test-walk'] }, () => changed(loop, { chords: ['Imaj9', 'VI7', 'ii7', 'V9', 'Imaj9', 'I9', 'ii7', 'V9'], top: undefined }, () => changed(lib, { basses: [{ id: 'test-walk', walk: true, verse: walk, chorus: walk }], avoid: [] }, () =>
    {
        let n = 0;
        for (let seed = 1; seed <= 6; ++seed)
            for (const s of sections(songWith('jazzhop', { sHook: hook.id, sLoop: loop.id, sBass: 'test-walk' }, seed).song).filter(s => s.name == 'verse' && s.bars == 8))
            {
                const bar = s.of(4).filter(x => x.at >= 80 && x.at < 96).map(x => x.p);
                assert.equal(bar.length, 4), assert(bar.every((p, i) => p >= low && (!i || p < bar[i - 1])), bar.join(' ')), ++n;
            }
        assert(n > 3);
    })));
});

test('a hook may name its arps, as it names its basses: every draw and every reroll keeps to them', () =>
{
    const lib = P.studioLibrary.jazzhop, hook = lib.hooks.find(h => h.strategy == 'cell'), loop = lib.loops.find(l => l.id == hook.loops[0]), own = lib.arps.find(a => P.studioFits(a, loop)).id;
    changed(hook, { arps: [own] }, () =>
    {
        const parts = P.musicStyles.jazzhop.parts;
        let met = 0;
        for (let seed = 1; seed <= 400; ++seed)
        {
            const d = parts.melody(require('./load.js').seeded(seed), { studio: 1, sLoop: loop.id, scale: loop.mode });
            d.sHook == hook.id && (++met, assert.equal(d.sArp, own));
        }
        assert(met > 10, 'the hook was drawn ' + met);
    });
});

test('a half-diminished chord: written m7b5 style, ii7b5, with its flat fifth under the bass\'s and the arp\'s five', () =>
{
    const c = P.studioBar('ii7b5', P.musicScales.minor);
    assert.deepEqual(c.intervals, [0, 3, 6, 10]);
    assert.throws(() => P.studioBar('II7b5', P.musicScales.minor));
});

test('the checker keeps a library\'s avoided pairs when it asks for a hook by name', () =>
{
    const lib = P.studioLibrary.jazzhop, pairs = (lib.avoid || []).filter(p => p.some(x => lib.hooks.some(h => h.id == x)) && p.some(x => lib.intros.some(i => i.id == x)));
    assert(pairs.length > 0);
    for (const p of pairs)
        for (let seed = 1; seed <= 25; ++seed)
        {
            const hook = p.find(x => lib.hooks.some(h => h.id == x)), { trace } = songWith('jazzhop', { sHook: hook }, seed);
            assert(!p.includes(trace.studio.intro), hook + ' with ' + trace.studio.intro);
        }
});

// every section of a song: { name, bars, of(inst) -> [{ at, len, p }] }
const sections = song => { const { v, l } = layout(song); return l.sections.map((s, k) => { const first = Math.round(s.start/l.stepSamples), sec = v.sections[s.section];
    return { name: sec.name, bars: sec.bars, sec, of: inst => l.notes.filter(n => n.position == k && n.inst == inst).map(n => ({ at: n.step - first, len: Math.round(n.length/l.stepSamples), p: Math.round(n.pitch) })) }; }); };

test('the bass under a chord that comes in early is always that chord\'s root, however far it has to go', () =>
{
    // (a bass that stays a fifth or more from the next root at the push)
    const lib = P.studioLibrary.jazzhop, comp = '. . . . . . . . . . . . . . P -'.replace(/ /g, ''), low = '1 . . . . . . . . . . . . . 5 .';
    let pushed = 0;
    changed(lib, { comps: [{ id: 'test-push', verse: comp, chorus: comp, break: comp }], basses: [{ id: 'test-low', verse: low, chorus: low }], avoid: [] }, () =>
    {
        for (const loop of lib.loops)
            for (let seed = 1; seed <= 4; ++seed)
            {
                const hook = lib.hooks.find(h => h.loops.includes(loop.id) && !h.basses), { song, trace } = songWith('jazzhop', { sHook: hook.id, sLoop: loop.id, sBass: 'test-low', sComp: 'test-push' }, seed);
                sections(song).forEach((s, k) =>
                {
                    if (!/verse|chorus/.test(s.name)) return;
                    const events = trace[k].events;
                    for (const n of s.of(4).filter(n => n.at%16 == 14 && n.at < (s.bars - 1)*16))
                    {
                        const e = events.find(e => e.at == (Math.floor(n.at/16) + 1)*16);
                        ++pushed, assert.equal(mod(n.p - song.key, 12), e.chord.root, `${loop.id} seed ${seed} ${s.name} bar ${Math.floor(n.at/16) + 1}`);
                    }
                });
            }
    });
    assert(pushed > 200, 'pushes met: ' + pushed);
});

test('no option ties one part to another: a melody reroll leaves the drums and the bass, in every studio style', () =>
{
    const { seeded } = require('./load.js'), rng = seeded(31), G = require('./load.js').loadAll(['generate', 'reroll', 'musicStyles', 'studioLibrary']);
    const styles = Object.keys(G.studioLibrary);
    assert(styles.length >= 4);
    for (const style of styles)
        for (let k = 0; k < 25; ++k)
        {
            const song = G.generate(style, {}, rng), next = G.reroll(song, 'melody', rng), a = sections(song), b = sections(next);
            assert.equal(a.length, b.length);
            a.forEach((s, i) => { for (const slot of [0, 1, 2, 3, 4]) assert.deepEqual(b[i].of(slot), s.of(slot), `${style} ${k}: section ${i} slot ${slot}`); });
        }
});

test('a library of replies: the figure answers where the tune leaves it room, whole, never over the tune, and grows its lift', () =>
{
    const lib = { ...P.studioLibrary.jazzhop }, full = '. . . . . . . . 5 . 3 . 1 - . .', lift = '. . . . . . . . 5 . 3 . 5^ - . .';
    let words = 0, lifted = 0;
    changed(P.studioLibrary.jazzhop, { replies: true, hooks: lib.hooks.map(({ arps, ...h }) => h), arps: [{ id: 'test-reply', full, lift, thin: null }] }, () =>
    {
        for (let seed = 1; seed <= 12; ++seed)
        {
            let peaks = 0;
            for (const s of sections(songWith('jazzhop', { sArp: 'test-reply' }, seed).song))
            {
                if (!/verse|chorus/.test(s.name)) continue;
                const tune = s.of(5), said = s.of(7), bars = new Set(said.map(n => Math.floor(n.at/16)));
                for (const b of bars)
                {
                    const word = said.filter(n => Math.floor(n.at/16) == b);
                    assert.equal(word.length, 3, `seed ${seed} ${s.name} bar ${b + 1}: a broken reply`), ++words;
                    assert(!tune.some(x => x.at < b*16 + 14 && x.at + x.len > b*16 + 8), `seed ${seed} ${s.name} bar ${b + 1}: it talks over the tune`);
                    word[2].p > word[1].p && ++lifted;
                    assert(word[2].p <= word[1].p || peaks > 0, 'the lift waits for the second chorus');
                }
                s.name == 'chorus' && ++peaks;
            }
        }
    });
    assert(words > 40, 'replies: ' + words), assert(lifted > 5, 'lifted: ' + lifted);
});

test('a last chorus that opens bare has its tune from the first two beats: one that starts later gets the whole band at once', () =>
{
    let late = 0, bare = 0;
    for (const style of Object.keys(P.studioLibrary).filter(s => P.studioLibrary[s].finalBare)) for (let seed = 1; seed <= 120; ++seed)
    {
        const { edit } = P.generate(style, {}, seeded(seed)), hook = P.studioLibrary[style].hooks.find(h => h.id == edit.draws.sHook), line = hook.last || hook.chorus;
        bare += edit.draws.sBare;
        if (hook.strategy == 'groove' || !line || P.studioParse('line', line).notes[0].at < 8) continue;
        ++late, assert.equal(edit.draws.sBare, 0, `${style} ${seed}: ${hook.id} opens its last chorus on an empty bar`);
    }
    assert(late > 40 && bare > 150, late + ' late ones, ' + bare + ' bare');
});

test('a reply with an `again` says it in the second chorus, its first way before that and its lift after; and every written one keeps to the room of the first', () =>
{
    const way = place => Array.from({ length: 16 }, (_, i) => i == place ? 5 : '.').join(' '), lib = { ...P.studioLibrary.dnb }, places = { full: 8, again: 10, lift: 12 };
    const heard = [new Set, new Set, new Set];
    changed(P.studioLibrary.dnb, { hooks: lib.hooks.map(({ arps, ...h }) => h), arps: [{ id: 'test-again', full: way(8), again: way(10), lift: way(12), thin: null }] }, () =>
    {
        for (let seed = 1; seed <= 12; ++seed)
        {
            let peaks = 0;
            for (const s of sections(songWith('dnb', { sArp: 'test-again' }, seed).song))
                if (s.name == 'drop')
                    s.of(7).forEach(n => heard[Math.min(peaks, 2)].add(n.at%16)), ++peaks;
        }
    });
    assert.deepEqual(heard.map(x => [...x]), [[places.full], [places.again], [places.lift]]);
    // (the bars a tune leaves free were chosen for the first way: the second starts no earlier and ends no later, bar by bar)
    let written = 0;
    for (const style in P.studioLibrary) for (const arp of P.studioLibrary[style].arps || [])
    {
        if (!arp.again) continue;
        const span = text => { const line = P.studioParse('line', text), bars = []; for (const n of line.notes) { const b = n.at >> 4, at = bars[b] = bars[b] || [99, 0]; at[0] = Math.min(at[0], n.at%16), at[1] = Math.max(at[1], n.at%16 + n.len); } return { bars, of: line.bars }; };
        const a = span(arp.full), b = span(arp.again), steps = text => P.studioParse('line', text).notes.map(n => n.at).join();
        ++written, assert(P.studioLibrary[style].replies, arp.id + ': only a library of replies says it');
        assert.notEqual(steps(arp.full), steps(arp.again), arp.id + ': the same rhythm again');
        for (let bar = 0; bar < Math.max(a.of, b.of); ++bar)
        {
            const one = a.bars[bar%a.of], two = b.bars[bar%b.of];
            assert.equal(!one, !two, arp.id + ' bar ' + (bar + 1)), two && assert(two[0] >= one[0] && two[1] <= one[1], `${arp.id} bar ${bar + 1}: ${two} outside ${one}`);
        }
    }
    assert(written >= 12, 'written: ' + written);
});

test('the last chorus may have a second voice written out, and chords of its own', () =>
{
    const lib = P.studioLibrary.jazzhop, hook = lib.hooks.find(h => h.strategy == 'cell'), loop = lib.loops.find(l => l.id == hook.loops[0]);
    const line = '5_ - - - - - - - - - - - - - . .', last = Array(8).fill(loop.chords[0].split('+')[0]);
    changed(hook, { second: line }, () => changed(loop, { last }, () =>
    {
        for (let seed = 1; seed <= 6; ++seed)
        {
            const { song, trace } = songWith('jazzhop', { sHook: hook.id, sLoop: loop.id }, seed), all = sections(song), k = trace.findIndex(x => x.finale);
            assert(k > 0);
            const got = all[k].of(9);
            assert.equal(got.length, all[k].bars, 'a note a bar, as written'), assert.equal(new Set(got.map(n => n.p)).size, 1);
            assert.equal(new Set(trace[k].events.map(e => e.chord.root)).size <= 2, true, 'its own chords');
        }
    }));
});

test('a chorus turns round before a quieter section, and every other fill is the pocket\'s second', () =>
{
    const lib = P.studioLibrary.house, was = lib.pockets, pockets = was.map(p => ({ ...p, turn: { snare: '.... .... .... .xxx' }, fill: { snare: 'x... .... .... ....' }, fill2: { snare: '.x.. .... .... ....' } }));
    changed(lib, { pockets, ways: undefined }, () =>
    {
        const seen = new Set;
        for (let seed = 1; seed <= 6; ++seed)
        {
            const all = sections(songWith('house', {}, seed).song);
            let fills = 0;
            all.forEach((s, k) =>
            {
                const next = all[k + 1], end = s.of(1).filter(n => n.at >= (s.bars - 1)*16).map(n => n.at%16).join();
                if (s.name == 'drop' && next && /verse|break/.test(next.name)) assert.equal(end, '13,14,15'), seen.add('turn');
                if (/verse|break/.test(s.name) && next && next.name == 'drop') assert.equal(end, fills++%2 ? '1' : '0'), seen.add('fill' + fills%2);
            });
        }
        assert.equal(seen.size, 3, [...seen].join());
    });
});

test('breaks of other kinds: stop-time, drums and bass alone, the loop\'s own chords', () =>
{
    const lib = P.studioLibrary.jazzhop;
    const breakOf = (b, seed) => { let s; changed(lib, { ways: undefined, breaks: [{ id: 'test-break', ...b }] }, () => { s = sections(songWith('jazzhop', {}, seed).song).find(x => x.name == 'break'); }); return s; };
    for (let seed = 1; seed <= 8; ++seed)
    {
        const stop = breakOf({ chords: 'stop', bass: 'stop' }, seed), room = breakOf({ chords: 'none', bass: true, home: true, beat: 'verse', drums: ['kick', 'snare', 'hat'] }, seed);
        if (!stop) continue;
        assert([4, 6].every(i => stop.of(i).every(n => n.at%16 == 0 && n.len <= 2)), 'the one, and room');
        assert.equal(room.of(6).length, 0), assert(room.of(0).length && room.of(1).length && room.of(4).length, 'drums and bass');
    }
});

test('a layer\'s weight: drawn that much oftener', () =>
{
    const lib = P.studioLibrary.house, { seeded } = require('./load.js'), n = {};
    changed(lib, { forms: lib.forms.map((x, i) => i ? x : { ...x, weight: 4 }) }, () =>
    {
        for (let seed = 1; seed <= 600; ++seed) { const { sForm } = P.musicStyles.house.parts.form(seeded(seed), { studio: 1 }); n[sForm] = (n[sForm] || 0) + 1; }
    });
    const [first, ...rest] = lib.forms.map(x => n[x.id] || 0);
    assert(first > 2.5*Math.max(...rest), JSON.stringify(n));
});

test('the last chorus may have a chord rhythm of its own', () =>
{
    const lib = P.studioLibrary.house, last = 'X... .... .... ....';
    changed(lib, { comps: lib.comps.map(c => ({ ...c, last })) }, () =>
    {
        for (let seed = 1; seed <= 5; ++seed)
        {
            const { song, trace } = songWith('house', {}, seed), all = sections(song);
            trace.forEach((x, k) => x.peak && (x.finale ? assert(all[k].of(6).every(n => n.at%16 == 0), 'its own') : assert(all[k].of(6).some(n => n.at%16), 'the others keep theirs')));
        }
    });
});

test('an arp keeps its shape: no bar of it is broken by a note an octave out', () =>
{
    // (over random songs: a bar as played against the same bar as written, each note moved by the same octaves)
    const { seeded } = require('./load.js');
    for (const style of ['synthwave', 'house', 'lofi'])
    {
        let bars = 0, broken = 0;
        // (Lo-fi's arp mostly answers in a note or two, and its breaks sing: more songs, for as many whole bars)
        for (let seed = 1; seed <= (style == 'lofi' ? 240 : 60); ++seed)
        {
            const song = P.generate(style, {}, seeded(seed)), arp = P.studioLibrary[style].arps.find(a => a.id == P.arrangeLast().studio.arp), home = P.musicScales[song.edit.draws.scale];
            // (each written pattern: step in the bar -> its height in semitones, near enough)
            const lines = [arp.full, arp.thin, arp.lift].filter(Boolean).map(x => P.studioParse('line', x)), height = n => (n.degree - 1)*12/7 + 12*n.octave;
            for (const s of sections(song))
                for (let b = 0; b < s.bars; ++b)
                {
                    const got = s.of(7).filter(n => Math.floor(n.at/16) == b);
                    if (got.length < 3) continue;
                    // how far apart the notes of the bar were moved, by the written bar that explains it best
                    const spread = Math.min(...lines.flatMap(l => [...Array(l.bars).keys()].map(w =>
                    {
                        const moved = got.map(n => { const x = l.notes.find(y => y.at == w*16 + n.at%16); return x ? n.p - height(x) : NaN; });
                        return moved.some(Number.isNaN) ? Infinity : Math.max(...moved) - Math.min(...moved);
                    })));
                    spread < Infinity && (++bars, spread > 9 && ++broken);
                }
        }
        assert(bars > 150, `${style}: ${bars} bars`), assert(broken/bars < .03, `${style}: ${broken} of ${bars} bars`);
    }
});

// ---- what the first reader of Drum and bass found, 2026-12-23: each of these was so in the finished styles too

test('a bass riff keeps its shape: a note of it that would stand among the chords is cut short, not dropped an octave', () =>
{
    const lib = P.studioLibrary.synthwave, riff = '1! - . . 1^ - - . 7 - - . 5 - - .';
    let bars = 0, cut = 0;
    changed(lib, { basses: [{ id: 'test-riff', feel: ['neon', 'dusk', 'night'], verse: riff, chorus: riff }], avoid: [], comps: lib.comps.map(c => ({ ...c, verse: 'X---------------', chorus: 'X---------------', lift: undefined, last: undefined })), hooks: lib.hooks.map(({ basses, ...h }) => h) }, () =>
    {
        for (let seed = 1; seed <= 40; ++seed)
            for (const s of sections(P.generate('synthwave', {}, seeded(seed))))
            {
                if (s.name != 'chorus') continue;
                const bass = s.of(4);
                for (let b = 0; b < s.bars - 1; ++b)
                {
                    const [one, top, seventh, fifth] = bass.filter(n => Math.floor(n.at/16) == b);
                    if (!fifth) continue;
                    ++bars, assert(top.p - one.p == 12 && seventh.p < top.p && fifth.p < seventh.p && fifth.p > one.p, `seed ${seed} bar ${b + 1}: ${[one, top, seventh, fifth].map(n => n.p)}`);
                    top.len <= 2 && ++cut;
                }
            }
    });
    assert(bars > 150, bars + ' bars'), assert(cut > 20, cut + ' cut short');
});

test('a build of four bars is the end of the climb, not its beginning', () =>
{
    const lib = P.studioLibrary.dnb, steady = 'x...............', roll = 'x.x.x.x.x.x.x.x.';
    let heard = 0;
    changed(lib, { pull: null, ways: undefined, pockets: lib.pockets.map(p => ({ ...p, build: { ...p.build, snare: [...Array(5).fill(steady), ...Array(3).fill(roll)].join('|') } })) }, () =>
    {
        for (let seed = 1; seed <= 40; ++seed)
            for (const s of sections(P.generate('dnb', {}, seeded(seed))))
                if (s.name == 'build' && s.bars == 4)
                    ++heard, assert.deepStrictEqual([0, 1, 2, 3].map(b => s.of(1).filter(n => Math.floor(n.at/16) == b).length), [1, 8, 8, 8]);
    });
    assert(heard > 5, heard + ' short builds');
});

test('a chord voice the tune rubs is silent only while the tune is there', () =>
{
    const parts = { chords: [{ step: 0, len: 16, vel: .8, pitch: 0 }, { step: 0, len: 16, vel: .8, pitch: 4 }], lead: [{ step: 6, len: 4, vel: .8, pitch: 11 }], arp: [], bass: [] };
    const chord = { root: 0, tones: [0, 4, 7], pad: [0, 4, 7], intervals: [0, 4, 7] };
    P.studioClean(parts, () => chord, 0, () => false);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(parts.chords.map(v => [v.pitch, v.step, v.len]))), [[0, 0, 6], [0, 10, 6], [4, 0, 16]]);
});

// ---- what the first reader of Techno found, 2026-12-23

const named = (sections, more = {}) => ({ forms: [{ id: 'test-form', sections }], ...more });
const all = 'kick snare hat perc bass lead chords';

test('avoid keeps a tune from the chords, the drums and the bass it names, in a draw and in every reroll', () =>
{
    const lib = P.studioLibrary.techno, G = require('./load.js').loadAll(['generate', 'reroll', 'studioLibrary', 'studioResolve', 'studioFits']), L = G.studioLibrary.techno;
    const hooks = lib.hooks.map(h => h.id), comp = lib.comps[0].id, pocket = lib.pockets[0].id, bass = lib.basses[0].id, half = hooks.filter((h, i) => i%2);
    L.avoid = [...half.flatMap(h => [[h, comp], [h, pocket], [h, bass]])];
    const fights = d => half.includes(d.sHook) && (d.sComp == comp || d.sPocket == pocket || d.sBass == bass), rng = seeded(5);
    let met = 0, kept = 0;
    for (let k = 0; k < 150; ++k)
    {
        const song = G.generate('techno', {}, rng);
        assert(!fights(song.edit.draws), 'drawn together'), half.includes(song.edit.draws.sHook) && ++met;
        for (const part of ['drums', 'chords'])
        {
            // (a reroll is always heard: where the layer it had is the only other one that fits, the fight is the lesser evil)
            const [layers, own, bad] = part == 'drums' ? [L.pockets, 'sPocket', pocket] : [L.comps, 'sComp', comp], loop = G.studioResolve(L, song.edit.draws).loop;
            if (!layers.some(x => G.studioFits(x, loop) && x.id != bad && x.id != song.edit.draws[own]))
                continue;
            ++kept, assert(!fights(G.reroll(song, part, rng).edit.draws), part + ' rerolled into a fight');
        }
    }
    assert(met > 30, met + ' songs with such a tune'), assert(kept > 200, kept + ' rerolls');
});

test('a section that names its parts: its last drop has the second voice written for it, and with no tune the arp leads', () =>
{
    const lib = P.studioLibrary.techno, line = '5_ - - - . . . . . . . . . . . .', cells = lib.hooks.filter(h => h.strategy != 'groove');
    const form = named([['groove', 8, { with: 'kick bass lead' }], ['drop', 8, { with: all, play: 'chorus' }], ['final', 8, { with: all + ' second', play: 'lift' }]]);
    changed(lib, { ...form, hooks: cells.map(h => ({ ...h, second: line })) }, () =>
    {
        for (let seed = 1; seed <= 10; ++seed)
        {
            const last = sections(P.generate('techno', {}, seeded(seed))).filter(s => s.name == 'drop').pop();
            assert.deepStrictEqual(last.of(9).map(n => n.at), [0, 16, 32, 48, 64, 80, 96, 112], 'seed ' + seed);
        }
    });
    // (Techno has no hook without a tune of its own any more: four are made of it here)
    const rest = '. . . . . . . . . . . . . . . . | ', still = cells.slice(0, 4).map(h => ({ ...h, strategy: 'groove', verse: null, verse2: undefined, again: undefined, last: undefined, second: undefined, chorus: rest.repeat(3) + '. . . . 1! - - - . . . . . . . .' }));
    changed(lib, { ...form, hooks: still, loops: lib.loops.filter(l => still.some(h => h.loops.includes(l.id))) }, () =>
    {
        for (let seed = 1; seed <= 10; ++seed)
            for (const s of sections(P.generate('techno', {}, seeded(seed))))
                s.name == 'groove' && assert(s.of(7).length > 4, `seed ${seed}: nothing leads the groove`), s.name == 'drop' && s.of(9).length && assert.fail('a held voice in the place of the arp');
    });
});

test('a section that names its parts: enter brings one in later; a fill brings no kick where there is none', () =>
{
    const lib = P.studioLibrary.techno;
    changed(lib, named([['groove', 8, { with: 'kick hat perc bass lead', enter: { hat: 4 } }], ['build', 4, { with: 'snare hat lead chords fill' }], ['final', 8, { with: all, play: 'lift' }]]), () =>
    {
        for (let seed = 1; seed <= 10; ++seed)
        {
            const [groove, build] = sections(P.generate('techno', {}, seeded(seed)));
            assert(groove.of(2).length && groove.of(2).every(n => n.at >= 64), 'the hat waits'), assert(groove.of(0).some(n => n.at < 16));
            assert.strictEqual(build.of(0).length, 0, `seed ${seed}: the build's fill has a kick`);
        }
    });
});

test('a bass has a line of its own for the choruses between the first and the last', () =>
{
    for (const style of ['synthwave', 'techno'])
    {
        const lib = P.studioLibrary[style], bar = i => [...Array(16).keys()].map(k => k == i ? '1!' : '.').join(' ');
        const bass = { id: 'test-again', verse: bar(0), chorus: bar(2), again: bar(4), lift: bar(6) }, peak = { with: all, play: 'chorus' };
        const sections8 = style == 'techno' ? [['groove', 8, { with: all }], ['drop', 8, peak], ['break', 4], ['drop', 8, peak], ['final', 8, { with: all, play: 'lift' }]] : [['intro', 4], ['chorus', 8], ['verse', 8], ['chorus', 8], ['break', 4], ['final', 8]];
        changed(lib, { basses: [bass], avoid: [], finalBare: 0, forms: [{ id: 'test-form', sections: sections8 }], hooks: lib.hooks.map(({ basses, ...h }) => h), comps: lib.comps.map(c => ({ ...c, verse: 'X---------------', chorus: 'X---------------', lift: undefined, last: undefined })) }, () =>
        {
            for (let seed = 1; seed <= 5; ++seed)
                assert.deepStrictEqual(sections(P.generate(style, {}, seeded(seed))).filter(s => /chorus|drop/.test(s.name)).map(s => s.of(4)[0].at), [2, 4, 6], style + ' ' + seed);
        });
    }
});

test('where there is no tune the arp does not duck under the odd word', () =>
{
    const make = () => ({ chords: [], bass: [], lead: [{ step: 0, len: 2, vel: .8, pitch: 7 }], arp: [0, 4, 8, 12].map(step => ({ step, len: 2, vel: .8, pitch: 12 })) }), chord = { root: 0, tones: [0, 4, 7], pad: [0, 4, 7], intervals: [0, 4, 7] };
    const tune = make(), none = make();
    P.studioClean(tune, () => chord, 0, () => false), P.studioClean(none, () => chord, 0, () => false, false, true);
    assert(tune.arp.every(n => n.pitch == 0), 'under a tune'), assert(none.arp.every(n => n.pitch == 12) && none.arp.length == 4, 'on its own');
});

test('a style of held chords (tie) strikes no voice again at a bar line that it already holds', () =>
{
    const lib = P.studioLibrary.ambient, struck = tie =>
    {
        let n = 0;
        changed(lib, { tie }, () =>
        {
            for (let seed = 1; seed <= 12; ++seed)
                for (const s of sections(P.generate('ambient', {}, seeded(seed))))
                    s.name == 'ending' || (n += s.of(6).filter(x => x.at%16 == 0 && s.of(6).some(y => y.p == x.p && y.at + y.len == x.at)).length);
        });
        return n;
    };
    assert.strictEqual(struck(true), 0), assert(struck(false) > 100);
});

// ---- what the first reader of Ambient found, 2026-12-23

test('where a break has no bass, each chord sounds its root', () =>
{
    for (const style of ['synthwave', 'house'])
    {
        const lib = P.studioLibrary[style];
        let hits = 0, bare = 0;
        changed(lib, { breaks: [{ id: 'test-break', chords: 'hold' }] }, () =>
        {
            for (let seed = 1; seed <= 25; ++seed)
            {
                const song = P.generate(style, {}, seeded(seed)), trace = P.arrangeLast();
                sections(song).forEach((s, i) =>
                {
                    if (s.name != 'break') return;
                    for (const e of trace[i].events)
                    {
                        // (a way into the chorus may give the last bar a bass of its own, which has the root)
                        // (a chord rolled up note by note is all there half a bar on)
                        const on = s.of(6).filter(n => n.at <= e.at + 2 && n.at + n.len > e.at + 2 || n.at >= e.at && n.at <= e.at + 8), under = s.of(4).some(n => n.at < e.at + 16 && n.at + n.len > e.at);
                        on.length > 1 && !under && (++hits, on.some(n => mod(n.p - song.key, 12) == e.chord.root) || ++bare);
                    }
                });
            }
        });
        assert(hits > 80, hits + ' chords'), assert(bare/hits < (style == 'house' ? .02 : .05), `${style}: ${bare} of ${hits} chords without their root`);
    }
});

test('arpRuns: a figure of three bars goes on from section to section; a fade keeps the filter where it was', () =>
{
    const lib = P.studioLibrary.ambient, bar = i => [...Array(16).keys()].map(k => k == i ? '1' : '.').join(' '), full = [0, 4, 8].map(bar).join(' | ');
    const form = [['groove', 4, { with: 'chords arp', filter: { chords: [.3, .4] } }], ['groove', 8, { with: 'chords bass arp' }], ['groove', 8, { with: 'chords arp', filter: { chords: [.9, .5] } }]];
    changed(lib, { arps: [{ id: 'test-run', full, thin: null }], forms: [{ id: 'test-form', sections: form }], hooks: lib.hooks.map(({ arps, ...h }) => h) }, () =>
    {
        for (let seed = 1; seed <= 6; ++seed)
        {
            const song = P.generate('ambient', {}, seeded(seed)), all = sections(song), starts = [0, 4, 12];
            for (const [i, start] of starts.entries())
                for (const n of all[i].of(7))
                    assert.strictEqual(n.at%16, 4*((start + Math.floor(n.at/16))%3), `seed ${seed}, section ${i}`);
            const cut = s => s.auto.find(a => a.inst == 6 && a.param == 'cutoff').points, [last, end] = song.sections.slice(-2);
            assert.strictEqual(cut(end)[0][1], cut(last)[cut(last).length - 1][1]), assert(end.gain[0] <= last.gain[1]);
        }
    });
});

// ---- what the first reader of Chiptune found, 2026-12-23

const lineOf = notes => notes.map(n => n.at + ':' + n.p).join(' ');

test('a song whose chorus comes first still sings the verse\'s own line, and its second verse the other', () =>
{
    const lib = P.studioLibrary.chiptune;
    changed(lib, { forms: [{ id: 'test-form', sections: [['chorus', 8], ['verse', 8], ['chorus', 8], ['verse', 8], ['final', 8]] }] }, () =>
    {
        for (const hook of lib.hooks.filter(h => h.verse && h.verse2 && h.verse != h.verse2).slice(0, 8))
        {
            const verses = sections(songWith('chiptune', { sForm: 'test-form', sHook: hook.id, sLoop: hook.loops[0] }, 5).song).filter(s => s.name == 'verse');
            assert.strictEqual(verses.length, 2);
            const want = text => P.studioParse('line', text).notes.map(n => n.at);
            assert.deepStrictEqual(verses[0].of(5).map(n => n.at), want(hook.verse), hook.id);
            assert.deepStrictEqual(verses[1].of(5).map(n => n.at), want(hook.verse2), hook.id);
            assert.notStrictEqual(lineOf(verses[0].of(5)), lineOf(verses[1].of(5)), hook.id);
        }
    });
});

test('four bars of stop-time go on with the tune, and a break hands a verse over on the snare', () =>
{
    const lib = P.studioLibrary.chiptune;
    changed(lib, { forms: [{ id: 'test-form', sections: [['intro', 4], ['verse', 8], ['chorus', 8], ['break', 4], ['verse', 8], ['final', 8]] }], breaks: [{ id: 'test-break', chords: 'stop', lead: true, drums: ['hat'] }] }, () =>
    {
        let filled = 0, n = 0;
        for (let seed = 1; seed <= 20; ++seed)
        {
            const s = sections(P.generate('chiptune', {}, seeded(seed))).find(x => x.name == 'break');
            ++n, s.of(5).some(x => x.at >= 32) && ++filled;
            assert(s.of(1).some(x => x.at >= 56), `seed ${seed}: nothing on the snare in the last half bar`);
            assert(s.of(1).every(x => x.at >= 56), `seed ${seed}: the snare only hands over`);
        }
        assert(filled >= n*.7, `${filled} of ${n} breaks have the tune in their second half`);
    });
});

// the song's last word, over its last chord, and the tune's note before it (a run-out says the opening first: run 17)
const lastWord = all => { const end = all[all.length - 1], at = Math.max(0, ...end.of(6).map(x => x.at)) >= 32 ? 32 : 0, tune = all.flatMap(s => s.of(5).sort((a, b) => a.at - b.at)), word = end.of(5).find(x => x.at >= at); return { at, word, before: tune[tune.length - (word ? 2 : 1)] }; };

test('the ending\'s last word stays in the tune\'s lane, and the arp leaves a knocked note alone', () =>
{
    let high = 0, up = 0, stutter = 0, knocks = 0;
    for (const style of ['chiptune', 'synthwave', 'house'])
        for (let seed = 1; seed <= 25; ++seed)
        {
            const song = P.generate(style, {}, seeded(seed)), all = sections(song), top = P.studioLibrary[style].registers.lead[1] - 3;
            // (higher only to go home, and never higher than the tune has just been, or than its lane)
            const { word, before } = lastWord(all);
            for (const n of word ? [word] : []) n.p > top && (++up, ((Math.round(n.p) - song.key)%12 + 12)%12 || n.p > before.p || n.p > top + 3) && ++high;
            if (P.arrangeLast().studio.strategy == 'groove') continue;
            for (const s of all)
            {
                const tune = s.of(5).sort((a, b) => a.at - b.at), arp = s.of(7);
                tune.forEach((x, i) =>
                {
                    const y = tune[i + 1];
                    if (!y || y.p != x.p || y.at - x.at > 4) return;
                    ++knocks, arp.some(a => a.p == x.p && a.at > x.at && a.at < y.at) && ++stutter;
                });
            }
        }
    assert(knocks > 200, knocks + ' knocks'), assert.strictEqual(high, 0, 'endings over the lane'), assert(up <= 8, up + ' of 75 endings near the top of the lane'), assert.strictEqual(stutter, 0, 'arp notes inside a knock');
});

test('verseArp: a song that opens on its verse has the thin arp from its first bars', () =>
{
    const lib = P.studioLibrary.chiptune;
    changed(lib, { forms: [{ id: 'test-form', sections: [['verse', 8], ['chorus', 8], ['final', 8]] }] }, () =>
    {
        let some = 0, n = 0;
        for (let seed = 1; seed <= 20; ++seed)
            ++n, sections(P.generate('chiptune', {}, seeded(seed)))[0].of(7).some(x => x.at < 64) && ++some;
        assert(some >= n*.7, `${some} of ${n}`);
    });
});

test('a third drop is not the second one again: its bass and its chords move on halfway', () =>
{
    const lib = P.studioLibrary.dnb;
    for (const id of ['quick', 'hookfirst', 'straight'])
        changed(lib, { forms: lib.forms.filter(f => f.id == id) }, () =>
        {
            let share = 0, n = 0;
            for (let seed = 1; seed <= 12; ++seed)
            {
                const drops = sections(P.generate('dnb', {}, seeded(seed))).filter(s => s.name == 'drop'), bass = s => s.of(4).filter(x => x.at < 128).map(x => x.at + ':' + x.p), was = bass(drops[1]), now = bass(drops[2]);
                assert(drops.length >= 4), ++n, share += now.filter(x => was.includes(x)).length/now.length;
            }
            assert(share/n < .7, `${id}: ${(100*share/n).toFixed(0)}% of the third drop's bass is the second's`);
        });
});

// ---- one keyboard: a solo piano (run 17)

test('hands: no key struck twice at once or under the tune, one pedal that lifts at every chord, a slowing end, no filters', () =>
{
    const lib = P.studioLibrary.ambient, grand = (gain, pan) => ({ type: 'piano', knobs: [.4, .3, .6], vol: gain, pan, pedalGroup: 1, voiceRev: 2, level: 1 });
    const palette = { name: 'Test Grand', bass: grand(1, -.2), chords: grand(.8, -.1), arp: grand(.8, .1), lead: grand(1.2, .16), second: grand(.7, .1) };
    changed(lib, { palettes: [palette], hands: { rubato: [.02, .04], ritard: .3 }, fade: undefined, tie: undefined }, () =>
    {
        for (let seed = 1; seed <= 10; ++seed)
        {
            const song = P.generate('ambient', {}, seeded(seed)), { v, l } = layout(song), names = v.order.map(i => v.sections[i]);
            assert(v.sections.every(s => !(s.auto || []).some(a => a.param == 'cutoff')), 'no filter on a piano');
            assert(names.slice(0, -2).every(s => s.timeMap && s.timeMap.phrase == 4 && s.timeMap.amount >= .02), 'every section breathes');
            assert(names[names.length - 2].ritard > 0, 'the last one slows');
            const struck = new Set;
            for (const n of l.notes)
            {
                const k = n.position + ':' + n.step + ':' + n.pitch;
                assert(!struck.has(k), `seed ${seed}: ${k} struck twice`), struck.add(k);
            }
            const pedals = l.pedals[1];
            assert(pedals && pedals.length > names.reduce((a, s) => a + s.bars, 0)*.8, `seed ${seed}: ${pedals && pedals.length} pedals`);
            // no pedal across a chord change
            l.sections.forEach((s, k) =>
            {
                const sec = v.sections[s.section];
                if (k < l.sections.length - 1)
                    assert(!pedals.some(([a, b]) => a < s.start - 10 && b > s.start + 10), `seed ${seed}: a pedal held into section ${k}`);
            });
        }
    });
});

// ---- what the second reader of Drum and bass found, 2026-12-23

test('the song\'s last word is home where home is a step away, and never falls more than a fifth', () =>
{
    let n = 0, fell = 0, home = 0, near = 0;
    for (const style of ['dnb', 'synthwave', 'house', 'lofi'])
        for (let seed = 1; seed <= 25; ++seed)
        {
            const song = P.generate(style, {}, seeded(seed));
            if (P.arrangeLast().studio.strategy == 'groove') continue;
            const all = sections(song), { at, word, before } = lastWord(all);
            if (!word || !before) continue;
            const from = before.p;
            ++n, from - word.p > 7 && ++fell;
            // (over a chord with a major seventh the home note would rub; and home may be above the lane)
            const d = mod(from - song.key, 12), to = from - (d > 6 ? d - 12 : d), rubs = all[all.length - 1].of(6).some(x => x.at >= at && mod(x.p - song.key, 12) == 11);
            Math.abs(from - to) <= 2 && !rubs && to <= P.studioLibrary[style].registers.lead[1] - 3 && (++near, mod(word.p - song.key, 12) == 0 && ++home);
        }
    assert(n > 70, n + ' endings'), assert.strictEqual(fell, 0, 'falls'), assert(near > 15 && home/near > .85, `${home} of ${near} near home go home`);
});

test('pockets.again: the second drop has drums of its own; a turn hands a verse to a break; the tune comes back in the return', () =>
{
    const lib = P.studioLibrary.dnb, rows = { kick: 'X...............', snare: '....X.......X.xx' };
    const pockets = lib.pockets.map(p => ({ ...p, again: rows, turn: { snare: 'xxxxXxxxXxxxXxxx' } }));
    const back = { with: 'kick snare hat bass lead chords arp', play: 'lift', tune: 'again', enter: { chords: 4, arp: 4, lead: 4 } };
    changed(lib, { pockets, forms: [{ id: 'test-form', sections: [['intro', 4], ['drop', 8], ['drop', 8], ['verse', 8], ['break', 8], ['build', 4], ['drop', 8, back], ['final', 8]] }] }, () =>
    {
        let sung = 0, n = 0;
        for (let seed = 1; seed <= 12; ++seed)
        {
            const all = sections(P.generate('dnb', {}, seeded(seed))), drops = all.filter(s => s.name == 'drop'), verse = all.find(s => s.name == 'verse');
            assert.strictEqual(drops[1].of(0).filter(x => x.at < 112).length, 7, 'one kick a bar in the second drop');
            assert(drops[0].of(0).length > 8, 'the first drop keeps its own');
            assert.strictEqual(verse.of(1).filter(x => x.at >= 112).length, 16, 'the turn before the break');
            if (P.arrangeLast().studio.strategy == 'groove') continue;
            const tune = drops[2].of(5);
            assert(tune.every(x => x.at >= 64), 'the riff comes back first'), ++n, tune.length > 1 && ++sung;
        }
        assert(sung == n && n > 5, `${sung} of ${n}`);
    });
});

test('intros.soon: after a groove the first verse sings at once', () =>
{
    const lib = P.studioLibrary.synthwave, form = [{ id: 'test-form', sections: [['intro', 4], ['verse', 8], ['chorus', 8], ['final', 8]] }], first = soon =>
    {
        const at = [];
        changed(lib, { verseSoon: false, forms: form, hooks: lib.hooks.filter(h => h.strategy != 'groove'), intros: lib.intros.map(x => ({ ...x, soon })) }, () =>
        {
            for (let seed = 1; seed <= 12; ++seed)
            {
                const tune = sections(P.generate('synthwave', {}, seeded(seed))).find(s => s.name == 'verse').of(5);
                tune.length && at.push(Math.min(...tune.map(x => x.at)));
            }
        });
        return at;
    };
    assert(first(false).every(x => x >= 64)), assert(first(true).filter(x => x < 32).length > first(true).length*.8);
});

test('one keyboard: the last chord lies under the tune\'s last note, in reach, and is still a chord', () =>
{
    let n = 0;
    for (let seed = 1; seed <= 80; ++seed)
    {
        const song = P.songValidate(P.generate('piano', {}, seeded(seed))), l = P.songLayout(song), last = l.sections[l.sections.length - 1].position ?? l.sections.length - 1;
        const at = l.notes.filter(x => x.position == last), tune = at.filter(x => x.inst == 5), chord = at.filter(x => x.inst == 6).map(x => x.pitch);
        if (!tune.length)
            continue;
        ++n;
        assert.ok(chord.length >= 2, `seed ${seed}: ${chord.length} notes under it`);
        assert.ok(Math.max(...chord) < tune[0].pitch, `seed ${seed}: ${chord} over ${tune[0].pitch}`);
        assert.ok(tune[0].pitch - Math.min(...chord) <= 16, `seed ${seed}: ${chord} under ${tune[0].pitch}, a wide hand`);
    }
    assert.ok(n > 40, n + ' endings with a last word');
});

test('Piano: the soft ending closes on the chord the last chorus closes on, no bar of a verse is a tune over one note, no break is empty', () =>
{
    const pc = (p, song) => ((Math.round(p) - song.key)%12 + 12)%12;
    let thin = 0, bars = 0, soft = 0;
    for (let seed = 1; seed <= 80; ++seed)
    {
        const song = P.songValidate(P.generate('piano', {}, seeded(seed))), l = P.songLayout(song), B = l.barSteps, secs = l.sections.map((s, k) => ({ sec: song.sections[s.section], k, at: Math.round(s.start/l.stepSamples) }));
        const inBar = ({ k, first }, b, inst) => l.notes.filter(x => x.position == k && x.inst == inst && Math.floor((x.step - first)/B) == b);
        const first = k => l.notes.filter(x => x.position < k).length ? secs.slice(0, k).reduce((n, s) => n + s.sec.bars*B, 0) : 0;
        const list = secs.map(s => ({ ...s, first: first(s.k) })), ending = list[list.length - 1], outro = list[list.length - 2], final = list[list.length - 3];
        const chord = (s, b) => [...new Set([4, 6].flatMap(i => inBar(s, b, i)).map(x => pc(x.pitch, song)))].sort().join();
        assert.strictEqual(ending.sec.name, 'ending');
        if (outro.sec.name == 'groove')
        {
            ++soft;
            const low = s => pc(inBar(s, s.sec.bars - 1, 4)[0].pitch, song);
            assert.strictEqual(low(outro), low(final), `seed ${seed}: the bass under the last soft bar`);
        }
        for (const s of list.filter(x => x.sec.name == 'verse'))
            for (let b = 0; b < s.sec.bars; ++b)
                ++bars, new Set(inBar(s, b, 6).map(x => x.pitch)).size < 2 && ++thin;
        for (const s of list.filter(x => x.sec.name == 'break'))
            assert.ok([...Array(s.sec.bars).keys()].some(b => inBar(s, b, 5).length + inBar(s, b, 7).length), `seed ${seed}: nothing speaks in the break`);
    }
    assert.ok(soft > 10, soft + ' soft endings');
    assert.ok(thin <= .02*bars, `${thin} of ${bars} verse bars with one inner note or none`);
});

// ---- the reading of five styles
const five = (style, count, each) => { for (let seed = 1; seed <= count; ++seed) { const song = P.songValidate(P.generate(style, {}, seeded(seed))); each(song, P.arrangeLast().studio, seed); } };
const isPeak = s => /^(chorus|drop|final)$/.test(s.name);

test('the last word goes home where home is a step away, and nothing in the last chord rubs it', () =>
{
    for (const style of ['lofi', 'jazzhop', 'house'])
    {
        let near = 0, home = 0;
        five(style, 60, (song, s) =>
        {
            const all = sections(song), end = all[all.length - 1], { at, word, before } = lastWord(all);
            if (!word || !before || s.strategy == 'groove') return;
            const off = ((Math.round(before.p) - song.key)%12 + 12)%12;
            if (off > 2 && off < 10) return;
            ++near, ((Math.round(word.p) - song.key)%12 + 12)%12 == 0 && ++home;
            assert(!end.of(6).some(x => x.at >= at && [1, 11].includes(((Math.round(x.p - word.p))%12 + 12)%12)), 'a rub under the last word');
        });
        assert(home >= .65*near, `${style}: ${home} of ${near} songs a step from home go there`);
    }
});

test('a song without a tune has its arp from the first bar of every drop and verse that has one', () =>
{
    // (House and Techno have no such songs)
    for (const [style, name] of [['dnb', isPeak], ['lofi', s => s.name == 'verse']])
    {
        let n = 0;
        five(style, 150, (song, s, seed) =>
        {
            if (s.strategy != 'groove') return;
            for (const x of sections(song).filter(name))
                // (a last drop may open bare)
                x.name != 'final' && (++n, assert(x.of(7).concat(x.of(5)).some(y => y.at < 32), `${style} ${seed} ${x.name}: nothing leads in its first two bars`));
        });
        assert(n > 10, style + ' ' + n);
    }
});

test('an arp the introduction played goes on into the first verse; a word before a chorus is said whole', () =>
{
    let n = 0;
    five('house', 120, (song, s, seed) =>
    {
        const all = sections(song), k = all.findIndex(x => x.name == 'verse');
        if (k != 1 || all[0].name != 'intro' || !all[0].of(7).length || !all[1].of(7).length) return;
        ++n, assert(all[1].of(7).some(y => y.at < 64), `house ${seed}: the arp leaves with the introduction`);
    });
    assert(n > 5, n + ' introductions with an arp');
    let words = 0, stray = 0;
    five('lofi', 120, song =>
    {
        const all = sections(song);
        all.forEach((x, i) =>
        {
            if (!all[i + 1] || !isPeak(all[i + 1]) || isPeak(x)) return;
            const last = x.of(7).filter(y => y.at >= (x.bars - 1)*16);
            last.length && (++words, last.length == 1 && ++stray);
        });
    });
    assert(stray <= 3, `${stray} of ${words} last bars with one stray note`);
});

test('Piano: the last chorus puts octaves under the tune\'s long notes, softer than it, and no semitone against a chord', () =>
{
    let long = 0, under = 0, songs = 0;
    for (let seed = 1; seed <= 60; ++seed)
    {
        const song = P.songValidate(P.generate('piano', {}, seeded(seed))), l = P.songLayout(song), k = l.sections.map(s => song.sections[s.section].name).lastIndexOf('chorus'), at = l.notes.filter(x => x.position == k);
        let here = 0;
        for (const x of at.filter(x => x.inst == 5 && x.length/l.stepSamples >= 5.5))
        {
            const low = at.find(y => y.inst == 9 && y.step == x.step && Math.round(x.pitch - y.pitch) == 12);
            ++long;
            if (!low) continue;
            ++under, ++here;
            assert.ok(!at.some(y => y.inst == 6 && y.step == x.step && Math.abs(Math.round(y.pitch - low.pitch)) == 1), `seed ${seed}: a semitone in the hand`);
        }
        here > 2 && ++songs;
    }
    assert.ok(under >= .6*long && songs >= 45, `${under} of ${long} long notes, ${songs} of 60 songs`);
});

// ---- the reading of three styles
test('Chiptune: the last chorus runs as full as the one before it; its stop-time break lands its tune', () =>
{
    let thin = 0, songs = 0, cut = 0, breaks = 0;
    five('chiptune', 100, (song, s) =>
    {
        const all = sections(song), peaks = all.filter(isPeak), run = x => { let n = 0; for (let b = 2; b < 8; ++b) n += new Set([6, 7, 9].flatMap(i => x.of(i)).filter(y => y.at >> 4 == b).map(y => y.at)).size; return n/6; };
        if (peaks.length > 1) ++songs, run(peaks[peaks.length - 1]) < run(peaks[peaks.length - 2]) - 2 && ++thin;
        if (s.breakdown != 'chi-k2') return;
        const tune = all.find(x => x.name == 'break').of(5).filter(y => y.at >= 32).pop();
        tune && (++breaks, tune.len < 3 && ++cut);
    });
    assert(songs > 90 && thin <= 5, `${thin} of ${songs} last choruses thinner`);
    assert(breaks > 15 && cut <= .15*breaks, `${cut} of ${breaks} breaks stop on a clipped note`);
});

test('Ambient: the last note is near the one just sung, and no opening has a hole in it', () =>
{
    let far = 0, songs = 0, holes = 0;
    for (let seed = 1; seed <= 100; ++seed)
    {
        const song = P.songValidate(P.generate('ambient', {}, seeded(seed))), all = sections(song), sung = all.flatMap(x => x.of(5)), word = all[all.length - 1].of(5).length && sung.pop(), before = sung.pop();
        // (the song's last two notes: an ending may say the tune's opening once more before its last word)
        word && before && (++songs, Math.abs(word.p - before.p) > 5 && ++far);
        const l = P.songLayout(song), notes = l.notes.filter(x => x.inst > 3 && x.step < 8*l.barSteps).sort((a, b) => a.step - b.step);
        let end = 0, hole = false;
        for (const n of notes) hole ||= (n.time - end)/P.musicRate > 1, end = Math.max(end, n.time + n.length);
        hole && ++holes;
    }
    assert(songs > 80 && far <= 3, `${far} of ${songs} last notes leap a sixth or more`);
    assert.strictEqual(holes, 0, 'openings with a silence over a second');
});

test('a run of arp keeps running under a low tune: past a quarter of a bar, a note over it is the chord tone below', () =>
{
    const chord = P.studioBar('i', P.musicScales.minor), clean = (figure, tune, replies = false) =>
    {
        const parts = { arp: [...Array(16).keys()].map(step => ({ step, len: 1, vel: .8, pitch: figure[step%figure.length] })), lead: [{ step: 0, len: 16, vel: .9, pitch: tune }], chords: [] };
        P.studioClean(parts, () => chord, 0, () => false, replies);
        return parts.arp;
    };
    // (an octave down it would stand in the bass, so it stays, and six of its sixteen are over the tune)
    const run = clean([12, 7, 3], 7);
    assert.strictEqual(run.length, 16, 'the run has no holes');
    assert(run.every(x => x.pitch <= 7 && [0, 3, 7].includes(mod(x.pitch, 12))), 'under the tune, on the chord: ' + run.map(x => x.pitch));
    assert(run.filter(x => x.step%3).every(x => x.pitch == [12, 7, 3][x.step%3]), 'the rest of the figure is as written');
    // (a note or two is left out, as before: a figure with a breath in it)
    assert.strictEqual(clean([12, 7, 3, 0, 3, 7, 3, 0], 7).length, 14, 'two of sixteen are left out');
    let holes = 0, songs = 0;
    five('chiptune', 100, song =>
    {
        ++songs, sections(song).filter(isPeak).some(x =>
        {
            const count = [...Array(x.bars).keys()].map(b => x.of(7).filter(n => n.at >> 4 == b).length), usual = Math.max(...count);
            return usual >= 12 && count.slice(0, -1).some(n => n && n <= usual - 5);
        }) && ++holes;
    });
    assert(songs == 100 && holes <= 3, `${holes} of ${songs} songs with a holed run`);
});

test('Ambient: the bell strikes no more than a stray key the pads are holding', () =>
{
    let on = 0, songs = 0, quiet = 0; // (300 songs: since overnight 21 one form's verse has pads where it had the bell)
    five('ambient', 300, song => sections(song).filter(x => x.name == 'verse' && x.of(5).length && x.of(7).length).forEach(x =>
    {
        const pads = x.of(6), bell = x.of(7), held = bell.filter(n => pads.some(y => y.p == n.p && y.at <= n.at && y.at + y.len > n.at)).length;
        ++songs, held >= bell.length/2 && ++on, bell.length < 2 && ++quiet;
    }));
    assert(songs > 60 && on <= 3, `${on} of ${songs} verses with half the bell on held keys`);
    assert(quiet <= 2, `${quiet} of ${songs} verses with no more than one note of bell`);
});

test('Ambient: the tune does not sit on a note the pads already hold', () =>
{
    let on = 0, songs = 0;
    five('ambient', 200, song =>
    {
        ++songs, sections(song).slice(0, -1).some(x =>
        {
            const tune = x.of(5), pads = x.of(6), all = tune.reduce((n, t) => n + t.len, 0);
            const same = tune.reduce((n, t) => n + [...Array(t.len).keys()].filter(i => pads.some(y => y.p == t.p && y.at <= t.at + i && y.at + y.len > t.at + i)).length, 0);
            return same > .4*all;
        }) && ++on;
    });
    assert(on < 8, `${on} of ${songs} songs`);
});

test('Ambient: a chord moves inside while its root holds, and a middle has words of its own', () =>
{
    let pairs = 0, moved = 0, broken = 0, duets = 0;
    five('ambient', 40, (song, s) =>
    {
        const lib = P.studioLibrary.ambient, hook = lib.hooks.find(h => h.id == s.hook), form = lib.forms.find(f => f.id == s.form), again = P.studioParse('line', hook.again).notes.map(n => n.at);
        for (const [k, x] of sections(song).entries())
        {
            const own = (form.sections[k] || [])[2], quality = song.sections[k].qualities, root = song.sections[k].chords;
            for (let b = 0; b + 1 < x.bars && x.of(6).length; b += 2)
                root[b] == root[b + 1] && quality[b] != quality[b + 1] && (++pairs, x.of(6).some(n => n.at == 16*(b + 1)) && x.of(6).some(n => n.at < 16*(b + 1) && n.at + n.len > 16*(b + 1)) && ++moved);
            if (x.name == 'break')
            {
                // (a break that says them twice opens on their first two bars)
                const calls = !own && lib.breaks.find(b => b.id == song.edit.draws.sBreak).twice && x.bars >= 8, said = x.of(5).map(n => n.at - 16*(x.bars - 4));
                ++broken, assert.deepStrictEqual(said, [...(calls ? again.filter(at => at < 32).map(at => at - 16*(x.bars - 4)) : []), ...again], `${s.hook} ${s.form}`);
            }
            if (own && own.duet)
                ++duets, assert(x.of(9).length && !x.of(7).length, `${s.form}: a second voice under the tune, and no bell`);
        }
    });
    // (one form of twelve, drift, has no middle)
    assert(broken >= 32 && duets > 15 && moved > .8*pairs, `${broken} middles, ${duets} duets, ${moved} of ${pairs} chords move and hold`);
});

// ---- songs less alike in shape (run 17): the ending, the bare last chorus and the break's tune are draws of their own
const habit = require('../tools/studio/habits.js'), bands = Object.keys(P.studioLibrary).filter(s => !P.studioLibrary[s].fade && !P.studioLibrary[s].hands);
const G17 = require('./load.js').loadAll(['generate', 'reroll', 'rearrange', 'mutate', 'musicStyles', 'musicBuild', 'musicClone', 'studioLibrary']);
// a song built again with some of its draws changed (undefined: as a song saved before the draw was there)
const redrawn = (song, want) => { const d = P.musicClone(song.edit.draws); for (const k in want) want[k] === undefined ? delete d[k] : d[k] = want[k]; return P.musicBuild(P.musicStyles[song.edit.style], d, {}); };

test('a song ends one of several ways, each on home and after the part that loops; an old song ends as it did', () =>
{
    for (const style of bands)
    {
        const kinds = {}, wide = 60;
        for (let seed = 1; seed <= wide; ++seed)
        {
            const song = P.generate(style, {}, seeded(seed)), all = sections(song), end = all[all.length - 1], kind = habit.endingOf(habit.read(song).pop());
            kinds[kind] = (kinds[kind] || 0) + 1;
            assert.equal(end.name, 'ending'), assert.equal(song.loopEnd, song.order.length - 1), assert(!all.slice(0, -1).some(s => s.name == 'ending'));
            // (whatever it does first, its last low note and its last chord are home: the key's own chord, or the one the loop names, a major one on the seventh)
            const own = P.studioLibrary[style].loops.find(l => l.id == song.edit.draws.sLoop).home, home = song.key + (own == 'VII' ? 10 : 0);
            const low = end.of(4).pop(), last = Math.max(...end.of(6).map(x => x.at)), third = own == 'VII' || song.scale.includes(4) && !song.scale.includes(3) ? 4 : 3;
            assert.equal(mod(low.p - home, 12), 0, `${style} ${seed} ${kind}: the last low note`);
            assert(!end.of(6).some(x => x.at == last && mod(x.p - home, 12) == 7 - third), `${style} ${seed} ${kind}: the last chord is home's`);
            assert.equal(habit.endingOf(habit.read(redrawn(song, { sEnd: undefined })).pop()), 'hold', 'a song saved before this');
        }
        assert(Object.keys(kinds).length >= 3 && Object.values(kinds).every(n => n >= wide*.1 && n <= wide*.6), style + ' ' + JSON.stringify(kinds));
    }
    const piano = {}, fades = new Set;
    for (let seed = 1; seed <= 60; ++seed)
    {
        const kind = habit.endingOf(habit.read(P.generate('piano', {}, seeded(seed))).pop());
        piano[kind] = (piano[kind] || 0) + 1, fades.add(habit.endingOf(habit.read(P.generate('ambient', {}, seeded(seed))).pop()));
    }
    assert(piano.hold >= 15 && piano.rolled >= 15, JSON.stringify(piano)), assert.deepEqual([...fades].sort(), ['fade', 'hold', 'run'], 'Ambient fades, rings out or says its opening once more');
});

test('a run-out says the hook\'s own opening, the beat goes on two bars and stops on the one, a stab is short and then rests', () =>
{
    const met = {};
    for (const style of bands)
        for (let seed = 1; seed <= 40; ++seed)
        {
            const song = P.generate(style, {}, seeded(seed)), tuneful = P.arrangeLast().studio.strategy != 'groove', kind = song.edit.draws.sEnd, all = sections(song), end = all[all.length - 1];
            // (a slow song that is long already has no room for a run-out: it ends held)
            if (kind == 'run' && end.bars == 2)
            {
                assert(song.bpm < 90 && habit.endingOf(habit.read(song).pop()) == 'hold');
                continue;
            }
            met[kind] = (met[kind] || 0) + 1;
            if (kind == 'run')
            {
                const peak = all.find(isPeak), place = x => x.at%32 + ':' + mod(x.p, 12), open = new Set(peak.of(5).filter(x => x.at < 48).flatMap(x => [x.at + ':' + mod(x.p, 12), x.at - 16 + ':' + mod(x.p, 12)])), run = end.of(5).filter(x => x.at < 32);
                tuneful && assert(run.length && run.every(x => open.has(place(x))), `${style} ${seed}: ${run.map(place)} of ${[...open]}`);
                // (at a slow tempo the last chord holds one bar, and a beat goes on for one)
                assert.equal(end.bars, song.bpm < 90 ? 3 : 4), assert.equal(end.of(0).length, 1, 'the drums have stopped'), assert(end.of(6).some(x => x.at >= 32 && x.len >= 12), 'and then the held chord');
            }
            const one = (end.bars - 1)*16;
            if (kind == 'beat')
                assert(end.of(0).some(x => x.at == one) && Math.max(...[0, 1, 2].flatMap(i => end.of(i).map(x => x.at))) == one && one >= 16, `${style} ${seed}: it stops on the one`), assert(end.of(1).length > 0, 'the beat goes on');
            if (kind == 'stab')
                assert([4, 5, 6].every(i => end.of(i).every(x => x.at == 0 && x.len <= 4)) && end.of(6).length && end.bars * 16 > 8, `${style} ${seed}: one short hit`);
        }
    assert(met.run > 20 && met.beat > 20 && met.stab > 20, JSON.stringify(met));
});

test('the shape\'s draws are the song\'s: no other draw moves for them, a part\'s reroll keeps them, a new form or a mutation may change them', () =>
{
    const mine = ['sEnd', 'sBare', 'sRecall', 'sWay', 'sMove', 'sPulse'];
    for (const style of Object.keys(P.studioLibrary))
    {
        const lib = P.studioLibrary[style], rng = seeded(7), moved = new Set, mutated = new Set, has = mine.filter(k => k in P.generate(style, {}, seeded(1)).edit.draws);
        assert.deepEqual(has, mine.filter(k => k == 'sEnd' ? !lib.fade || lib.endings : k == 'sBare' ? lib.finalBare : k == 'sWay' ? lib.ways : k == 'sMove' ? lib.moves : k == 'sPulse' ? lib.pulses : lib.breaks.some(b => b.lead)), style + ': the draws it has a use for');
        for (let seed = 1; seed <= 6; ++seed)
        {
            const make = () => G17.generate(style, {}, seeded(seed)), song = make(), d = song.edit.draws, rest = x => { const o = { ...x }; mine.concat('sPump').forEach(k => delete o[k]); return o; }; // (sPump: whether it pumps is drawn after these)
            assert.deepEqual(make(), song, 'the same seed, the same song');
            // (a library with nothing to choose: every other draw as it was)
            changed(G17.studioLibrary[style], { fade: true, endings: undefined, finalBare: 0, ways: undefined, breaks: lib.breaks.map(b => ({ ...b, lead: false })) }, () => assert.deepEqual(rest(make().edit.draws), rest(d), `${style} ${seed}: the other draws`));
            for (const part of Object.keys(G17.musicStyles[style].parts).filter(p => p != 'form'))
                for (const k of has)
                    assert.equal(G17.reroll(song, part, rng).edit.draws[k], d[k], `${style}: ${k} after a new ${part}`);
            for (let k = 0; k < 6; ++k)
            {
                const next = G17.rearrange(song, rng).edit.draws;
                for (const key of has) next[key] !== d[key] && moved.add(key);
            }
            // (saved without them, a reroll leaves them out: it plays as it did)
            const old = P.musicClone(song); mine.forEach(k => delete old.edit.draws[k]);
            const part = Object.keys(G17.musicStyles[style].parts)[0];
            assert(mine.every(k => !(k in G17.reroll(old, part, rng).edit.draws)), 'an old song\'s reroll');
        }
        // (one the song has no use for is no change: a last chorus after a break, a riff that says the same words all through)
        for (let seed = 1; seed <= 1500 && mutated.size < has.length - (style == 'techno' ? 1 : 0); ++seed)
        {
            const song = G17.generate(style, {}, seeded(seed%40)), other = G17.mutate(song, rng).edit.draws;
            for (const key of has) other[key] !== song.edit.draws[key] && mutated.add(key);
        }
        for (const key of has.filter(k => style != 'techno' || k != 'sRecall')) assert(moved.has(key), `${style}: Rearrange draws ${key}`), assert(mutated.has(key), `${style}: a mutation may change ${key}`);
    }
});

test('the last chorus opens bare in about half the songs that could, and comes in with a fill where it does not', () =>
{
    for (const style of bands.filter(s => P.studioLibrary[s].finalBare))
    {
        let could = 0, bare = 0;
        for (let seed = 1; seed <= (style == 'lofi' ? 200 : 100); ++seed)
        {
            const song = P.generate(style, {}, seeded(seed)), was = redrawn(song, { sBare: undefined }), full = redrawn(song, { sBare: 0 });
            if (!habit.habits(was).bare) continue;
            ++could, habit.habits(song).bare && ++bare;
            assert(!habit.habits(full).bare, `${style} ${seed}`);
        }
        // (bareShare, overnight 22: a style may do it less often than half the time)
        const share = P.studioLibrary[style].bareShare ?? .5;
        assert(could >= 15 && bare >= could*(share - .17) && bare <= could*(share + .17), `${style}: ${bare} of ${could}`);
    }
});

const ownWords = s => P.studioLibrary[s].awayShort || P.studioLibrary[s].breaks.some(b => b.lead == 'bridge');
test('a break says words of its own: in nearly every song with a tune, and they are no bar of the hook heard before it', () =>
{
    const styles = ['house', 'synthwave', 'lofi', 'jazzhop', 'chiptune', 'piano'].filter(ownWords); assert(styles.length >= 5, styles.join());
    for (const style of styles)
    {
        let breaks = 0, silent = 0, old = 0, replies = 0;
        for (let seed = 1; seed <= 60; ++seed)
        {
            const all = sections(P.generate(style, {}, seeded(seed))), hook = P.studioLibrary[style].hooks.find(h => h.id == P.arrangeLast().studio.hook), at = all.findIndex(s => s.name == 'break');
            if (at < 0 || hook.strategy == 'groove') continue;
            const bars = s => [...Array(s.bars).keys()].map(b => s.of(5).filter(x => x.at >> 4 == b).map(x => x.at%16 + ':' + x.p).join()).filter(x => x.includes(',')), said = bars(all[at]), before = new Set(all.slice(0, at).filter(isPeak).flatMap(bars));
            // (a break without the tune may give the reply the floor, all through it: some of Jazz-hop's do)
            const reply = !all[at].of(5).length && new Set(all[at].of(7).map(x => x.at >> 4)).size >= all[at].bars - 1;
            ++breaks, replies += reply, silent += !reply && !all[at].of(5).length, old += said.length > 0 && said.every(x => before.has(x));
        }
        assert(breaks > 20 && silent <= breaks*.15 && silent + replies <= breaks*.4 && old <= breaks*.1, `${style}: ${breaks} breaks, ${silent} silent, ${replies} left to the reply, ${old} that only repeat the chorus`);
    }
});

test('a break remembers the end of the tune in some songs, not its opening, and only over chords that take it', () =>
{
    // (a riff says the same words all through; Drum and bass has words of its own there, hooks.away, and the tune's end does not fit its breaks' opening chords; Piano's and Chiptune's breaks have words of their own, below)
    // (and where a style's breaks say words of their own, hooks.bridge or, in four bars, hooks.away, there is nothing to remember: the next test)
    for (const style of bands.filter(s => s != 'techno' && s != 'chiptune' && !ownWords(s)))
    {
        let sung = 0, other = 0;
        for (let seed = 1; seed <= (style == 'jazzhop' || style == 'synthwave' ? 120 : 50); ++seed)
        {
            const song = P.generate(style, {}, seeded(seed)), tune = v => habit.read(redrawn(song, { sRecall: v })).filter(x => x.name == 'break').map(x => x.of(5).map(y => [y.at, y.p]));
            const plain = tune(undefined), answer = tune('answer');
            if (!plain.flat().length) continue;
            // (Synthwave's break of eight bars ends on the hook's own `away`, whichever words it remembered: only its breaks of four are counted)
            if (style == 'synthwave' && habit.read(song).some(x => x.name == 'break' && x.bars >= 8)) continue;
            ++sung, assert(answer.flat().length, `${style} ${seed}: it still sings`), seed%10 || assert.deepEqual(tune('open'), plain);
            JSON.stringify(answer) != JSON.stringify(plain) && ++other;
        }
        assert(sung > 15 && other >= sung*(style == 'dnb' ? 0 : .3), `${style}: ${other} of ${sung} breaks could`);
    }
});

test('Piano: the break sings the bridge, the soft ending is no copy of the last chorus, and the replies are an answer or are silent', () =>
{
    const lib = P.studioLibrary.piano, line = text => P.studioParse('line', text).notes, seen = { bridge: 0, coda: 0, answer: 0, silent: 0 };
    for (const h of lib.hooks)
        for (const f of ['bridge', 'coda'])
            assert.equal(P.studioParse('line', h[f]).bars, 4, h.id + ' ' + f);
    for (let seed = 1; seed <= 60; ++seed)
    {
        const song = P.generate('piano', {}, seeded(seed)), at = P.arrangeLast().studio, hook = lib.hooks.find(h => h.id == at.hook), all = sections(song), tune = (s, from = 0, to = s.bars) => s.of(5).filter(x => x.at >= from*16 && x.at < to*16).map(x => [x.at - from*16, x.p]);
        all.forEach((s, i) =>
        {
            const words = [...new Set(s.of(7).map(x => Math.floor(x.at/16)))].length;
            if (/verse|chorus|break/.test(s.name))
                assert(!words || words > s.bars/4, `${seed} ${s.name}: a stray reply`), ++seen[words ? 'answer' : 'silent'];
            if (s.name == 'break' && s.of(5).length > 2)
            {
                const own = line(hook.bridge), sung = s.of(5).filter(x => x.at < 60);
                assert.deepEqual(sung.map(x => x.at), own.filter(x => x.at < 60).map(x => x.at), `${seed}: the bridge`), ++seen.bridge;
                assert.notDeepEqual(tune(s, 0, 2), tune(all[i + 1], 0, 2), `${seed}: the chorus's own opening`);
            }
            if (s.name == 'groove' && i == all.length - 2)
                assert.notDeepEqual(tune(s), tune(all[i - 1], all[i - 1].bars - 4), `${seed}: the last chorus's end again`), ++seen.coda;
        });
    }
    assert(Object.values(seen).every(n => n > 10), JSON.stringify(seen));
});

test('Piano: two hands can strike what is written: five notes in each at most, no wider than sixteen half steps', () =>
{
    const hand = p => p.length < 6 && (!p.length || p[p.length - 1] - p[0] <= 16), can = p => [...Array(p.length + 1).keys()].some(k => hand(p.slice(0, k)) && hand(p.slice(k)));
    let strokes = 0;
    for (let seed = 1; seed <= 40; ++seed)
    {
        const at = new Map;
        for (const x of P.songLayout(P.songValidate(P.generate('piano', {}, seeded(seed)))).notes)
            at.set(x.step, [...at.get(x.step) || [], Math.round(x.pitch)]);
        for (const [step, p] of at)
            ++strokes, assert(can(p.sort((a, b) => a - b)), `seed ${seed} step ${step}: ${p}`);
    }
    assert(strokes > 5000);
});

test('Piano: a later verse is played another way, and a song leaves its sections in more than one way', () =>
{
    let verses = 0, more = 0;
    for (let seed = 1; seed <= 60; ++seed)
    {
        const all = sections(P.generate('piano', {}, seeded(seed))), sung = all.filter(s => s.name == 'verse'), last = s => s.of(4).filter(x => x.at >= (s.bars - 1)*16).map(x => x.at - (s.bars - 1)*16).join();
        if (sung.length > 1)
        {
            // (its first four bars, note for note)
            const notes = s => new Set([4, 6].flatMap(i => s.of(i).filter(x => x.at < 64).map(x => i + ':' + x.at + ':' + x.p))), a = notes(sung[0]), b = notes(sung[1]);
            ++verses, assert([...a].filter(x => b.has(x)).length < .6*a.size, `seed ${seed}: the same verse again`);
        }
        new Set(all.slice(0, -2).map(last)).size > 2 && ++more;
    }
    assert(verses > 20 && more >= 50, `${verses} songs with two verses, ${more} of 60 with three ways out`);
});

test('Chiptune: a break that sings has the bridge, which strikes no first beat and is no bar of the hook\'s other lines', () =>
{
    const lib = P.studioLibrary.chiptune, bars = text => text.replace(/!/g, '').split('|').map(x => x.trim()).filter(Boolean); let sung = 0;
    for (const h of lib.hooks)
    {
        const own = P.studioParse('line', h.bridge), others = ['verse', 'verse2', 'chorus', 'again', 'last'].flatMap(f => bars(h[f]));
        assert.equal(own.bars, 4, h.id), assert(own.notes.every(x => x.at%16 > 3), h.id + ': the first beat is the band\'s'), assert(!bars(h.bridge).some(x => others.includes(x)), h.id);
    }
    for (let seed = 1; seed <= 40; ++seed)
    {
        const song = P.generate('chiptune', {}, seeded(seed)), at = P.arrangeLast().studio;
        for (const s of sections(song).filter(s => s.name == 'break' && s.of(5).length))
            ++sung, assert.deepEqual(s.of(5).map(x => x.at).sort((a, b) => a - b), P.studioParse('line', lib.hooks.find(h => h.id == at.hook).bridge).notes.map(x => x.at), `${seed} ${at.hook}`);
    }
    assert(sung > 15, sung + ' breaks sing');
});

test('Piano and Chiptune: the last chorus is not the first again by its fourth bar, and its hook still comes back', () =>
{
    for (const style of ['piano', 'chiptune'])
        for (const h of P.studioLibrary[style].hooks)
        {
            const bars = text => text.replace(/!/g, '').split('|').map(x => x.trim()).filter(Boolean), c = bars(h.chorus), last = bars(h.last);
            assert.equal(last.length, 8, h.id), assert.notDeepEqual(last.slice(0, 4), c.slice(0, 4), h.id);
            const said = x => x.replace(/-/g, '.'); // (its notes and where they start; how long the last one rings may differ)
            assert(last.filter(x => said(x) == said(c[0])).length > 2, h.id + ': the hook comes back');
        }
});

test('an arp keeps its octave while the chord stays', () =>
{
    // (a thin bar high and a full one an octave under it, over one chord)
    for (const [style, seed] of [['synthwave', 23817], ['synthwave', 1031], ['synthwave', 1064], ['techno', 23835], ['techno', 60037]])
        assert.deepEqual(habit.habits(P.generate(style, {}, seeded(seed))).drops, [], `${style} ${seed}`);
});

test('Drum and bass: no break where the music drops out', () =>
{
    let n = 0;
    for (let seed = 1; seed <= 150; ++seed)
    {
        const h = habit.habits(P.generate('dnb', {}, seeded(seed)));
        P.arrangeLast().studio.breakdown == 'dnb-k5' && ++n, assert.deepEqual(h.empty, [], `seed ${seed} ${P.arrangeLast().studio.breakdown}`);
    }
    assert(n > 10, n + ' of dnb-k5');
});

test('a played tune swells to the top of its phrase and lets go; a machine\'s does not; and neither is louder for it', () =>
{
    const phrasesOf = s => { const out = []; let ph = []; s.of(5).sort((a, b) => a.at - b.at).forEach((n, i, t) => { const p = t[i - 1]; p && n.at - p.at - p.len >= 4 && (out.push(ph), ph = []); ph.push(n); }); return out.concat([ph]).filter(x => x.length > 3); };
    for (const style of Object.keys(P.studioLibrary))
    {
        const lib = P.studioLibrary[style], amount = lib.touch ?? .08; let flat = 0, all = 0, alike = 0, twice = 0;
        for (let seed = 1; seed <= 15; ++seed)
        {
            const song = P.generate(style, {}, seeded(seed)), loud = x => { const v = x.patterns.filter(p => p.inst == 5).flatMap(p => p.notes.map(n => n[3])); return v.reduce((a, b) => a + b, 0)/Math.max(1, v.length); };
            let plain; changed(lib, { touch: 0 }, () => plain = loud(P.generate(style, {}, seeded(seed))));
            assert(Math.abs(loud(song) - plain) < .03, `${style} ${seed}: ${loud(song)} for ${plain}`);
            for (const p of song.patterns.filter(p => p.inst == 5))
            {
                const t = p.notes.map(x => ({ at: x[0], len: x[2], vel: x[3], p: x[1] }));
                for (const ph of phrasesOf({ of: () => t })) ++all, Math.max(...ph.map(x => x.vel)) - Math.min(...ph.map(x => x.vel)) < .06 && ++flat;
                t.forEach((x, i) => { const y = t[i - 1]; y && y.p == x.p && x.at - y.at < 8 && (++twice, Math.abs(x.vel - y.vel) < .02 && ++alike); });
            }
        }
        if (!amount) { assert(['techno', 'chiptune'].includes(style), style); continue; }
        assert(flat < all*.06, `${style}: ${flat} of ${all} phrases at one strength`), assert(alike <= twice*.25, `${style}: ${alike} of ${twice} repeated notes struck alike`);
    }
});

test('Piano: a chorus is led in where the beat before it is empty, by two quiet notes stepping up in the scale', () =>
{
    let led = 0, bare = 0;
    for (let seed = 1; seed <= 40; ++seed)
    {
        const song = P.generate('piano', {}, seeded(seed)), all = habit.read(song);
        all.forEach((s, k) =>
        {
            const next = all[k + 1];
            if (!next || next.name != 'chorus' || s.name == 'chorus') return;
            const first = next.of(5).sort((a, b) => a.at - b.at)[0], end = s.bars*16, last = s.of(5).filter(n => n.at + n.len > end - 4).sort((a, b) => a.at - b.at);
            if (!first || first.at >= 2) return;
            last.length ? ++led : ++bare;
            const lead = last.filter(n => n.at >= end - 4 && n.len == 2);
            lead.length == last.length && lead.forEach((n, i) => assert(n.p < first.p && (!i || n.p > lead[i - 1].p), `seed ${seed}: ${n.p} to ${first.p}`));
        });
    }
    assert(led > 30 && !bare, `${led} led in, ${bare} not`);
});

test('Synthwave: a song\'s second verse is not its first again', () =>
{
    let two = 0;
    for (let seed = 1; seed <= 80; ++seed)
    {
        const song = P.generate('synthwave', {}, seeded(seed)), v = habit.read(song).filter(s => s.name == 'verse').map(s => s.of(5).filter(n => n.at < 64).map(n => [n.at, n.p]));
        v.length > 1 && v[0].length && (++two, assert.notDeepEqual(v[1], v[0], 'seed ' + seed));
    }
    assert(two > 10, two + ' songs with two verses');
});

test('a break that says twice: the tune is there in both halves, the arp under it; without the word only in the first', () =>
{
    const lib = P.studioLibrary.synthwave, k = lib.breaks.find(b => b.id == 'syn-k1');
    const halves = () =>
    {
        let first = 0, second = 0, n = 0;
        for (let seed = 1; seed <= 60; ++seed)
            for (const s of habit.read(songWith('synthwave', { sBreak: 'syn-k1' }, seed).song).filter(s => /break/.test(s.name) && s.bars == 8))
                ++n, first += s.of(5).some(x => x.at < 64), second += s.of(5).some(x => x.at >= 64 && x.at < 96);
        return { first, second, n };
    };
    // (without the hooks' `away`, which takes the last four bars of such a break whatever it says before them)
    const kept = lib.hooks.map(h => h.away);
    lib.hooks.forEach(h => delete h.away);
    try
    {
        const now = halves();
        assert(k.twice && now.n > 10 && now.second > now.n*.6 && now.second <= now.first, JSON.stringify(now));
        changed(k, { twice: undefined }, () => assert.equal(halves().second, 0));
    }
    finally { lib.hooks.forEach((h, i) => kept[i] && (h.away = kept[i])); }
});

test('Synthwave: a break of eight bars ends on four bars of the hook\'s own, not heard anywhere else in the song', () =>
{
    const lib = P.studioLibrary.synthwave, hooks = lib.hooks.filter(h => h.strategy != 'groove');
    for (const [i, h] of hooks.entries())
    {
        assert(h.away, h.id + ' has no away');
        const all = habit.read(songWith('synthwave', { sHook: h.id, sForm: 'long' }, 1 + i).song), bar = (s, b) => s.of(5).filter(x => x.at >= b*16 && x.at < b*16 + 16).map(x => [x.at%16, x.p]).join(' ');
        const said = new Set(all.filter(s => s.name != 'break').flatMap(s => [...Array(s.bars).keys()].map(b => bar(s, b)))), own = [4, 5, 6, 7].map(b => bar(all.find(s => s.name == 'break'), b)).filter(Boolean);
        assert(own.length >= 2 && own.filter(b => !said.has(b)).length >= 2, h.id + ': ' + own.join(' | '));
    }
});

test('Synthwave and Lo-fi: the last chorus opens with the hook and has turned away from the first one by its fourth bar', () =>
{
    for (const style of ['synthwave', 'lofi'])
        for (const h of P.studioLibrary[style].hooks.filter(h => h.strategy != 'groove'))
        {
            const split = t => t.split('|').map(x => x.trim().replace(/\s+/g, ' ')), a = split(h.chorus), b = split(h.last);
            assert.equal(b.length, 8, h.id), assert.notDeepEqual(b.slice(0, 4), a.slice(0, 4), h.id + ' opens as the first chorus did');
        }
});

test('Randomize remembers: a tune of the last twelve songs hardly ever comes back, and a pinned choice stays', () =>
{
    const { generateFresh } = require('./load.js').loadAll(['generateFresh']);
    for (const style of Object.keys(P.studioLibrary))
    {
        const rng = seeded(11), heard = [];
        let again = 0, sounds = 0;
        for (let i = 0; i < 40; ++i)
        {
            const d = generateFresh(style, { bpm: undefined }, heard.slice(-12), rng).edit.draws;
            again += heard.slice(-12).some(x => x.sHook == d.sHook), sounds += heard.length > 0 && heard[heard.length - 1].palette == d.palette, heard.push(d);
        }
        assert(again <= 2 && sounds <= 4, `${style}: ${again} tunes and ${sounds} sets of sounds again in 40`);
    }
    assert.equal(generateFresh('lofi', { bpm: 80 }, [], seeded(1)).bpm, 80);
    assert.throws(() => generateFresh('polka'), /no style called polka/);
});

test('a bass note ends before the next begins', () =>
{
    for (const style of Object.keys(P.studioLibrary))
        for (let seed = 1; seed <= 25; ++seed)
        {
            const { l } = layout(P.generate(style, {}, seeded(seed))), low = l.notes.filter(n => n.inst == 4).sort((a, b) => a.step - b.step);
            if (P.studioLibrary[style].hands)
            {
                // (a left hand holds two notes at once, struck together or a wide pair rolled a step apart; and its steps are not all as long, so by the clock)
                const pair = (n, x) => x.step == n.step || x.step == n.step + 1 && x.pitch - n.pitch > P.studioLibrary[style].hands.reach;
                low.forEach((n, i) => { const next = low.slice(i + 1).find(x => !pair(n, x)); next && assert(n.time + n.length <= next.time + l.stepSamples/10, `${style} ${seed}: a bass note at step ${n.step} runs into the next`); });
                continue;
            }
            low.forEach((n, i) => i + 1 < low.length && assert(n.step + Math.round(n.length/l.stepSamples) <= low[i + 1].step, `${style} ${seed}: a bass note at step ${n.step} runs into the next`));
        }
});

test('one small change, or a new tune, keeps to the pairs that go together', () =>
{
    for (const style of ['synthwave', 'dnb'])
    {
        const lib = P.studioLibrary[style], fights = song => { const ids = Object.values(song.edit.draws).filter(x => typeof x == 'string'); return (lib.avoid || []).filter(p => ids.includes(p[0]) && ids.includes(p[1])).map(p => p.join('+')); };
        for (let seed = 1; seed <= 60; ++seed)
        {
            const song = Verbs.generate(style, {}, seeded(seed)), was = fights(song);
            for (const [name, next] of [['mutate', Verbs.mutate(song, seeded(seed + 500))], ['melody', Verbs.reroll(song, 'melody', seeded(seed + 1))]])
                assert.deepStrictEqual(fights(next).filter(p => !was.includes(p)), [], `${style} ${seed} ${name}`);
        }
    }
});

test('a last chorus that never opens bare lifts its chords off the bass, whatever the draw says', () =>
{
    let tried = 0;
    for (const style of ['house', 'synthwave'])
        for (let seed = 1; seed <= 12; ++seed)
        {
            const chords = sBare => layout(songWith(style, { sForm: 'twice', sBare }, seed).song).l.notes.filter(n => n.inst == 6).map(n => [n.step, n.pitch]);
            const a = chords(1), b = chords(0);
            tried += a.length > 0, assert.deepStrictEqual(a, b, `${style} ${seed}`);
        }
    assert(tried > 20);
});

test('Drum and bass: every break of eight bars ends on words of its own; the second build climbs; no bass a half step over the pads', () =>
{
    const lib = P.studioLibrary.dnb;
    let climbs = 0, long = 0;
    for (let seed = 1; seed <= 60; ++seed)
    {
        const all = habit.read(P.generate('dnb', {}, seeded(seed))), s = P.arrangeLast().studio, hook = lib.hooks.find(h => h.id == s.hook), brk = all.find(x => x.name == 'break' && x.bars == 8);
        // (the form halftime has a break of four)
        brk ? ++long : assert.equal(s.form, 'halftime');
        brk && assert.deepEqual(brk.of(5).filter(x => x.at >= 64).map(x => x.at - 64), P.studioParse('line', hook.away).notes.map(x => x.at), `${seed}: ${s.hook}`);
        const builds = all.filter(x => x.name == 'build').map(x => x.of(4).filter(n => n.at >= 32).map(n => n.p));
        builds.length > 1 && (++climbs, assert(builds[1].length > 2 && builds[1].every((p, i, list) => !i || p > list[i - 1]), `${seed}: ${builds[1]}`), assert(new Set(builds[0]).size == 1));
        for (const x of all)
            for (const n of x.of(4))
                assert(!x.of(6).some(c => n.p - c.p == 1 && c.at < n.at + n.len && c.at + c.len > n.at), `${seed} ${x.name}: ${n.at}`);
    }
    assert(climbs > 10 && long > 40);
});
