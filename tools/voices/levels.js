'use strict';
// The levels of the sound sets' new rows (the voices of waves.js): each part baked alone, and its trim moved so it sits at its style's target.
//   node tools/voices/levels.js STYLE [--write]      (the targets, in dB, are below: a style with none has no levels to set)
const fs = require('fs'), path = require('path');
const { songWith, P } = require('../studio/studio-check.js'), { heard, stems } = require('../studio/mix-check.js');
const targets = {
    synthwave: { kick: -16.5, snare: -21.5, hat: -36, perc: -29, bass: -18, lead: -22.5, chords: -25, arp: -28.5, second: -28 },
    house: { kick: -17, snare: -22, hat: -35, perc: -33, bass: -16, lead: -24, chords: -20.5, arp: -30, second: -30 },
    lofi: { kick: -20, snare: -23, hat: -38, perc: -50, bass: -18, lead: -23, chords: -21.5, arp: -30, second: -30 },
    // (jazz-hop: the beat and the upright up front and dry, the hand under the tune, the answer nearly as loud as the question)
    jazzhop: { kick: -17.5, snare: -21, hat: -35, perc: -39, bass: -17, lead: -21.5, chords: -24.5, arp: -26, second: -28 },
    dnb: { kick: -16.5, snare: -21, hat: -34.5, perc: -34.5, bass: -14.5, lead: -22, chords: -25, arp: -29.5, second: -28 },
    // (ambient: the floor under everything, the tune just over the pads, the bell figure a good way back; the drums barely there)
    ambient: { kick: -26, hat: -45, perc: -36, bass: -21.5, lead: -23.5, chords: -26, arp: -29, second: -26 },
    // (techno: the kick and the bass first, then the riff; the hats drive but never on top)
    techno: { kick: -15.5, snare: -21.5, hat: -34.5, perc: -31, bass: -17, lead: -23, chords: -24, arp: -27.5, second: -27 },
    // (chiptune: the tune in front, the triangle under it, the arpeggio a shimmer; its hats and drums small)
    chiptune: { kick: -18, snare: -22, hat: -37, perc: -28, bass: -18.5, lead: -21, chords: -27.5, arp: -27.5, second: -26.5 },
};
if (!targets[process.argv[2]])
    console.error(`usage: node tools/voices/levels.js STYLE [--write]\nstyles: ${Object.keys(targets).join(', ')}`), process.exit(1);
const style = process.argv[2], write = process.argv.includes('--write'), lib = P.studioLibrary[style], file = path.join(__dirname, `../../src/generator/library/studio-${style}.js`);
let text = fs.readFileSync(file, 'utf8');
const mine = ['fatbass', 'fatlead', 'horns', 'sax', 'growlbass', 'acidbass', 'rubberbass', 'filterpluck', 'warmpoly', 'trumpet', 'clarinet', 'altosax', 'flugelhorn', 'cello', 'fingerbass', 'hollowbass', 'softlead', 'dubstab', 'polybrass', 'stringer'];
for (const pal of lib.palettes)
{
    if (!Object.values(pal).some(x => mine.includes(x && x.type)))
        continue;
    const got = {};
    // (two songs, so a part one of them leaves out is still heard)
    for (const [seed, strategy] of [[1001, 'cell'], [1002, 'bones'], [1003, 'groove']].filter(x => lib.hooks.some(h => h.strategy == x[1])))
    {
        const { song } = songWith(style, { palette: pal.name, sHook: lib.hooks.filter(h => h.strategy == strategy)[seed%2]?.id || lib.hooks.find(h => h.strategy == strategy).id }, seed);
        const s = stems(song, { v: heard(song) });
        for (const k in s)
            strategy == 'groove' && k == 'lead' || (got[k] ||= []).push([s[k], song.instruments[['kick', 'snare', 'hat', 'perc', 'bass', 'lead', 'chords', 'arp', '', 'second'].indexOf(k)].trim || 1]);
    }
    const line = [];
    for (const slot of Object.keys(targets[style]))
    {
        if (!pal[slot] || !mine.includes(pal[slot].type)) continue;
        if (!got[slot]) { line.push(slot + ' UNHEARD'); continue; }
        const mean = got[slot].reduce((t, x) => t + x[0], 0)/got[slot].length, off = targets[style][slot] - mean, level = Math.min(12, Math.max(.1, got[slot][0][1]*10**(off/20)));
        line.push(`${slot} ${mean.toFixed(1)} ${off >= 0 ? '+' : ''}${off.toFixed(1)}`);
        if (write)
        {
            // the slot's line inside this palette
            const from = text.indexOf(`name: '${pal.name}'`), next = text.indexOf("name: '", from + 8), end = next < 0 ? text.length : next;
            const block = text.slice(from, end), at = new RegExp(`(\\b${slot}:\\s*\\{ type: '\\w+',)( level: [\\d.]+,)?`);
            if (!at.test(block)) throw Error(pal.name + ': no line for ' + slot);
            text = text.slice(0, from) + block.replace(at, `$1 level: ${+level.toFixed(2)},`) + text.slice(end);
        }
    }
    console.log(`${style} ${pal.name}: ${line.join('  ')}`);
}
write && fs.writeFileSync(file, text);
