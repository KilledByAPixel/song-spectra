'use strict';

// Every style, held to the same bar: whole songs, in their scale, several parts playing,
// clean audio, the verbs working and pinned settings kept.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const { generate, reroll, rearrange, mutate, randomizeInstrument, musicStyles, musicScales, songValidate, songLayout, musicBake, instrumentInfo, arrangeLast, instrumentType } =
    loadAll(['generate', 'reroll', 'rearrange', 'mutate', 'randomizeInstrument', 'musicStyles', 'musicScales', 'songValidate', 'songLayout', 'musicBake', 'instrumentInfo', 'arrangeLast', 'instrumentType']);
const harmonySemitone = (scale, d) => scale[(d%scale.length + scale.length)%scale.length] + 12*Math.floor(d/scale.length); // (a scale degree, as semitones)

const band = ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'house', 'jazzhop'];
const shape = s => ({ patterns: s.patterns.map(p => p.notes.length), sections: s.sections.map(x => [x.bars, x.patterns.length]), order: s.order });
const played = (song, insts) => JSON.stringify(songLayout(songValidate(song)).notes.filter(n => insts.includes(n.inst)).map(n => [n.time, n.pitch]));

test('every style is offered', () =>
{
    for (const key of ['techno', 'piano', ...band])
        assert.ok(musicStyles[key] && musicStyles[key].name, key);
});

// overnight 9: the real genres, and nothing of the orchestral styles left (overnight 10: Deep house and Jazz-hop)
test('the nine genres, no more: no Adventure, no Action, no orchestral samples', () =>
{
    assert.deepStrictEqual(Object.keys(musicStyles).sort(), ['ambient', 'chiptune', 'dnb', 'house', 'jazzhop', 'lofi', 'piano', 'synthwave', 'techno']);
    for (const type of ['orchstrings', 'horn', 'timpani'])
        assert.strictEqual(instrumentType(type), undefined, type);
    for (const key of Object.keys(musicStyles))
        for (let seed = 1; seed <= 12; ++seed)
            for (const inst of generate(key, {}, seeded(seed)).instruments)
                assert.ok(!['orchstrings', 'horn', 'timpani'].includes(inst.type), key + ' ' + seed + ' ' + inst.type);
});

for (const key of band)
{
    test(`${key}: three hundred songs, whole, in the scale, several parts`, () =>
    {
        const rng = seeded(key.length*7), seen = new Set;
        for (let k = 0; k < 300; ++k)
        {
            const song = generate(key, {}, rng), valid = songValidate(song);
            assert.deepStrictEqual(shape(valid), shape(song), `${key} ${k} lost something in validation`);
            assert.deepStrictEqual(JSON.parse(JSON.stringify(song)), song, 'plain JSON');
            const l = songLayout(valid), insts = new Set(l.notes.map(n => n.inst));
            assert.ok(insts.size >= 3, `${key} ${k} plays only ${insts.size} instruments`);
            assert.ok(l.notes.every(n => valid.instruments[n.inst].type != 'none'), 'a silent slot has notes');
            // (overnight 6: in its section's scale and key, or a tone of the chord written for its moment:
            // richer chords and key lifts. An ending is in the home scale, or its own chords' tones.)
            const trace = arrangeLast(), bar = valid.beatsPerBar*valid.stepsPerBeat, mod = x => ((x % 12) + 12) % 12;
            valid.sections.forEach((s, si) => s.patterns.forEach(([p, from]) =>
            {
                const pat = valid.patterns[p], inst = valid.instruments[pat.inst];
                if (instrumentInfo(inst).drum || !pat.fixed)
                    return;
                // (run 17: a walking bass or a tune may lean on a short note a half step from the next: a chromatic approach)
                const pitch = n => harmonySemitone(valid.scale, n[1]) + (n[4] || 0), approach = (n, i) =>
                {
                    // (the last short note of a phrase leads out of it, to whatever section comes)
                    const next = pat.notes[i + 1];
                    return n[2] <= 2 && (next ? next[0] - n[0] <= 4 && Math.abs(mod(pitch(next) - pitch(n) + 6) - 6) == 1 : n[0] >= pat.bars*bar - 4);
                };
                // (overnight 18: or a short note says the next chord's tone just before it comes, an anticipation; or a tune's own sixteenth, a blue note)
                for (const [i, [step, degree, len, , acc]] of pat.notes.entries())
                    if (acc && !([4, 5].includes(pat.inst) && approach(pat.notes[i], i)))
                    {
                        const pc = mod(harmonySemitone(valid.scale, degree) + acc), at = from*bar + step, soon = trace[si] && (trace[si].events || []).find(e => e.at > at && e.at <= at + 2);
                        const events = trace[si] && trace[si].events, chord = events && events.filter(e => e.at <= at).pop().chord;
                        assert.ok(chord ? chord.tones.includes(pc) || (chord.pad || []).includes(pc) || len <= 2 && soon && soon.chord.tones.includes(pc) || len == 1 && pat.inst == 5 : s.name == 'ending', `${key} ${k}: ${s.name} step ${at}: ${pc} is no tone of its chord`);
                    }
            }));
            assert.ok(l.notes.every(n => Number.isFinite(n.pitch)), 'pitches');
            assert.ok(l.length/44100 > 20 && l.length/44100 < 300, `${key} ${k} lasts ${l.length/44100} s`);
            seen.add(JSON.stringify(song.patterns));
        }
        assert.ok(seen.size > 290, `${key}: only ${seen.size} different songs in 300`);
    });

    test(`${key}: bakes clean`, () =>
    {
        const rng = seeded(key.length*11);
        for (let k = 0; k < 3; ++k)
        {
            const { samples: [left, right] } = musicBake(generate(key, {}, rng));
            let peak = 0, energy = 0;
            for (let i = 0; i < left.length; ++i)
            {
                peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
                energy += left[i]*left[i];
            }
            assert.ok(left.every(isFinite) && right.every(isFinite), 'finite');
            assert.ok(peak <= 1 && peak > .2, `${key} peaks at ${peak}`);
            assert.ok(Math.sqrt(energy/left.length) > .05, `${key} is nearly silent`);
        }
    });

    test(`${key}: a reroll changes its part only, and pins hold`, () =>
    {
        const rng = seeded(key.length*13), parts = { drums: [0, 1, 2, 3], bass: [4], melody: [5, 7] };
        for (let k = 0; k < 20; ++k)
        {
            const song = generate(key, { bpm: 90, key: 2, scale: 'dorian' }, rng);
            for (const part of Object.keys(parts))
            {
                const next = reroll(song, part, rng);
                // (a bass that follows the kick moves with new drums, on purpose)
                for (const other of Object.keys(parts).filter(p => p != part && !(part == 'drums' && p == 'bass') /* (overnight 7: the bass locks to the kick: approved with the plan) */))
                    assert.strictEqual(played(next, parts[other]), played(song, parts[other]), `${key}: rerolling ${part} changed ${other}`);
                assert.deepStrictEqual([next.bpm, next.key, next.scale], [90, 2, musicScales.dorian]);
            }
            for (const verb of [s => reroll(s, 'chords', rng), s => rearrange(s, rng), s => mutate(s, rng), s => randomizeInstrument(s, 5, rng)])
                assert.deepStrictEqual(verb(song).bpm, 90);
        }
    });

    test(`${key}: at the slowest tempo a song still fits whole`, () =>
    {
        const rng = seeded(key.length*17);
        for (let k = 0; k < 50; ++k)
        {
            const song = generate(key, { bpm: 40 }, rng);
            assert.deepStrictEqual(shape(songValidate(song)), shape(song));
        }
    });
}

test('arrangements build: later, busier sections play more parts than the intro', () =>
{
    const rng = seeded(99);
    let more = 0, total = 0;
    for (const key of band)
        for (let k = 0; k < 20; ++k)
        {
            const song = generate(key, {}, rng), peakSection = song.sections.reduce((a, b) => b.patterns.length > a.patterns.length ? b : a);
            ++total;
            peakSection.patterns.length > song.sections[0].patterns.length && ++more;
        }
    assert.ok(more > .8*total, `${more} of ${total}`);
});

const { setEuclid, setVolume, blockEuclid, blockOnsets } = loadAll(['setEuclid', 'setVolume', 'blockEuclid', 'blockOnsets']);
// the steps a row plays in the first bar of the song's busiest section
const rowSteps = (song, inst) =>
{
    const valid = songValidate(song), l = songLayout(valid);
    const busiest = l.sections.reduce((a, b) => valid.sections[b.section].patterns.length > valid.sections[a.section].patterns.length ? b : a);
    // (the bar of its first four where the row plays most: a staged arrangement may bring a row in later, and thin it
    // every other bar; overnight 10: the voice cap changed which section is busiest)
    const s0 = Math.round(busiest.start/l.stepSamples), s1 = Math.round(busiest.end/l.stepSamples);
    const first = l.notes.find(n => n.inst == inst && n.step >= s0 && n.step < s1), from = first ? s0 + Math.floor((first.step - s0)/l.barSteps)*l.barSteps : s0;
    const count = b => l.notes.filter(n => n.inst == inst && n.step >= b && n.step < b + l.barSteps).length;
    const start = [0, 1, 2, 3].map(k => from + k*l.barSteps).filter(b => b < s1).reduce((a, b) => count(b) > count(a) ? b : a);
    return l.notes.filter(n => n.inst == inst && n.step >= start && n.step < start + l.barSteps).map(n => n.step - start);
};

test('a Euclid dial sets a drum row, for a band style and for techno, and lets it go', () =>
{
    const rng = seeded(5);
    for (const [key, inst] of [['synthwave', 2], ['dnb', 2], ['techno', 2]])
    {
        const song = generate(key, {}, rng), dialed = setEuclid(song, 'hat', [5, 16, 2]);
        assert.deepStrictEqual(rowSteps(dialed, inst), blockOnsets(blockEuclid(5, 16, 2)), key);
        assert.deepStrictEqual(reroll(dialed, 'melody', rng).edit.draws.euclid.hat, [5, 16, 2], key + ' keeps it');
        assert.deepStrictEqual(rowSteps(setEuclid(dialed, 'hat', null), inst), rowSteps(song, inst), key + ' lets it go');
    }
    assert.throws(() => setEuclid(generate('piano', {}, rng), 'hat', [3, 8, 0]), /no Euclid dial/);
});

test('a Euclid dial over other steps is laid across the bar', () =>
{
    const song = setEuclid(generate('synthwave', {}, seeded(6)), 'kick', [3, 8, 0]);
    assert.deepStrictEqual(rowSteps(song, 0), [0, 6, 12]);
});

test('a volume is kept through rerolls, and can be given back', () =>
{
    const rng = seeded(7);
    for (const key of ['techno', 'lofi', 'piano'])
    {
        // (Piano's tune: slot 5 on the blueprint engine)
        const slot = key == 'piano' ? 5 : 1, song = setVolume(generate(key, {}, rng), slot, .3);
        assert.strictEqual(song.instruments[slot].vol, .3, key);
        assert.strictEqual(reroll(song, 'melody', rng).instruments[slot].vol, .3, key);
        assert.notStrictEqual(setVolume(song, slot, null).edit.draws.vols[slot], .3);
        assert.strictEqual(setVolume(song, slot, 9).instruments[slot].vol, 2);
    }
});

test('choices from a file that are not sensible cannot break the generator', () =>
{
    for (const key of ['synthwave', 'techno'])
    {
        const song = generate(key, {}, seeded(8));
        song.edit.draws.euclid = { kick: 5, hat: [3, 1e9, 0], snare: 'x', bass: [NaN, -4, 1e12] };
        song.edit.draws.vols = { 1: 'loud', 2: 1e9, 3: null };
        const { ms, result: next } = require('./clock.js').bestTime(2000, () => reroll(song, 'melody', seeded(9)));
        assert.ok(ms < 2000, 'quick: ' + ms.toFixed(0) + ' ms');
        assert.ok(next.instruments[2].type == 'none' || next.instruments[2].vol == 2, key + ' volume clamped');
        assert.doesNotThrow(() => songLayout(songValidate(next)));
    }
});
