'use strict';
// A song that pumps (src/generator/studio-pump.js; effects.js effectSidechainSteps with back; master.roomPump)
const test = require('node:test'), assert = require('assert'), { loadAll, seeded } = require('./load.js');
const g = loadAll(['studioLibrary', 'studioPumps', 'musicStyles', 'generate', 'generateFresh', 'reroll', 'rearrange', 'mutate', 'repin', 'newMovement', 'setVolume', 'setFilter', 'musicBuild', 'musicPumpLit', 'songValidate', 'songLayout', 'musicBake', 'musicRate']);
const can = Object.keys(g.studioPumps), R = g.musicRate, each = (style, n, f, more = []) => { for (const seed of [...Array(n).keys()].map(k => k + 1).concat(more)) f(g.generate(style, {}, seeded(271000 + seed)), style + ' ' + seed); };
const inst = (song, e) => song.patterns[Array.isArray(e) ? e[0] : e].inst, peaks = /chorus|drop/;

test('some songs pump by themselves in House, Techno and Synthwave, none elsewhere, and a piano cannot', () =>
{
    for (const style of Object.keys(g.musicStyles))
    {
        let on = 0; for (let seed = 1; seed <= 120; ++seed) on += g.musicStyles[style].draw({}, seeded(seed)).sPump || 0;
        ['house', 'techno', 'synthwave'].includes(style) ? assert(on > 24 && on < 72, `${style}: ${on} of 120`) : assert.equal(on, 0, style);
    }
    assert(!g.repin(g.generate('piano', {}, seeded(1)), { pump: 2 }).instruments.some(x => x.pumpBack));
});
for (const style of can)
{
    test(`${style}: the pump adds a pad in the choruses, on the chords' own notes, and changes no other note`, () => each(style, 5, (song, who) =>
    {
        const [off, on, strong] = [0, 1, 2].map(pump => g.repin(song, { pump })), bare = s => JSON.stringify([s.bpm, s.key, s.scale, s.swing, s.patterns.filter(p => p.inst != 10), s.sections.map(x => x.patterns.filter(e => inst(s, e) != 10)), s.instruments.slice(0, 10).map(({ pump, pumpMode, pumpBack, trim, ...x }) => x)]);
        assert(!off.instruments[10] && !off.master.roomPump && !off.instruments.some(x => x.pumpBack), who + ': off');
        for (const s of [on, strong])
        {
            assert.equal(bare(s), bare(off), who);
            assert.deepEqual(s.instruments.slice(0, 4), off.instruments.slice(0, 4), who + ': the drums');
            const v = g.songValidate(s); assert.equal(v.master.roomPump, s.master.roomPump); assert.equal(v.instruments[6].pumpBack, s.instruments[6].pumpBack); assert.equal(v.sections.reduce((a, x) => a + x.patterns.length, 0), s.sections.reduce((a, x) => a + x.patterns.length, 0), who + ': the player takes it all');
            let pads = 0;
            s.sections.forEach((x, k) => { const pad = x.patterns.filter(e => inst(s, e) == 10); pads += pad.length; assert(!pad.length || peaks.test(x.name), who + ' ' + x.name);
                (x.auto || []).forEach(a => a.points.forEach(p => assert(p.every(Number.isFinite) && p[1] >= 0))); });
            assert(pads, who + ': a pad');
            // (each of its notes is one the chords play, and it never stops between two chords)
            const notes = i => new Set(s.patterns.filter(p => p.inst == i).flatMap(p => p.notes.map(n => n[1] + '/' + (n[4] || 0)))), chords = notes(6); for (const n of notes(10)) assert(chords.has(n), who + ' ' + n);
            for (const p of s.patterns.filter(p => p.inst == 10)) { let at = 0; for (const t of [...new Set(p.notes.map(n => n[0]))].sort((a, b) => a - b)) { assert.equal(t, at, who); at = t + p.notes.find(n => n[0] == t)[2]; } assert.equal(at, p.bars*16, who); }
        }
        assert(strong.instruments[6].pump > on.instruments[6].pump && strong.master.roomPump > on.master.roomPump);
        assert.deepEqual([off, on, strong].map(g.musicPumpLit), [0, 1, 2]);
    }));
    test(`${style}: the choice stays through every other change, and for the next songs; let go, this song keeps it`, () =>
    {
        const rng = seeded(7), song = g.repin(g.generate(style, {}, seeded(271100)), { pump: 1 }), moves = g.studioLibrary[style].moves;
        for (const next of [g.reroll(song, 'melody', rng), g.reroll(song, 'chords', rng), g.reroll(song, 'drums', rng), g.rearrange(song, rng), g.mutate(song, rng), ...(moves ? [g.newMovement(song, rng)] : []), g.setVolume(song, 6, .5), g.setVolume(song, 10, .5), g.setFilter(song, 6, { offset: -.3 }), g.setFilter(song, 10, { offset: -.3 }), g.generateFresh(style, song.edit.pinned, [], rng)])
            assert(g.musicPumpLit(next) == 1 && next.instruments[10] && next.edit.pinned.pump === 1, style);
        assert.equal(g.setVolume(song, 10, .5).instruments[10].vol, .5);
        assert.equal(g.musicPumpLit(g.repin(song, {})), 1); assert(!('pumped' in g.generateFresh(style, {}, [], seeded(9)).edit.draws));
    });
}
// (the pad's pattern once lost the chords' "fixed", so the player moved its notes a second time and it held another chord: every check of what is written passed)
// (Lo-fi's 38: a chord struck just before its chorus rang on into the pad's first one)
for (const style of can)
    test(`${style}: as it sounds, the pad is in the chords and holds nothing a semitone, seventh or ninth against another part`, () => each(style, 8, (made, who) =>
    {
        const v = g.songValidate(g.repin(made, { pump: 1 })), l = g.songLayout(v), ss = l.stepSamples, rings = ['pluck', 'bell', 'piano', 'mpiano', 'keys', 'vibes', 'marimba', 'kalimba', 'fmpiano'];
        const notes = l.notes.filter(n => [4, 5, 6, 7, 9, 10].includes(n.inst) && v.instruments[n.inst].vol).map(n => ({ i: n.inst, a: Math.round(n.time/ss), b: Math.round((n.time + n.length)/ss) + (n.inst != 10 && rings.includes(v.instruments[n.inst].type) ? 4 : 0), p: Math.round(n.pitch) }));
        const pad = notes.filter(n => n.i == 10); let steps = 0, rubbing = 0;
        assert(pad.length, who);
        for (const x of pad)
        {
            assert(notes.some(y => y.i == 6 && y.p == x.p && y.a < x.b && y.b > x.a), who + ': the chords play the note the pad holds');
            steps += x.b - x.a;
            for (const y of notes)
                // (a major seventh over the bass is the chord's colour where the bass has its root)
                y != x && [1, 11].includes(Math.abs(x.p - y.p)%12) && !(y.i == 4 && (x.p - y.p)%12 == 11) && Math.min(x.b, y.b) - Math.max(x.a, y.a) > 2 && (rubbing += Math.min(x.b, y.b) - Math.max(x.a, y.a));
        }
        assert(rubbing <= steps*.02, `${who}: ${rubbing} of ${steps} steps rub`);
    }, style == 'lofi' ? [38] : []));
test('a chorus with its chords in two patterns pumps, each with a pad of its own', () =>
{
    const lib = g.studioLibrary.house, was = lib.forms; let two = 0;
    lib.forms = [{ id: 'test-two', sections: [['groove', 8, { with: 'kick hat bass chords' }], ['drop', 16, { with: 'kick snare hat perc bass chords lead', play: 'chorus' }], ['drop', 16, { with: 'kick snare hat perc bass chords lead', play: 'lift' }]] }];
    try { for (let seed = 1; seed <= 6; ++seed) { const s = g.generate('house', { pump: 1 }, seeded(seed)); s.sections.forEach(x => { const n = i => x.patterns.filter(e => inst(s, e) == i).length; peaks.test(x.name) && (assert.equal(n(10), n(6), x.name), n(6) > 1 && ++two); }); } } finally { lib.forms = was; }
    assert(two > 5, two + ' choruses');
});
test('a song saved before there was a pump plays as it did', () =>
{
    for (const style of can) each(style, 2, (song, who) => { const { sPump, ...draws } = song.edit.draws; assert.deepEqual({ ...g.musicBuild(g.musicStyles[style], draws, {}), edit: 0 }, { ...g.repin(song, { pump: 0 }), edit: 0 }, who); });
});
