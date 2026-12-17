'use strict';

///////////////////////////////////////////////////////////////////////////////
// theme.js - a song's theme, and what a section does with it (overnight 6)
//
// A theme is a 2-bar HOOK and its kin, as cells (compose.js composeCell): chord tones 'c',
// scale steps 's', approaches 'a', rests 'r', so the same idea can be said over any chords.
// About three songs in five draw the hook from the authored banks (library/hooks-*.js),
// turned (displaced, inverted) in some; the rest write one by the same rules.
//
//   theme = { hook, answer, lift, cadence }                      cells of two bars each
//   themeLine(theme, op, bars) -> [{ cell, at, rise, gain }]     which cell plays where (at: a bar)
//
// OPERATIONS (op): state, answer, sequence, fragment, augment, ornament, lift, recap, reveal,
// sparse. Each keeps the hook's rhythm or its contour, so it is heard as the same idea.
//
// Called from: arrange.js. Needs tables.js, compose.js and the hook banks.
///////////////////////////////////////////////////////////////////////////////

// rhythms for a written hook: two bars of [step, length] in sixteenths, in 4/4; with the accent
// of the idea somewhere in each (a push, a held note, a gap)
const themeRhythms =
[
    [[0,3],[3,3],[6,2],[8,6],[16,3],[19,3],[22,8]],
    [[0,6],[6,2],[8,4],[14,6],[20,4],[24,6]],
    [[0,2],[2,2],[4,4],[10,2],[12,4],[16,10]],
    [[2,2],[4,2],[6,6],[14,2],[16,4],[20,2],[22,6]],
    [[0,8],[8,3],[11,3],[14,10],[24,4]],
    [[0,4],[4,2],[6,2],[8,4],[12,4],[16,12]],
    [[0,3],[4,3],[8,2],[10,4],[16,3],[20,3],[24,8]],
    [[4,2],[6,2],[8,6],[16,2],[18,2],[20,8]],
    [[0,6],[6,6],[12,4],[16,6],[22,6]],
    [[0,2],[3,2],[6,2],[8,2],[11,2],[14,8],[26,4]],
    [[0,12],[12,2],[14,2],[16,12]],
    [[0,2],[2,1],[3,3],[8,2],[10,1],[11,5],[16,2],[18,1],[19,3],[24,8]],
];
const themeRhythms3 =
[
    [[0,4],[4,4],[8,4],[12,8]],
    [[0,6],[6,2],[8,4],[12,6],[18,4]],
    [[0,2],[2,2],[4,8],[12,10]],
    [[0,8],[8,2],[10,2],[12,4],[16,4],[20,4]],
    [[2,2],[4,4],[8,4],[12,8],[20,2]],
    [[0,3],[3,1],[4,4],[8,4],[12,3],[15,1],[16,6]],
];

// the authored cells for a style, a meter, a mode and a role
function themeBank(style, meter, mode, role)
{
    const all = (typeof libraryHooksA != 'undefined' ? libraryHooksA : []).concat(typeof libraryHooksB != 'undefined' ? libraryHooksB : []);
    return all.filter(c => c.style == style && (c.meter || 4) == meter && c.role == role && c.status != 'rejected' &&
        (!c.modes || !mode || c.modes.includes('both') || c.modes.includes(mode)));
}

// a written cell: a rhythm, chord tones on its strong and long notes, steps between, one leap
function themeWrite2(rng, meter, role)
{
    const bar = meter*4, rhythm = musicPick(rng, meter == 3 ? themeRhythms3 : themeRhythms).filter(x => x[0] < 2*bar);
    const top = role == 'lift' ? 4 : 2, leapAt = 1 + musicInt(rng, Math.max(1, rhythm.length - 2)), up = rng() < .6 ? 1 : -1;
    let last = null, notes = rhythm.map(([s, len], k) =>
    {
        const strong = s % (meter == 3 ? bar : 8) == 0 || len >= 6, end = k == rhythm.length - 1;
        const vel = +(s % 4 == 0 ? .82 + .12*rng() : .66 + .14*rng()).toFixed(2);
        len = Math.min(len, (rhythm[k + 1] ? rhythm[k + 1][0] : 2*bar) - s);
        if (!k)
            return [s, 'c', last = role == 'lift' ? 1 + musicInt(rng, 2) : musicInt(rng, 3), len, vel];
        if (end && role == 'cadence')
            return [s, 'c', 0, Math.max(len, 4), vel];
        if (k == leapAt)
            return [s, 'c', last = Math.max(-1, Math.min(top, (last ?? 0) + (role == 'lift' ? 2 : up*2))), len, vel];
        if (strong || end)
            return [s, 'c', last = Math.max(-1, Math.min(top, (last ?? 0) + musicPick(rng, [-1, -1, 0, 1, 1]))), len, vel];
        return [s, 's', musicPick(rng, [-1, -1, 1, 1, up]), len, vel];
    });
    return { id: 'w', meter, role, notes };
}

// ---- operations on a cell ----

const themeClone = c => ({ ...c, notes: c.notes.map(x => x.slice()) });
const themeBeat = c => (c.meter || 4)*8; // a cell's steps (two bars)

// later by a few steps: the idea off its feet (what falls off the end is cut)
function themeDisplace(c, by)
{
    const total = themeBeat(c), out = themeClone(c);
    out.notes = out.notes.map(([s, ...r]) => [s + by, ...r]).filter(x => x[0] < total - 1);
    out.notes.forEach(x => x[0] + x[3] > total && (x[3] = total - x[0]));
    return out.notes.filter(x => x[1] != 'r').length >= 3 ? out : c;
}
// upside down: steps and chord tones mirrored
function themeInvert(c)
{
    const out = themeClone(c);
    out.notes.forEach(x => x[1] == 's' ? x[2] = -x[2] : x[1] == 'c' ? x[2] = 2 - x[2] : x[1] == 'a' && (x[2] = -x[2]));
    return out;
}
// the first bar of the idea twice (bars 1 and 2); or its first half bar four times
function themeFragment(c, half)
{
    const bar = themeBeat(c)/2, size = half && c.meter != 3 ? bar/2 : bar, out = themeClone(c);
    // (a piece of an idea needs two notes at least: a half bar of one note takes the bar)
    let piece = out.notes.filter(x => x[0] < size && x[1] != 'r');
    // (a piece of one pitch is a hammer, not an idea: the next piece that has two, else the whole bar)
    const kinds = list => new Set(list.map(x => x[1] + x[2])).size;
    if (kinds(piece) < 2)
    {
        const from = [size, 2*size, 3*size].filter(x => x < 2*bar).find(x => kinds(out.notes.filter(y => y[0] >= x && y[0] < x + size && y[1] != 'r')) > 1);
        from === undefined ? size < bar && (piece = []) : piece = out.notes.filter(y => y[0] >= from && y[0] < from + size && y[1] != 'r').map(y => [y[0] - from, ...y.slice(1)]);
    }
    if (piece.length < 2 && size < bar)
        return themeFragment(c, false);
    if (piece.length < 2)
        return c;
    // (a fragment opens on a chord tone: its steps then count from a note of its own)
    const first = piece[0].slice();
    first[1] != 'c' && (first[1] = 'c', first[2] = 0);
    const cut = [first, ...piece.slice(1)].map(x => [x[0], x[1], x[2], Math.min(x[3], size - x[0]), x[4]]);
    out.notes = [];
    for (let at = 0; at < 2*bar; at += size)
        cut.forEach(x => out.notes.push([at + x[0], x[1], x[2], x[3], +Math.min(1, x[4]*(.86 + .14*(at + size)/(2*bar))).toFixed(2)]));
    return out;
}
// twice as slow, as two cells (four bars)
function themeAugment(c)
{
    const total = themeBeat(c), parts = [themeClone(c), themeClone(c)];
    parts.forEach(p => p.notes = []);
    for (const [s, k, n, len, v] of c.notes)
    {
        const at = 2*s, p = at < total ? 0 : 1, from = at - p*total;
        parts[p].notes.push([from, k == 'a' ? 's' : k, k == 'a' ? (n > 0 ? 1 : -1) : n, Math.min(2*len, total - from), +(v*.88).toFixed(2)]);
    }
    parts.forEach(p => { const f = p.notes.find(x => x[1] != 'r'); f && f[1] != 'c' && (f[1] = 'c', f[2] = 1); });
    return parts;
}
// long notes broken by a neighbour and back
function themeOrnament(c, rng)
{
    const out = themeClone(c);
    if (c.role == 'cadence')
        return c; // (a cadence is said plainly)
    const way = musicInt(rng, 3); // a neighbour and back, a pickup into what follows, or an escape
    out.notes = c.notes.flatMap((x, k) =>
    {
        const [s, kind, n, len, v] = x, next = c.notes[k + 1];
        if (kind == 'r' || len < 6 || rng() < .3 || (next && next[1] == 'a'))
            return [x];
        const d = rng() < .6 ? 1 : -1, keep = len - 4;
        if (way == 1 && next && next[1] == 'c')
            return [[s, kind, n, keep, v], [s + keep, 's', d, 2, +(v*.72).toFixed(2)], [s + keep + 2, 's', d, 2, +(v*.8).toFixed(2)]];
        if (way == 2 && len >= 8)
            return [[s, kind, n, 3, v], [s + 3, 's', d, 1, +(v*.8).toFixed(2)], [s + 4, 's', -d, len - 4, +(v*.9).toFixed(2)]];
        // (the step after counts from the note it returns to)
        return [[s, kind, n, keep, v], [s + keep, 's', d, 2, +(v*.8).toFixed(2)], [s + keep + 2, 's', -d, 2, +(v*.85).toFixed(2)]];
    });
    return out;
}
// only its long and strong notes
function themeThin(c)
{
    const out = themeClone(c), bar = themeBeat(c)/2;
    // (from the clone's own notes: the bank's cells are never written on)
    out.notes = out.notes.filter(x => x[1] == 'c' && (x[0] % (bar/2) == 0 || x[3] >= 4));
    if (out.notes.length < 2)
        return c;
    out.notes.forEach((x, k) => x[3] = Math.max(x[3], Math.min((out.notes[k + 1] ? out.notes[k + 1][0] : 2*bar) - x[0], 10)));
    return out;
}
// one long note, its first strong one, and its last word
function themeHeld(c)
{
    const out = themeClone(c), notes = out.notes.filter(x => x[1] != 'r'), bar = themeBeat(c)/2, first = notes.find(x => x[1] == 'c');
    if (!first || notes.length < 3)
        return c;
    const last = notes[notes.length - 1];
    out.notes = [[0, 'c', first[2], Math.min(bar + 2, 2*bar - 6), .86], [2*bar - 6, 's', -1, 2, .68], [2*bar - 4, last[1] == 'c' ? 'c' : 's', last[1] == 'c' ? last[2] : 1, 4, .76]];
    return out;
}
// two steps into what follows, over the bar line, where the cell leaves room
function themePickup(c, up)
{
    const out = themeClone(c), total = themeBeat(c), notes = out.notes.filter(x => x[1] != 'r'), last = notes[notes.length - 1];
    if (!last || last[0] >= total - 5)
        return c;
    last[3] = Math.min(last[3], total - 4 - last[0]);
    out.notes = notes.concat([[total - 4, 's', up, 2, .66, true], [total - 2, 's', up, 2, .76, true]]);
    return out;
}
// its first bar, the last note held: a promise of it
function themeTease(c)
{
    const bar = themeBeat(c)/2, out = themeClone(c), first = out.notes.filter(x => x[0] < bar && x[1] != 'r');
    if (first.length < 2)
        return c;
    const x = first[first.length - 1];
    x[3] = Math.max(x[3], 2*bar - x[0] - 2);
    out.notes = first;
    return out;
}
// its ending held (a question left open)
function themeExtend(c)
{
    const out = themeClone(c), total = themeBeat(c), last = out.notes.filter(x => x[1] != 'r').pop();
    last && (last[3] = Math.max(last[3], total - last[0]));
    return out;
}

// a song's theme. o: { style, meter, mode, bank: share of songs on authored hooks }
function themeMake(rng, o)
{
    const pick = (role, like) =>
    {
        const list = themeBank(o.style, o.meter, o.mode, role);
        return list.length ? musicPick(rng, list) : null;
    };
    const authored = rng() < (o.bank ?? .62), turn = rng();
    let hook = authored && pick('hook') || themeWrite2(rng, o.meter, 'hook');
    // (half of the authored hooks are turned, so a bank is more than its entries)
    const was = hook.id;
    if (authored && turn < .14) hook = themeInvert(hook);
    else if (authored && turn < .4) hook = themeDisplace(hook, musicPick(rng, [2, 2, 4]));
    // the answer: authored, or the hook's own rhythm upside down, or its tail later
    const a = rng(), answer = a < .5 && pick('answer') || (a < .78 ? themeInvert(hook) : themeDisplace(themeFragment(hook), 4));
    const lift = rng() < .7 && pick('lift') || themeWrite2(rng, o.meter, 'lift');
    const cadence = rng() < .75 && pick('cadence') || themeWrite2(rng, o.meter, 'cadence');
    // (a hook that barely sounds is lengthened where it has room)
    const sung = c => { const n = c.notes.filter(x => x[1] != 'r'), span = themeBeat(c); if (n.reduce((t, x) => t + x[3], 0) >= .3*span) return c; const out = themeClone(c), m = out.notes.filter(x => x[1] != 'r'); m.forEach((x, k) => x[3] = Math.max(x[3], Math.min(2*x[3] + 1, (m[k + 1] ? m[k + 1][0] : span) - x[0]))); return out; };
    hook = sung(hook);
    const cadenceB = pick('cadence') || cadence;
    return { id: was, hook, answer, lift, cadence, cadenceB, plan: musicInt(rng, 4), planB: musicInt(rng, 3), shape: musicPick(rng, [0, 0, 1, 2, 3]), pickup: musicPick(rng, [0, 0, 0, 1, 1, -1, 2]), finale: musicInt(rng, 2), ornamentSeed: 1 + musicInt(rng, 1e6) };
}

// which cells a section plays: [{ cell, at (bar), rise (semitones over the section's register),
// gain }], over `bars` bars, by operation
function themeLine(theme, op, bars, variant = 0)
{
    const { hook, answer, lift, cadence } = theme, cadenceB = theme.cadenceB || cadence, out = [], orn = c => themeOrnament(c, musicSeeded(theme.ornamentSeed + variant));
    const put = (cell, at, rise = 0, gain = 1) => at < bars && out.push({ cell, at, rise, gain });
    // the theme's eight bars: a statement, what follows, and home
    // (and its shape: cells of two bars; a sentence that quickens; a line held in its middle; a question left to ring)
    const shaped = { 1: [hook, hook, themeFragment(hook, true), cadence], 2: [hook, themeHeld(answer), hook, cadence], 3: [themeExtend(hook), answer, themeFragment(answer), cadence] }[theme.shape];
    const A = shaped || [[hook, hook, answer, cadence], [hook, answer, hook, cadence], [hook, answer, themeExtend(answer), cadence], [hook, hook, themeFragment(hook), cadence]][theme.plan];
    const riseA = shaped ? [0, theme.shape == 1 ? 2 : 1, theme.shape == 1 ? 5 : 3, 0] : [[0, 0, 2, 0], [0, 0, 2, 0], [0, 1, 3, 0], [0, 2, 4, 0]][theme.plan];
    const B = [[lift, hook, lift, cadenceB], [lift, answer, lift, cadenceB], [lift, lift, lift, cadenceB]][theme.planB];
    const riseB = [[0, 1, 4, 1], [0, 0, 4, 1], [0, 2, 5, 0]][theme.planB];
    const period = (cells, rises, at, f = c => c, more = 0) => cells.forEach((c, k) => put(theme.pickup && k < 3 && (k % 2 || theme.pickup > 1) ? themePickup(f(c, k), theme.pickup > 0 ? 1 : -1) : f(c, k), at + 2*k, rises[k] + more));
    for (let at = 0, round = 0; at < bars; at += 8, ++round)
    {
        // (a tag of two bars says the cadence again; four, the hook and the cadence)
        if (at && bars - at <= 4 && !['fragment', 'augment', 'sparse', 'reveal', 'tease'].includes(op))
        {
            const end = ['lift', 'liftOrn', 'recap'].includes(op) ? cadenceB : cadence;
            bars - at > 2 && put(hook, at, 3), put(end, bars - 2, 1);
            continue;
        }
        switch (op)
        {
            case 'state': round ? (put(hook, at), put(orn(answer), at + 2, 2), put(themeFragment(hook), at + 4, 4), put(cadence, at + 6)) : period(A, riseA, at); break;
            case 'answer': // a second verse: the same question, other answers
                put(round ? themeInvert(hook) : hook, at, round ? 2 : 0), put(orn(answer), at + 2, 2), put(themeFragment(hook), at + 4, 4), put(cadence, at + 6); break;
            case 'sequence': // higher each time
                round ? (put(hook, at, 3), put(themeInvert(hook), at + 2, 4), put(themeFragment(hook, true), at + 4, 5), put(cadence, at + 6, 2)) :
                    (put(hook, at), put(hook, at + 2, 2), put(hook, at + 4, 4), put(themeExtend(answer), at + 6, 3)); break;
            case 'fragment': // shorter and shorter, toward what follows
                if (bars - at <= 4) put(hook, at), put(themeFragment(hook, true), at + 2, 4);
                else put(hook, at), put(themeFragment(hook), at + 2, 1), put(themeFragment(hook, true), at + 4, 3), put(themeFragment(hook, true), at + 6, 5);
                break;
            case 'augment': { const [x, y] = themeAugment(hook); put(x, at, 0, .9), put(y, at + 2, 0, .9); const [z, w] = themeAugment(round ? lift : answer); put(z, at + 4, 2, .9), put(w, at + 6, 0, .9); } break;
            case 'contrast': { const turned = themeInvert(lift); put(turned, at, 0, .9), put(turned, at + 2, 2, .9), put(orn(lift), at + 4, 3), put(round ? cadence : themeExtend(answer), at + 6, 1, .9); } break;
            case 'sparse': // (two bars over are a close, not another start)
                if (round && bars - at <= 2) { put(themeThin(cadence), at, 0, .85); break; }
                put(themeThin(hook), at, 0, .85), put(themeThin(answer), at + 4, 0, .85); round && put(themeThin(cadence), at + 6, 0, .85); break;
            case 'reveal': // pieces with air between, the whole held back
                put(themeFragment(hook), at), put(themeThin(answer), at + 4); break;
            case 'lift': round ? (put(lift, at), put(answer, at + 2, 3), put(hook, at + 4, 5), put(cadenceB, at + 6, 1)) : period(B, riseB, at); break;
            case 'liftOrn': period(B, riseB, at, (c, k) => k % 2 ? orn(c) : c); break;
            case 'recap': // the last time: the chorus, then the hook itself on top; or the hook first
                if (theme.finale && !round)
                {
                    put(hook, at, 6), put(lift, at + 2, 3), put(hook, at + 4, 7), put(cadenceB, at + 6, 2);
                    break;
                }
                if (theme.finale && round)
                {
                    period(B, riseB, at, (c, k) => k % 2 ? orn(c) : c, 3);
                    break;
                }
                round ? (put(hook, at, 6), put(lift, at + 2, 4), put(orn(hook), at + 4, 7), put(cadenceB, at + 6, 2)) : period(B, riseB, at, (c, k) => k % 2 ? orn(c) : c, 2); break;
            case 'tease': put(themeTease(hook), at, 0, .9), bars - at > 4 && put(themeThin(answer), at + 4, 0, .9); break;
            default: period(A, riseA, at);
        }
    }
    // (six bars of a period: its third pair of bars is the cadence)
    if (bars == 6 && out.length && !['fragment', 'augment', 'sparse', 'reveal', 'tease', 'none'].includes(op))
    {
        const kept = out.filter(x => x.at < 4);
        kept.push({ cell: ['lift', 'liftOrn', 'recap', 'contrast'].includes(op) ? cadenceB : cadence, at: 4, rise: 1, gain: 1 });
        return kept.sort((a, b) => a.at - b.at);
    }
    return out.sort((a, b) => a.at - b.at);
}
