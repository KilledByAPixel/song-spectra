'use strict';
// Overnight 11, W8: the final review's findings on the band arranger (.superpowers/overnight-11/w8-review.json), each
// reproduced here before its fix. Seeds 1001-1040, as the review measured them.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'arrangeLast']);

const SEEDS = [...Array(40).keys()].map(k => 1001 + k);
// a song and its arranger's plan, by section position (the plan is the order's, the ending last)
const made = (style, seed) => { const song = P.generate(style, {}, seeded(seed)); return { song, plan: P.arrangeLast() }; };
// notes of these instruments in a section, in bars [from, to)
const notesIn = (song, s, insts, from = 0, to = s.bars) =>
{
    const bs = (song.beatsPerBar || 4)*(song.stepsPerBeat || 4);
    return s.patterns.filter(([p]) => insts.includes(song.patterns[p].inst)).flatMap(([p]) => song.patterns[p].notes).filter(n => n[0] >= from*bs && n[0] < to*bs);
};

// #7: a long peak (16 bars or more, not the last) that gains its second voice half way hands the counter over to it
// there; the featured extra then deleted one of the two, so half the peak had neither
test('a long non-final peak that hands the counter over keeps both, one after the other (dnb 1001, house 1002, jazzhop 1002), and neither half is without an extra line where the other has one', () =>
{
    for (const [style, seed, at] of [['dnb', 1001, 3], ['house', 1002, 3], ['jazzhop', 1002, 2]])
    {
        const { plan } = made(style, seed), s = plan[at];
        assert.ok(s.peak && !s.finale && s.bars >= 16, `${style} ${seed}: section ${at} is a long peak`);
        assert.deepStrictEqual([s.layers.counter, s.layers.second], [[0, 8], [8, s.bars]], `${style} ${seed} ${at}`);
    }
    const bad = [];
    for (const style of ['dnb', 'house', 'jazzhop', 'synthwave', 'lofi'])
        for (const seed of SEEDS)
        {
            const { song, plan } = made(style, seed);
            song.order.forEach((k, pos) =>
            {
                const s = song.sections[k], t = plan[pos];
                if (!t || !t.peak || t.finale || t.bars < 16)
                    return;
                const half = t.bars >> 1, first = notesIn(song, s, [7, 9], 0, half).length, second = notesIn(song, s, [7, 9], half).length;
                first && !second && bad.push(`${style} ${seed} ${s.name} ${pos}: none from bar ${half}`);
                second && !first && bad.push(`${style} ${seed} ${s.name} ${pos}: none before bar ${half}`);
            });
        }
    assert.deepStrictEqual(bad, []);
});

// #1: the featured extra alternated, so the last chorus or drop, after a peak that featured the counter, featured the
// second voice: a slow line where the chorus before had an arpeggio (chiptune 1016: counter 152 notes, then second 36).
// The last peak features the counter; its extra lines play no fewer notes a bar than 60% of any peak's before it
test('the last peak features the counter where only one extra fits, and its extra lines are never much thinner than an earlier peak\'s (chiptune 1016)', () =>
{
    {
        const { song, plan } = made('chiptune', 1016), fin = plan.findIndex(s => s.finale);
        assert.strictEqual(plan[fin].featured, 'counter');
        assert.ok(notesIn(song, song.sections[fin], [7]).length >= 100, 'chiptune 1016: the last chorus\'s counter');
    }
    const bad = [];
    for (const style of ['chiptune', 'lofi', 'synthwave', 'house', 'dnb', 'jazzhop'])
        for (const seed of SEEDS)
        {
            const { song, plan } = made(style, seed), peaks = plan.map((t, i) => ({ t, s: song.sections[i] })).filter(x => x.t.peak);
            const fin = peaks.find(x => x.t.finale);
            if (!fin)
                continue;
            fin.t.chose && fin.t.featured != 'counter' && bad.push(`${style} ${seed}: the last peak features the ${fin.t.featured}`);
            const extra = x => notesIn(song, x.s, [7, 9]).length/x.s.bars;
            ['chiptune', 'lofi'].includes(style) && peaks.filter(x => x != fin).forEach(x => extra(fin) < .6*extra(x) &&
                bad.push(`${style} ${seed}: the last peak's extra lines ${extra(fin).toFixed(1)} a bar, an earlier peak's ${extra(x).toFixed(1)}`));
        }
    assert.deepStrictEqual(bad, []);
});

// #5: the second voice sang 1 to 1.5 octaves higher in the last chorus or drop than anywhere else (lofi 1030: median 15
// against 6; jazzhop 1002: 6 against -3), new harsh tops in Lo-fi and DnB. In the last peak it keeps its own register:
// its median no more than a fourth over its median elsewhere in the song
const median = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
test('the second voice keeps its register in the last peak: its median within a fourth of its median elsewhere (lofi, dnb, house, jazzhop)', () =>
{
    const bad = [];
    for (const style of ['lofi', 'dnb', 'house', 'jazzhop'])
        for (const seed of SEEDS)
        {
            const { song, plan } = made(style, seed), fin = plan.findIndex(s => s.finale);
            if (fin < 0)
                continue;
            const pitches = i => notesIn(song, song.sections[i], [9]).map(n => n[1]);
            const last = pitches(fin), rest = plan.flatMap((s, i) => i == fin || !song.sections[i] ? [] : pitches(i));
            last.length && rest.length && median(last) > median(rest) + 5 && bad.push(`${style} ${seed}: ${median(last)} in the last peak, ${median(rest)} elsewhere`);
        }
    assert.deepStrictEqual(bad, []);
});

// #2: a return's chords took the comp's sibling rhythm, and off-beat stabs' sibling was comp2 (0, 6, 13): a deep-house
// verse or build whose chords were off-beat stabs came back with 3 hits a bar, one on the downbeat with the kick (house
// 1004 verse at bar 13; 11 of 20 such returns). Its sibling keeps the off-beats and adds one (stabs2: 2, 6, 8, 10, 14)
const PL = loadAll(['generate', 'songValidate', 'songLayout', 'arrangeLast']);
test('house: a return of a section whose chords were off-beat stabs keeps them, at least as many a bar (house 1004)', () =>
{
    const bad = [];
    let pairs = 0;
    for (const seed of SEEDS)
    {
        const song = PL.generate('house', {}, seeded(seed)), trace = PL.arrangeLast(), l = PL.songLayout(PL.songValidate(song)), ss = l.stepSamples, first = {};
        l.sections.forEach(s =>
        {
            const t = trace[s.section];
            if (!t || t.kind == 'ending')
                return;
            const from = Math.round(s.start/ss), on = [...new Set(l.notes.filter(n => n.inst == 6 && n.time >= s.start && n.time < s.end).map(n => Math.round(n.time/ss) - from))];
            if (!on.length)
                return;
            const bs = (song.beatsPerBar || 4)*(song.stepsPerBeat || 4), off = on.filter(x => x % 4 == 2).length/on.length, perBar = on.length/new Set(on.map(x => Math.floor(x/bs))).size; // (a bar its chords play in: a later verse's may come in half way)
            if (!first[t.kind])
                return void (first[t.kind] = { off, perBar });
            if (first[t.kind].off < .75)
                return;
            ++pairs;
            (off < .5 || perBar < first[t.kind].perBar - .25) && bad.push(`${seed} ${t.kind} ${s.section}: off-beat share ${first[t.kind].off.toFixed(2)} -> ${off.toFixed(2)}, ${first[t.kind].perBar.toFixed(1)} -> ${perBar.toFixed(1)} a bar`);
        });
    }
    assert.ok(pairs >= 10, `${pairs} returns`);
    assert.deepStrictEqual(bad, []);
});

// #3: a key-lifted last peak ends on home's dominant, for the way back round the loop; its bass walked toward the form's
// first section after the intro, but the loop comes round to the section after the first chorus where the form opens on
// one (chiptune 26: A E A ... G#, then the verse on D, a tritone). Its last bass note leads to the loop's first: a step,
// or the pivot's own fourth or fifth
test('a key-lifted song\'s last bass note before the loop comes round leads to the loop\'s first bass note (chiptune 26, 76, 119)', () =>
{
    const bad = [];
    let lifted = 0;
    for (const style of ['chiptune', 'dnb', 'synthwave', 'house'])
        for (let seed = 1; seed <= 120; ++seed)
        {
            const s = PL.generate(style, {}, seeded(seed));
            if (!s.sections.some(x => x.key))
                continue;
            const v = PL.songValidate(JSON.parse(JSON.stringify(s))), bass = PL.songLayout(v).notes.filter(x => x.inst == 4), fin = v.order.findIndex(k => v.sections[k].key);
            const last = bass.filter(x => x.position == fin).sort((a, b) => a.time - b.time).pop(), next = bass.filter(x => x.position == v.loop).sort((a, b) => a.time - b.time)[0];
            if (!last || !next)
                continue;
            ++lifted;
            const step = ((next.pitch - last.pitch)%12 + 12)%12;
            [0, 1, 2, 5, 7, 10, 11].includes(step) || bad.push(`${style} ${seed}: ${last.pitch} then ${next.pitch}`);
        }
    assert.ok(lifted >= 40, `${lifted} lifted songs`);
    assert.deepStrictEqual(bad, []);
});

// #4 (fixed before this pass, 0a79e1f: the ending after a key lift is in the home key): a semitone lift's pivot, home's V,
// sat a tritone from the lifted tonic the ending stayed in (house 1: E7 into Bb). The pivot sounds home's V, and the
// ending after it, in the home key, opens no tritone from it and closes on home's I
const T = loadAll(['generate', 'arrangeLast']);
test('after a key lift (a semitone too) the pivot is home\'s V, and the ending, in the home key, opens no tritone from it and closes on I', () =>
{
    const bad = [], mod = x => (x%12 + 12)%12;
    let semitone = 0;
    for (const style of ['chiptune', 'dnb', 'synthwave', 'house'])
        for (let seed = 1; seed <= 120; ++seed)
        {
            const s = T.generate(style, {}, seeded(seed)), plan = T.arrangeLast(), li = s.order.findIndex(k => s.sections[k].key);
            if (li < 0)
                continue;
            const lift = s.sections[s.order[li]].key, ev = plan[li].events, pivot = mod(ev[ev.length - 1].chord.root + lift), end = plan[plan.length - 1].events;
            const ending = s.sections[s.order[s.order.length - 1]], first = mod(end[0].chord.root), last = mod(end[end.length - 1].chord.root);
            lift == 1 && ++semitone;
            (pivot != 7 || ending.key || mod(first - pivot) == 6 || last != 0) && bad.push(`${style} ${seed} +${lift}: pivot ${pivot}, ending key ${ending.key || 0} from ${first} to ${last}`);
        }
    assert.ok(semitone >= 15, `${semitone} semitone lifts`);
    assert.deepStrictEqual(bad, []);
});

// #6: House #2 gave the drop a moving counter (54-120 notes a peak where it had about 20) at the same level, so in the drops
// it sounded as loud as the lead (counter against lead, tools/balance.js's measure: -5.5 dB before, 0.0 after), out of
// line with every other style (-4.7 to -5.5). Solo counter and lead over the peak sections, seeds 1001-1006
const fs = require('fs'), path = require('path'), B = require('../tools/balance.js');
const PB = loadAll(['generate', 'songValidate', 'songLayout', 'musicBake', 'musicRegisterPack']);
for (const f of fs.readdirSync(path.join(__dirname, '../packs')).filter(f => f.endsWith('.mgpk')))
    PB.musicRegisterPack(fs.readFileSync(path.join(__dirname, '../packs', f)));
const peakLevel = (v, l, k) =>
{
    const peaks = v.sections.map((s, i) => /chorus|drop/.test(s.name) ? i : -1).filter(i => i >= 0), windows = l.sections.filter(s => peaks.includes(s.section)).map(s => [s.start, s.end]);
    const roomK = v.instruments.findIndex(i => i.reverb && i.vol), matters = (x, j) => j == roomK || /kick/.test(x.type) || x.chokeGroup || x.pedalGroup;
    const one = { ...v, instruments: v.instruments.map((x, j) => j == k || !x.vol ? x : { ...x, vol: matters(x, j) ? x.vol*1e-9 : 0, chorus: 0 }),
        master: { ...v.master, drive: 0, mixRev: 3, loudness: -12, wobble: 0, glue: 0, dusty: 0 } };
    const solo = PB.musicBake(one, { ending: true }), g = 10**(12/20)/solo.gain, ch = solo.samples.map(c => B.kWeight(c.map(x => x*g)));
    const pieces = windows.map(([a, b]) => [a, Math.min(b, ch[0].length)]).filter(([a, b]) => b > a);
    return B.balanceLoudness(ch.map(c => { const y = new Float64Array(pieces.reduce((s, [a, b]) => s + b - a, 0)); let at = 0; for (const [a, b] of pieces) y.set(c.subarray(a, b), at), at += b - a; return y; }));
};
test('house: the drop counter sits under the lead as the other styles\' do (median -4 to -7 dB, seeds 1001-1006)', () =>
{
    const d = [1001, 1002, 1003, 1004, 1005, 1006].map(seed => { const v = PB.songValidate(PB.generate('house', {}, seeded(seed))), l = PB.songLayout(v); return peakLevel(v, l, 7) - peakLevel(v, l, 5); });
    const m = median(d);
    assert.ok(m <= -4 && m >= -7, `counter against lead ${m.toFixed(1)} dB (${d.map(x => x.toFixed(1)).join(' ')})`);
});

// Lineup (overnight3's rule, broken by #1): where the second voice had played nowhere before the last peak, its entrance
// there was the song's one part in late, and the counter's leaving before it the song's one part out early; featuring the
// counter in the last peak cut the second voice, so every part played from the first bar (synthwave 69, 88, 123; chiptune 9,
// 140, 188, 206, 253, 291; house 144) or to the ending (lofi 3, 12, 25, 37, 63, 78, 98, 188, 215). Overnight3's own run,
// its 300 songs from the same seed in the same order, in the styles that broke: no absolute seeds, so a change to how many
// draws a song takes moves the songs, not the test
const lateEarly = song =>
{
    const l = PB.songLayout(song), bar = l.barSteps*l.stepSamples;
    const endAt = song.loopEnd < song.order.length ? l.sections[song.loopEnd].start - Math.round(.025*44100) : l.length, first = Math.min(...l.notes.map(n => n.time));
    let late = 0, early = 0;
    for (let i = 0; i < song.instruments.length; ++i)
    {
        const mine = l.notes.filter(n => n.inst == i && n.time < endAt);
        mine.length && mine[0].time - first >= bar && ++late;
        mine.length && endAt - mine[mine.length - 1].time >= 2*bar && ++early;
    }
    return { late, early };
};
test('every song still brings a part in late and takes one out early where the last peak features the counter (overnight3\'s run: synthwave, chiptune, lofi, house)', () =>
{
    const bad = [];
    for (const style of ['synthwave', 'chiptune', 'lofi', 'house'])
    {
        const rng = seeded(style.length*307);
        for (let k = 0; k < 300; ++k)
        {
            const song = PB.songValidate(PB.generate(style, {}, rng)), { late, early } = lateEarly(song);
            (late && early) || bad.push(`${style} ${k}: ${late} in late, ${early} out early`);
        }
    }
    assert.deepStrictEqual(bad, []);
});

// Lineup review: the fix that brought a held second voice (synthwave's strings, house's and dnb's pad) into the last peak for
// its first quarter, the counter after it, cut the drop's counter for 2 to 4 bars (dnb 1005: 117 notes, then 87) for a
// cameo of held tones in the chords' own sound. Where the last peak features the counter, or takes turns, the counter plays
// from its first bar
test('the last peak\'s counter plays from its first bar wherever it is featured (band styles, seeds 1001-1040)', () =>
{
    const bad = [];
    for (const style of ['synthwave', 'chiptune', 'lofi', 'dnb', 'house', 'jazzhop'])
        for (const seed of SEEDS)
        {
            const { song, plan } = made(style, seed), fin = plan.findIndex(s => s.finale), t = plan[fin];
            if (fin < 0 || !['counter', 'both'].includes(t.featured) || !t.layers.counter)
                continue;
            t.layers.counter[0] == 0 && notesIn(song, song.sections[song.order[fin]], [7], 0, 1).length ||
                bad.push(`${style} ${seed}: the last peak's counter from bar ${t.layers.counter[0]}`);
        }
    assert.deepStrictEqual(bad, []);
});
