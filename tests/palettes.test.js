'use strict';
// Overnight 9, Step 6: curated palettes. A style's palette is a set of sounds chosen to go together
// (the lead, counter, chords and bass, from the good-rated rows) and the master EQ that suits them.
// A song names its palette (song.edit.palette) and plays exactly its types.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'musicStyles', 'songValidate', 'musicBake', 'instrumentType']);
const all = Object.keys(P.musicStyles), slots = { kick: 0, snare: 1, hat: 2, perc: 3, bass: 4, lead: 5, chords: 6, arp: 7, second: 9 };

test('every style has 4 palettes or more, each naming types its style offers', () =>
{
    for (const style of all)
    {
        const t = P.musicStyles[style], list = t.palettes;
        assert.ok(Array.isArray(list) && list.length >= 4, `${style}: ${list && list.length} palettes`);
        for (const p of list)
        {
            assert.ok(typeof p.name == 'string' && p.name, `${style}: a palette has a name`);
            for (const slot of Object.keys(slots))
                p[slot] && assert.ok(P.instrumentType(p[slot].type), `${style} ${p.name}: ${slot} ${p[slot].type} is a type`);
            p.eq && assert.ok(p.eq.length == 3 && p.eq.every(v => Math.abs(v) <= 6), `${style} ${p.name}: eq ${p.eq}`);
        }
    }
});

test('a song names its palette and plays its types; every palette is drawn; one seed, one song', () =>
{
    for (const style of all)
    {
        const seen = new Set, names = P.musicStyles[style].palettes.map(p => p.name);
        for (let seed = 1001; seed <= 1120; ++seed)
        {
            const song = P.generate(style, {}, seeded(seed)), name = song.edit && song.edit.palette;
            assert.ok(names.includes(name), `${style} ${seed}: palette ${name}`);
            seen.add(name);
            const p = P.musicStyles[style].palettes.find(x => x.name == name);
            for (const [slot, i] of Object.entries(slots))
                p[slot] && song.instruments[i].type != 'none' && assert.strictEqual(song.instruments[i].type, p[slot].type, `${style} ${seed} ${name}: ${slot}`);
            p.eq && assert.deepStrictEqual(P.songValidate(song).master.eq, p.eq, `${style} ${seed}: the palette's eq`);
            seed <= 1003 && assert.strictEqual(JSON.stringify(P.generate(style, {}, seeded(seed))), JSON.stringify(song), `${style} ${seed}: deterministic`);
        }
        assert.strictEqual(seen.size, names.length, `${style}: drew ${[...seen]} of ${names}`);
    }
});

test('every palette renders finite and under the ceiling', () =>
{
    for (const style of all)
        for (const name of P.musicStyles[style].palettes.map(p => p.name))
        {
            let seed = 1001, song;
            while (seed < 1200 && ((song = P.generate(style, {}, seeded(seed))).edit || {}).palette != name)
                ++seed;
            const one = { ...song, sections: song.sections.slice(0, 2) };
            const b = P.musicBake(P.songValidate(one), { ending: true });
            for (const ch of b.samples)
                assert.ok(ch.every(v => Number.isFinite(v) && Math.abs(v) <= 1), `${style} ${name}: finite, under 1`);
        }
});
