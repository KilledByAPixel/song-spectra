'use strict';
// Overnight 21: Randomize gives consecutive songs other openings, grooves and basses. The song is chosen as before (generateFresh:
// twelve draws, the one that repeats least); then only the layer that would repeat is swapped for one that fits.
const test = require('node:test'), assert = require('node:assert/strict');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['musicStyles', 'studioLibrary', 'studioFight', 'studioFits', 'studioResolve', 'studioFreshen', 'generateFresh', 'generate']);
const plays = (lib, d) => { const s = lib.forms.find(f => f.id == d.sForm).sections[0]; return s[0] == 'intro' && !s[2]; };
const intros = (lib, heard) => heard.slice(-3).filter(x => plays(lib, x)).map(x => x.sIntro);
const clone = x => JSON.parse(JSON.stringify(x));

test('no opening of the last three songs comes back, nor the last groove or bass, where the library has another that fits', () =>
{
    for (const [style, lib] of Object.entries(P.studioLibrary))
        for (const seed of [11, 29])
        {
            const rng = seeded(seed), heard = [];
            for (let i = 0; i < 25; ++i)
            {
                const d = P.generateFresh(style, {}, heard, rng).edit.draws, last = heard[heard.length - 1] || {}, l = P.studioResolve(lib, d), at = `${style} seed ${seed} song ${i}`;
                const free = (list, keys) => list.filter(x => studioFitsAll(x, l.loop) && !keys.some(k => P.studioFight(lib, x.id, d[k])));
                if (plays(lib, d) && intros(lib, heard).includes(d.sIntro))
                    assert(!lib.intros.some(x => !['sHook', 'sForm', 'sArp'].some(k => P.studioFight(lib, x.id, d[k])) && !intros(lib, heard).includes(x.id)), at + ': an opening again');
                if (last.sPocket == d.sPocket)
                    assert(free(lib.pockets, ['sBass', 'sComp', 'sHook']).length < 2, at + ': the groove again');
                if (last.sBass == d.sBass)
                    assert(free(lib.basses.filter(b => !l.hook.basses || l.hook.basses.includes(b.id)), ['sPocket', 'sComp', 'sHook']).length < 2, at + ': the bass again');
                heard.push(clone(d));
            }
        }
    function studioFitsAll(x, loop) { return P.studioFits(x, loop); }
});

test('a swap brings no new pair of layers that fight, and the song plays the layers it names', () =>
{
    const pairs = [['sPocket', 'sBass'], ['sPocket', 'sComp'], ['sPocket', 'sHook'], ['sBass', 'sComp'], ['sBass', 'sHook'], ['sIntro', 'sHook'], ['sIntro', 'sForm'], ['sIntro', 'sArp']];
    for (const [style, lib] of Object.entries(P.studioLibrary))
    {
        const S = P.musicStyles[style], rng = seeded(5);
        for (let i = 0; i < 150; ++i)
        {
            // the hardest history there is: the last song was this very one
            const d = S.draw({}, rng), was = clone(d);
            P.studioFreshen(lib, d, [was], rng);
            for (const [a, b] of pairs)
                assert(!P.studioFight(lib, d[a], d[b]) || P.studioFight(lib, was[a], was[b]), `${style}: ${d[a]} beside ${d[b]}`);
            const settled = S.settle(clone(d));
            for (const k of ['sPocket', 'sBass', 'sIntro', 'sHook', 'sLoop', 'sComp', 'sForm'])
                assert.equal(settled[k], d[k], `${style}: ${k} does not stay`);
            for (const k of Object.keys(was))
                ['sPocket', 'sBass', 'sIntro'].includes(k) || assert.deepEqual(d[k], was[k], `${style}: ${k} was not to change`);
        }
    }
});

test('an opening no draw offered is found, one with no other keeps its own, and a song that plays none is left alone', () =>
{
    const lib = { loops: [{ id: 'l', mode: 'minor' }], hooks: [{ id: 'h', loops: ['l'] }], pockets: [{ id: 'p' }], basses: [{ id: 'b' }], comps: [{ id: 'c' }], arps: [{ id: 'a' }], breaks: [{ id: 'k' }], palettes: [{ name: 's' }],
        intros: [{ id: 'i1' }, { id: 'i2' }], forms: [{ id: 'f', sections: [['intro', 4]] }, { id: 'cold', sections: [['verse', 8]] }], avoid: [] };
    const d = { scale: 'minor', sLoop: 'l', sHook: 'h', sPocket: 'p', sBass: 'b', sComp: 'c', sArp: 'a', sIntro: 'i1', sForm: 'f', sBreak: 'k', palette: 's' };
    const fresh = (l, song, heard) => { const next = clone(song); P.studioFreshen(l, next, heard, seeded(1)); return next; };
    assert.equal(fresh(lib, d, [d]).sIntro, 'i2');
    assert.equal(fresh({ ...lib, avoid: [['i2', 'h']] }, d, [d]).sIntro, 'i1');
    assert.equal(fresh(lib, { ...d, sForm: 'cold' }, [d]).sIntro, 'i1');
    // (one that was drawn but never heard, in a song that opens cold, does not count)
    assert.equal(fresh(lib, d, [{ ...d, sForm: 'cold' }]).sIntro, 'i1');
    // (nor one in a song whose form has an opening written for it)
    const own = { ...lib, forms: [...lib.forms, { id: 'own', sections: [['intro', 4, { with: 'kick' }]] }] };
    assert.equal(fresh(own, d, [{ ...d, sForm: 'own' }]).sIntro, 'i1');
    assert.equal(fresh(own, { ...d, sForm: 'own' }, [d]).sIntro, 'i1');
    // (both heard among the last three: the older one comes back, not the last)
    assert.equal(fresh(lib, d, [{ ...d, sIntro: 'i2' }, d]).sIntro, 'i2');
    assert.equal(fresh(lib, d, []).sIntro, 'i1');
});

test('what a person pinned stays, and a song made without a history is the one its seed always made', () =>
{
    const rng = seeded(3), heard = [];
    for (let i = 0; i < 12; ++i)
    {
        const s = P.generateFresh('dnb', { bpm: 172, key: 5, scale: 'minor' }, heard, rng);
        assert.deepEqual([s.bpm, s.edit.draws.key, s.edit.draws.scale], [172, 5, 'minor']);
        heard.push(clone(s.edit.draws));
    }
    for (const style of Object.keys(P.studioLibrary))
        assert.deepEqual(clone(P.generateFresh(style, {}, [], seeded(7))), clone(P.generate(style, {}, seeded(7))), style);
});

test('no two layers the library keeps apart are drawn together, nor an arpeggio and chords by a reroll of either', () =>
{
    // (only layers count: 'open' is a form of Synthwave's and also which words a break remembers, sRecall)
    // (the arpeggio and the chords never looked at each other: one Chiptune song in 28 had the pair it was told to avoid)
    for (const [style, lib] of Object.entries(P.studioLibrary))
    {
        const S = P.musicStyles[style], rng = seeded(77);
        const apart = d => { const has = new Set(['sLoop', 'sHook', 'sPocket', 'sBass', 'sComp', 'sArp', 'sIntro', 'sBreak', 'sForm'].map(k => d[k])); return (lib.avoid || []).filter(p => p.every(id => has.has(id))).map(p => p.join(' beside ')); };
        for (let i = 0; i < 400; ++i)
        {
            const d = S.draw({}, rng);
            assert.deepEqual(apart(d), [], style);
            for (const part of ['melody', 'chords'])
            {
                const n = { ...d, ...S.parts[part](rng, d) }, own = lib.hooks.find(h => h.id == n.sHook).arps;
                assert(own && own.length < 2 || !P.studioFight(lib, n.sArp, n.sComp), `${style}, ${part} drawn again: ${n.sArp} beside ${n.sComp}`);
            }
        }
    }
});
