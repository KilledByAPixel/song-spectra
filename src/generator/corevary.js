'use strict';

///////////////////////////////////////////////////////////////////////////////
// VARIATION INSIDE A SONG CORE (overnight 8)
//
// Two songs that draw the same core once sang the same verse and chorus, moved only in key, register and sound.
// The user's condition for cores: "as long as it's able to add variation within that core". A song now varies
// its core before it is sung: one change to its harmony, drawn from the chords' seed and checked against the
// core's WRITTEN tune (so a new melody never moves the chords), and one or two to its tune, drawn from the
// melody's seed and checked against the chords as varied. The verse and the chorus take the same changes, so
// they still belong together. The bridge is left as written.
//
// harmony:  'reharm'   one or two bars a half take another chord that has the bar's held and downbeat notes
//           'cadence'  the verse's last bar takes another open chord (a half close, a deceptive turn)
// tune:     'recast'   a third of the onsets move an eighth: early (anticipating, across the bar line too) or late
//           'ornament' notes of a beat and more that a third follows give their second half to the step between
//           'breathe'  one or two short notes off the chord become rests

// the numerals a bar may become, in each mode (the core's own vocabulary, with the borrowings the format allows)
const coreVaryPool = {
    major: ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'iv', 'bVI', 'bVII', 'V/V', 'V/vi', 'V/ii', 'Imaj7', 'IVmaj7', 'ii7', 'vi7'],
    minor: ['i', 'iv', 'v', 'VI', 'III', 'VII', 'V', 'i7', 'iv7', 'VImaj7', 'IIImaj7', 'V/III'],
    dorian: ['i', 'ii', 'III', 'IV', 'v', 'VII', 'i7', 'IV7', 'ii7', 'IIImaj7'],
};
const coreVaryOpen = { major: ['V', 'IV', 'ii', 'bVII', 'V/V', 'iii'], minor: ['V', 'iv', 'VII', 'v', 'VI'], dorian: ['IV', 'v', 'VII', 'ii'] };

const coreVaryMod = (a, n) => ((a % n) + n) % n;

// a chord fits a bar's notes: its held notes (a beat or more) and its downbeat are tones of it, and no note of two
// steps or more sits a semitone above one of its tones (the clash a tune hears)
function coreVaryFits(name, notes, harm)
{
    let tones;
    try { tones = arrangeChord(name, harm).tones; } catch (e) { return false; }
    if (!tones || tones.some(t => isNaN(t)))
        return false;
    return notes.every(([step, pitch, len], k) =>
    {
        const pc = coreVaryMod(pitch, 12), on = tones.includes(pc);
        if ((len >= 4 || k == 0 && step % 16 == 0) && !on)
            return false;
        return on || len < 2 || !tones.some(t => coreVaryMod(pc - t, 12) == 1);
    });
}

// a list in a random order, one draw a place (Fisher-Yates): a sort by a random comparator is the engine's to order,
// so one seed could make different songs in different browsers (the whole-diff review, overnight 8)
function coreVaryShuffle(list, rng)
{
    const out = list.slice();
    for (let i = out.length - 1; i > 0; --i)
    {
        const j = Math.floor(rng()*(i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

// the harmony's change: a list of chords per half
function coreVaryHarmony(core, harm, rng, op)
{
    const mode = core.mode, bar = core.meter == 3 ? 12 : 16, out = {};
    for (const half of ['verse', 'chorus'])
    {
        const h = core[half], chords = h.chords.slice();
        const inBar = b => h.tune.filter(n => n[0] >= b*bar && n[0] < (b + 1)*bar).map(n => [n[0] - b*bar, n[1], Math.min(n[2], (b + 1)*bar - n[0])]);
        const bars = op == 'cadence' ? (half == 'verse' ? [chords.length - 1] : []) : [...Array(chords.length).keys()].filter(b => b > 0 && !(half == 'chorus' && b == chords.length - 1));
        let left = op == 'cadence' ? 1 : 1 + (rng() < .5 ? 1 : 0);
        for (const b of coreVaryShuffle(bars, rng))
        {
            if (!left || Array.isArray(chords[b]))
                continue;
            const pool = (op == 'cadence' ? coreVaryOpen : coreVaryPool)[mode] || [];
            const fit = pool.filter(x => x != chords[b] && coreVaryFits(x, inBar(b), harm));
            if (fit.length)
                chords[b] = fit[Math.floor(rng()*fit.length)], --left;
        }
        out[half] = chords;
    }
    return out;
}

// the tune's changes, on one half: [step, pitch, length, velocity] notes, kept one at a time and inside the half
function coreVaryTune(tune, chords, harm, bar, ops, rng)
{
    const total = bar*chords.length, chordAt = s => { const x = chords[Math.floor(s/bar)]; const name = Array.isArray(x) ? x[s % bar >= bar/2 ? 1 : 0] : x; return arrangeChord(name, harm).tones; };
    let t = tune.map(n => n.slice());
    const inScale = p => harm.includes(coreVaryMod(p, 12));
    if (ops.includes('recast'))
        for (let k = 1; k < t.length; ++k)
        {
            if (rng() >= .5)
                continue;
            const [s, p, len] = t[k], prev = t[k - 1], next = t[k + 1];
            const tones = chordAt(s);
            // early: the note before gives up its last eighth (it keeps a step at least)
            if (rng() < .6 && prev[0] + prev[2] >= s && prev[2] >= 4 && s - 2 >= 0)
                prev[2] -= 2, t[k] = [s - 2, p, len + 2, t[k][3]];
            // late: the note gives up its first eighth to a rest, where it is a tone of its chord and long enough
            else if (len >= 4 && tones.includes(coreVaryMod(p, 12)) && (!next || s + 2 + len - 2 <= next[0]))
                t[k] = [s + 2, p, len - 2, t[k][3]];
        }
    if (ops.includes('ornament'))
    {
        const out = [];
        t.forEach((n, k) =>
        {
            const next = t[k + 1], d = next ? next[1] - n[1] : 0;
            if (next && n[2] >= 4 && n[0] + n[2] <= next[0] && Math.abs(d) >= 3 && Math.abs(d) <= 4 && rng() < .5)
            {
                const between = [...Array(Math.abs(d) - 1).keys()].map(i => n[1] + Math.sign(d)*(i + 1)).filter(inScale);
                if (between.length)
                {
                    const half = Math.max(2, Math.floor(n[2]/4)*2), first = n[2] - half;
                    out.push([n[0], n[1], first, n[3]], [n[0] + first, between[Math.floor(rng()*between.length)], half, .64]);
                    return;
                }
            }
            out.push(n);
        });
        t = out;
    }
    if (ops.includes('breathe'))
    {
        const short = t.map((n, k) => k).filter(k => k > 0 && k < t.length - 1 && t[k][2] <= 2 && !chordAt(t[k][0]).includes(coreVaryMod(t[k][1], 12)));
        let n = 1 + (rng() < .5 ? 1 : 0);
        for (const k of coreVaryShuffle(short, rng))
            n-- > 0 && (t[k] = null);
        t = t.filter(Boolean);
    }
    t.sort((a, b) => a[0] - b[0]);
    t.forEach((n, k) => { const y = t[k + 1]; y && n[0] + n[2] > y[0] && (n[2] = y[0] - n[0]); n[2] = Math.min(n[2], total - n[0]); });
    return t.filter(n => n[2] > 0 && n[0] >= 0 && n[0] < total);
}

// a song's own version of its core: { ...core, verse, chorus, vary: [the changes] }
function coreVary(core, harm, chordSeed, melodySeed)
{
    const hr = musicSeeded((chordSeed ^ 0xC0FA) || 1), mr = musicSeeded((melodySeed ^ 0xC0FA) || 1);
    const hop = hr() < .7 ? 'reharm' : 'cadence', chords = coreVaryHarmony(core, harm, hr, hop);
    // (one operation, and a second, another, always (its draw kept): overnight 8's larger banks were sung too alike)
    const pick = ['recast', 'ornament', 'breathe'], w = [.45, .35, .2], take = not => { const k = pick.map((p, i) => p == not ? 0 : w[i]); let x = mr()*k.reduce((s, y) => s + y, 0); for (let i = 0; i < pick.length; ++i) if ((x -= k[i]) < 0) return pick[i]; return pick.find(p => p != not); };
    const ops = [take()];
    mr() < 1 && ops.push(take(ops[0]));
    const bar = core.meter == 3 ? 12 : 16, half = name => ({ ...core[name], chords: chords[name], tune: coreVaryTune(core[name].tune, chords[name], harm, bar, ops, mr) });
    return { ...core, verse: half('verse'), chorus: half('chorus'), vary: [hop, ...ops] };
}
