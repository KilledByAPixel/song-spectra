'use strict';

///////////////////////////////////////////////////////////////////////////////
// proof.js - what sounds together, checked (overnight 7)
//
// The user heard Overnight 6's songs as "harsh, a bit dissonant". The checks then tested a
// held lead note against its chord, and nothing else: not short notes, not two accompanying
// parts against each other, not a plucked note still ringing. This reads every pitched part at
// once, a sixteenth at a time, and says what clashes; the arranger uses it to repair a section
// before its patterns are made (proofRepair), and tools/proof.js to measure whole songs.
//
// A NOTE here: { step, len, vel, pitch (absolute, semitones from A3), part, prio, ring }.
// ring: steps it goes on sounding after its written end (a plucked or struck voice).
// CLASH: two notes of different parts (or one part's two notes) sounding together a minor
// second or a minor ninth apart (the upper a semitone above an octave of the lower), or a
// major seventh that is not a chord's own (an upper note eleven above a lower one that is not
// that chord's root with its seventh). A major seventh voiced root below, seventh above, of a
// chord that has it is COLOUR, counted apart.
// LOW MUD: two notes a major third or less apart, the lower under C3 (-9).
// CROSS: a part above the tune, or the bass above any other part.
// CROWD: five pitch classes or more at once.
///////////////////////////////////////////////////////////////////////////////

const proofMod = (a, n) => ((a % n) + n) % n;

// the sounding notes, a list a step, over `steps` steps: each note from its step to its end plus ring
function proofGrid(notes, steps)
{
    const grid = [...Array(steps)].map(() => []);
    for (const x of notes)
        for (let s = Math.max(0, x.step); s < Math.min(steps, x.step + x.len + (x.ring || 0)); ++s)
            grid[s].push(x);
    return grid;
}

// what kind of interval two sounding notes make, given the chord's tones (pitch classes, from the
// same absolute reference as the notes; root first) or null: 'clash', 'colour', or ''
function proofPair(a, b, tones)
{
    const lo = a.pitch <= b.pitch ? a : b, hi = lo == a ? b : a, d = hi.pitch - lo.pitch, m = d % 12;
    if (m == 1)
        return 'clash';
    if (m == 11)
    {
        // (root under, seventh over, of a chord that has that seventh: its colour)
        const root = tones && tones[0], seventh = tones && tones.length > 3 ? tones[3] : null;
        return tones && proofMod(lo.pitch, 12) == root && proofMod(hi.pitch, 12) == seventh ? 'colour' : 'clash';
    }
    return '';
}

// THE NOTE SET of a chord (overnight 7): its tones, and the AVOID notes, any other pitch class a
// semitone from one of them (from its colour tones too). A note of a part that is held (minLen steps or
// more) on an avoid note moves to the nearest tone of its chord; a short one passes.
// notes: [{ step, len, pitch }] in the chord's frame; chordAt(step) -> { tones, pad }
function proofNoteSet(notes, chordAt, minLen = 3, lane = [-99, 99])
{
    let moved = 0;
    for (const x of notes)
    {
        const c = chordAt(x.step), tones = c.pad || c.tones, pc = proofMod(x.pitch, 12);
        if (x.len < minLen || tones.includes(pc) || !tones.some(t => proofMod(pc - t, 12) == 1 || proofMod(t - pc, 12) == 1))
            continue;
        const to = [-1, 1, -2, 2, -3, 3].map(k => x.pitch + k).find(p => c.tones.includes(proofMod(p, 12)) && p >= lane[0] && p <= lane[1]);
        to !== undefined && (x.pitch = to, ++moved);
    }
    return moved;
}

// a section's or a song's reading. notes as above; chordAt(step) -> tones (pitch classes in the
// notes' frame) or null; lead: the tune's part name; bass: the bass's
function proofRead(notes, steps, chordAt = () => null, lead = 'lead', bass = 'bass')
{
    const grid = proofGrid(notes, steps), r = { steps: 0, held: 0, clash: 0, colour: 0, tritone: 0, lowMud: 0, mudHeld: 0, crowd: 0, cross: 0, pairs: {}, worst: [] };
    grid.forEach((here, s) =>
    {
        if (here.length < 2)
            return;
        ++r.steps;
        const tones = chordAt(s);
        let clash = false, held = false, colour = false, tri = false, mud = false, mudHeld = false, cross = false;
        for (let i = 0; i < here.length; ++i)
            for (let j = i + 1; j < here.length; ++j)
            {
                const a = here[i], b = here[j];
                if (a.pitch == b.pitch || a.part == b.part && (s >= a.step + a.len || s >= b.step + b.len))
                    continue; // (one part's own ringing into its next note is how a struck voice sounds, not a clash)
                const kind = proofPair(a, b, tones), d = Math.abs(a.pitch - b.pitch);
                if (kind == 'clash')
                {
                    clash = true;
                    // (held: the two overlap by more than an eighth, so neither is only passing)
                    Math.min(a.step + a.len + (a.ring || 0), b.step + b.len + (b.ring || 0)) - Math.max(a.step, b.step) > 2 && (held = true);
                    const k = [a.part, b.part].sort().join('/');
                    r.pairs[k] = (r.pairs[k] || 0) + 1;
                    r.worst.length < 400 && r.worst.push({ step: s, parts: [a.part, b.part], pitches: [a.pitch, b.pitch], held: Math.min(a.step + a.len + (a.ring || 0), b.step + b.len + (b.ring || 0)) - Math.max(a.step, b.step) > 2, lens: [a.len, b.len], starts: [a.step, b.step] });
                }
                kind == 'colour' && (colour = true);
                d % 12 == 6 && !(tones && tones.includes(proofMod(a.pitch, 12)) && tones.includes(proofMod(b.pitch, 12))) && (tri = true);
                d <= 4 && Math.min(a.pitch, b.pitch) < -9 && (mud = true,
                    // (held mud, overnight 7, defined before its first reading: the two overlap by more than an eighth, as a held clash)
                    Math.min(a.step + a.len + (a.ring || 0), b.step + b.len + (b.ring || 0)) - Math.max(a.step, b.step) > 2 && (mudHeld = true));
            }
        const tune = here.filter(x => x.part == lead);
        if (tune.length)
        {
            const top = Math.max(...tune.map(x => x.pitch));
            here.some(x => x.part != lead && x.part != 'drone' && x.pitch > top + 2 && x.len >= 2) && (cross = true);
        }
        const low = here.filter(x => x.part == bass);
        low.length && here.some(x => x.part != bass && x.pitch < Math.min(...low.map(y => y.pitch))) && (cross = true);
        new Set(here.map(x => proofMod(x.pitch, 12))).size >= 5 && ++r.crowd;
        clash && ++r.clash, held && ++r.held, colour && ++r.colour, tri && ++r.tritone, mud && ++r.lowMud, mudHeld && ++r.mudHeld, cross && ++r.cross;
    });
    const share = k => r.steps ? r[k]/r.steps : 0;
    return { ...r, share: { held: share('held'), clash: share('clash'), colour: share('colour'), tritone: share('tritone'), lowMud: share('lowMud'), mudHeld: share('mudHeld'), crowd: share('crowd'), cross: share('cross') } };
}

// REPAIR a section's pitched parts in place, so nothing clashes for more than an eighth: the
// part of lower priority gives way. In order: its note is shortened where it runs into the other;
// moved to the nearest tone of its chord (within a fourth, inside its lane) that clashes with
// nothing; or left out. parts: [{ part, prio (higher keeps its notes), notes: [{ step, len, vel,
// pitch }] (pitch absolute), ring, lane: [lo, hi] }]; a part's own chord never gains a second under C4 (3); chordAt(step) -> tones (pitch classes).
// opts.apart(partA, partB): a pair the repair leaves alone (parts that may not change for each other).
// Returns how many notes it touched, and how many there were.
function proofRepair(parts, steps, chordAt, opts = {})
{
    const all = () => parts.flatMap(p => p.notes.map(x => Object.assign(x, { part: p.part, prio: p.prio, ring: x.ring ?? p.ring ?? 0 })));
    const hold = opts.tolerance ?? 2; // (an overlap of an eighth or less passes: a passing note)
    let touched = 0;
    const total = parts.reduce((t, p) => t + p.notes.length, 0);
    const overlap = (a, b) => Math.min(a.step + a.len + a.ring, b.step + b.len + b.ring) - Math.max(a.step, b.step);
    for (let pass = 0; pass < 3; ++pass)
    {
        let changed = false;
        const notes = all().sort((a, b) => a.step - b.step);
        for (let i = 0; i < notes.length; ++i)
            for (let j = i + 1; j < notes.length && notes[j].step < notes[i].step + notes[i].len + notes[i].ring; ++j)
            {
                const a = notes[i], b = notes[j];
                // (one part's own ringing into its next note is how a struck voice sounds: the reader skips it, and so does this)
                const own = x => x.part == y(x).part && (y(x).step >= x.step + x.len || x.step >= y(x).step + y(x).len), y = x => x == a ? b : a;
                if (a.dead || b.dead || a.pitch == b.pitch || own(a))
                    continue;
                const o = overlap(a, b);
                if (o <= hold || opts.apart && opts.apart(a.part, b.part) || proofPair(a, b, chordAt(Math.max(a.step, b.step))) != 'clash')
                    continue;
                // who gives way: the lower priority; between equals, the later
                const give = a.prio < b.prio ? a : b.prio < a.prio ? b : b, keep = give == a ? b : a;
                const part = parts.find(p => p.part == give.part);
                // 1. a held note that runs into the other: it ends where the other begins
                // (not a struck note: it rings on in the player whatever its written length)
                if (give.step < keep.step && keep.step - give.step >= 2 && !give.ring)
                {
                    give.len = keep.step - give.step, give.ring = 0, give.cut = true;
                    ++touched, changed = true;
                    continue;
                }
                // 2. the nearest tone of its chord that clashes with nothing sounding with it (opts.drop: a part whose notes only go)
                if (opts.drop && opts.drop(give.part))
                {
                    give.dead = true, ++touched, changed = true;
                    continue;
                }
                const tones = chordAt(give.step) || [], lane = part.lane || [-60, 60], others = notes.filter(y => y != give && !y.dead && overlap(y, give) > hold);
                const options = [];
                for (let d = -5; d <= 5; ++d)
                {
                    const p = give.pitch + d;
                    if (d && tones.includes(proofMod(p, 12)) && p >= lane[0] && p <= lane[1] && !others.some(y => proofPair({ pitch: p }, y, tones) == 'clash' || y.part == give.part && (y.pitch == p || Math.abs(y.pitch - p) <= 2 && Math.min(y.pitch, p) < 3)))
                        options.push(p);
                }
                options.sort((x, y) => Math.abs(x - give.pitch) - Math.abs(y - give.pitch));
                if (options.length)
                    give.pitch = options[0];
                else
                    give.dead = true;
                ++touched, changed = true;
            }
        // LOW MUD: two notes a third or less apart under C3, the lower rank's goes up an octave, or out
        for (let i = 0; i < notes.length; ++i)
            for (let j = i + 1; j < notes.length && notes[j].step < notes[i].step + notes[i].len; ++j)
            {
                const a = notes[i], b = notes[j];
                if (a.dead || b.dead || a.part == b.part || opts.apart && opts.apart(a.part, b.part) || Math.abs(a.pitch - b.pitch) > 4 || Math.min(a.pitch, b.pitch) >= -9 || overlap(a, b) <= hold)
                    continue;
                const give = a.prio < b.prio ? a : b, lane = (parts.find(p => p.part == give.part) || {}).lane || [-60, 60];
                // (up an octave where that lands clear of its own part's other notes, a second apart under C4; else out)
                const up = give.pitch + 12, cramped = notes.some(y => y != give && !y.dead && y.part == give.part && overlap(y, give) > 0 && (y.pitch == up || Math.abs(y.pitch - up) <= 2 && Math.min(y.pitch, up) < 3));
                up <= lane[1] + 7 && !cramped ? give.pitch = up : give.dead = true;
                ++touched, changed = true;
            }
        for (const p of parts)
            p.notes = p.notes.filter(x => !x.dead);
        if (!changed)
            break;
    }
    return { touched, total };
}
