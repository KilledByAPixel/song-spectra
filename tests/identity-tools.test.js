'use strict';
// The two identity checks of overnight 12 must catch the smallest change they guard against: one note
// (note-identity) and one sample (audio-identity), and must pass a pure sound change / an unchanged bake.
const test = require('node:test'), assert = require('node:assert');
const N = require('../tools/note-identity.js'), AU = require('../tools/audio-identity.js');
const L = require('./load.js'), A = L.loadAll(['generate']);

test('note-identity: a sound-only change passes, one moved note fails, a changed instrument type fails', () =>
{
    for (const style of N.STYLES)
    {
        const a = A.generate(style, {}, L.seeded(7)), b = JSON.parse(JSON.stringify(a));
        b.instruments.forEach(i => { i.vol = (i.vol || 0)*.8; i.knobs = (i.knobs || []).map(k => k/2); i.cutoff = .3; });
        b.master = { ...b.master, tone: 0 };
        assert.equal(N.firstDiff(N.notesOf(a), N.notesOf(b)), null, style + ': a sound change counted as a note change');
        const c = JSON.parse(JSON.stringify(a)), p = c.patterns.find(p => p.notes && p.notes.length);
        p.notes[0][1] += 1;
        assert.notEqual(N.firstDiff(N.notesOf(a), N.notesOf(c)), null, style + ': a moved note was not caught');
        const d = JSON.parse(JSON.stringify(a));
        d.instruments[0].type = d.instruments[0].type == 'keys' ? 'piano' : 'keys';
        assert.notEqual(N.firstDiff(N.notesOf(a), N.notesOf(d)), null, style + ': a changed instrument type was not caught');
    }
});

test('audio-identity: an identical bake passes, one changed sample fails (even a sign or a last-bit change)', () =>
{
    const x = [new Float32Array([0, .5, -.25, 1]), new Float32Array([0, .5, -.25, 1])];
    assert.equal(AU.firstSampleDiff(x, x.map(c => c.slice())), null);
    for (const [i, v] of [[1, .5000001], [0, -0], [3, 1 - 2**-24]])
    {
        const y = x.map(c => c.slice());
        y[1][i] = v;
        assert.notEqual(AU.firstSampleDiff(x, y), null, `sample ${i} -> ${v} was not caught`);
    }
    assert.notEqual(AU.firstSampleDiff(x, [x[0], x[1].slice(0, 3)]), null, 'a shorter channel was not caught');
});
