'use strict';
// Overnight 21: how Ambient ends, and how Chiptune's tune is struck.
const test = require('node:test'), assert = require('node:assert/strict');
const { loadAll, seeded } = require('./load.js'), habit = require('../tools/studio/habits.js');
const P = loadAll(['generate', 'musicBuild', 'musicStyles', 'studioLibrary', 'songValidate', 'songLayout', 'arrangeLast']);
const mod = (a, n) => ((a%n) + n)%n;

test('Ambient ends three ways: a fade, a last chord that rings, or the tune\'s opening once more; none louder than what came before, none with a drum', () =>
{
    const kinds = {};
    for (let seed = 1; seed <= 60; ++seed)
    {
        const song = P.generate('ambient', {}, seeded(seed)), all = habit.read(song), end = all[all.length - 1], before = all[all.length - 2], kind = habit.endingOf(end), at = 'ambient ' + seed + ' ' + kind;
        kinds[kind] = (kinds[kind] || 0) + 1;
        assert.equal(end.name, 'ending', at), assert.equal(song.loopEnd, song.order.length - 1, at + ': the loop leaves the ending out');
        assert(end.sec.gain[0] <= before.sec.gain[1] + .001, `${at}: it enters at ${end.sec.gain[0]} after ${before.sec.gain[1]}`), assert(end.sec.gain[1] < end.sec.gain[0], at + ': and goes down');
        assert.equal([0, 1, 2].reduce((n, i) => n + end.of(i).length, 0), 0, at + ': no drum');
        // (the filter goes on from where the last section left it)
        for (const a of end.sec.auto || []) if (a.param == 'cutoff') assert.equal(a.points[a.points.length - 1][0], end.bars, at + ': the filter holds to its end');
        // (home is the loop's own last chord: a minor one may come to rest on its relative major)
        const low = end.of(4).pop(), chords = end.sec.chords, root = song.scale[chords[chords.length - 1]], last = Math.max(...end.of(6).map(x => x.at)), third = /^M/.test(end.sec.qualities[end.sec.qualities.length - 1]) ? 4 : 3;
        low && assert.equal(mod(low.p - song.key, 12), root, at + ': the last low note is home');
        assert(!end.of(6).some(x => x.at == last && mod(x.p - song.key - root, 12) == 7 - third), at + ': the last chord is home\'s');
        if (kind == 'run')
        {
            const open = all.find(habit.isPeak || (s => /^(chorus|drop)$/.test(s.name))), said = end.of(5).filter(x => x.at < 32), first = new Set(open.of(5).filter(x => x.at < 48).map(x => mod(x.p, 12)));
            assert(said.length && said.every(x => first.has(mod(x.p, 12))), at + ': the words are the tune\'s first'), assert(end.of(6).some(x => x.at >= 32 && x.len >= 12), at + ': then the held chord');
        }
    }
    assert(['fade', 'hold', 'run'].every(k => kinds[k] >= 8), JSON.stringify(kinds));
});

test('Chiptune\'s tune is struck as a phrase: the notes lean to its top, and it is as loud as it was', () =>
{
    let flat = 0, pairs = 0;
    for (let seed = 1; seed <= 12; ++seed)
    {
        const make = touch => { const lib = P.studioLibrary.chiptune, was = lib.touch; lib.touch = touch ?? was; try { return P.songLayout(P.songValidate(P.generate('chiptune', {}, seeded(seed)))).notes.filter(n => n.inst == 5); } finally { lib.touch = was; } };
        const now = make(), plain = make(0), mean = l => l.reduce((a, n) => a + n.vel, 0)/l.length;
        assert.equal(now.length, plain.length), assert(Math.abs(mean(now) - mean(plain)) < .02, `seed ${seed}: ${mean(now)} from ${mean(plain)}`);
        assert(Math.max(...now.map(n => n.vel)) <= Math.max(...plain.map(n => n.vel)) + .06, 'no note stands out');
        now.forEach((n, i) => i && (++pairs, Math.abs(n.vel - now[i - 1].vel) < .01 && ++flat));
    }
    assert(flat/pairs < .35, `${flat} of ${pairs} neighbours are struck alike`);
});

test('the key change is a trial: no library has it on, and switched on it moves the last chorus and the ending only, every note else the same', () =>
{
    for (const [style, lib] of Object.entries(P.studioLibrary))
        assert.equal(lib.keyLift, undefined, style);
    for (const style of ['synthwave', 'chiptune'])
    {
        const lib = P.studioLibrary[style], bare = s => { const c = JSON.parse(JSON.stringify(s)); delete c.edit; c.sections.forEach(x => delete x.key); return c; };
        let lifted = 0;
        for (let seed = 1; seed <= 25; ++seed)
        {
            const plain = P.generate(style, { pump: 0 }, seeded(seed)); // (pump: 0: whether a song pumps is drawn after the key change)
            assert(plain.sections.every(s => !s.key), 'off: no section has a key of its own');
            lib.keyLift = { by: 2, share: 1 };
            let up; try { up = P.generate(style, { pump: 0 }, seeded(seed)); } finally { delete lib.keyLift; }
            assert.deepEqual(bare(up), bare(plain));
            const keys = up.sections.map(s => s.key || 0), at = keys.findIndex(k => k);
            if (at < 0) continue;
            ++lifted, assert(keys.slice(at).every(k => k == 2) && at == keys.length - 2, style + ' ' + seed + ': ' + keys);
            const l = P.songLayout(P.songValidate(up)), was = P.songLayout(P.songValidate(plain)), tune = x => x.notes.filter(n => n.inst == 5);
            tune(l).forEach((n, i) => assert.equal(n.pitch - tune(was)[i].pitch, n.position >= at ? 2 : 0));
        }
        assert(lifted >= 2, style + ': ' + lifted);
    }
});
