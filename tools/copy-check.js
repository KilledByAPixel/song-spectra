'use strict';

// Overnight 5, task 15: the copy check (the user's rule, 2026-11-27: learn from the study-only
// data, never reproduce what is distinctive in it). An offline audit; nothing of the reference
// data reaches the generator or the browser.
//   node tools/copy-check.js        writes docs/gates/overnight-5-copy-check.md
// DEFINITION (frozen with this file, before the audit's first run):
//   - a key: tools/catalogue.js's drum key, a two-bar window at a bar line (32 sixteenths of 4/4),
//     every hit as [sixteenth, row, velocity bucket], the whole kit together (a rhythm alone, one
//     row's, is never checked: shared vocabulary)
//   - theirs: every two-bar window of every Groove MIDI beat performance in 4/4 (tools/.cache,
//     study only), notes quantized to the nearest sixteenth, rows by tools/groove-map.json (its
//     cymbals as our 'perc', as catalogueRow files our cymbal voices), one hit per row and
//     sixteenth (the loudest), velocity buckets of vel/127; each key's sources: the distinct
//     performances it appears in
//   - ours: every two-bar drum window of seeds 1001-1100 of every style, generated now
//   - flagged: a key of ours found in theirs in 1 or 2 sources only (distinctive), and not in the
//     pre-reference catalogue (docs/reference/pre-reference-catalogue.json: ours before any
//     reference was read). A key 3 or more sources share is vocabulary, never flagged.
//   - a flag is then looked for in the pre-reference generator itself (the catalogue holds seeds
//     1001-1040 only): if the starting commit's generator (.superpowers/baseline-overnight-5 at
//     64a7c62) writes the same key in any of seeds 1001-1500 of the same style, the pattern is ours
//     from before any reference was read, and it stands (reported)
//   - a flag still standing is fixed by changing the generator's rule that wrote it, then the audit
//     is rerun.
const fs = require('fs'), path = require('path');

// the flags: ours (key -> where), theirs (key -> Set of sources), exempt (Set of keys)
function copyFlags(ours, theirs, exempt)
{
    const out = [];
    for (const [key, where] of ours)
    {
        const sources = theirs.get(key);
        sources && sources.size <= 2 && !exempt.has(key) && out.push({ key, where, sources: sources.size });
    }
    return out;
}

if (require.main === module)
{
    const root = path.join(__dirname, '..'), { readMidi } = require('./midi.js'), { catalogueKey, catalogueWindows } = require('./catalogue.js');
    const { loadAll, seeded } = require(path.join(root, 'tests/load.js'));
    const P = loadAll(['generate', 'songValidate', 'songLayout', 'instrumentInfo', 'musicVelBucket']);
    const map = JSON.parse(fs.readFileSync(path.join(__dirname, 'groove-map.json'), 'utf8')).rows;
    const dir = path.join(__dirname, '.cache/groove/x/groove');
    const lines = fs.readFileSync(path.join(dir, 'info.csv'), 'utf8').trim().split(/\r?\n/), head = lines[0].split(',');
    const theirs = new Map;
    let windows = 0, files = 0;
    for (const line of lines.slice(1))
    {
        const r = Object.fromEntries(line.split(',').map((v, i) => [head[i], v]));
        if (r.time_signature != '4-4' || r.beat_type != 'beat') continue;
        ++files;
        const m = readMidi(fs.readFileSync(path.join(dir, r.midi_filename))), six = m.division/4;
        const hits = new Map; // grid|row -> loudest velocity
        for (const n of m.tracks.flatMap(t => t.notes))
        {
            const row = map[n.pitch] == 'cymbal' ? 'perc' : map[n.pitch];
            if (!row) continue;
            const k = Math.round(n.tick/six) + '|' + row;
            hits.set(k, Math.max(hits.get(k) || 0, n.vel));
        }
        const byGrid = [...hits].map(([k, vel]) => { const [g, row] = k.split('|'); return [+g, row, P.musicVelBucket(vel/127)]; });
        const last = byGrid.reduce((a, h) => Math.max(a, h[0]), 0);
        for (let from = 0; from + 32 <= last + 1; from += 16)
        {
            const cells = byGrid.filter(h => h[0] >= from && h[0] < from + 32).map(h => [h[0] - from, h[1], h[2]])
                .sort((x, y) => x[0] - y[0] || (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : x[2] - y[2]));
            if (!cells.length) continue;
            ++windows;
            const key = catalogueKey('drums', cells);
            (theirs.get(key) || theirs.set(key, new Set).get(key)).add(r.id);
        }
    }
    const ours = new Map, styles = ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'techno', 'piano', 'house', 'jazzhop'];
    for (const style of styles)
        for (let seed = 1001; seed <= 1100; ++seed)
        {
            const v = P.songValidate(P.generate(style, {}, seeded(seed))), l = P.songLayout(v);
            if (l.barSteps != 16) continue;
            catalogueWindows(P, v, l).drums.forEach(c => { const k = catalogueKey('drums', c); ours.has(k) || ours.set(k, `${style} ${seed}`); });
        }
    const exempt = new Set(JSON.parse(fs.readFileSync(path.join(root, 'docs/reference/pre-reference-catalogue.json'), 'utf8')).drums);
    const shared = [...ours.keys()].filter(k => theirs.has(k));
    const raw = copyFlags(ours, theirs, exempt), baseDir = path.join(root, '.superpowers/baseline-overnight-5');
    const B = fs.existsSync(baseDir) ? require(path.join(baseDir, 'tests/load.js')) : null, BP = B && B.loadAll(['generate', 'songValidate', 'songLayout', 'instrumentInfo', 'musicVelBucket']);
    const before = f =>
    {
        if (!BP) return null;
        const style = f.where.split(' ')[0];
        for (let seed = 1001; seed <= 1500; ++seed)
        {
            const v = BP.songValidate(BP.generate(style, {}, B.seeded(seed)));
            if (catalogueWindows(BP, v, BP.songLayout(v)).drums.some(c => catalogueKey('drums', c) == f.key))
                return `${style} ${seed}`;
        }
        return null;
    };
    raw.forEach(f => f.before = before(f));
    const flags = raw.filter(f => !f.before), ourOwn = raw.filter(f => f.before);
    const report = `# Overnight 5: The Copy Check

*\`node tools/copy-check.js\`, ${new Date().toISOString().slice(0, 16)}Z. The definition is in the tool's header (frozen before this run).*

- **Theirs (study only):** ${files} Groove MIDI beat performances in 4/4, ${windows} two-bar windows, ${theirs.size} distinct patterns (whole kit, velocity buckets).
- **Ours:** ${ours.size} distinct two-bar drum patterns from seeds 1001–1100 of every style in 4/4.
- **Shared at all:** ${shared.length} of ours appear somewhere in theirs (${shared.filter(k => theirs.get(k).size >= 3).length} of them in 3 or more performances: vocabulary).
- **In 1 or 2 performances only, and not in the pre-reference catalogue:** ${raw.length}. Written by the pre-reference generator itself (64a7c62, seeds 1001–1500 of the same style), so ours before any reference was read: ${ourOwn.length}.
${ourOwn.map(f => `  - \`${f.key}\`: ours in ${f.where}, and at 64a7c62 in ${f.before}; in ${f.sources} performance(s)`).join('\n')}
- **Flagged, standing:** **${flags.length}**.
${flags.map(f => `  - \`${f.key}\`: ours in ${f.where}; in ${f.sources} performance(s)`).join('\n')}

A flag would be fixed by changing the generator's rule that wrote it, and the audit rerun.

**What this check can and cannot see.** A key is the whole kit with velocity buckets, so a drummer's natural variation makes nearly every human window unique: only a handful of our patterns match any performance at all. The check catches a verbatim copy of a distinctive two-bar performance; it cannot see a resemblance (the same rhythm at other velocities, or one drum's line). Tonight's feel tables carry no sequences, only averages (docs/reference/groove-stats.json), so a verbatim copy could not come from them.
`;
    fs.writeFileSync(path.join(root, 'docs/gates/overnight-5-copy-check.md'), report);
    console.log(report);
}

module.exports = { copyFlags };
