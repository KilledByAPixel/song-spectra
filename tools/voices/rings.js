'use strict';
// How hard the voices of waves.js ring in the sets that play them, on each style's highest tune, as harsh18 and harsh20 test it.   node tools/voices/rings.js STYLE [ALL]
const { highest } = require('../studio/highest.js'), { measure } = require('../studio/harsh.js'), { songWith } = require('../studio/studio-check.js'), { Q } = require('../studio/mix-check.js'), { ringLimit, chordLimit } = require('../studio/limits.js');
const [style, all] = process.argv.slice(2);
if (!Q.studioLibrary[style])
    console.error(`usage: node tools/voices/rings.js STYLE [ALL]\nstyles: ${Object.keys(Q.studioLibrary).join(', ')}`), process.exit(1);
const mine = [...Object.keys(Q.waveVoices || {}), ...Object.keys(Q.monoVoices || {})], hook = highest(style);
const names = mine.length ? mine : ['fatbass', 'fatlead', 'horns', 'sax', 'growlbass', 'acidbass', 'rubberbass', 'filterpluck', 'warmpoly', 'trumpet', 'clarinet', 'altosax', 'flugelhorn', 'cello', 'fingerbass', 'hollowbass', 'softlead', 'dubstab', 'polybrass', 'stringer'];
for (const p of Q.studioLibrary[style].palettes)
{
    const parts = ['lead', 'chords', 'arp', 'second'].filter(k => p[k] && (all || names.includes(p[k].type)));
    if (parts.length) for (const r of measure(songWith(style, { palette: p.name, sHook: hook }, 1001).song, parts))
    {
        const limit = r.part == 'chords' ? chordLimit(style) : ringLimit(style, p.lead.type);
        console.log(style.padEnd(10), p.name.padEnd(16), r.part.padEnd(7), r.type.padEnd(12), r.ring.toFixed(1), 'limit', limit, r.ring > limit + 1 ? 'OVER' : '');
    }
}
