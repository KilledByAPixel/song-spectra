'use strict';
// The voices after drip (src/player/waves.js): the mono synth's basses, lead, pluck and chords, and the horns and reeds.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('./load.js'), P = loadAll(['instrumentTypes', 'instrumentInfo', 'instrumentRenderSteps', 'songValidate', 'musicRate', 'musicStyles']), rate = P.musicRate;
const range = { fatbass: [-33, -21, -9], fatlead: [0, 9, 21], horns: [-12, 0, 12], sax: [-5, 7, 21], growlbass: [-33, -21, -9], acidbass: [-33, -21, -9], rubberbass: [-33, -21, -9], filterpluck: [-12, 3, 19], warmpoly: [-16, 0, 12], trumpet: [-3, 7, 19], clarinet: [-9, 5, 19],
    altosax: [-3, 9, 21], flugelhorn: [-5, 7, 19], cello: [-21, -5, 14], fingerbass: [-33, -21, -9], hollowbass: [-33, -21, -9], softlead: [0, 9, 21], dubstab: [-12, 0, 12], polybrass: [-12, 0, 12], stringer: [-12, 0, 12] }, names = Object.keys(range);
const note = (type, pitch, seconds = .8, more = {}, from) => { for (const steps = P.instrumentRenderSteps({ type, knobs: [.5, .5, .5], voiceRev: 2, ...more }, pitch, seconds, 2, undefined, from);;) { const s = steps.next(); if (s.done) return s.value; } };
// how strong x is at hz from one place on
const at = (x, hz, from, n) => { let c = 0, s = 0; for (let i = 0; i < n; ++i) { const w = .5 - .5*Math.cos(2*Math.PI*i/n), a = 2*Math.PI*hz*i/rate; c += x[from + i]*w*Math.cos(a), s += x[from + i]*w*Math.sin(a); } return Math.hypot(c, s)/n; };

test('every note is finite, the same each time, quiet at both ends, and stops', () =>
{
    for (const type of names) for (const pitch of range[type]) for (const knobs of [[0, 0, 0], [.5, .5, .5], [1, 1, 1]])
    {
        const x = note(type, pitch, .4, { knobs }), top = x.reduce((a, v) => Math.max(a, Math.abs(v)), 0), say = `${type} ${pitch} ${knobs}`;
        assert.ok(x.every(Number.isFinite), say), assert.ok(top > (type == 'filterpluck' ? .005 : .03) && top < 1.5, `${say}: peak ${top}`);
        assert.ok(Math.abs(x[0]) < .05 && Math.abs(x[x.length - 1]) < .002, `${say}: ends ${x[0]} ${x[x.length - 1]}`), assert.ok(x.length < 2.2*rate, `${say}: ${x.length/rate} s`);
        assert.deepStrictEqual(note(type, pitch, .4, { knobs }), x, say);
    }
});

test('they are in tune', () =>
{
    for (const type of names) for (const pitch of range[type])
    {
        const x = note(type, pitch, 1.6), hz = 220*2**(pitch/12), n = Math.round(1.1*rate), cents = [...Array(41)].map((_, i) => 2*i - 40);
        const best = cents.map(c => [at(x, hz*2**(c/1200), Math.round(.3*rate), n), c]).sort((a, b) => b[0] - a[0])[0][1];
        // (the growling bass is three saws, 22 cents over and 19 under on purpose: which one is strongest just then is chance)
        assert.ok(Math.abs(best) <= (type == 'growlbass' ? 24 : 14), `${type} ${pitch}: ${best} cents off`);
    }
});

test('the mono voices slide from the note before', () =>
{
    for (const type of ['fatbass', 'fatlead', 'growlbass', 'acidbass', 'hollowbass', 'softlead'])
    {
        const pitch = range[type][1], from = pitch - 4, x = note(type, pitch, .8, { glide: 1 }, from), plain = note(type, pitch, .8), n = Math.round(.25*rate), hz = p => 220*2**(p/12);
        assert.ok(P.instrumentTypes[type].glides, type), assert.notDeepStrictEqual(x, plain);
        assert.ok(at(x, hz(pitch), Math.round(.5*rate), n) > at(x, hz(from), Math.round(.5*rate), n), `${type}: arrives`);
    }
});

test('a song keeps their names, a saxophone by another name is one, and the styles play them', () =>
{
    // (a few at a time: a song has room for 16)
    const all = [...names, 'tenorsax'], kept = [];
    for (let k = 0; k < all.length; k += 8)
        kept.push(...P.songValidate({ v: 1, instruments: all.slice(k, k + 8).map(type => ({ type })), patterns: [{ inst: 0, notes: [[0, 0]] }], sections: [{ bars: 1, patterns: [0] }] }).instruments);
    assert.deepStrictEqual(kept.map(x => x.type), [...names, 'sax']);
    const used = new Set(Object.values(P.musicStyles).flatMap(t => t.palettes || []).flatMap(p => Object.values(p)).map(x => x && x.type));
    for (const type of names) assert.ok(used.has(type), type), assert.ok(!P.instrumentInfo({ type, knobs: [.5, .5, .5] }).drum);
});

test('drip\'s license goes with the code', () =>
{
    const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), notice = read('THIRD-PARTY.md');
    assert.match(notice, /Copyright \(c\) 2026 Dotan J\. Nahum/), assert.match(notice, /Permission is hereby granted/);
    for (const f of ['src/player/waves.js', 'player.js']) assert.match(read(f), /MIT License\. Copyright \(c\) 2026 Dotan J\. Nahum/, f);
});
