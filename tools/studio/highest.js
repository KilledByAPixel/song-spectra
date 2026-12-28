'use strict';
// Overnight 21: the tune of a style whose choruses climb highest, for that is where a sound rings hardest. (Until now the harshness tests played each sound
// the style's first tune, and nine leads passed that ring 2 to 5 dB over their limit on a higher one.)
// A tune's height: the mean of the lead's four highest notes in the last chorus of one song of it, so that one passing note decides nothing.
//   node tools/studio/highest.js [STYLES]      the five highest of each
const { songWith } = require('./studio-check.js'), { Q } = require('./mix-check.js');
function height(song)
{
    const l = Q.songLayout(Q.songValidate(song)), k = l.sections.map((s, i) => /chorus|drop/.test(song.sections[s.section].name) ? i : -1).filter(i => i >= 0).pop();
    const top = l.notes.filter(n => n.inst == 5 && n.position == k).map(n => n.pitch).sort((a, b) => b - a).slice(0, 4);
    return top.length ? top.reduce((a, b) => a + b)/top.length : -99;
}
const heights = (style, seed = 1001) => Q.studioLibrary[style].hooks.filter(h => h.strategy != 'groove').map(h => ({ id: h.id, height: height(songWith(style, { sHook: h.id }, seed).song) })).sort((a, b) => b.height - a.height);
module.exports = { heights, highest: style => heights(style)[0].id };
if (require.main == module)
    for (const style of process.argv[2] ? process.argv[2].split(',') : Object.keys(Q.studioLibrary)) console.log(style.padEnd(10), heights(style).slice(0, 5).map(h => `${h.id} ${h.height.toFixed(1)}`).join(', '));
