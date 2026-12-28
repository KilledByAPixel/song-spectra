'use strict';
// Overnight 20: the electric piano's recording was played whole (some two seconds), whatever length its note had: stabs rang into the next chord, and a tune's
// neighbouring notes piled up a step apart. It rings as the mallets do now: within its chord, and until its voice strikes a second away
const test = require('node:test'), assert = require('assert'), { heard, Q } = require('../tools/studio/mix-check.js'), { songWith } = require('../tools/studio/studio-check.js');
const raw = songWith('jazzhop', { palette: 'Second Set' }, 1001).song, rate = Q.musicRate;

// one part alone and dry, playing these notes from the start of a section
function alone(inst, notes, from, knobs = [0, .5, .5])
{
    const s = Q.musicClone(raw), i = s.instruments[inst]; s.order = [from], s.loop = 0, s.loopEnd = 1;
    Object.assign(i, { type: 'fmpiano', knobs, reverb: 0, echo: 0, chorus: 0 }), delete i.vary;
    s.instruments.forEach((x, k) => { k != inst && (x.vol = 0); }), s.master = { ...s.master, drive: 0, glue: 0 };
    for (const p of s.patterns) p.inst == inst && (p.notes = notes);
    const v = heard(s), l = Q.songLayout(v), ch = Q.musicBake(v, { ending: true }).samples[0], step = l.beatSamples/4;
    return { changes: (l.chordChanges || []).map(t => t/step), start: l.notes.find(n => n.inst == inst).time/step, db: (a, b) => { let e = 0; for (let k = Math.round(a*step); k < Math.round(b*step); ++k) e += ch[k]**2; return 10*Math.log10(e/((b - a)*step) + 1e-12); } };
}

test('a chord stab does not ring into the next chord', () =>
{
    const at = alone(6, [[0, 0, 2, .8]], 1), change = at.changes.find(c => c > at.start + 4 && c < at.start + 12) ?? at.changes.find(c => c > at.start + 4), x = alone(6, [[Math.round(change - at.start) - 6, 0, 2, .8]], 1);
    const own = x.db(change - 6, change - 4), left = x.db(change + 4, change + 6);
    assert(left < own - 30, `a beat after the change it is ${(own - left).toFixed(0)} dB down`);
});

test('a tune that steps to the next note lets go of the last one', () =>
{
    const one = alone(5, [[0, 0, 2, .8]], 1), s = one.start, two = alone(5, [[0, 0, 2, .8], [2, 1, 2, 1e-3]], 1);
    // (the second note is all but silent: what sounds after it is the first)
    assert(one.db(s + 5, s + 6) > one.db(s, s + 1) - 12, 'alone, it rings');
    assert(two.db(s + 5, s + 6) < two.db(s, s + 1) - 20, `with a step after it, it is ${(two.db(s, s + 1) - two.db(s + 5, s + 6)).toFixed(0)} dB down`);
});

test('its length knob is heard: a short one damps a note soon after its end, a middle one lets it ring', () =>
{
    const at = length => { const x = alone(6, [[0, 0, 2, .8]], 1, [0, length, .5]); return x.db(x.start + 5, x.start + 6) - x.db(x.start, x.start + 1); };
    assert(at(.3) < -25, `length .3: ${at(.3).toFixed(0)} dB`), assert(at(.5) > -12, `length .5: ${at(.5).toFixed(0)} dB`);
});

test('a tune note held over a chord change sounds to its written end, and lets go there', () =>
{
    const at = alone(5, [[0, 0, 2, .8]], 1), change = at.changes.find(c => c > at.start + 4), x = alone(5, [[Math.round(change - at.start - 3), 0, 12, .8]], 1), s = x.start;
    assert(x.db(s + 7, s + 10) > x.db(s, s + 2) - 14, `held over the change it is ${(x.db(s, s + 2) - x.db(s + 7, s + 10)).toFixed(0)} dB down`);
    assert(x.db(s + 15, s + 17) < x.db(s + 7, s + 10) - 25, `after its end it is only ${(x.db(s + 7, s + 10) - x.db(s + 15, s + 17)).toFixed(0)} dB down`);
});
