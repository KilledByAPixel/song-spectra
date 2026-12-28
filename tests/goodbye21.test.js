'use strict';

// Overnight 21: a tune's goodbye is written over the loop's second root, a step from home. An eight-bar
// goodbye used to say it over the loop's fourth root, where half the tunes do not fit.
const test = require('node:test'), assert = require('node:assert');
const { songWith, P } = require('../tools/studio/studio-check.js');

test('Ambient: an eight-bar goodbye ends on the second root, where its last words are at home', () =>
{
    const { forms, loops } = P.studioLibrary.ambient, long = forms.filter(f => f.sections.some(([, bars, own]) => own && own.tune == 'farewell' && bars == 8));
    assert.ok(long.length >= 3, 'the forms with a long goodbye: ' + long.length);
    for (const form of long)
        for (const loop of loops)
        {
            const { trace, song } = songWith('ambient', { sForm: form.id, sLoop: loop.id }, 7), at = form.sections.findIndex(([, , own]) => own && own.tune == 'farewell');
            assert.strictEqual(song.sections[at].bars, 8, form.id);
            const root = b => trace[at].events.filter(e => e.at <= b*16).pop().chord.root;
            assert.deepStrictEqual([root(6), root(7)], [root(2), root(3)], `${form.id} ${loop.id}`);
        }
});

test('Piano: where the intro has sung the first verse, the verse after it has the second one\'s words and its chords', () =>
{
    const { songWith, P } = require('../tools/studio/studio-check.js'), lib = P.studioLibrary.piano, intro = lib.intros.find(x => x.lead == 'verse'), form = { id: 'test-told', sections: [['intro', 4], ['verse', 8], ['chorus', 8], ['verse', 8], ['final', 8]] };
    let songs = 0; const kept = [lib.forms, lib.avoid];
    lib.forms = [form], lib.avoid = [];
    try
    {
        for (const loop of lib.loops.filter(x => x.verse2))
        {
            const hook = lib.hooks.find(h => h.verse2 && h.loops.includes(loop.id)), song = songWith('piano', { sLoop: loop.id, sHook: hook.id, sIntro: intro.id }, 5).song, at = k => { const s = song.sections[song.order[k].section ?? song.order[k]]; return s.chords.join() + '/' + s.qualities.join(); };
            ++songs, assert.equal(at(1), at(3), loop.id + ': both verses stand on the second one\'s chords'), assert.notEqual(at(1), at(0), loop.id + ': and not on the first one\'s');
        }
    }
    finally { [lib.forms, lib.avoid] = kept; }
    assert(songs >= 8, songs + ' loops');
});
