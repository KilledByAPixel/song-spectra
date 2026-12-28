'use strict';
// Overnight 19: what the studio engine gained for arrangements (src/generator/studio.js; docs/studio-layers.md, "Arranging").
// Each option is tried on House with one layer changed, put back afterwards.
const test = require('node:test'), assert = require('node:assert');
const { songWith, P } = require('../tools/studio/studio-check.js');
const mod = (a, n) => ((a%n) + n)%n, lib = P.studioLibrary.house, bar = i => [...Array(16).keys()].map(k => k == i ? '1' : '.').join(' '), hit = i => '.'.repeat(i) + 'X' + '.'.repeat(15 - i);
const plain = { verse2: undefined, mid: undefined, again: undefined, turn: undefined };
function changed(object, changes, run)
{
    const was = Object.fromEntries(Object.keys(changes).map(k => [k, object[k]]));
    Object.assign(object, changes);
    try { run(); } finally { for (const k in was) was[k] === undefined ? delete object[k] : object[k] = was[k]; }
}
// the finished song: its sections, and what a part plays in one (at: steps from its start)
function read(want, seed)
{
    const { song, trace } = songWith('house', want, seed), v = P.songValidate(song), l = P.songLayout(v);
    return { song, trace, all: l.sections.map((s, k) => ({ name: v.sections[s.section].name, bars: v.sections[s.section].bars,
        of: i => l.notes.filter(n => n.position == k && n.inst == i).map(n => ({ at: n.step - Math.round(s.start/l.stepSamples), p: Math.round(n.pitch), len: Math.round(n.length/l.stepSamples) })).sort((a, b) => a.at - b.at) })) };
}
const steps = notes => [...new Set(notes.map(n => n.at%16))].join();
const form = sections => ({ forms: [{ id: 'test-form', sections }], ways: undefined, avoid: [] });

test('verse2: a later verse has its own drums, bass and chords, and the first keeps its own', () =>
    changed(lib, { ...form([['verse', 8], ['drop', 8], ['verse', 8], ['break', 4], ['final', 8]]),
        pockets: lib.pockets.map(p => ({ ...p, ...plain, verse: { kick: hit(0), hat: hit(2) }, verse2: { kick: hit(4), perc: hit(6) } })),
        basses: lib.basses.map(b => ({ ...b, leads: 0, verse: bar(2), verse2: bar(5) })),
        comps: lib.comps.map(c => ({ ...c, verse: hit(3), verse2: hit(9) })) }, () =>
    {
        for (let seed = 1; seed <= 5; ++seed)
        {
            const { all } = read({}, seed), [one, , two] = all, early = s => s.of(4).filter(n => n.at < 64);
            assert.equal(steps(one.of(6)), '3'), assert.equal(steps(two.of(6)), '9'), assert.equal(steps(early(one)), '2'), assert.equal(steps(early(two)), '5');
            assert.equal(steps(two.of(0)), '4'), assert.equal(two.of(2).length, 0, 'a row it does not write is silent'), assert.equal(steps(two.of(3)), '6');
        }
    }));

test('loops.verse2Top: a later verse voices its chords another way', () =>
{
    const loop = lib.loops.find(l => l.id == 'hou-l1');
    changed(loop, { verse2Top: '3 3 3 3' }, () => changed(lib, { ...form([['verse', 8], ['drop', 8], ['verse', 8], ['final', 8]]), comps: lib.comps.map(c => ({ ...c, verse: hit(3), verse2: undefined })) }, () =>
    {
        const { all } = read({ sLoop: 'hou-l1', sHook: 'hou-h1a' }, 3), [one, , two] = all.map(s => s.of(6).map(n => n.at + ':' + n.p).join());
        assert(one && two && one != two);
    }));
});

test('loops.chorus: every chorus but a last one with chords of its own stands on other chords than the verse, and what leads into it knows them', () =>
{
    const loop = lib.loops.find(l => l.id == 'hou-l1');
    changed(lib, form([['verse', 8], ['drop', 8], ['break', 4], ['verse', 8], ['drop', 8], ['final', 8]]), () =>
    {
        const roots = changes => { let out; changed(loop, { last: undefined, close: undefined, verse2: undefined, ...changes }, () => out = [...read({ sLoop: 'hou-l1' }, 3).trace].map(s => s.events.filter(e => e.at%16 == 0).map(e => e.chord.root).join())); return out; };
        const was = roots({}), own = roots({ chorus: loop.chords.map((c, i) => loop.chords[(i + 1)%loop.chords.length]) }), close = roots({ chorus: loop.chords.map((c, i) => loop.chords[(i + 1)%loop.chords.length]), last: [...loop.chords, ...loop.chords, ...loop.chords].slice(0, 8) });
        assert.equal(own[0], was[0]), assert.equal(own[3], was[3]), assert.notEqual(own[1], was[1]), assert.equal(own[4], own[1]), assert.equal(own[5], own[1]);
        assert.equal(close[1], own[1]), assert.equal(close[5], was[0]);
    });
});

test('a tune is not offered beside an intro that fights every arp it may be heard with', () =>
{
    for (const style of Object.keys(P.studioLibrary))
    {
        const lib = P.studioLibrary[style], fight = (a, b) => (lib.avoid || []).some(p => p.includes(a) && p.includes(b)), none = (hook, intro) => { const h = lib.hooks.find(x => x.id == hook); return !!h.arps && h.arps.every(a => fight(a, intro)); };
        const parts = P.studioParts(style), draws = songWith(style, {}, 1).song.edit.draws;
        for (const l of lib.loops) for (const i of lib.intros) for (let seed = 1; seed <= 4; ++seed)
        {
            const all = lib.hooks.filter(h => h.loops.includes(l.id)); if (all.every(h => none(h.id, i.id))) continue;
            const { sHook } = parts.melody(require('./load.js').seeded(seed), { ...draws, scale: l.mode, sLoop: l.id, sHook: undefined, sIntro: i.id, sPocket: undefined, sBass: undefined, sComp: undefined, sBreak: undefined });
            assert(!none(sHook, i.id), `${l.id} ${i.id}: ${sHook}`);
        }
    }
});

test('finalArp: the last chorus keeps its running arp under the second voice, softer, and no other section has more lines than before', () =>
{
    const Q = require('./load.js').loadAll(['generate', 'songLayout', 'songValidate', 'studioLibrary', 'musicStyles', 'arrangeLast']), seeded = require('./load.js').seeded;
    for (const style of ['synthwave', 'chiptune'])
    {
        let both = 0, songs = 0;
        for (let seed = 1; seed <= 30; ++seed)
        {
            const v = Q.songValidate(Q.generate(style, {}, seeded(seed))), l = Q.songLayout(v), hook = Q.studioLibrary[style].hooks.find(h => h.id == Q.arrangeLast().studio.hook), last = l.sections.findLastIndex(s => /chorus|drop/.test(v.sections[s.section].name)), of = (k, i) => l.notes.filter(n => n.position == k && n.inst == i);
            if (hook.strategy != 'groove') ++songs, both += of(last, 7).length >= 3*v.sections[l.sections[last].section].bars && of(last, 9).length > 0;
            l.sections.forEach((s, k) => k == last || assert(!(of(k, 7).length && of(k, 9).length) || Math.min(...of(k, 9).map(n => n.step)) >= Math.max(...of(k, 7).map(n => n.step)) || Math.min(...of(k, 7).map(n => n.step)) >= Math.max(...of(k, 9).map(n => n.step)), `${style} ${seed}: section ${k} has both`));
        }
        assert(both >= songs*.85, `${style}: ${both} of ${songs}`);
    }
});

test('buildSays: a build after the first drop says the tune\'s opening in shorter and shorter pieces, and is silent before the drop', () =>
{
    const Q = require('./load.js').loadAll(['generate', 'songLayout', 'songValidate', 'studioLibrary', 'musicStyles', 'arrangeLast']), seeded = require('./load.js').seeded;
    let told = 0;
    for (let seed = 1; seed <= 60; ++seed)
    {
        const v = Q.songValidate(Q.generate('dnb', {}, seeded(seed))), l = Q.songLayout(v), hook = Q.studioLibrary.dnb.hooks.find(h => h.id == Q.arrangeLast().studio.hook), name = s => v.sections[s.section].name;
        l.sections.forEach((s, k) =>
        {
            if (name(s) != 'build') return;
            const at = l.notes.filter(n => n.position == k && n.inst == 5).map(n => n.step - Math.round(s.start/l.stepSamples)), bars = v.sections[s.section].bars;
            const sung = l.notes.some(n => n.position < k && n.inst == 5); // (or a build before any tune at all: it gives the first word)
            if (hook.strategy == 'groove' || sung && !l.sections.slice(0, k).some(x => name(x) == 'drop')) return assert.equal(at.length, 0, `${seed}: ${k}`);
            ++told; const count = (a, b) => at.filter(x => x >= a*16 && x < b*16).length;
            assert(count(0, 1) && count(0, 1) == count(1, 2), `${seed}: ${at}`), assert(count(2, 3) && count(3, 3.5), `${seed}: ${at}`), assert.equal(count(bars - .5, bars), 0, `${seed}: ${at}`);
        });
    }
    assert(told > 15, told + ' builds');
});

test('mid: the choruses between the first and the last have drums of their own', () =>
    changed(lib, { ...form([['verse', 8], ['drop', 8], ['break', 4], ['final', 16]]), pockets: lib.pockets.map(p => ({ ...p, ...plain, chorus: { kick: hit(0) }, mid: { kick: hit(4), hat: hit(6) }, lift: { kick: hit(8), hat: hit(10) }, fill: {}, fill2: {} })) }, () =>
    {
        const peaks = read({ sBare: 1 }, 2).all.filter(s => s.name == 'drop');
        assert.deepEqual(peaks.map(s => steps(s.of(0))), ['0', '4', '8']), assert.deepEqual(peaks.map(s => steps(s.of(2))), ['', '6', '10']);
    }));

test('gaps: short words where the tune leaves their place free, never over it and never in two bars running', () =>
{
    const beat = i => [...Array(16).keys()].map(k => k == i ? '5' : k == i + 2 ? '1^' : '.').join(' ');
    let said = 0;
    changed(lib, { ...form([['verse', 8], ['drop', 8], ['final', 8]]), arps: lib.arps.map(a => ({ ...a, full: [0, 1, 2, 3].map(() => Array(16).fill('.').join(' ')).join(' | '), lift: undefined, gaps: [beat(1), beat(12)] })) }, () =>
    {
        for (const hook of lib.hooks)
            for (const s of read({ sHook: hook.id }, 4).all.slice(0, 2))
            {
                const arp = s.of(7), tune = s.of(5), bars = [...new Set(arp.map(n => n.at >> 4))];
                said += bars.length;
                assert(!arp.some(a => tune.some(t => t.at < a.at + a.len && t.at + t.len > a.at)), hook.id + ': over the tune');
                assert(bars.every((b, i) => !i || b - bars[i - 1] > 1), hook.id + ': two bars running');
            }
    });
    assert(said > 40, said + ' words');
});

test('basses.leads: every second bar steps into the next chord; without it the riff is as written', () =>
{
    const line = '1 . . . . . . . . . . . . . 5 .', lead = leads => changedSong({ basses: lib.basses.map(b => ({ ...b, verse: line, leads })) });
    const changedSong = more => { let out; changed(lib, { ...form([['verse', 8], ['drop', 8], ['final', 8]]), comps: lib.comps.map(c => ({ ...c, verse: hit(3) })), ...more }, () => out = read({ sLoop: 'hou-l3', sHook: 'hou-h3a' }, 3).all[0].of(4)); return out; };
    const was = lead(undefined), now = lead(2), last = (notes, b) => notes.find(n => n.at == b*16 + 14).p, next = (notes, b) => notes.find(n => n.at == b*16 + 16).p;
    for (const b of [1, 3, 5])
        assert([1, 2, 5, 7].includes(Math.abs(last(now, b) - next(now, b))), `bar ${b + 1}: ${last(now, b)} to ${next(now, b)}`);
    for (const b of [0, 2, 4])
        assert.equal(last(now, b), last(was, b));
    assert([1, 3, 5].some(b => last(now, b) != last(was, b)));
});

test('verse2 of an arp: what it says under the tune in every verse after the first, and nowhere else', () =>
{
    let out; const words = verse2 => (changed(lib, { ...form([['verse', 8], ['drop', 8], ['verse', 8], ['final', 8]]), replies: undefined, hooks: lib.hooks.filter(h => h.strategy != 'groove' && h.verse), arps: lib.arps.map(a => ({ ...a, gaps: undefined, thin: '1 . . . . . . . . . . . . . . .', verse2 })) }, () =>
    {
        const { all } = read({}, 3); out = all.slice(0, 4).map(s => s.of(7).filter(n => s.of(5).some(x => Math.floor(x.at/16) == Math.floor(n.at/16))).map(n => n.at));
    }), out);
    const was = words(undefined), now = words('. . . . . . . . . . 5 . . . . .');
    assert.deepEqual([now[0], now[1], now[3]], [was[0], was[1], was[3]]);
    assert(now[2].length && now[2].every(x => x%16 == 10), now[2].join()), assert(was[2].every(x => x%16 == 0), was[2].join());
});

test('inPlace: a part that comes in partway joins its line where the section has got to', () =>
{
    const line = [0, 1, 2, 3].map(hit).join('|'), at = inPlace => { let out; changed(lib, { ...form([['intro', 4], ['verse', 8], ['final', 8]]), inPlace, countIn: false, intros: [{ id: 'test-intro', enter: { chords: 0, kick: 2 }, chords: 'verse' }], pockets: lib.pockets.map(p => ({ ...p, ...plain, intro: { kick: line } })) }, () => out = read({}, 3).all[0].of(0).map(n => n.at)); return out; };
    assert.deepEqual(at(undefined), [32, 49]), assert.deepEqual(at(true), [34, 51]);
});

test('exit: a part leaves at its bar, a held note let go there, and the fill does not bring it back', () =>
    changed(lib, form([['groove', 8, { with: 'kick snare hat bass chords', bass: 'hold', exit: { kick: 6, bass: 4 } }], ['drop', 8], ['final', 8]]), () =>
    {
        for (let seed = 1; seed <= 4; ++seed)
        {
            const { all: [s] } = read({}, seed), end = i => Math.max(...s.of(i).map(n => n.at + n.len));
            assert(s.of(0).length && end(0) <= 97 && end(4) <= 64 && end(6) > 100, [end(0), end(4), end(6)].join());
        }
    }));

test('ways: a song draws how its band turns into a chorus, and the next time takes another', () =>
    changed(lib, { ...form([['verse', 8], ['drop', 8], ['verse', 8], ['final', 8]]),
        ways: [{ id: 'fill' }, { id: 'climb', keep: true, bass: '1 . . . 2 . . . 3 . . . 5 . . .' }, { id: 'stop', drums: { kick: hit(0) }, chords: 'X---............', pull: { bass: 4 } }] }, () =>
    {
        const last = (s, i) => s.of(i).filter(n => n.at >= (s.bars - 1)*16).map(n => n.at%16);
        const { song, all: [one, , two] } = read({ sWay: 'climb' }, 3);
        assert.deepEqual(last(one, 4), [0, 4, 8, 12]), assert(last(one, 0).length >= 3, 'the drums go on');
        assert.deepEqual(last(two, 0), [0]), assert.deepEqual([...new Set(last(two, 6))], [0]), assert.equal(last(two, 2).length, 0), assert(last(two, 4).every(x => x < 4));
        assert.equal(song.edit.draws.sWay, 'climb');
        const drawn = new Set; for (let seed = 1; seed <= 30; ++seed) drawn.add(read({}, seed).song.edit.draws.sWay);
        assert.equal(drawn.size, 3);
    }));

test('climb: the top of a last chorus\'s chords goes up to its end and never comes down', () =>
{
    const { studioVoicings, studioTops, musicScales } = require('./load.js').loadAll(['studioVoicings', 'studioTops', 'musicScales']), { registers, loops } = P.studioLibrary.ambient;
    let climbs = 0;
    for (const l of loops.filter(l => l.climbTop))
        for (const key of l.keys)
        {
            const home = musicScales[l.mode], tops = studioVoicings(l.last.map(c => P.studioBar(c, home)), key, registers.high, studioTops(l.climbTop, home)).map(v => v[v.length - 1]);
            tops.forEach((x, i) => assert(!i || x >= tops[i - 1], `${l.id} in ${key}: ${tops}`)), assert(tops[7] - tops[0] >= 5, `${l.id} in ${key}: ${tops}`), ++climbs;
        }
    assert(climbs > 20);
});

test('yields: soft chord hits rest while the tune sounds, strong ones and the first of a bar do not', () =>
    changed(lib, { ...form([['drop', 8], ['final', 8]]), comps: lib.comps.map(c => ({ ...c, chorus: 'x...x...X...x...', again: undefined, lift: undefined, last: undefined, top: undefined })) }, () =>
    {
        const sung = yields => { let under = { 0: 0, 4: 0, 8: 0, 12: 0 }, free = 0; changed(lib, { yields }, () =>
        {
            for (let seed = 1; seed <= 6; ++seed)
            {
                const { all: [s] } = read({}, seed), tune = s.of(5);
                for (const at of new Set(s.of(6).map(n => n.at)))
                    tune.some(n => n.at <= at && n.at + n.len > at) ? ++under[at%16] : ++free;
            }
        }); return { under, free }; };
        const all = sung(undefined), left = sung(true);
        assert(all.under[4] + all.under[12] > 10, JSON.stringify(all)), assert.equal(left.under[4] + left.under[12], 0, JSON.stringify(left));
        assert.equal(left.under[0], all.under[0]), assert.equal(left.under[8], all.under[8]), assert.equal(left.free, all.free);
    }));

test('yields: the last chorus keeps every hit, the band at its fullest', () =>
    changed(lib, { ...form([['drop', 8], ['final', 8]]), comps: lib.comps.map(c => ({ ...c, chorus: 'x...x...X...x...', again: undefined, lift: undefined, last: undefined, top: undefined })) }, () =>
    {
        const hits = yields => { let out; changed(lib, { yields }, () => { out = [1, 2, 3, 4, 5, 6].map(seed => read({}, seed).all[1].of(6).map(n => n.at + ':' + n.p).join()); }); return out; };
        assert.deepEqual(hits(true), hits(undefined));
    }));

// ---- the House pass
const { seeded } = require('../tools/studio/studio-check.js');
const songOf = seed => { const song = P.generate('house', {}, seeded(seed)), studio = P.arrangeLast().studio, v = P.songValidate(song), l = P.songLayout(v); return { studio, way: song.edit.draws.sWay, plan: v.sections.map(s => s.name + s.bars).join(' '),
    all: l.sections.map((s, k) => ({ name: v.sections[s.section].name, bars: v.sections[s.section].bars, of: i => l.notes.filter(n => n.position == k && n.inst == i).map(n => ({ at: n.step - Math.round(s.start/l.stepSamples), p: Math.round(n.pitch), len: Math.round(n.length/l.stepSamples) })) })) }; };

test('House: a later verse stands on another band, the last drop on a third, and the kick keeps its floor', () =>
{
    let later = 0, floor = 0, beats = 0;
    const alike = (a, b, i) => { const bars = Math.min(a.bars, b.bars)*16, set = s => new Set(s.of(i).filter(n => n.at < bars).map(n => n.at + (i > 3 ? ':' + n.p : ''))), x = set(a), y = set(b); return [...x].filter(k => y.has(k)).length/new Set([...x, ...y]).size; };
    for (let seed = 1; seed <= 60; ++seed)
    {
        const { all } = songOf(seed), verses = all.filter(s => s.name == 'verse'), drops = all.filter(s => s.name == 'drop');
        if (verses.length > 1)
            ++later, assert(alike(verses[0], verses[1], 6) < .55, `${seed}: the same chords`), assert(alike(verses[0], verses[1], 4) < .8, `${seed}: the same bass`);
        assert(alike(drops[0], drops.at(-1), 4) < .6, `${seed}: the last drop's bass is the first's`);
        // (a last drop may open bare, and the last bar is the way into what comes next)
        for (const s of drops.slice(0, -1))
            for (let b = 0; b < s.bars - 1; ++b)
                for (const q of [0, 4, 8, 12])
                    ++beats, floor += s.of(0).some(n => n.at == b*16 + q);
    }
    assert(later > 12, later + ' songs with two verses'), assert(floor/beats > .98, floor/beats);
});

test('House: six ways into a drop, eight plans, and no one of them in more than a third of the songs', () =>
{
    const ways = {}, plans = {};
    for (let seed = 1; seed <= 120; ++seed) { const s = songOf(seed); ways[s.way] = (ways[s.way] || 0) + 1, plans[s.studio.form] = (plans[s.studio.form] || 0) + 1; }
    assert.equal(Object.keys(ways).length, 6), assert.equal(Object.keys(plans).length, 8);
    assert(Math.max(...Object.values(ways), ...Object.values(plans)) <= 40, JSON.stringify({ ways, plans }));
});

test('awayShort: a break of four bars says the hook\'s own words for a break', () =>
{
    const sung = short => { let n = 0; changed(lib, { ...form([['verse', 8], ['drop', 8], ['break', 4], ['final', 8]]), awayShort: short }, () => { for (let seed = 1; seed <= 12; ++seed) {
        const { song, all } = read({ sHook: 'hou-h1a' }, seed), hook = lib.hooks.find(h => h.id == 'hou-h1a'), words = hook.away.replace(/\|/g, ' ').trim().split(/\s+/).map((x, i) => /^[1-7]/.test(x) ? i : -1).filter(i => i >= 0).join();
        n += song && all.find(s => s.name == 'break').of(5).map(x => x.at).join() == words; } }); return n; };
    assert.equal(sung(true), 12), assert.equal(sung(false), 0);
});

test('Techno: the last drop keeps its arp beside the second voice, and is no thinner than the drop before', () =>
{
    let thin = 0;
    for (let seed = 1; seed <= 30; ++seed)
    {
        const v = P.songValidate(P.generate('techno', {}, seeded(seed))), l = P.songLayout(v), drops = l.sections.map((s, k) => k).filter(k => v.sections[l.sections[k].section].name == 'drop'),
            count = (k, i) => l.notes.filter(n => n.position == k && i.includes(n.inst)).length/v.sections[l.sections[k].section].bars;
        assert(count(drops.at(-1), [7]) > 0, `${seed}: no arp`), assert(count(drops.at(-1), [9]) > 0, `${seed}: no second voice`);
        thin += count(drops.at(-1), [5, 7, 9]) < count(drops.at(-2), [5, 7, 9]);
    }
    assert(thin < 3, thin + ' of 30 thinner');
});

test('four bars of tune over a verse of eight: the second time they end another way', () =>
{
    for (const style of ['house', 'lofi'])
    {
        let verses = 0, twice = 0;
        for (let seed = 1; seed <= 50; ++seed)
        {
            const v = P.songValidate(P.generate(style, {}, seeded(seed))), l = P.songLayout(v);
            l.sections.forEach((s, k) =>
            {
                const { name, bars } = v.sections[s.section], at = Math.round(s.start/l.stepSamples), half = h => l.notes.filter(n => n.position == k && n.inst == 5 && n.step - at >> 6 == h).map(n => (n.step - at)%64 + ':' + n.pitch).join();
                if (name == 'verse' && bars == 8 && half(0)) ++verses, twice += half(0) == half(1);
            });
        }
        assert(verses > 30 && twice <= verses*.05, `${style}: ${twice} of ${verses}`);
    }
});

test('a run-out stands on the chords its words were written for: the chorus\'s own, where the loop has them', () =>
    changed(lib, form([['verse', 8], ['drop', 8], ['break', 4], ['final', 8]]), () =>
    {
        const loop = lib.loops.find(l => l.id == 'hou-l4'), pcs = s => [...new Set(s.of(6).filter(n => n.at >= 16 && n.at < 30).map(n => mod(n.p, 12)))].sort((a, b) => a - b).join();
        let differ = 0, tried = 0;
        for (let seed = 1; seed <= 12; ++seed)
        {
            const { song, all } = read({ sLoop: loop.id, sEnd: 'run' }, seed), end = all.at(-1), drop = all.find(s => s.name == 'drop'), verse = all.find(s => s.name == 'verse');
            if (!song || end.name == 'final') continue;
            ++tried, differ += pcs(verse) != pcs(drop);
            const extra = pcs(end).split(',').filter(x => !pcs(drop).split(',').includes(x));
            assert(extra.length < 2, `${seed}: ${pcs(end)} under words of ${pcs(drop)}`);
        }
        assert(tried > 5 && differ > 5, `${tried} ${differ}`);
    }));

test('clearReplies: an answer that strikes keys the chords hold is said an octave up', () =>
{
    const buried = (style, on) => { const lib = P.studioLibrary[style]; let n = 0, all = 0; changed(lib, { clearReplies: on }, () => { for (let seed = 1; seed <= 40; ++seed) {
        const l = P.songLayout(P.songValidate(P.generate(style, {}, seeded(seed)))), chords = l.notes.filter(x => x.inst == 6);
        for (const x of l.notes.filter(x => x.inst == 7)) ++all, n += chords.some(c => c.pitch == x.pitch && c.step <= x.step && c.step + c.length/l.stepSamples > x.step); } }); return n/all; };
    for (const style of ['dnb', 'lofi']) { const on = buried(style, true), off = buried(style, undefined); assert(on < off*.85, `${style}: ${on} of ${off}`); }
});

// ---- how it is played (the reader of dynamics and space, 2026-12-25)

test('a fill grows into its last hit: hardly a run of three or more on one drum stays at one level', () =>
{
    for (const style of ['synthwave', 'chiptune', 'techno'])
    {
        let runs = 0, flat = 0;
        for (let seed = 1; seed <= 30; ++seed)
        {
            const s = P.generate(style, {}, seeded(seed));
            for (const { inst, notes } of s.patterns.filter(p => p.inst == 1))
            {
                const hits = notes.filter(n => n[3] >= .5).sort((a, b) => a[0] - b[0]); let run = [];
                for (const x of [...hits, [1e9]])
                    run.length && x[0] - run.at(-1)[0] <= 2 ? run.push(x) : (run.length > 2 && (++runs, flat += Math.max(...run.map(n => n[3])) - Math.min(...run.map(n => n[3])) < .02), run = [x]);
            }
        }
        assert(runs > 5 && flat <= runs*.15, `${style}: ${flat} of ${runs}`);
    }
});

test('a struck chord\'s top voice, the written line, sounds over the others', () =>
{
    for (const style of ['house', 'lofi', 'dnb'])
    {
        let chords = 0, crowned = 0;
        for (let seed = 1; seed <= 10; ++seed)
            for (const { notes } of P.generate(style, {}, seeded(seed)).patterns.filter(p => p.inst == 6))
                for (const step of new Set(notes.map(n => n[0])))
                {
                    const all = notes.filter(n => n[0] == step).sort((a, b) => b[1] - a[1]);
                    if (all.length > 2) ++chords, crowned += all[0][3] > Math.max(...all.slice(1).map(n => n[3]));
                }
        assert(chords > 100 && crowned > chords*.9, `${style}: ${crowned} of ${chords}`);
    }
});

test('a verse\'s chords are well closed and its chorus opens them, except where the style keeps them open', () =>
{
    const first = (style, re) => [...Array(20).keys()].flatMap(seed => { const s = P.generate(style, {}, seeded(seed + 1)), own = s.instruments[6].cutoff ?? 1; return s.sections.filter(x => re.test(x.name)).flatMap(x => (x.auto || []).filter(a => a.inst == 6 && a.param == 'cutoff').map(a => a.points[0][1]/own)); });
    const mean = a => a.reduce((x, y) => x + y, 0)/a.length;
    for (const style of ['synthwave', 'house', 'dnb'])
        assert(mean(first(style, /verse/)) < .68, `${style} ${mean(first(style, /verse/))}`), assert(mean(first(style, /chorus|drop/)) > mean(first(style, /verse/)) + .08, style);
    // (as written, sMove 0: overnight 22's openings close a chiptune's chords too, and open them again)
    const still = [...Array(20).keys()].map(seed => songWith('chiptune', { sMove: 0 }, seed + 1).song).flatMap(s => s.sections.filter(x => /verse/.test(x.name)).flatMap(x => (x.auto || []).filter(a => a.inst == 6 && a.param == 'cutoff').map(a => a.points[0][1]/(s.instruments[6].cutoff ?? 1))));
    assert(mean(still) > .8);
});
