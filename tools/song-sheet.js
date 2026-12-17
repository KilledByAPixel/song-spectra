'use strict';

// A song as a text sheet and a picture, for someone who cannot hear it (docs/plan-overnight-6.md, A4).
//   node tools/song-sheet.js <style> <seed> [--tree DIR] [--out DIR] [--no-audio]
//     writes <style>-<seed>.txt and .png to renders/overnight-6/sheets/ (or --out).
//     --tree DIR   generate and bake with another checkout's src (through its tests/load.js)
//     --no-audio   the text sheet only, without its measured table: no bake
// const { sheetText, songPicture, songAudio, benchPiano, loadTree } = require('./song-sheet.js')
//   sheetText(song, P, audio?) -> string      songPicture(song, P, audio?) -> Buffer (PNG)
//   songAudio(song, P): the bakes both use (pass it to both, else songPicture bakes its own)
//   P: the player's functions; loadTree(DIR).P has them all. The bench plays a piano on the
//   synth (mpiano) by default: benchPiano(song, P) does that, and the CLI calls it.
//
// Everything is read from the validated song, its songLayout and musicBake: no generator internals
// but the order of the instrument slots, for their names. Fields that are not there yet
// (section.auto, section.key, instrument.move, any new one) are printed when they are.
//
// THE SOLOS: every instrument but one is off, but a kick (it ducks others), a choke or pedal group's
// and one with reverb (it sets the tail's length) are only turned down by 180 dB, since the bake
// leaves an instrument at 0 out of those; drive, glue, dust and wobble off and the limiter out of reach,
// and the finish's fixed gain taken out: so a lane is an instrument's own level as it enters the
// master bus, with its sends, pan, chorus and curves. The first bake keeps every instrument's
// finished track (options.stems), so a solo only mixes again.

const fs = require('fs'), path = require('path'), zlib = require('zlib');
const root = path.join(__dirname, '..'), rate = 44100;

///////////////////////////////////////////////////////////////////////////////
// loading

const wanted = ['generate', 'songValidate', 'songLayout', 'instrumentInfo', 'instrumentType', 'musicBake', 'musicRegisterPack', 'musicScaleOf', 'musicScaleNames'];

// a checkout's functions (one it does not have is null) and its seeded random function
function loadTree(dir = root, packs = true)
{
    const L = require(path.resolve(dir, 'tests/load.js')),
        P = L.loadAll(wanted.map(n => `${n}: typeof ${n} == 'undefined' ? null : ${n}`));
    if (packs && P.musicRegisterPack)
        for (const from of [path.join(root, 'packs'), path.join(dir, 'packs')]) // (the tree's own win)
            for (const f of fs.existsSync(from) ? fs.readdirSync(from).filter(f => f.endsWith('.mgpk')) : [])
                try { P.musicRegisterPack(fs.readFileSync(path.join(from, f))); }
                catch (e) {} // (an older tree does not take every pack)
    return { P, seeded: L.seeded };
}

// the song as the bench plays it by default: pianos on the synthesized one
function benchPiano(song, P)
{
    const c = JSON.parse(JSON.stringify(song));
    if (!P.instrumentType || P.instrumentType('mpiano'))
        c.instruments.forEach(i => i.type == 'piano' && (i.type = 'mpiano', delete i.pack));
    return c;
}

///////////////////////////////////////////////////////////////////////////////
// names

const sharps = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
    flats = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'],
    bandRoles = ['kick', 'snare', 'hat', 'perc', 'bass', 'lead', 'chords', 'counter', 'riser', 'second', 'texture', 'events'],
    technoRoles = ['kick', 'snare', 'hat', 'bass', 'lead', 'lead2', 'pad', 'openhat', 'riser'];
const mod12 = x => (Math.round(x)%12 + 12)%12, pcOf = pitch => mod12(57 + pitch); // (pitch 0 is A3)

// sharps or flats: whichever spells the scale on more letters (then by the key's habit)
function spelling(key, scale)
{
    const tonic = mod12(9 + key), letters = list => new Set(scale.map(s => list[(tonic + s)%12][0])).size;
    if (letters(flats) != letters(sharps))
        return letters(flats) > letters(sharps) ? flats : sharps;
    return [5, 10, 3, 8, 1].includes(tonic) || scale.includes(3) && [0, 7].includes(tonic) ? flats : sharps;
}
function rolesOf(v)
{
    const style = v.edit && v.edit.style, list = style == 'piano' ? ['LH', 'RH'] : style == 'techno' ? technoRoles : style ? bandRoles : [];
    return v.instruments.map((inst, k) => list[k] || 'part' + k);
}

// the best-fitting chord for how strongly each pitch class sounds (weights), over a bass
const chordShapes = [['5', [0, 7]], ['', [0, 4, 7]], ['m', [0, 3, 7]], ['dim', [0, 3, 6]], ['aug', [0, 4, 8]], ['sus4', [0, 5, 7]], ['sus2', [0, 2, 7]],
    ['7', [0, 4, 7, 10]], ['maj7', [0, 4, 7, 11]], ['m7', [0, 3, 7, 10]], ['m7b5', [0, 3, 6, 10]], ['6', [0, 4, 7, 9]], ['m6', [0, 3, 7, 9]]];
function chordName(weights, bass, names)
{
    const top = Math.max(...weights);
    if (!(top > 0))
        return '-';
    const w = weights.map(x => x < .08*top ? 0 : Math.min(1, x/top/.6));
    if (w.filter(x => x).length == 1)
        return names[w.findIndex(x => x)] + '(1)';
    let best = null;
    for (let r = 0; r < 12; ++r)
        for (const [suffix, shape] of chordShapes)
        {
            const tones = shape.map(i => (r + i)%12);
            let score = (r == bass ? .6 : 0) - (shape.length > 3 ? .4 : 0);
            for (let pc = 0; pc < 12; ++pc)
                score += tones.includes(pc) ? 1.5*w[pc] - (w[pc] ? 0 : 1) : -w[pc];
            (!best || score > best.score) && (best = { score, r, suffix });
        }
    return names[best.r] + best.suffix + (bass >= 0 && bass != best.r ? '/' + names[bass] : '');
}

///////////////////////////////////////////////////////////////////////////////
// reading the song

const trim = x => typeof x == 'number' ? +x.toFixed(3) : x;
const show = x => JSON.stringify(x, (k, y) => trim(y));
const clock = s => Math.floor(s/60) + ':' + (s%60).toFixed(1).padStart(4, '0');
const pct = x => Math.round(100*x) + '%';

// section.auto's volume for a part at a bar of its section: its own entries times the whole band's
function autoVol(section, k, bar)
{
    let value = 1;
    for (const a of Array.isArray(section.auto) ? section.auto : [])
        if (a && a.param == 'vol' && (a.inst == k || a.inst == -1 || a.inst === undefined) && Array.isArray(a.points) && a.points.length)
        {
            const p = a.points;
            let i = 0;
            while (i < p.length && p[i][0] <= bar)
                ++i;
            value *= !i ? p[0][1] : i == p.length ? p[i - 1][1] : p[i - 1][1] + (p[i][1] - p[i - 1][1])*(bar - p[i - 1][0])/(p[i][0] - p[i - 1][0] || 1);
        }
    return value;
}

function readSong(song, P)
{
    const v = P.songValidate(song), l = P.songLayout(v), barSteps = l.barSteps, roles = rolesOf(v),
        names = spelling(v.key, v.scale), info = v.instruments.map(P.instrumentInfo),
        stepAt = l.stepAt || (t => t/l.stepSamples);
    let bars = 0;
    const sections = l.sections.map((s, k) =>
    {
        const sec = v.sections[s.section], first = bars;
        bars += sec.bars;
        return { ...s, k, sec, first, bars: sec.bars, name: sec.name || 'section ' + s.section, tonic: v.key + (typeof sec.key == 'number' ? sec.key : 0) };
    });
    const sectionOf = bar => sections.find(s => bar < s.first + s.bars) || sections[sections.length - 1];
    const notes = l.notes.filter(n => v.instruments[n.inst].vol && v.instruments[n.inst].type != 'none').map(n =>
    {
        const bar = Math.floor(n.step/barSteps), s = sectionOf(bar), len = Math.max(1, Math.round(stepAt(n.time + n.length) - stepAt(n.time)));
        return { ...n, bar, at: n.step - bar*barSteps, len, heard: (n.gain === undefined ? 1 : n.gain)*autoVol(s.sec, n.inst, n.step/barSteps - s.first) };
    });
    // each part's bars: its notes by bar, and a signature (what is played, whatever its velocity)
    const parts = v.instruments.map((inst, k) =>
    {
        const own = notes.filter(n => n.inst == k), byBar = Array.from({ length: bars }, () => []), ring = Array(bars).fill(false);
        for (const n of own)
        {
            byBar[n.bar].push(n);
            if (!info[k].drum && (info[k].hold || info[k].damp))
                for (let b = n.bar + 1; b*barSteps < n.step + n.len && b < bars; ++b)
                    ring[b] = true;
        }
        const sign = byBar.map(list => list.map(n => `${n.at},${Math.round(n.pitch)},${info[k].drum ? 0 : n.len}`).sort().join(' '));
        return { k, inst, role: roles[k], info: info[k], notes: own, byBar, ring, sign };
    }).filter(p => p.notes.length);

    // a doubling: a part nearly all of whose notes are another's, at the octave or the unison
    for (const p of parts)
        for (const q of parts)
            if (!p.info.drum && !q.info.drum && q.k < p.k && !q.doubles)
            {
                const other = new Set(q.notes.map(n => n.step + ',' + pcOf(n.pitch)));
                p.notes.filter(n => other.has(n.step + ',' + pcOf(n.pitch))).length >= .9*p.notes.length && p.notes.length >= .7*q.notes.length && (p.doubles = q.role);
            }

    const isLead = p => /^(lead|lead2|RH)$/.test(p.role);
    // the chord sounding from one step to another: the pitched parts but the lead (all, if that leaves none)
    const chordOf = (from, to) =>
    {
        const all = parts.filter(p => !p.info.drum);
        for (const set of [all.filter(p => !isLead(p)), all])
        {
            const w = Array(12).fill(0);
            let low = null;
            for (const p of set)
                for (const n of p.notes)
                {
                    const span = Math.min(to, n.step + Math.max(n.len, 2)) - Math.max(from, n.step);
                    if (span <= 0 || n.heard <= .02)
                        continue;
                    w[pcOf(n.pitch)] += span;
                    n.step <= from + 1 && (low === null || n.pitch < low) && (low = n.pitch);
                }
            if (w.some(x => x))
                return chordName(w, low === null ? -1 : pcOf(low), names);
        }
        return '-';
    };
    // the chord as written in section.chords: a degree spelled by its thirds (seven-note scales), or
    // whatever form a newer song gives it
    const written = (s, bar) =>
    {
        const list = s.sec.chords || [], c = list[bar%list.length],
            degree = typeof c == 'number' ? c : Array.isArray(c) ? c[0] : c && typeof c == 'object' ? c.root ?? c.degree : undefined;
        if (typeof degree != 'number')
            return c === undefined ? '-' : show(c);
        const scale = v.scale, n = scale.length, semi = d => scale[(d%n + n)%n] + 12*Math.floor(d/n);
        let suffix = '';
        if (n == 7 && !v.parallel)
        {
            const third = semi(degree + 2) - semi(degree), fifth = semi(degree + 4) - semi(degree);
            suffix = third == 3 ? fifth == 6 ? 'dim' : 'm' : fifth == 8 ? 'aug' : '';
        }
        return names[pcOf(s.tonic + semi(degree))] + suffix + (typeof c == 'number' ? '' : '{' + show(c).replace(/"/g, '').replace(/^[{\[]|[}\]]$/g, '') + '}');
    };
    // a bar's sounding chords: one, or its two halves' if their roots differ
    const sounding = Array.from({ length: bars }, (_, b) =>
    {
        const whole = chordOf(b*barSteps, (b + 1)*barSteps), half = [0, .5].map(h => chordOf((b + h)*barSteps, (b + h + .5)*barSteps)), head = x => (x.match(/^[A-G][#b]?/) || [''])[0];
        return v.beatsPerBar%2 || head(half[0]) == head(half[1]) || half.some(x => x == '-' || x.endsWith('(1)')) ? whole : half.join(' ');
    });
    // a bar's time in seconds, at its section's own pace (exact for straight time)
    const barTime = bar => { const s = sectionOf(bar); return (s.start + (s.end - s.start)*(bar - s.first)/s.bars)/rate; };
    return { v, l, bars, barSteps, sections, notes, parts, roles, names, isLead, written, sounding, barTime, seconds: l.length/rate };
}

///////////////////////////////////////////////////////////////////////////////
// the text sheet

// the fields every sheet has a place for: any other is printed as it is
const known = { instrument: ['type', 'vol', 'pan', 'echo', 'reverb', 'chorus', 'octave', 'tune', 'knobs', 'vary', 'voiceRev', 'cutoff', 'sweep', 'move'],
    section: ['name', 'bars', 'chords', 'patterns'] };

function sheetText(song, P, audio)
{
    const R = readSong(song, P), { v, l, bars, barSteps, sections, parts, roles, names, isLead } = R, out = [], spb = v.stepsPerBeat;
    const noteName = p => { const m = 57 + Math.round(p); return names[mod12(m)] + (Math.floor(m/12) - 1); };
    const scaleId = P.musicScaleOf && P.musicScaleOf(v.scale), scaleName = scaleId ? P.musicScaleNames && P.musicScaleNames[scaleId] || scaleId : 'scale', tonic = mod12(9 + v.key);
    const head = t => out.push('', '== ' + t + ' ' + '='.repeat(Math.max(3, 96 - t.length)));
    const table = rows =>
    {
        const widths = rows[0].map((_, c) => Math.max(...rows.map(r => String(r[c]).length)));
        rows.forEach(r => out.push('  ' + r.map((x, c) => c == r.length - 1 ? x : String(x).padEnd(widths[c])).join('  ').trimEnd()));
    };

    // ---- header ----
    out.push(`SONG SHEET  ${v.name || '(untitled)'}${v.edit && v.edit.style ? '  [' + v.edit.style + ']' : ''}`);
    out.push(`${+v.bpm.toFixed(2)} bpm   key ${names[tonic]} ${scaleName} (${v.scale.map(s => names[(tonic + s)%12]).join(' ')})   ${v.beatsPerBar}/4, ${spb} steps a beat${v.swing ? ', swing ' + trim(v.swing) : ''}   ${bars} bars   ${clock(R.seconds)} (${R.seconds.toFixed(1)} s)`);
    out.push(`harmony ${v.parallel ? 'parallel (a whole pattern moves by its chord root)' : 'in the scale'}; loop returns to bar ${sections[v.loop] ? sections[v.loop].first + 1 : 1}${v.loopEnd < sections.length ? `, ending from bar ${sections[v.loopEnd].first + 1}` : ', no separate ending'}`);
    out.push('master ' + show(v.master).replace(/[{}"]/g, '').replace(/,/g, '  ').replace(/:/g, ' '));
    out.push('', 'INSTRUMENTS   vol 0-2, pan -1 left to 1 right, sends 0-1; range and notes as played');
    table([['part', 'type', 'vol', 'pan', 'echo', 'reverb', 'chorus', 'cutoff', 'sweep', 'notes', 'range', 'else'], ...v.instruments.map((inst, k) =>
    {
        const p = parts.find(p => p.k == k), rest = Object.keys(inst).filter(x => !known.instrument.includes(x) && inst[x] && !(Array.isArray(inst[x]) && !inst[x].length)).map(x => x + ' ' + show(inst[x]));
        inst.octave && rest.unshift('octave ' + inst.octave);
        inst.tune && rest.push('tune ' + trim(inst.tune));
        p && p.doubles && rest.unshift('DOUBLES ' + p.doubles);
        inst.move && rest.push('moves');
        const range = p ? p.info.drum ? 'drum' : noteName(Math.min(...p.notes.map(n => n.pitch))) + '-' + noteName(Math.max(...p.notes.map(n => n.pitch))) : '-';
        return [k + ' ' + roles[k], inst.type, trim(inst.vol), trim(inst.pan), trim(inst.echo), trim(inst.reverb), trim(inst.chorus || 0), trim(inst.cutoff), trim(inst.sweep),
            p ? p.notes.length : 'SILENT', range, rest.join(', ')];
    })]);
    v.instruments.forEach((inst, k) => inst.move && (Array.isArray(inst.move) ? inst.move : [inst.move]).forEach(m => out.push(`  move ${roles[k]}: ${show(m).replace(/[{}"]/g, '').replace(/,/g, ', ').replace(/:/g, ' ')}`)));

    // ---- facts ----
    head('FACTS');
    const first = parts.map(p => ({ p, n: p.notes.find(n => n.heard > .02) })).filter(x => x.n).sort((a, b) => a.n.time - b.n.time),
        musical = first.filter(x => !x.p.doubles && x.p.inst.type != 'crackle');
    out.push('parts enter (first note): ' + first.map(x => `${x.p.role} ${(x.n.time/rate).toFixed(1)}s (bar ${x.n.bar + 1})`).join(', '));
    const barParts = b => musical.filter(({ p }) => p.byBar[b].some(n => n.heard > .02) || p.ring[b]).length;
    out.push('time to N sounding parts (crackle and doublings not counted):', ...[2, 3, 5].map(n =>
    {
        const bar = Array.from({ length: bars }, (_, b) => b).find(b => barParts(b) >= n);
        return `  ${n}: ${musical[n - 1] ? (musical[n - 1].n.time/rate).toFixed(1) + ' s until that many have been heard' : 'never that many'}; ${bar === undefined ? 'never together in a bar' : `first together in bar ${bar + 1} (${R.barTime(bar).toFixed(1)} s)`}`;
    }));
    const repeats = set =>
    {
        const seen = new Set;
        let played = 0, again = 0;
        for (let b = 0; b < bars; ++b)
        {
            const s = set.map(p => p.sign[b]).join('|');
            if (!s.replace(/\|/g, ''))
                continue;
            ++played;
            seen.has(s) ? ++again : seen.add(s);
        }
        return played ? `${pct(again/played)} (${again}/${played})` : '-';
    };
    out.push('bars that exactly repeat an earlier bar (same notes, times and lengths; velocity ignored; silent bars left out):',
        '  whole band ' + repeats(parts) + ', pitched parts ' + repeats(parts.filter(p => !p.info.drum)) + ', drums ' + repeats(parts.filter(p => p.info.drum)),
        '  by part: ' + parts.map(p => p.role + ' ' + repeats([p])).join(', '));
    for (const p of parts.filter(p => isLead(p) && !p.doubles))
    {
        const line = []; // the top line, one note an onset (the layout is in time order)
        for (const n of p.notes)
            line.length && line[line.length - 1].step == n.step ? n.pitch > line[line.length - 1].pitch && (line[line.length - 1] = n) : line.push(n);
        let same = 0, run = 1, longest = 1, leaps = 0, steps = 0, silent = 0;
        for (let i = 1; i < line.length; ++i)
        {
            const d = Math.abs(Math.round(line[i].pitch) - Math.round(line[i - 1].pitch));
            d ? run = 1 : (++same, longest = Math.max(longest, ++run));
            d && (d <= 2 ? ++steps : d > 4 && ++leaps);
        }
        p.byBar.forEach((x, b) => x.length || p.ring[b] || ++silent);
        const m = Math.max(1, line.length - 1);
        out.push(`${p.role} line: ${line.length} onsets on ${new Set(line.map(n => Math.round(n.pitch))).size} pitches; repeats the pitch before it ${pct(same/m)} (longest run ${longest}), moves by step ${pct(steps/m)}, leaps more than a third ${pct(leaps/m)}; silent in ${silent} of ${bars} bars`);
    }
    const count = list => [...list.reduce((m, c) => m.set(c, (m.get(c) || 0) + 1), new Map)].sort((a, b) => b[1] - a[1]), tally = list => list.map(([c, n]) => c + ' x' + n).join(', '),
        written = count(sections.flatMap(s => Array.from({ length: s.bars }, (_, b) => R.written(s, b)))),
        heard = count(R.sounding.flatMap(c => c.split(' ')).filter(c => c != '-' && !c.endsWith('(1)')).map(c => c.split('/')[0]));
    out.push(`distinct chords as written: ${written.length} (${tally(written)})`);
    out.push(`distinct chords as they sound (inferred, inversions together): ${heard.length} (${tally(heard.slice(0, 16))}${heard.length > 16 ? ', ...' : ''})`);

    // ---- timeline ----
    head('SECTIONS');
    const nameWidth = Math.max(...parts.map(p => p.role.length), 7) + 1;
    table([['#', 'section', 'start', 'bars', 'count', 'parts (those in half its bars or more)'], ...sections.map(s => [s.k + 1, s.name, clock(s.start/rate), `${s.first + 1}-${s.first + s.bars}`, s.bars + (s.end - s.start != s.bars*barSteps*l.stepSamples ? ` (lasts ${((s.end - s.start)/barSteps/l.stepSamples).toFixed(2)})` : ''),
        parts.filter(p => p.byBar.slice(s.first, s.first + s.bars).filter((x, i) => x.length || p.ring[s.first + i]).length*2 >= s.bars).map(p => p.role).join(' ')])]);
    out.push('', 'The strips have one column a bar, grouped in fours: 1-9 notes starting in it (+ ten or more), - only ringing on, . silent.');
    out.push('"written" is section.chords spelled in the scale; "sounds" is inferred from the notes (bass and chord parts, not the lead); C(1) is one pitch alone; two names share a bar in halves.');
    for (const s of sections)
    {
        out.push('', `-- ${s.k + 1} ${s.name}  bars ${s.first + 1}-${s.first + s.bars}  ${clock(s.start/rate)}-${clock(s.end/rate)}${v.loop == s.k && s.k ? '  (the loop returns here)' : ''}`);
        for (const key of Object.keys(s.sec).filter(x => !known.section.includes(x) && s.sec[x] !== null && s.sec[x] !== undefined && s.sec[x] !== 0))
        {
            const x = s.sec[key];
            if (key == 'auto' && Array.isArray(x))
                for (const a of x)
                    out.push(`   auto ${a && a.inst >= 0 ? roles[a.inst] || a.inst : 'all'} ${a && a.param}: ${a && Array.isArray(a.points) ? a.points.map(p => `bar ${trim(s.first + 1 + p[0])} = ${trim(p[1])}`).join(' -> ') : show(a)}`);
            else if ((key == 'sweep' || key == 'gain') && Array.isArray(x))
                out.push(`   ${key} ${trim(x[0])} -> ${trim(x[1])}${key == 'sweep' ? ' (filter) on ' + (parts.filter(p => p.inst.sweep).map(p => p.role).join(' ') || 'no part: none follows it') : ' (every note, at its onset)'}`);
            else if (key == 'key')
                out.push(`   key ${x > 0 ? '+' : ''}${x} semitones: ${names[mod12(9 + s.tonic)]}`);
            else
                out.push(`   ${key} ${show(x)}`);
        }
        for (let from = 0; from < s.bars; from += 8)
        {
            const list = Array.from({ length: Math.min(8, s.bars - from) }, (_, i) => i + from), w = list.map(b => R.written(s, b)), h = list.map(b => R.sounding[s.first + b]),
                row = (a, b) => a.map((c, i) => c.padEnd(b[i].length)).join(' | ').trimEnd();
            out.push(`   bar ${String(s.first + from + 1).padEnd(4)} written ${row(w, h)}`, `            sounds  ${row(h, w)}`);
        }
        for (const p of parts)
        {
            const strip = p.byBar.slice(s.first, s.first + s.bars).map((x, i) => x.length > 9 ? '+' : x.length || (p.ring[s.first + i] ? '-' : '.'));
            out.push('   ' + p.role.padEnd(nameWidth) + (strip.every(c => c == '.') ? '(silent)' : strip.join('').replace(/.{4}(?=.)/g, '$& ')));
        }
    }

    // ---- measured ----
    if (audio)
    {
        head('MEASURED');
        out.push('Each part alone as it enters the master bus (its volume, pan, filter, curves and sends in): RMS dBFS over each section, and its loudest 80 ms; "." under -60.');
        const cell = x => x > -60 ? x.toFixed(0) : '.', peak = frames => cell(10*Math.log10(frames.reduce((m, x) => Math.max(m, x), 1e-12))), mix = audio.mix;
        table([['', ...sections.map(s => s.name + '@' + (s.first + 1)), 'loudest'],
            ...audio.solos.map(a => [a.role, ...sections.map(s => cell(framesDb(a.frames, s.start, s.end))), peak(a.frames)]),
            ['mix, finished', ...sections.map(s => cell(framesDb(mix.frames, s.start, s.end))), peak(mix.frames)],
            ['width %', ...sections.map(s => { const w = widthOf(mix, ...span(s.start, s.end, mix.frames.length)); return w === null ? '.' : Math.round(100*w); }), ''],
            ['centroid Hz', ...sections.map(s => Math.round(audio.spectrum.centroidOf(s.start, s.end)) || '.'), '']]);
        out.push('  width: side/(mid+side), 0 mono, 50 as much side as middle. centroid: the magnitude-weighted mean frequency.');
    }

    // ---- notes ----
    head('NOTES');
    out.push(`Position is beat.step (2.3 is the third step of beat 2, ${spb} steps a beat; .1 is left out). Name:length in steps@velocity 0-100. Notes joined by + start and end together.`);
    out.push('> rings past the bar line. Drums: a column a step, X velocity 75 or more, x less, then @velocities. "= bar N": the same notes as bar N (a velocity change of 10 or more in brackets).');
    const pos = at => `${Math.floor(at/spb) + 1}${at%spb ? '.' + (at%spb + 1) : ''}`, vel = n => Math.round(100*n.vel);
    const drumBar = (p, list) =>
    {
        const grid = Array(barSteps).fill('.'), pitched = new Set(p.notes.map(n => Math.round(n.pitch))).size > 1;
        list.forEach(n => grid[n.at] = n.vel >= .745 || grid[n.at] == 'X' ? 'X' : 'x');
        return grid.join('').replace(new RegExp(`.{${spb}}(?=.)`, 'g'), '$& ') + '   @' + list.map(vel).join(',') + (pitched ? '   pitch ' + list.map(n => Math.round(n.pitch)).join(',') : '');
    };
    const melodyBar = list =>
    {
        const chords = new Map;
        for (const n of list)
        {
            const key = n.at + '/' + n.len;
            chords.has(key) ? chords.get(key).push(n) : chords.set(key, [n]);
        }
        return [...chords.values()].map(g => `${pos(g[0].at)} ${g.sort((a, b) => a.pitch - b.pitch).map(n => noteName(n.pitch)).join('+')}:${g[0].len}${g[0].at + g[0].len > barSteps ? '>' : ''}@${Math.round(g.reduce((a, n) => a + vel(n), 0)/g.length)}`).join('  ');
    };
    const firstBar = new Map(parts.map(p => [p.k, new Map]));
    for (const s of sections)
    {
        out.push('', `-- ${s.k + 1} ${s.name}  bars ${s.first + 1}-${s.first + s.bars}`);
        const playing = parts.filter(p => p.byBar.slice(s.first, s.first + s.bars).some(x => x.length)), silent = parts.filter(p => !playing.includes(p));
        for (const p of playing)
        {
            // rows of bars: new notes (text), a rest, or a run repeating earlier bars: either bar
            // after bar (step 1) or one bar over and over (step 0)
            const rows = [], seen = firstBar.get(p.k);
            for (let b = s.first; b < s.first + s.bars; ++b)
            {
                const list = p.byBar[b], last = rows[rows.length - 1], mean = list.reduce((a, n) => a + n.vel, 0)/(list.length || 1), ref = seen.get(p.sign[b]);
                if (!list.length)
                {
                    const rest = p.ring[b] ? '(rings on)' : 'rest';
                    last && last.rest == rest ? last.to = b : rows.push({ from: b, to: b, rest });
                }
                else if (!ref)
                {
                    seen.set(p.sign[b], { bar: b, mean });
                    rows.push({ from: b, to: b, text: p.info.drum ? drumBar(p, list) : melodyBar(list) });
                }
                else
                {
                    const d = Math.round(100*(mean - ref.mean)), diff = Math.abs(d) >= 10 ? ` (vel ${d > 0 ? '+' : ''}${d})` : '';
                    const gap = last && last.ref !== undefined && last.diff == diff ? ref.bar - last.last : -1;
                    if ((gap == 0 || gap == 1) && (last.step === undefined || last.step == gap))
                        last.to = b, last.last = ref.bar, last.step = gap;
                    else
                        rows.push({ from: b, to: b, ref: ref.bar, last: ref.bar, diff });
                }
            }
            // the same run again and again, as one row
            for (let i = rows.length - 1; i > 0; --i)
            {
                const a = rows[i - 1], b = rows[i];
                if (a.step == 1 && b.step == 1 && a.ref == b.ref && a.last == b.last && a.diff == b.diff)
                    a.to = b.to, a.times = (b.times || 1) + 1, rows.splice(i, 1);
            }
            rows.forEach((r, i) => out.push(`${(i ? '' : p.role).padEnd(nameWidth)} ${(r.from == r.to ? String(r.from + 1) : `${r.from + 1}-${r.to + 1}`).padStart(7)}  ` +
                (r.rest || r.text || (r.step == 1 ? `= bars ${r.ref + 1}-${r.last + 1}${r.times ? `, ${r.times} times` : ''}` : `${r.step == 0 ? 'each ' : ''}= bar ${r.ref + 1}`) + r.diff)));
        }
        silent.length && out.push(`${'silent:'.padEnd(nameWidth)} ${silent.map(p => p.role).join(', ')}`);
    }
    return out.join('\n') + '\n';
}

///////////////////////////////////////////////////////////////////////////////
// the audio

const frame = Math.round(.08*rate); // a loudness frame, 80 ms
// a stretch of samples in frames
const span = (from, to, count) => { const a = Math.min(count, Math.floor(from/frame)); return [a, Math.min(count, Math.max(a + 1, Math.floor(to/frame)))]; };
function framesDb(frames, from, to)
{
    const [a, z] = span(from, to, frames.length);
    let sum = 0;
    for (let i = a; i < z; ++i)
        sum += frames[i];
    return z > a && sum > 0 ? 10*Math.log10(sum/(z - a)) : -Infinity;
}
// the mix's width over frames a to z: side/(mid + side), null in silence
function widthOf({ mid, side }, a, z)
{
    let m = 0, s = 0;
    for (let i = a; i < z; ++i)
        m += mid[i], s += side[i];
    return m + s > 1e-9*(z - a) ? Math.sqrt(s)/(Math.sqrt(m) + Math.sqrt(s)) : null;
}

// mean square, mid and side power, by frame
function measure([left, right = left], scale = 1)
{
    const count = Math.ceil(left.length/frame), frames = new Float64Array(count), mid = new Float64Array(count), side = new Float64Array(count);
    for (let f = 0; f < count; ++f)
    {
        const from = f*frame, to = Math.min(left.length, from + frame);
        let m = 0, s = 0;
        for (let i = from; i < to; ++i)
            m += (left[i] + right[i])**2/4, s += (left[i] - right[i])**2/4;
        mid[f] = m*scale*scale/(to - from), side[f] = s*scale*scale/(to - from);
        frames[f] = mid[f] + side[f];
    }
    return { frames, mid, side };
}

const fftSize = 4096,
    fftCos = Float64Array.from({ length: fftSize/2 }, (_, k) => Math.cos(2*Math.PI*k/fftSize)),
    fftSin = Float64Array.from({ length: fftSize/2 }, (_, k) => -Math.sin(2*Math.PI*k/fftSize)),
    hann = Float64Array.from({ length: fftSize }, (_, i) => .5 - .5*Math.cos(2*Math.PI*i/fftSize));
function fft(re, im)
{
    const n = fftSize;
    for (let i = 1, j = 0; i < n; ++i)
    {
        let bit = n >> 1;
        for (; j & bit; bit >>= 1)
            j ^= bit;
        j ^= bit;
        if (i < j)
        {
            const a = re[i], b = im[i];
            re[i] = re[j], im[i] = im[j], re[j] = a, im[j] = b;
        }
    }
    for (let len = 2; len <= n; len <<= 1)
        for (let k = 0, half = len >> 1, stride = n/len; k < half; ++k)
        {
            const wr = fftCos[k*stride], wi = fftSin[k*stride];
            for (let i = k; i < n; i += len)
            {
                const j = i + half, xr = re[j]*wr - im[j]*wi, xi = re[j]*wi + im[j]*wr;
                re[j] = re[i] - xr, im[j] = im[i] - xi;
                re[i] += xr, im[i] += xi;
            }
        }
}
// the mix's power spectrum in count columns: the mean of its frames in each, by FFT bin
function spectrumOf([left, right = left], count)
{
    const bins = fftSize/2, power = new Float32Array(count*bins), length = left.length, width = length/count,
        frames = Math.max(1, Math.round(width/Math.min(fftSize/2, width))), re = new Float64Array(fftSize), im = new Float64Array(fftSize);
    for (let x = 0; x < count; ++x)
        for (let f = 0; f < frames; ++f)
        {
            // left and right as one complex signal: both spectra from a single transform
            const at = Math.round((x + (f + .5)/frames)*width) - fftSize/2;
            for (let i = 0; i < fftSize; ++i)
                re[i] = (left[at + i] || 0)*hann[i], im[i] = (right[at + i] || 0)*hann[i];
            fft(re, im);
            for (let b = 1; b < bins; ++b)
            {
                const m = fftSize - b; // |L|^2 + |R|^2 = (|Z(b)|^2 + |Z(-b)|^2)/2; a full-scale sine in both reads 0 dB
                power[x*bins + b] += (re[b]*re[b] + im[b]*im[b] + re[m]*re[m] + im[m]*im[m])/(4*frames*(fftSize/4)**2);
            }
        }
    // each column's magnitudes: their sum, and weighted by bin
    const sums = new Float64Array(count), weights = new Float64Array(count);
    for (let x = 0; x < count; ++x)
        for (let b = 2; b < bins; ++b)
        {
            const m = Math.sqrt(power[x*bins + b]);
            sums[x] += m, weights[x] += m*b;
        }
    const mean = (a, z) =>
    {
        let sum = 0, weighted = 0;
        for (let x = a; x < z; ++x)
            sum += sums[x], weighted += weights[x];
        return sum > .01*(z - a) ? weighted/sum*rate/fftSize : 0;
    };
    const column = t => Math.max(0, Math.min(count - 1, Math.round(t/width)));
    return { power, bins, centroidOf: (from, to) => mean(column(from), Math.max(column(from) + 1, column(to))) };
}

const plotWidth = 1440;
// the song baked once through with its ending, and each instrument alone (see THE SOLOS)
function songAudio(song, P)
{
    const { v, parts } = readSong(song, P),
        // keeps every track: the bake's own cap (musicStemKeep) is under a three-minute song's eight
        stems = Object.defineProperty(new Map, 'size_', { get: () => 0, set() {} }),
        samples = P.musicBake(v, { ending: true, stems }).samples,
        audio = { seconds: samples[0].length/rate, mix: measure(samples), spectrum: spectrumOf(samples, plotWidth), solos: [],
            peak: samples.reduce((m, ch) => ch.reduce((q, x) => Math.max(q, Math.abs(x)), m), 0) };
    const room = v.instruments.findIndex(i => i.reverb && i.vol);
    for (const p of parts)
    {
        const matters = (inst, k) => k == room || /kick/.test(inst.type) || inst.chokeGroup || inst.pedalGroup,
            one = { ...v, instruments: v.instruments.map((inst, k) => k == p.k || !inst.vol ? inst : { ...inst, vol: matters(inst, k) ? inst.vol*1e-9 : 0, chorus: 0 }),
                master: { ...v.master, drive: 0, mixRev: 3, loudness: -12, wobble: 0, glue: 0, dusty: 0 } };
        const solo = P.musicBake(one, { ending: true, stems });
        // (an ending is trimmed where it falls silent, a solo's at its own place: kept in time with the mix)
        const frames = new Float64Array(audio.mix.frames.length);
        frames.set(measure(solo.samples, 10**(12/20)/solo.gain).frames.subarray(0, frames.length));
        audio.solos.push({ k: p.k, role: p.role, type: p.inst.type, frames });
    }
    return audio;
}

///////////////////////////////////////////////////////////////////////////////
// the picture

// a 5x7 font, a byte a column, low bit at the top, from the space on
const font = Buffer.from(('0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649562050 0008070300 001C224100 0041221C00 2A1C7F1C2A 08083E0808 0080703000 0808080808 0000606000 2010080402 ' +
    '3E5149453E 00427F4000 7249494946 2141494D33 1814127F10 2745454539 3C4A494931 4121110907 3649494936 464949291E 0000140000 0040340000 0008142241 1414141414 0041221408 0201590906 ' +
    '3E415D594E 7C1211127C 7F49494936 3E41414122 7F4141413E 7F49494941 7F09090901 3E41415173 7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F021C027F 7F0408107F 3E4141413E ' +
    '7F09090906 3E4151215E 7F09192946 2649494932 03017F0103 3F4040403F 1F2040201F 3F4038403F 6314081463 0304780403 6159494D43 007F414141 0204081020 004141417F 0402010204 4040404040 ' +
    '0003070800 2054547840 7F28444438 3844444428 384444287F 3854545418 00087E0902 18A4A49C78 7F08040478 00447D4000 2040403D00 7F10284400 00417F4000 7C04780478 7C08040478 3844444438 ' +
    'FC18242418 18242418FC 7C08040408 4854545424 04043F4424 3C4040207C 1C2040201C 3C4030403C 4428102844 4C9090907C 4464544C44 0008364100 0000770000 0041360800 0201020402').replace(/ /g, ''), 'hex');

function canvas(width, height, background)
{
    const data = Buffer.alloc(width*height*3);
    const set = (x, y, c, a = 1) =>
    {
        if (x < 0 || y < 0 || x >= width || y >= height)
            return;
        for (let k = 0, i = (y*width + x)*3; k < 3; ++k)
            data[i + k] = Math.round(data[i + k]*(1 - a) + c[k]*a);
    };
    const rect = (x, y, w, h, c, a) => { for (let j = 0; j < h; ++j) for (let i = 0; i < w; ++i) set(x + i, y + j, c, a); };
    // text; right: it ends at x
    const text = (x, y, s, c, size = 2, right = false) =>
    {
        s = String(s).replace(/[^ -~]/g, '?');
        right && (x -= s.length*6*size - size);
        for (const ch of s)
        {
            for (let i = 0; i < 5; ++i)
                for (let j = 0; j < 8; ++j)
                    font[(ch.charCodeAt() - 32)*5 + i] >> j & 1 && rect(x + i*size, y + j*size, size, size, c);
            x += 6*size;
        }
    };
    rect(0, 0, width, height, background);
    return { width, height, data, set, rect, text };
}

function png({ width, height, data })
{
    const raw = Buffer.alloc(height*(width*3 + 1));
    for (let y = 0; y < height; ++y) // (filter 1: each byte as its difference from the pixel before)
        for (let i = 0, row = y*width*3, at = raw[row + y] = 1; i < width*3; ++i)
            raw[row + y + at + i] = data[row + i] - (i >= 3 ? data[row + i - 3] : 0);
    const chunk = (type, body) =>
    {
        const out = Buffer.alloc(body.length + 12);
        out.writeUInt32BE(body.length, 0);
        out.write(type, 4, 'latin1');
        body.copy(out, 8);
        out.writeUInt32BE(zlib.crc32(out.subarray(4, body.length + 8)), body.length + 8);
        return out;
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(width, 0), head.writeUInt32BE(height, 4);
    head[8] = 8, head[9] = 2; // (8 bits, RGB)
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// black, violet, magenta, orange, pale yellow
const heat = [[0, 0, 4], [40, 11, 84], [101, 21, 110], [159, 42, 99], [212, 72, 66], [245, 125, 21], [250, 193, 39], [252, 255, 164]];
function heatAt(t)
{
    t = Math.max(0, Math.min(1, t))*(heat.length - 1);
    const i = Math.min(heat.length - 2, Math.floor(t));
    return heat[i].map((a, k) => a + (heat[i + 1][k] - a)*(t - i));
}
const laneColours = [[120, 190, 255], [255, 165, 110], [140, 220, 140], [235, 130, 190], [225, 205, 95], [170, 150, 255], [100, 215, 210], [255, 130, 130], [190, 190, 190]];

function songPicture(song, P, audio = songAudio(song, P))
{
    const R = readSong(song, P), { v, sections } = R, left = 148, top = 78, specHeight = 340, laneHeight = 58, gap = 7, width = 1600,
        height = top + specHeight + 16 + (audio.solos.length + 3)*(laneHeight + gap) + 36,
        c = canvas(width, height, [18, 18, 22]), ink = [235, 235, 235], dim = [150, 150, 158], line = [62, 62, 70], laneBack = [30, 30, 36],
        xOf = s => left + Math.round(s/audio.seconds*plotWidth);

    c.text(8, 8, `${v.name || 'song'}${v.edit && v.edit.style ? ' [' + v.edit.style + ']' : ''}  ${+v.bpm.toFixed(1)} bpm  ${R.names[mod12(9 + v.key)]} ${P.musicScaleOf && P.musicScaleOf(v.scale) || ''}  ${v.beatsPerBar}/4  ${R.bars} bars  ${clock(R.seconds)}  mix peak ${(20*Math.log10(audio.peak || 1e-9)).toFixed(1)} dBFS`, ink);

    // the spectrogram, tilted 3 dB an octave (music falls by about that), from its brightest down 75 dB
    const { power, bins } = audio.spectrum, low = 40, high = 16000, spread = 75, db = new Float32Array(plotWidth*specHeight);
    let most = -120;
    for (let y = 0; y < specHeight; ++y)
    {
        const f0 = low*(high/low)**((specHeight - y - 1)/specHeight), f1 = low*(high/low)**((specHeight - y)/specHeight),
            b0 = f0*fftSize/rate, b1 = f1*fftSize/rate, tilt = 3*Math.log2(Math.sqrt(f0*f1)/1000);
        for (let x = 0; x < plotWidth; ++x)
        {
            let p = 0;
            if (b1 - b0 >= 1.5)
                for (let b = Math.round(b0); b < Math.round(b1); ++b)
                    p = Math.max(p, power[x*bins + b]);
            else
            {
                const b = Math.max(1, (b0 + b1)/2), i = Math.floor(b), t = b - i; // (between bins, in dB)
                p = Math.exp((1 - t)*Math.log(power[x*bins + i] + 1e-14) + t*Math.log(power[x*bins + i + 1] + 1e-14));
            }
            most = Math.max(most, db[y*plotWidth + x] = 10*Math.log10(p + 1e-12) + tilt);
        }
    }
    for (let y = 0; y < specHeight; ++y)
        for (let x = 0; x < plotWidth; ++x)
            c.set(left + x, top + y, heatAt(1 + (db[y*plotWidth + x] - most)/spread));
    c.text(8, top + 2, 'Hz', ink);
    for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000])
    {
        const y = top + Math.round(specHeight*(1 - Math.log(f/low)/Math.log(high/low)));
        c.rect(left - 6, y, 6, 1, dim);
        for (let x = left; x < left + plotWidth; x += 6)
            c.set(x, y, ink, .22);
        c.text(left - 9, y - 7, f >= 1000 ? f/1000 + 'k' : f, dim, 2, true);
    }
    // its colour key
    for (let y = 0; y < 120; ++y)
        c.rect(8, top + 46 + y, 12, 1, heatAt(1 - y/119));
    c.text(25, top + 46, '0 dB', dim, 1), c.text(25, top + 159, `-${spread} dB`, dim, 1);
    c.text(8, top + 176, 'mix spectrum', dim, 1), c.text(8, top + 188, '+3 dB/oct', dim, 1);

    // the lanes
    let y = top + specHeight + 16;
    const lane = (title, notes, colour, marks, draw) =>
    {
        c.rect(left, y, plotWidth, laneHeight, laneBack);
        c.text(8, y + 2, title.slice(0, 8), colour);
        notes.forEach((n, i) => c.text(8, y + 22 + i*11, n, dim, 1));
        for (const [at, label] of marks)
        {
            const row = y + Math.round((laneHeight - 1)*(1 - at));
            c.rect(left, row, plotWidth, 1, line);
            c.text(left - 4, Math.max(y, Math.min(y + laneHeight - 8, row - 3)), label, dim, 1, true);
        }
        draw(y);
        y += laneHeight + gap;
    };
    const toDb = e => e > 0 ? 10*Math.log10(e) : -200, level = x => Math.max(0, Math.min(1, (x + 60)/60)), dbMarks = [0, -20, -40].map(x => [level(x), x]);
    // solid: a column's mean power; pale: its loudest frame
    const loud = (frames, colour) => y0 =>
    {
        for (let x = 0; x < plotWidth; ++x)
        {
            const from = Math.floor(x*frames.length/plotWidth), to = Math.max(from + 1, Math.floor((x + 1)*frames.length/plotWidth));
            let top = 0, sum = 0;
            for (let f = from; f < to; ++f)
                top = Math.max(top, frames[f]), sum += frames[f];
            for (const [e, a] of [[top, .45], [sum/(to - from), .75]])
            {
                const h = Math.round(laneHeight*level(toDb(e)));
                c.rect(left + x, y0 + laneHeight - h, 1, h, colour, a);
            }
        }
    };
    // the mean level of the frames over -60 dB
    const mean = frames => { const on = frames.filter(e => e > 1e-6); return on.length ? `mean ${toDb(on.reduce((a, e) => a + e, 0)/on.length).toFixed(1)} dB` : 'silent'; };
    audio.solos.forEach((a, i) => lane(a.role, [a.type, mean(a.frames), '80 ms RMS'], laneColours[i%laneColours.length], dbMarks, loud(a.frames, laneColours[i%laneColours.length])));
    lane('MIX', ['finished', mean(audio.mix.frames), '80 ms RMS'], ink, dbMarks, loud(audio.mix.frames, [215, 215, 215]));
    // the curves: a point a column, joined
    const curve = (value, colour) => y0 =>
    {
        let last = null;
        for (let x = 0; x < plotWidth; ++x)
        {
            const t = value(x), row = t === null ? null : y0 + Math.round((laneHeight - 2)*(1 - Math.max(0, Math.min(1, t))));
            row === null || c.rect(left + x, Math.min(row, last ?? row), 1, Math.abs(row - (last ?? row)) + 2, colour);
            last = row;
        }
    };
    // over about a second, or either would be a hash of every hit
    const around = Math.max(1, Math.round(.5*plotWidth/audio.seconds)), count = audio.mix.frames.length;
    lane('width', ['side/(mid+side)', 'of the mix', '1 s; 0 mono'], [130, 225, 205], [[1, '60%'], [.5, '30%'], [0, '0']], curve(x =>
    {
        const w = widthOf(audio.mix, Math.max(0, Math.floor((x - around)*count/plotWidth)), Math.min(count, Math.ceil((x + around + 1)*count/plotWidth)));
        return w === null ? null : w/.6;
    }, [130, 225, 205]));
    lane('bright', ['spectral', 'centroid, 1 s', 'of the mix'], [255, 190, 120], [[1, '8k'], [.6, '2k'], [.2, '500']], curve(x =>
    {
        const hz = audio.spectrum.centroidOf((x - around)*audio.seconds*rate/plotWidth, (x + around + 1)*audio.seconds*rate/plotWidth);
        return hz ? Math.log2(hz/250)/5 : null;
    }, [255, 190, 120]));

    // the sections, and the time along the bottom
    for (const s of sections)
    {
        const x = xOf(s.start/rate), room = xOf(s.end/rate) - x - 4;
        for (let row = top - 46; row < y - gap; ++row)
            (row < top || row%5 < 3) && c.set(x, row, ink, row < top ? 1 : .75);
        c.text(x + 5, top - 46, s.name.slice(0, Math.max(1, Math.floor(room/12))), ink);
        c.text(x + 5, top - 24, (room >= 12*(5 + String(s.first + 1).length) ? 'bar ' : '') + (s.first + 1), dim);
    }
    c.rect(xOf(R.seconds), top - 46, 1, y - gap - top + 46, ink, .5);
    const tick = [5, 10, 15, 20, 30].find(t => audio.seconds/t <= 16) || 60;
    for (let t = 0; t <= audio.seconds; t += tick)
    {
        c.rect(xOf(t), y - gap, 1, 8, dim);
        c.text(Math.min(width - 52, xOf(t) - 18), y + 6, `${Math.floor(t/60)}:${String(t%60).padStart(2, '0')}`, dim);
    }
    return png(c);
}

module.exports = { sheetText, songPicture, songAudio, benchPiano, loadTree };

if (require.main == module)
{
    const args = process.argv.slice(2), plain = [];
    let tree = root, out = path.join(root, 'renders/overnight-6/sheets'), listen = true;
    for (let i = 0; i < args.length; ++i)
        args[i] == '--tree' ? tree = path.resolve(args[++i]) : args[i] == '--out' ? out = path.resolve(args[++i]) : args[i] == '--no-audio' ? listen = false : plain.push(args[i]);
    const [style, seed] = plain;
    if (!style || !(seed > -1))
        console.error('usage: node tools/song-sheet.js <style> <seed> [--tree DIR] [--out DIR] [--no-audio]'), process.exit(1);
    const start = Date.now(), { P, seeded } = loadTree(tree, listen), song = benchPiano(P.generate(style, {}, seeded(+seed)), P), file = path.join(out, `${style}-${seed}`);
    fs.mkdirSync(out, { recursive: true });
    const audio = listen ? songAudio(song, P) : undefined;
    fs.writeFileSync(file + '.txt', sheetText(song, P, audio));
    console.log(file + '.txt');
    if (listen)
    {
        fs.writeFileSync(file + '.png', songPicture(song, P, audio));
        console.log(`${file}.png  (${((Date.now() - start)/1000).toFixed(1)} s)`);
    }
}
