'use strict';
// Overnight 11, Task 4 (Chiptune #2): the chords part played
// one figure, straight eighths, in every section of every song. Its rhythm now changes between sections:
// a per-song menu (styles.js chiptune chords.figures), drawn from the chords' own seed.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const G = loadAll(['generate', 'reroll', 'songValidate', 'songLayout', 'arrangeLast']);

// each body section's chord figure: the onsets of its most common bar (a stray bar does not count)
const figures = (seed, make = () => G.generate('chiptune', {}, seeded(seed))) =>
{
    const raw = make(), plan = G.arrangeLast();
    const v = G.songValidate(JSON.parse(JSON.stringify(raw))), L = G.songLayout(v), bar = v.beatsPerBar*v.stepsPerBeat, out = [];
    let start = 0;
    v.order.forEach((k, at) =>
    {
        const s = v.sections[k], kind = plan[at] ? plan[at].kind : s.name, on = L.notes.filter(x => x.position == at && x.inst == 6);
        if (on.length && !['intro', 'outro', 'ending'].includes(kind))
        {
            const count = new Map;
            for (let b = 0; b < s.bars; ++b)
            {
                const word = [...new Set(on.filter(x => x.step >= start + b*bar && x.step < start + (b + 1)*bar).map(x => x.step - start - b*bar))].sort((p, q) => p - q).join(',');
                word && count.set(word, (count.get(word) || 0) + 1);
            }
            count.size && out.push({ kind, figure: [...count].sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1))[0][0] });
        }
        start += s.bars*bar;
    });
    return out;
};
const seeds = [...Array(40).keys()].map(k => 1001 + k), songs = seeds.map(seed => figures(seed));

test('chiptune: the chords play two figures or more across their sections in 36 of 40 songs', () =>
{
    const one = seeds.filter((seed, k) => new Set(songs[k].map(x => x.figure)).size < 2);
    assert.ok(one.length <= 4, `one figure in every section: ${one.length} songs (${one.join(' ')})`);
    const mean = songs.reduce((n, s) => n + new Set(s.map(x => x.figure)).size, 0)/songs.length;
    assert.ok(mean >= 2, `mean figures a song ${mean.toFixed(2)}`);
});

test('chiptune: a verse and its peak play different chord rhythms, and so does a bridge or break', () =>
{
    const differ = (a, b) => songs.filter(s => s.some(x => a(x.kind)) && s.some(x => b(x.kind)) && s.filter(x => a(x.kind)).every(x => s.filter(y => b(y.kind)).every(y => y.figure != x.figure)));
    const has = (a, b) => songs.filter(s => s.some(x => a(x.kind)) && s.some(x => b(x.kind)));
    const verse = k => k == 'verse', peak = k => k == 'chorus' || k == 'drop', away = k => k == 'bridge' || k == 'break';
    assert.ok(differ(verse, peak).length >= .8*has(verse, peak).length, `verse vs peak: ${differ(verse, peak).length} of ${has(verse, peak).length}`);
    assert.ok(differ(verse, away).length >= .8*has(verse, away).length, `verse vs bridge/break: ${differ(verse, away).length} of ${has(verse, away).length}`);
});

test('chiptune: the menu is wide: six chord figures or more over 40 songs, none in more than half the sections', () =>
{
    const count = new Map, all = songs.flat();
    all.forEach(x => count.set(x.figure, (count.get(x.figure) || 0) + 1));
    // (the two 3/4 songs' bars are other words: only the 4/4 ones are counted for the spread)
    const four = [...count].filter(([w]) => w.split(',').every(n => +n < 16) && w.split(',').some(n => +n >= 12));
    assert.ok(four.length >= 6, `figures: ${JSON.stringify([...count])}`);
    assert.ok(Math.max(...count.values()) <= .5*all.length, `one figure in ${Math.max(...count.values())} of ${all.length} sections`);
});

// (a chord note the tune's clash pass takes out is a stray hole, not another figure: figures are compared, not notes)
test('chiptune: the figures are the chords\' own: a reroll of the chords changes them, of the melody or drums never', () =>
{
    // (overnight 19: a tune that goes low empties a whole hit, since no chord note stands above it: one figure may lack hits of the other, and has none of its own)
    const same = (a, b) => { const p = a.split(' '), q = b.split(' '), all = (x, y) => x.split(',').every(s => y.split(',').includes(s)); return p.length == q.length && p.every((w, i) => all(w, q[i]) || all(q[i], w)); };
    let moved = 0;
    for (const seed of seeds.slice(0, 12))
    {
        const song = G.generate('chiptune', {}, seeded(seed)), fig = figures(seed).map(x => x.figure).join(' ');
        const again = (part, k) => figures(seed, () => G.reroll(song, part, seeded(seed + k))).map(x => x.figure).join(' ');
        again('chords', 7) != fig && again('chords', 8) != fig && ++moved;
        { const other = again('melody', 9); assert.ok(same(other, fig), `seed ${seed}: a melody reroll moved the chord figures: ${fig} -> ${other}`); }
        assert.strictEqual(again('drums', 10), fig, `seed ${seed}: a drums reroll moved the chord figures`);
    }
    assert.ok(moved >= 9, `a chords reroll moved the chord figures in ${moved} of 12`);
});

// (review of the fix: the drawn peak figure was the lightest in the song and the bridge's the heaviest, so the
// chords sank into the chorus and swelled in the bridge. Weight here is what sounds: length x velocity squared a bar)
test('chiptune: the chords are no lighter in the chorus than the verse, and no heavier in the bridge than the chorus', () =>
{
    const weigh = seed =>
    {
        const raw = G.generate('chiptune', {}, seeded(seed)), plan = G.arrangeLast();
        const v = G.songValidate(JSON.parse(JSON.stringify(raw))), L = G.songLayout(v), acc = {};
        v.order.forEach((k, at) =>
        {
            const s = v.sections[k], kind = plan[at] ? plan[at].kind : s.name, on = L.notes.filter(x => x.position == at && x.inst == 6);
            const a = acc[kind] = acc[kind] || { bars: 0, e: 0 };
            a.bars += s.bars, a.e += on.reduce((n, x) => n + x.length*x.vel*x.vel, 0);
        });
        const w = k => acc[k] && acc[k].bars ? acc[k].e/acc[k].bars : null;
        return { verse: w('verse'), chorus: w('chorus'), bridge: w('bridge') };
    };
    const all = seeds.map(seed => ({ seed, ...weigh(seed) }));
    const sank = all.filter(x => x.verse && x.chorus && x.chorus < .9*x.verse), swelled = all.filter(x => x.chorus && x.bridge && x.bridge > 1.1*x.chorus);
    const lifts = all.filter(x => x.verse && x.chorus).map(x => x.chorus/x.verse).sort((p, q) => p - q);
    assert.ok(sank.length <= 2, `chorus chords >10% lighter than the verse's in ${sank.length} of 40 (${sank.map(x => x.seed).join(' ')})`);
    assert.ok(swelled.length <= 2, `bridge chords >10% heavier than the chorus's in ${swelled.length} of 40 (${swelled.map(x => x.seed).join(' ')})`);
    assert.ok(lifts[lifts.length >> 1] >= 1, `median chorus/verse chord weight ${lifts[lifts.length >> 1].toFixed(2)}`);
});
