'use strict';
// The code review of 2026-12-30, the generator's part: what a dial, a switch or a small change does to a song.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'reroll', 'repin', 'setEuclid', 'setFilter', 'setArrange', 'arrangeEdit', 'arrangeOf', 'rearrange', 'mutate', 'randomizeInstrument', 'setVolume', 'newMovement', 'songMaxSeconds', 'musicStyles', 'musicScales', 'studioLibrary', 'studioFight', 'studioResolve', 'studioBar', 'studioMod', 'studioTops', 'studioVoiceBars', 'songValidate', 'songLayout', 'arrangeLast']);

const notesOf = (song, inst) => P.songLayout(P.songValidate(song)).notes.filter(n => n.inst == inst);
const songs = (style, count, from, pinned = {}) => [...Array(count).keys()].map(k => P.generate(style, pinned, seeded(from + k)));

test('Ambient\'s snare dial plays its hits where the pulse was, from the first verse on', () =>
{
    for (const song of songs('ambient', 12, 700))
    {
        const dialled = P.setEuclid(song, 'snare', [3, 16, 0]), hits = notesOf(dialled, 1);
        assert.ok(hits.length, 'the row went silent');
        assert.deepStrictEqual([...new Set(hits.map(n => n.step%16))].sort((a, b) => a - b), [0, 6, 11]);
        // (as many bars as before, where it had a pulse, and nothing in the last chord)
        const sections = song => new Set(notesOf(song, 1).map(n => n.position)), had = sections(song);
        had.size && assert.deepStrictEqual([...sections(dialled)], [...had]);
        assert.deepStrictEqual(P.setEuclid(dialled, 'snare', null).patterns, song.patterns);
    }
});

test('with its filter kept still, the bass still stops before the chorus it stopped before', () =>
{
    let stops = 0;
    for (const style of ['house', 'techno', 'dnb', 'synthwave'])
        for (const song of songs(style, 12, 400))
        {
            const volume = (s, i) => s.sections.map(x => (x.auto || []).filter(a => a.inst == i && a.param == 'vol')), was = volume(song, 4);
            const still = P.setFilter(song, 4, { still: true });
            stops += was.flat().length;
            assert.deepStrictEqual(volume(still, 4), was, style);
            assert.ok(!still.sections.some(x => (x.auto || []).some(a => a.inst == 4 && a.param == 'cutoff')), style + ': its filter moves');
            // (the tune's own lift was there for its closed filter, and goes with it)
            assert.ok(!volume(P.setFilter(song, 5, { still: true }), 5).flat().length, style + ': the tune is still lifted');
        }
    assert.ok(stops > 5, 'only ' + stops + ' stops to look at');
});

test('Space puts both hands of a piano in the same room, and leaves a band\'s low end dry', () =>
{
    for (const space of [0, 2])
    {
        for (const song of songs('piano', 4, 50))
        {
            const made = song.instruments, moved = P.repin(song, { space }).instruments, share = i => moved[i].reverb/made[i].reverb;
            assert.ok(Math.abs(moved[4].reverb - made[4].reverb) > .05, 'the left hand stays where it was');
            assert.ok(space ? share(4) > 1 : Math.abs(share(4) - share(5)) < .02);
        }
        for (const song of songs('house', 4, 50))
            for (const i of [0, 4])
                assert.strictEqual(P.repin(song, { space }).instruments[i].reverb, song.instruments[i].reverb);
    }
});

// a part's onsets in a section of the order, as [step from the section's start, pitch from the key]
const partIn = (song, position, inst) =>
{
    const v = P.songValidate(song), l = P.songLayout(v), from = l.sections.slice(0, position).reduce((n, x) => n + v.sections[x.section].bars*l.barSteps, 0);
    return l.notes.filter(n => n.inst == inst && n.position == position).map(n => [n.step - from, Math.round(n.pitch - v.key)]);
};

test('Techno keeps the tune\'s last words and its lifts for the last drop', () =>
{
    const lib = P.studioLibrary.techno;
    for (const f of lib.forms)
        for (const [kind, , own] of f.sections)
            kind == 'final' || own && assert.ok(own.play != 'lift' && !['last', 'second'].includes(own.tune), f.id + ': a ' + kind + ' says the last drop\'s words');
    for (const hook of lib.hooks.filter(h => h.last && h.strategy != 'groove').slice(0, 8))
    {
        const made = P.generate('techno', {}, seeded(9)), draws = { ...made.edit.draws, sLoop: hook.loops[0], sHook: hook.id, sForm: 'halves', scale: lib.loops.find(l => l.id == hook.loops[0]).mode };
        const song = P.musicStyles.techno.build(draws, {}), drops = song.sections.map((s, i) => s.name == 'drop' ? i : -1).filter(i => i >= 0), tunes = drops.map(i => JSON.stringify(partIn(song, i, 5)));
        assert.ok(tunes.slice(0, -1).every(x => x != tunes[tunes.length - 1]), hook.id + ': the last drop\'s tune was heard before it');
    }
});

test('every part an opening of Techno or Lo-fi names comes in before the opening ends', () =>
{
    const slots = { kick: 0, snare: 1, hat: 2, perc: 3, bass: 4, lead: 5, chords: 6, arp: 7 };
    for (const style of ['techno', 'lofi'])
    {
        const lib = P.studioLibrary[style], forms = lib.forms.filter(f => f.sections[0][0] == 'intro' && !f.sections[0][2]);
        for (const intro of lib.intros)
            for (const form of forms.filter(f => !lib.avoid.some(p => p.includes(f.id) && p.includes(intro.id))))
            {
                const bars = form.sections[0][1];
                for (const [part, bar] of Object.entries(intro.enter))
                    assert.ok(bar < bars, `${intro.id} in ${form.id}: its ${part} waits for bar ${bar + 1} of ${bars}`);
            }
        // (and they are heard to, but where the opening's last bar is a way into a chorus, which may take them out again)
        for (const song of songs(style, 30, 1500))
        {
            const d = song.edit.draws, form = lib.forms.find(f => f.id == d.sForm), intro = lib.intros.find(i => i.id == d.sIntro);
            if (forms.includes(form) && !/chorus|drop/.test(form.sections[1][0]))
                for (const part of ['kick', 'bass'])
                    intro.enter[part] === undefined || lib.pockets.find(p => p.id == d.sPocket).verse[part] === undefined && part == 'kick' || assert.ok(partIn(song, 0, slots[part]).length, `${style} ${d.sIntro}: no ${part}`);
        }
    }
});

test('a root laid under Ambient\'s pads is under every voice they strike while it sounds', () =>
{
    let looked = 0;
    for (const [seed, sHook] of [[41985], [42079], ...[...Array(16).keys()].map(k => [600 + k, ['amb-h8a', 'amb-h8b', 'amb-h8c'][k%3]])])
    {
        const s = P.musicStyles.ambient, d = s.draw({}, seeded(seed));
        sHook && Object.assign(d, { sLoop: 'amb-l8', sHook, scale: 'minor', key: [-6, -5, -4, -3, -2][seed%5], sComp: 'amb-c4' });
        const song = s.build(d, {}), l = P.songLayout(P.songValidate(song)), pads = l.notes.filter(n => n.inst == 6), end = n => n.step + Math.round(n.length/l.stepSamples);
        for (const a of pads)
            for (const b of pads)
                if (b.pitch - a.pitch == 1 && Math.min(end(a), end(b)) - Math.max(a.step, b.step) > 2)
                    assert.fail(`seed ${seed}: ${a.pitch} and ${b.pitch} held together at step ${Math.max(a.step, b.step)}`);
        ++looked;
    }
    assert.strictEqual(looked, 18);
});

const arranged = s => [s.order, s.loop, s.loopEnd];
test('a person\'s own arrangement lives through every tempo, whatever the ending does there', () =>
{
    let longer = 0;
    for (const style of Object.keys(P.musicStyles))
        for (const made of songs(style, 6, 900, { bpm: 89 }))
        {
            const mine = P.setArrange(made, P.arrangeEdit(P.arrangeEdit(P.arrangeOf(made), 'copy', 1), 'move', 2, 3));
            for (const bpm of [90, 120, 72])
            {
                const next = P.repin(mine, { bpm });
                next.sections[next.sections.length - 1].bars == made.sections[made.sections.length - 1].bars || ++longer;
                assert.ok(next.edit.draws.arrange, `${style} at ${bpm}: let go`);
                assert.deepStrictEqual(arranged(P.repin(next, { bpm: 89 })), arranged(mine), style + ': and back');
            }
            assert.ok(!P.rearrange(mine, seeded(3)).edit.draws.arrange, style + ': New arrangement makes other sections');
        }
    assert.ok(longer > 20, 'only ' + longer + ' endings of another length');
});

test('an arrangement too long for a slow tempo keeps its ending and gives up its copies first', () =>
{
    for (const style of ['house', 'jazzhop', 'ambient'])
        for (const made of songs(style, 3, 40, { bpm: 128 }))
        {
            const seconds = s => s.order.reduce((n, k) => n + s.sections[k].bars, 0)*240/s.bpm, last = made.order.length - 1;
            let mine = made;
            try { for (;;) mine = P.setArrange(mine, P.arrangeEdit(P.arrangeOf(mine), 'copy', 2)); } catch (e) { assert.match(e.message, /5 minutes|64/); }
            const slow = P.repin(mine, { bpm: 80 }), v = P.songValidate(slow);
            assert.ok(seconds(slow) <= P.songMaxSeconds && seconds(slow) > 200, style + ': ' + seconds(slow) + ' s');
            assert.deepStrictEqual(arranged(v), arranged(slow), 'the player takes it as it is');
            assert.strictEqual(slow.sections[slow.order.at(-1)].name, 'ending');
            seconds(made)*128/80 < 280 && assert.strictEqual(new Set(slow.order).size, last + 1, style + ': a section it played once is gone');
            assert.ok(slow.loop < slow.loopEnd && slow.loopEnd <= slow.order.length);
            assert.deepStrictEqual(arranged(P.repin(slow, { bpm: 128 })), arranged(mine), 'a faster tempo brings it all back');
        }
});

test('another bass is heard as another bass under the bass\'s Euclid dial, on the same hits', () =>
{
    for (const style of Object.keys(P.musicStyles).filter(k => k != 'piano'))
        for (const [k, made] of songs(style, 4, 60).entries())
        {
            const dialled = P.setEuclid(made, 'bass', [5, 16, 0]), next = P.reroll(dialled, 'bass', seeded(k)), of = s => notesOf(s, 4), hits = s => of(s).map(n => n.step).join();
            assert.strictEqual(hits(next), hits(dialled), style + ': the hits are the dial\'s');
            assert.notDeepStrictEqual(of(next).map(n => n.pitch), of(dialled).map(n => n.pitch), style + ': nothing changed');
            // (low, clear of the chords)
            assert.ok(of(next).every(n => n.pitch - next.key <= P.studioLibrary[style].registers.bass[1] + 12), style);
        }
});

test('another tune moves no other part\'s filter', () =>
{
    const curves = (s, i) => [s.instruments[i].move, s.instruments[i].phaser, s.sections.map(x => (x.auto || []).filter(a => a.inst == i))];
    for (const [style, from] of [['synthwave', 7013], ['synthwave', 7025], ['lofi', 7000], ['lofi', 7006], ['lofi', 7008], ['house', 7004], ['house', 7032], ['house', 7058], ['jazzhop', 7022], ['jazzhop', 7024], ['jazzhop', 7058], ['techno', 7001], ['dnb', 7001], ['chiptune', 7001], ['ambient', 7001]])
    {
        const song = P.generate(style, {}, seeded(from)), next = P.reroll(song, 'melody', seeded(from - 7000));
        for (const i of [0, 1, 2, 3, 4, 6])
            assert.deepStrictEqual(curves(next, i), curves(song, i), `${style} ${from}: instrument ${i}`);
    }
});

test('a drum an opening or a break is made of is in every pocket it may be played with', () =>
{
    // (the heartbeat's kick; the shaker that comes in first; what builds a Techno opening)
    for (const [style, list, id, variant, row] of [['synthwave', 'breaks', 'syn-k2', 'break', 'kick'], ['dnb', 'intros', 'dnb-i4', 'intro', 'perc'], ['dnb', 'intros', 'dnb-i6', 'intro', 'perc'],
        ...['tec-i1', 'tec-i2', 'tec-i3', 'tec-i4'].flatMap(id => [['techno', 'intros', id, 'intro', 'hat'], ['techno', 'intros', id, 'intro', 'perc']]), ['techno', 'intros', 'tec-i7', 'intro', 'hat']])
    {
        const lib = P.studioLibrary[style], layer = lib[list].find(x => x.id == id);
        assert.ok(list == 'breaks' ? layer.drums.includes(row) : layer.enter[row] !== undefined, id);
        for (const pocket of lib.pockets)
            assert.ok(/[Xxo]/.test((pocket[variant] || {})[row] || ''), `${id} with ${pocket.id}: no ${row}`);
    }
});

test('every opening has a form it can open', () =>
{
    for (const [style, lib] of Object.entries(P.studioLibrary))
        for (const intro of lib.intros)
            assert(lib.forms.some(f => f.sections.some(([kind, , own]) => kind == 'intro' && !own) && !P.studioFight(lib, intro.id, f.id)), style + ' ' + intro.id);
});

test('a scale set by hand leaves a choice of chords', () =>
{
    for (const [style, lib] of Object.entries(P.studioLibrary))
        for (const mode of new Set(lib.loops.map(l => l.mode)))
            assert(lib.loops.filter(l => l.mode == mode).length > 1, `${style}: one loop in ${mode}`);
});

test('a tune that is switched off is never the next one: not on a reroll, not in another scale', () =>
{
    let n = 0;
    for (const style of ['synthwave', 'jazzhop'])
    {
        const lib = P.studioLibrary[style], off = id => lib.hooks.find(h => h.id == id).strategy == 'groove';
        assert.strictEqual(lib.grooveShare, 0);
        const tune = song => P.studioResolve(lib, song.edit.draws).hook.id;
        for (let song of songs(style, 40, 1300))
        {
            for (const scale of ['minor', 'dorian', 'major'])
                assert(!off(tune(P.repin(song, { scale }))), `${style}: ${scale}`);
            for (let k = 0; k < 5; ++k)
            {
                const next = P.reroll(song, 'melody', seeded(50*n + k));
                assert(!off(tune(next)), `${style}: ${tune(song)} gave ${tune(next)}`);
                // (now and then no other tune goes with the rest of the song: then its arp is new)
                assert.notDeepStrictEqual([tune(next), next.edit.draws.sArp], [tune(song), song.edit.draws.sArp]);
                song = next, ++n;
            }
        }
    }
});

test('a song whose own settings are damaged is told so in plain words', () =>
{
    let song = P.setEuclid(P.generate('lofi', {}, seeded(5)), 'bass', [5, 16, 0]);
    song = P.setArrange(song, P.arrangeEdit(P.arrangeOf(song), 'copy', 2));
    const verbs = { reroll: s => P.reroll(s, 'bass', seeded(3)), rearrange: s => P.rearrange(s, seeded(3)), mutate: s => P.mutate(s, seeded(3)), repin: s => P.repin(s, { bpm: 80 }),
        knobs: s => P.randomizeInstrument(s, 5, seeded(3)), euclid: s => P.setEuclid(s, 'bass', [3, 16, 0]), volume: s => P.setVolume(s, 5, 1), filter: s => P.setFilter(s, 5, { offset: .1 }),
        movement: s => P.newMovement(s, seeded(3)), arrange: s => P.setArrange(s, P.arrangeEdit(P.arrangeOf(s), 'copy', 1)) };
    const harm = [e => delete e.pinned, e => e.pinned = null, e => e.draws = 'zz', e => delete e.draws.bpm, e => e.draws.key = .5, e => e.draws.swing = null, e => delete e.draws.knobs, e => e.draws.knobs = 7,
        e => e.draws.vols = 'zz', e => e.draws.euclid = 1, e => e.draws.filter = [], e => e.draws.own = 'zz', e => delete e.draws.arrange.order, e => e.draws.arrange.order = [null], e => e.draws.arrange.order[0] = 'zz', e => e.draws.arrange.loop = -1];
    for (const [name, verb] of Object.entries(verbs))
    {
        verb(JSON.parse(JSON.stringify(song)));
        for (const hurt of harm)
        {
            const bad = JSON.parse(JSON.stringify(song));
            hurt(bad.edit);
            assert.throws(() => verb(bad), /not made here|damaged/, name + ': ' + hurt);
        }
    }
    // (an arrangement of sections the song has not got is let go, as one made for another form is)
    const far = JSON.parse(JSON.stringify(song));
    far.edit.draws.arrange.order[1] = 99;
    assert.strictEqual(P.reroll(far, 'bass', seeded(3)).edit.draws.arrange, undefined);
});

test('no two tunes of a style say the same line', () =>
{
    for (const [style, lib] of Object.entries(P.studioLibrary))
    {
        const said = new Map;
        for (const h of lib.hooks)
            for (const [k, text] of Object.entries(h).filter(([k, x]) => typeof x == 'string' && x.includes('. .')))
            {
                const line = text.replace(/\s/g, '');
                assert(!said.has(line) || said.get(line) == h.id, `${style}: ${h.id} ${k} is ${said.get(line)}'s`), said.set(line, h.id);
            }
    }
});

test('the top line written over a loop\'s chords is one the pads can sing, in the keys its songs are in', () =>
{
    for (const [style, lib] of Object.entries(P.studioLibrary))
    {
        const keys = {}, asked = {}, missed = {};
        for (let i = 0; i < 300; ++i)
        {
            const d = P.musicStyles[style].draw({}, seeded(5000 + i));
            (keys[d.sLoop] ||= new Set).add(d.key);
        }
        for (const loop of lib.loops)
        {
            const scale = P.musicScales[loop.mode];
            for (const [row, chords, text] of [['top', loop.chords, loop.top], ['verse2Top', loop.verse2 || loop.chords, loop.verse2Top], ['breakTop', loop.break, loop.breakTop], ['chorusTop', loop.chorus, loop.chorusTop], ['lastTop', loop.last, loop.lastTop]])
                if (chords && text)
                    for (const key of keys[loop.id] || [])
                    {
                        const tops = P.studioTops(text, scale), voiced = P.studioVoiceBars(chords.map(c => P.studioBar(c, scale)), key, lib.registers.chords, tops);
                        asked[row] = (asked[row] || 0) + tops.length;
                        missed[row] = (missed[row] || 0) + voiced.filter((v, i) => P.studioMod(v[v.length - 1] - key - tops[i], 12)).length;
                    }
        }
        for (const row in asked)
            assert.ok(missed[row]/asked[row] < 1/7, `${style}: ${missed[row]} of the ${asked[row]} notes of ${row} are not sung`);
    }
});
