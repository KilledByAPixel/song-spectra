'use strict';
const test = require('node:test'), assert = require('node:assert');
const { pianoRender, pianoStringRender, instrumentInfo, instrumentRender, songValidate, musicBake, musicRate } =
    require('./load.js').loadPlayer(['pianoRender', 'pianoStringRender', 'instrumentInfo', 'instrumentRender', 'songValidate', 'musicBake', 'musicRate']);

const rms = (s, from = 0, to = s.length) => { let e = 0; for (let i = from; i < to; ++i) e += s[i]*s[i]; return Math.sqrt(e/(to - from)); };
// the energy of a frequency in a stretch of samples (Goertzel)
function energyAt(s, hz, from, to)
{
    const w = 2*Math.PI*hz/musicRate, k = 2*Math.cos(w);
    let a = 0, b = 0;
    for (let i = from; i < to; ++i)
    {
        const c = s[i] + k*a - b;
        b = a; a = c;
    }
    return a*a + b*b - k*a*b;
}
const piano = knobs => songValidate({ v: 1, instruments: [{ type: 'piano', knobs }], patterns: [{ inst: 0 }], sections: [{ bars: 1 }] }).instruments[0];

for (const [name, render] of [['additive', pianoRender], ['string', pianoStringRender]])
{
    test(`${name}: a note is pitched where it should be`, () =>
    {
        for (const pitch of [-24, -12, 0, 12, 24])
        {
            // the window must be long enough to tell a semitone apart: several periods of
            // the difference between the note and its neighbour
            const s = render([.5, .5, .5], pitch), hz = 220*2**(pitch/12), from = 2000,
                to = Math.min(s.length, from + Math.max(8192, Math.round(6*musicRate/(hz*(2**(1/12) - 1)))));
            const at = energyAt(s, hz, from, to), off = energyAt(s, hz*2**(1/12), from, to), below = energyAt(s, hz*2**(-1/12), from, to);
            assert.ok(at > 10*off && at > 10*below, `pitch ${pitch}: ${at} against ${off} and ${below}`);
        }
    });

    test(`${name}: a note dies away`, () =>
    {
        const s = render([.5, .5, .5], 0), tenth = s.length/10|0;
        assert.ok(s.length > musicRate && s.length <= 8*musicRate, s.length/musicRate + ' s');
        assert.ok(rms(s, s.length - tenth) < rms(s, 0, tenth)/30, 'quieter at the end');
    });

    test(`${name}: the same note renders the same every time`, () =>
    {
        assert.deepStrictEqual(render([.3, .7, .4], 5), render([.3, .7, .4], 5));
    });

    test(`${name}: every knob at its ends gives clean, audible sound`, () =>
    {
        for (const a of [0, 1]) for (const b of [0, 1]) for (const c of [0, 1])
        {
            const s = render([a, b, c], 0);
            let peak = 0;
            for (const x of s) peak = Math.max(peak, Math.abs(x));
            assert.ok(s.every(isFinite) && peak > .02 && peak <= 1, `${a},${b},${c} peaks at ${peak}`);
        }
    });

    test(`${name}: very low and very high notes stay clean`, () =>
    {
        for (const pitch of [-45, 45, NaN])
        {
            const s = render([1, 1, 1], pitch);
            assert.ok(s.length > 100 && s.every(isFinite), 'pitch ' + pitch);
        }
    });
}

test('more brightness, more high end', () =>
{
    const high = s => energyAt(s, 220*6.03, 1000, 9192) + energyAt(s, 220*8.05, 1000, 9192);
    assert.ok(high(pianoRender([1, .5, .5], 0)) > 3*high(pianoRender([0, .5, .5], 0)));
});

test('a piano is damped: one render a pitch, the note\'s length fades it', () =>
{
    const inst = piano([.5, .5, .5]);
    assert.deepStrictEqual(instrumentInfo(inst), { drum: false, hold: false, damp: true });
    assert.deepStrictEqual(instrumentRender(inst, 3, .1), instrumentRender(inst, 3, 4));
});

test('a short piano note in a song fades out soon after it ends', () =>
{
    // 120 bpm: a step is 5513 samples; a one-step note, then silence
    const { samples: [left] } = musicBake({ v: 1, instruments: [{ type: 'piano' }], patterns: [{ inst: 0, notes: [[0, 0, 1]] }],
        sections: [{ bars: 4, patterns: [0] }], master: { drive: 0 } });
    assert.ok(rms(left, 0, 5513) > 0);
    // by 120 ms past its end it is gone (the echo and reverb are off)
    const after = 5513 + Math.round(.12*musicRate) + 10;
    assert.strictEqual(rms(left, after, after + 20000), 0);
    // and no click where the fade starts: no jump bigger than the note's own steps
    let own = 0, worst = 0;
    for (let i = 100; i < 5513; ++i) own = Math.max(own, Math.abs(left[i] - left[i-1]));
    for (let i = 5513; i < after; ++i) worst = Math.max(worst, Math.abs(left[i] - left[i-1]));
    assert.ok(worst <= own*1.1, `fade steps ${worst}, note steps ${own}`);
});

test('a piano and a kick in one song each sound as themselves', () =>
{
    const { samples: [left] } = musicBake({ v: 1, instruments: [{ type: 'piano' }, { type: 'akick' }],
        patterns: [{ inst: 0, notes: [[0, 0, 8]] }, { inst: 1, notes: [[8]] }], sections: [{ bars: 1, patterns: [0, 1] }] });
    assert.ok(rms(left, 0, 5513*8) > 0 && rms(left, 5513*8, 5513*9) > 0);
});

test('a two-minute piano song bakes in reasonable time', () =>
{
    // two hands' worth of notes over many pitches: 60 bpm, 32 bars, eighths across two octaves
    const notes = [...Array(64).keys()].map(i => [i*2, (i*5)%15 - 7, 2, .8]);
    const song = { v: 1, bpm: 60, scale: [0,2,4,5,7,9,11], instruments: [{ type: 'piano', reverb: .4 }],
        patterns: [{ inst: 0, bars: 8, notes }], sections: [{ bars: 32, patterns: [0] }] };
    const t = performance.now();
    musicBake(song);
    const ms = performance.now() - t;
    assert.ok(ms < 6000, ms.toFixed(0) + ' ms');
});
