'use strict';

// musicLoad in Node: the bake side of it (no audio is played here). Node has
// MessageChannel and performance, which is all a bake needs.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { playerFiles } = require('./load.js');

const source = [...playerFiles, 'playback'].map(f => fs.readFileSync(path.join(__dirname, '../src/player', f + '.js'), 'utf8')).join('\n');
const load = () => new Function(source + '\nreturn { musicLoad, instrumentTypes };')();
const song = { v: 1, instruments: [{ type: 'akick' }], patterns: [{ inst: 0, notes: [[0]] }], sections: [{ bars: 1, patterns: [0] }] };

test('a manual bake finishes by bakeStep, and says so once', () =>
{
    const { musicLoad } = load();
    let calls = 0;
    const music = musicLoad(song, { manual: true, onready: () => ++calls });
    assert.strictEqual(music.ready, false);
    while (!music.bakeStep(4));
    assert.strictEqual(music.ready, true);
    assert.strictEqual(calls, 1);
    assert.strictEqual(music.samples[0].length, music.layout.length);
    assert.strictEqual(music.error, undefined);
});

test('a bake that fails part way stops, says why once, and never throws from bakeStep', () =>
{
    const { musicLoad, instrumentTypes } = load();
    instrumentTypes.boom = { renderSteps: function*() { yield; throw new Error('boom'); } };
    const errors = [];
    const music = musicLoad({ ...song, instruments: [{ type: 'boom' }] }, { manual: true, onerror: e => errors.push(e.message) });
    for (let k = 0; k < 50; ++k)
        assert.doesNotThrow(() => music.bakeStep(4));
    assert.strictEqual(music.ready, false);
    assert.strictEqual(music.error.message, 'boom');
    assert.deepStrictEqual(errors, ['boom']);
    assert.doesNotThrow(() => { music.play(); music.stop(); });
});

test('a bad song still throws from musicLoad itself, at once', () =>
{
    const { musicLoad } = load();
    assert.throws(() => musicLoad({ v: 1 }), /no instruments/);
});

// (overnight 12: musicWantPacks read the type as written, so a song naming a retired type the bake plays on a sampled
// voice, glock on the vibes, never fetched the vibes pack and played the DSP fallback for good. It reads the type as
// the bake does, songValidate's songVoiceFor; a type it cannot read, or one naming no sampled voice, fetches nothing)
test('musicWantPacks fetches the pack of the voice the bake plays: a retired type\'s stand-in too, nothing for a bad type', async () =>
{
    const { musicWantPacks } = new Function(source + '\nreturn { musicWantPacks };')();
    const fetched = [], was = globalThis.fetch, warn = console.warn;
    globalThis.fetch = url => (fetched.push(url), Promise.resolve({ ok: false, status: 404 }));
    console.warn = () => {};
    try
    {
        const want = instruments => { fetched.length = 0; const loads = musicWantPacks({ instruments }); return Promise.allSettled(loads).then(() => [...fetched]); };
        assert.deepStrictEqual(await want([{ type: 'vibes' }]), ['packs/vibes.mgpk']);
        assert.deepStrictEqual(await want([{ type: 'glock' }]), ['packs/vibes.mgpk'], 'a retired glock plays the vibes: their pack is wanted');
        assert.deepStrictEqual(await want([{ type: 'custom' }, { type: 'toString' }, { type: '__proto__' }, { type: 'constructor' }, { type: 42 }, { type: {} },
            { type: null }, {}, null, 7, { type: 'none' }]), []);
        assert.doesNotThrow(() => musicWantPacks({ instruments: 'glock' }));
        assert.doesNotThrow(() => musicWantPacks(null));
    }
    finally
    {
        globalThis.fetch = was, console.warn = warn;
    }
});
