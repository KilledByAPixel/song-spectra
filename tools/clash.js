'use strict';

// Overnight 3: the lead's semitone clash, a note-layout proxy (docs/plan-overnight-3.md,
// workstream 2). Not a measurement of the audio (reverb and release tails are not counted).
//   node tools/clash.js [style ...] [--base] [--seeds 1001-1040] [--show N]
// DEFINITION (frozen before use, 01:25):
//   - On the validated song's layout, the lead's eligible notes are those at least an
//     eighth long (stepsPerBeat/2 steps; derived from the song).
//   - A lead note's clashing time is the union of its overlaps with any accompaniment note
//     (pads/chords and bass) a semitone away in pitch class (1 or 11 semitones mod 12),
//     clipped to the lead note. Several accompanying notes count once.
//   - Clash = the sum of clashing time over the sum of eligible lead time, per song; a song
//     with no eligible lead is N/A. The style's figure is the mean over songs, with the
//     share of songs over 10%.
//   - Which instruments are lead and accompaniment: band styles lead = slot 5, accompaniment
//     = slots 4 (bass) and 6 (chords); Techno lead = 4 and 5, accompaniment = 3 and 6.
//   --base reads the frozen baseline songs (renders/overnight-3/baseline) instead of generating.
//   --show N prints the N worst songs' first clashes (bar, lead pitch, against what).
const fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('../tests/load.js');
const P = loadAll(['generate', 'songValidate', 'songLayout']);
const args = process.argv.slice(2), flag = k => args.includes(k), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const [s0, s1] = (opt('--seeds') || '1001-1040').split('-').map(Number), show = +opt('--show') || 0;
const styles = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const roles = style => style == 'techno' ? { lead: [4, 5], acc: [3, 6] } : { lead: [5], acc: [4, 6] };
const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], name = p => names[((Math.round(p) + 9) % 12 + 12) % 12] + (Math.floor((Math.round(p) + 9)/12) + 3);

function clash(song, style)
{
    const l = P.songLayout(song), r = roles(style), eighth = l.stepSamples*song.stepsPerBeat/2;
    const lead = l.notes.filter(n => r.lead.includes(n.inst) && song.instruments[n.inst].type != 'none' && n.length >= eighth - 1);
    // (the twin voices of Techno's lead play the same notes: count one)
    const seen = new Set, leads = lead.filter(n => { const k = n.time + '|' + Math.round(n.pitch); return !seen.has(k) && seen.add(k); });
    const acc = l.notes.filter(n => r.acc.includes(n.inst) && song.instruments[n.inst].type != 'none');
    let total = 0, bad = 0;
    const examples = [];
    for (const n of leads)
    {
        const spans = [];
        for (const a of acc)
        {
            const d = ((Math.round(n.pitch) - Math.round(a.pitch)) % 12 + 12) % 12;
            if (d != 1 && d != 11)
                continue;
            const from = Math.max(n.time, a.time), to = Math.min(n.time + n.length, a.time + a.length);
            to > from && spans.push([from, to, a]);
        }
        spans.sort((x, y) => x[0] - y[0]);
        let covered = 0, end = -Infinity;
        for (const [from, to] of spans)
            from > end ? (covered += to - from, end = to) : to > end && (covered += to - end, end = to);
        total += n.length, bad += covered;
        covered && examples.push(`bar ${Math.floor(n.step/(song.beatsPerBar*song.stepsPerBeat)) + 1} lead ${name(n.pitch)} (${(n.length/l.stepSamples).toFixed(0)} st) vs ${spans.map(s => name(s[2].pitch) + (r.acc.indexOf(s[2].inst) ? ' pad' : ' bass')).join(', ')}`);
    }
    return { value: total ? bad/total : null, examples };
}

const dir = path.join(__dirname, '../renders/overnight-3/baseline');
for (const style of styles.length ? styles : ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'techno', 'house', 'jazzhop'])
{
    const rows = [];
    for (let seed = s0; seed <= s1; ++seed)
    {
        const song = flag('--base') ? JSON.parse(fs.readFileSync(path.join(dir, `${style}-${seed}.json`), 'utf8')) : P.songValidate(P.generate(style, {}, seeded(seed)));
        rows.push({ seed, ...clash(song, style) });
    }
    const valid = rows.filter(r => r.value !== null), mean = valid.reduce((s, r) => s + r.value, 0)/(valid.length || 1);
    console.log(`${style.padEnd(10)} clash ${(100*mean).toFixed(1)}%  songs over 10%: ${valid.filter(r => r.value > .1).length}/${valid.length}  (N/A ${rows.length - valid.length})`);
    for (const r of valid.sort((a, b) => b.value - a.value).slice(0, show))
        console.log(`   ${r.seed}: ${(100*r.value).toFixed(0)}%  ${r.examples.slice(0, 3).join(' | ')}`);
}
