'use strict';

// The player's fixes from the code review of 2026-12-30: long songs keep every part, a loop meets itself
// under the tone, the dust and the kick's ducking, long held notes sound to their end, the caches count
// what they hold, and a song names only packs the player has.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('./load.js');
const names = ['generate', 'songValidate', 'songLayout', 'songUnroll', 'songLoopOnly', 'musicBake', 'musicBakeSteps', 'musicRate', 'musicRegisterPack',
    'musicApprovedPacks', 'instrumentInfo', 'instrumentMaxSeconds', 'effectRun', 'effectToneSteps', 'effectDustySteps'];
const packs = path.join(__dirname, '../packs'), P = loadAll(names), S = loadAll(names); // (S: with the sample packs)
for (const f of fs.readdirSync(packs))
    S.musicRegisterPack(new Uint8Array(fs.readFileSync(path.join(packs, f))));
const R = P.musicRate, differs = (a, b) => a.some((x, i) => Math.abs(x - b[i]) > 1e-6);

test('every part of an extended song is heard to its last note', () =>
{
    // (Jazz-hop, whose parts ring longest: its last parts were gone from every extended song)
    const song = S.songValidate(S.songUnroll(S.songValidate(S.generate('jazzhop', {}, seeded(5001))), 64, true)), layout = S.songLayout(song);
    assert.ok(layout.length > 270*R, 'as long as a song may be');
    const o = { ending: true, mono: true, premaster: true, stems: new Map, renders: new Map };
    o.stems.keep_ = 3e8, o.renders.keep_ = 8e7;
    assert.strictEqual(S.musicBake(song, o).dropped, 0, 'no note is left out');
    const parts = song.instruments.map((_, k) => k).filter(k => song.instruments[k].vol && layout.notes.some(n => n.inst == k));
    assert.ok(parts.length > 7);
    for (const k of parts)
    {
        // (a moment of the song there, with the part and without it)
        const last = layout.notes.filter(n => n.inst == k).pop(), at = { ...o, from: last.time, until: last.time + R, warm: 0 };
        assert.ok(differs(S.musicBake(song, at).samples[0], S.musicBake(song, { ...at, silence: [k] }).samples[0]), `${k}: ${song.instruments[k].type} is silent`);
    }
});

test('a song asking for more than a bake mixes loses notes of its hungriest parts, says so, and keeps the rest', () =>
{
    // 25,600 cymbals ringing for seconds, twice over, and then a kick
    const song = { v: 1, bpm: 120, instruments: [{ type: 'suscymbal', voiceRev: 2 }, { type: 'cymbal', knobs: [.5, 1, .5] }, { type: 'akick' }],
        patterns: [0, 1].map(inst => ({ inst, notes: Array.from({ length: 512 }, (_, i) => [i%16, i%5]) })).concat({ inst: 2, notes: [[0], [8]] }),
        sections: [{ bars: 50, patterns: [2, 0, 1] }] };
    const t = performance.now(), { samples: [all], dropped, layout } = P.musicBake(song, { mono: true, premaster: true, ending: true }), ms = performance.now() - t;
    assert.ok(ms < 20000, 'the bake took ' + ms.toFixed(0) + ' ms');
    assert.ok(dropped > 0 && dropped < layout.notes.length, dropped + ' notes left out');
    const heard = silence => P.musicBake(song, { mono: true, premaster: true, ending: true, silence }).samples[0];
    assert.ok(heard([0, 1]).some(x => x), 'the kick sounds by itself');
    // (what each part adds at the top, before any of them runs out)
    const only = heard([0, 1]).slice(0, R), withKick = all.slice(0, R), without = heard([2]).slice(0, R);
    assert.ok(only.some(x => Math.abs(x) > .01) && differs(withKick, without), 'the kick is in the mix');
    assert.ok(all.slice(R*2, R*4).some(x => Math.abs(x) > .01));
});

// a stage over the mix, on a tone that goes round its loop a whole number of times, and what it settles to
test('the tone and the dust meet themselves at the loop', () =>
{
    // (the dust's holds go round too: 27000/44100 of a sample's step, so 49 samples are 30 holds)
    const n = 49*2000, wave = Float32Array.from({ length: n }, (_, i) => .6*Math.sin(2*Math.PI*441*i/n + 1) + .2*Math.sin(2*Math.PI*30*i/n));
    const stages = { tone: (l, r, loop) => P.effectToneSteps(l, r, .3, loop), dust: (l, r, loop) => P.effectDustySteps(l, r, .5, 0, loop) };
    for (const [name, stage] of Object.entries(stages))
        for (const mono of [true, false])
        {
            const run = (rounds, loop) =>
            {
                const left = new Float32Array(n*rounds), right = mono ? left : new Float32Array(n*rounds);
                for (let k = 0; k < rounds; ++k)
                    left.set(wave, n*k), mono || right.set(wave.map(x => -.5*x), n*k);
                P.effectRun(stage(left, right, loop));
                return [left, right];
            };
            const once = run(1, { start: 0, end: n }), settled = run(4, null).map(b => b.slice(3*n));
            for (let c = 0; c < 2; ++c)
                for (let i = 0; i < n; ++i)
                    // (a hold of the dust may fall a sample sooner or later round the loop)
                    assert.ok(Math.abs(once[c][i] - settled[c][i]) < 5e-3, `${name}, ${mono ? 'mono' : 'stereo'}: ${once[c][i]} for ${settled[c][i]} at ${i}`);
            // (with an intro: the first time into the loop is no step either)
            const step = (b, i) => Math.abs(b[i] - b[i - 1]), intro = run(2, { start: n, end: 2*n })[0];
            assert.ok(step(intro, n) <= 1.5*step(settled[0], 1) + 5e-3, `${name}: a step of ${step(intro, n)} into the loop`);
        }
});

test('a Lo-fi song\'s loop, saved by itself, repeats without a click', () =>
{
    const cut = S.songLoopOnly(S.songValidate(S.generate('lofi', {}, seeded(5002))));
    assert.ok(cut.song.master.dusty > 0);
    const loop = S.musicBake(cut.song, { laid: cut, mono: true }).samples[0].subarray(cut.layout.loopStart), n = loop.length, join = Math.abs(loop[0] - loop[n - 1]);
    let larger = 0;
    for (let i = 1; i < n; ++i)
        larger += Math.abs(loop[i] - loop[i - 1]) >= join;
    assert.ok(larger > n/1000, `the join's step, ${join.toFixed(4)}, is passed by only ${larger} of the loop's ${n}`);
});

test('a part that ducks on the kick ducks on the loop\'s first one as on the others', () =>
{
    const song = { v: 1, bpm: 120, instruments: [{ type: 'akick' }, { type: 'strings', voiceRev: 2, pump: 1, pumpMode: 'kick' }],
        patterns: [{ inst: 0, notes: [[0], [4], [8], [12]] }, { inst: 1, notes: [[0, 0, 16]] }], sections: [{ bars: 2, patterns: [0, 1] }], master: { drive: 0 } };
    const { samples: [x], layout } = P.musicBake(song, { mono: true, premaster: true, silence: [0] }), bar = 4*layout.beatSamples, n = x.length;
    const loudest = (at, count) => { let m = 0; for (let i = at; i < at + count; ++i) m = Math.max(m, Math.abs(x[(i + n)%n])); return m; };
    // (the same place against the bar line inside the loop, and against the wrap)
    for (const [from, count] of [[-44, 44], [0, 88], [88, 220], [441, 441]])
    {
        const inside = loudest(bar + from, count), wrap = loudest(from, count);
        assert.ok(wrap <= 1.5*inside + 1e-3, `${(from/44.1).toFixed(0)} ms from the kick: ${wrap.toFixed(4)} at the wrap, ${inside.toFixed(4)} at the bar line`);
    }
});

test('the generator\'s longest notes sound to their end', () =>
{
    // (Ambient holds a chord for eight bars; the bench's slowest tempo is 40)
    let longest = 0;
    for (const bpm of [0, 40])
        for (let k = 0; k < 12; ++k)
        {
            const song = P.songValidate(P.generate('ambient', bpm ? { bpm } : {}, seeded(9000 + k)));
            for (const note of P.songLayout(song).notes)
                P.instrumentInfo(song.instruments[note.inst]).hold && (longest = Math.max(longest, note.length/R));
        }
    assert.ok(longest > 40 && longest <= P.instrumentMaxSeconds, `the longest is ${longest.toFixed(1)} s`);
    const { samples: [x], layout } = P.musicBake({ v: 1, bpm: 40, instruments: [{ type: 'strings', voiceRev: 2 }], patterns: [{ inst: 0, bars: 8, notes: [[0, 0, 128]] }],
        sections: [{ bars: 8, patterns: [0] }] }, { mono: true, ending: true }), level = s => Math.sqrt(x.subarray(s*R, (s + 1)*R).reduce((e, v) => e + v*v, 0)/R);
    assert.ok(layout.length >= 48*R);
    assert.ok(level(46) > .5*level(10), `${level(46).toFixed(4)} near its end, ${level(10).toFixed(4)} at ten seconds`);
});

test('two bakes at once, sharing the caches, count what they keep once', () =>
{
    const song = P.songValidate({ v: 1, instruments: [{ type: 'spad', voiceRev: 2 }, { type: 'akick' }],
        patterns: [{ inst: 0, notes: [[0, 0, 16], [0, 2, 16]] }, { inst: 1, notes: [[0], [8]] }], sections: [{ bars: 4, patterns: [0, 1] }] });
    const held = (map, size) => [...map.values()].reduce((sum, x) => sum + size(x), 0);
    let steps = 0;
    for (const s = P.musicBakeSteps(song, { stems: new Map, renders: new Map }); !s.next().done;)
        ++steps;
    // (the second bake run whole between two slices of the first, early, in its renders and in its tracks)
    for (let at = 1; at < steps; at += Math.ceil(steps/40))
    {
        const o = { stems: new Map, renders: new Map }, first = P.musicBakeSteps(song, o);
        for (let i = 0; i < at; ++i)
            first.next();
        P.musicBake(song, o);
        while (!first.next().done);
        assert.strictEqual(o.renders.size_, held(o.renders, x => x.length), 'renders, stopped at ' + at);
        assert.strictEqual(o.stems.size_, held(o.stems, x => x.track.length), 'tracks, stopped at ' + at);
    }
});

test('every pack a song may name is in the repository', () =>
{
    const have = fs.readdirSync(packs).map(f => f.replace('.mgpk', '').replace('piano-upright', 'upright'));
    assert.deepStrictEqual([...P.musicApprovedPacks].sort(), have.sort());
    // (a piano naming one that is not plays the piano's own, not a synthesized voice)
    const [piano] = S.songValidate({ v: 1, instruments: [{ type: 'piano', voiceRev: 2, pack: 'upright-nr1' }], patterns: [{ inst: 0 }], sections: [{ patterns: [0] }] }).instruments;
    assert.strictEqual(piano.pack, undefined);
});
