'use strict';

// overnight 10, Q7 (the user: "the techno and synthwave lead probably would sound good with it"): the
// slead glides as the reese does: a note that follows a held one starts at that pitch and slides to its
// own, and only across a step of 5 semitones or less (a leap is struck)
const test = require('node:test'), assert = require('node:assert');
const { loadAll } = require('./load.js');
const P = loadAll(['instrumentRender', 'instrumentRenderSteps', 'musicBake', 'songLayout', 'songValidate']);

// the frequency of a stretch, by autocorrelation (a lag between 1 and 20 ms)
function hz(x, from, to)
{
    // (normalised; the shortest lag within 90% of the best, so a period's double is not taken for it)
    const r = [];
    for (let L = 44; L < 882; ++L)
    {
        let c = 0, e0 = 0, e1 = 0;
        for (let i = from; i < to - L; ++i) c += x[i]*x[i + L], e0 += x[i]*x[i], e1 += x[i + L]*x[i + L];
        r[L] = c/Math.sqrt(e0*e1 + 1e-12);
    }
    const best = Math.max(...r.filter(isFinite));
    let lag = r.findIndex((v, L) => L >= 44 && v >= .9*best && (r[L + 1] ?? -1) <= v && (r[L - 1] ?? -1) <= v);
    return 44100/lag;
}
const run = g => { const it = P.instrumentRenderSteps({ type: 'slead', knobs: [.2, .4, 0], voiceRev: 2, glide: g }, 0, .5, 2, undefined, -4); let r; while (!(r = it.next()).done); return r.value; };

test('a gliding slead note starts at the pitch it follows and arrives at its own', () =>
{
    const plain = run(0), glided = run(.6), a3 = 220, from = a3*2**(-4/12);
    assert.ok(Math.abs(hz(plain, 1000, 3000)/a3 - 1) < .03, 'plain starts on its pitch: ' + hz(plain, 1000, 3000));
    assert.ok(Math.abs(hz(glided, 300, 1500)/from - 1) < .05, 'glided starts near the pitch it follows: ' + hz(glided, 300, 1500));
    assert.ok(Math.abs(hz(glided, 16000, 20000)/a3 - 1) < .03, 'and arrives: ' + hz(glided, 16000, 20000));
});

test('a held slead glides across a step, not across a leap', () =>
{
    const song = leap => P.songValidate({ v: 1, bpm: 120, master: { mixRev: 4 }, instruments: [{ type: 'slead', knobs: [.2, 0, 0], glide: .6, voiceRev: 2 }],
        patterns: [{ inst: 0, notes: [[0, 0, 4, 1], [4, leap, 4, 1]] }], sections: [{ bars: 1, patterns: [0] }] });
    // (the second note 90-125 ms in, clear of the first's release, against its own pitch: lower where it glides up into it)
    const second = (s, semis) => { const x = P.musicBake(s).samples[0], at = 4*5513; return hz(x, at + 4000, at + 5500)/(220*2**(semis/12)); };
    const step = second(song(2), 5), leap = second(song(5), 12); // (degrees of the song's scale: 2 is 5 semitones up, 5 an octave)
    assert.ok(step < .97, 'the step starts low: ' + step);
    assert.ok(Math.abs(leap - 1) < .03, 'the leap is struck: ' + leap);
});

test('Synthwave and Techno leads glide in some songs, not all; DnB\'s never', () =>
{
    const A = loadAll(['generate']), share = style => { let g = 0; for (let seed = 1; seed <= 40; ++seed) g += A.generate(style, {}, require('./load.js').seeded(seed)).instruments.some(i => i.glide > 0 && i.type == 'slead'); return g/40; };
    const synth = share('synthwave'), techno = share('techno'), dnb = share('dnb');
    assert.ok(synth > .1 && synth < .6 && techno > .2 && techno < .6 && dnb == 0, JSON.stringify({ synth, techno, dnb }));
});
