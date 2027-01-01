'use strict';
// The Pump pad is a part like the others: its knobs are the song's own, and its exports know it is a pad (src/generator/studio-pump.js, zzfxm.js, midi.js)
const test = require('node:test'), assert = require('assert'), fs = require('fs'), path = require('path'), { loadAll, seeded } = require('./load.js');
const names = ['musicRate', 'songValidate', 'songLayout', 'songLoopOnly', 'musicBake', 'musicClone', 'instrumentInfo', 'instrumentTypes', 'generate', 'repin', 'reroll', 'randomizeInstrument', 'setVolume', 'setOwn', 'musicRegisterOwn', 'studioPumps', 'studioLibrary'], g = loadAll(names);
const code = f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8').replace("'use strict';", ''), use = (files, out) => new Function(...names, files.map(code).join('\n') + `\nreturn { ${out} };`)(...names.map(n => g[n]));

for (const style of Object.keys(g.studioPumps))
    test(`${style}: the pad's knobs are kept: the dice, and a change by hand`, () =>
    {
        const song = g.generate(style, { pump: 1 }, seeded(5)), rolled = g.randomizeInstrument(song, 10, seeded(3));
        assert.deepEqual(song.instruments[10].knobs, [.45, .5, .5]);
        assert.deepEqual(rolled.instruments[10].knobs, rolled.edit.draws.knobs[10]); assert.notDeepEqual(rolled.instruments[10].knobs, song.instruments[10].knobs);
        // (as the page writes a knob that is moved)
        const hand = g.musicClone(song); hand.instruments[10].knobs = [.9, .1, .9], hand.edit.draws.knobs[10] = [.9, .1, .9];
        for (const next of [g.repin(hand, { pump: 2 }), g.setVolume(hand, 6, .8), g.reroll(hand, 'chords', seeded(4)), g.repin(g.repin(hand, { pump: 0 }), { pump: 1 })])
            assert.deepEqual(next.instruments[10].knobs, [.9, .1, .9], style);
        assert.notEqual(rolled.instruments[10].knobs, rolled.edit.draws.knobs[10], 'a copy, not the draws\' own');
    });
test('the small ZzFXM export leaves the pad out, the whole one has it', () =>
{
    const X = use(['zzfxm-player.js', 'zzfxm.js'], 'zzfxmSong');
    for (const style of ['house', 'techno', 'synthwave'])
    {
        const [off, on] = [0, 1].map(pump => g.songValidate(g.generate(style, { pump }, seeded(5)))), small = [off, on].map(s => X.zzfxmSong(s, { small: true }));
        assert(!small[1].from.includes(10), style); assert.equal(small[1].channels, small[0].channels, style); assert.deepEqual(small[1].song[2], small[0].song[2], style);
        assert(X.zzfxmSong(on).from.includes(10), style);
    }
});
test('a person\'s own sound on the pad is a pad in MIDI, as ours is', () =>
{
    const { midiBytes } = use(['midi.js'], 'midiBytes'), zone = { root: 0, cents: 0, lo: -72, hi: 84, layers: [{ gain: 1, data: new Int16Array(4000).fill(900) }] };
    g.musicRegisterOwn({ id: 'user:0badcafe', rev: 1, hash: '0badcafe', decoderRev: 1, sampleRate: 44100, velMap: [0, 0, 0, 0], zones: [zone], pitch: null, bytes: 8000 });
    const song = g.generate('house', { pump: 1 }, seeded(5)), program = s => { const v = g.songValidate(s), b = [...midiBytes(v, { silence: v.instruments.map((_, i) => i).filter(i => i != 10) })]; return b[b.findIndex((x, i) => x == 192 && b[i - 1] == 0) + 1]; };
    assert.equal(program(song), 89); assert.equal(program(g.setOwn(song, 10, { pack: 'user:0badcafe' })), 89);
});
