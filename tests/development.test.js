'use strict';
// Overnight 11: tools/development.js measures what an audit (two skeptics, against real songs) found
// it mis-measured (.superpowers/overnight-11/dev-audit.json, 17 findings). Each test is a finding's own
// example: the song, the seed, the boundary or the section it named. A few use a song changed by hand
// (a section copied with one note moved) where only that can isolate the case.
const test = require('node:test'), assert = require('node:assert');
const D = require('../tools/development.js');
const { loadAll, seeded } = require('./load.js');
const G = loadAll(['generate', 'musicStyleNamed']);

const songs = new Map;
const song = (style, seed) => songs.get(style + seed) || songs.set(style + seed, G.generate(style, {}, seeded(seed))).get(style + seed);
const measured = new Map;
const run = (style, seed) => measured.get(style + seed) || measured.set(style + seed, D.measure(song(style, seed), G.musicStyleNamed(style))).get(style + seed);
const copy = x => JSON.parse(JSON.stringify(x));
// the devices at the first boundary from a section named `from` into one named `into`
const devices = (style, seed, from, into) =>
{
    const r = run(style, seed), k = r.names.findIndex((n, i) => n == from && r.names[i + 1] == into);
    assert.ok(k >= 0, `${style} ${seed} has no ${from}>${into}`);
    return r.boundaries[k].devices;
};
const returnOf = (r, name) => r.returns.find(x => x.name == name);

// 1. drop: a note's length, not its degree, says how long it sounds
test('drop: held notes to the section\'s end are not a drop (synthwave 1003 verse>chorus, ambient 1001 bridge>chorus)', () =>
{
    assert.ok(!devices('synthwave', 1003, 'verse', 'chorus').includes('drop'));
    assert.ok(!devices('ambient', 1001, 'bridge', 'chorus').includes('drop'));
});

// 2. drop: a part that sounds regularly, then stops for the last half bar
test('drop: call and response is not a drop (lofi 1004 verse>chorus)', () =>
{
    assert.ok(!devices('lofi', 1004, 'verse', 'chorus').includes('drop'));
});
test('drop: a bass that enters late and stops for the bar before the drop is one (techno 1001 break>drop)', () =>
{
    assert.ok(devices('techno', 1001, 'break', 'drop').includes('drop'));
});

// 3. fill: per drum part, against its own busiest earlier bar
test('fill: a snare roll while the kick and hats thin out is a fill (synthwave 1003 verse>chorus, 1004 chorus>break)', () =>
{
    assert.ok(devices('synthwave', 1003, 'verse', 'chorus').includes('fill'));
    assert.ok(devices('synthwave', 1004, 'chorus', 'break').includes('fill'));
});
test('fill: hats entering late or a phrase-end bar like an earlier one is no fill (lofi 1004 intro>verse, ambient 1007 bridge>chorus)', () =>
{
    assert.ok(!devices('lofi', 1004, 'intro', 'verse').includes('fill'));
    assert.ok(!devices('ambient', 1007, 'bridge', 'chorus').includes('fill'));
});

// 4. filter: an audible rise, on a part that plays there
test('filter: a gradual whole-section opening is no filter into the next (ambient 1001 bridge>chorus)', () =>
{
    assert.ok(!devices('ambient', 1001, 'bridge', 'chorus').includes('filter'));
});
test('filter: a cutoff curve on a part with no notes there is no filter (techno 1002 phrase>lead)', () =>
{
    assert.ok(!devices('techno', 1002, 'phrase', 'lead').includes('filter'));
});

// 5. the arrangement's own devices: the filter bar and the echo or reverb throw
test('devices: the filter bar and the lead\'s echo throw before a chorus (synthwave 1003 verse>chorus)', () =>
{
    const d = devices('synthwave', 1003, 'verse', 'chorus');
    assert.ok(d.includes('filterbar'), d.join());
    assert.ok(d.includes('throw'), d.join());
});

// 6. motion: a curve is a move only over 2 bars or more and an audible range
// (Overnight 11, 3c: these songs' peaks and verses now carry curves of their own, arrange-sound.js's life: each
// test keeps, by hand, only the curves it is about)
const only = (style, seed, keep) => { const x = copy(song(style, seed)); x.sections.forEach(s => s.auto && (s.auto = s.auto.filter(a => keep(a, x)))); return x; };
const halfBar = a => a.points[a.points.length - 1][0] - a.points[0][0] <= 1;
test('motion: a half-bar throw at a phrase\'s end is no motion in a peak (synthwave 1001, house 1001)', () =>
{
    for (const style of ['synthwave', 'house'])
    {
        const throws = only(style, 1001, halfBar);
        assert.ok(throws.sections.some(s => /chorus|drop/.test(s.name) && (s.auto || []).some(a => a.param == 'echo' && a.inst >= 0)), style);
        assert.strictEqual(D.measure(throws, G.musicStyleNamed(style)).peakCurves, 0, style);
    }
    // and with its waves taken away, nothing moves in synthwave 1001's choruses
    const still = only('synthwave', 1001, halfBar);
    still.instruments.forEach(i => delete i.move);
    assert.strictEqual(D.measure(still, G.musicStyleNamed('synthwave')).peakMotion, 0);
});
test('motion: a lead cutoff from .84 to .90 is too small to count (synthwave 1001\'s verses)', () =>
{
    const lead = only('synthwave', 1001, a => a.inst < 0 || a.inst == 5 && a.param == 'cutoff');
    assert.ok(lead.sections.some(s => s.name == 'verse' && (s.auto || []).some(a => a.inst == 5)));
    const r = D.measure(lead, G.musicStyleNamed('synthwave'));
    assert.ok(r.curveMotion < .8, String(r.curveMotion));
});

// 7. motion: the song-wide waves are not a section's motion
test('motion: the share of sections that move is the same with or without the song\'s waves (synthwave 1003)', () =>
{
    const still = copy(song('synthwave', 1003));
    still.instruments.forEach(i => delete i.move);
    const r = run('synthwave', 1003), s = D.measure(still, G.musicStyleNamed('synthwave'));
    assert.strictEqual(r.motion, s.motion);
    assert.ok(r.waves > 0 && s.waves === 0);
    // the waves count in longMotion, the measure that includes them
    assert.ok(r.longMotion >= s.longMotion);
});

// 8. pickup: an anacrusis after a rest, into a next section that starts at once
test('pickup: a running line or a lead that starts bars later is no pickup (techno 1003 lead>phrase, 1004 lead>break, synthwave 1004 build>chorus)', () =>
{
    assert.ok(!devices('techno', 1003, 'lead', 'phrase').includes('pickup'));
    assert.ok(!devices('techno', 1004, 'lead', 'break').includes('pickup'));
    assert.ok(!devices('synthwave', 1004, 'build', 'chorus').includes('pickup'));
});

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
test('returns: a key-lifted or reharmonized return keeps its drums the same (synthwave 1001 chorus by hand, techno 1004 drop)', () =>
{
    {
        const s = twinPeak('synthwave', 1001, x => (x.key = 2, x.chords = x.chords.map(c => (c + 3) % 7)));
        const r = D.measure(s, G.musicStyleNamed('synthwave'));
        assert.ok(returnOf(r, 'chorus').all >= .35, JSON.stringify(r.returns));
    }
    // (overnight 11, 3a/3d: Techno's last drop now plays its fullest groove, so techno 1004's drums no longer repeat; the
    // case is made by hand from it: the last drop given the first drop's drum placements, its own chords kept)
    const s = copy(song('techno', 1004)), st = G.musicStyleNamed('techno'), drums = new Set(st.partInstruments.drums);
    const drops = s.order.map(i => s.sections[i]).filter(x => x.name == 'drop'), [first, last] = [drops[0], drops[drops.length - 1]];
    assert.ok(first !== last && first.bars == last.bars && JSON.stringify(first.chords) != JSON.stringify(last.chords));
    const isDrum = e => drums.has(s.patterns[Array.isArray(e) ? e[0] : e].inst);
    last.patterns = last.patterns.filter(e => !isDrum(e)).concat(first.patterns.filter(isDrum));
    const r = D.measure(s, st);
    assert.ok(returnOf(r, 'drop').all >= .35, JSON.stringify(r.returns));
});

// 10. ending: the last bar is read from pitched notes, held ones too
test('ending: a tonic bass still ringing under the crackle is a tonic bass (lofi 1001, 1012)', () =>
{
    assert.strictEqual(run('lofi', 1001).ending.tonicBass, true);
    assert.strictEqual(run('lofi', 1012).ending.tonicBass, true);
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
// (overnight 11, 3a: Techno's returns now vary their drums, so techno 1024's 8-bar lead no longer copies the 16-bar
// first lead's second eight; the case is made by hand from it: the return becomes that second eight, note for note)
test('returns: a shorter return matched against the bars it repeats (techno 1024 lead, its return made the first\'s second eight)', () =>
{
    const s = copy(song('techno', 1024)), at = s.order.map(i => s.sections[i].name), first = s.sections[s.order[at.indexOf('lead')]], ret = s.sections[s.order[at.lastIndexOf('lead')]];
    assert.ok(first.bars == 16 && ret.bars == 8 && first !== ret);
    const byInst = new Map;
    for (const [index, from = 0, to = first.bars] of first.patterns.map(e => Array.isArray(e) ? e : [e]))
    {
        const p = s.patterns[index];
        for (let bar = from; bar < to; bar += p.bars || 1)
            for (const x of p.notes)
            {
                const b = bar + Math.floor(x[0]/16);
                b >= 8 && b < Math.min(to, 16) && (byInst.get(p.inst) || byInst.set(p.inst, []).get(p.inst)).push([(b - 8)*16 + x[0]%16, ...x.slice(1)]);
            }
    }
    ret.patterns = [...byInst].map(([inst, notes]) => (s.patterns.push({ inst, bars: 8, notes }), [s.patterns.length - 1, 0, 8]));
    ret.chords = [...Array(8).keys()].map(k => first.chords[(k + 8)%first.chords.length]);
    ret.auto = [];
    const c = returnOf(D.measure(s, G.musicStyleNamed('techno')), 'lead');
    assert.ok(c.all >= .9, String(c.all));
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

// 15. lift for Piano: its most-stated family when there are no peaks
test('lift: Piano (no chorus, no drop) compares its first and last A (piano 1003)', () =>
{
    const r = run('piano', 1003);
    assert.notStrictEqual(r.lift, null);
    assert.strictEqual(r.liftFrom, 'A');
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
test('returns: synthwave 1001\'s second verse plays some of the first\'s lead an octave up', () =>
{
    const v = returnOf(run('synthwave', 1001), 'verse');
    assert.ok(v.material > v.all, JSON.stringify(v));
});

// 17. family: primes and a trailing number
test('family: drop2 is drop, A\'\' is A, build is build', () =>
{
    assert.strictEqual(D.family('drop2'), 'drop');
    assert.strictEqual(D.family("A''"), 'A');
    assert.strictEqual(D.family('build'), 'build');
});

// the style table carries the new measures
test('styleTable: peak and long motion, material repeats, and the devices into a peak by kind', () =>
{
    const t = D.styleTable('lofi', 3);
    for (const k of ['peakMotion', 'longMotion', 'materialRepeatsPerSong', 'devicesIntoPeak', 'repeatsPerSong', 'intoPeakWithDevice', 'lastPeakLift2'])
        assert.ok(k in t, k);
    assert.ok(t.devicesIntoPeak.filterbar > 0, JSON.stringify(t.devicesIntoPeak));
});

// ---- the second pass: what the verifiers found still mis-measured (9 problems; each test is its example)

// V1, V7. drop: a part's last bar shaped like its earlier phrase ends is the phrase ending as usual
test('drop: a melody ending its phrase as its earlier phrases end is no drop (ambient 1012, 1013, 1019 bridge>chorus, lofi 1009, 1011, 1029 verse>chorus)', () =>
{
    assert.ok(!devices('ambient', 1012, 'bridge', 'chorus').includes('drop'));
    assert.ok(!devices('ambient', 1013, 'bridge', 'chorus').includes('drop'));
    assert.ok(!devices('ambient', 1019, 'bridge', 'chorus').includes('drop'));
    assert.ok(!devices('lofi', 1009, 'verse', 'chorus').includes('drop'));
    assert.ok(!devices('lofi', 1011, 'verse', 'chorus').includes('drop'));
    assert.ok(!devices('lofi', 1029, 'verse', 'chorus').includes('drop'));
});
test('drop: a 2-bar phrase rest and an 8-bar phrase end are no drop (chiptune 1023 bridge>chorus, 1016 chorus>verse, dnb 1011 verse>build)', () =>
{
    assert.ok(!devices('chiptune', 1023, 'bridge', 'chorus').includes('drop'));
    assert.ok(!devices('chiptune', 1016, 'chorus', 'verse').includes('drop'));
    assert.ok(!devices('dnb', 1011, 'verse', 'build').includes('drop'));
});

// V2, V8. pickup: a riff's ordinary last-beat note, the same in the bar before, is no anacrusis
test('pickup: a one-bar riff repeated into the boundary is no pickup (dnb 1025, house 1027 build>drop, techno 1013 lead>ending, piano 1019 B>B\')', () =>
{
    assert.ok(!devices('dnb', 1025, 'build', 'drop').includes('pickup'));
    assert.ok(!devices('house', 1027, 'build', 'drop').includes('pickup'));
    assert.ok(!devices('techno', 1013, 'lead', 'ending').includes('pickup'));
    assert.ok(!devices('piano', 1019, 'B', "B'").includes('pickup'));
});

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

// V4. lift: the family fallback only where a song has no peak
test('lift: a song with one peak has no lift (techno 1001, ambient 1002); Piano still falls back (piano 1003)', () =>
{
    assert.strictEqual(run('techno', 1001).lift, null);
    assert.strictEqual(run('ambient', 1002).lift, null);
    assert.strictEqual(run('piano', 1003).liftFrom, 'A');
});

// V5. motion: a plucked voice's audible wave is motion as `waves` counts it
test('motion: the waves `waves` counts move the peaks they play in (jazzhop 1001)', () =>
{
    const r = run('jazzhop', 1001);
    assert.strictEqual(r.waves, 2);
    assert.strictEqual(r.peakMotion, 1);
});

// V6. throw and motion: an echo or reverb curve multiplies the part's own send
test('throw: a snare room curve on a send of 0 or .03 is no throw (chiptune 1011 verse>bridge, synthwave 1011 verse>bridge, dnb 1011 drop>break)', () =>
{
    assert.ok(!devices('chiptune', 1011, 'verse', 'bridge').includes('throw'));
    assert.ok(!devices('synthwave', 1011, 'verse', 'bridge').includes('throw'));
    assert.ok(!devices('dnb', 1011, 'drop', 'break').includes('throw'));
    // the lead's echo throw still is one
    assert.ok(devices('synthwave', 1003, 'verse', 'chorus').includes('throw'));
});
test('motion: a reverb curve on a part whose own reverb is 0 does not move (chiptune 1021)', () =>
{
    const dry = only('chiptune', 1021, (a, x) => a.param == 'reverb' && a.inst >= 0 && !x.instruments[a.inst].reverb);
    assert.ok(dry.sections.some(s => (s.auto || []).length));
    assert.strictEqual(D.measure(dry, G.musicStyleNamed('chiptune')).curveMotion, 0);
});

// V9. fill: a bigger, new last bar over phrase-end fills; a lone backbeat hit is no fill
test('fill: a final fill one onset busier than the phrase-end fills, or rewritten, is a fill (synthwave 1016 verse>chorus, 1020 verse>bridge)', () =>
{
    assert.ok(devices('synthwave', 1016, 'verse', 'chorus').includes('fill'));
    assert.ok(devices('synthwave', 1020, 'verse', 'bridge').includes('fill'));
});
test('fill: a single backbeat in a 2-bar intro\'s last bar is no fill (chiptune 1019 intro>verse)', () =>
{
    assert.ok(!devices('chiptune', 1019, 'intro', 'verse').includes('fill'));
});
