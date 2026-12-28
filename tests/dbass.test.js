'use strict';
// Overnight 10, Task 2: the upright (double) bass, `dbass`, for Jazz-hop. A plucked contrabass
// sampled from VSCO 2 CE (packs/dbass.mgpk, CC0; docs/SOURCES.md), and a warm, woody DSP pluck
// when the pack is not registered (a song baked before the pack has loaded). Each check runs in
// both modes: two player scopes, one with the pack registered and one without.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('./load.js');
const { measureF0 } = require('./pitch.js');
const { profile } = require('../tools/judge/mix-profile.js');

const names = ['generate', 'songValidate', 'musicBake', 'musicRate', 'instrumentRender', 'instrumentInfo', 'instrumentType',
    'musicRenderContext', 'musicRegisterPack', 'musicPackRegistry', 'musicApprovedPacks', 'instrumentVoiceMode'];
const sampled = loadAll(names), dsp = loadAll(names), R = sampled.musicRate;
sampled.musicRegisterPack(new Uint8Array(fs.readFileSync(path.join(__dirname, '..', 'packs', 'dbass.mgpk'))));
const modes = [['sampled', sampled], ['dsp', dsp]];
const db = x => 20*Math.log10(Math.max(x, 1e-12));
const rms = (x, a, b) => { a = Math.max(0, Math.round(a)); b = Math.min(x.length, Math.round(b)); let e = 0; for (let i = a; i < b; ++i) e += x[i]*x[i]; return Math.sqrt(e/Math.max(1, b - a)); };
const chromatic = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const inst = { type: 'dbass', vol: 1, voiceRev: 2, knobs: [.5, .5, .5] };
// a one-instrument song, key A, chromatic (a note's pitch is semitones from A3), baked once through
const bake = (P, notes, bpm = 120) => P.musicBake({ v: 1, bpm, key: 0, scale: chromatic, master: { drive: 0, mixRev: 2 }, instruments: [inst],
    patterns: [{ inst: 0, bars: 1, notes, fixed: true }], sections: [{ bars: 1, patterns: [0] }] }, { ending: true }).samples[0];

test('dbass is a sampled, monophonic voice with its pack approved', () =>
{
    for (const [mode, P] of modes)
    {
        const type = P.instrumentType('dbass');
        assert.ok(type, mode);
        assert.strictEqual(type.sampled, 'dbass');
        assert.deepStrictEqual(type.knobNames, ['tone', 'length', 'pluck']);
        assert.ok(P.musicApprovedPacks.includes('dbass'));
        assert.strictEqual(P.instrumentInfo(inst).mono, true);
    }
    assert.match(sampled.instrumentVoiceMode(inst, sampled.musicRenderContext()), /^sampled:dbass@/);
    assert.strictEqual(dsp.instrumentVoiceMode(inst, dsp.musicRenderContext()), 'dsp');
});

test('dbass plays in tune: E1, A1, D2, G2, C3, G3 within 10 cents (autocorrelation), sampled and DSP', () =>
{
    for (const [mode, P] of modes)
        for (const [name, pitch] of [['E1', -29], ['A1', -24], ['D2', -19], ['G2', -14], ['C3', -9], ['G3', -2]])
            for (const bucket of [0, 3])
            {
                const x = P.instrumentRender(inst, pitch, 1, bucket, P.musicRenderContext()), hz = 220*2**(pitch/12),
                    m = measureF0(x, R, .15*R, Math.min(x.length, .6*R), hz), cents = 1200*Math.log2(m.hz/hz);
                assert.ok(x.every(Number.isFinite), `${mode} ${name}: not finite`);
                assert.ok(!m.edge && m.conf > .5, `${mode} ${name}/${bucket}: no clear period (conf ${m.conf.toFixed(2)})`);
                assert.ok(Math.abs(cents) <= 10, `${mode} ${name}/${bucket}: ${m.hz.toFixed(2)} Hz, ${cents.toFixed(1)} cents off ${hz.toFixed(2)}`);
            }
});

test('dbass is monophonic: a note is under -40 dB within 30 ms of the next', () =>
{
    // 120 bpm: a step is 125 ms. The first note (held 2 beats) is struck again 4 steps on, a fifth
    // up; what the first adds after that is the bake with both less the bake with the second alone
    for (const [mode, P] of modes)
        for (const [a, b] of [[-24, -17], [-17, -24], [-29, -27]]) // (not one pitch twice: a repeat takes the other shade, bake.js)
        {
            const both = bake(P, [[0, a, 8, .8], [4, b, 4, .8]]), second = bake(P, [[4, b, 4, .8]]), at = .5*R,
                first = both.map((v, i) => v - (second[i] || 0)),
                before = rms(first, at - .05*R, at), after = rms(first, at + .03*R, at + .1*R);
            assert.ok(before > 1e-3, `${mode} ${a}: the first note is sounding (${db(before).toFixed(1)} dB)`);
            assert.ok(db(after/before) < -40, `${mode} ${a} then ${b}: the first note is only ${db(after/before).toFixed(1)} dB down 30 ms after the second`);
        }
});

test('a song with dbass bakes before its pack loads: no error, the bass sounds (DSP fallback)', () =>
{
    const P = dsp;
    assert.ok(!P.musicPackRegistry.has('dbass'));
    const song = P.songValidate(P.generate('lofi', {}, seeded(1001))), bass = 4; // (the bass's own slot, whichever bass the draw brought)
    assert.ok(song.instruments[bass].type != 'none', 'the song has a bass');
    song.instruments[bass] = { ...song.instruments[bass], type: 'dbass', knobs: [.5, .5, .5] };
    const whole = P.musicBake(song);
    assert.ok(whole.samples[0].length > R && whole.samples.every(c => c.every(Number.isFinite)), 'the whole song baked');
    const solo = P.musicBake({ ...song, instruments: song.instruments.map((inst, k) => k == bass ? inst : { ...inst, vol: 0 }) }, { ending: true }).samples[0];
    const level = db(rms(solo, 0, solo.length));
    assert.ok(level > -40, `the bass alone at ${level.toFixed(1)} dBFS`);
});

test('dbass has no harsh top: a bass phrase under -35 dB brilliance, sampled and DSP', () =>
{
    const { harsh } = require('../tools/brilliance.js');
    // a walking line round A1..A2, as tools/brilliance.js plays a line (dry, two bars)
    const notes = [[0, -24, 4, .8], [4, -20, 4, .65], [8, -17, 4, .9], [12, -15, 4, .7], [16, -12, 4, .8], [20, -14, 4, .75], [24, -17, 4, .85], [28, -19, 4, .7]];
    for (const [mode, P] of modes)
    {
        const x = P.musicBake({ v: 1, bpm: 90, key: 0, scale: chromatic, master: { drive: 0, mixRev: 2 }, instruments: [inst],
            patterns: [{ inst: 0, bars: 2, notes, fixed: true }], sections: [{ bars: 2, patterns: [0] }] }, { ending: true }).samples;
        const b = profile(x.length > 1 ? x : [x[0], x[0]], R).bands.brilliance;
        assert.ok(b < harsh, `${mode}: brilliance ${b.toFixed(1)} dB`);
    }
});
