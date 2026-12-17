'use strict';

// Overnight 5, task 13: what the Groove MIDI drummers do, measured. STUDY ONLY: the dataset
// (tools/.cache/groove, CC BY 4.0, docs/SOURCES.md) is read here and only derived numbers leave:
// docs/reference/groove-stats.json holds averages by style, tempo band, drum and position in the
// bar; no onsets, no sequences, nothing per performance.
//   node tools/groove-measure.js
// DEFINITIONS (frozen before the first run, 2026-11-27 02:30):
//   - files: info.csv's rows in 4/4; a group is the style's first word (funk/groove1 -> funk) and
//     a tempo band (info.csv's bpm): slow (< 90), mid (90 to 120), fast (> 120); only groups of 5
//     files or more are reported. Beats (beat_type 'beat') make the groove figures; fills ('fill')
//     the fill figures.
//   - rows by tools/groove-map.json: kick, snare, hat (the ride with them); toms and crashes
//     are not measured
//   - the grid: sixteenths of the file's division (division/4 ticks); a note's position is its
//     nearest sixteenth's index in the bar (0-15), its offset the distance from it in ms at
//     info.csv's bpm (+ late)
//   - per row and position: vel, the mean velocity (0-1, of 127); rate, the onsets at that
//     position per bar (several notes of a row at one grid point count once); and for the snare,
//     ghost: the share of its onsets there under 40 of 127
//   - per row: lag, the mean offset of its notes on the beat (positions 0, 4, 8, 12), in ms;
//     swing, the mean offset of its notes on odd sixteenths minus the mean on even ones, as a
//     fraction of a sixteenth (our song.swing: an odd step delayed by that fraction)
//   - fills (all rows together): ramp, the slope of a least-squares line of velocity (0-1) over
//     the position in the fill (0 at its first note, 1 at its last); density, onsets per beat
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const { readMidi } = require('./midi.js');
const map = JSON.parse(fs.readFileSync(path.join(__dirname, 'groove-map.json'), 'utf8')).rows;
const dir = path.join(__dirname, '.cache/groove/x/groove');
const lines = fs.readFileSync(path.join(dir, 'info.csv'), 'utf8').trim().split(/\r?\n/), head = lines[0].split(',');
const rows = lines.slice(1).map(l => Object.fromEntries(l.split(',').map((v, i) => [head[i], v])));
const band = bpm => bpm < 90 ? 'slow' : bpm <= 120 ? 'mid' : 'fast';
const groups = new Map;
const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0)/xs.length : null;
const round = (x, d = 3) => x === null || isNaN(x) ? null : +x.toFixed(d);

for (const r of rows)
{
    if (r.time_signature != '4-4') continue;
    const key = r.style.split('/')[0] + ' ' + band(+r.bpm);
    const g = groups.get(key) || groups.set(key, { files: 0, fills: 0, bars: 0, hits: {}, off: {}, fill: { slopes: [], density: [] } }).get(key);
    const m = readMidi(fs.readFileSync(path.join(dir, r.midi_filename))), six = m.division/4, msPerSix = 60000/(+r.bpm)/4;
    const notes = m.tracks.flatMap(t => t.notes).filter(n => map[n.pitch]).sort((a, b) => a.tick - b.tick);
    if (!notes.length) continue;
    if (r.beat_type == 'fill')
    {
        // the fill's velocity ramp and density
        g.fills++;
        const t0 = notes[0].tick, t1 = notes[notes.length - 1].tick, xs = notes.map(n => t1 > t0 ? (n.tick - t0)/(t1 - t0) : 0), ys = notes.map(n => n.vel/127);
        const mx = mean(xs), my = mean(ys), sxx = xs.reduce((a, x) => a + (x - mx)**2, 0);
        sxx > 0 && g.fill.slopes.push(xs.reduce((a, x, i) => a + (x - mx)*(ys[i] - my), 0)/sxx);
        const beats = Math.max(1, (t1 - t0)/m.division);
        g.fill.density.push(notes.length/beats);
        continue;
    }
    g.files++;
    const lastTick = notes[notes.length - 1].tick, bars = Math.max(1, Math.round(lastTick/(16*six)));
    g.bars += bars;
    const seen = new Set;
    for (const n of notes)
    {
        const row = map[n.pitch];
        if (!['kick', 'snare', 'hat'].includes(row)) continue;
        const grid = Math.round(n.tick/six), pos = ((grid % 16) + 16) % 16, ms = (n.tick - grid*six)*msPerSix/six;
        const h = g.hits[row] || (g.hits[row] = [...Array(16)].map(() => ({ vel: [], onsets: 0 })));
        h[pos].vel.push(n.vel/127);
        const k = row + '|' + grid;
        seen.has(k) || (seen.add(k), h[pos].onsets++);
        const o = g.off[row] || (g.off[row] = { beat: [], odd: [], even: [] });
        pos % 4 == 0 && o.beat.push(ms);
        (pos % 2 ? o.odd : o.even).push(ms/msPerSix);
    }
}

const out = { source: 'Groove MIDI Dataset v1.0.0 (CC BY 4.0, Gillick et al. 2019): study only; derived averages, no performance data', definitions: 'tools/groove-measure.js header', groups: {} };
for (const [key, g] of [...groups].sort((a, b) => a[0] < b[0] ? -1 : 1))
{
    if (g.files < 5) continue;
    const rowsOut = {};
    for (const row of ['kick', 'snare', 'hat'])
    {
        const h = g.hits[row];
        if (!h) continue;
        rowsOut[row] = {
            vel: h.map(p => round(mean(p.vel), 2)),
            rate: h.map(p => round(p.onsets/g.bars, 2)),
            ...(row == 'snare' ? { ghost: h.map(p => p.vel.length ? round(p.vel.filter(v => v < 40/127).length/p.vel.length, 2) : null) } : {}),
            lag: round(mean(g.off[row].beat), 1),
            swing: round(mean(g.off[row].odd) - mean(g.off[row].even), 3) };
    }
    out.groups[key] = { files: g.files, bars: g.bars, fills: g.fills, rows: rowsOut,
        fill: { ramp: round(mean(g.fill.slopes), 3), density: round(mean(g.fill.density), 2) } };
}
fs.mkdirSync(path.join(root, 'docs/reference'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs/reference/groove-stats.json'), JSON.stringify(out, null, 1) + '\n');
console.log(Object.entries(out.groups).map(([k, g]) => `${k.padEnd(16)} files ${String(g.files).padStart(3)} bars ${String(g.bars).padStart(5)} fills ${g.fills}`).join('\n'));
