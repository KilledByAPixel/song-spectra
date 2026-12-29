'use strict';
// Overnight 23: a change of filter, movement or volume is heard first as a few seconds from the place it plays (bake.js A WINDOW), made from the other
// parts' kept tracks. Those seconds must be the whole song's own, as a mute's are (tests/mute.test.js)
const test = require('node:test'), assert = require('assert'), { loadAll, seeded } = require('./load.js');
const g = loadAll(['generate', 'songValidate', 'songLayout', 'musicBake', 'musicRate', 'repin', 'setFilter', 'setVolume', 'reroll']);

for (const [style, seed] of [['techno', 3], ['lofi', 4], ['synthwave', 5]])
    test(`${style}: a window of a changed song is the changed song`, () =>
    {
        const song = g.generate(style, {}, seeded(231900 + seed)), renders = new Map, stems = new Map, options = { ending: true, renders, stems };
        stems.keep_ = 1.2e8;
        g.musicBake(g.songValidate(song), options);
        for (const [what, next] of [['filter', g.setFilter(song, 6, { offset: -.6 })], ['movement', g.repin(song, { move: 2 })], ['volume', g.setVolume(song, 5, .3)], ['drums', g.reroll(song, 'drums', seeded(4))]])
        {
            const s = g.songValidate(next), l = g.songLayout(s), from = Math.round(l.length*.6), until = from + 2.5*g.musicRate;
            const part = g.musicBake(s, { ...options, from, until, warm: 1 }).samples, whole = g.musicBake(s, options).samples;
            let off = 0, loud = 0;
            for (let c = 0; c < 2; ++c)
                for (let i = 0; i < part[c].length; ++i)
                    off += (part[c][i] - whole[c][from + i])**2, loud += whole[c][from + i]**2;
            assert(part[0].length > 2.4*g.musicRate && loud > 0, what), assert(10*Math.log10(off/loud) < -20, `${what}: ${(10*Math.log10(off/loud)).toFixed(1)} dB of the sound`);
            console.log(style, what, (10*Math.log10(off/loud)).toFixed(1), 'dB');
        }
    });
