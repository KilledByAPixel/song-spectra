'use strict';
// Overnight 4, workstream 2: what the instrument cache saves (measured on an idle machine;
// definitions fixed before measuring). For each style, seed 1001, baked with its ending:
//   fresh   a bake with an empty cache (the whole song)
//   knob    after it, the same song with one instrument's first knob moved (that instrument
//           renders again; the rest from the cache)
//   volume  after that, one instrument's volume and pan changed (no track renders again)
// Each the best of three (a fresh cache for each try), in milliseconds; and the cache's size.
//   node tools/stems-timing.js [style ...]
const { loadAll, seeded } = require('../tests/load.js');
const P = loadAll(['generate', 'songValidate', 'songLayout', 'musicBake', 'musicRate']);
const styles = process.argv.slice(2).length ? process.argv.slice(2) : ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'techno', 'piano', 'house', 'jazzhop'];
const time = f => { const t = performance.now(); f(); return performance.now() - t; };
for (const style of styles)
{
    const song = P.songValidate(P.generate(style, {}, seeded(1001))), playing = new Set(P.songLayout(song).notes.map(n => n.inst));
    const k = song.instruments.findIndex((i, j) => playing.has(j) && i.vol && i.knobs && i.knobs.length && i.knobs[0] < .8);
    const knob = JSON.parse(JSON.stringify(song)), vol = JSON.parse(JSON.stringify(song));
    knob.instruments[k].knobs[0] += .17;
    vol.instruments[k].knobs[0] += .17, vol.instruments[k].vol *= .7, vol.instruments[k].pan = -.4;
    const best = { fresh: Infinity, knob: Infinity, volume: Infinity };
    let size = 0;
    for (let t = 0; t < 3; ++t)
    {
        const stems = new Map;
        best.fresh = Math.min(best.fresh, time(() => P.musicBake(song, { ending: true, stems })));
        best.knob = Math.min(best.knob, time(() => P.musicBake(knob, { ending: true, stems })));
        best.volume = Math.min(best.volume, time(() => P.musicBake(vol, { ending: true, stems })));
        size = stems.size_*4/1e6;
    }
    const seconds = P.songLayout(song).length/P.musicRate;
    console.log(`${style.padEnd(10)} ${seconds.toFixed(0)} s song: fresh ${best.fresh.toFixed(0)} ms, one knob ${best.knob.toFixed(0)} ms (${(100*best.knob/best.fresh).toFixed(0)}%), volume/pan ${best.volume.toFixed(0)} ms (${(100*best.volume/best.fresh).toFixed(0)}%), cache ${size.toFixed(0)} MB (instrument ${k}, ${song.instruments[k].type})`);
}
