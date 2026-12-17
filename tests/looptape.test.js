'use strict';
// overnight 10 (6b): Lo-fi's loopTape journey reaches its chorus early: the first chorus starts
// within about 35% of the song (it came at about 60%: three verses and a bridge before it)
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'songValidate', 'songLayout']);

test('loopTape: the first chorus starts within 35% of the song (median), never past half', () =>
{
    const rng = seeded(6106), at = [];
    for (let k = 0; k < 400 && at.length < 25; ++k)
    {
        const song = P.songValidate(P.generate('lofi', {}, rng));
        if (song.edit.draws.journey != 'loopTape')
            continue;
        const l = P.songLayout(song), end = song.loopEnd < song.order.length ? l.sections[song.loopEnd].start : l.length;
        const chorus = l.sections.find(s => /chorus/i.test(song.sections[s.section].name));
        assert.ok(chorus, `${song.name}: no chorus`);
        at.push(chorus.start/end);
    }
    assert.ok(at.length >= 10, `only ${at.length} loopTape songs`);
    at.sort((a, b) => a - b);
    assert.ok(at[at.length >> 1] <= .35, `median first chorus at ${(100*at[at.length >> 1]).toFixed(0)}% of the song`);
    assert.ok(at[at.length - 1] <= .5, `latest first chorus at ${(100*at[at.length - 1]).toFixed(0)}%`);
});
