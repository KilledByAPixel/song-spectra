'use strict';

// Calibrates the writing metrics (tools/writing.js) against the rules frozen in
// docs/gates/pass-3-writing-metrics.md: each metric must catch its planted defect, and each
// adversarial cheat must trip a fail threshold or be named as a blind spot.
//   node tools/calibrate-writing.js      writes docs/gates/pass-3-writing-calibration.md
const fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('../tests/load.js');
const P = loadAll(['generate']);
const { analyse, metricRules } = require('./writing.js');

const seeds = [1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009, 1010];
const clone = x => JSON.parse(JSON.stringify(x));
const melodyOf = s => s.edit.style == 'piano' ? [1] : [5];
const accompOf = s => s.edit.style == 'piano' ? [0] : [4, 6];
const barStepsOf = s => (s.beatsPerBar || 4)*(s.stepsPerBeat || 4);
const melodyPatterns = s => s.patterns.filter(p => melodyOf(s).includes(p.inst));

// ---- planted defects, in the song file ----
const plant = {
    cadence: s =>
    {
        const b = barStepsOf(s);
        for (const p of melodyPatterns(s))
            for (let span = 0; span < p.bars; span += 4)
            {
                const inSpan = p.notes.filter(n => n[0] >= span*b && n[0] < (span + 4)*b);
                inSpan.length && (inSpan.reduce((a, n) => n[0] > a[0] ? n : a)[1] += 1);
            }
        return s;
    },
    collide: s => (accompOf(s).forEach(i => s.instruments[i].octave = (s.instruments[i].octave || 0) + 2), s),
    mud: s => (accompOf(s).forEach(i => s.instruments[i].octave = (s.instruments[i].octave || 0) - 1), s),
    rest: s =>
    {
        for (const p of melodyPatterns(s))
        {
            const sorted = p.notes.slice().sort((a, b) => a[0] - b[0]);
            sorted.forEach((n, k) => n[2] = (k + 1 < sorted.length ? sorted[k + 1][0] : p.bars*barStepsOf(s)) - n[0] || n[2]);
        }
        return s;
    },
    repeat: s =>
    {
        const b = barStepsOf(s);
        for (const p of melodyPatterns(s))
        {
            const first = p.notes.filter(n => n[0] < b);
            p.notes = [];
            for (let bar = 0; bar < p.bars; ++bar)
                first.forEach(n => p.notes.push([n[0] + bar*b, ...n.slice(1)]));
        }
        return s;
    },
    early: s =>
    {
        for (const sec of s.sections)
            sec.patterns = s.patterns.map((_, k) => k);
        return s;
    },
    dynamics: s => (melodyPatterns(s).forEach(p => p.notes.forEach(n => n[3] = .7)), s),
};
plant.distinct4 = plant.repeat;

// ---- in the laid-out notes (what a song file cannot state directly) ----
const block = (n, barSteps) => Math.floor(n.start/barSteps/4);
// v2 plantings (overnight-2-writing-metrics-v2.md): the last melody note of each section-aligned
// phrase (cadence2), or of each designed close (cadenceHome2), a semitone up
const lastOfPhrases = (notes, { roles, barSteps, sections }, closesOnly) =>
{
    for (const s of sections)
        for (let p = s.start; p < s.end; p += 4*barSteps)
        {
            const end = Math.min(s.end, p + 4*barSteps);
            if (closesOnly && (end != s.end || s.chords[(Math.round((s.end - s.start)/barSteps) - 1) % s.chords.length] != 0))
                continue;
            const last = notes.filter(n => roles.melody.includes(n.inst) && n.start >= p && n.start < end).pop();
            last && (last.pitch += 1);
        }
};
const transforms = {
    cadence2: (notes, ctx) => lastOfPhrases(notes, ctx, false),
    cadenceHome2: (notes, ctx) => lastOfPhrases(notes, ctx, true),
    flips: (notes, { barSteps }) => notes.forEach(n => n.vel = block(n, barSteps)%2 ? 1 : .2),
    // cheats
    consonant: (notes, { roles }) =>
    {
        const acc = notes.filter(n => roles.accomp.includes(n.inst));
        for (const n of notes.filter(n => roles.melody.includes(n.inst)))
        {
            const under = acc.filter(a => a.start <= n.start && n.start < a.soundEnd).map(a => ((Math.round(a.pitch)%12) + 12)%12);
            if (!under.length) continue;
            let best = n.pitch, d = 99;
            for (let k = -6; k <= 6; ++k)
                under.includes(((Math.round(n.pitch + k)%12) + 12)%12) && Math.abs(k) < d && (d = Math.abs(k), best = Math.round(n.pitch) + k);
            n.pitch = best;
        }
    },
    restQuota: (notes, { roles, barSteps, spb }) =>
    {
        for (let i = notes.length - 1; i >= 0; --i)
        {
            const n = notes[i];
            if (!roles.melody.includes(n.inst)) continue;
            const barEnd = (Math.floor(n.start/barSteps) + 1)*barSteps, cut = barEnd - spb;
            if (n.start >= cut) notes.splice(i, 1);
            else n.keyEnd = Math.min(n.keyEnd, cut), n.soundEnd = Math.min(n.soundEnd, cut);
        }
    },
    quiet: notes => notes.forEach(n => n.vel *= .3),
    alternating: (notes, { barSteps }) => notes.forEach(n => n.vel = block(n, barSteps)%2 ? 1 : .2),
    loop4: (notes, { roles, barSteps }) =>
    {
        const mel = notes.filter(n => roles.melody.includes(n.inst)), first = mel.filter(n => n.start < 4*barSteps && n.start >= 0);
        const startBar = mel.length ? Math.floor(Math.min(...mel.map(n => n.start))/barSteps/4)*4 : 0,
            src = mel.filter(n => n.start >= startBar*barSteps && n.start < (startBar + 4)*barSteps);
        for (let i = notes.length - 1; i >= 0; --i)
            roles.melody.includes(notes[i].inst) && notes[i].start >= (startBar + 4)*barSteps && notes.splice(i, 1);
        const end = Math.max(...notes.map(n => n.start)) + 1;
        for (let at = (startBar + 4)*barSteps; at < end; at += 4*barSteps)
            src.forEach(n => notes.push({ ...n, start: n.start - startBar*barSteps + at, keyEnd: n.keyEnd - startBar*barSteps + at, soundEnd: n.soundEnd - startBar*barSteps + at }));
        notes.sort((a, b) => a.start - b.start);
    },
};

const defectDir = k => metricRules[k].better == 'low' ? 1 : metricRules[k].better == 'high' ? -1 : (k == 'rest' ? -1 : 1);

function run()
{
    const lines = ['# Pass 3 writing metrics: calibration', '', `Run ${new Date().toISOString()} on development seeds ${seeds[0]}–${seeds[seeds.length - 1]}, by \`tools/calibrate-writing.js\`,`,
        'against the rules frozen in `pass-3-writing-metrics.md` (moved in the defect direction in ≥ 9/10, and fails its',
        'threshold in ≥ 8/10). A metric that fails is disabled as a gate.', ''];
    const verdicts = {};
    for (const style of ['piano', 'synthwave'])
    {
        lines.push(`## ${style}`, '', '| Metric | Planted | Moved (of 10) | Fails threshold (of 10) | Base median → planted median | Verdict |', '|---|---|---|---|---|---|');
        const base = seeds.map(s => P.generate(style, {}, seeded(s))), baseM = base.map(s => analyse(s));
        const cases = [['cadence', 'last note of each phrase +1 degree'], ['collide', 'accompaniment +2 octaves'], ['mud', 'accompaniment −1 octave'],
            ['rest', 'legato fill'], ['repeat', 'every bar = the first'], ['distinct4', 'every bar = the first'], ['early', 'everything in every section'],
            ['dynamics', 'melody velocities .7'], ['flips', 'alternating .2/1 blocks (layout)']];
        for (const [k, what] of cases)
        {
            const planted = base.map((s, i) => plant[k] ? analyse(plant[k](clone(s))) : analyse(s, { transform: transforms[k] }));
            let moved = 0, failing = 0;
            planted.forEach((m, i) =>
            {
                const a = baseM[i][k], b = m[k];
                if (a == null || b == null) return;
                (b - a)*defectDir(k) > 1e-9 && ++moved;
                metricRules[k].fail(b) && ++failing;
            });
            const med = xs => { const s = xs.filter(x => x != null).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length/2)].toFixed(2) : '-'; };
            const ok = moved >= 9 && failing >= 8;
            verdicts[style + ' ' + k] = ok;
            lines.push(`| ${k} | ${what} | ${moved} | ${failing} | ${med(baseM.map(m => m[k]))} → ${med(planted.map(m => m[k]))} | ${ok ? 'pass' : '**FAIL: disabled as a gate**'} |`);
        }
        lines.push('', '**Cheats.** A metric is listed as rewarding a cheat if the cheat moves it the "better" way in ≥ 5/10 seeds. The cheat is caught if it trips any fail threshold on ≥ 8/10.', '',
            '| Cheat | Rewarded by | Trips a fail (of 10) | Caught? |', '|---|---|---|---|');
        for (const [c, what] of [['consonant', 'melody snapped to accompaniment tones'], ['restQuota', 'a one-beat rest closing every bar'], ['quiet', 'all velocities × .3'],
            ['alternating', 'alternating .2/1 4-bar blocks'], ['loop4', 'the first 4 melody bars looped']])
        {
            const cheated = base.map(s => analyse(s, { transform: transforms[c] }));
            const rewarded = [], tripsBase = baseM.map(m => Object.keys(metricRules).filter(k => m[k] != null && metricRules[k].fail(m[k])));
            for (const k of Object.keys(metricRules))
            {
                let better = 0;
                cheated.forEach((m, i) => { const a = baseM[i][k], b = m[k]; a != null && b != null && (b - a)*defectDir(k) < -1e-9 && ++better; });
                better >= 5 && rewarded.push(k);
            }
            // trips: a fail the song did not already have
            const trips = cheated.filter((m, i) => Object.keys(metricRules).some(k => m[k] != null && metricRules[k].fail(m[k]) && !tripsBase[i].includes(k))).length;
            lines.push(`| ${what} | ${rewarded.join(', ') || '—'} | ${trips} | ${trips >= 8 ? 'yes' : '**no: blind spot**'} |`);
        }
        lines.push('');
    }
    const failed = Object.entries(verdicts).filter(([, ok]) => !ok).map(([k]) => k);
    lines.push('## Result', '', failed.length ? `Disabled as gates (failed calibration): ${failed.join(', ')}. Their numbers stay in reports as descriptions only.` : 'Every metric passed its calibration.');
    fs.writeFileSync(path.join(__dirname, '../docs/gates/pass-3-writing-calibration.md'), lines.join('\n') + '\n');
    console.log(lines.join('\n'));
}

// the v2 metrics alone (node tools/calibrate-writing.js --v2): the same rules, their own record,
// so the Pass 3 calibration stays as it was run
function runV2()
{
    const lines = ['# Writing metrics v2: calibration', '', `Run ${new Date().toISOString()} on development seeds ${seeds[0]}–${seeds[seeds.length - 1]}, by \`tools/calibrate-writing.js --v2\`,`,
        'against the rules frozen in `overnight-2-writing-metrics-v2.md` (moved in the defect direction in ≥ 9/10, and fails its',
        'threshold in ≥ 8/10). A metric that fails is disabled as a gate.', ''];
    const failed = [];
    for (const style of ['piano', 'synthwave'])
    {
        lines.push(`## ${style}`, '', '| Metric | Planted | Moved (of 10) | Fails threshold (of 10) | Base median → planted median | Verdict |', '|---|---|---|---|---|---|');
        const base = seeds.map(s => P.generate(style, {}, seeded(s))), baseM = base.map(s => analyse(s));
        for (const [k, what] of [['cadence2', 'last note of each section-aligned phrase +1 semitone'], ['cadenceHome2', 'last note of each designed close +1 semitone']])
        {
            const planted = base.map(s => analyse(s, { transform: transforms[k] }));
            let moved = 0, failing = 0, counted = 0;
            planted.forEach((m, i) =>
            {
                const a = baseM[i][k], b = m[k];
                if (a == null || b == null) return;
                ++counted;
                (b - a)*defectDir(k) > 1e-9 && ++moved;
                metricRules[k].fail(b) && ++failing;
            });
            const med = xs => { const s = xs.filter(x => x != null).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length/2)].toFixed(2) : '-'; };
            const ok = moved >= 9 && failing >= 8;
            ok || failed.push(style + ' ' + k);
            lines.push(`| ${k} | ${what} | ${moved}${counted < 10 ? ` (of ${counted} with a value)` : ''} | ${failing} | ${med(baseM.map(m => m[k]))} → ${med(planted.map(m => m[k]))} | ${ok ? 'pass' : '**FAIL: disabled as a gate**'} |`);
        }
        lines.push('');
    }
    lines.push('## Result', '', failed.length ? `Disabled as gates (failed calibration): ${failed.join(', ')}. Their numbers stay in reports as descriptions only.` : 'Both v2 metrics passed their calibration.');
    fs.writeFileSync(path.join(__dirname, '../docs/gates/overnight-2-writing-calibration.md'), lines.join('\n') + '\n');
    console.log(lines.join('\n'));
}

process.argv.includes('--v2') ? runV2() : run();
