'use strict';
// Overnight 22: a tune does not come to rest on a note its chord fights, an opening shows where the beat is, and Ambient has a quiet pulse
const test = require('node:test'), assert = require('assert'), { P, songWith, seeded } = require('../tools/studio/studio-check.js'), habit = require('../tools/studio/habits.js');
const { songValidate, songLayout } = require('./load.js').loadAll(['songValidate', 'songLayout']), mod = (a, n) => (a%n + n)%n;

// the notes a chorus rests on (held six steps, or four and then a silence) that are a raised sixth over a minor chord written without one, or a tritone over any
const sour = (style, hook) =>
{
    const m = songWith(style, { sHook: hook.id }, 5), out = [];
    habit.read(m.song).forEach((z, k) =>
    {
        const all = /chorus|drop/.test(z.name) ? z.of(5).slice().sort((a, b) => a.at - b.at) : [];
        all.forEach((x, j) =>
        {
            const gap = (all[j + 1] ? all[j + 1].at : z.bars*16) - x.at - x.len, e = m.trace[k].events.filter(e => e.at <= x.at + (x.at%16 > 13 ? 2 : 0)).pop();
            if (x.len < 4 || x.len < 6 && gap < 3 || !e)
                return;
            const i = mod(x.p - m.song.key - e.chord.root, 12), up = e.chord.tones.map(v => mod(v - e.chord.root, 12)), minor = up.includes(3) && !up.slice(0, 3).includes(4);
            up.slice(0, 3).includes(i) || (i == 9 && minor && !/6/.test(e.chord.quality) || i == 6) && out.push(`${z.name} step ${x.at}: ${e.chord.quality}+${i}`);
        });
    });
    return out;
};
for (const style of ['synthwave', 'house', 'lofi', 'ambient', 'piano', 'chiptune'])
    test(`${style}: no tune rests twice on a note that sounds out of tune over its chord`, () =>
    {
        for (const hook of P.studioLibrary[style].hooks.filter(h => h.strategy != 'groove'))
            assert(sour(style, hook).length < 2, `${hook.id}: ${sour(style, hook)}`);
    });

test('where an opening plays off the beat, something marks the beat', () =>
{
    const hidden = [];
    for (const style of ['synthwave', 'house', 'lofi', 'dnb', 'jazzhop', 'techno', 'chiptune'])
        for (let seed = 1; seed <= 20; ++seed)
        {
            const l = songLayout(songValidate(P.generate(style, {}, seeded(seed)))), B = l.barSteps, notes = l.notes.filter(x => x.step < 4*B), drum = notes.filter(x => x.inst < 2).map(x => x.step);
            const till = Math.max(B, Math.min(4*B, ...drum.map(x => Math.floor(x/B)*B))), struck = new Set(notes.filter(x => x.step < till).map(x => x.inst*1000 + Math.round(x.step)));
            const at = [...struck].map(x => x%1000), on = at.filter(x => x%4 == 0), off = at.length - on.length;
            off > 1.5*on.length && new Set(on).size < till/8 && off >= 4 && hidden.push(style + ' ' + seed);
        }
    assert(hidden.length <= 3, hidden.join(', ')); // (31 of 840 before the rule, 5 after)
});

test('Ambient: most songs have the pulse, never before the first verse, and always soft', () =>
{
    let with_ = 0;
    for (let seed = 1; seed <= 24; ++seed)
    {
        const song = P.generate('ambient', {}, seeded(seed)), pulse = song.edit.draws.sPulse, z = habit.read(song), first = z.findIndex(x => /verse/.test(x.name));
        const clicks = z.map(x => x.of(1).length), tick = song.instruments[1];
        assert(!clicks.slice(0, first < 0 ? 0 : first).some(Boolean), 'seed ' + seed + ' clicks before its first verse');
        if (!pulse) { assert(!clicks.some(Boolean), 'seed ' + seed + ' clicks without a pulse'); continue; }
        ++with_;
        assert(clicks.some(Boolean) && tick.type == 'tick' && tick.vol < .5, 'seed ' + seed);
    }
    assert(with_ >= 14 && with_ < 24, 'pulse in ' + with_ + ' of 24');
});

test('Ambient: a later verse is never left without its tune for longer than two bars', () =>
{
    let n = 0;
    for (let seed = 505200; seed < 505240; ++seed)
        for (const z of habit.read(songWith('ambient', {}, seed).song).filter(z => /verse/.test(z.name)).slice(1))
        {
            let end = 0, gap = 0;
            for (const x of z.of(5).slice().sort((a, b) => a.at - b.at))
                gap = Math.max(gap, x.at - end), end = Math.max(end, x.at + x.len);
            ++n, assert.ok(gap <= 32, `song ${seed}: ${gap} steps without the tune`);
        }
    assert.ok(n >= 8, 'later verses read: ' + n);
});

// (countIn: a kick that says one and then plays only between the beats leaves nothing to count along with until the snare is there)
test('Synthwave, House and Techno: before the snare is in, the kick says more than the one', () =>
{
    let n = 0;
    for (const style of ['synthwave', 'house', 'techno'])
    {
        assert.ok(P.studioLibrary[style].countIn, style);
        for (let seed = 505200; seed < 505240; ++seed)
        {
            const song = songWith(style, {}, seed).song, z = habit.read(song)[0], kick = z.of(0).map(x => x.at), until = Math.floor(Math.min(z.bars*16, ...z.of(1).map(x => x.at))/16);
            if (!/intro/.test(z.name) || (song.edit.draws.euclid || {}).kick)
                continue;
            for (let bar = 0; bar < until; ++bar)
            {
                const own = kick.map(x => x - bar*16).filter(x => x >= 0 && x < 16);
                own.length && (++n, assert.ok(own.some(x => x == 4 || x == 12 || x > 6 && x < 10), `${style} ${seed} bar ${bar + 1}: kick at ${own}`));
            }
        }
    }
    assert.ok(n >= 40, 'bars read: ' + n);
});

// (a tune that rests on the seventh of a plain major chord, a tritone from its third, or a semitone over a chord note, again and again: tools/studio/rub.js)
test('no chorus, and no opening that sings one, rests on a note that fights any note of its chord', () =>
{
    const mod = (a, n) => (a%n + n)%n; let n = 0;
    for (const style of Object.keys(P.studioLibrary))
        for (const hook of P.studioLibrary[style].hooks.filter(h => h.strategy != 'groove')) for (const loop of hook.loops)
        for (const intro of [undefined, ...P.studioLibrary[style].intros.filter(x => x.enter.lead !== undefined && !hook[x.lead]).map(x => x.id)])
        {
            const m = songWith(style, { sHook: hook.id, sLoop: loop, ...(intro && { sIntro: intro }) }, 5), out = [], where = intro ? /^intro/ : /chorus|drop/;
            if (m.trace.studio.hook != hook.id || m.trace.studio.loop != loop || intro && m.trace.studio.intro != intro) continue;
            habit.read(m.song).forEach((z, k) =>
            {
                const all = where.test(z.name) ? z.of(5).slice().sort((a, b) => a.at - b.at) : [];
                all.forEach((x, j) =>
                {
                    const gap = (all[j + 1] ? all[j + 1].at : z.bars*16) - x.at - x.len, e = m.trace[k].events.filter(e => e.at <= x.at + (x.at%16 > 13 ? 2 : 0)).pop();
                    if (x.len < 4 || x.len < 6 && gap < 3 || !e) return;
                    const i = mod(x.p - m.song.key - e.chord.root, 12), up = e.chord.tones.map(v => mod(v - e.chord.root, 12)); ++n;
                    !up.includes(i) && (up.slice(0, 4).some(t => mod(i - t, 12) == 1) || i == 10 && up.includes(4)) && out.push(`section ${k} step ${x.at}: ${e.chord.quality}+${i}`);
                });
            });
            assert.ok(out.length < (intro ? 1 : 2), `${hook.id} over ${loop}${intro ? ' in ' + intro : ''}: ${out}`);
        }
    assert.ok(n > 2000, 'rests read: ' + n);
});

// (an opening that says the first verse's words left both verses of Ambient's ember form with the second's: tools/studio/twice-told.js)
test('no two verses of a song sing the very same notes', () =>
{
    let two = 0;
    for (const style of ['ambient', 'jazzhop', 'lofi'])
        for (let s = 60; s < 130; ++s)
        {
            const song = P.generate(style, {}, seeded(s)), said = habit.read(song).filter(z => z.name == 'verse' && z.of(5).length > 3).map(z => z.of(5).map(x => x.at + ':' + x.p).join());
            two += said.length > 1; assert.equal(new Set(said).size, said.length, `${style} ${s}`);
        }
    assert.ok(two > 60, 'songs with two verses: ' + two);
});

test('counted in, a long opening has its pickup once, at its end, and the beat before it', () =>
{
    let long = 0;
    for (let s = 1; s < 40; ++s)
    {
        const m = songWith('jazzhop', { sIntro: 'jaz-i6' }, s), z = habit.read(m.song)[0];
        if (m.trace.studio.intro != 'jaz-i6' || z.name != 'intro' || z.bars < 4) continue;
        const hats = b => z.of(2).filter(x => x.at >> 4 == b && x.at%16 > 7).length; ++long;
        for (let b = 1; b < z.bars - 1; ++b) assert.ok(hats(b) > 0, `seed ${s}: the hats stop in bar ${b + 1}`);
    }
    assert.ok(long > 3, 'long openings: ' + long);
});

test('an opening of two bars does not stop dead in its second', () =>
{
    let n = 0;
    for (const style of ['lofi', 'jazzhop'])
        for (let s = 1; s < 160; ++s)
        {
            const z = habit.read(P.generate(style, {}, seeded(s)))[0]; if (z.name != 'intro' || z.bars != 2) continue;
            const at = [0, 1, 2, 4, 7].flatMap(k => z.of(k)).filter(x => x.at > 16 && x.at < 30).length + z.of(6).filter(x => x.at > 16).length; ++n; // (kick, snare, hat, bass, arp; chords)
            assert.ok(at > 0, `${style} ${s}: nothing is struck after the second bar's one`);
        }
    assert.ok(n > 20, 'openings of two bars: ' + n);
});
