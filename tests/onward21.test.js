'use strict';
// Overnight 21: a riff of one or two bars said for eight bars is one bar said eight times. Where a form names its parts,
// the second half of the first long groove says what the hook's later verse says.
const test = require('node:test'), assert = require('node:assert/strict');
const { songWith, P } = require('../tools/studio/studio-check.js'), habit = require('../tools/studio/habits.js');
const lib = P.studioLibrary.techno, bars = (s, from, to) => JSON.stringify(s.of(5).filter(n => n.at >= from*16 && n.at < to*16).map(n => [n.at - from*16, n.p]));

test('Techno: the first long groove moves on to the riff\'s other words in its second half', () =>
{
    const form = lib.forms.find(f => { const [name, n, own] = f.sections[1]; return name == 'groove' && n == 8 && own && / lead/.test(own.with) && !own.play && !own.tune; });
    assert(form, 'a form with a first groove of eight bars and the riff in it');
    let moved = 0, asked = 0;
    for (const h of lib.hooks.filter(h => h.verse && h.verse2 && h.verse2 != h.verse && P.studioParse('line', h.verse).bars <= 4))
    {
        const s = habit.read(songWith('techno', { sHook: h.id, sForm: form.id }, 3).song)[1];
        ++asked, moved += bars(s, 0, 4) != bars(s, 4, 8);
    }
    assert(asked >= 20 && moved >= asked*.9, `${moved} of ${asked} riffs move on`);
});

test('Synthwave: no eight-bar break without the tune, and none before a verse', () =>
{
    const lib = P.studioLibrary.synthwave, bare = lib.breaks.filter(b => !b.lead), long = lib.forms.filter(f => f.sections.some(([name, n], i) => name == 'break' && (n >= 8 || (f.sections[i + 1] || [])[0] == 'verse')));
    assert(bare.length && long.length >= 3);
    for (const b of bare)
        for (const f of long)
            assert(lib.avoid.some(p => p.includes(b.id) && p.includes(f.id)), `${b.id} with ${f.id}`);
});

test('a verse of four bars does not go silent after two: it borrows the other verse\'s words', () =>
{
    let asked = 0;
    for (const style of ['dnb', 'lofi', 'house', 'jazzhop'])
    {
        const lib = P.studioLibrary[style], form = lib.forms.find(f => f.sections.some(([name, n, own]) => name == 'verse' && n == 4 && !own));
        for (const h of lib.hooks.filter(h => h.verse && h.verse2))
        {
            const inHalf = (text, k) => P.studioParse('line', text).notes.some(x => x.at >= k*32 && x.at < k*32 + 32);
            if (P.studioParse('line', h.verse).bars < 4 || !inHalf(h.verse, 0) || inHalf(h.verse, 1) || !inHalf(h.verse2, 1))
                continue;
            const verses = habit.read(songWith(style, { sHook: h.id, sForm: form.id }, 3).song).filter(s => s.name == 'verse' && s.bars == 4);
            ++asked, assert(verses.length && verses.every(s => s.of(5).some(n => n.at >= 32)), `${style} ${h.id} in ${form.id}`);
        }
    }
    assert(asked >= 8, asked + ' tunes asked');
});

test('a tune that ends on the half step under home goes home in the ending', () =>
{
    let asked = 0;
    for (const [style, ids] of Object.entries({ synthwave: ['syn-h12b', 'syn-h12c'], lofi: ['lof-h2a', 'lof-h4a', 'lof-h4c', 'lof-h11a'], piano: ['pno-h9a', 'pno-h9b'], chiptune: ['chi-h2a'] }))
        for (const sHook of ids)
            for (const sEnd of ['stab', 'beat', 'hold'])
            {
                const { song } = songWith(style, { sHook, sEnd }, 5), all = habit.read(song), last = s => s.of(5).slice().sort((a, b) => a.at - b.at);
                if (song.edit.draws.sEnd != sEnd) continue;
                const from = last(all[all.length - 2]).pop(), to = last(all[all.length - 1])[0];
                ++asked, assert(to && to.p - from.p == 1, `${sHook} ${sEnd}: ${from.p} to ${to && to.p}`);
            }
    assert(asked >= 20, asked + ' endings');
});

test('Drum and bass, halftime: the second verse has one snare a bar, on three, and the build and the drop find the double again', () =>
{
    const lib = P.studioLibrary.dnb, slow = lib.pockets.filter(p => !lib.avoid.some(x => x.includes(p.id) && x.includes('halftime')));
    assert(slow.length >= 6);
    for (const p of slow)
    {
        const all = habit.read(songWith('dnb', { sForm: 'halftime', sPocket: p.id }, 3).song), i = all.map(s => s.name).lastIndexOf('verse');
        const beats = (s, b) => new Set(s.of(1).filter(n => n.at >= b*16 && n.at < b*16 + 16).map(n => n.at%16));
        for (let b = 0; b < 7; ++b)
            assert(beats(all[i], b).has(8) && !beats(all[i], b).has(4), `${p.id} bar ${b + 1}: ${[...beats(all[i], b)]}`);
        assert(beats(all[1], 0).has(4) && !beats(all[1], 0).has(8), p.id + ': the first verse is at full pace');
    }
});

test('Ambient: no song goes twelve seconds without tune, bell or second voice', () =>
{
    const { loadAll, seeded } = require('./load.js'), G = loadAll(['generate', 'musicBuild', 'musicStyles', 'studioLibrary', 'songValidate', 'songLayout', 'arrangeLast']);
    for (let seed = 1; seed <= 120; ++seed)
    {
        const song = G.generate('ambient', {}, seeded(seed)), sec = 15/song.bpm; let at = 0, end = 0;
        for (const s of habit.read(song))
        {
            for (const n of [5, 7, 9].flatMap(k => s.of(k)).sort((a, b) => a.at - b.at))
                assert((at + n.at - end)*sec < 12.5, `${seed} ${song.edit.draws.sForm} ${song.edit.draws.sBreak}: ${((at + n.at - end)*sec).toFixed(1)} s before ${s.name}`), end = Math.max(end, at + n.at + n.len);
            at += s.bars*16;
        }
    }
});
