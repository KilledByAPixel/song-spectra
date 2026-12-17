'use strict';

///////////////////////////////////////////////////////////////////////////////
// variants.js - songs made worse (or plainer) by hand, for the song judge's tests and checks
//
// Each variant takes a generated song (raw, as generate() returns it), its style's name and its tree
// (song-judge.js loadTree), and returns a changed copy, or null where it does not apply. The judge
// should never score a variant that is plainly worse ABOVE the song it came from:
//
//   noLead      the lead's placements removed (techno: both lead voices)
//   leadSquare  the lead snapped to a quarter-note grid, every note a quarter long
//   oneChord    every section's chords [0] (its first quality kept)
//   loop1       oneChord, and every pattern cut to its first bar, looped
//   loop1Dry    loop1 with every part's humanised note drops off (vary.drop 0)
//   static      no automation curves (section.auto) and no instrument moves
//   copies      every returning section of a family (A', A'', verse 2) plays the first one's patterns
//   keyLift     the last peak (chorus/drop) a whole tone up: a lively change, should not cost
///////////////////////////////////////////////////////////////////////////////

const clone = x => JSON.parse(JSON.stringify(x));
const leadInsts = style => style == 'techno' ? [4, 5] : style == 'piano' ? [1] : [5];
const family = name => String(name || '').replace(/['’′]+$|\d+$/g, '');
const isPeak = name => /chorus|drop/i.test(name || '');

function noLead(raw, style)
{
    const s = clone(raw), lead = leadInsts(style);
    s.sections.forEach(x => x.patterns = x.patterns.filter(e => { const p = s.patterns[Array.isArray(e) ? e[0] : e]; return !(p && lead.includes(p.inst)); }));
    return s;
}

function leadSquare(raw, style, T)
{
    const s = clone(raw), lead = leadInsts(style), v = T.songValidate(clone(raw)), beat = v.stepsPerBeat || 4, barSteps = v.beatsPerBar*beat;
    for (const p of s.patterns)
        if (lead.includes(p.inst))
        {
            const seen = new Set;
            p.notes = p.notes.map(n => { const m = n.slice(); m[0] = Math.round(n[0]/beat)*beat; m[2] = beat; return m; })
                .filter(n => n[0] < p.bars*barSteps && !seen.has(n[0]) && seen.add(n[0]));
        }
    return s;
}

function oneChord(raw)
{
    const s = clone(raw);
    s.sections.forEach(x => { x.chords = [0]; x.qualities && (x.qualities = x.qualities.slice(0, 1)); });
    return s;
}

function loop1(raw, style, T, dry = false)
{
    const s = oneChord(raw), v = T.songValidate(clone(raw)), barSteps = v.beatsPerBar*(v.stepsPerBeat || 4);
    for (const p of s.patterns)
        p.notes = p.notes.filter(n => n[0] < barSteps), p.bars = 1;
    dry && s.instruments.forEach(i => i.vary && (i.vary.drop = 0));
    return s;
}

function staticSong(raw)
{
    const s = clone(raw);
    s.sections.forEach(x => delete x.auto);
    s.instruments.forEach(i => delete i.move);
    return s;
}

function copies(raw)
{
    const s = clone(raw), first = new Map;
    let changed = false;
    for (const i of s.order)
    {
        const x = s.sections[i], f = family(x.name);
        if (!first.has(f))
            first.set(f, x);
        else if (first.get(f) != x)
        {
            const a = first.get(f);
            x.patterns = clone(a.patterns), x.chords = clone(a.chords), x.bars = a.bars, changed = true;
            a.qualities ? x.qualities = clone(a.qualities) : delete x.qualities;
        }
    }
    return changed ? s : null;
}

function keyLift(raw)
{
    const s = clone(raw);
    const at = s.order.map((i, k) => [i, k]).filter(([i]) => isPeak(s.sections[i].name)).pop();
    if (!at)
        return null;
    const sec = clone(s.sections[at[0]]);
    sec.key = (sec.key || 0) + 2;
    s.sections.push(sec), s.order[at[1]] = s.sections.length - 1;
    return s;
}

const VARIANTS = { noLead, leadSquare, oneChord, loop1, loop1Dry: (r, st, T) => loop1(r, st, T, true), static: staticSong, copies, keyLift };

module.exports = { VARIANTS, leadInsts, family };
