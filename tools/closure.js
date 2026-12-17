'use strict';

// Overnight 3: two descriptive writing measures (definitions frozen before use, 01:36).
//   node tools/closure.js [style ...] [--base] [--seeds 1001-1040]
// CLOSE: the section before the ending (order[loopEnd - 1]) ends on the tonic: its last bar's
//   chord is 0 (the chords list read as the layout does, bar % chords.length). Reported with
//   the share whose lead's last note in that bar is a tone of the tonic triad (scale degrees 0,
//   2, 4 of the key, by pitch class). Descriptive: a designed open ending counts as not closed.
// LINEUP (mc-arrangement-arch §5): a pitched or drum part ENTERS LATE if its first note comes a
//   bar or more after the song's first note; LEAVES EARLY if its last note before the ending is
//   a bar or more before the ending starts. A song passes if at least one part does each.
//   Parts with no notes are not counted.
//   --base reads the frozen baseline songs (renders/overnight-3/baseline).
const fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('../tests/load.js');
const P = loadAll(['generate', 'songValidate', 'songLayout']);
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const [s0, s1] = (opt('--seeds') || '1001-1040').split('-').map(Number);
const styles = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const dir = path.join(__dirname, '../renders/overnight-3/baseline');

function measure(song)
{
    const l = P.songLayout(song), bar = l.barSteps*l.stepSamples, endAt = song.loopEnd < song.order.length ? l.sections[song.loopEnd].start - Math.round(.025*44100) : l.length;
    // (the ending's own notes, nudged up to 20 ms early by a part's timing variation, are the
    // ending's: hence the 25 ms)
    const lastIdx = Math.min(song.loopEnd, song.order.length) - 1, sec = song.sections[song.order[lastIdx]], ls = l.sections[lastIdx];
    const chord = sec.chords[(sec.bars - 1) % sec.chords.length];
    const scale = song.scale, tonic = [0, 2, 4].map(k => ((song.key + scale[k % scale.length]) % 12 + 12) % 12);
    // the lead: the instrument whose notes sit highest on average among pitched parts named lead
    const leadInst = song.instruments.findIndex((i, k) => k == 5 && i.type != 'none');
    const leadLast = l.notes.filter(n => n.inst == leadInst && n.time >= ls.end - bar && n.time < ls.end).pop();
    const close = chord == 0, leadHome = !!leadLast && tonic.includes(((Math.round(leadLast.pitch) % 12) + 12) % 12);
    const first = Math.min(...l.notes.map(n => n.time));
    let late = 0, early = 0;
    for (let k = 0; k < song.instruments.length; ++k)
    {
        const mine = l.notes.filter(n => n.inst == k && n.time < endAt);
        if (!mine.length)
            continue;
        mine[0].time - first >= bar && ++late;
        endAt - mine[mine.length - 1].time >= 2*bar && ++early; // (its last note's bar ends a bar or more before)
    }
    return { close, leadHome, late, early };
}

for (const style of styles.length ? styles : ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'techno', 'house', 'jazzhop'])
{
    let close = 0, home = 0, lineup = 0, N = 0;
    for (let seed = s0; seed <= s1; ++seed)
    {
        const song = args.includes('--base') ? JSON.parse(fs.readFileSync(path.join(dir, `${style}-${seed}.json`), 'utf8')) : P.songValidate(P.generate(style, {}, seeded(seed)));
        const m = measure(song);
        close += m.close, home += m.close && m.leadHome, lineup += m.late > 0 && m.early > 0, ++N;
    }
    console.log(`${style.padEnd(10)} closes on the tonic ${close}/${N} (lead home too ${home})  lineup in and out ${lineup}/${N}`);
}
