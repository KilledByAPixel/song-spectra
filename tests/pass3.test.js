'use strict';

// Pass 3's format, render and cache contracts (docs/pass-3-contracts.md): the new optional
// fields validate and lay out as specified, the shared damper pedal follows its stated
// semantics, revised voices are selected only by voiceRev, and Piano/Synthwave changed how
// they sound, not what they play.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['songValidate', 'songLayout', 'musicBake', 'musicVelBucket', 'instrumentRender', 'instrumentVoiceMode',
    'musicRenderContext', 'generate', 'reroll', 'mutate', 'rearrange', 'repin', 'setVolume', 'setEuclid', 'musicRate']);
const { stripRev } = require('../tools/strip-rev.js');
const { withoutEnding } = require('./ending-strip.js'); // (the ending after the loop is new: the song before it is not)

const base = (extra = {}) => ({
    v: 1, bpm: 120, key: 0, scale: [0,2,4,5,7,9,11], beatsPerBar: 4, seed: 1,
    instruments: [{ type: 'piano', knobs: [.5,.4,.7], voiceRev: 2, pedalGroup: 1 }, { type: 'piano', knobs: [.5,.4,.7], voiceRev: 2, pedalGroup: 1 }],
    patterns: [{ inst: 0, bars: 1, fixed: true, notes: [[0, 0, 2, .5]] }],
    sections: [{ bars: 1, chords: [0], patterns: [0] }],
    order: [0], master: { drive: 0, reverbSize: 0 }, ...extra });

test('new fields validate, clamp and drop as the contract says', () =>
{
    const s = P.songValidate({ ...base(),
        instruments: [{ type: 'piano', voiceRev: 7, pedalGroup: 2, pack: 'upright' }, { type: 'piano', voiceRev: 1, pedalGroup: 9, pack: 'http://x' }],
        patterns: [{ inst: 0, bars: 1, notes: [[0, 1, 2, .5, -1], [1, 1, 2, .5, 5], [2, 1, 2, .5, 0]], pedals: [[4, 8], [0, 4], [10, 99], [6, 7], [3, 3], 'x'] }],
        sections: [{ bars: 1, patterns: [0], gain: [-1, 5] }],
        master: { mixRev: 7 } });
    assert.deepStrictEqual([s.instruments[0].voiceRev, s.instruments[0].pedalGroup, s.instruments[0].pack], [2, 2, 'upright']);
    assert.ok(!('voiceRev' in s.instruments[1]) && !('pedalGroup' in s.instruments[1]) && !('pack' in s.instruments[1]));
    assert.deepStrictEqual(s.patterns[0].notes, [[0, 1, 2, .5, -1], [1, 1, 2, .5, 2], [2, 1, 2, .5]]);
    assert.deepStrictEqual(s.patterns[0].pedals, [[0, 4], [4, 8], [10, 16]]); // sorted, overlaps merged, touching kept (a lift), clipped, bad dropped
    assert.deepStrictEqual(s.sections[0].gain, [0, 2]);
    assert.strictEqual(s.master.mixRev, 4); // (overnight 9: the master bus's fourth revision is the newest; anything past it is that)
});

test('a song without the new fields validates as before: none of them appear', () =>
{
    const s = P.songValidate({ v: 1, instruments: [{ type: 'akick' }, { type: 'slead', knobs: [.5, .5, .5] }], patterns: [{ inst: 0, notes: [[0], [8]] }, { inst: 1, notes: [[0, 0], [4, 2]] }], sections: [{ bars: 2, patterns: [0, 1] }] });
    const text = JSON.stringify(s);
    for (const k of ['voiceRev', 'pedalGroup', 'pedals', '"gain"', '"pack"']) // (overnight 10: mixRev is always 4)
        assert.ok(!text.includes(k), k);
});

test('an accidental moves a pitched note by semitones after the scale, and never a drum', () =>
{
    const s = base({ instruments: [{ type: 'slead' }, { type: 'akick' }],
        patterns: [{ inst: 0, bars: 1, notes: [[0, 2, 1, 1], [4, 2, 1, 1, 1]] }, { inst: 1, bars: 1, notes: [[0, 0, 1, 1, 2]] }],
        sections: [{ bars: 1, chords: [0], patterns: [0, 1] }] });
    const notes = P.songLayout(P.songValidate(s)).notes;
    const lead = notes.filter(n => n.inst == 0).map(n => n.pitch), kick = notes.find(n => n.inst == 1);
    assert.deepStrictEqual(lead, [4, 5]); // E, then E + 1 = F
    assert.strictEqual(kick.pitch, 0);
});

test('section gain ramps across the section and does not change velocity', () =>
{
    const s = base({ patterns: [{ inst: 0, bars: 1, fixed: true, notes: [[0, 0, 1, .8], [8, 0, 1, .8]] }],
        sections: [{ bars: 1, chords: [0], patterns: [0], gain: [.5, 1] }] });
    const notes = P.songLayout(P.songValidate(s)).notes;
    assert.deepStrictEqual(notes.map(n => n.gain), [.5, .75]);
    assert.deepStrictEqual(notes.map(n => n.vel), [.8, .8]);
    assert.ok(!('gain' in P.songLayout(P.songValidate(base())).notes[0]));
});

test('pedals repeat with their pattern, are cut by its placement, and merge across it', () =>
{
    const s = base({ patterns: [{ inst: 0, bars: 1, fixed: true, notes: [], pedals: [[1, 16]] }],
        sections: [{ bars: 3, chords: [0], patterns: [[0, 0, 3]] }, { bars: 2, chords: [0], patterns: [[0, 0, 1]] }],
        order: [0, 1] });
    const l = P.songLayout(P.songValidate(s)), st = l.stepSamples;
    assert.deepStrictEqual(l.pedals[1], [[1, 16], [17, 32], [33, 48], [49, 64]].map(([a, b]) => [a*st, b*st]));
    // an instrument with no pedal group has no pedal
    const solo = base({ instruments: [{ type: 'piano' }], patterns: [{ inst: 0, bars: 1, notes: [], pedals: [[0, 16]] }] });
    assert.deepStrictEqual(P.songLayout(P.songValidate(solo)).pedals, {});
});

// how long a note sounds in a bake: render one note, find where it falls silent
function soundingSamples(song)
{
    const b = P.musicBake(song, { mono: true }), x = b.samples[0];
    let last = 0;
    for (let i = 0; i < x.length; ++i)
        Math.abs(x[i]) > 1e-4 && (last = i);
    return { last, step: b.layout.stepSamples, x };
}

// a one-note song's samples (mono), with pedals or none
const one = (note, pedals) => P.musicBake(base({ patterns: [{ inst: 0, bars: 1, fixed: true, notes: [note], ...(pedals ? { pedals } : {}) }] }), { mono: true }).samples[0];

test('the pedal: key-off under the pedal holds until it lifts; a pedal ending at key-off does not', () =>
{
    // key-off at step 2 with the pedal down since step 1: held until the pedal lifts at step
    // 12, exactly as a key held to step 12
    assert.deepStrictEqual(one([0, 0, 2, .8], [[1, 12]]), one([0, 0, 12, .8]));
    // a pedal going down at the very moment of key-off is too late
    assert.deepStrictEqual(one([0, 0, 2, .8], [[2, 12]]), one([0, 0, 2, .8]));
    // a pedal lifting exactly at key-off: released at key-off
    assert.deepStrictEqual(one([0, 0, 2, .8], [[0, 2]]), one([0, 0, 2, .8]));
    // a pedal pressed after key-off catches nothing
    assert.deepStrictEqual(one([0, 0, 2, .8], [[3, 12]]), one([0, 0, 2, .8]));
});

test('the pedal is shared: the left hand\'s pedal holds the right hand', () =>
{
    const song = base({ patterns: [{ inst: 0, bars: 1, fixed: true, notes: [], pedals: [[0, 12]] }, { inst: 1, bars: 1, fixed: true, notes: [[0, 4, 2, .8]] }],
        sections: [{ bars: 1, chords: [0], patterns: [0, 1] }] });
    const r = soundingSamples(song);
    assert.ok(r.last > 12*r.step, 'held by the other hand\'s pedal');
    song.instruments[1].pedalGroup = 2;
    const apart = soundingSamples(song);
    assert.ok(apart.last < 3*apart.step + Math.round(.15*P.musicRate) + 64, 'another group is not held');
});

test('a restrike of the same pitch ends the earlier note there, even under the pedal', () =>
{
    // one note pedalled through the bar, struck again at step 8: the bake equals the second
    // strike alone plus the first damped at step 8
    const both = base({ patterns: [{ inst: 0, bars: 1, fixed: true, notes: [[0, 0, 2, .8], [8, 0, 2, .8]], pedals: [[0, 16]] }] });
    const first = base({ patterns: [{ inst: 0, bars: 1, fixed: true, notes: [[0, 0, 8, .8]], pedals: [[0, 8]] }] });
    const second = base({ patterns: [{ inst: 0, bars: 1, fixed: true, notes: [[8, 0, 2, .8]], pedals: [[0, 16]] }] });
    const raw = s => { s.master.drive = 0; const b = P.musicBake(s, { mono: true }); return b.samples[0].map(v => v/b.gain); };
    const a = raw(both), b = raw(first), c = raw(second);
    let worst = 0;
    for (let i = 0; i < a.length; ++i)
        worst = Math.max(worst, Math.abs(a[i] - (b[i] || 0) - (c[i] || 0)));
    assert.ok(worst < 1e-4, `differs by ${worst}`);
});

test('a held note crossing a pedal change keeps sounding while its key is down', () =>
{
    assert.deepStrictEqual(one([0, -7, 14, .8], [[0, 4], [6, 10]]), one([0, -7, 14, .8]));
    // and a pedal still down at key-off holds it on past
    assert.deepStrictEqual(one([0, -7, 6, .8], [[0, 4], [5, 10]]), one([0, -7, 10, .8]));
});

test('the pedal at the loop: a held tail past the end folds onto the loop like any ring', () =>
{
    const s = base({ patterns: [{ inst: 0, bars: 1, fixed: true, notes: [[12, 0, 2, .8]], pedals: [[12, 16]] }] });
    const b = P.musicBake(s, { mono: true }), x = b.samples[0];
    assert.strictEqual(x.length, b.layout.length);
    assert.ok(x.every(Number.isFinite));
    // the ring after the pedal lifts at the end lands back at the loop's start
    let start = 0;
    for (let i = 0; i < 2000; ++i) start = Math.max(start, Math.abs(x[i]));
    assert.ok(start > 1e-3, 'the tail folded to the top');
});

test('a revised song\'s preview is its whole bake up to the loop point, and shared renders change nothing', () =>
{
    for (const style of ['piano', 'synthwave'])
    {
        // a song that loops past its top (an intro), so the preview's window is the plain song,
        // not the loop region (which carries the folded tail of the ending)
        let song, seed = 31;
        do song = P.generate(style, {}, seeded(seed++)); while (P.songLayout(P.songValidate(song)).loopStart < 6.5*P.musicRate);
        // (overnight 6: intros are short now; the window stays 6 s of plain song: in the last 100 ms before the loop's
        // top a looping bake's glue is already settling to meet the loop's end, as it always did there)
        const renders = new Map;
        const whole = P.musicBake(song, { renders }), until = Math.min(whole.layout.loopStart || 6*P.musicRate, 6*P.musicRate);
        const preview = P.musicBake(song, { until, renders }), ratio = whole.gain/preview.gain;
        let worst = 0;
        for (let c = 0; c < 2; ++c)
            for (let i = 0; i < until; ++i)
                worst = Math.max(worst, Math.abs(preview.samples[c][i]*ratio - whole.samples[c][i]));
        assert.ok(worst < 1e-5, `${style} preview differs by ${worst}`);
        assert.deepStrictEqual(P.musicBake(song, { renders }).samples, P.musicBake(song).samples, style + ' shared renders');
    }
});

test('a short intro\'s preview is the whole bake too, but for the last 100 ms before the loop\'s top, where the glue settles to meet the loop\'s end', () =>
{
    let song, seed = 31;
    do song = P.generate('synthwave', {}, seeded(seed++)); while (!P.songLayout(P.songValidate(song)).loopStart || P.songLayout(P.songValidate(song)).loopStart > 6*P.musicRate);
    const whole = P.musicBake(song), until = whole.layout.loopStart, preview = P.musicBake(song, { until }), end = until - Math.round(.15*P.musicRate);
    let worst = 0;
    for (let c = 0; c < 2; ++c)
        for (let i = 0; i < end; ++i)
            worst = Math.max(worst, Math.abs(preview.samples[c][i] - whole.samples[c][i]));
    assert.ok(worst < 1e-5, `differs by ${worst}`);
});

// a tiny synthetic sample pack (tools/build-piano-pack.js packBytes), one zone of a sine at a
// given level: two of these with the same id differ only in their sound
function synthPack(level, rev = 1)
{
    const { packBytes } = require('../tools/build-piano-pack.js'), rate = 24000;
    const pcm = Int16Array.from({ length: rate }, (_, i) => Math.round(level*32767*Math.sin(2*Math.PI*220*i/rate)*Math.exp(-3*i/rate)));
    const layer = { pcm, gain: .3/level };
    return packBytes({ id: 'upright', rev, codec: 'pcm16', velMap: [0, 0, 0, 0], sampleRate: rate,
        zones: [{ root: 0, lo: -48, hi: 48, cents: 0, layers: [layer] }], source: { note: 'synthetic' } }).bytes;
}

test('the render cache never confuses a fallback, a pack and a revised pack under one id', () =>
{
    const Q = loadAll(['generate', 'musicBake', 'musicRegisterPack', 'musicRenderContext', 'musicPackRegistry']);
    const song = Q.generate('piano', {}, seeded(41)), renders = new Map;
    const fresh = () => Q.musicBake(song).samples;
    const dsp = fresh();
    assert.deepStrictEqual(Q.musicBake(song, { renders }).samples, dsp, 'fallback');
    // the pack arrives: the same shared Map must not hand back the fallback's renders
    Q.musicRegisterPack(synthPack(.5));
    const a = fresh();
    assert.notDeepStrictEqual(a, dsp);
    assert.deepStrictEqual(Q.musicBake(song, { renders }).samples, a, 'fallback then pack');
    // the same id and revision, other bytes (a rebuilt pack): a different hash, a different render
    Q.musicRegisterPack(synthPack(.25));
    const b = fresh();
    assert.deepStrictEqual(Q.musicBake(song, { renders }).samples, b, 'pack then rebuilt pack');
    // and a bake handed the old context keeps its voices, whatever is registered now
    Q.musicPackRegistry.clear();
    assert.deepStrictEqual(Q.musicBake(song, { renders }).samples, dsp, 'back to the fallback');
});

test('a bake keeps the render context it began with', () =>
{
    const Q = loadAll(['generate', 'musicBake', 'musicBakeSteps', 'musicRegisterPack', 'musicRenderContext']);
    const song = Q.generate('piano', {}, seeded(42)), expected = Q.musicBake(song).samples;
    const steps = Q.musicBakeSteps(song);
    steps.next(); // begun: its context is taken
    Q.musicRegisterPack(synthPack(.5)); // a pack arriving part way
    let r;
    while (!(r = steps.next()).done);
    assert.deepStrictEqual(r.value.samples, expected);
});

// THE LOOP AGAINST A CONTINUOUS REFERENCE (plan §3.2 B): a looped bake's loop region must be
// what a listener hears on a later pass of the song played continuously, its loop section
// repeated. The reference is the same song with the loop section written out `passes` times,
// baked with nothing folded (a preview the song's whole length), its last pass compared
// (raw, before the finish's gain). A silent intro puts the loop point past the top.
function loopCheck(mode, loopBars, size)
{
    const song = base({
        instruments: [{ type: 'piano', knobs: [.5, .4, .7], voiceRev: 2, pedalGroup: 1, reverb: 1, vol: 1 }],
        patterns: [{ inst: 0, bars: loopBars, fixed: true, notes: [[0, 0, 4, .8], [6, 4, 6, .7], [loopBars*16 - 4, 7, 4, .8]], pedals: [[0, loopBars*16]] }],
        sections: [{ bars: 1, chords: [0], patterns: [] }, { bars: loopBars, chords: [0], patterns: [0] }],
        order: [0, 1], loop: 1, master: { drive: 0, reverbSize: size, reverbDamp: .4, echoFeedback: 0, ...(mode ? { reverbMode: mode } : {}) } });
    const looped = P.musicBake(song), ls = looped.layout.loopStart, period = looped.layout.length - ls;
    const passes = Math.ceil(13*P.musicRate/period) + 2, ref = JSON.parse(JSON.stringify(song));
    ref.order = [0, ...Array(passes).fill(1)];
    const reference = P.musicBake(ref, { until: 1e12 }), at = ls + (passes - 1)*period;
    let worst = 0, peak = 0;
    for (let c = 0; c < 2; ++c)
        for (let i = 0; i < period; ++i)
        {
            const a = looped.samples[c][ls + i]/looped.gain, b = reference.samples[c][at + i]/reference.gain;
            worst = Math.max(worst, Math.abs(a - b));
            peak = Math.max(peak, Math.abs(b));
        }
    return worst/peak;
}

test('the loop is seamless against a continuous reference: both reverbs, long and 1-bar loops, max size', () =>
{
    // the declared residual tolerance: 1e-5 of the peak (-100 dB), for the plate at every size
    // and for both reverbs across the sizes the generator writes (up to .78)
    for (const mode of [undefined, 'plate'])
        for (const [bars, size] of [[4, .78], [1, .78], [2, .55], ...(mode ? [[4, 1], [1, 1]] : [])])
        {
            const residual = loopCheck(mode, bars, size);
            assert.ok(residual < 1e-5, `${mode || 'freeverb'} ${bars}-bar loop, size ${size}: residual ${residual.toExponential(2)}`);
        }
    // KNOWN, PRE-EXISTING: the first reverb at its largest size rings past the bake's tail, so
    // its seam carries a -77 dB residual (1.4e-4, measured at Checkpoint 1). First-revision songs
    // must render as before, so it stays; this pins it from growing.
    assert.ok(loopCheck(undefined, 4, 1) < 2e-4);
});

test('velocity tiers', () =>
{
    assert.deepStrictEqual([0, .29, .3, .49, .5, .69, .7, 1].map(P.musicVelBucket), [0, 0, 1, 1, 2, 2, 3, 3]);
});

test('a first-revision instrument never hears velocity or the render context', () =>
{
    for (const type of ['piano', 'slead', 'sbass', 'brass', 'spad', 'pluck', 'bell'])
    {
        const inst = { type, knobs: [.5, .5, .5] };
        assert.deepStrictEqual(P.instrumentRender(inst, 3, .4, 0), P.instrumentRender(inst, 3, .4, 3), type);
        assert.strictEqual(P.instrumentVoiceMode(inst, P.musicRenderContext()), 'legacy');
    }
});

test('a revised voice\'s velocity tier changes its timbre', () =>
{
    for (const type of ['piano', 'slead', 'sbass', 'brass', 'spad', 'pluck', 'bell'])
    {
        const inst = { type, knobs: [.5, .5, .5], voiceRev: 2 };
        assert.notDeepStrictEqual(P.instrumentRender(inst, 3, .4, 0), P.instrumentRender(inst, 3, .4, 3), type);
    }
});

// (overnight 9: an old song's sounds follow the style's tables of now (drier drums, new counter voices: the
// user approved old songs sounding different); its notes and its form rebuild exactly)
const notesOf = song => ({ patterns: song.patterns, sections: song.sections, order: song.order, bpm: song.bpm, key: song.key, scale: song.scale });
test('a Synthwave song drawn before writeRev 2 rebuilds its notes exactly', () =>
{
    // (new Synthwave songs are written anew: overnight 2; the revision rides in the draws, no
    // random draw spent, so a song drawn without it builds the song it always did)
    for (const seed of [11, 23])
    {
        const frozen = JSON.parse(fs.readFileSync(path.join(__dirname, `fixtures/baseline/synthwave-${seed}.json`), 'utf8'));
        assert.deepStrictEqual(notesOf(withoutEnding(P.repin(frozen, frozen.edit.pinned))), notesOf(frozen), `synthwave ${seed} (before Pass 3)`);
        const now = JSON.parse(JSON.stringify(P.generate('synthwave', {}, seeded(seed))));
        assert.strictEqual(now.edit.draws.writeRev, 3); // (overnight 6: planned songs; the two frozen ones still rebuild)
        assert.ok(now.instruments.every(i => i.type == 'none' || i.voiceRev == 2));
        // a song of Pass 3 before writeRev 2 (the old draws with the voice and mix revisions):
        // the notes of before Pass 3, with Pass 3's sound fields
        const draws = { ...frozen.edit.draws, voiceRev: 2, master: { ...frozen.edit.draws.master, mixRev: 2 } };
        const old = JSON.parse(JSON.stringify(P.repin({ ...frozen, edit: { ...frozen.edit, draws } }, frozen.edit.pinned)));
        assert.ok(old.instruments.every(i => i.type == 'none' || i.voiceRev == 2));
        assert.deepStrictEqual(notesOf(withoutEnding(stripRev(old))), notesOf(frozen), `synthwave ${seed} (Pass 3, before writeRev 2)`);
    }
});

test('a Piano song drawn before the lyrical writing rebuilds exactly as it was', () =>
{
    // (new Piano songs are written anew: Run B; an old song's choices still build the old song)
    for (const seed of [11, 23])
    {
        const frozen = JSON.parse(fs.readFileSync(path.join(__dirname, `fixtures/baseline/piano-${seed}.json`), 'utf8'));
        assert.deepStrictEqual(JSON.parse(JSON.stringify(P.repin(frozen, frozen.edit.pinned))), frozen, `piano ${seed}`);
    }
});

test('a song drawn before Pass 3 keeps its first voices through every verb', () =>
{
    for (const style of ['piano', 'synthwave'])
    {
        const old = JSON.parse(fs.readFileSync(path.join(__dirname, `fixtures/baseline/${style}-11.json`), 'utf8')), rng = seeded(3);
        const parts = Object.keys(old.edit.draws).length && (style == 'piano' ? ['melody', 'chords'] : ['drums', 'bass', 'melody', 'chords']);
        const songs = [P.mutate(old, rng), P.rearrange(old, rng), P.repin(old, { bpm: 100 }), P.setVolume(old, 1, .5), ...parts.map(p => P.reroll(old, p, rng))];
        style == 'synthwave' && songs.push(P.setEuclid(old, 'kick', [4, 16, 0]));
        for (const s of songs)
        {
            const text = JSON.stringify(s);
            assert.ok(!text.includes('voiceRev') && !text.includes('mixRev') && !text.includes('pedal'), style);
        }
    }
});

test('new Piano songs pedal every section, lifting at every bar, and the pedal survives validation and the verbs', () =>
{
    const song = P.generate('piano', {}, seeded(5)), rng = seeded(9);
    for (const s of [song, P.reroll(song, 'melody', rng), P.reroll(song, 'chords', rng), P.rearrange(song, rng), P.mutate(song, rng)])
    {
        const v = P.songValidate(s), bar = v.beatsPerBar*v.stepsPerBeat;
        for (const sec of v.sections)
        {
            const pedal = sec.patterns.map(([p]) => v.patterns[p]).find(p => p.pedals && !p.notes.length);
            assert.ok(pedal, 'a pedal in section ' + sec.name);
            // a lift at every bar line (the chord changes there): no interval crosses one
            assert.ok(pedal.pedals.every(([a, z]) => Math.floor(a/bar) == Math.floor((z - 1)/bar)));
        }
        assert.deepStrictEqual(v.patterns.map(p => p.pedals), s.patterns.map(p => p.pedals));
        assert.ok(v.instruments.every(i => i.voiceRev == 2 && i.pedalGroup == 1));
    }
});

test('the pedal never holds a melody note into a step of the melody', () =>
{
    // over 20 songs: no right-hand note held only by the pedal when the next right-hand note,
    // a second away, starts
    for (let seed = 50; seed < 70; ++seed)
    {
        const v = P.songValidate(P.generate('piano', {}, seeded(seed))), l = P.songLayout(v), right = l.notes.filter(n => n.inst == 1);
        const ped = l.pedals[1] || [];
        for (let k = 1; k < right.length; ++k)
        {
            const a = right[k - 1], b = right[k], off = a.time + a.length;
            if (off > b.time || Math.abs(b.pitch - a.pitch) == 0 || Math.abs(b.pitch - a.pitch) > 2)
                continue;
            const held = ped.find(([s, e]) => s < off && off < e);
            // (within the timing variation: a note may be struck up to vary.time x 20 ms early)
            assert.ok(!held || held[1] <= b.time + v.instruments[1].vary.time*.02*P.musicRate + 1, `seed ${seed}: ${a.pitch} held into ${b.pitch}`);
        }
    }
});

// RUBATO (section.timeMap, overnight 2): each phrase warped, its ends fixed
test('a time map validates, clamps and drops as its contract says', () =>
{
    const v = t => P.songValidate(base({ sections: [{ bars: 4, chords: [0], patterns: [0], timeMap: t }] })).sections[0].timeMap;
    assert.deepStrictEqual(v({ phrase: 2, amount: .08 }), { phrase: 2, amount: .08 });
    assert.deepStrictEqual(v({ amount: 9 }), { phrase: 4, amount: .15 });
    assert.strictEqual(v({ phrase: 2, amount: 0 }), undefined);
    assert.strictEqual(v('slow'), undefined);
    assert.strictEqual(v(undefined), undefined);
});

test('rubato moves time inside a phrase only: bar lines between phrases, sections and the loop keep their samples', () =>
{
    // a note on every beat of 8 bars, held a beat, under a pedal down for the whole of each bar
    const notes = [...Array(32).keys()].map(k => [k*4, 0, 4, .5]);
    const pedals = [...Array(8).keys()].map(b => [b*16, b*16 + 16]);
    const song = m => base({ patterns: [{ inst: 0, bars: 8, fixed: true, notes, pedals }],
        instruments: [{ type: 'piano', knobs: [.5, .4, .7], voiceRev: 2, pedalGroup: 1, vary: { time: 0 } }],
        sections: [{ bars: 8, chords: [0], patterns: [0], timeMap: m }, { bars: 8, chords: [0], patterns: [0] }], order: [0, 1], loop: 0 });
    const plain = P.songLayout(P.songValidate(song())), warped = P.songLayout(P.songValidate(song({ phrase: 4, amount: .1 })));
    assert.deepStrictEqual(warped.sections, plain.sections);
    assert.strictEqual(warped.length, plain.length);
    const at = (l, step) => l.notes.find(n => n.step == step);
    for (const step of [0, 64, 128, 192])  // each phrase's first beat, and the next section's
        assert.strictEqual(at(warped, step).time, at(plain, step).time, `step ${step}`);
    // inside a phrase: ahead of the beat in its middle, onsets in order, the last beat broadened
    assert.ok(at(warped, 32).time < at(plain, 32).time);
    const first = warped.notes.filter(n => n.step < 64).map(n => n.time);
    assert.ok(first.every((t, k) => !k || t > first[k - 1]));
    assert.ok(at(warped, 60).length > at(plain, 60).length && at(warped, 0).length < at(plain, 0).length);
    // the second section has no map: as before
    assert.deepStrictEqual(warped.notes.filter(n => n.step >= 128), plain.notes.filter(n => n.step >= 128));
    // a note's end and its pedal pass through one map: every note held a beat still ends inside its bar's pedal
    const pedal = warped.pedals[1];
    for (const n of warped.notes.filter(n => n.step < 128))
    {
        const p = pedal.find(([a, b]) => a <= n.time && n.time < b);
        assert.ok(p && n.time + n.length <= p[1], `step ${n.step}`);
    }
});

test('a layout maps samples back to steps through its time map (stepAt), and straight time is samples over stepSamples', () =>
{
    const notes = [...Array(16).keys()].map(k => [k*4, 0, 4, .5]);
    const song = m => base({ instruments: [{ type: 'piano', knobs: [.5, .4, .7], vary: { time: 0 } }],
        patterns: [{ inst: 0, bars: 4, fixed: true, notes }], sections: [{ bars: 4, chords: [0], patterns: [0], timeMap: m }, { bars: 4, chords: [0], patterns: [0] }], order: [0, 1] });
    for (const m of [undefined, { phrase: 4, amount: .12 }, { phrase: 1, amount: .05 }])
    {
        const l = P.songLayout(P.songValidate(song(m)));
        for (const n of l.notes)
            assert.ok(Math.abs(l.stepAt(n.time) - n.step) < .01, `${JSON.stringify(m)} step ${n.step}: ${l.stepAt(n.time)}`);
        m || assert.strictEqual(l.stepAt(12345), 12345/l.stepSamples);
    }
});
