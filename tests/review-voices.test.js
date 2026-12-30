'use strict';
// The voices' own faults from the review of 2026-12-30: steps in level where a held note lets go, and the default piano's NaN over its top
const test = require('node:test'), assert = require('node:assert');
const P = require('./load.js').loadPlayer(['instrumentRender', 'instrumentTypes', 'songValidate', 'musicBake', 'musicRate']), R = P.musicRate;
const play = (type, knobs, pitch, seconds, voiceRev = 2) => P.instrumentRender({ type, knobs, voiceRev }, pitch, seconds, 2);
const power = (x, from, n) => { let e = 0; for (let i = from; i < from + n; ++i) e += x[i]*x[i]; return e; };

test('a held note\'s release falls evenly from the level it had, with no step, on a note shorter than its attack too', () =>
{
    const bad = [];
    for (const [type, t] of Object.entries(P.instrumentTypes))
    {
        if (!t.hold || t.own || t.drum || t.sampled)
            continue;
        for (const rev of [1, 2]) for (const knobs of [[.3, .5, .5], [.8, 1, .5], [.5, 0, .2]]) for (const seconds of [.05, .13, .4, 1.1])
        {
            // (against the same note held on, every 3 ms from its end until it is 9 dB down)
            const x = play(type, knobs, 19, seconds, rev), y = play(type, knobs, 19, seconds + 1.5, rev), n = Math.round(.003*R);
            let last = 0, most = 0;
            for (let at = Math.round(seconds*R); at + n <= Math.min(x.length, y.length) && last > -9; at += n)
            {
                const now = 10*Math.log10(power(x, at, n)/power(y, at, n)), step = now - last;
                (step > .1 || step < -3) && Math.abs(step) > Math.abs(most) && (most = step);
                last = now;
            }
            most && bad.push(`${type} rev ${rev} ${knobs}, ${seconds} s: ${most.toFixed(1)} dB`);
        }
    }
    assert.ok(!bad.length, bad.join('\n'));
});

test('the default piano over its top key is silent, not NaN, and does not take the song with it', () =>
{
    for (const pitch of [60, 75, 76, 77, 84, 100, 140])
        assert.ok(play('mpiano', [.5, .5, .5], pitch, 1).every(Number.isFinite), 'pitch ' + pitch);
    const song = { v: 1, instruments: [{ type: 'mpiano', voiceRev: 2, octave: 4, reverb: .5 }, { type: 'sub', voiceRev: 2, octave: -1 }],
        patterns: [{ inst: 0, notes: [[0, 21, 4], [4, 0, 4]] }, { inst: 1, notes: [[0, 0, 8]] }], sections: [{ bars: 1, patterns: [0, 1] }] };
    const x = P.musicBake(song).samples[0];
    assert.ok(x.every(Number.isFinite) && power(x, 0, R) > 0);
});
