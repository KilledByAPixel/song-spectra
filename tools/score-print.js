'use strict';

// A song as a score a musician can read in text. It prints the VALIDATED, FULLY EXPANDED LAYOUT the bake renders (songLayout
// of songValidate, and the bake's own pedal releases, musicPedalReleases), never a blueprint.
//   node tools/score-print.js piano 301             a generated song (style, seed)
//   node tools/score-print.js song.json             a saved song
//   options: --expand all | sections (default: each section's first appearance) | 5-12
//            --section-bars N   (with sections: at most N bars of each)
//            --no-summary
//
// WHAT IT SHOWS
//   header    tempo, metre, key and scale, form with bar numbers, where it loops
//   summary   a line a bar: section, the stored chord degree ("intent": section.chords, a scale
//             degree only, no chord quality), the SOUNDING harmony at the downbeat (inferred
//             from the pitches actually sounding, pedal included), the melody's first/last
//             and range, rests, dynamics, flags
//   bars      every voice's notes, as  beat.sixteenth pitch:length  (length in sixteenths;
//             "→" when it rings on past the bar line by its key, "~" by the pedal), the pedal's
//             intervals, and at each strong beat what is sounding; drums as 16-step grids
//
// FLAGS (detectors, not verdicts: each names the bar and beat, to check against the layout)
//   COLLIDE  an accompaniment or bass note held at or above a melody note's pitch, or a
//            semitone under it, when the melody note starts
//   BLEED    at a strong beat, a note held only by the pedal whose pitch class is not among
//            the pitches whose keys are down: the last chord ringing into the next
//   BLUR     at a strong beat, two pitches a semitone or tone apart ringing together above
//            middle C, one of them only by the pedal
//   LONG     a note longer than two bars
//
// Pitch names: layout pitch 0 is A3 (MIDI 57). Sharps are written #.

const fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('../tests/load.js');
const P = loadAll(['generate', 'songValidate', 'songLayout', 'musicPedalReleases', 'instrumentInfo', 'musicScaleOf', 'musicKeyName']);

const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const pitchName = p => { const m = 57 + Math.round(p); return names[(m%12 + 12)%12] + (Math.floor(m/12) - 1); };
const pcOf = p => ((57 + Math.round(p))%12 + 12)%12;

// a chord name for a set of pitch classes and a bass: the best-fitting triad or seventh
const chordShapes = [['5', [0, 7]], ['', [0, 4, 7]], ['m', [0, 3, 7]], ['dim', [0, 3, 6]], ['aug', [0, 4, 8]], ['sus4', [0, 5, 7]], ['sus2', [0, 2, 7]],
    ['7', [0, 4, 7, 10]], ['maj7', [0, 4, 7, 11]], ['m7', [0, 3, 7, 10]], ['m7b5', [0, 3, 6, 10]], ['6', [0, 4, 7, 9]], ['m6', [0, 3, 7, 9]]];
function chordName(pcs, bassPc)
{
    if (!pcs.size)
        return '—';
    let best = null;
    for (let root = 0; root < 12; ++root)
        for (const [suffix, shape] of chordShapes)
        {
            const tones = new Set(shape.map(i => (root + i)%12));
            let hit = 0, extra = 0;
            for (const pc of pcs)
                tones.has(pc) ? ++hit : ++extra;
            const missing = tones.size - hit, score = hit*3 - extra*2 - missing*2 - (shape.length > 3 ? .5 : 0) + (root == bassPc ? 1 : 0);
            (!best || score > best.score) && (best = { score, name: names[root] + suffix, root, extra, missing });
        }
    const slash = bassPc != null && bassPc != best.root ? '/' + names[bassPc] : '';
    return best.name + slash + (best.extra ? ` (+${best.extra})` : '');
}

// the band styles (src/generator/studio.js): 10 slots (older songs 8 to 13), 0 kick, 1 snare, 2 hat, 3 perc,
// 4 bass, 5 lead, 6 chords, 7 counter, 8 riser, 9 second voice, 10 the pad of a pumping song, 11-12 events
const bandStyles = new Set(['techno', 'piano', 'synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'house', 'jazzhop']);
const bandNames = ['kick', 'snare', 'hat', 'perc', 'bass', 'lead', 'chords', 'counter', 'riser', 'second', 'pad', 'event', 'event2'];

// the roles of a song's instruments: melody, bass, accompaniment (chord support: the inferred
// harmony is the accompaniment and the bass), counter and second voice (their own lines, never
// chord support), other (pitched but not harmony: riser, pad, events), drums
function rolesOf(v)
{
    const style = v.edit && v.edit.style, info = v.instruments.map(P.instrumentInfo);
    if (style == 'piano' && v.instruments.length == 2) // (two hands and nothing else: a song written by hand)
        return { 0: 'LH', 1: 'RH', melody: [1], accomp: [0], bass: [0], drums: [] };
    // (an eight-slot song from before the riser, second voice and pad: as it always printed)
    if (v.instruments.length == 8 && style && style != 'techno')
        return { 0: 'kick', 1: 'snare', 2: 'hat', 3: 'perc', 4: 'bass', 5: 'lead', 6: 'chords', 7: 'counter',
            melody: [5], accomp: [6, 7], bass: [4], drums: [0, 1, 2, 3] };
    if (bandStyles.has(style) && v.instruments.length >= 8)
    {
        const roles = { melody: [5], accomp: [6], bass: [4], counter: [7], second: [], other: [], drums: [0, 1, 2, 3] };
        v.instruments.forEach((inst, k) => roles[k] = bandNames[k] || inst.type + k);
        for (let k = 8; k < v.instruments.length; ++k)
            info[k].drum ? roles.drums.push(k) : k == 9 ? roles.second.push(k) : roles.other.push(k);
        return roles;
    }
    // anything else: by type and register
    const roles = { melody: [], accomp: [], bass: [], drums: [] };
    v.instruments.forEach((inst, k) => { roles[k] = inst.type + k; (info[k].drum ? roles.drums : roles.accomp).push(k); });
    return roles;
}

function printScore(song, options = {})
{
    const v = P.songValidate(song), l = P.songLayout(v), release = P.musicPedalReleases(v, l),
        st = l.stepSamples, barSteps = l.barSteps, spb = v.stepsPerBeat, bars = Math.round(l.length/st/barSteps),
        roles = rolesOf(v), drum = v.instruments.map(i => P.instrumentInfo(i).drum), out = [];
    // each note on the grid: start and end in steps (key), and where it truly stops sounding
    const notes = l.notes.filter(n => v.instruments[n.inst].vol).map(n =>
    {
        const keyEnd = n.step + Math.round(l.stepAt(n.time + n.length) - l.stepAt(n.time)),
            soundEnd = release.has(n) ? n.step + Math.round(l.stepAt(release.get(n)) - l.stepAt(n.time)) : keyEnd;
        return { ...n, start: n.step, keyEnd, soundEnd, name: pitchName(n.pitch) };
    });
    const sectionAt = [];
    l.sections.forEach((s, k) =>
    {
        const from = Math.round(s.start/st/barSteps), to = Math.round(s.end/st/barSteps), sec = v.sections[s.section];
        for (let b = from; b < to; ++b)
            sectionAt[b] = { name: sec.name || 'section ' + s.section, index: s.section, position: k, bar: b - from, bars: to - from, chords: sec.chords, gain: sec.gain };
    });
    const loopBar = Math.round(l.loopStart/st/barSteps);
    const pos = step => { const inBar = step%barSteps; return `${Math.floor(inBar/spb) + 1}${inBar%spb ? '.' + (inBar%spb + 1) : ''}`; };
    const dyn = vel => vel < .3 ? 'pp' : vel < .42 ? 'p' : vel < .55 ? 'mp' : vel < .68 ? 'mf' : vel < .8 ? 'f' : 'ff';

    // what sounds at a step: key held, or held only by the pedal
    const soundingAt = step => notes.filter(n => !drum[n.inst] && n.start <= step && step < n.soundEnd)
        .map(n => ({ ...n, byPedal: step >= n.keyEnd }));
    // the harmony of a window [from, to): the accompaniment and bass sounding in it (an
    // arpeggio's notes all count), named over its lowest note; the melody is left out
    const harmonic = k => roles.accomp.includes(k) || roles.bass.includes(k) || !roles.melody.length && !drum[k];
    const harmonyOf = (from, to) =>
    {
        const now = notes.filter(n => harmonic(n.inst) && !drum[n.inst] && n.start < to && n.soundEnd > from);
        if (!now.length)
            return '—';
        const bass = now.filter(n => n.start <= from).reduce((a, n) => !a || n.pitch < a.pitch ? n : a, null) || now.reduce((a, n) => n.pitch < a.pitch ? n : a);
        return chordName(new Set(now.map(n => pcOf(n.pitch))), pcOf(bass.pitch));
    };
    const halfBar = v.beatsPerBar % 2 ? barSteps : barSteps/2;

    // the flags of a bar
    function flagsOf(b)
    {
        const flags = [], first = b*barSteps, strong = [0, ...(v.beatsPerBar == 4 ? [2*spb] : v.beatsPerBar == 6 ? [3*spb] : [])].map(s => first + s);
        for (const n of notes.filter(n => roles.melody.includes(n.inst) && n.start >= first && n.start < first + barSteps))
            for (const a of notes.filter(a => (roles.accomp.includes(a.inst) || roles.bass.includes(a.inst)) && a.inst != n.inst && a.start <= n.start && n.start < a.keyEnd))
                if (a.pitch >= n.pitch - 1)
                    flags.push(`COLLIDE ${pos(n.start)}: ${roles[a.inst] || a.inst} ${a.name} vs ${roles[n.inst] || n.inst} ${n.name}`);
        for (const s of strong)
        {
            const now = soundingAt(s), keys = new Set(now.filter(n => !n.byPedal).map(n => pcOf(n.pitch)));
            for (const n of now.filter(n => n.byPedal && keys.size && !keys.has(pcOf(n.pitch))))
                flags.push(`BLEED ${pos(s)}: ${n.name} (struck ${Math.floor(n.start/barSteps) + 1}:${pos(n.start)})`);
            const high = now.filter(n => n.pitch >= 3).sort((x, y) => x.pitch - y.pitch);
            for (let i = 1; i < high.length; ++i)
                if (high[i].pitch - high[i - 1].pitch <= 2 && high[i].pitch != high[i - 1].pitch && (high[i].byPedal || high[i - 1].byPedal))
                    flags.push(`BLUR ${pos(s)}: ${high[i - 1].name}+${high[i].name}`);
        }
        for (const n of notes.filter(n => n.start >= first && n.start < first + barSteps && n.keyEnd - n.start > 2*barSteps))
            flags.push(`LONG ${pos(n.start)}: ${n.name} ${n.keyEnd - n.start}`);
        return [...new Set(flags)];
    }

    // ---- header ----
    const scale = P.musicScaleOf(v.scale) || v.scale.join(',');
    out.push(`SCORE ${v.name || '(untitled)'}${v.edit ? ` — ${v.edit.style}` : ''}   ${v.bpm} bpm, ${v.beatsPerBar}/4, ${P.musicKeyName(v.key)} ${scale}${v.swing ? ', swing ' + v.swing.toFixed(2) : ''}`);
    out.push('FORM  ' + l.sections.map(s => { const b = Math.round(s.start/st/barSteps) + 1; return `${v.sections[s.section].name || 's' + s.section}@${b}(${Math.round((s.end - s.start)/st/barSteps)})`; }).join(' ') + `   loops to bar ${loopBar + 1}`);
    out.push('VOICES ' + v.instruments.map((i, k) => i.type == 'none' ? null : `${k}:${roles[k] || k}=${i.type}${i.octave ? (i.octave > 0 ? '+' : '') + i.octave + 'oct' : ''}`).filter(Boolean).join(' '));
    out.push('KEY   pitch names are sounding pitches; "intent" is section.chords (a scale degree, no quality); "harm" is inferred from what sounds');

    // ---- summary ----
    if (options.summary !== false)
    {
        out.push('', 'SUMMARY  bar | section | intent | harm (each half bar) | melody first..last [low-high] notes/rests | dyn | flags');
        for (let b = 0; b < bars; ++b)
        {
            const s = sectionAt[b] || {}, first = b*barSteps, mel = notes.filter(n => roles.melody.includes(n.inst) && n.start >= first && n.start < first + barSteps);
            const harm = harmonyOf(first, first + halfBar) + (halfBar < barSteps ? " | " + harmonyOf(first + halfBar, first + barSteps) : "");
            let rest = 0;
            for (let t = first; t < first + barSteps; ++t)
                notes.some(n => roles.melody.includes(n.inst) && n.start <= t && t < n.keyEnd) || ++rest;
            const melody = mel.length ? `${mel[0].name}..${mel[mel.length - 1].name} [${pitchName(Math.min(...mel.map(n => n.pitch)))}-${pitchName(Math.max(...mel.map(n => n.pitch)))}] ${mel.length}/${rest}r` : `— ${rest}r`;
            const vel = mel.length ? mel.reduce((a, n) => a + n.vel, 0)/mel.length : 0, flags = flagsOf(b);
            out.push(`${String(b + 1).padStart(3)} ${b == loopBar ? '↻' : ' '}| ${(s.name || '').padEnd(8)} ${String(s.bar + 1).padStart(2)}/${s.bars} | ${String(s.chords ? s.chords[s.bar%s.chords.length] : '').padStart(3)} | ${harm.padEnd(16)} | ${melody.padEnd(30)} | ${mel.length ? dyn(vel) : '  '}${s.gain ? ' g' + (s.gain[0] + (s.gain[1] - s.gain[0])*s.bar/s.bars).toFixed(2) : ''} | ${flags.length ? flags.length + ' flag' + (flags.length > 1 ? 's' : '') : ''}`);
        }
    }

    // ---- expanded bars ----
    let expand = [];
    const e = options.expand || 'sections';
    if (e == 'all')
        expand = [...Array(bars).keys()];
    else if (e == 'sections')
    {
        const seen = new Set;
        for (let b = 0; b < bars; ++b)
            sectionAt[b] && !seen.has(sectionAt[b].index) && (seen.add(sectionAt[b].index), expand.push(...Array.from({ length: Math.min(sectionAt[b].bars, options.sectionBars || 64) }, (_, k) => b + k)));
    }
    else
        for (const part of String(e).split(','))
        {
            const [a, z = a] = part.split('-').map(Number);
            for (let b = a; b <= z; ++b) expand.push(b - 1);
        }
    expand = [...new Set(expand)].filter(b => b >= 0 && b < bars).sort((a, b) => a - b);

    for (const b of expand)
    {
        const s = sectionAt[b] || {}, first = b*barSteps, last = first + barSteps;
        out.push('', `bar ${b + 1}  [${s.name} ${s.bar + 1}/${s.bars}]  intent ${s.chords ? s.chords[s.bar%s.chords.length] : '-'}`);
        // drums: 16-step grids
        for (const k of roles.drums)
        {
            const hits = notes.filter(n => n.inst == k && n.start >= first && n.start < last);
            if (!hits.length)
                continue;
            const grid = Array(barSteps).fill('.');
            hits.forEach(n => grid[n.start - first] = n.vel > .85 ? 'X' : 'x');
            out.push(`  ${String(roles[k]).padEnd(7)} ${grid.join('')}`);
        }
        // pitched voices, highest role first
        const order = [...roles.melody, ...(roles.counter || []), ...(roles.second || []), ...roles.accomp.filter(k => !roles.melody.includes(k)), ...(roles.other || []),
            ...roles.bass.filter(k => !roles.accomp.includes(k) && !roles.melody.includes(k))].filter(k => !options.voices || options.voices.includes(k));
        for (const k of order)
        {
            const own = notes.filter(n => n.inst == k && n.start >= first && n.start < last),
                carried = notes.filter(n => n.inst == k && n.start < first && n.soundEnd > first);
            if (!own.length && !carried.length)
                continue;
            // notes struck together for the same length print as one chord: low+mid+high
            const groups = new Map;
            for (const n of own)
            {
                const key = n.start + '/' + n.keyEnd + '/' + n.soundEnd;
                groups.has(key) ? groups.get(key).push(n) : groups.set(key, [n]);
            }
            const tokens = [...carried.map(n => `(${n.name}${n.keyEnd > first ? '' : '~'})`),
                ...[...groups.values()].map(g => { const n = g[0]; return `${pos(n.start)} ${g.sort((a, b) => a.pitch - b.pitch).map(x => x.name).join('+')}:${n.keyEnd - n.start}${n.keyEnd > last ? '→' : n.soundEnd > last ? '~' : ''}`; })];
            // a dense line (an arpeggio, a bass bounce) folds after 12 notes
            for (let i = 0; i < tokens.length; i += 12)
                out.push(`  ${(i ? '' : String(roles[k] || k)).padEnd(7)} ${tokens.slice(i, i + 12).join('  ')}`);
        }
        // the pedal, and what sounds at the strong beats
        const pedals = Object.values(l.pedals).flat().map(([a, z]) => [Math.round(l.stepAt(a)), Math.round(l.stepAt(z))]).filter(([a, z]) => a < last && z > first);
        pedals.length && out.push(`  pedal   ${pedals.map(([a, z]) => `↓${a < first ? '(on)' : pos(a)}–${z > last ? '(on)' : z == last ? 'end' : pos(z)}`).join(' ')}`);
        const strong = [0, ...(v.beatsPerBar == 4 ? [2*spb] : [])].map(t => first + t);
        out.push('  sounds  ' + strong.map(t =>
        {
            const now = soundingAt(t), bass = now.length ? now.reduce((a, n) => n.pitch < a.pitch ? n : a) : null;
            return `${pos(t)}: ${harmonyOf(t, t + halfBar)} = ${now.sort((x, y) => x.pitch - y.pitch).map(n => n.name + (n.byPedal ? '*' : '')).join(' ') || '—'}`;
        }).join('   ') + '   (* pedal only)');
        for (const f of flagsOf(b))
            out.push('  ! ' + f);
    }
    return out.join('\n');
}

module.exports = { printScore, pitchName, chordName, rolesOf, bandStyles };

if (require.main == module)
{
    const args = process.argv.slice(2), opt = {};
    for (let i = 0; i < args.length; ++i)
        args[i] == '--expand' ? opt.expand = args[++i] : args[i] == '--section-bars' ? opt.sectionBars = +args[++i] : args[i] == '--no-summary' && (opt.summary = false);
    const plain = args.filter((a, i) => !a.startsWith('--') && args[i - 1] != '--expand' && args[i - 1] != '--section-bars');
    if (!plain.length || !plain[0].endsWith('.json') && !(bandStyles.has(plain[0]) && +plain[1] >= 0))
        console.error(`usage: node tools/score-print.js <style> <seed> | <song.json> [--expand all|sections|5-12] [--section-bars N] [--no-summary]\nstyles: ${[...bandStyles].join(', ')}`), process.exit(1);
    const song = plain[0].endsWith('.json') ? JSON.parse(fs.readFileSync(plain[0], 'utf8')) : P.generate(plain[0], {}, seeded(+plain[1]));
    console.log(printScore(song, opt));
}
