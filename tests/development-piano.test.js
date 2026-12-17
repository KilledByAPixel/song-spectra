'use strict';
// Overnight 11, Task 3c/3d for Piano: life in the sound without busyness, and a climax that lifts.
// Measured over 40 songs (seeds 1001-1040) with tools/development.js, as its table measures a style.
//   - the sound moves inside long sections (section.auto, from a seed no part owns): a reverb swell
//     across B, the hands' image drifting, a soft section a touch farther; drawn from a menu per song
//   - every curve is one validate.js keeps as written; the loop joins (and every section's seam) never
//     jump; nothing goes brighter (no cutoff moves at all: the player's lowpass is resonant, measured
//     brighter in 6-12 kHz anywhere from .8 to .97); the brilliance gate holds
//   - the endings still resolve
const test = require('node:test'), assert = require('node:assert');
const D = require('../tools/development.js');
const { loadAll, seeded } = require('./load.js');
const G = loadAll(['generate', 'reroll', 'songValidate', 'musicStyleNamed']);

const SEEDS = [...Array(40).keys()].map(k => 1001 + k);
const songs = SEEDS.map(seed => G.generate('piano', {}, seeded(seed)));
const style = G.musicStyleNamed('piano');
const measured = songs.map(s => D.measure(s, style));
const copy = x => JSON.parse(JSON.stringify(x));
const mean = list => list.reduce((a, b) => a + b, 0)/list.length;

// a curve's value at bar x: a line through its points, held before the first and after the last
function curveAt(points, x)
{
    if (x <= points[0][0])
        return points[0][1];
    for (let j = 1; j < points.length; ++j)
        if (x <= points[j][0])
            return points[j - 1][1] + (points[j][1] - points[j - 1][1])*(x - points[j - 1][0])/((points[j][0] - points[j - 1][0]) || 1);
    return points[points.length - 1][1];
}
// what a section asks of one instrument's param at bar x (bake.js musicCurves): vol, echo and reverb
// multiply (1 where nothing moves them), a pan or cutoff the last entry wins (the instrument's own)
function valueAt(song, section, inst, param, x)
{
    const entries = (section.auto || []).filter(a => a.param == param && (a.inst < 0 || a.inst == inst));
    if (param == 'pan' || param == 'cutoff')
        return entries.length ? curveAt(entries[entries.length - 1].points, x) : param == 'pan' ? song.instruments[inst].pan || 0 : song.instruments[inst].cutoff ?? 1;
    return entries.reduce((f, a) => f*curveAt(a.points, x), 1);
}
const PARAMS = ['reverb', 'echo', 'vol', 'pan', 'cutoff'];

// ---- 3c: the sound moves ----
test('Piano motion: 70% or more of the 8+ bar sections carry an audible curve (curveLongSections)', () =>
{
    const per = measured.map(r => r.curveMotion).filter(x => x !== null);
    const share = mean(per);
    assert.ok(share >= .7, `curveLongSections ${share.toFixed(2)}`);
});

test('Piano motion: every curve and move is one validate.js keeps as written (inside its ranges)', () =>
{
    let curves = 0;
    for (const song of songs)
    {
        const v = G.songValidate(copy(song));
        song.sections.forEach((s, i) =>
        {
            curves += (s.auto || []).length;
            assert.deepStrictEqual(v.sections[i].auto, s.auto, `${song.seed} ${s.name}`);
        });
        song.instruments.forEach((x, i) => assert.deepStrictEqual(v.instruments[i].move, x.move, `${song.seed} inst ${i}`));
    }
    assert.ok(curves > 0, 'no curves at all');
});

test('Piano motion: no seam jumps: each section ends where the next starts, the loop\'s end where its start is', () =>
{
    for (const song of songs)
    {
        const loopEnd = song.loopEnd ?? song.order.length, pairs = song.order.slice(0, -1).map((s, p) => [p, p + 1]).concat([[loopEnd - 1, song.loop]]);
        for (const [p, q] of pairs)
        {
            const a = song.sections[song.order[p]], b = song.sections[song.order[q]];
            for (const param of PARAMS)
                for (const inst of [0, 1])
                {
                    const end = valueAt(song, a, inst, param, a.bars), start = valueAt(song, b, inst, param, 0);
                    assert.ok(Math.abs(end - start) < 1e-6, `${song.seed} ${a.name}>${b.name} inst ${inst} ${param}: ${end} then ${start}`);
                }
        }
    }
});

test('Piano motion: subtle, and never brighter: no cutoff moves; the reverb at most 1.8 times its send; the pan within .3 of its place', () =>
{
    for (const song of songs)
    {
        assert.ok(song.instruments.every(x => !(x.move || []).some(m => m.param == 'cutoff')), `${song.seed}: a cutoff wave`);
        for (const s of song.sections)
        {
            assert.ok(!(s.auto || []).some(a => a.param == 'cutoff'), `${song.seed} ${s.name}: a cutoff curve`);
            for (let x = 0; x <= s.bars; x += .25)
                for (const inst of [0, 1])
                {
                    const f = valueAt(song, s, inst, 'reverb', x);
                    assert.ok(f <= 1.8 && f >= .7, `${song.seed} ${s.name} bar ${x}: reverb x${f}`);
                    assert.ok(Math.abs(valueAt(song, s, inst, 'pan', x) - (song.instruments[inst].pan || 0)) <= .3 + 1e-9, `${song.seed} ${s.name} bar ${x}: pan`);
                    assert.strictEqual(valueAt(song, s, inst, 'vol', x), 1, `${song.seed} ${s.name}: a vol curve (the gain is the dynamics)`);
                }
        }
    }
});

test('Piano motion: a menu, not a recipe: at least 3 different motion sets over 40 songs; a B swells in most songs that have one', () =>
{
    const kinds = new Set;
    let withB = 0, swelled = 0;
    for (const song of songs)
    {
        // each curve by its shape: a reverb shading the whole section (held between its ends), a
        // swell (up from the start and back by the end), a bloom (up late and back); the hands' pan
        // apart (widening) or one way (leaning)
        const sig = new Set;
        for (const i of song.order)
        {
            const auto = song.sections[i].auto || [];
            for (const a of auto)
                a.param == 'reverb' ? sig.add(a.points[0][0] > 0 ? 'bloom' : a.points.length == 3 ? 'swell' : 'shade') :
                    a.param == 'pan' && a.inst == 1 && sig.add((p => p[1][1] - p[0][1])(a.points)*(p => p[1][1] - p[0][1])(auto.find(b => b.param == 'pan' && b.inst == 0).points) < 0 ? 'widen' : 'lean');
        }
        song.instruments.forEach((x, i) => (x.move || []).forEach(m => sig.add(`move ${m.param}:${i}`)));
        kinds.add([...sig].sort().join());
        const B = song.order.map(i => song.sections[i]).filter(s => /^B/.test(s.name));
        if (B.length)
        {
            ++withB;
            // a swell: the reverb send rises .1 or more inside a B and comes back
            B.some(s => (s.auto || []).some(a => a.param == 'reverb' && Math.max(...a.points.map(p => p[1])) - a.points[0][1] >= .1/.38 - 1e-9 &&
                a.points[a.points.length - 1][1] == a.points[0][1])) && ++swelled;
        }
    }
    assert.ok(kinds.size >= 3, `${kinds.size} motion sets: ${[...kinds].join(' | ')}`);
    assert.ok(swelled >= .5*withB, `${swelled} of ${withB} songs with a B swell there`);
});

test('Piano motion: a melody reroll leaves every curve and move as it was (the motion is no part\'s)', () =>
{
    for (const song of songs.slice(0, 10))
    {
        const again = G.reroll(song, 'melody', seeded(7));
        assert.deepStrictEqual(again.sections.map(s => s.auto), song.sections.map(s => s.auto), String(song.seed));
        assert.deepStrictEqual(again.instruments.map(x => x.move), song.instruments.map(x => x.move), String(song.seed));
    }
});

test('Piano motion: the brilliance gate holds (every hand, dry, under -35 dB on 6-12 kHz)', () =>
{
    const { measure, harsh } = require('../tools/brilliance.js');
    for (const r of measure(['piano'], 8))
        assert.ok(r.mean < harsh, `${r.role} ${r.type}: ${r.mean.toFixed(1)} dB`);
});

test('Piano: the endings still resolve (tonic chord, tonic bass, the last melody note held), 40 of 40', () =>
{
    for (const [k, r] of measured.entries())
        assert.ok(r.ending.tonicChord && r.ending.tonicBass && r.ending.leadHeld && !r.ending.error, `${SEEDS[k]}: ${JSON.stringify(r.ending)}`);
});

// ---- 3d: the climax, the last A'' against the first A ----
// a section's hands as { step, pitch (semitones from the tonic), len, vel }, and its gain at a step
function hands(song, s)
{
    const scale = song.scale, n = scale.length, pitch = ([, d, , , a = 0]) => scale[(d%n + n)%n] + 12*Math.floor(d/n) + a;
    const patterns = s.patterns.map(p => song.patterns[Array.isArray(p) ? p[0] : p]);
    const hand = inst => patterns.filter(p => p.inst == inst).flatMap(p => p.notes.map(t => ({ step: t[0], len: t[2], vel: t[3], pitch: pitch(t) })));
    return { left: hand(0), right: hand(1), bar: song.beatsPerBar*4, gainAt: step => s.gain ? s.gain[0] + (s.gain[1] - s.gain[0])*step/(s.bars*song.beatsPerBar*4) : 1 };
}
const firstAndLast = song => { const A = song.order.map(i => song.sections[i]).filter(s => /^A/.test(s.name)); return [A[0], A[A.length - 1]]; };

test('Piano climax: the last A differs from the first in 2 or more of parts, register, density (lastPeakLift2 .5 or more)', () =>
{
    const lifted = measured.filter(r => r.lift !== null), two = lifted.filter(r => r.lift >= 2).length/lifted.length;
    assert.strictEqual(lifted.length, 40);
    assert.ok(measured.every(r => r.liftFrom == 'A'));
    assert.ok(two >= .5, `lastPeakLift2 ${two.toFixed(2)}`);
});

test('Piano climax: the last A is at least as full as the first (notes a bar), and its loudest at least as loud, in 38 of 40', () =>
{
    let fuller = 0, louder = 0;
    for (const song of songs)
    {
        const [a, z] = firstAndLast(song).map(s => ({ s, h: hands(song, s) }));
        const perBar = x => (x.h.left.length + x.h.right.length)/x.s.bars, loudest = x => Math.max(...x.h.right.map(q => q.vel*x.h.gainAt(q.step)));
        perBar(z) >= perBar(a) && ++fuller;
        loudest(z) >= .98*loudest(a) && ++louder;
    }
    assert.ok(fuller >= 38, `fuller in ${fuller} of 40`);
    assert.ok(louder >= 38, `as loud in ${louder} of 40`);
});

test('Piano climax: a menu: some last As open higher than the first and some do not; some double the bass from the first bar, some only from the climax', () =>
{
    let higher = 0, early = 0, late = 0;
    for (const song of songs)
    {
        const [a, z] = firstAndLast(song), A = hands(song, a), Z = hands(song, z), bar = A.bar;
        const top = (h, from, to) => Math.max(-99, ...h.right.filter(q => q.step >= from*bar && q.step < to*bar).map(q => q.pitch));
        top(Z, 0, 2) > top(A, 0, 2) && ++higher;
        // a bar whose lowest two notes on its downbeat are an octave apart
        const octave = b => { const low = Z.left.filter(q => q.step == b*bar).map(q => q.pitch).sort((x, y) => x - y); return low.length > 1 && low[1] - low[0] == 12; };
        [0, 1, 2, 3].some(octave) ? ++early : [4, 5, 6].some(octave) && ++late;
    }
    assert.ok(higher >= 10 && higher <= 34, `opening higher in ${higher} of 40`);
    assert.ok(early >= 8 && late >= 4, `bass octaves from the first bar in ${early}, from the climax in ${late}`);
});

test('Piano climax: the octaves stay octaves: no right-hand onset a major 7th or minor 9th from another in the last A\'s opening (100 songs)', () =>
{
    const found = [];
    for (let seed = 1001; seed < 1101; ++seed)
    {
        const song = seed < 1041 ? songs[seed - 1001] : G.generate('piano', {}, seeded(seed)), z = firstAndLast(song)[1], h = hands(song, z);
        const opening = h.right.filter(q => q.step < 4*h.bar);
        for (const a of opening)
            for (const b of opening)
                a.step == b.step && [11, 13].includes(b.pitch - a.pitch) && found.push(`${seed} step ${a.step}: ${a.pitch} ${b.pitch}`);
    }
    assert.deepStrictEqual(found, []);
});

// ---- the review's findings (overnight 11, piano lane, second review) ----
// the tune of a section's first `bars` bars: each onset's top note in the right hand, an octave double above
// folded onto its note (the double is the softer of the two); pitches in semitones from the tonic
function tune(song, s, bars = 4)
{
    const h = hands(song, s), by = new Map;
    h.right.filter(q => q.step < bars*h.bar).forEach(q => (by.get(q.step) || by.set(q.step, []).get(q.step)).push(q));
    return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([, qs]) =>
    {
        qs.sort((a, b) => b.pitch - a.pitch);
        const under = qs.find(q => q.pitch == qs[0].pitch - 12);
        return under && under.vel > qs[0].vel ? under.pitch : qs[0].pitch;
    });
}
const repeats = list => list.slice(1).filter((p, i) => p == list[i]).length/Math.max(1, list.length - 1);
// the lift as development.js counts it, but register and density only where they went UP (the review: three
// last As counted as lifted had a right hand 2 semitones lower than the first A's)
function upwardLift(song, r)
{
    const [a, z] = firstAndLast(song).map(s => ({ s, h: hands(song, s) }));
    const reg = x => mean(x.h.right.map(q => q.pitch)), dens = x => (x.h.left.length + x.h.right.length)/x.s.bars;
    const w = r.liftWhich;
    return (w.register && reg(z) > reg(a)) + (w.density && dens(z) > dens(a)) + w.parts + w.drums + w.key;
}

test('Piano climax (review 2): the lift is upward: lastPeakLift2 .5 or more counting register and density only where they rose, on 1001-1040 and on 1-100', () =>
{
    const share = list => list.filter(([song, r]) => upwardLift(song, r) >= 2).length/list.length;
    const here = share(songs.map((song, k) => [song, measured[k]]));
    const wide = [...Array(100).keys()].map(k => G.generate('piano', {}, seeded(1 + k)));
    const there = share(wide.map(song => [song, D.measure(song, style)]));
    assert.ok(here >= .5 && there >= .5, `upward lastPeakLift2 ${here.toFixed(2)} (1001-1040), ${there.toFixed(2)} (1-100)`);
});

test('Piano climax (review 2): the last A never opens lower than the first by more than 5 semitones (the tune of its first 4 bars, 40 songs)', () =>
{
    const low = [];
    for (const [k, song] of songs.entries())
    {
        const [a, z] = firstAndLast(song), d = mean(tune(song, z)) - mean(tune(song, a));
        d < -5 && low.push(`${SEEDS[k]} ${d.toFixed(1)}`);
    }
    assert.deepStrictEqual(low, []);
});

test('Piano climax (review 2): the recap keeps the hook\'s shape: its opening\'s repeated notes never 20 points over the first A\'s (40 songs)', () =>
{
    const flat = [];
    for (const [k, song] of songs.entries())
    {
        const [a, z] = firstAndLast(song), ra = repeats(tune(song, a)), rz = repeats(tune(song, z));
        rz >= ra + .2 && flat.push(`${SEEDS[k]} ${ra.toFixed(2)}->${rz.toFixed(2)}`);
    }
    assert.deepStrictEqual(flat, []);
});

test('Piano climax (review 2): a raised opening never tops the climax: the last A\'s bars 4-5 reach at least its bars 0-3 (the tune, 140 songs)', () =>
{
    const over = [];
    for (const seed of [...SEEDS, ...[...Array(100).keys()].map(k => 1 + k)])
    {
        const song = seed >= 1001 && seed <= 1040 ? songs[seed - 1001] : G.generate('piano', {}, seeded(seed)), z = firstAndLast(song)[1];
        const opening = Math.max(...tune(song, z, 4)), climax = Math.max(...tune(song, z, 6).slice(tune(song, z, 4).length));
        climax < opening && over.push(`${seed}: ${opening} over ${climax}`);
    }
    assert.deepStrictEqual(over, []);
});
