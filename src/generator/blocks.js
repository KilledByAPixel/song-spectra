'use strict';

///////////////////////////////////////////////////////////////////////////////
// blocks.js - the musical building blocks every style writes music with
//
// Each block takes a seeded rng and settings and returns notes in pattern form:
//   [step, degree, length, velocity]
//
// When o.chords is provided (for key-relative `fixed: true` patterns), every melodic,
// bass and chord block is harmony-aware:
//   - Chords use smooth voice leading (minimal movement, preserved common tones)
//   - Bass folds chord roots into the low-end sweet spot and adds approach pickups
//   - Melodies stay in a singable range, target each bar's actual chord tones on strong
//     beats, breathe with curated rhythmic hooks & rests, and form A-A'-A-B phrase arcs
//   - Counter-melodies interlock with the lead (answering in rests or voice-led arps)
//
// When o.chords is omitted, blocks still work chord-relatively (for legacy callers/tests).
//
// Called from: band.js, piano.js, techno.js.
///////////////////////////////////////////////////////////////////////////////

// a seeded random function (mulberry32)
function musicSeeded(seed)
{
    let s = seed | 0;
    return () =>
    {
        s = s + 0x6D2B79F5 | 0;
        let t = Math.imul(s ^ s >>> 15, 1 | s);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0)/4294967296;
    };
}

// pick by weight: weights is {name: weight}
const blockWeighted = (rng, weights) =>
{
    const names = Object.keys(weights), total = names.reduce((t, k) => t + weights[k], 0);
    let r = rng()*total;
    for (const k of names)
        if ((r -= weights[k]) < 0)
            return k;
    return names[names.length - 1];
};

///////////////////////////////////////////////////////////////////////////////
// rhythm & Euclidean helpers

// hits spread as evenly as possible over steps, rotated right by rotate
function blockEuclid(hits, steps, rotate = 0)
{
    steps = Math.max(0, steps | 0);
    hits = Math.max(0, Math.min(steps, hits | 0));
    const bits = [];
    for (let i = 0; i < steps; ++i)
        bits.push(i*hits%steps < hits ? 1 : 0);
    const r = steps ? ((rotate | 0)%steps + steps)%steps : 0;
    return bits.map((b, i) => bits[(i - r + steps)%steps]);
}

function blockEuclidSetting(x)
{
    if (!Array.isArray(x))
        return null;
    const [h, n, r] = x.map(v => Math.round(+v) || 0);
    const steps = Math.max(1, Math.min(32, n));
    return [Math.max(0, Math.min(32, h)), steps, ((r%steps) + steps)%steps];
}

const blockOnsets = bits => bits.reduce((list, b, i) => (b && list.push(i), list), []);

// curated rhythmic bar cells (negative numbers = rests) that breathe and groove naturally
const blockCells4 =
{
    sparse: [
        [8, 4, -4], [6, 2, 8], [12, -4], [4, 8, -4], [6, 2, 4, -4],
        [-4, 4, 8], [8, -4, 4], [4, 4, 4, -4], [10, 2, -4], [8, 8],
    ],
    medium: [
        [4, 2, 2, 4, -4], [6, 2, 4, 2, 2], [3, 3, 2, 4, -4], [2, 2, 4, 4, -4],
        [4, 2, 4, 2, -4], [3, 3, 4, 2, -4], [-2, 2, 4, 2, 2, -4], [4, 4, 2, 2, 4],
        [2, 4, 2, 4, -4], [6, 2, 2, 2, -4], [4, 2, 2, 2, 2, -4], [3, 3, 2, 2, 2, 4],
    ],
    busy: [
        [2, 2, 2, 2, 4, 2, 2], [3, 3, 2, 2, 2, 4], [2, 2, 3, 3, 2, 4],
        [2, 1, 1, 2, 2, 4, -2, 2], [3, 3, 2, 3, 3, 2], [2, 2, 2, 2, 2, 2, 4],
        [4, 2, 2, 2, 1, 1, 4], [2, 2, 4, 2, 1, 1, 2, 2], [1, 1, 2, 2, 2, 4, 2, 2],
    ],
};
const blockCells3 =
{
    sparse: [[8, -4], [6, 2, 4], [4, 8], [12], [-4, 4, 4], [4, 4, -4]],
    medium: [[4, 2, 2, 4], [6, 2, 2, 2], [2, 2, 4, -4], [4, 4, 2, 2], [3, 3, 6], [4, 2, 4, -2]],
    busy:   [[2, 2, 2, 2, 2, 2], [2, 2, 2, 4, 2], [3, 3, 2, 2, 2], [2, 1, 1, 2, 2, 4], [4, 2, 2, 2, 2]],
};

function blockRhythmBar(rng, barSteps, density)
{
    const bank = barSteps == 12 ? blockCells3 : blockCells4;
    if (barSteps == 16 || barSteps == 12)
    {
        const tier = density < .32 ? 'sparse' : density > .66 ? 'busy' : 'medium';
        // occasionally borrow from an adjacent tier for organic variety
        const pick = rng() < .78 ? tier : tier == 'medium' ? (rng() < .5 ? 'sparse' : 'busy') : 'medium';
        return musicPick(rng, bank[pick]).slice();
    }
    // fallback for unusual meters
    const lengths = [], options = [[8, 1 - density], [4, 1.2], [2, .4 + 1.2*density], [1, .5*density*density]];
    for (let at = 0; at < barSteps;)
    {
        const fit = options.filter(([n]) => at + n <= barSteps);
        const n = Number(blockWeighted(rng, Object.fromEntries(fit.map(([x, w]) => [x, Math.max(.01, w)]))));
        lengths.push(at && rng() < .18*(1 - density) ? -n : n);
        at += n;
    }
    return lengths;
}

// a cadence bar: gentle resolution note + breathing rest at the end of a 4-bar phrase
function blockCadenceBar(rng, barSteps, density)
{
    if (barSteps == 12)
        return musicPick(rng, [[8, -4], [4, 4, -4], [6, 2, -4], [12]]).slice();
    if (density < .35)
        return musicPick(rng, [[8, -8], [12, -4], [4, 8, -4]]).slice();
    return musicPick(rng, [[4, 8, -4], [2, 2, 8, -4], [4, 4, 4, -4], [6, 6, -4], [8, -8], [2, 2, 4, 4, -4]]).slice();
}

///////////////////////////////////////////////////////////////////////////////
// harmony & voice-leading helpers

// chord tones in scale degrees relative to chord root, aware of 5-note vs 7-note scales
function blockChordOffsets(n)
{
    return n <= 5 ? [0, 1, 3] : [0, 2, 4];
}

// chord root for a given bar (0 if no chord progression was given)
const blockChordAt = (o, bar) => o.chords && o.chords.length ? o.chords[bar % o.chords.length] : 0;

// nearest tone of the bar's chord to degree `d`
function blockNearestChordTone(d, n, chord = 0, extra = false)
{
    const offsets = extra && n >= 7 ? [0, 2, 4, 6] : blockChordOffsets(n);
    let best = d, gap = 99;
    for (let oct = -3; oct <= 3; ++oct)
        for (const c of offsets)
        {
            const t = chord + c + oct * n;
            const dist = Math.abs(t - d);
            if (dist < gap)
                gap = dist, best = t;
        }
    return best;
}

const blockClamp = (d, lo = -4, hi = 12) => Math.max(lo, Math.min(hi, Math.round(d))) || 0;

// musical velocity with phrasing arc & metric accent
function blockVelocity(rng, step, beat = 4, total = 64)
{
    const phrasePos = total > 0 ? step / total : 0;
    const arc = .92 + .12 * Math.sin(Math.PI * phrasePos); // gentle swell toward phrase climax
    const metric = step % (beat * 4) == 0 ? .92 : step % beat == 0 ? .8 : step % 2 == 0 ? .7 : .6;
    return +Math.min(1, Math.max(.35, metric * arc + (rng() - .5) * .08)).toFixed(2);
}

// build notes from bar rhythms + degree generator, resolving phrase endings cleanly
function blockFromRhythm(rng, o, rhythms, degreeAt, end = true)
{
    const notes = [], total = o.bars * o.barSteps, n = o.scaleLength || 7, beats = o.beats || 4;
    let at = 0, k = 0;
    for (const bar of rhythms)
        for (const length of bar)
        {
            if (length > 0)
                notes.push([at, degreeAt(at, k++, length), length, blockVelocity(rng, at, beats, total)]);
            at += Math.abs(length);
        }
    // phrase resolution: every 4-bar phrase lands on a chord tone (final phrase resolves strongly)
    if (end && notes.length)
    {
        const last = notes[notes.length - 1];
        const bar = (last[0] / o.barSteps) | 0;
        const chord = blockChordAt(o, bar);
        const target = o.resolveTo != undefined ? blockNearestChordTone(o.resolveTo, n, chord) :
            blockNearestChordTone(last[1], n, chord);
        last[1] = target;
        // hold final note nicely without obliterating an intentional trailing rest
        const rem = total - last[0];
        last[2] = Math.min(rem, Math.max(last[2], Math.min(rem, o.barSteps / 2 | 0)));
    }
    return notes.map(x => [x[0], blockClamp(x[1], -6, 15), Math.max(1, Math.min(x[2], total - x[0])), x[3]]);
}

// choose next melodic pitch with smooth stepwise motion, occasional expressive leaps + recovery,
// and strong-beat chord-tone gravity
function blockStepPitch(rng, prev, targetCenter, chord, n, strong, leapBias = .22, lo = -2, hi = 11)
{
    let d;
    if (strong)
    {
        // gravitate toward a nearby chord tone without wild jumps
        const pull = prev == null ? targetCenter : prev + Math.sign(targetCenter - prev) * (rng() < .6 ? 1 : 0);
        d = blockNearestChordTone(pull + musicPick(rng, [-1, 0, 0, 1]), n, chord);
        // avoid getting stuck repeating the same strong-beat pitch endlessly
        if (d === prev && rng() < .65)
            d = blockNearestChordTone(d + (d <= targetCenter ? 2 : -2), n, chord);
    }
    else
    {
        const p = prev == null ? blockNearestChordTone(targetCenter, n, chord) : prev;
        // stepwise motion most of the time, occasional expressive 3rd/4th leap
        const dir = targetCenter > p + 1 ? 1 : targetCenter < p - 1 ? -1 : rng() < .5 ? 1 : -1;
        if (rng() < leapBias)
            d = p + dir * musicPick(rng, [2, 3]);
        else
            d = p + musicPick(rng, [dir, dir, dir, -dir, 0]);
        if (d === prev && rng() < .7)
            d += dir;
    }
    return blockClamp(d, lo, hi);
}

///////////////////////////////////////////////////////////////////////////////
// melodies

const blockMelodies =
{
    // SP13KTRA's stride walk (kept for techno & chiptune retro arps)
    stride(rng, o)
    {
        const bits = musicPick(rng, musicStepPatterns), rate = o.density > .6 ? 0 : 1, stride = 1 + musicInt(rng, 5),
            n = o.scaleLength || 7, octave = n + 1, notes = [];
        for (let t = 0; t < o.bars * o.barSteps; ++t)
            if (bits >> (t % 16) & 1)
            {
                const bar = (t / o.barSteps) | 0;
                const base = o.chords ? blockChordAt(o, bar) : 0;
                const d = blockClamp((base + (t >> rate) * stride) % octave, -2, 12);
                notes.push([t, d, Math.min(1 + rate, o.bars * o.barSteps - t), blockVelocity(rng, t, o.beats || 4, o.bars * o.barSteps)]);
            }
        return notes.length ? notes : [[0, 0, o.barSteps, .9]];
    },

    // overnight 5: a lead from public-domain cells (the Piano style's Mutopia library, curated and
    // reviewed: library/piano-pd-*.js): two bars of a statement, the same again over the next
    // chords, a climax, a cadence; each realized over its own bars' chords (compose.js
    // composeCell: chord tones and scale steps), kept near the register, and written as scale
    // degrees: a band style keeps every note in its scale, so a cell's chromatic approach (a
    // semitone into its target) becomes the scale degree under it, a step. Needs o.scale
    // (semitones); a meter or mode with no cells, or no library, falls back to the motif.
    cells(rng, o)
    {
        const lib = typeof libraryPianoPD != 'undefined' ? libraryPianoPD : null, scale = o.scale, n = o.scaleLength || 7;
        const mode = scale && scale[2] == 3 ? 'minor' : 'major', beats = o.beats || 4, span = 2*o.barSteps;
        const of = role => lib ? lib.cells.filter(c => (c.meter || 4) == beats && c.role == role && (c.modes || []).includes(mode)) : [];
        const statements = of('statement');
        if (!scale || n != 7 || !statements.length || o.bars < 4)
            return blockMelodies.motif(rng, o);
        const pick = list => list.length ? musicPick(rng, list) : musicPick(rng, statements);
        const statement = pick(statements), plan = [statement, statement, pick(of('climax')), pick(of('cadence'))];
        const semis = d => harmonySemitone(scale, d), reg = o.register ?? Math.round(n*.5);
        const window = [semis(reg - 5), semis(reg + 9)], notes = [];
        let prev;
        for (let u = 0; u < o.bars/2; ++u)
        {
            const cell = plan[u % plan.length], from = u*span;
            // the chord's tones (pitch classes from the tonic) at a step of the cell
            const chordAt = step => { const r = blockChordAt(o, (from + step)/o.barSteps | 0); return [0, 2, 4].map(k => ((semis(r + k) % 12) + 12) % 12); };
            const root = blockChordAt(o, from/o.barSteps | 0), anchor = semis(reg) + ((((semis(root) - semis(reg)) % 12) + 18) % 12) - 6;
            const made = composeCell(cell, chordAt, scale, anchor, window, semis(reg) + (u == 2 ? 2 : 0), prev);
            for (const x of made)
            {
                const [d] = composeDegree(scale, x.pitch), len = Math.max(1, Math.min(x.len, o.bars*o.barSteps - from - x.step));
                notes.push([from + x.step, d, len, x.vel]);
            }
            made.length && (prev = made[made.length - 1].pitch);
        }
        return notes.length ? notes : blockMelodies.motif(rng, o);
    },

    // memorable motif developed over 4 or 8 bars in an A - A' - A - Cadence arc,
    // keeping its rhythmic DNA while smoothly voice-leading into each bar's chord
    motif(rng, o)
    {
        const n = o.scaleLength || 7, center = o.register ?? Math.round(n * .55);
        const lo = center - 4, hi = center + 5;
        const barA = blockRhythmBar(rng, o.barSteps, o.density);
        const barB = rng() < .55 ? barA.slice() : blockRhythmBar(rng, o.barSteps, o.density);
        const rhythms = [];
        for (let bar = 0; bar < o.bars; ++bar)
        {
            const p = bar % 4;
            rhythms.push(p == 0 ? barA : p == 1 ? barB : p == 2 ? barA : blockCadenceBar(rng, o.barSteps, o.density));
        }
        // craft the core 1-bar melodic interval shape (relative steps from the bar's anchor)
        const countA = barA.filter(x => x > 0).length || 1;
        const shape = [0];
        let acc = 0;
        for (let i = 1; i < countA; ++i)
        {
            acc = blockClamp(acc + musicPick(rng, [-1, -1, 1, 1, 2, -2, 0]), -3, 4);
            shape.push(acc);
        }
        const lift = musicPick(rng, [1, 2, -1, 2]);
        let prev = null;
        return blockFromRhythm(rng, o, rhythms, (at, k) =>
        {
            const bar = (at / o.barSteps) | 0, inBar = at % o.barSteps;
            const chord = blockChordAt(o, bar), place = bar % 4;
            // emotional climax in the 3rd bar of the second half (or bar 2 of 4)
            const climax = (o.bars >= 8 ? bar == 6 : bar == 2) ? 2 : 0;
            const anchor = blockNearestChordTone(center + (place == 1 ? lift : 0) + climax, n, chord);
            const idx = rhythms[bar].slice(0).reduce((c, v) => c, 0); // unused; compute note index in bar
            let noteInBar = 0;
            for (let pos = 0, j = 0; j < rhythms[bar].length && pos < inBar; ++j)
            {
                if (rhythms[bar][j] > 0) ++noteInBar;
                pos += Math.abs(rhythms[bar][j]);
            }
            let d;
            if (place == 3)
            {
                // cadence bar: question on bar 3 of 8 (land on 5th/3rd), resolve home at end
                const target = bar == o.bars - 1 ? blockNearestChordTone(center, n, chord) :
                    blockNearestChordTone(center + 2, n, chord);
                d = noteInBar == 0 && prev != null ? blockClamp(Math.round((prev + target) / 2), lo, hi) : target;
            }
            else
            {
                d = blockClamp(anchor + shape[noteInBar % shape.length], lo, hi);
                if (inBar == 0)
                    d = blockNearestChordTone(d, n, chord);
            }
            return prev = d;
        });
    },

    // singing contour line along an expressive musical arch/wave, landing cleanly on chord tones
    contour(rng, o)
    {
        const n = o.scaleLength || 7, center = o.register ?? Math.round(n * .55);
        const lo = center - 4, hi = center + 6;
        const kind = musicPick(rng, ['arch', 'arch', 'wave', 'rise', 'fall']);
        const span = 3 + musicInt(rng, 4), total = o.bars * o.barSteps;
        const curve = x => kind == 'arch' ? Math.sin(Math.PI * x) :
            kind == 'rise' ? Math.sin(Math.PI * .5 * x) :
            kind == 'fall' ? 1 - x * .85 :
            .5 + .5 * Math.sin(2 * Math.PI * x * (o.bars >= 8 ? 2 : 1.5));

        // reuse rhythm across pairs of bars so the melody feels cohesive, not random!
        const r1 = blockRhythmBar(rng, o.barSteps, o.density);
        const r2 = blockRhythmBar(rng, o.barSteps, o.density);
        const rhythms = [];
        for (let bar = 0; bar < o.bars; ++bar)
            rhythms.push(bar % 4 == 3 ? blockCadenceBar(rng, o.barSteps, o.density) : bar % 2 == 0 ? r1 : r2);

        const strongStep = o.barSteps == 12 ? 12 : 8;
        let prev = null;
        return blockFromRhythm(rng, o, rhythms, at =>
        {
            const bar = (at / o.barSteps) | 0, inBar = at % o.barSteps;
            const chord = blockChordAt(o, bar);
            const target = center - 1 + span * (curve(at / total) - .35);
            const strong = inBar == 0 || inBar % strongStep == 0;
            return prev = blockStepPitch(rng, prev, target, chord, n, strong, .18, lo, hi);
        });
    },

    // true Antecedent / Consequent (Question & Answer):
    // bars 1-2 ask a musical question ending open; bars 3-4 answer with the same rhythmic feel and resolve!
    callResponse(rng, o)
    {
        const n = o.scaleLength || 7, center = o.register ?? Math.round(n * .55);
        const lo = center - 4, hi = center + 6;
        const half = Math.max(1, Math.min(2, o.bars / 2 | 0));
        const callR = Array.from({ length: half }, (_, i) =>
            i == half - 1 ? blockCadenceBar(rng, o.barSteps, o.density) : blockRhythmBar(rng, o.barSteps, o.density));
        const rhythms = [];
        for (let bar = 0; bar < o.bars; ++bar)
        {
            const p = bar % (half * 2);
            if (p == half * 2 - 1)
                rhythms.push(blockCadenceBar(rng, o.barSteps, o.density));
            else
                rhythms.push(callR[bar % half]);
        }
        // craft the call's relative contour once, then adapt it cleanly to each chord
        const callLen = callR.flat().filter(x => x > 0).length || 1;
        const contour = [0];
        let cur = 0;
        for (let i = 1; i < callLen; ++i)
        {
            cur = blockClamp(cur + musicPick(rng, [-1, 1, 1, -2, 2, 0]), -3, 4);
            contour.push(cur);
        }
        const lift = musicPick(rng, [1, 2, -1]);
        let prev = null;
        return blockFromRhythm(rng, o, rhythms, (at, k) =>
        {
            const bar = (at / o.barSteps) | 0, inBar = at % o.barSteps;
            const chord = blockChordAt(o, bar);
            const isAnswer = ((bar / half) | 0) % 2 == 1;
            const posInPhrase = k % contour.length;
            const base = center + (isAnswer ? lift : 0) + (bar >= 4 && bar == 6 ? 2 : 0);
            let d = blockClamp(base + contour[posInPhrase], lo, hi);
            if (inBar == 0 || (isAnswer && bar % (half * 2) == half * 2 - 1))
                d = blockNearestChordTone(d, n, chord);
            else if (d === prev && rng() < .65)
                d = blockClamp(d + (d < center ? 1 : -1), lo, hi);
            return prev = d;
        });
    },

    // voice-led chord arpeggio: smoothly adapts to each bar's chord without jumping octaves
    arpeggio(rng, o)
    {
        const n = o.scaleLength || 7, offsets = blockChordOffsets(n);
        const span = rng() < .5 ? 1 : 2;
        const order = musicPick(rng, ['up', 'down', 'upDown', 'bounce']);
        const every = o.density > .58 ? 1 : 2, notes = [], total = o.bars * o.barSteps;
        for (let bar = 0; bar < o.bars; ++bar)
        {
            const chord = blockChordAt(o, bar);
            // keep the arpeggio anchored smoothly near root octave 0..span*n
            const base = ((chord % n) + n) % n;
            const tones = [];
            for (let oct = 0; oct < span; ++oct)
                for (const c of offsets)
                    tones.push(base + c + oct * n);
            tones.push(base + span * n);
            // fold high tones down an octave if chord root is high so arpeggios stay voice-led!
            const folded = o.chords ? tones.map(t => t > span * n + 2 ? t - n : t).sort((a, b) => a - b) : tones;
            const seq = order == 'up' ? folded :
                order == 'down' ? folded.slice().reverse() :
                order == 'upDown' ? folded.concat(folded.slice(1, -1).reverse()) :
                [folded[0], folded[2 % folded.length], folded[1 % folded.length], folded[folded.length - 1]];
            for (let s = 0, k = 0; s < o.barSteps; s += every, ++k)
            {
                const t = bar * o.barSteps + s;
                notes.push([t, blockClamp(seq[k % seq.length], -4, 15), every, blockVelocity(rng, t, o.beats || 4, total)]);
            }
        }
        return notes;
    },

    // hooky syncopated riff: tight rhythmic hook on a Euclidean or tresillo pattern,
    // repeated cleanly with chord-tone adaptation and an expressive bar-4 turnaround
    riff(rng, o)
    {
        const n = o.scaleLength || 7, center = o.register ?? Math.round(n * .45);
        const lo = center - 3, hi = center + 6;
        const hits = Math.max(3, Math.min(o.barSteps - 2, Math.round(3 + 5 * o.density + musicInt(rng, 2))));
        const onsets = blockOnsets(blockEuclid(hits, o.barSteps, musicInt(rng, 3)));
        // craft a catchy 3-to-5 note interval motif
        const motifLen = Math.min(onsets.length, 3 + musicInt(rng, 3));
        const offsets = [0];
        for (let i = 1; i < motifLen; ++i)
            offsets.push(musicPick(rng, [0, 1, 2, 3, -1, 4, 2].filter(x => x <= n)));
        const notes = [], total = o.bars * o.barSteps;

        for (let bar = 0; bar < o.bars; ++bar)
        {
            const chord = blockChordAt(o, bar);
            const anchor = blockNearestChordTone(center, n, chord);
            const turnaround = bar % 4 == 3;
            onsets.forEach((s, k) =>
            {
                // leave a small breath at the end of bar 4
                if (turnaround && k == onsets.length - 1 && onsets.length > 4)
                    return;
                const next = k + 1 < onsets.length ? onsets[k + 1] : o.barSteps;
                let d = anchor + offsets[k % offsets.length];
                if (turnaround && k >= onsets.length - 2)
                    d = blockNearestChordTone(center + (bar == o.bars - 1 ? 0 : 2), n, chord);
                else if (k == 0)
                    d = blockNearestChordTone(d, n, chord);
                const len = Math.max(1, Math.min(turnaround && k >= onsets.length - 2 ? next - s : 3, next - s));
                const t = bar * o.barSteps + s;
                notes.push([t, blockClamp(d, lo, hi), len, blockVelocity(rng, t, o.beats || 4, total)]);
            });
        }
        return notes;
    },
};

function blockMelody(method, rng, o)
{
    return (blockMelodies[method] || blockMelodies.contour)(rng, o);
}

// interlocking counter-melody: either answers inside the lead's rests/held spaces ('gaps')
// or weaves a clean voice-led arpeggio / ostinato in a complementary register
function blockCounter(method, rng, o)
{
    const n = o.scaleLength || 7, total = o.bars * o.barSteps;
    if (method == 'gaps' && o.leadNotes && o.leadNotes.length)
    {
        // mark steps where the lead starts a note (busy steps)
        const busy = new Uint8Array(total);
        for (const [step] of o.leadNotes)
            for (let j = 0; j < 2 && step + j < total; ++j)
                busy[step + j] = 1;

        const notes = [], center = o.register ?? Math.round(n * .5);
        let prev = null;
        for (let bar = 0; bar < o.bars; ++bar)
        {
            const chord = blockChordAt(o, bar), base = bar * o.barSteps;
            // find free pockets >= 3 steps and drop a gentle 2-3 note melodic answer
            for (let s = 0; s < o.barSteps;)
            {
                if (busy[base + s]) { ++s; continue; }
                let run = 0;
                while (s + run < o.barSteps && !busy[base + s + run]) ++run;
                if (run >= 4 && rng() < .55 + .35 * o.density)
                {
                    const count = Math.min(3, Math.max(1, (run / 2) | 0));
                    const stepLen = Math.max(2, Math.min(4, (run / count) | 0));
                    for (let j = 0; j < count && s + j * stepLen < o.barSteps; ++j)
                    {
                        const at = base + s + j * stepLen;
                        const d = prev = blockStepPitch(rng, prev, center, chord, n, j == 0, .15, center - 3, center + 4);
                        notes.push([at, d, Math.min(stepLen, total - at), +(0.52 + 0.16 * rng()).toFixed(2)]);
                    }
                }
                s += Math.max(1, run);
            }
        }
        if (notes.length >= 2)
            return notes;
    }
    return blockMelody(method == 'gaps' ? 'arpeggio' : method, rng, o);
}

///////////////////////////////////////////////////////////////////////////////
// bass (register-folded & chord-aware with turnaround approach notes)

// fold chord root into the fat bass sweet spot so V, vi, VII stay deep and punchy
function blockBassRoot(chord, n)
{
    let r = ((chord % n) + n) % n;
    if (r > Math.ceil(n * .5))
        r -= n; // e.g., in 7-note scale: 5 -> -2, 6 -> -1; in 5-note: 4 -> -1
    return r;
}

const blockBasses =
{
    // steady rhythmic root pulse with musical pickup into the next bar's chord
    pulse(rng, o)
    {
        const n = o.scaleLength || 7, fifth = n <= 5 ? 3 : 4;
        const every = o.density > .6 ? 2 : o.density > .25 ? 4 : 8, notes = [];
        const pickup = rng() < .65;
        for (let bar = 0; bar < o.bars; ++bar)
        {
            const root = blockBassRoot(blockChordAt(o, bar), n);
            const nextRoot = blockBassRoot(blockChordAt(o, bar + 1), n);
            for (let s = 0; s < o.barSteps; s += every)
            {
                const last = s + every >= o.barSteps;
                let d = root;
                if (last && pickup && nextRoot != root)
                    d = nextRoot > root ? nextRoot - 1 : nextRoot + 1;
                else if (s > 0 && rng() < .12)
                    d = root + fifth;
                notes.push([bar * o.barSteps + s, blockClamp(d, -5, 7), every, s == 0 ? .95 : .78]);
            }
        }
        return notes;
    },

    // synthwave / disco octave bounce, staying deep across chord changes
    octave(rng, o)
    {
        const n = o.scaleLength || 7, fifth = n <= 5 ? 3 : 4;
        const every = o.density > .72 ? 1 : 2;
        const shape = musicPick(rng, [[0, n], [0, n, 0, n], [0, 0, n, 0], [0, n, n, 0], [0, n, fifth, n]]);
        const notes = [];
        for (let bar = 0; bar < o.bars; ++bar)
        {
            const root = blockBassRoot(blockChordAt(o, bar), n);
            for (let s = 0, k = 0; s < o.barSteps; s += every, ++k)
            {
                let d = root + shape[k % shape.length];
                // keep octave bounce inside bass test ceiling (<= 7)
                while (d > 7) d -= n;
                notes.push([bar * o.barSteps + s, blockClamp(d, -5, 7), every, shape[k % shape.length] ? .72 : .92]);
            }
        }
        return notes;
    },

    // melodic walking bass that smoothly connects each chord root to the next!
    walking(rng, o)
    {
        const n = o.scaleLength || 7, offsets = blockChordOffsets(n);
        const notes = [], beats = o.beats || 4;
        for (let bar = 0; bar < o.bars; ++bar)
        {
            const root = blockBassRoot(blockChordAt(o, bar), n);
            const nextRoot = blockBassRoot(blockChordAt(o, bar + 1), n);
            const third = root + offsets[1], fifth = root + offsets[2];
            const approach = nextRoot > root ? nextRoot - 1 : nextRoot < root ? nextRoot + 1 : root - 1;
            const line = beats == 3 ? [root, third, approach] :
                musicPick(rng, [[root, third, fifth, approach], [root, root + 1, third, approach], [root, fifth, third, approach]]);
            for (let b = 0; b < beats; ++b)
                notes.push([bar * o.barSteps + b * 4, blockClamp(line[b % line.length], -5, 7), 4, b ? .78 : .94]);
        }
        return notes;
    },

    // broken chord bass (chiptune / synth arpeggio bass)
    arpeggio(rng, o)
    {
        const n = o.scaleLength || 7, offsets = blockChordOffsets(n);
        const shape = musicPick(rng, [
            [0, offsets[1], offsets[2], offsets[1]],
            [0, offsets[2], n, offsets[2]],
            [0, 0, offsets[2], offsets[1]],
            [0, offsets[1], offsets[2], n],
            [0, offsets[2], offsets[1], offsets[2]],
            [0, n, offsets[2], offsets[1]],
            [0, offsets[1], 0, offsets[2]],
        ]);
        const every = o.density > .62 ? 1 : 2, notes = [];
        for (let bar = 0; bar < o.bars; ++bar)
        {
            const root = blockBassRoot(blockChordAt(o, bar), n);
            for (let s = 0, k = 0; s < o.barSteps; s += every, ++k)
            {
                let d = root + shape[k % shape.length];
                while (d > 7) d -= n;
                notes.push([bar * o.barSteps + s, blockClamp(d, -5, 7), every, k % shape.length ? .72 : .92]);
            }
        }
        return notes;
    },

    // syncopated Euclidean bass with chord-tone accents and approach notes
    syncopated(rng, o)
    {
        const n = o.scaleLength || 7, fifth = n <= 5 ? 3 : 4;
        const hits = 3 + Math.round(4 * o.density) + musicInt(rng, 2), rotate = musicInt(rng, 3);
        const onsets = blockOnsets(blockEuclid(hits, o.barSteps, rotate)), notes = [];
        for (let bar = 0; bar < o.bars; ++bar)
        {
            const root = blockBassRoot(blockChordAt(o, bar), n);
            const nextRoot = blockBassRoot(blockChordAt(o, bar + 1), n);
            onsets.forEach((s, k) =>
            {
                const next = k + 1 < onsets.length ? onsets[k + 1] : o.barSteps;
                let d = root;
                if (k == onsets.length - 1 && nextRoot != root && rng() < .55)
                    d = nextRoot > root ? nextRoot - 1 : nextRoot + 1;
                else if (k && rng() < .25)
                    d = root + fifth <= 7 ? root + fifth : root + fifth - n;
                notes.push([bar * o.barSteps + s, blockClamp(d, -5, 7), Math.max(1, next - s), k ? .78 : .95]);
            });
        }
        return notes;
    },

    // long sustained sub / reese drone, optionally gliding to fifth or approach on bar 2/4
    long(rng, o)
    {
        const n = o.scaleLength || 7, fifth = n <= 5 ? 3 : 4;
        const move = rng() < .55, notes = [];
        for (let bar = 0; bar < o.bars; ++bar)
        {
            const root = blockBassRoot(blockChordAt(o, bar), n);
            const nextRoot = blockBassRoot(blockChordAt(o, bar + 1), n);
            if (move && bar % 2 == 1)
            {
                const mid = o.barSteps / 2 | 0;
                const second = nextRoot != root ? (root + fifth <= 7 ? root + fifth : root + fifth - n) : root;
                notes.push([bar * o.barSteps, root, mid, .92], [bar * o.barSteps + mid, blockClamp(second, -5, 7), o.barSteps - mid, .8]);
            }
            else
                notes.push([bar * o.barSteps, root, o.barSteps, .92]);
        }
        return notes;
    },

    // locked directly to the kick drum hits, with turnaround fifth/approach on bar 2/4
    follow(rng, o)
    {
        const n = o.scaleLength || 7, fifth = n <= 5 ? 3 : 4;
        const kick = (o.kick && o.kick.length ? o.kick : [0, 8]).filter(s => s < o.barSteps), notes = [];
        for (let bar = 0; bar < o.bars; ++bar)
        {
            const root = blockBassRoot(blockChordAt(o, bar), n);
            const nextRoot = blockBassRoot(blockChordAt(o, bar + 1), n);
            kick.forEach((s, k) =>
            {
                const next = k + 1 < kick.length ? kick[k + 1] : o.barSteps;
                let d = root;
                if (bar % 2 == 1 && k == kick.length - 1 && rng() < .55)
                    d = nextRoot != root ? (nextRoot > root ? nextRoot - 1 : nextRoot + 1) : (root + fifth <= 7 ? root + fifth : root + fifth - n);
                notes.push([bar * o.barSteps + s, blockClamp(d, -5, 7), Math.max(1, next - s), k ? .82 : .94]);
            });
        }
        return notes;
    },
};

function blockBass(method, rng, o)
{
    return (blockBasses[method] || blockBasses.pulse)(rng, o);
}

///////////////////////////////////////////////////////////////////////////////
// chords & smooth voice leading

// 7-note scale progressions by mood (classic game / film / electronic progressions)
const blockProgressions =
{
    bright:    [[0,4,5,3], [0,3,4,0], [0,5,3,4], [3,4,0,0], [0,3,0,4], [0,2,3,4], [0,4,3,4], [3,0,4,5], [0,5,1,4], [0,3,5,4], [3,4,5,0], [0,4,1,3]],
    dark:      [[0,5,6,0], [0,3,4,0], [0,5,2,6], [0,6,5,6], [0,3,5,4], [5,6,0,0], [0,0,5,4], [0,2,5,6], [0,3,0,5], [0,5,3,4], [0,6,3,4], [0,5,6,4]],
    dreamy:    [[0,3,0,3], [0,2,3,0], [3,4,2,5], [0,5,3,3], [3,2,1,0], [0,1,3,0], [5,3,0,4], [0,4,5,2], [3,0,4,5], [1,4,0,5], [5,4,3,0]],
    heroic:    [[0,5,6,0], [0,6,5,6], [0,3,6,4], [5,6,0,4], [0,2,5,6], [3,4,5,0], [0,4,5,6]],
    nostalgic: [[3,4,2,5], [0,5,3,4], [1,4,0,5], [5,3,0,4], [0,2,3,4], [3,0,1,4], [0,4,5,2]],
};

// 5-note scale progressions (pentatonic / suspended / in-sen: all degrees strictly in 0..4!)
const blockProgressions5 =
{
    bright:    [[0,3,2,0], [0,2,3,0], [0,3,4,2], [0,4,2,3], [0,2,0,3], [2,3,0,0]],
    dark:      [[0,4,3,0], [0,3,4,0], [0,2,4,3], [0,0,4,3], [0,3,2,4], [4,3,0,0]],
    dreamy:    [[0,2,0,2], [0,3,2,0], [0,4,2,0], [2,3,0,4], [0,1,3,0], [3,2,0,0]],
    heroic:    [[0,4,3,0], [0,3,4,3], [0,2,3,4], [3,4,0,0]],
    nostalgic: [[0,3,2,4], [0,4,2,3], [2,0,3,4], [0,2,3,0]],
};

function blockProgression(rng, mood, scaleLength = 7)
{
    const bank = scaleLength <= 5 ? blockProgressions5 : blockProgressions;
    return musicPick(rng, bank[mood] || bank.bright).slice();
}

// voicings as scale steps from the chord's root (for 7-note scales; adapted for 5-note below)
const blockVoicings =
{
    triad:   [0, 2, 4],
    seventh: [0, 2, 4, 6],
    sus:     [0, 1, 4],
    open:    [0, 4, 9],
    ninth:   [0, 2, 6, 8], // (overnight 3: the shell, root 3 7 9; it had no third: docs/gates/style-lofi.md)
};

function blockVoicingTones(voicingName, n)
{
    if (n <= 5)
    {
        // clean 5-note scale voicings (no accidental octave doubling)
        const v5 = { triad: [0, 1, 3], seventh: [0, 1, 3, 4], sus: [0, 2, 3], open: [0, 3, 6], ninth: [0, 2, 3, 4] };
        return (v5[voicingName] || v5.triad).slice();
    }
    return (blockVoicings[voicingName] || blockVoicings.triad).slice();
}

// a chord's tones as absolute scale degrees, from its root, in a scale (semitones) (overnight 5):
// a sus chord never stacks a semitone (the second a half step above the root, in a phrygian
// colour, or a fourth a half step under the fifth): sus4 then, else the triad, else the root and
// the fifth alone
function blockChordTones(voicingName, root, scale)
{
    const n = scale.length, at = d => scale[((d % n) + n) % n] + 12*Math.floor(d/n);
    const clashes = list => list.some((a, i) => list.some((b, j) => j > i && [1, 11].includes(((at(b) - at(a)) % 12 + 12) % 12)));
    const tones = blockVoicingTones(voicingName, n).map(t => root + t);
    // (after listening, 2026-11-27: a triad or an open triad too, not only a sus chord: in-sen's
    // triads stacked its semitone, mostly an octave apart, a minor ninth; a seventh or a ninth
    // voicing keeps its major seventh, the colour it is drawn for)
    if (!['sus', 'triad', 'open'].includes(voicingName) || !clashes(tones))
        return tones;
    for (const other of n <= 5 ? [[0, 2, 3], [0, 1, 3], [0, 3]] : [[0, 3, 4], [0, 2, 4], [0, 4]])
        if (!clashes(other.map(t => root + t)))
            return other.map(t => root + t);
    return [root];
}

// a sustained voice's chord opened out (overnight 5): a four-note chord drop-2 (the second voice
// from the top an octave down), a triad spread (its middle an octave up); then, below C4 (pitch 3
// from A3; o.base is the part's key and octave in semitones), no two neighbours a tone or less
// apart: the upper goes up an octave
function blockOpenVoicing(voicing, o)
{
    const n = o.scale.length, at = d => o.base + o.scale[((d % n) + n) % n] + 12*Math.floor(d/n);
    let v = voicing.slice().sort((a, b) => a - b);
    if (v.length >= 4 && v[v.length - 2] - n >= -4)
        v[v.length - 2] -= n;
    else if (v.length == 3)
        v[1] += n;
    v.sort((a, b) => a - b);
    for (let pass = 0; pass < 8; ++pass)
    {
        const i = v.findIndex((d, k) => k && at(d) - at(v[k - 1]) <= 2 && at(v[k - 1]) < 3);
        if (i < 0)
            break;
        v[i] += n;
        v.sort((a, b) => a - b);
    }
    return v;
}

// voice-lead a chord's tones so they sit as close as possible to the previous chord's tones
// (preserving common tones and minimizing total voice movement!)
function blockVoiceLead(chordRoot, baseTones, prevVoicing, n)
{
    const raw = baseTones.map(t => chordRoot + t);
    if (!prevVoicing)
    {
        // center the initial chord neatly around 0..n+2
        const avg = raw.reduce((a, b) => a + b, 0) / raw.length;
        const shift = Math.round((n * .5 - avg) / n) * n;
        return raw.map(t => t + shift).sort((a, b) => a - b);
    }
    const prevAvg = prevVoicing.reduce((a, b) => a + b, 0) / prevVoicing.length;
    // try every octave-folded inversion of the chord tones and pick minimal movement
    const candidates = [];
    for (let inv = 0; inv < raw.length; ++inv)
        for (let oct = -2; oct <= 1; ++oct)
        {
            const cand = raw.map((t, i) => t + (i < inv ? n : 0) + oct * n).sort((a, b) => a - b);
            // keep voicing in comfortable midrange [-3, n + 7]
            if (cand[0] < -4 || cand[cand.length - 1] > n + 8)
                continue;
            // score = sum of pairwise distances + slight bias toward staying near midrange center
            let dist = 0;
            for (let i = 0; i < cand.length; ++i)
                dist += Math.abs(cand[i] - prevVoicing[Math.min(i, prevVoicing.length - 1)]);
            const avg = cand.reduce((a, b) => a + b, 0) / cand.length;
            dist += Math.abs(avg - prevAvg) * .35 + Math.abs(avg - n * .5) * .15;
            candidates.push({ cand, dist });
        }
    candidates.sort((a, b) => a.dist - b.dist);
    return candidates.length ? candidates[0].cand : raw;
}

// a chord instrument's part: smooth voice-led chords across the progression
function blockChords(rhythm, rng, o)
{
    const n = o.scaleLength || 7, tones = blockVoicingTones(o.voicing, n);
    const notes = [];
    // without o.chords (legacy 1-bar mode): pick one clean inversion
    const lift = !o.chords && (['triad', 'seventh', 'sus'].includes(o.voicing) || !blockVoicings[o.voicing]) ?
        musicInt(rng, tones.length - 1) : 0;
    const singleVoicing = tones.map((t, i) => i < lift ? t + n : t);
    const stabSteps = blockOnsets(blockEuclid(3 + musicInt(rng, 2), o.barSteps, musicInt(rng, 2)));
    const compPattern = o.barSteps == 12 ? [0, 6, 10] : musicPick(rng, [[0, 6, 10], [0, 3, 10], [0, 6, 12], [0, 4, 10, 14]]);

    let prev = null;
    for (let bar = 0; bar < o.bars; ++bar)
    {
        const b = bar * o.barSteps;
        // (overnight 5: a sus chord's tones by its root, in the scale; a sustained voice opened out)
        // (o.functionalSevenths: a seventh on the ii and the V only, the others triads: a march's
        // I and IV held as major sevenths read as a lounge's)
        const root = blockChordAt(o, bar), degree = ((root % n) + n) % n,
            plain = o.functionalSevenths && o.voicing == 'seventh' && n == 7 && degree != 1 && degree != 4,
            base = o.scale && ['sus', 'triad', 'open'].includes(o.voicing) ? blockChordTones(o.voicing, root, o.scale).map(d => d - root) : plain ? blockVoicingTones('triad', n) : tones;
        const led = o.chords ? (prev = blockVoiceLead(root, base, prev, n)) : singleVoicing;
        const voicing = o.open && o.scale && o.chords ? blockOpenVoicing(led, o) : led;
        const chord = (step, length, vel) => voicing.forEach((t, idx) =>
            notes.push([step, blockClamp(t, -6, 15), Math.max(1, Math.min(length, o.bars * o.barSteps - step)), +(vel * (idx == 0 ? 1 : .92)).toFixed(2)]));

        if (rhythm == 'held')
            chord(b, o.barSteps, .68);
        else if (rhythm == 'stabs')
            stabSteps.forEach((s, k) => chord(b + s, 2, k == 0 ? .76 : .64));
        else if (rhythm == 'comp')
            compPattern.forEach((s, k) =>
            {
                const next = k + 1 < compPattern.length ? compPattern[k + 1] : o.barSteps;
                chord(b + s, Math.min(4, Math.max(2, next - s)), k == 0 ? .72 : .58);
            });
        else if (rhythm == 'offbeat')
            for (let s = 2; s < o.barSteps; s += 4)
                chord(b + s, 2, .68);
        else if (rhythm == 'pulse')
            for (let s = 0; s < o.barSteps; s += 2)
                chord(b + s, 2, s % 4 ? .52 : .68);
        else // broken: rolling chord tones up and down
        {
            const seq = voicing.concat(voicing.slice(1, -1).reverse());
            for (let s = 0, k = 0; s < o.barSteps; s += 2, ++k)
                notes.push([b + s, blockClamp(seq[k % seq.length], -6, 15), Math.min(4, o.barSteps - s), k % seq.length ? .58 : .72]);
        }
    }
    return notes;
}

///////////////////////////////////////////////////////////////////////////////
// drums & musical fills

const blockGrooves =
{
    fourFloor: { kick: [0,4,8,12],  snare: [4,12],     kick2: [0,4,8,12,14] },
    backbeat:  { kick: [0,8,10],    snare: [4,12],     kick2: [0,6,8,10] },
    halfTime:  { kick: [0,10],      snare: [8],        kick2: [0,3,10,14], ghost: [15] },
    breakbeat: { kick: [0,10],      snare: [4,12],     kick2: [0,10,14],   ghost: [7,9,15] },
    // (overnight 3: the chopped "amen" shape, approximately: the kick doubled at the top and
    // pushed into the second half in bar two, ghosts between: docs/gates/style-dnb.md)
    amen:      { kick: [0,2,10],    snare: [4,12],     kick2: [0,2,10,11], ghost: [7,9,15] },
    // (overnight 3: the gallop, boss music's drive: docs/gates/style-action.md)
    gallop:    { kick: [0,3,4,8,11,12], snare: [4,12], kick2: [0,3,4,8,11,12,14] },
    boomBap:   { kick: [0,7,10],    snare: [4,12],     kick2: [0,7,10,14], ghost: [15] },
    twoStep:   { kick: [0,6,10],    snare: [4,12],     kick2: [0,6,10,14], ghost: [15] },
    chipMarch: { kick: [0,8],       snare: [4,12],     kick2: [0,8,10] },
    dembow:    { kick: [0,4,8,12],  snare: [3,6,11,14], kick2: [0,4,8,12] },
    sparse:    { kick: [0],         snare: [12],       kick2: [0,10] },
    driving:   { kick: [0,3,6,8,10], snare: [4,12],    kick2: [0,3,6,8,10,14], ghost: [15] },
    waltz:     { kick: [0],         snare: [4,8],      kick2: [0,6] },
};

// drum bar(s): supports 1 bar (default) or 2 bars (living phrase with bar-2 pickup variation)
// o.feel (overnight 5, a played style's: styles.js drums.feel, rules from real drummers): each drum's
// velocity at each sixteenth of a 16-step bar, scaled to the drum's top level (the kick 1, the snare
// .95, the hats .82); the snare's ghost notes where the drummers put them (o.feel.ghostAt, onsets a
// bar, times the density's share) in place of the groove's own; without it, as before
function blockDrums(rng, o)
{
    const g = blockGrooves[o.groove] || blockGrooves.fourFloor, n = o.barSteps, bars = o.bars || 1,
        feel = o.feel && n == 16 && !(o.feel.skip || []).includes(o.groove) ? o.feel : null,
        shape = (row, s, top) => feel[row][s % 16]/Math.max(...feel[row])*top,
        inBar = list => list.filter(s => s < n),
        hit = (s, vel, pitch = 0) => [s, pitch, 1, +Math.min(1, Math.max(.18, vel)).toFixed(2)];

    const out = { kick: [], snare: [], hat: [], perc: [] };

    const hatBase = o.hats == 'sixteenths' ? [...Array(n).keys()] :
        o.hats == 'offbeat' ? [...Array(n).keys()].filter(s => s % 4 == 2) :
        o.hats == 'euclid' ? blockOnsets(blockEuclid(5 + Math.round(6 * o.density), n, musicInt(rng, 4))) :
        [...Array(n).keys()].filter(s => s % 2 == 0);
    const percBase = blockOnsets(blockEuclid(2 + Math.round(3 * o.density), n, 1 + musicInt(rng, 3)));

    for (let bar = 0; bar < bars; ++bar)
    {
        const b = bar * n;
        const kicks = bar == 1 && o.density > .35 && g.kick2 ? g.kick2 : g.kick;
        inBar(kicks).forEach(s => out.kick.push(hit(b + s, feel ? shape('kick', s, 1) : s == 0 ? 1 : s % 4 == 0 ? .88 : .74)));
        inBar(g.snare).forEach(s => out.snare.push(hit(b + s, feel ? shape('snare', s, .95) : s == 4 || s == 12 || s == 8 ? .95 : .82)));
        if (feel && o.density > .35 && g.ghost) // (where the groove has ghosts of its own, in its busy bars: a groove without them stays clean, and a song keeps the patterns it had, under the limit)
        {
            // ghosts where the drummers put them, never on a hit of the groove's own
            const taken = new Set(inBar(g.snare));
            for (let s = 0; s < n; ++s)
                !taken.has(s) && rng() < feel.ghostAt[s]*(.5 + o.density) && out.snare.push(hit(b + s, feel.ghostVel[0] + (feel.ghostVel[1] - feel.ghostVel[0])*rng()));
        }
        else if (o.density > .35 && g.ghost)
            inBar(g.ghost).forEach(s => out.snare.push(hit(b + s, .28 + .16 * rng())));

        hatBase.forEach(s =>
        {
            // natural drummer accent pattern (downbeat > beat > eighth > sixteenth)
            const v = feel ? shape('hat', s, .82) + (rng() - .5)*.06 : s == 0 ? .82 : s % 4 == 0 ? .72 : s % 4 == 2 ? .64 : .38 + .12 * rng();
            // subtle lift at the very end of a 2-bar phrase
            out.hat.push(hit(b + s, bar == 1 && s >= n - 2 ? Math.min(1, v + .16) : v));
        });

        percBase.forEach(s => out.perc.push(hit(b + s, .52 + .22 * rng())));
    }

    // a Euclid dial overrides its row cleanly across every bar
    for (const row in o.euclid || {})
        if (out[row] && blockEuclidSetting(o.euclid[row]))
        {
            const [h, steps, r] = blockEuclidSetting(o.euclid[row]);
            const barHits = blockOnsets(blockEuclid(h, steps, r)).map(i => Math.floor(i * n / steps)).filter((s, i, a) => a.indexOf(s) == i);
            out[row] = [];
            for (let bar = 0; bar < bars; ++bar)
                barHits.forEach(s => out[row].push(hit(bar * n + s, s % 4 == 0 ? .9 : .7)));
        }

    for (const row in out)
        out[row].sort((a, b) => a[0] - b[0]);
    return out;
}

// a fill as a played style's drummers play it (overnight 5): its loudest hit kept, every other hit
// brought nearer to it so the fill rises by the drummers' measured ramp (o.feel.fillRamp, of full
// scale) where ours rose by about .55 from soft
function blockFillFeel(fill, ramp)
{
    const all = fill.snare.concat(fill.perc);
    if (!all.length) return fill;
    const top = Math.max(...all.map(x => x[3])), k = Math.min(1, ramp/.55);
    const near = list => list.map(x => [x[0], x[1], x[2], +(top - (top - x[3])*k).toFixed(2)]);
    return { snare: near(fill.snare), perc: near(fill.perc) };
}

// musical drum fill into a higher-energy section: 4 curated drum-kit fill archetypes
function blockFill(rng, o)
{
    const n = o.barSteps, snare = [], perc = [];
    // (overnight 3: a style may name the kinds it plays, o.fillKinds; one draw either way)
    const style = musicPick(rng, o.fillKinds || ['snareBuild', 'tomRun', 'snareTom', 'pickup']);
    if (style == 'snareBuild')
    {
        const steps = n >= 16 ? [8, 10, 12, 13, 14, 15] : [6, 8, 9, 10, 11];
        steps.forEach((s, i) => snare.push([s, 0, 1, +(.42 + .55 * i / (steps.length - 1)).toFixed(2)]));
    }
    else if (style == 'tomRun')
    {
        // classic descending 4-tom fill (high -> mid -> low -> floor)
        const steps = n >= 16 ? [8, 10, 12, 14] : [4, 6, 8, 10];
        const pitches = [5, 2, -1, -4];
        steps.forEach((s, i) => perc.push([s, pitches[i], 1, +(.72 + .07 * i).toFixed(2)]));
        snare.push([n - 1, 0, 1, .92]);
    }
    else if (style == 'snareTom')
    {
        const mid = n - 6;
        snare.push([Math.max(0, mid), 0, 1, .72], [Math.max(0, mid + 2), 0, 1, .85]);
        perc.push([n - 2, 2, 1, .82], [n - 1, -3, 1, .94]);
    }
    else if (style == 'roll')
    {
        // a sixteenth roll over the last two beats, rising (drum and bass, action)
        const from = n - 8;
        for (let s = Math.max(0, from); s < n; ++s)
            snare.push([s, 0, 1, +(.35 + .6*(s - from)/7).toFixed(2)]);
    }
    else if (style == 'cut')
    {
        // the groove stops; one snare on the last sixteenth (lo-fi's dropout, a DnB cut)
        snare.push([n - 1, 0, 1, .9]);
    }
    else if (style == 'timpani')
    {
        // a roll on the toms, crescendo, into the downbeat (adventure's orchestral lift)
        for (let s = Math.max(0, n - 6); s < n; ++s)
            perc.push([s, 0, 1, +(.4 + .55*(s - n + 6)/5).toFixed(2)]);
    }
    else if (style == 'march')
    {
        // a march pickup on beat four: sixteenth, sixteenth, eighth
        snare.push([n - 4, 0, 1, .7], [n - 3, 0, 1, .75], [n - 2, 0, 1, .95]);
    }
    else // crisp dramatic pickup (tension space before drop!)
    {
        snare.push([n - 4, 0, 1, .9], [n - 2, 0, 1, .65], [n - 1, 0, 1, .98]);
    }
    return { snare, perc };
}
