'use strict';

///////////////////////////////////////////////////////////////////////////////
// layout.js - a song laid out as one list of notes in time
//
// songLayout walks the order, its sections and their patterns and returns every note that
// sounds, sorted by time, with the seed's subtle variation applied. No audio is made
// here: the list is exact and testable, the bake renders from it, and a visualiser or a
// game reads the same list to follow the music.
//
// Time is in samples. A step is a whole number of samples, so every step lands on one.
//
// RUBATO (section.timeMap { phrase, amount }, overnight 2): time inside each phrase of a section
// (phrase bars, the last one ending at the section's end) is warped by f(x) = x - amount*x*(1 - x):
// a little ahead early in the phrase, broadening into its end, the phrase's ends fixed, so every
// bar line between phrases, every section and the loop keep their exact samples. Note-on,
// note-off and pedal times all pass through the same map (a held note and its pedal stay
// together). Without a timeMap, time is steps times stepSamples, exactly as before.
//
// RITARDANDO (section.ritard r, 0 to 1; an outro's): the section slows as it goes, a step's
// length growing evenly from one step at its start to 1 + r steps at its end (local time
// w -> w + r*w*w/(2N) over its N steps, after any rubato), so its notes span N*(1 + r/2) steps'
// time; the section is that padded up to the next quarter bar (layoutRitardBars), so an ending
// lasts a round length, the pad a moment more of its ring. Past its notes (a held note) time
// runs at the slowest tempo. Sections after it start later by
// what it added; sections before it are as they were.
//
// THE SECTION'S KEY (section.key, overnight 6): every pitched part (the timpani too; a drum is
// not) moves by that many semitones in that section.
//
// CHORD CHANGES (layout.chordChanges, overnight 5): the sample times of the bar lines where the
// chord changes (its root, its quality in section.qualities, or the section's key), and of the half of a bar that has a second one (section.halves), through each section's own warp, and the song's end when the loop's first chord
// differs from the last (the wrap). A plucked or struck voice is muted there (bake.js).
//
// Pitch is in semitones from the instrument's own pitch (A3 for a pitched instrument).
// For a pitched note: the chord in force when the note starts, then the scale.
//   in scale (the default): the note's degree is counted from the chord's, in the scale
//   parallel (song.parallel): the whole pattern moves by the chord's root in semitones,
//     as SP13KTRA's harmony does, so its notes may leave the scale
// A drum's degree is a plain semitone offset: key, scale and chord do not move it.
//
// songLayout takes a song from songValidate and trusts it.
//
// Called from: bake.js musicBakeSteps.
///////////////////////////////////////////////////////////////////////////////

// a ritardando's section in bars: its slowed bars, bars*(1 + r/2), up to the next quarter bar
// (the 1e-9: a product that should be whole, such as 2*1.25, is not padded a quarter)
const layoutRitardBars = (bars, r) => Math.ceil(bars*(1 + r/2)*4 - 1e-9)/4;

function songLayout(song)
{
    const stepSamples = Math.round(musicRate*60/song.bpm/song.stepsPerBeat),
        barSteps = song.beatsPerBar*song.stepsPerBeat,
        count = song.scale.length,
        // a scale degree in semitones: any degree, below the root too
        semitones = d => song.scale[(d%count + count)%count] + 12*Math.floor(d/count),
        infos = song.instruments.map(instrumentInfo),
        notes = [], sections = [], pedalSteps = {}, maps = [],
        chordChanges = [], // (overnight 5: where the chord changes, in samples)
        // a section's chord in a bar: its root, its quality and its key, as one value
        chordOf = (section, b) =>
        {
            const at = b%section.chords.length;
            return section.chords[at] + '|' + (section.qualities && section.qualities[at] || '') + '|' + (section.key || 0);
        };
    let lastChord = null;

    let startStep = 0;   // the section's first step, counted from the song's start
    let startSample = 0; // and its first sample (startStep*stepSamples until a ritardando)
    song.order.forEach((sectionIndex, position) =>
    {
        const section = song.sections[sectionIndex], sectionSteps = section.bars*barSteps, map = section.timeMap, sectionStart = startStep,
            r = section.ritard || 0, firstSample = startSample, extra = startSample - startStep*stepSamples,
            sectionSamples = r ? Math.round(layoutRitardBars(section.bars, r)*barSteps*stepSamples) : sectionSteps*stepSamples;
        // rubato: a step of the section in the section's own (warped) steps
        const phrase = s =>
        {
            if (!map || s <= 0 || s >= sectionSteps)
                return s;
            const P = map.phrase*barSteps, at = Math.floor(s/P)*P, span = Math.min(P, sectionSteps - at), x = (s - at)/span;
            return at + (x - map.amount*x*(1 - x))*span;
        };
        // a step of this section (any, fractional too) in samples from the song's start
        const warp = r ? s =>
        {
            const w = phrase(s), N = sectionSteps;
            return firstSample + (w <= N ? w + r*w*w/(2*N) : N*(1 + r/2) + (w - N)*(1 + r))*stepSamples;
        } : s =>
        {
            if (!map || s <= 0 || s >= sectionSteps)
                return (sectionStart + s)*stepSamples + extra;
            const P = map.phrase*barSteps, at = Math.floor(s/P)*P, span = Math.min(P, sectionSteps - at), x = (s - at)/span;
            return (sectionStart + at + (x - map.amount*x*(1 - x))*span)*stepSamples + extra;
        };
        for (const [patternIndex, from, to] of notes.length < songLimits.songNotes ? section.patterns : [])
        {
            const pattern = song.patterns[patternIndex], inst = pattern.inst,
                instrument = song.instruments[inst], vary = instrument.vary, group = instrument.pedalGroup;
            // the pattern starts at fromBar and repeats until toBar cuts it
            for (let first = from; first < to && notes.length < songLimits.songNotes; first += pattern.bars)
            {
                // its pedal, each repeat's own, cut where the placement is cut
                if (group && pattern.pedals)
                    for (const [a, b] of pattern.pedals)
                    {
                        const start = first*barSteps + a, end = Math.min(to*barSteps, first*barSteps + b);
                        start < end && (pedalSteps[group] ||= []).push([Math.round(warp(start)), Math.round(warp(end))]);
                    }
                for (const [step, degree, length, velocity, accidental = 0] of pattern.notes)
                {
                    if (notes.length >= songLimits.songNotes)
                        break; // a song past the limit plays its first notes only
                    const bar = first + (step/barSteps|0);
                    if (bar >= to)
                        continue;

                    const sectionStep = first*barSteps + step, songStep = startStep + sectionStep;
                    if (hashRandom(song.seed, inst, songStep, hashDrop) < vary.drop)
                        continue;

                    const chord = pattern.fixed ? 0 : section.chords[bar%section.chords.length];
                    const pitch = instrument.tune + (infos[inst].drum ? degree :
                        song.key + (section.key || 0) + 12*instrument.octave + accidental +
                        (song.parallel ? semitones(chord) + semitones(degree) : semitones(chord + degree)));

                    // swing delays every second step; the timing variation is up to 20 ms either way
                    const onset = warp(sectionStep);
                    const time = onset
                        + (instrument.lag ? instrument.lag*.001*musicRate : 0) // (overnight 3: a part's own feel)
                        + (songStep&1 ? song.swing*stepSamples : 0)
                        + (hashRandom(song.seed, inst, songStep, hashTime)*2 - 1)*vary.time*.02*musicRate;

                    const note = {
                        time: Math.max(0, Math.round(time)),
                        inst, pitch,
                        length: map || r ? Math.round(warp(sectionStep + length)) - Math.round(onset) : length*stepSamples,
                        vel: velocity*(1 - vary.vel*hashRandom(song.seed, inst, songStep, hashVelocity)),
                        step: songStep, position };
                    // section dynamics: a gain at the note's onset, apart from its velocity
                    if (section.gain)
                        note.gain = section.gain[0] + (section.gain[1] - section.gain[0])*sectionStep/(section.bars*barSteps);
                    notes.push(note);
                }
            }
        }
        // the bar lines where the chord changes, and a bar's half (through the same warp as the notes)
        for (let b = 0; b < section.bars; ++b)
        {
            const c = chordOf(section, b);
            lastChord !== null && c !== lastChord && chordChanges.push(Math.round(warp(b*barSteps)));
            lastChord = c;
            const half = section.halves && section.halves[b%section.chords.length];
            if (half && half + '|' + (section.key || 0) !== c)
                chordChanges.push(Math.round(warp((b + .5)*barSteps))), lastChord = half + '|' + (section.key || 0);
        }
        const steps = sectionSteps;
        sections.push({ section: sectionIndex, start: startSample, end: startSample + sectionSamples });
        maps.push({ startStep, steps, warp, startSample, samples: sectionSamples, straight: !map && !r });
        startStep += steps;
        startSample += sectionSamples;
    });

    // by time; notes at the same moment keep a fixed order
    notes.sort((a, b) => a.time - b.time || a.inst - b.inst || a.pitch - b.pitch);

    // each pedal group's intervals (in samples already, through the section's time map): sorted, half-open, merged where they overlap
    // (touching is a lift and a press again, which damps what was held)
    const pedals = {};
    for (const group in pedalSteps)
    {
        const merged = pedals[group] = [];
        for (const [a, b] of pedalSteps[group].sort((x, y) => x[0] - y[0] || x[1] - y[1]))
        {
            const last = merged[merged.length - 1];
            last && a < last[1] ? last[1] = Math.max(last[1], b) : merged.push([a, b]);
        }
    }

    // the inverse of the time map: a sample's song step (fractional); in straight time, sample /
    // stepSamples. For readers that count in steps (tools/score-print.js, tools/writing.js)
    const stepAt = sample =>
    {
        const m = maps.find(m => sample < m.startSample + m.samples) || maps[maps.length - 1];
        if (!m)
            return sample/stepSamples;
        if (m.straight || sample <= m.startSample || sample >= m.startSample + m.samples)
        {
            // (straight time, as before a ritardando; past the last section's end, at its pace)
            const pace = sample >= m.startSample + m.samples && !m.straight ? m.samples/m.steps : stepSamples,
                base = sample >= m.startSample + m.samples ? m.startStep + m.steps : m.startStep,
                from = sample >= m.startSample + m.samples ? m.startSample + m.samples : m.startSample;
            return m.startSample == m.startStep*stepSamples && m.straight ? sample/stepSamples : base + (sample - from)/pace;
        }
        let lo = 0, hi = m.steps;
        for (let k = 0; k < 40; ++k)
        {
            const mid = (lo + hi)/2;
            m.warp(mid) < sample ? lo = mid : hi = mid;
        }
        return m.startStep + (lo + hi)/2;
    };

    // the loop's wrap: the last chord back to the loop's first
    const loopSection = song.sections[song.order[song.loop]];
    loopSection && lastChord !== null && chordOf(loopSection, 0) !== lastChord && chordChanges.push(startSample);

    const layout = {
        notes, sections, pedals, chordChanges,
        stepSamples, barSteps,
        beatSamples: stepSamples*song.stepsPerBeat,
        length: startSample,                      // the whole song, in samples
        loopStart: sections[song.loop].start,     // where playback returns to
        // where the outro starts (the song's end without one)
        loopEnd: song.loopEnd < sections.length ? sections[song.loopEnd].start : startSample };
    // (not enumerable: a layout stays plain data, compared and serialised as before)
    // timeAt(position, bar): the sample of a bar (fractional too) of the section at a position in
    // the order, through its warp (bake.js musicCurves)
    Object.defineProperty(layout, 'timeAt', { value: (position, bar) => maps[position].warp(bar*barSteps) });
    return Object.defineProperty(layout, 'stepAt', { value: stepAt });
}

// THE LOOP BY ITSELF (overnight 24; a file that repeats without a gap): the song up to its loop's end, laid out with the notes before the loop left out.
// Baked round the loop (no ending) and cut at layout.loopStart, it starts with the echo and the room of its own end. (Not the loop's sections as a song of
// their own: a note's small differences are drawn from its place in the song, so those would be other notes than the ones heard.)
// song: validated. Returns { song, layout }, as musicBake's option laid takes them
function songLoopOnly(song)
{
    const cut = { ...song, order: song.order.slice(0, song.loopEnd) }, layout = songLayout(cut);
    // (by the section they are in: a first note played a little early is the loop's too, and begins with it)
    layout.notes = layout.notes.filter(n => n.position >= song.loop).map(n => n.time < layout.loopStart ? { ...n, time: layout.loopStart } : n);
    return { song: cut, layout };
}

// THE SONG AS HEARD ONCE THROUGH (a file, the tool's playing): the intro, the loop (the order
// from song.loop up to song.loopEnd) played loops more times, then the outro. Returns a new
// song whose order is written out; its loop and loopEnd mark the first time round and the
// outro. Fewer loops than asked if more would pass songMaxSeconds or the order's limit.
// fill: then, if the whole loop no longer fits, the most of the loop's end that does (its last
// sections, often the last chorus, played again just before the outro: what leads into the
// outro stays as written). song: validated.
function songUnroll(song, loops = 0, fill = false)
{
    const head = song.order.slice(0, song.loopEnd), body = song.order.slice(song.loop, song.loopEnd),
        tail = song.order.slice(song.loopEnd),
        barSeconds = 60/song.bpm*song.beatsPerBar,
        // a section with a ritardando lasts longer (songLayout)
        seconds = list => list.reduce((sum, s) => sum + (song.sections[s].ritard ? layoutRitardBars(song.sections[s].bars, song.sections[s].ritard) : song.sections[s].bars), 0)*barSeconds,
        fits = next => seconds(next.concat(tail)) <= songMaxSeconds && next.length + tail.length <= songLimits.order;
    let order = head;
    for (let k = 0; k < loops && fits(order.concat(body)); ++k)
        order = order.concat(body);
    for (let from = 1; fill && from < body.length; ++from)
        if (fits(order.concat(body.slice(from))))
        {
            order = order.concat(body.slice(from));
            break;
        }
    return { ...song, order: order.concat(tail), loop: song.loop, loopEnd: order.length };
}
