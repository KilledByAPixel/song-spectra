'use strict';
// Overnight 11: tools/development.js measures what an audit (two skeptics, against real songs) found
// it mis-measured (17 findings). Each test is a finding's own
// example that holds whatever songs the generator writes: a song changed by hand (a section copied with one
// note moved). (The others named songs of the first engine, bar by bar; they went with it.)
const test = require('node:test'), assert = require('node:assert');
const D = require('../tools/development.js');
const { loadAll, seeded } = require('./load.js');
const G = loadAll(['generate', 'musicStyleNamed']);

const songs = new Map;
const song = (style, seed) => songs.get(style + seed) || songs.set(style + seed, G.generate(style, {}, seeded(seed))).get(style + seed);
const measured = new Map;
const run = (style, seed) => measured.get(style + seed) || measured.set(style + seed, D.measure(song(style, seed), G.musicStyleNamed(style))).get(style + seed);
const copy = x => JSON.parse(JSON.stringify(x));
const returnOf = (r, name) => r.returns.find(x => x.name == name);

// 9. returns: realized pitches, section key aside; a drum is its own degree
// (overnight 11: a generated return now plays its drums another way on purpose, so the synthwave example is synthwave
// 1001's first chorus played again by hand, its key lifted and its chords moved)
const twinPeak = (style, seed, edit) =>
{
    const s = copy(song(style, seed)), peaks = s.order.filter(k => D.isPeak(s.sections[k].name));
    const twin = copy(s.sections[peaks[0]]);
    edit && edit(twin, s);
    s.sections[peaks[peaks.length - 1]] = twin;
    return s;
};
// a section's placements of these instruments given new patterns, each note changed by f
const repattern = (s, twin, insts, f) => twin.patterns = twin.patterns.map(e =>
{
    const p = s.patterns[e[0]];
    if (!insts.includes(p.inst))
        return e;
    s.patterns.push({ ...copy(p), notes: p.notes.map(f) });
    return [s.patterns.length - 1, ...e.slice(1)];
});
// 11. lift: the drums differ in half their bars or more, velocity aside
// (overnight 11: the last peak's drums now lift on purpose in every generated band song, so the example is lofi 1012's first
// chorus played again by hand with other velocities; techno's generated drops show the drums dimension false)
test('lift: two velocities are not new drums (lofi 1012 by hand), and the drums dimension is not true in every song', () =>
{
    const s = twinPeak('lofi', 1012, (x, s) => repattern(s, x, [0, 1, 2], n => [n[0], n[1], n[2], +(Math.min(1, (n[3] || .5) + .1)).toFixed(2), ...n.slice(4)]));
    const r = D.measure(s, G.musicStyleNamed('lofi'));
    assert.strictEqual(r.liftWhich.drums, false);
    // (review: the generated songs themselves must show both, not the hand-made twin alone: the band styles' last peaks
    // now take their fuller drums by design, true in every one. W8: Techno's too: techno 1004 and 1020 read false on the
    // band lane's tree, which lacked the Techno lane's last drop that lifts (0e76af9, 'every way that makes it fuller'); on
    // the merged tree every drummed style's last peak adds hits, 2 to 4.5 a bar, so the dimension is true in all of their
    // two-peak songs, by design. A generated song with it false is one with no drums to lift: Piano's, compared by family)
    const made = [['chiptune', 1009], ['synthwave', 1001], ['synthwave', 1003], ['lofi', 1001], ['synthwave', 1013], ['techno', 1004], ['techno', 1020], ['piano', 1001]].map(([s, n]) => run(s, n)).filter(r => r.liftWhich);
    assert.ok(made.length >= 4 && made.some(r => !r.liftWhich.drums) && made.some(r => r.liftWhich.drums), JSON.stringify(made.map(r => r.liftWhich.drums)));
});

// 12. lift: the lead's register, in semitones
test('lift: the lead\'s register, not the secondary voices\' degrees (synthwave 1018 unchanged, 1013 up 2 semitones)', () =>
{
    assert.strictEqual(run('synthwave', 1018).liftWhich.register, false);
    assert.strictEqual(run('synthwave', 1013).liftWhich.register, true);
});

// 13. returns: the returning section's own bars, at the best offset
test('returns: a chorus doubled with a new second half is not mostly a copy (lofi 1019)', () =>
{
    const c = returnOf(run('lofi', 1019), 'chorus');
    assert.ok(c.all < .6, String(c.all));
});
// 14. returns: a note's accidental is part of it
test('returns: a copy with one note raised is not a copy (a section copied by hand)', () =>
{
    const s = copy(song('synthwave', 1001)), first = s.order[0], twin = copy(s.sections[first]);
    // a pitched pattern of the copy, its first note raised a semitone
    const at = twin.patterns.findIndex(e => { const p = s.patterns[e[0]]; return p.inst == 6 && p.notes.length; });
    assert.ok(at >= 0);
    const p = copy(s.patterns[twin.patterns[at][0]]);
    p.notes[0][4] = (p.notes[0][4] || 0) + 1;
    s.patterns.push(p);
    twin.patterns[at] = [s.patterns.length - 1, ...twin.patterns[at].slice(1)];
    s.sections.push(twin);
    s.order = [first, s.sections.length - 1];
    const r = D.measure(s, G.musicStyleNamed('synthwave'));
    assert.strictEqual(r.returns.length, 1);
    assert.ok(r.returns[0].all < 1, String(r.returns[0].all));
});

// 16. returns: a copy an octave up is the same material
test('returns: a section copied an octave higher is a material repeat, not a strict one (a section copied by hand)', () =>
{
    const s = copy(song('synthwave', 1001)), first = s.order[0], twin = copy(s.sections[first]), L = 7;
    twin.patterns = twin.patterns.map(e =>
    {
        const p = s.patterns[e[0]];
        if (p.inst != 6 || !p.notes.length)
            return e;
        const q = copy(p);
        q.notes.forEach(n => n[1] += L);
        s.patterns.push(q);
        return [s.patterns.length - 1, ...e.slice(1)];
    });
    s.sections.push(twin);
    s.order = [first, s.sections.length - 1];
    assert.strictEqual(s.scale ? s.scale.length : 7, L);
    const r = D.measure(s, G.musicStyleNamed('synthwave'));
    assert.ok(r.returns[0].all < .9, String(r.returns[0].all));
    assert.strictEqual(r.returns[0].material, 1);
    assert.strictEqual(r.repeats, 0);
    assert.strictEqual(r.materialRepeats, 1);
});
// 17. family: primes and a trailing number
test('family: drop2 is drop, A\'\' is A, build is build', () =>
{
    assert.strictEqual(D.family('drop2'), 'drop');
    assert.strictEqual(D.family("A''"), 'A');
    assert.strictEqual(D.family('build'), 'build');
});

// ---- the second pass: what the verifiers found still mis-measured (9 problems; each test is its example)

// V3. lift: the noise bed is not a drum part
// (overnight 11: by hand, as the generated last peaks now lift: lofi 1019's and 1003's first chorus again, the crackle's
// hits moved; the 1019 copy's lead an octave up as well, its one dimension)
test('lift: the crackle bed\'s changing hits are not new drums (lofi 1019, 1003 by hand)', () =>
{
    const bed = (x, s) => repattern(s, x, [3], n => [(n[0] + 1) % (s.beatsPerBar*s.stepsPerBeat || 16), ...n.slice(1)]);
    const a = twinPeak('lofi', 1019, (x, s) => (bed(x, s), repattern(s, x, [5], n => [n[0], n[1] + 7, ...n.slice(2)]))), ra = D.measure(a, G.musicStyleNamed('lofi'));
    assert.strictEqual(ra.liftWhich.drums, false);
    assert.strictEqual(ra.lift, 1);
    assert.strictEqual(D.measure(twinPeak('lofi', 1003, bed), G.musicStyleNamed('lofi')).lift, 0);
});
