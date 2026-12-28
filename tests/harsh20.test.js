'use strict';
// Overnight 20: the other five styles; harsh18.test.js has the calm ones (two files, so that they can run side by side).
// No tune part of any sound set rings harder, where the ear is keenest, than its kind of style allows (tools/studio/limits.js; the measure is tools/studio/harsh.js).
// Measured on the style's highest tune, where a sound rings hardest (overnight 21; its first tune before).
// (1 dB of room: one song's measure wanders.) A number against known faults, not a judge of a sound: in one Lo-fi chorus -17.5 dB was heard as harsh, -29 and -32 as good
const test = require('node:test'), { highest } = require('../tools/studio/highest.js'), assert = require('assert'), { measure } = require('../tools/studio/harsh.js'), { songWith } = require('../tools/studio/studio-check.js'), { Q } = require('../tools/studio/mix-check.js'), { ringLimit } = require('../tools/studio/limits.js');
for (const style of ['house', 'dnb', 'techno', 'synthwave', 'chiptune'])
    test(`${style}: no sound set's tune parts ring hard`, () =>
    {
        const lib = Q.studioLibrary[style], hook = highest(style), bad = [];
        for (const p of lib.palettes)
        {
            const rows = measure(songWith(style, { palette: p.name, sHook: hook }, 1001).song, ['lead', 'second', 'arp']), limit = ringLimit(style, p.lead.type);
            rows.some(r => r.part == 'lead') || bad.push(`${p.name}: no lead`);
            for (const r of rows)
            {
                r.ring > limit + 1 && bad.push(`${p.name} (${hook}): ${r.part} ${r.type} ${r.ring.toFixed(1)} dB, limit ${limit}`);

            }
        }
        assert.deepEqual(bad, []);
    });
