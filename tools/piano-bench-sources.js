'use strict';

// The raw CC0 piano recordings, listed for the piano bench (piano-bench.html), so it can play
// them as recorded (44.1 kHz stereo, full length, no processing) next to every other piano.
//   node tools/fetch-piano-sources.js      (once: downloads the pinned VSCO-2 CE files)
//   node tools/piano-bench-sources.js      writes tools/.cache/piano-bench/sources.json
// The key of each file comes from the same rules the pack builder verified by measurement
// (docs/gates/pass-3-piano-samples.md): Upright Piano by its MappingChart.txt, Upright Nr1 by
// the note name in its file name (C4 = MIDI 60). Round robin 1 only where there are two.

const fs = require('fs'), path = require('path');
const cache = path.join(__dirname, '.cache/vsco2'), out = path.join(__dirname, '.cache/piano-bench');
const files = JSON.parse(fs.readFileSync(path.join(cache, 'files.json'), 'utf8')).files.map(f => f.path);
const noteNames = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const url = p => 'tools/.cache/vsco2/' + p.split('/').map(encodeURIComponent).join('/');

const sets = [];
{
    const folder = 'Keys/Upright Piano', chart = {};
    for (const line of fs.readFileSync(path.join(cache, folder, 'MappingChart.txt'), 'utf8').split(/\r?\n/))
    {
        const m = /^(\d{3})=(\d+)$/.exec(line.trim());
        m && (chart[m[1]] = +m[2]);
    }
    const samples = files.map(p => [p, /Player_dyn(\d)_rr(\d)_(\d{3})\.wav$/.exec(p)]).filter(([, m]) => m && m[2] == '1' && m[3] in chart)
        .map(([p, m]) => ({ url: url(p), layer: m[1] - 1, midi: chart[m[3]] }));
    sets.push({ id: 'upright', name: 'VSCO-2 Upright Piano (Ivy Audio), raw', layers: 3, samples });
}
{
    const order = ['pp', 'mf', 'f'];
    const samples = files.map(p => [p, /UR1_([A-G]#?)(-?\d)_(pp|mf|f)_RR(\d)\.wav$/.exec(p)]).filter(([, m]) => m)
        .map(([p, m]) => ({ url: url(p), layer: order.indexOf(m[3]), midi: 12*(+m[2] + 1) + noteNames[m[1]], rr: +m[4] }));
    // round robin 1, or 2 where 1 is missing
    const best = new Map;
    for (const s of samples)
    {
        const k = s.midi + '/' + s.layer;
        (!best.has(k) || s.rr < best.get(k).rr) && best.set(k, s);
    }
    sets.push({ id: 'upright-nr1', name: 'VSCO-2 Upright Nr1, raw', layers: 3, samples: [...best.values()].map(({ rr, ...s }) => s) });
}

fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'sources.json'), JSON.stringify({ licence: 'CC0 1.0 (VSCO-2 CE, commit 4403009; docs/SOURCES.md)', sets }, null, 1));
console.log(sets.map(s => `${s.id}: ${s.samples.length} samples, MIDI ${Math.min(...s.samples.map(x => x.midi))}-${Math.max(...s.samples.map(x => x.midi))}`).join('\n'));
