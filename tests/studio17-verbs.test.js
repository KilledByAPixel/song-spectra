'use strict';
// Run 17: what the code review found in the verbs and the engine's edges
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'mutate', 'repin', 'setEuclid', 'songValidate', 'songLayout', 'studioLibrary', 'studioFight', 'studioResolve', 'musicStyles', 'musicScales', 'arrangeLast', 'songMaxSeconds']);
const mod = (a, n) => ((a%n) + n)%n, studio = Object.keys(P.studioLibrary);
const pitches = song => P.songLayout(P.songValidate(song)).notes.filter(n => [4, 5, 6, 7, 9].includes(n.inst)).map(n => mod(Math.round(n.pitch) - song.key, 12));

test('a song asked for in major is major, or says what it is', () =>
{
    for (const style of studio)
        for (const scale of ['major', 'majorPentatonic', 'mixolydian', 'minor', 'dorian', 'minorPentatonic'])
            for (let seed = 1; seed <= 4; ++seed)
            {
                const song = P.generate(style, { scale }, seeded(seed)), third = song.scale.includes(4) ? 4 : 3, all = pitches(song);
                const own = all.filter(x => x == third).length, other = all.filter(x => x == 7 - third).length;
                assert(own >= other, `${style} pinned ${scale}, seed ${seed}: called ${song.scale}, ${own} of its thirds and ${other} of the other`);
            }
});

test('a mutation keeps the pairs the libraries allow', () =>
{
    for (const style of studio)
    {
        const lib = P.studioLibrary[style], rng = seeded(5), bad = [];
        for (let seed = 1; seed <= 60; ++seed)
        {
            const d = P.mutate(P.generate(style, {}, seeded(seed)), rng).edit.draws, hook = lib.hooks.find(h => h.id == d.sHook);
            hook.arps && !hook.arps.includes(d.sArp) && bad.push(d.sHook + ' ' + d.sArp);
        }
        assert.deepStrictEqual(bad, [], style);
    }
});

test('the bass\'s dial at nothing is no bass at all', () =>
{
    for (const style of studio.filter(s => (P.musicStyles[s].euclidRows || []).includes('bass')))
        for (let seed = 1; seed <= 12; ++seed)
        {
            const song = P.setEuclid(P.generate(style, {}, seeded(seed)), 'bass', { hits: 0, steps: 16, rotate: 0 });
            assert.strictEqual(P.songLayout(P.songValidate(song)).notes.filter(n => n.inst == 4).length, 0, `${style} ${seed}`);
        }
});

test('a song\'s numbers are its own, and a form cut for a slow tempo keeps its parts', () =>
{
    for (const style of studio)
    {
        const one = P.generate(style, {}, seeded(1));
        one.sections.forEach(s => s.gain && (s.gain[1] = 0));
        assert(P.generate(style, {}, seeded(1)).sections.every(s => !s.gain || s.gain[1] > 0), style);
    }
    const lib = P.studioLibrary.dnb, was = lib.forms;
    lib.forms = [{ id: 'test-form', sections: [['drop', 4, { with: 'kick snare hat bass chords', play: 'chorus', enter: { chords: 4 } }], ['final', 8]] }];
    try { assert(P.songLayout(P.songValidate(P.generate('dnb', {}, seeded(2)))).notes.some(n => n.position == 0 && n.inst == 6), 'the chords come in by the half'); } finally { lib.forms = was; }
});

test('a chord pushed and held past the half of a bar of two leaves the bass its second root', () =>
{
    const lib = P.studioLibrary.lofi, loop = lib.loops.find(l => l.mode == 'major' && l.chords.length == 4), was = { loops: lib.loops, comps: lib.comps, basses: lib.basses, avoid: lib.avoid };
    Object.assign(lib, { loops: [{ ...loop, chords: ['Imaj7', 'ii7+V7', 'Imaj7', 'Imaj7'], top: undefined, last: undefined, lastTop: undefined, keys: undefined }], avoid: [],
        comps: [{ id: 'test-push', verse: '------------..P-|------------..P-', chorus: '------------..P-|------------..P-', break: 'o---------------' }],
        basses: [{ id: 'test-half', verse: '1 - - - - - - . 1 - - - - . . .', chorus: '1 - - - - - - . 1 - - - - . . .' }] });
    try
    {
        let n = 0;
        for (let seed = 1; seed <= 12; ++seed)
        {
            const song = P.songValidate(P.generate('lofi', {}, seeded(seed))), l = P.songLayout(song);
            l.sections.forEach((s, k) =>
            {
                const sec = song.sections[s.section], first = Math.round(s.start/l.stepSamples);
                if (!/verse|chorus/.test(sec.name)) return;
                for (const x of l.notes.filter(x => x.position == k && x.inst == 4))
                {
                    const at = x.step - first, bar = Math.floor(at/16);
                    bar%4 == 1 && at%16 == 8 && bar < sec.bars - 1 && (++n, assert.strictEqual(mod(Math.round(x.pitch) - song.key, 12), 7, `seed ${seed} ${sec.name} bar ${bar + 1}`));
                }
            });
        }
        assert(n > 10, n + ' second halves');
    }
    finally { Object.assign(lib, was); }
});

test('a change of scale that brings another tune brings an arp that tune allows', () =>
{
    for (const style of studio)
    {
        const lib = P.studioLibrary[style], bad = [];
        for (let seed = 1; seed <= 150; ++seed)
        {
            const song = P.generate(style, {}, seeded(seed)), to = song.edit.draws.scale == 'major' ? 'minor' : 'major', l = P.studioResolve(lib, P.repin(song, { scale: to }).edit.draws);
            l.hook.id != song.edit.draws.sHook && l.hook.arps && !l.hook.arps.includes(l.arp.id) && bad.push(l.hook.id + ' ' + l.arp.id);
        }
        assert.deepStrictEqual(bad, [], style);
    }
});
