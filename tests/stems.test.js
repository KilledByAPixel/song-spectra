'use strict';
// Overnight 4, workstream 2: the instrument cache (bake.js options.stems). The contract
// (docs/plan-overnight-4.md): a bake with the cache, cold or warm, and after a change to one
// instrument, is the fresh bake of the same song sample for sample; a change to an
// instrument's mix (volume, pan, sends) renders no track again.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'musicBake', 'songValidate', 'songLayout']);
const same = (a, b, what) =>
{
    assert.strictEqual(a.length, b.length, what + ': channels');
    for (let c = 0; c < a.length; ++c)
    {
        assert.strictEqual(a[c].length, b[c].length, what + ': length');
        for (let i = 0; i < a[c].length; ++i)
            if (a[c][i] !== b[c][i])
                assert.fail(`${what}: channel ${c} differs at ${i} (${a[c][i]} against ${b[c][i]})`);
    }
};

test('every style: cold, warm, one instrument changed, one volume changed: the fresh bake, exactly', () =>
{
    for (const style of ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'techno', 'piano', 'house', 'jazzhop'])
    {
        const song = P.songValidate(P.generate(style, {}, seeded(5))), stems = new Map, opts = { ending: true, stems };
        const fresh = P.musicBake(song, { ending: true }).samples;
        same(P.musicBake(song, opts).samples, fresh, style + ' cold');
        const kept = stems.size;
        assert.ok(kept > 0, style + ': tracks kept');
        same(P.musicBake(song, opts).samples, fresh, style + ' warm');
        assert.strictEqual(stems.size, kept, style + ': a warm bake keeps nothing new');

        // one instrument's knob: that track again, the rest from the cache
        // (an instrument that plays, with a first knob that can move)
        const playing = new Set(P.songLayout(song).notes.map(n => n.inst));
        const k = song.instruments.findIndex((i, j) => playing.has(j) && i.vol && i.knobs && i.knobs.length && i.knobs[0] < .8);
        const tweaked = JSON.parse(JSON.stringify(song));
        tweaked.instruments[k].knobs[0] = Math.min(1, tweaked.instruments[k].knobs[0] + .17);
        const before = new Set(stems.keys()), fresh_ = k => [...stems.keys()].filter(x => !k.has(x)).length;
        same(P.musicBake(tweaked, opts).samples, P.musicBake(tweaked, { ending: true }).samples, style + ' tweaked');
        assert.strictEqual(fresh_(before), 1, style + ': one track rendered again');

        // one instrument's volume and pan: nothing rendered again
        const mixed = JSON.parse(JSON.stringify(tweaked)), after = new Set(stems.keys());
        mixed.instruments[k].vol *= .7, mixed.instruments[k].pan = -.4;
        same(P.musicBake(mixed, opts).samples, P.musicBake(mixed, { ending: true }).samples, style + ' mixed');
        assert.strictEqual(fresh_(after), 0, style + ': a mix change renders no track');
    }
});

test('the budgets stay exact: a song that runs out of render budget bakes the same with the cache', () =>
{
    // five held instruments of fifteen pitches each, four bars long (about 5.3 million samples
    // of renders each, against a budget of 24 million, overnight 6): the first four fit, the fifth runs out
    // part way
    const notes = [...Array(15).keys()].map(i => [0, i - 7, 64, .8]);
    const song = { v: 1, bpm: 120, master: { reverbSize: 0, mixRev: 4 }, scale: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
        instruments: [0, 1, 2, 3, 4].map(i => ({ type: 'sbass', knobs: [.3 + .1*i, .5, .5], vol: .3, voiceRev: 2 })),
        patterns: [0, 1, 2, 3, 4].map(inst => ({ inst, bars: 4, fixed: true, notes })),
        sections: [{ bars: 4, patterns: [0, 1, 2, 3, 4] }] };
    const stems = new Map, fresh = P.musicBake(song, { ending: true }).samples;
    same(P.musicBake(song, { ending: true, stems }).samples, fresh, 'cold');
    same(P.musicBake(song, { ending: true, stems }).samples, fresh, 'warm');
    assert.strictEqual(stems.size, 4, 'the track the budget cut short is not kept');
});

test('a preview neither keeps nor reads tracks', () =>
{
    const song = P.generate('synthwave', {}, seeded(6)), stems = new Map;
    P.musicBake(song, { until: 44100*3, stems });
    assert.strictEqual(stems.size, 0);
});

test('a plucked part over different chords is not a cached track of the other (overnight 5)', () =>
{
    const song = chords => P.songValidate({ v: 1, bpm: 120, instruments: [{ type: 'pluck', knobs: [.5, .95, .5], vol: 1 }],
        patterns: [{ inst: 0, fixed: true, notes: [[12, 0, 4, 1]] }], sections: [{ bars: 2, chords, patterns: [0] }] });
    const stems = new Map, a = song([0, 3]), b = song([0, 0]);
    same(P.musicBake(a, { ending: true, stems }).samples, P.musicBake(a, { ending: true }).samples, 'a, cold');
    same(P.musicBake(b, { ending: true, stems }).samples, P.musicBake(b, { ending: true }).samples, 'b, after a');
    same(P.musicBake(a, { ending: true, stems }).samples, P.musicBake(a, { ending: true }).samples, 'a, warm');
});
