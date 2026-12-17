'use strict';

///////////////////////////////////////////////////////////////////////////////
// compose.js - authored material made into notes (Pass 3 Run B)
//
// The library (library/*.js) holds material in relative terms: chords as Roman numerals,
// melodic cells as chord tones, scale steps and chromatic approaches. Here they become
// pitches, in semitones from the song's tonic.
//
// PLACEMENT: a cell's chord tone is placed nearest to where the cell's shape puts it over the
// phrase's anchor (as in a root-position major chord: root 0, third 4, fifth 7, octave 12), not
// at the height of the chord's root. So a cell keeps its contour over any chord, and a change
// of chord moves each voice the least distance (the review of the draft library found
// root-height placement made the leaps).
//
// TEXTURE: harmonizeRight adds chord tones under the melody's long, strong notes (a third to
// a sixth below; a full chord where density asks), never a second against the melody.
// accompany voices a left-hand pattern over each bar's chord, its bass led by nearest motion
// within its window, and nothing in the low register a third or less apart.
//
// Called from: piano.js (the lyrical writing). Needs harmony.js.
///////////////////////////////////////////////////////////////////////////////

// a numeral's chord as pitch classes from the tonic, root first (0 root, 1 third, 2 fifth, 3 seventh)
const composeChordCache = new Map;
function composeChord(numeral, scale)
{
    const key = numeral + '|' + scale;
    if (!composeChordCache.has(key))
    {
        const c = harmonyParse(numeral, scale);
        composeChordCache.set(key, harmonyRealize({ ...c, bass: 0 }, scale).map(t => ((harmonyPitch(scale, t)%12) + 12)%12));
    }
    return composeChordCache.get(key);
}

// the pitch of pitch class pc nearest to target (a tie goes down)
const composeNearest = (pc, target) => target + ((((pc - target)%12) + 12 + 6)%12) - 6;

// a pitch as [degree, accidental] in a scale: the degree at or below it
function composeDegree(scale, p)
{
    let d = Math.floor(p/12)*scale.length;
    while (harmonySemitone(scale, d + 1) <= p) ++d;
    while (harmonySemitone(scale, d) > p) --d;
    return [d, p - harmonySemitone(scale, d)];
}

// n scale steps from pitch p (a chromatic p counts from the degree it was raised from)
function composeStep(scale, p, n)
{
    const [d, acc] = composeDegree(scale, p);
    return harmonySemitone(scale, d + n + (acc > 0 && n < 0 ? 1 : 0));
}

// where a chord-tone index sits in a cell's shape: 0 root, 1 third, 2 fifth, 3 seventh (or octave on a triad); +4 an octave up
const composeShape = v => [0, 4, 7, 10][((v%4) + 4)%4] + 12*Math.floor(v/4);

// a chord tone of index v: 3 is the seventh if the chord has one, else the root
const composeTone = (tones, v) => { const k = ((v%4) + 4)%4; return k < 3 ? tones[k] : tones[3] ?? tones[0]; };

// a cell's notes, [{ step, len, vel, pitch, kind }], at an anchor; chordAt(step) gives the
// chord's pitch classes. window [lo, hi]: the cell moves by octaves to stay inside if it can;
// center: preferred middle pitch; prevPitch: optional last note of the preceding cell for seam continuity;
// options.borrowed: a scale step a semitone above a chord tone outside the scale (the flat
// sixth of bVI, the flat third of iv in major) takes that tone (overnight 2's review: E natural
// against E flat); a song drawn before it leaves it off and keeps its notes
function composeCell(cell, chordAt, scale, anchor, window, center, prevPitch, options = {})
{
    const notes = cell.notes.filter(n => n[1] != 'r'), pitches = [];
    let lastChordV = null;
    notes.forEach(([step, kind, v], k) =>
    {
        if (kind == 'c')
        {
            let p = composeNearest(composeTone(chordAt(step), v), anchor + composeShape(v));
            // fold accidental >1-octave chord-change wraps back toward the previous note unless the cell itself asked for >1 octave
            const prev = pitches[k - 1] ?? (options.passing ? pitches[k - 2] : undefined); // (across an approach too, in a band's line)
            if (prev !== undefined && (lastChordV === null || Math.abs(v - lastChordV) <= 4))
            {
                while (p - prev > 12) p -= 12;
                while (prev - p > 12) p += 12;
            }
            pitches[k] = p;
            lastChordV = v;
        }
        else if (kind == 's')
        {
            const from = pitches[k - 1] ?? pitches[k - 2] ?? anchor, tones = chordAt(step);
            let p = composeStep(scale, from, v);
            // a scale step a semitone under a tone of the chord takes the chord's note (over V in
            // minor, the raised leading tone: never A flat in the melody against A in the chord);
            // if stepping down from that raised tone lands back on it, step one degree further down
            // (options.passing, a band's line: only where that tone is a raised one; a plain passing step stays)
            if (tones.includes((((p + 1)%12) + 12)%12) && !tones.includes(((p%12) + 12)%12) && !(options.passing && scale.includes((((p + 1)%12) + 12)%12)))
                p = p + 1 == from ? composeStep(scale, p, -1) : p + 1;
            else if (options.borrowed && tones.includes((((p - 1)%12) + 12)%12) && !tones.includes(((p%12) + 12)%12) &&
                !scale.includes((((p - 1)%12) + 12)%12) && p - 1 != from)
                p = p - 1;
            pitches[k] = p;
        }
    });
    // approaches: a semitone from the note they lead to
    notes.forEach(([, kind, v], k) => kind == 'a' && (pitches[k] = (pitches[k + 1] ?? anchor) + v));
    let shift = 0;
    // centre + seam continuity: move the cell by octaves to stay near center while avoiding >1-octave jumps from prevPitch
    if (center !== undefined && pitches.length)
    {
        const lo = Math.min(...pitches), hi = Math.max(...pitches), mid = (lo + hi)/2;
        const base = 12*Math.round((center - mid)/12);
        const cands = [base - 12, base, base + 12].filter(sh => !window || (lo + sh >= window[0] && hi + sh <= window[1]));
        if (prevPitch !== undefined && cands.length)
            shift = cands.reduce((a, b) =>
                (Math.abs(mid + b - center) + 1.4*Math.max(0, Math.abs(pitches[0] + b - prevPitch) - 7)) <
                (Math.abs(mid + a - center) + 1.4*Math.max(0, Math.abs(pitches[0] + a - prevPitch) - 7)) ? b : a);
        else
            shift = base;
    }
    if (window && pitches.length)
    {
        const lo = Math.min(...pitches), hi = Math.max(...pitches);
        while (hi + shift > window[1] && lo + shift - 12 >= window[0]) shift -= 12;
        while (lo + shift < window[0] && hi + shift + 12 <= window[1]) shift += 12;
    }
    return notes.map(([step, kind, , len, vel], k) => ({ step, len, vel, kind, pitch: pitches[k] + shift }));
}

// chord tones under the melody: on a long note (a beat or more) that starts on a beat and is a
// tone of its chord, one tone a third to a sixth below (density 1), or two (density 2); on
// every such note at density 2, on strong beats only at 1. Never below `floor`.
function composeHarmonize(melody, chordAt, density, floor)
{
    const out = [];
    for (const n of melody)
    {
        const tones = chordAt(n.step), pc = ((n.pitch%12) + 12)%12;
        if (n.len < 4 || n.step%4 || !tones.includes(pc) || density < 2 && n.step%8)
            continue;
        let top = n.pitch;
        for (let k = 0; k < density; ++k)
        {
            // the chord tone nearest a fourth below the voice above, at least a minor third under it
            const options = tones.map(t => composeNearest(t, top - 5)).filter(p => top - p >= 3 && top - p <= 9 && p >= floor);
            if (!options.length) break;
            const p = options.reduce((a, b) => Math.abs(b - (top - 5)) < Math.abs(a - (top - 5)) ? b : a);
            out.push({ step: n.step, len: n.len, vel: +(n.vel*.72).toFixed(2), pitch: p });
            top = p;
        }
    }
    return out;
}

// a left-hand pattern over one bar's chord: [step, v, len, vel], v as a cell's chord-tone index
// over an anchor an octave above the bass (-4 is the bass itself). bass: the last bass, for
// nearest motion; window: the bass's range; ceiling: no left-hand note at or above it;
// lowLine: under it, no two notes a third or less apart (one goes up an octave if it can,
// else it is left out). Returns { notes, bass }
function composeAccompany(pattern, tones, bass, window, ceiling, lowLine)
{
    let root = composeNearest(tones[0], bass ?? (window[0] + window[1])/2);
    while (root < window[0]) root += 12;
    while (root > window[1]) root -= 12;
    const notes = [];
    for (const [step, v, len, vel] of pattern.notes)
    {
        let p = v == -4 ? root : composeNearest(composeTone(tones, v), root + 12 + composeShape(v));
        p <= root && v != -4 && (p += 12);
        while (p >= ceiling && p - 12 > root) p -= 12;
        if (p >= ceiling) continue;
        notes.push({ step, len, vel, pitch: p });
    }
    // the low register: no note under lowLine a third or less above another sounding with it
    // (the pattern's notes ring on to the bar's end under the pedal, so any two count)
    notes.sort((a, b) => a.pitch - b.pitch);
    const kept = [];
    for (const n of notes)
    {
        const muddy = p => p < lowLine && kept.some(k => p - k.pitch > 0 && p - k.pitch <= 4) ||
            kept.some(k => k.pitch < lowLine && p > k.pitch && p - k.pitch <= 4 && p < lowLine + 4);
        if (!muddy(n.pitch))
            kept.push(n);
        else if (n.pitch + 12 < ceiling && !muddy(n.pitch + 12))
            kept.push({ ...n, pitch: n.pitch + 12 });
    }
    return { notes: kept.sort((a, b) => a.step - b.step || a.pitch - b.pitch), bass: root };
}

// a variation by ornament (mc-development §3.6, "more flowing"): where a long note (a beat or
// more) is followed by a leap of a third, the last eighth of the long note becomes the scale
// tone between them, a passing tone (raised, as a scale step is, where a chord tone sits a
// semitone above it). The contour and the strong-beat notes are unchanged: still recognisably
// the cell.
function composeOrnament(notes, scale, chordAt)
{
    const out = [];
    notes.forEach((a, i) =>
    {
        const b = notes[i + 1], gap = b && b.pitch - a.pitch;
        if (b && a.len >= 4 && b.step - a.step >= 4 && Math.abs(gap) >= 3 && Math.abs(gap) <= 4)
        {
            const at = b.step - 2, tones = chordAt(at);
            let p = composeStep(scale, a.pitch, Math.sign(gap));
            tones.includes((((p + 1)%12) + 12)%12) && !tones.includes(((p%12) + 12)%12) && ++p;
            if (p != a.pitch && p != b.pitch)
            {
                out.push({ ...a, len: Math.min(a.len, at - a.step) }, { ...a, step: at, len: 2, vel: +(a.vel*.85).toFixed(2), kind: 'o' });
                return;
            }
        }
        // a long held note (half a bar or more) on a chord tone: a turn through its upper
        // neighbour in its second half (held, neighbour, back), the note itself kept on the beat
        if (a.len >= 8 && (!b || b.step >= a.step + a.len))
        {
            const mid = a.step + a.len - 4;
            let up = composeStep(scale, a.pitch, 1);
            const tones = chordAt(mid);
            tones.includes((((up + 1)%12) + 12)%12) && !tones.includes(((up%12) + 12)%12) && ++up;
            out.push({ ...a, len: mid - a.step }, { ...a, step: mid, len: 2, pitch: up, vel: +(a.vel*.8).toFixed(2), kind: 'o' }, { ...a, step: mid + 2, len: 2, vel: +(a.vel*.85).toFixed(2), kind: 'o' });
            return;
        }
        out.push(a);
    });
    return out;
}

// notes in semitones from the tonic to a fixed pattern's tuples: [step, degree, length, velocity, accidental?]
const composeTuples = (scale, notes, offset = 0) => notes.map(n =>
{
    const [d, acc] = composeDegree(scale, n.pitch);
    return acc ? [n.step + offset, d, n.len, n.vel, acc] : [n.step + offset, d, n.len, n.vel];
});
