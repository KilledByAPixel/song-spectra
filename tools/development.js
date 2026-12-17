'use strict';

///////////////////////////////////////////////////////////////////////////////
// development.js - how a song develops, from its note data (Overnight 11, Task 0; a dev tool and the
// measure tests/development.test.js and tools/judge/song-judge.js share; never ships)
//
//   node tools/development.js [STYLES] [COUNT] [FIRST]   a table per style (40 seeds from 1001)
//   node tools/development.js song STYLE SEED            one song, section by section
//
// The user's longest-standing complaint: songs are "sparse, somewhat boring, not that interesting";
// they want development, and minimal only if it "feels more alive". What this reads, per song, from
// the validated song (sections in the song's order; a bar is beatsPerBar*stepsPerBeat steps):
//
// NOTES. A note is read where it sounds: its step in the section, its length in steps (a one-shot's
// written length too), and its realized pitch with the song's and the section's key aside: a drum's
// degree as it is; a pitched note the chord in force in its bar (0 for a fixed pattern) and its degree
// through the scale (song.parallel: the chord's root and the degree each in semitones, added) plus its
// accidental. A part is an instrument with notes in the section. "Sounding in [x, y)" is a note with
// step < y and step + length > x.
//
// RETURNS. A section whose family (its name without primes or a trailing number: A, A', A'' are A;
// drop2 is drop) came before is a return, measured against the last section of that family. Each of
// the return's own bars b is compared with the earlier section's bar (b + o) mod its bars, for the
// offset o (0, 4, 8, ... bars, below the earlier section's length) that matches best; the result is
// the share of the return's part-bars (every part of either section, noise beds aside, times the
// return's bars) that are the same. A part-bar is the same when its notes have the same places, lengths and realized
// pitches (velocity aside; a bar silent in both is the same).
//   returns[]     {name, all, acc, material}: all parts; acc the accompaniment (drums, bass, chords)
//                 alone; material all parts where a bar also counts as the same when every note is
//                 the earlier bar's moved by one whole number of octaves (a pitched part only).
//   repeats       returns with all >= .9 (a copy); accRepeats: acc >= .9; materialRepeats: material
//                 >= .9 (a copy up to an octave shift).
//
// DEVICES, at each boundary between two sections (boundaries[] {from, into, peak, devices}), what
// hands over. Drum parts are the style's partInstruments.drums; noise beds (crackle, airbed) aside.
//   fill       a drum part's onsets in the section's last bar are at least its most in any earlier
//              bar of the section plus 2; or its earlier phrase-end bars (4, 8, ... bars before the
//              last) are fills already (the busiest of them 2 onsets or more over its median earlier
//              bar) and the last bar is one it did not play before, busier than those; or a drum
//              part plays in the last bar only (2 bars or more), 3 onsets or more, most of them in
//              the bar's second half (a lone backbeat is no fill).
//   drop       a part that sounds regularly then stops: from its first bar to the bar before the
//              last (2 bars or more), 3/4 of those bars or more have it sounding in their second
//              half, and nothing of it sounds in the section's last half bar; where the part was
//              silent in the second half of the bar 2, 4 or 8 bars before the last too, its phrase
//              ends as it ended before, which is no drop.
//   entry      the next section brings in a part the section did not have, its first note in the
//              next section's bars 2 to 4.
//   filter     a cutoff curve rising .1 or more (about .8 octave) over the section's last 2 bars, on
//              a part sounding in those bars (or on all, inst -1).
//   filterbar  a cutoff curve on a part sounding in the last bar that dips, somewhere in the last
//              bar (read every 1/16 bar), .2 or more below its value at the last bar's start (the
//              arrangement's bar "heard through a wall", arrange-sound.js).
//   throw      an echo or reverb curve on one part (inst >= 0) ending at the section's end, spanning
//              1 bar or less, moving the part's send .1 or more (a curve multiplies the part's own
//              send: own*f, or min(1, f) where the own send is 0, bake.js musicCurves), on a part
//              sounding inside its span (the lead's phrase-end echo; a snare room curve on a send
//              of .03, or of 0, held at 1, is none).
//   pickup     an anacrusis: the lead (partInstruments.melody[0]) starts a note in the section's
//              last beat, a whole beat or more of the last bar before that note has no lead note
//              sounding (a rest), and the next section's lead starts within its first beat; unless
//              the bar 1 or 2 before has the same last-beat onsets after a rest too (a riff's
//              ordinary note, not an anacrusis).
//   intoPeak: boundaries into a peak; intoPeakWithDevice those with any device. sameEverywhere: every
//   boundary of the song has the same devices (2 boundaries or more).
//
// MOTION, in sections of 8 bars or more. A real curve (section.auto): spanning 2 bars or more (first
// point to last), its values' range at least cutoff .1, pan .2, vol .2 (a vol only on one part: inst
// -1's is the section's level ramp), or the range of the send it makes at least echo .1, reverb .1
// (as for the throw; inst -1: the widest on a part of the section), on a part sounding inside its
// span (inst -1: any part). A real wave (instrument.move, a song-wide slow wave): a move with depth
// at least cutoff .08, pan .25, vol .2, echo .3, reverb .3 on a part that is not a drum (plucked or
// held) sounding in the section.
//   motion = curveMotion   the share of those sections with a real curve (waves aside).
//   longMotion             the share with a real curve or a real wave.
//   peakCurves             the share of peaks of 8 bars or more with a real curve.
//   peakMotion             the share of those peaks with a real curve or a real wave.
//   waves                  the song's non-drum parts with a move of audible depth (thresholds above).
//   Each is null where the song has no such section.
//
// LIFT. The first peak against the last (2 peaks or more; one peak: no lift, null); a song with no
// peak (Piano: intro, A, A', B, A'', ending) compares the first and last statements of its most-stated
// family instead (2 or more; a tie, the family stated first). liftFrom: 'peaks' or that family.
// liftWhich: which of five differ; lift: how many. Noise beds (crackle, airbed) aside throughout.
//   parts     the sets of parts differ.
//   register  the lead's (melody[0]) mean realized pitch, octave counted, key aside, moves 2 semitones
//             or more.
//   density   notes per bar differ by 15% or more.
//   drums     a drum part is added or dropped, or the drum parts' bars (places, pitches, lengths;
//             velocity aside) differ in half or more of the bars, the shorter peak cycled over the
//             longer and each peak's last bar left out (a fill is a device).
//   key       the section keys differ.
//
// ENDING, from the layout (real pitches). The last bar is the bar of the final section's last pitched
// onset (drums aside); the notes sounding in it (held ones too).
//   tonicChord  that bar's chord label is 0.
//   tonicBass   the lowest pitched note sounding in that bar is the tonic (song key plus the section's).
//   leadHeld    the last melody note lasts a beat or longer.
//
// Peaks are sections named chorus or drop.
//
// TABLE (styleTable, over COUNT seeds): repeatsPerSong, songsWithRepeat, accRepeatsPerSong,
// materialRepeatsPerSong (means per song); intoPeakWithDevice (pooled over every boundary into a peak),
// devicesIntoPeak (the same, per device kind); sameDeviceEverywhere (share of songs); motionLongSections
// (motion), curveLongSections (curveMotion), longMotion, curvePeaks (peakCurves), peakMotion, wavesPerSong
// (means over songs that have such sections); returnSameness, returnAccSameness, returnMaterialSameness
// (means over every return); lastPeakLift2 (share of songs with a lift of 2 or more, of those with a
// lift); endTonicChord, endTonicBass, endLeadHeld (shares); endErrors.
///////////////////////////////////////////////////////////////////////////////

const { loadAll, seeded } = require('../tests/load.js');
// (loaded on first use: tools/judge/song-judge.js passes its own tree and needs none of this one's)
let loadedG = null;
const G = new Proxy({}, { get: (_, k) => (loadedG ||= loadAll(['generate', 'musicStyleNamed', 'songLayout', 'songValidate', 'instrumentInfo', 'musicRate']))[k] });

const isPeak = name => /chorus|drop/i.test(name || '');
// a section's family: its name without primes or a trailing number (Piano's A, A', A''; drop2)
const family = name => String(name || '').replace(/['’′]+$|\d+$/g, '');

// the device kinds, in the order they are reported
const DEVICES = ['fill', 'drop', 'entry', 'filter', 'filterbar', 'throw', 'pickup'];
// the least audible range of a curve and depth of a wave, per param
// (echo and reverb: the range of the send the curve makes, the part's own send times it, bake.js musicCurves)
const CURVE_RANGE = { cutoff: .1, pan: .2, echo: .1, reverb: .1, vol: .2 };
const WAVE_DEPTH = { cutoff: .08, pan: .25, vol: .2, echo: .3, reverb: .3 };
const BEDS = ['crackle', 'airbed'];

// a curve's value at bar x: a line through its points, held before the first and after the last
function curveAt(points, x)
{
    if (x <= points[0][0])
        return points[0][1];
    for (let j = 1; j < points.length; ++j)
        if (x <= points[j][0])
            return points[j - 1][1] + (points[j][1] - points[j - 1][1])*(x - points[j - 1][0])/((points[j][0] - points[j - 1][0]) || 1);
    return points[points.length - 1][1];
}

// a section's placements by instrument: inst -> sorted list of 'from:to:notes' signatures
function sectionParts(song, section)
{
    const parts = new Map;
    for (const e of section.patterns)
    {
        const [index, from = 0, to = section.bars] = Array.isArray(e) ? e : [e];
        const p = song.patterns[index], inst = p && song.instruments[p.inst];
        if (!p || !p.notes || !p.notes.length || !inst || inst.type == 'none')
            continue;
        (parts.get(p.inst) || parts.set(p.inst, []).get(p.inst)).push(`${from}:${to}:${p.bars}:${JSON.stringify(p.notes)}`);
    }
    for (const v of parts.values())
        v.sort();
    return parts;
}

// every note of a section, as [inst, step from the section's start, degree, length, accidental, fixed]
function sectionNotes(song, section)
{
    const out = [], barSteps = song.beatsPerBar*song.stepsPerBeat;
    for (const e of section.patterns)
    {
        const [index, from = 0, to = section.bars] = Array.isArray(e) ? e : [e];
        const p = song.patterns[index], inst = p && song.instruments[p.inst];
        if (!p || !p.notes || !inst || inst.type == 'none')
            continue;
        for (let first = from; first < to; first += p.bars || 1)
            for (const [step, degree, length, , accidental] of p.notes)
            {
                const bar = first + (step/barSteps|0);
                bar < to && out.push([p.inst, first*barSteps + step, degree, length || 1, accidental || 0, !!p.fixed]);
            }
    }
    return out;
}

function measure(raw, style, g = G) // g: another tree's generator (tools/judge/song-judge.js), else this one's
{
    // (measured on the validated song: a generated one has no beatsPerBar or stepsPerBeat until then)
    const song = g.songValidate(JSON.parse(JSON.stringify(raw)));
    if (!(song.beatsPerBar > 0 && song.stepsPerBeat > 0))
        throw new Error('development: a song without a bar length');
    const pi = style.partInstruments || {}, barSteps = song.beatsPerBar*song.stepsPerBeat, beat = song.stepsPerBeat;
    const drums = new Set(pi.drums || []), bass = new Set(pi.bass || []), chords = new Set(pi.chords || []);
    const lead = (pi.melody || [])[0], melody = new Set(pi.melody || []);
    const infos = song.instruments.map(i => g.instrumentInfo(i));
    const isDrum = i => drums.has(i) || infos[i].drum, isBed = i => BEDS.includes(song.instruments[i].type);
    // a curve's range: an echo or reverb curve multiplies the part's own send (own*f; min(1, f) where
    // the own send is 0, bake.js musicCurves), so its range is the send's; inst -1: the widest on a part of x
    const rangeOf = (c, x) =>
    {
        const v = c.points.map(q => q[1]);
        if (c.param != 'echo' && c.param != 'reverb')
            return Math.max(...v) - Math.min(...v);
        return Math.max(0, ...(c.inst >= 0 ? [c.inst] : [...x.parts.keys()]).map(i =>
        {
            const own = song.instruments[i][c.param] || 0, send = v.map(f => own ? own*Math.min(4, f) : Math.min(1, f));
            return Math.max(...send) - Math.min(...send);
        }));
    };
    const L = song.scale.length, semis = d => song.scale[(d%L + L)%L] + 12*Math.floor(d/L);
    // a note's realized pitch, the song's and the section's key aside (a drum: its degree)
    const pitchOf = (section, n) =>
    {
        if (infos[n[0]].drum)
            return n[2];
        const chord = n[5] ? 0 : section.chords[(n[1]/barSteps|0)%section.chords.length];
        return (song.parallel ? semis(chord) + semis(n[2]) : semis(chord + n[2])) + n[4];
    };
    const info = song.order.map(index =>
    {
        const section = song.sections[index], parts = sectionParts(song, section), notes = sectionNotes(song, section);
        notes.forEach(n => n.push(pitchOf(section, n)));
        // inst -> bar -> its notes as [step in bar, pitch, length], sorted
        const barMap = new Map;
        for (const n of notes)
        {
            const b = n[1]/barSteps|0, m = barMap.get(n[0]) || barMap.set(n[0], []).get(n[0]);
            (m[b] ||= []).push([n[1]%barSteps, n[6], n[3]]);
        }
        for (const m of barMap.values())
            m.forEach(list => list && list.sort((p, q) => p[0] - q[0] || p[2] - q[2] || p[1] - q[1]));
        return { index, section, name: section.name, bars: section.bars, parts, notes, barMap };
    });
    const sounding = (x, i, from, to) => x.notes.some(n => (i < 0 || n[0] == i) && n[1] < to && n[1] + n[3] > from);

    // ---- returns
    // two bars' notes: the same (strict), or the same moved by whole octaves (material; not a drum)
    const sameBar = (p = [], q = [], material, drum) =>
    {
        if (p.length != q.length)
            return false;
        let shift = null;
        for (let j = 0; j < p.length; ++j)
        {
            if (p[j][0] != q[j][0] || p[j][2] != q[j][2])
                return false;
            const d = q[j][1] - p[j][1];
            shift === null && (shift = d);
            if (d != shift)
                return false;
        }
        return !shift || material && !drum && shift%12 == 0;
    };
    // the share of x's part-bars the same as prev's, at the best offset of 4 bars
    const sameness = (prev, x, keep, material = false) =>
    {
        const insts = [...new Set([...prev.barMap.keys(), ...x.barMap.keys()])].filter(i => !isBed(i) && keep(i));
        if (!insts.length)
            return 1;
        let best = 0;
        for (let o = 0; o < prev.bars; o += 4)
        {
            let same = 0;
            for (const i of insts)
            {
                const p = prev.barMap.get(i) || [], q = x.barMap.get(i) || [];
                for (let k = 0; k < x.bars; ++k)
                    sameBar(p[(k + o)%prev.bars], q[k], material, infos[i].drum) && ++same;
            }
            best = Math.max(best, same);
        }
        return best/(insts.length*x.bars);
    };
    const accPart = i => drums.has(i) || bass.has(i) || chords.has(i);
    const returns = [];
    info.forEach((x, k) =>
    {
        const prev = info.slice(0, k).filter(y => family(y.name) == family(x.name)).pop();
        prev && returns.push({ name: x.name, all: +sameness(prev, x, () => true).toFixed(2), acc: +sameness(prev, x, accPart).toFixed(2), material: +sameness(prev, x, () => true, true).toFixed(2) });
    });
    const repeats = returns.filter(r => r.all >= .9).length, accRepeats = returns.filter(r => r.acc >= .9).length, materialRepeats = returns.filter(r => r.material >= .9).length;

    // ---- devices at each boundary
    const deviceAt = k =>
    {
        const a = info[k], b = info[k + 1], got = [], last = (a.bars - 1)*barSteps, end = a.bars*barSteps;
        // fill: a drum part busier in the last bar than in any earlier bar by 2 onsets; or, where its
        // earlier phrase ends (4, 8, ... bars back) are fills already (2 onsets or more over its median
        // earlier bar), a last bar it never played before, busier than those; or a part there only, 3
        // onsets or more, most of them in the bar's second half (building into the next bar)
        if (a.bars >= 2)
            for (const i of new Set(a.notes.filter(n => drums.has(n[0]) && !isBed(n[0])).map(n => n[0])))
            {
                const count = Array(a.bars).fill(0), bars = a.barMap.get(i) || [], tail = bars[a.bars - 1] || [];
                a.notes.forEach(n => n[0] == i && ++count[n[1]/barSteps|0]);
                const before = count.slice(0, -1), earlier = Math.max(...before), n = count[a.bars - 1];
                const median = [...before].sort((p, q) => p - q)[(before.length - 1)/2|0];
                const ends = before.filter((c, j) => (a.bars - 1 - j)%4 == 0), endsMax = ends.length ? Math.max(...ends) : 0;
                const fresh = !bars.slice(0, a.bars - 1).some(q => sameBar(q, tail, false, true));
                const late = tail.filter(q => q[0] >= barSteps/2).length;
                if (n >= earlier + 2 || ends.length && endsMax >= median + 2 && n > endsMax && fresh || !earlier && n >= 3 && late > n - late)
                {
                    got.push('fill');
                    break;
                }
            }
        // drop: a part sounding regularly in its bars' second halves, silent in the last half bar, where
        // its earlier phrase ends (2, 4 and 8 bars back) were not silent there too
        const half = end - barSteps/2, secondHalf = (i, j) => sounding(a, i, j*barSteps + barSteps/2, (j + 1)*barSteps);
        for (const i of a.parts.keys())
        {
            const firstBar = Math.min(...a.notes.filter(n => n[0] == i).map(n => n[1]))/barSteps|0, count = a.bars - 1 - firstBar;
            if (count < 2)
                continue;
            let regular = 0;
            for (let j = firstBar; j < a.bars - 1; ++j)
                secondHalf(i, j) && ++regular;
            const usual = [2, 4, 8].some(p => a.bars - 1 - p >= firstBar && !secondHalf(i, a.bars - 1 - p));
            if (regular >= .75*count && !sounding(a, i, half, end) && !usual)
            {
                got.push('drop');
                break;
            }
        }
        // entry: the next section brings a part in after its first bar
        b && [...b.parts.keys()].some(i => { const first = Math.min(...b.notes.filter(n => n[0] == i).map(n => n[1])); return first >= barSteps && first < 4*barSteps && !a.parts.has(i); }) && got.push('entry');
        const auto = a.section.auto || [];
        // filter: a cutoff curve rising .1 or more over the last two bars, on a part sounding there
        auto.some(c => c.param == 'cutoff' && sounding(a, c.inst, Math.max(0, a.bars - 2)*barSteps, end) && curveAt(c.points, a.bars) - curveAt(c.points, Math.max(0, a.bars - 2)) >= .1) && got.push('filter');
        // filterbar: a cutoff dipping .2 or more in the last bar, on a part sounding there
        auto.some(c =>
        {
            if (c.param != 'cutoff' || !sounding(a, c.inst, last, end))
                return false;
            const top = curveAt(c.points, a.bars - 1);
            for (let x = 0; x <= 16; ++x)
                if (curveAt(c.points, a.bars - 1 + x/16) <= top - .2)
                    return true;
            return false;
        }) && got.push('filterbar');
        // throw: an echo or reverb rising on one part over the section's last bar or less
        auto.some(c =>
        {
            const p = c.points, from = p[0][0], to = p[p.length - 1][0];
            return (c.param == 'echo' || c.param == 'reverb') && c.inst >= 0 && to >= a.bars - 1e-6 && to - from <= 1 &&
                rangeOf(c, a) >= CURVE_RANGE[c.param] && sounding(a, c.inst, from*barSteps, to*barSteps);
        }) && got.push('throw');
        // pickup: the lead starts a note in the last beat after a rest of a beat, the next section's lead
        // starts at once, and the bar is not a riff's (the bar 1 or 2 before has the same anacrusis).
        // anacrusis(j): the lead's onsets in bar j's last beat (steps in the bar, joined) after a beat's
        // rest in the bar, or null
        const anacrusis = j =>
        {
            const from = j*barSteps, to = from + barSteps, onsets = a.notes.filter(n => n[0] == lead && n[1] >= to - beat && n[1] < to).map(n => n[1]);
            if (!onsets.length)
                return null;
            const at = Math.min(...onsets);
            const spans = a.notes.filter(n => n[0] == lead && n[1] < at && n[1] + n[3] > from).map(n => [Math.max(n[1], from), Math.min(n[1] + n[3], at)]).sort((p, q) => p[0] - q[0]);
            let free = from, rest = false;
            for (const [s, e] of spans)
            {
                s - free >= beat && (rest = true);
                free = Math.max(free, e);
            }
            at - free >= beat && (rest = true);
            return rest ? onsets.map(s => s - from).sort((p, q) => p - q).join() : null;
        };
        if (lead !== undefined && b)
        {
            const here = anacrusis(a.bars - 1), next = b.notes.filter(n => n[0] == lead).map(n => n[1]);
            here !== null && next.length && Math.min(...next) < beat && ![1, 2].some(p => a.bars - 1 - p >= 0 && anacrusis(a.bars - 1 - p) === here) && got.push('pickup');
        }
        return got;
    };
    const boundaries = info.slice(0, -1).map((x, k) => ({ from: x.name, into: info[k + 1].name, peak: isPeak(info[k + 1].name), devices: deviceAt(k) }));
    const intoPeak = boundaries.filter(b => b.peak), withDevice = intoPeak.filter(b => b.devices.length).length;
    const kinds = boundaries.map(b => b.devices.join('+') || 'none');
    const sameEverywhere = boundaries.length > 1 && kinds.every(k => k == kinds[0]);

    // ---- motion inside long sections
    const long = info.filter(x => x.bars >= 8);
    const curves = x => (x.section.auto || []).some(c =>
    {
        const p = c.points, from = p[0][0], to = p[p.length - 1][0];
        return (c.param != 'vol' || c.inst >= 0) && to - from >= 2 && rangeOf(c, x) >= CURVE_RANGE[c.param] && sounding(x, c.inst, from*barSteps, to*barSteps);
    });
    const audibleWave = i => (song.instruments[i].move || []).some(m => m.depth >= WAVE_DEPTH[m.param]);
    const waved = x => [...x.parts.keys()].some(i => !isDrum(i) && audibleWave(i));
    const share = (list, f) => list.length ? list.filter(f).length/list.length : null;
    const curveMotion = share(long, curves), motion = curveMotion, longMotion = share(long, x => curves(x) || waved(x));
    const longPeaks = long.filter(x => isPeak(x.name)), peakCurves = share(longPeaks, curves), peakMotion = share(longPeaks, x => curves(x) || waved(x));
    const played = new Set(info.flatMap(x => [...x.parts.keys()]));
    const waves = [...played].filter(i => !isDrum(i) && audibleWave(i)).length;

    // ---- lift: first peak against last (or the most-stated family's first and last statements)
    let lift = null, liftWhich = null, liftFrom = null, pair = null;
    const peaks = info.filter(x => isPeak(x.name));
    if (peaks.length >= 2)
        pair = [peaks[0], peaks[peaks.length - 1]], liftFrom = 'peaks';
    else if (!peaks.length)
    {
        const by = new Map;
        info.forEach(x => (by.get(family(x.name)) || by.set(family(x.name), []).get(family(x.name))).push(x));
        const most = [...by].filter(([, v]) => v.length >= 2).sort((p, q) => q[1].length - p[1].length)[0];
        most && (pair = [most[1][0], most[1][most[1].length - 1]], liftFrom = most[0]);
    }
    if (pair)
    {
        const [f, l] = pair;
        const register = x => { const m = x.notes.filter(n => n[0] === lead); return m.length ? m.reduce((s, n) => s + n[6], 0)/m.length + 12*(song.instruments[lead].octave || 0) : null; };
        const density = x => x.notes.filter(n => !isBed(n[0])).length/x.bars;
        const partsOf = x => [...x.parts.keys()].filter(i => !isBed(i)).sort((p, q) => p - q);
        const drumParts = x => partsOf(x).filter(i => drums.has(i)).join();
        const drumsDiffer = () =>
        {
            if (drumParts(f) != drumParts(l))
                return true;
            const [s, g] = f.bars <= l.bars ? [f, l] : [l, f], insts = partsOf(s).filter(i => drums.has(i));
            let compared = 0, differ = 0;
            for (let k = 0; k < g.bars - 1; ++k)
            {
                const j = k%s.bars;
                if (j == s.bars - 1)
                    continue;
                ++compared;
                insts.some(i => !sameBar((s.barMap.get(i) || [])[j], (g.barMap.get(i) || [])[k], false, true)) && ++differ;
            }
            return compared > 0 && differ >= compared/2;
        };
        const rf = register(f), rl = register(l);
        liftWhich = {
            parts: partsOf(f).join() != partsOf(l).join(),
            register: rf !== null && rl !== null && Math.abs(rl - rf) >= 2,
            density: Math.abs(density(l) - density(f)) >= .15*Math.max(density(f), 1),
            drums: drumsDiffer(),
            key: (f.section.key || 0) != (l.section.key || 0),
        };
        lift = Object.values(liftWhich).filter(Boolean).length;
    }

    // ---- ending: through the layout, real pitches
    let ending = { tonicChord: false, tonicBass: false, leadHeld: false };
    try
    {
        const layout = g.songLayout(song);
        const lastSec = info[info.length - 1], stepSamples = Math.round(g.musicRate*60/song.bpm/song.stepsPerBeat);
        const sectionStart = info.slice(0, -1).reduce((s, x) => s + x.bars*barSteps, 0);
        const notes = layout.notes.filter(n => n.position == song.order.length - 1);
        const pitchedAll = notes.filter(n => !isDrum(n.inst));
        const endStep = Math.max(...pitchedAll.map(n => n.step)), bar = Math.floor((endStep - sectionStart)/barSteps), barStart = sectionStart + bar*barSteps;
        const pitched = pitchedAll.filter(n => n.step < barStart + barSteps && n.step + n.length/stepSamples > barStart);
        const tonicPc = ((song.key || 0) + (lastSec.section.key || 0))%12;
        const pc = n => ((Math.round(n.pitch - (song.instruments[n.inst].tune || 0)) - tonicPc)%12 + 12)%12;
        const lastChord = lastSec.section.chords[bar%lastSec.section.chords.length];
        const lowest = pitched.length ? pitched.reduce((a, n) => n.pitch < a.pitch ? n : a) : null;
        const leadNotes = notes.filter(n => melody.has(n.inst));
        const lastLead = leadNotes.length ? leadNotes.reduce((a, n) => n.time > a.time ? n : a) : null;
        ending = { tonicChord: lastChord == 0, tonicBass: !!lowest && pc(lowest) == 0, leadHeld: !!lastLead && lastLead.length >= beat*stepSamples*.95 };
    }
    catch (e)
    {
        ending.error = String(e.message || e);
    }

    return { sections: info.length, repeats, accRepeats, materialRepeats, returns, curveMotion, peakCurves, peakMotion, longMotion, waves,
        boundaries, intoPeak: intoPeak.length, intoPeakWithDevice: withDevice, sameEverywhere, motion, lift, liftWhich, liftFrom, ending,
        notesPerBar: info.map(x => +(x.notes.length/x.bars).toFixed(1)), partsBySection: info.map(x => x.parts.size), names: info.map(x => x.name) };
}

const STYLES = ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'techno', 'piano', 'house', 'jazzhop'];

function styleTable(style, count = 40, first = 1001)
{
    const st = G.musicStyleNamed(style), rows = [];
    for (let s = first; s < first + count; ++s)
        rows.push(measure(G.generate(style, {}, seeded(s)), st));
    const round = x => +x.toFixed(2);
    const share = f => round(rows.filter(f).length/rows.length);
    const mean = f => round(rows.reduce((a, r) => a + f(r), 0)/rows.length);
    // the mean of a per-song value over the songs that have it
    const meanOf = key => (p => p.length ? round(p.reduce((a, r) => a + r[key], 0)/p.length) : null)(rows.filter(r => r[key] !== null));
    const rets = rows.flatMap(r => r.returns), retMean = key => rets.length ? round(rets.reduce((a, r) => a + r[key], 0)/rets.length) : null;
    const intoPeak = rows.flatMap(r => r.boundaries.filter(b => b.peak));
    const lifted = rows.filter(r => r.lift !== null);
    return {
        style,
        repeatsPerSong: mean(r => r.repeats), songsWithRepeat: share(r => r.repeats > 0),
        accRepeatsPerSong: mean(r => r.accRepeats), materialRepeatsPerSong: mean(r => r.materialRepeats),
        intoPeakWithDevice: intoPeak.length ? round(intoPeak.filter(b => b.devices.length).length/intoPeak.length) : null,
        devicesIntoPeak: intoPeak.length ? Object.fromEntries(DEVICES.map(d => [d, round(intoPeak.filter(b => b.devices.includes(d)).length/intoPeak.length)])) : null,
        sameDeviceEverywhere: share(r => r.sameEverywhere),
        motionLongSections: meanOf('motion'), curveLongSections: meanOf('curveMotion'), longMotion: meanOf('longMotion'),
        curvePeaks: meanOf('peakCurves'), peakMotion: meanOf('peakMotion'), wavesPerSong: mean(r => r.waves),
        returnSameness: retMean('all'), returnAccSameness: retMean('acc'), returnMaterialSameness: retMean('material'),
        lastPeakLift2: lifted.length ? round(lifted.filter(r => r.lift >= 2).length/lifted.length) : null,
        endTonicChord: share(r => r.ending.tonicChord), endTonicBass: share(r => r.ending.tonicBass), endLeadHeld: share(r => r.ending.leadHeld),
        endErrors: rows.filter(r => r.ending.error).length,
    };
}

module.exports = { measure, styleTable, STYLES, family, isPeak };

if (require.main === module)
{
    const a = process.argv.slice(2);
    if (a[0] == 'song')
    {
        const st = G.musicStyleNamed(a[1]), r = measure(G.generate(a[1], {}, seeded(+a[2])), st);
        console.log(JSON.stringify(r, null, 1));
    }
    else
    {
        const styles = a[0] && a[0] != 'all' ? a[0].split(',') : STYLES, count = +a[1] || 40, first = +a[2] || 1001;
        for (const s of styles)
            console.log(JSON.stringify(styleTable(s, count, first)));
    }
}
