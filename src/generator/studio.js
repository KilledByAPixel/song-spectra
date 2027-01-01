'use strict';

///////////////////////////////////////////////////////////////////////////////
// studio.js - whole bands from hand-written layers (overnight 16)
//
// A STYLE does not roll its parts one by one. It has a LIBRARY of layers written to fit together (library/studio-*.js): chord loops, hooks written over a
// loop, drum pockets, bass grooves, chord rhythms, arpeggios, intros, forms and palettes. A song
// is one compatible choice of each, and this file lays it out: who plays in which section, the
// pullback before a chorus, the break, the lift of the last chorus, the ending (one of several: sEnd).
//
// THE PATTERN FORMAT. A bar is 16 steps (sixteenths); bars are separated by '|'. A line of
// fewer bars than its section repeats.
//   DRUMS and CHORD RHYTHMS: 16 characters a bar, spaces ignored.
//     drums   X accent, x normal, o ghost, . rest
//     chords  X strong hit, x normal hit, o soft hit, - hold, . rest, P a hit that plays the
//             NEXT bar's chord early (a push), 1-5 one voice of the chord, low to high, that
//             rings under the ones after it until a rest or a full hit (a broken chord)
//   LINES (bass, arp, lead): 16 tokens a bar, separated by spaces.
//     .  rest     -  hold the note     1-7  a degree, then # or b, then octave marks ^ (up) or
//     _ (down), as many as wanted, then ! (accent) or ~ (soft):  5  b7  is written 7b;  1^!
//     A LEAD's degrees count from the KEY (1 is the tonic of the loop's scale). A BASS's and an
//     ARP's count from the BAR'S CHORD: 1 its root, 3 5 7 its own third, fifth and seventh
//     (sus4: 3 is the fourth), 2 4 6 the scale's steps above its root.
//     For a hand on a keyboard, in a bass: 1+3^ strikes notes together; >2 >1 are the scale's steps up to the NEXT bar's root
//     (<2 <1 down to it); * is a rest where the pedal lifts too, so nothing rings on.
// The parser throws on anything else, so a slip in a library is found by its first test.
//
// CHORDS are numerals counted in the loop's scale (minor's VI is its sixth, no flat needed), upper
// case major, lower case minor, then a quality: (none) 7 maj7 maj9 9 11 6 add9 sus2 sus4 9sus4.
// 7 on a lower-case numeral is a minor seventh, on an upper-case one a dominant seventh; 7b5 is the half-diminished (ii7b5). No voicing holds
// two notes a semitone (or a major seventh past its own root) apart: a minor chord takes 7 or 11, not 9.
// Two joined by a plus share a bar, the second from its third beat: ii7+V7 (a top line names the first's note).
//
// ONE MOVING LINE AT A TIME: in a bar where the lead sounds the arp plays its thin pattern; it
// runs only where the lead rests. Where the second voice plays, the arp rests altogether
// (generate.js musicVoiceCap allows one extra line a section), but in the last chorus of a style that asks for both (finalArp).
//
// THE CHOICES ride in the draws as plain keys (sLoop, sHook, ...) with studio: 1, so every verb
// of generate.js works on them. A choice that no longer fits (a new key's scale moved the song to
// another loop) falls to one that does (studioResolve), always the same one.
//
// Called from: styles.js (studioStyle), and generate.js through the styles it makes.
///////////////////////////////////////////////////////////////////////////////

// each style's library, by the style's key (library/studio-*.js add themselves)
const studioLibrary = {};

// the last song's plan, section by section (the tests and tools read it)
let arrangeTrace = null;
const arrangeLast = () => arrangeTrace;

const studioMod = (a, n) => ((a % n) + n) % n;

// ---- the parser ----

const studioBars = text => text.split('|').map(s => s.trim()).filter(s => s.length);

// a drum line: [step, velocity] over all its bars
const studioDrumVel = { X: .95, x: .74, o: .4 };
function studioDrums(text)
{
    const bars = studioBars(text).map(b => b.replace(/\s+/g, '')), notes = [];
    bars.forEach((bar, b) =>
    {
        if (!/^[Xxo.]{16}$/.test(bar))
            throw new Error('studio: a drum bar is 16 of X x o . : "' + bar + '"');
        [...bar].forEach((c, i) => c != '.' && notes.push([b*16 + i, studioDrumVel[c]]));
    });
    return { bars: bars.length, notes };
}

// a chord rhythm: { at, len, vel, push, voice } over all its bars
const studioCompVel = { X: .9, x: .72, o: .5, P: .8 };
function studioComp(text)
{
    const bars = studioBars(text).map(b => b.replace(/\s+/g, '')), hits = [];
    let open = [];
    bars.forEach((bar, b) =>
    {
        if (!/^[Xxo.P1-5-]{16}$/.test(bar))
            throw new Error('studio: a chord bar is 16 of X x o P 1-5 - . : "' + bar + '"');
        [...bar].forEach((c, i) =>
        {
            const at = b*16 + i, digit = /[1-5]/.test(c);
            if (c == '.' || !digit && c != '-')
                open = [];
            else if (!i)
                open = []; // (the chord may change at a bar line: nothing holds over it but a push)
            if (c == '.' || c == '-' && !open.length)
                return;
            open.forEach(h => h.len = at - h.at + 1);
            if (c == '-')
                return;
            const h = { at, len: 1, vel: digit ? .62 : studioCompVel[c], push: c == 'P', voice: digit ? +c - 1 : null };
            hits.push(h), open.push(h);
        });
    });
    // (a push holds into its own chord's bar: over the holds that open it)
    for (const h of hits.filter(h => h.push))
    {
        const all = bars.join(''), n = all.length, edge = (Math.floor(h.at/16) + 1)*16;
        let k = edge;
        while (h.at + h.len >= edge && k < edge + 15 && all[k%n] == '-')
            ++k;
        h.len = Math.max(h.len, h.at + h.len >= edge ? k - h.at : h.len);
    }
    return { bars: bars.length, hits };
}

// a pitched line: { at, len, vel, degree 1-7, alter, octave } over all its bars
function studioLine(text)
{
    const bars = studioBars(text), notes = [], lifts = [];
    let last = [];
    bars.forEach((bar, b) =>
    {
        const tokens = bar.split(/\s+/);
        if (tokens.length != 16)
            throw new Error(`studio: a bar is 16 tokens, this has ${tokens.length}: "${bar}"`);
        tokens.forEach((token, i) =>
        {
            const at = b*16 + i;
            if (token == '-')
            {
                for (const x of last) ++x.len;
                return;
            }
            last = [];
            token == '*' && lifts.push(at);
            if (token == '.' || token == '*')
                return;
            const mark = /[!~]$/.exec(token), vel = !mark ? .76 : mark[0] == '!' ? .92 : .56;
            for (const one of (mark ? token.slice(0, -1) : token).split('+'))
            {
                const m = /^([1-7])([#b])?(\^+|_+)?$/.exec(one), to = /^([<>])([1-7])$/.exec(one);
                if (!m && !to)
                    throw new Error('studio: cannot read "' + token + '" in "' + bar + '"');
                last.push(to ? { at, len: 1, vel, degree: 1, alter: 0, octave: 0, to: to[1] == '>' ? -to[2] : +to[2] } : { at, len: 1, vel, degree: +m[1],
                    alter: m[2] == '#' ? 1 : m[2] == 'b' ? -1 : 0, octave: m[3] ? (m[3][0] == '^' ? 1 : -1)*m[3].length : 0 });
            }
            notes.push(...last);
        });
    });
    return { bars: bars.length, notes, lifts };
}

// a parsed line, kept: a library's strings are read once
const studioRead = new Map;
const studioParse = (kind, text) =>
{
    const key = kind + text;
    studioRead.has(key) || studioRead.set(key, (kind == 'drums' ? studioDrums : kind == 'comp' ? studioComp : studioLine)(text));
    return studioRead.get(key);
};

// ---- harmony ----

// each quality: its tones over the root in semitones [root, third (or its stand-in), fifth, seventh...],
// and the tones its voicing uses (the bass has the root)
const studioQualities =
{
    'M':     { tones: [0, 4, 7], pad: [0, 4, 7] },      'm':   { tones: [0, 3, 7], pad: [0, 3, 7] },
    'M7':    { tones: [0, 4, 7, 10], pad: [4, 7, 10] }, 'm7':  { tones: [0, 3, 7, 10], pad: [0, 3, 7, 10] },
    'Mmaj7': { tones: [0, 4, 7, 11], pad: [4, 7, 11] }, 'Mmaj9': { tones: [0, 4, 7, 11, 14], pad: [4, 7, 11, 14] },
    'M9':    { tones: [0, 4, 7, 10, 14], pad: [4, 7, 10, 14] },
    'm11':   { tones: [0, 3, 7, 10, 17], pad: [3, 7, 10, 17] },
    'M6':    { tones: [0, 4, 7, 9], pad: [0, 4, 7, 9] }, 'm6': { tones: [0, 3, 7, 9], pad: [0, 3, 7, 9] },
    'm7b5':  { tones: [0, 3, 6, 10], pad: [0, 3, 6, 10] },
    'Madd9': { tones: [0, 4, 7, 14], pad: [4, 7, 14] },
    'Msus2': { tones: [0, 2, 7], pad: [0, 2, 7] },      'Msus4': { tones: [0, 5, 7], pad: [0, 5, 7] },
    'M9sus4': { tones: [0, 5, 7, 10, 14], pad: [5, 10, 14] },
};
const studioNumerals = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii'];

// a numeral in a 7-note scale: { root (semitones from the key), degree, tones, pad (pitch classes from the key, root first), quality }
function studioChord(text, scale)
{
    const m = /^(b|#)?(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(maj7|maj9|add9|9sus4|sus2|sus4|7b5|7|9|11|6)?$/.exec(text);
    const lower = m && m[2] == m[2].toLowerCase(), kind = m && (/sus/.test(m[3] || '') ? 'M' : lower ? 'm' : 'M') + (m[3] || ''), q = m && studioQualities[kind];
    if (!q)
        throw new Error('studio: no chord "' + text + '" (a minor chord takes 7, 7b5, 11 or 6)');
    const degree = studioNumerals.indexOf(m[2].toLowerCase()), root = scale[degree] + (m[1] == 'b' ? -1 : m[1] ? 1 : 0), pcs = list => list.map(x => studioMod(root + x, 12));
    return { text, root, degree, quality: kind, intervals: q.tones, tones: pcs(q.tones), pad: pcs(q.pad) };
}

// a bar's chords, one or two (ii7+V7): the first, with the second as its `then`
function studioBar(text, scale)
{
    const [first, second, more] = text.split('+');
    if (more !== undefined)
        throw new Error('studio: a bar holds two chords at most: "' + text + '"');
    const c = studioChord(first, scale);
    return second === undefined ? c : { ...c, text, then: studioChord(second, scale) };
}
// the chord sounding at a place counted in bars (1.5: the second bar's third beat)
const studioHalf = (x, at) => x.then && at - Math.floor(at) >= .5 ? x.then : x;

// a bass's or an arp's degree over a chord, in semitones above its root
function studioOverChord(degree, chord, scale)
{
    const at = { 1: 0, 3: chord.intervals[1], 5: chord.intervals[2] }[degree];
    if (at !== undefined)
        return at;
    const seventh = chord.intervals.find(x => x == 10 || x == 11);
    if (degree == 7 && seventh !== undefined)
        return seventh;
    // (a borrowed root, a bVII in major, is no step of the scale: plain steps above it)
    if (studioMod(chord.root - scale[chord.degree%7], 12))
        return { 2: 2, 4: 5, 6: 9 }[degree] ?? 11;
    // (a sixth chord's seventh is its sixth)
    if (degree == 7 && chord.intervals.includes(9))
        return 9;
    // the scale's own step above the root
    const from = scale[chord.degree%7], s = scale[(chord.degree + degree - 1)%7];
    return studioMod(s - from, 12);
}

// a pitch (semitones from the key) as [degree, accidental] in the song's scale
function studioDegree(scale, pitch)
{
    const n = scale.length, oct = Math.floor(pitch/12), pc = studioMod(pitch, 12);
    let best = null;
    for (let d = -1; d <= n; ++d)
    {
        const s = scale[studioMod(d, n)] + 12*Math.floor(d/n), acc = pc - s;
        if (!best || Math.abs(acc) < Math.abs(best[1]))
            best = [d + oct*n, acc];
    }
    return best;
}

// the chords' voicings, one a bar, each near the one before: absolute pitches inside [lo, hi], no
// two a semitone apart, none closer than a third under C4 (3)
// (low: what a second under C4 costs, more than a missed top where the chords are held pads. tops: the loop's written top line, a degree of the key a chord: the chords sing it, and no two chords share a voicing)
// (spread: what a voicing opened by an octave costs; under nothing, it is wanted: registers.wide)
// (up: the top never comes down, nor leaps; it starts low enough to have somewhere to go)
function studioVoicings(chords, key, [lo, hi, prefer, low = 5, spread = 1.5, up = false], tops = [])
{
    let last = null;
    const used = new Map;
    const all = chords.map((c, at) =>
    {
        const pcs = [...new Set(c.pad.map(p => studioMod(p + key, 12)))];
        // every close spacing: each inversion from each octave, and with its second voice up an octave (open)
        const options = [], all4 = pcs;
        // (a held pad of four may leave out its root, which the bass has, or its fifth, rather than crowd the low middle)
        const sets = low > 5 && all4.length > 3 ? [all4, ...[c.root, c.root + 7].map(p => all4.filter(q => q != studioMod(p + key, 12)))] : [all4];
        for (const pcs of sets)
        for (let k = 0; k < pcs.length; ++k)
        {
            const order = pcs.map(p => studioMod(p - pcs[k], 12)).sort((a, b) => a - b);
            for (let base = lo - 12; base <= hi; ++base)
                if (studioMod(base, 12) == pcs[k])
                    for (const open of [0, 1])
                    {
                        const v = order.map((x, i) => base + x + (open && i == 1 ? 12 : 0)).sort((a, b) => a - b);
                        if (v[0] < lo || v[v.length - 1] > hi)
                            continue;
                        let cost = open*spread + (pcs.length < all4.length ? 12 : 0);
                        for (let i = 1; i < v.length; ++i)
                        {
                            const d = v[i] - v[i - 1];
                            cost += d == 1 ? 50 : d == 2 ? (v[i - 1] < 3 ? low : 1) : d < 5 && v[i - 1] < -9 ? 8 : 0;
                        }
                        for (let i = 0; i < v.length; ++i)
                            for (let j = i + 1; j < v.length; ++j)
                                studioMod(v[j] - v[i], 12) == 1 && (cost += 50),
                                studioMod(v[j] - v[i], 12) == 11 && !(studioMod(v[i] - key - c.root, 12) == 0) && (cost += 50);
                        options.push([v, cost]);
                    }
        }
        const centre = v => v.reduce((a, b) => a + b, 0)/v.length;
        const move = v => last ? v.reduce((s, p) => s + Math.min(...last.map(q => Math.abs(p - q))), 0) + last.reduce((s, p) => s + Math.min(...v.map(q => Math.abs(p - q))), 0) : 0;
        const want = tops[at] === undefined ? null : studioMod(tops[at] + key, 12), top = v => v[v.length - 1];
        const cost = o => o[1] + move(o[0])*.8 + Math.abs(centre(o[0]) - prefer)*.7 + (want !== null && studioMod(top(o[0]), 12) != want ? 40 : 0) +
            (want !== null && last ? Math.abs(top(o[0]) - top(last))*.4 : 0) + (up && want !== null && (last ? top(o[0]) < top(last) || top(o[0]) - top(last) > 6 : top(o[0]) > 9) ? 200 : 0) + (used.has(o[0].join()) && used.get(o[0].join()) != c.text ? 12 : 0);
        const best = options.reduce((a, b) => !a || cost(b) < cost(a) ? b : a, null);
        best && !used.has(best[0].join()) && used.set(best[0].join(), c.text);
        return last = best ? best[0] : pcs.map(p => lo + studioMod(p - lo, 12)).sort((a, b) => a - b);
    });
    return all;
}

// the same for bars that may hold two chords: a voicing a bar, a second chord's as its `then`
function studioVoiceBars(chords, key, reg, tops = [])
{
    if (!chords.some(c => c.then))
        return studioVoicings(chords, key, reg, tops);
    const flat = chords.flatMap((c, i) => c.then ? [[c, tops[i]], [c.then, undefined]] : [[c, tops[i]]]), voiced = studioVoicings(flat.map(x => x[0]), key, reg, flat.map(x => x[1]));
    let at = 0;
    return chords.map(c => { const v = voiced[at++].slice(); c.then && (v.then = voiced[at++].slice()); return v; });
}

// ---- the choices ----

const studioFits = (layer, loop) => !layer.feel || !loop.feel || layer.feel.some(f => loop.feel.includes(f));
// the loops' mode for any scale a person may pin
const studioMode = scale => ({ minorPentatonic: 'minor', majorPentatonic: 'major', inSen: 'minor', suspended: 'dorian', mixolydian: 'major' })[scale] || scale;
// (a pinned scale names the song only where a loop of its side, major or minor, is what it plays)
const studioSays = (scale, mode) => !!musicScales[scale] && (studioMode(scale) == 'major') == (mode == 'major');
const studioLoops = (lib, scale) =>
{
    const mode = studioMode(scale), own = lib.loops.filter(l => l.mode == mode);
    const near = own.length ? own : lib.loops.filter(l => (l.mode == 'major') == (mode == 'major'));
    return near.length ? near : lib.loops;
};
const studioHooks = (lib, loop) => lib.hooks.filter(h => h.loops.includes(loop.id));
// (grooveShare: 0, a library's: the songs with a rhythm for a tune are switched off, wherever there is a tune to have instead)
const studioOn = (lib, hooks) => { const f = lib.grooveShare === 0 ? hooks.filter(h => h.strategy != 'groove') : hooks; return f.length ? f : hooks; };
// a loop's top line: semitones above the key, a chord each
const studioTops = (text, scale) => text ? text.trim().split(/\s+/).map(x => { const m = /^([1-7])([#b]?)$/.exec(x); if (!m) throw new Error('studio: a top line is degrees 1-7, # or b: "' + x + '"'); return scale[m[1] - 1] + (m[2] == '#' ? 1 : m[2] ? -1 : 0); }) : [];
// two layers a library says fight each other
const studioFight = (lib, a, b) => (lib.avoid || []).some(p => p.includes(a) && p.includes(b));
// a hook's octave in a key (one for the whole song), and how far its top is over the lead's register
function studioOctave(hook, home, key, reg)
{
    const line = text => text ? studioParse('line', text).notes.map(x => key + home[x.degree - 1] + x.alter + 12*x.octave) : [];
    const chorus = line(hook.chorus);
    if (!chorus.length)
        return { octave: 0, over: 0, low: false };
    const mid = chorus.slice().sort((a, b) => a - b)[chorus.length >> 1], top = Math.max(...chorus, ...line(hook.again), ...line(hook.last).map(p => p - 3)), low = Math.min(...chorus, ...line(hook.verse), ...line(hook.verse2), ...line(hook.verse3));
    let best = 0, cost = Infinity;
    for (let o = -3; o <= 3; ++o)
    {
        const c = Math.abs(mid + 12*o - reg.lead[2]) + 6*Math.max(0, top + 12*o - reg.lead[1]) + 3*Math.max(0, reg.lead[0] - low - 12*o);
        c < cost && (cost = c, best = o);
    }
    return { octave: 12*best, over: Math.max(0, top + 12*best - reg.lead[1]), low: mid + 12*best < reg.lead[2] - 4 };
}
const studioHash = text => { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };

// the layers a song's draws name, each one that fits (a name that does not falls to one that does)
function studioResolve(lib, d)
{
    const pick = (list, id) => list.find(x => x.id == id) || list[studioHash(id)%list.length];
    const loop = pick(studioLoops(lib, d.scale), d.sLoop), fit = list => { const f = list.filter(x => studioFits(x, loop)); return f.length ? f : list; };
    // (after a change of scale some of the ids no longer fit the loop: what stands in keeps the library's rules too, beside
    // the layers that stayed. A song as it was drawn has every id, and is played as it was drawn)
    const kept = (list, id) => list.find(x => x.id == id), pockets = fit(lib.pockets), basses = fit(lib.basses), comps = fit(lib.comps);
    const stand = (list, id, beside, extra = () => true) =>
    {
        const ok = list.filter(x => extra(x) && !beside.some(o => o && studioFight(lib, x.id, o.id)));
        return kept(list, id) || pick(ok.length ? ok : list, id);
    };
    const had = { pocket: kept(pockets, d.sPocket), bass: kept(basses, d.sBass), comp: kept(comps, d.sComp), intro: kept(lib.intros, d.sIntro) };
    // (what stands in is never a tune that is switched off, though one asked for by name plays)
    const tunes = studioHooks(lib, loop), hook = stand(kept(tunes, d.sHook) ? tunes : studioOn(lib, tunes), d.sHook, [had.intro, had.pocket, had.bass, had.comp], h => !h.basses || !had.bass || h.basses.includes(had.bass.id));
    const swapped = !kept(tunes, d.sHook), named = hook.basses && (swapped || !had.bass) ? lib.basses.filter(x => hook.basses.includes(x.id)) : basses;
    const bass = stand(named, d.sBass, [hook, had.pocket, had.comp]), pocket = stand(pockets, d.sPocket, [hook, bass, had.comp, had.intro]), comp = stand(comps, d.sComp, [hook, bass, pocket, had.intro]);
    return { loop, hook, pocket, bass, comp, arp: kept(swapped && hook.arps ? lib.arps.filter(a => hook.arps.includes(a.id)) : fit(lib.arps), d.sArp) || pick(hook.arps ? lib.arps.filter(a => hook.arps.includes(a.id)) : fit(lib.arps), d.sArp), intro: stand(lib.intros, d.sIntro, [hook, pocket, comp]), form: pick(lib.forms, d.sForm),
        breakdown: pick(lib.breaks, d.sBreak), palette: lib.palettes.find(p => p.name == d.palette) || lib.palettes[0] };
}

// the draws with the layers the song plays (a change of scale leaves the ids it was drawn with, so that changing back brings
// them back; a reroll starts from what is heard)
function studioSettle(lib, d)
{
    const l = studioResolve(lib, d);
    for (const [k, part] of [['sLoop', 'loop'], ['sHook', 'hook'], ['sPocket', 'pocket'], ['sBass', 'bass'], ['sComp', 'comp'], ['sArp', 'arp'], ['sIntro', 'intro'], ['sForm', 'form'], ['sBreak', 'breakdown']])
        d[k] = l[part].id;
    return d;
}

// the parts' own choices, as generate.js asks for them (draws: the song's so far, for what must fit)
function studioParts(key)
{
    const lib = () => studioLibrary[key], loopOf = d => studioResolve(lib(), d || {}).loop;
    const fit = (list, d) => { const loop = d && d.sLoop ? loopOf(d) : null, f = loop ? list.filter(x => studioFits(x, loop)) : list; return f.length ? f : list; };
    // (a reroll never draws the layer it had where there is another)
    const pick = (rng, list, was) => { const other = list.filter(x => x.id != was); const from = other.length ? other : list; return musicPick(rng, from.some(x => x.weight) ? from.flatMap(x => Array(x.weight || 1).fill(x)) : from).id; };
    // (what a layer may not be heard with, and the basses a hook asks for)
    const beside = (list, d, keys) => { const f = list.filter(x => !keys.some(k => d && d[k] && studioFight(lib(), x.id, d[k]))); return f.length ? f : list; };
    const some = (list, all, was) => list.some(x => x.id != was) ? list : all;
    const hookOf = d => d && d.sHook ? lib().hooks.find(h => h.id == d.sHook) : null;
    // (nor a hook whose every arp fights the song's intro)
    const airy = (list, d) => { const f = list.filter(h => !h.arps || !d || !d.sIntro || h.arps.some(a => !studioFight(lib(), a, d.sIntro))); return f.length ? f : list; };
    const hooks = (rng, d) =>
    {
        const tunes = studioOn(lib(), d && d.sLoop ? studioHooks(lib(), loopOf(d)) : lib().hooks), all = airy(beside(tunes, d, ['sIntro', 'sBreak', 'sPocket', 'sBass', 'sComp']), d), ok = d && d.sBass ? all.filter(h => !h.basses || h.basses.includes(d.sBass)) : all;
        // (a song with no tune is the rarer kind)
        const list = ok.length ? ok : all, groove = rng() < (lib().grooveShare ?? .15), kind = list.filter(h => (h.strategy == 'groove') == groove);
        return kind.length > (kind.some(h => h.id == (d && d.sHook)) ? 1 : 0) ? kind : list;
    };
    return {
        drums: (rng, d) => ({ sPocket: pick(rng, some(beside(fit(lib().pockets, d), d, ['sBass', 'sComp', 'sHook', 'sForm', 'sIntro']), fit(lib().pockets, d), d && d.sPocket), d && d.sPocket) }),
        bass: (rng, d) =>
        {
            const h = hookOf(d), named = h && h.basses ? lib().basses.filter(x => h.basses.includes(x.id)) : [], was = d && d.sBass;
            // (a person asking for another bass gets one, though the hook would rather keep its own)
            const other = list => list.some(x => x.id != was), first = beside(named, d, ['sPocket', 'sComp', 'sHook']), all = fit(lib().basses, d), next = beside(all, d, ['sPocket', 'sComp', 'sHook']);
            return { sBass: pick(rng, other(first) ? first : other(next) ? next : all, was) };
        },
        melody: (rng, d) =>
        {
            const sHook = pick(rng, hooks(rng, d), d && d.sHook), own = hookOf({ sHook }).arps;
            return { sHook, sArp: pick(rng, beside(own ? lib().arps.filter(a => own.includes(a.id)) : fit(lib().arps, d), { ...d, sHook }, ['sHook', 'sIntro', 'sComp', 'sBreak']), d && d.sArp) };
        },
        chords: (rng, d) => ({ sComp: pick(rng, some(beside(fit(lib().comps, d), d, ['sBass', 'sPocket', 'sHook', 'sArp', 'sIntro']), fit(lib().comps, d), d && d.sComp), d && d.sComp) }),
        // (shape: false leaves the shape's own draws to be made after all the others, so a new one moves none of them)
        form: (rng, d, shape = true) =>
        {
            const sForm = pick(rng, beside(lib().forms, d, ['sHook', 'sPocket']), d && d.sForm);
            return { sForm, sIntro: pick(rng, beside(lib().intros, { ...d, sForm }, ['sHook', 'sForm', 'sArp', 'sPocket', 'sComp']), d && d.sIntro), sBreak: pick(rng, beside(lib().breaks, { ...d, sForm }, ['sHook', 'sForm', 'sArp']), d && d.sBreak), ...(shape ? studioShape(lib(), rng, d) : {}) };
        },
    };
}

// a song drawn (d) that is to follow others (heard: their draws, the newest last): its groove and its bass where the last song
// had them, and its opening where one of the last three played it, give way to another that fits. Nothing else changes, and
// where nothing else fits they stay (overnight 21: one press in eight brought back the opening just heard)
function studioFreshen(lib, d, heard, rng)
{
    const l = studioResolve(lib, d), last = heard[heard.length - 1];
    const others = (list, was, keys) => list.filter(x => !was.includes(x.id) && !keys.some(k => studioFight(lib, x.id, d[k])));
    const pick = list => musicPick(rng, list.flatMap(x => Array(x.weight || 1).fill(x))).id;
    const swap = (k, list, was, keys) => { const o = others(list, was, keys); return o.length > 0 && (d[k] = pick(o), true); };
    const groove = () => last && last.sPocket == d.sPocket && swap('sPocket', lib.pockets.filter(x => studioFits(x, l.loop)), [d.sPocket], ['sBass', 'sComp', 'sHook', 'sForm', 'sIntro']);
    groove();
    // (another bass may leave room for a groove the old one had no place for)
    last && last.sBass == d.sBass && swap('sBass', lib.basses.filter(x => l.hook.basses ? l.hook.basses.includes(x.id) : studioFits(x, l.loop)), [d.sBass], ['sPocket', 'sComp', 'sHook']) && groove();
    // (a form that begins with no intro, or with one written for it, plays none of these: its song neither repeats one nor counts as having played it)
    const plays = x => { const f = lib.forms.find(f => f.id == x.sForm); return !!f && f.sections[0][0] == 'intro' && !f.sections[0][2]; };
    for (let back = 3; back && plays(d); --back)
    {
        const was = heard.slice(-back).filter(plays).map(x => x.sIntro);
        if (!was.includes(d.sIntro) || swap('sIntro', lib.intros, was, ['sHook', 'sForm', 'sArp', 'sPocket', 'sComp']))
            break;
    }
    return d;
}

// THE SONG'S SHAPE, the draws that go with the form but are not layers: sEnd, how it ends; sBare, whether its last chorus opens
// on the chords and the tune alone (finalBare); sRecall, which words of the tune a break remembers: 'open' its first, 'answer'
// its last. Only those the library has a use for. A song saved before a draw was there has none, and plays as it did then: held,
// bare, the first words
// (fade: a style whose songs go out as they are, with no drum on the last chord; it may have other endings beside)
const studioEndings = lib => lib.endings || (lib.fade ? ['fade'] : lib.hands ? ['hold'] : ['hold', 'stab', 'run', 'beat']);
function studioShape(lib, rng, d)
{
    const ends = studioEndings(lib), other = ends.filter(x => x != (d && d.sEnd)), shape = {};
    ends.length > 1 && (shape.sEnd = musicPick(rng, other));
    // (never where the tune has nothing to say in its first two beats: that is not a bare opening but a hole)
    const hook = d && lib.hooks.find(h => h.id == d.sHook), waits = hook && (hook.strategy == 'groove' ? lib.bareSung : studioParse('line', hook.last || hook.chorus).notes[0].at >= 8);
    lib.finalBare && (shape.sBare = rng() < (lib.bareShare ?? .5) && !waits ? 1 : 0); // (bareShare: how many songs of a style do it)
    lib.breaks.some(b => b.lead) && (shape.sRecall = rng() < .4 ? 'open' : 'answer');
    // (stop: true, a way's: its bar is all but empty. Not drawn, nor as the next in turn, where the tune starts late in its chorus: two bars would go by with
    // next to nothing in them. A matter of the draw, not of the building: a new tune by itself changes no drum)
    const late = hook && !(studioParse('line', hook.chorus || '. . . .').notes[0]?.at < 8), stops = i => lib.ways[i%lib.ways.length].stop;
    lib.ways && (shape.sWay = musicPick(rng, lib.ways.filter((x, i) => x.id != (d && d.sWay) && !(late && (stops(i) || stops(i + 1))))).id);
    // (how its sound moves, studio-moves.js: drawn after all the rest, so it changes no note)
    lib.moves && (shape.sMove = 1 + musicInt(rng, 999999));
    // (one song in five has no pulse)
    lib.pulses && (shape.sPulse = rng() < .2 ? 0 : musicPick(rng, lib.pulses).id);
    lib.keyLift && (shape.sLift = rng() < lib.keyLift.share ? lib.keyLift.by : 0);
    return shape;
}

function studioDraw(t, pinned, rng, parts)
{
    const lib = studioLibrary[t.key], loop = musicPick(rng, pinned.scale ? studioLoops(lib, pinned.scale) : lib.loops), scale = pinned.scale ?? loop.mode;
    const d = { studio: 1, voiceRev: t.voiceRev, name: musicName(rng), bpm: pinned.bpm ?? (loop.bpm || lib.bpm)[0] + musicInt(rng, (loop.bpm || lib.bpm)[1] - (loop.bpm || lib.bpm)[0] + 1),
        key: pinned.key ?? 0, scale, beats: 4,
        swing: lib.swing ? musicRange(rng, lib.swing[0], lib.swing[1]) : 0, variationSeed: musicInt(rng, 1e6), sLoop: loop.id };
    // (the tune first: the key is one it sits well in, and the band is drawn to it)
    Object.assign(d, parts.melody(rng, d));
    const keys = loop.keys || lib.keys[loop.mode] || lib.keys.minor, hook = studioResolve(lib, d).hook, home = musicScales[loop.mode], reg = lib.registers;
    // (and one where the chords can sing the loop's top line, all of it but a note)
    const tops = studioTops(loop.top, home), chords = loop.chords.map(c => studioBar(c, home));
    const missed = k => tops.length ? studioVoiceBars(chords, k, reg.chords, tops).filter((v, i) => studioMod(v[v.length - 1] - k - tops[i], 12)).length : 0;
    // (nor one that sinks it into the chords, where another does not)
    const under = keys.filter(k => !studioOctave(hook, home, k, reg).over), clear = under.filter(k => !studioOctave(hook, home, k, reg).low), sung = clear.length ? clear : under, good = sung.some(k => missed(k) <= tops.length/4) ? sung.filter(k => missed(k) <= tops.length/4) : sung;
    const key = musicPick(rng, good.length ? good : keys);
    d.key = pinned.key ?? key;
    for (const part of ['drums', 'bass', 'chords', 'form'])
        Object.assign(d, parts[part](rng, d, false));
    d.palette = musicPick(rng, lib.palettes).name;
    Object.assign(d, studioShape(lib, rng, d));
    // (whether it pumps, studio-pump.js: the last draw of all, so it changes nothing else, and a new form or tune does not change it)
    lib.pump && (d.sPump = rng() < lib.pump.share ? 1 : 0);
    return Object.assign(d, { knobs: {}, vols: {}, euclid: {} });
}

// the rows the page shows, a part each: [name, [instruments], colour] (the arp is the page's counter)
const studioRows = [['kick', 'kick'], ['snare', 'snare'], ['hat', 'hat'], ['perc', 'perc'], ['bass', 'bass'], ['lead', 'lead'], ['chords', 'pad'], ['counter', 'counter']]
    .map(([name, colour], i) => [name, [i], `var(--${colour})`]).concat([['voice 2', [9], 'var(--counter)'], ['pad', [10], 'var(--pad)']]); // (the pad: only a song that pumps has one, studio-pump.js)

// a style, as generate.js and the pages use one (generate.js says what it holds). parts: those it has; rows: the parts the
// page shows; euclidRows: those a Euclid dial may set; lines: how many melodic lines may sound at once (generate.js musicVoiceCap)
function studioStyle(key, name, { parts: names = ['drums', 'bass', 'melody', 'chords', 'form'], rows = studioRows, euclidRows = ['kick', 'snare', 'hat', 'perc', 'bass'], lines } = {})
{
    const t = { key, voiceRev: 2 }, lib = studioLibrary[key], parts = studioParts(key);
    return {
        name, rows, euclidRows, palettes: lib.palettes,
        parts: Object.fromEntries(names.map(k => [k, parts[k]])),
        partInstruments: Object.fromEntries(Object.entries({ drums: [0, 1, 2, 3], bass: [4], melody: [5, 7, 9], chords: [6] }).filter(([k]) => names.includes(k))),
        voices: { core: [4, 5, 6], lines, finale: lib.finalArp ? 1 : 0 },
        settle: d => studioSettle(lib, d),
        freshen: (d, heard, rng) => studioFreshen(lib, d, heard, rng),
        draw: (pinned, rng) => studioDraw(t, pinned, rng, parts),
        build: (d, pinned) => studioBuild(t, d, pinned),
    };
}

// ---- the piano's pedal ----

// THE PEDAL (Pass 3): legato pedalling, aware of the melody. Down a step after each bar's
// chord is struck and up as the next is, so one chord's ring never blurs into the next; and
// where the melody steps (a second) from a note the pedal is still holding, up at the new
// note and down again a step later, so a scale in the melody never rings as a cluster
// (measured, Checkpoint 3: a pedal held through the bar left pedal-held seconds above middle C
// sounding 34% of the time). melody: fixed-pattern tuples [step, degree, length, vel, acc?].
// extra: steps of its own to lift at (a walking bass: each note clears the one before it)
function pianoPedals(bars, melody, scale, bar, extra = [])
{
    const n = scale.length, semis = deg => scale[(deg%n + n)%n] + 12*Math.floor(deg/n);
    const cuts = new Set(Array.from({ length: bars + 1 }, (_, b) => b*bar).concat(extra));
    // every right-hand note against every earlier one (a melody, and any chord tones under it)
    const line = melody.slice().sort((x, y) => x[0] - y[0]), pitch = ([, d, , , a = 0]) => semis(d) + a;
    for (let k = 1; k < line.length; ++k)
    {
        const s1 = line[k][0];
        for (let j = 0; j < k; ++j)
        {
            const [s0, , l0] = line[j], step = Math.abs(pitch(line[k]) - pitch(line[j]));
            // the earlier note's key is up, the pedal went down before it lifted, and no lift
            // since: it would ring a second against the new note
            const lastCut = Math.max(...[...cuts].filter(c => c <= s1));
            step > 0 && step <= 2 && s0 + l0 <= s1 && lastCut + 1 <= s0 + l0 && cuts.add(s1); // (<=: a key-off on the step the pedal goes down may land just after it, by the timing variation)
        }
    }
    const at = [...cuts].sort((x, y) => x - y), intervals = [];
    for (let i = 0; i + 1 < at.length; ++i)
        at[i] + 1 < at[i + 1] && intervals.push([at[i] + 1, at[i + 1]]);
    return intervals;
}

// ---- the song ----

const studioSlots = ['kick', 'snare', 'hat', 'perc', 'bass', 'lead', 'chords', 'arp', null, 'second'];

function studioInstruments(d, palette)
{
    return studioSlots.map((slot, i) =>
    {
        const s = slot && palette[slot];
        if (!s)
            return { type: 'none', vol: 0 };
        // (peak: the bass keeps the ring of its filter, which is part of its sound; the others have none unless the set says so)
        const { level, ...rest } = s, inst = { ...(i == 4 ? { peak: 1 } : {}), ...musicClone(rest), knobs: (d.knobs && d.knobs[i]) || s.knobs.slice(), voiceRev: d.voiceRev || 2 };
        (level ?? 1) != 1 && (inst.trim = level); // (each sound's own level, set by ear and meter)
        // (a closed hat cuts an open one's ring short, as on a real kit)
        inst.type == 'ahat' && (inst.chokeGroup = 1);
        return inst;
    });
}

function studioBuild(t, d, pinned)
{
    const lib = studioLibrary[t.key], L = studioResolve(lib, d), { loop, hook, pocket, bass, comp, arp, intro, breakdown, palette } = L;
    const B = 16, home = musicScales[loop.mode], scale = (studioSays(d.scale, loop.mode) ? musicScales[d.scale] : home).slice(), key = Number.isFinite(d.key) ? d.key : 0, reg = lib.registers;
    const instruments = studioInstruments(d, palette), has = i => instruments[i].type != 'none';

    // the loop's chords, a bar each, and their voicings: under the lead
    const homeChord = studioChord(loop.home || (loop.mode == 'major' ? lib.home.major : lib.home.minor), home);
    const progression = (list, tops) => { const chords = list.map(c => studioBar(c, home)); return { chords, voiced: studioVoiceBars([...chords, homeChord], key, reg.chords, tops) }; };
    const tops = studioTops(loop.top, home), main = progression(loop.chords, tops), away = loop.break ? progression(loop.break, studioTops(loop.breakTop, home)) : main;
    // (the last chorus may close on a chord of its own, which leads home where the loop's leads round)
    // (loops.chorus, with chorusTop: every chorus's own chords, in place of the loop's; the last one's too where it has no loops.last)
    const lifted = loop.chorus ? progression(loop.chorus, studioTops(loop.chorusTop, home)) : null, sung = loop.chorus || loop.chords;
    const twice = list => list.length ? [...Array(8).keys()].map(i => list[i%list.length]) : [], close = loop.last ? progression(loop.last, studioTops(loop.lastTop, home)) : loop.close ? progression([...twice(sung).slice(0, 7), loop.close], twice(lifted ? studioTops(loop.chorusTop, home) : tops).slice(0, 7)) : lifted || main;
    // (the section's own progression; past its end is the next section's first chord, which a push there sounds)
    // (registers.wide, the library's: a section's chords again, higher and further apart, where it asks for them, wide: true)
    const wider = (x, list, tops, where = reg.wide) => ({ chords: x.chords, voiced: studioVoiceBars([...x.chords, homeChord], key, where, list ? studioTops(tops, home) : []) });
    const wide = () => line == close && loop.last ? wider(line, loop.last, loop.lastTop) : line == away && loop.break ? wider(line, loop.break, loop.breakTop) : line == lifted ? wider(line, loop.chorus, loop.chorusTop) : wider(line, line == main && loop.chords, loop.top);
    // (climb: true, a section on the last chorus's chords: their top is loop.climbTop, a line that goes up to the end, in registers.high; a loop without one opens wide instead)
    const climbing = () => wider(line, loop.last, loop.climbTop, reg.high || reg.chords);
    let lifts = []; // (a keyboard's: where a section's left hand lifts the pedal)
    let line = main, lineBars = Infinity, after = [main.chords[0], main.voiced[0]];
    // (at: a place in bars; its half tells a bar's second chord from its first)
    const chordAt = at => at >= lineBars ? after[0] : studioHalf(line.chords[studioMod(Math.floor(at), line.chords.length)], at);
    const voicing = at => at >= lineBars ? after[1] : studioHalf(line.voiced[studioMod(Math.floor(at), line.chords.length)], at);
    const split = b => !!chordAt(b).then; // (a bar of two chords)

    // ---- registers: a lead's octave is one for the whole song, so what is written high sounds high
    const written = text => studioParse('line', text).notes.map(x => ({ step: x.at, len: x.len, vel: x.vel, pitch: key + home[x.degree - 1] + x.alter + 12*x.octave }));
    const chorusLine = hook.chorus ? written(hook.chorus) : [], { octave } = studioOctave(hook, home, key, reg);
    // a written line laid over bars from..to of a section
    const lead = (text, from, to, gain = 1) =>
    {
        const { bars } = studioParse('line', text), notes = written(text), list = [];
        // (entering late, it enters in its own bar: the line was written over the loop's chords from the section's start)
        for (let b = from - from%bars; b < to; b += bars)
            for (const x of notes)
                b*B + x.step >= from*B && b*B + x.step < to*B && list.push({ ...x, step: b*B + x.step, len: Math.min(x.len, to*B - b*B - x.step), vel: x.vel*gain, pitch: x.pitch + octave });
        return list;
    };
    // a bass or arp line over the chords: each root in the octave whose root is nearest the lane's middle
    // (own: a line that keeps its place in the loop, wherever in the section it comes in; or the bars of it already gone by)
    const overChords = (text, from, to, [lo, hi], gain = 1, over = null, own = false, leads = 0) =>
    {
        const { bars, notes, lifts: rests } = studioParse('line', text), list = [];
        // (an arp, over the chords, folds a whole bar at its ceiling, so its figure keeps its shape; a bass note by note)
        const whole = hi > 0;
        let before = null; // (the arp's bars before this one over the same chord)
        // (a walk's bar was written over the loop's chord in its own place)
        const wrote = b => main.chords[studioMod(studioMod(b, bars), main.chords.length)];
        for (let b = from; b < to; ++b)
        {
            const mine = list.length, two = !over && split(b);
            for (const at of rests)
                Math.floor(at/B) == studioMod(own === true ? b : b - from + (own || 0), bars) && lifts.push(b*B + at%B);
            // (and where that bar had one chord and this has two, the second gets its root, on the half)
            let turn = own === true && two && !wrote(b).then;
            for (let x of notes)
                if (Math.floor(x.at/B) == studioMod(own === true ? b : b - from + (own || 0), bars))
                {
                    turn && x.at%B >= B/2 && (x = { ...x, degree: 1, alter: 0, octave: 0 }, turn = false);
                    const c = over || chordAt(b + x.at%B/B), root = lo + studioMod(studioMod(c.root + key, 12) - lo, 12), stop = two && x.at%B < B/2 ? B/2 : B;
                    let pitch = root + studioOverChord(x.degree, c, home) + x.alter + 12*x.octave;
                    // (a held note keeps clear of the chords' floor, a third under them; a short one may leap; and one of a riff
                    // that would stand there is cut short, since an octave down by itself it breaks the riff's shape)
                    // (short: up to the octave of the lane's highest root)
                    const floor = hi < 0 ? Math.min(hi, reg.chords[0] - 5) : hi, top = Math.max(hi, lo + 23), brief = x.len <= 2 || !lib.tie && x.len <= 6 && pitch <= top && pitch > root;
                    while (!whole && pitch > (brief ? top : floor)) pitch -= 12;
                    // (bassClear, the library's: the octave of the root a half step over a voice of the chord, the low seventh of a major
                    // seventh chord, is the fifth in its place)
                    if (lib.bassClear && !whole && !over && pitch == root + 12 && voicing(b + x.at%B/B).includes(pitch - 1))
                        pitch = root + studioOverChord(5, c, home);
                    // (held to its bar: the next bar's chord is another)
                    list.push({ step: b*B + x.at%B, len: Math.min(!whole && pitch > floor ? Math.min(2, x.len) : x.len, stop - x.at%B), vel: x.vel*gain, pitch, ...(x.to ? { to: x.to } : {}) });
                    // (held over the half of a bar of two chords: the second's own note there)
                    if (x.at%B + x.len > stop && stop < B)
                    {
                        const then = chordAt(b + .5), on = lo + studioMod(studioMod(then.root + key, 12) - lo, 12) + studioOverChord(x.degree, then, home) + x.alter + 12*x.octave;
                        list.push({ step: b*B + stop, len: Math.min(x.at%B + x.len, B) - stop, vel: x.vel*gain*.92, pitch: !whole && on > (hi < 0 ? Math.min(hi, reg.chords[0] - 5) : hi) ? on - 12 : on });
                    }
                }
            // (a walk down from a low root, over a chord it was not written for, would leave the instrument: the bar an octave up)
            if (own === true && !over && chordAt(b).text != wrote(b).text && list.slice(mine).some(x => x.pitch < lo) && list.slice(mine).every(x => x.pitch + 12 <= hi))
                for (const x of list.slice(mine)) x.pitch += 12;
            if (whole && two)
            {
                const here = list.slice(mine), late = here.filter(x => x.step%B >= B/2), was = here.filter(x => x.step%B < B/2).pop();
                if (was && late.length)
                    {
                    const by = Math.round((was.pitch - late[0].pitch)/12)*12;
                    for (const x of late) x.pitch += by;
                }
            }
            if (whole)
            {
                const here = { text: chordAt(b).text, notes: list.slice(mine), down: 0 }, sink = (bar, k) => { for (const x of bar.notes) x.pitch -= 12*k; bar.down += k; };
                while (here.notes.some(x => x.pitch > hi)) sink(here, 1);
                // (where a figure folds in one bar and not in the next, both go down while the chord stays, if there is room)
                const stays = before && before.text == here.text && !two && !lib.tie && !lib.replies;
                if (stays && before.down != here.down)
                {
                    const [high, k] = before.down < here.down ? [before, here.down - before.down] : [here, before.down - here.down];
                    high.notes.every(x => x.pitch - 12*k >= -5) && sink(high, k);
                }
                before = stays && before.down == here.down ? { ...here, notes: before.notes.concat(here.notes) } : here;
            }
        }
        // (a walking bass leans on the next root of its loop. Over another chord than it was written for, or before another root,
        // its last step leads there again: a tone of its own chord a step away, a half step, a fifth; never a semitone from a
        // tone it does not have)
        // (basses.leads: 2 or 4, a riff's: every so many bars its last step leads there too, wherever the root moves)
        for (let b = from; (own === true || leads) && !over && b < to; ++b)
        {
            const [last, before] = list.filter(x => Math.floor(x.step/B) == b).reverse(), root = chordAt(b + 1).root;
            if (!before || last.step%B < 12 || leads && ((b + 1)%leads || root == chordAt(b).root))
                continue;
            const c = chordAt(last.step/B), tone = p => c.tones.includes(studioMod(p - key, 12)), was = last.pitch;
            if (!leads && c.text == studioHalf(wrote(b), last.step/B).text && root == wrote(b + 1).root)
                continue;
            const next = list.find(x => x.step == (b + 1)*B), on = next ? next.pitch : lo + studioMod(studioMod(root + key, 12) - lo, 12);
            const cost = p => { const by = Math.abs(p - on); return Math.abs(p - before.pitch)/4 + Math.abs(p - was)/8 + (p == before.pitch ? 3 : 0) + (tone(p) ? by == 1 || by == 2 ? 0 : by == 5 || by == 7 ? 3 : 9 : by == 1 && !tone(p - 1) && !tone(p + 1) && (next || !leads) ? 3 : 99); };
            // (a riff's half step from outside the chord is a passing note: short)
            last.pitch = [...Array(Math.max(hi, was) - lo + 1).keys()].map(k => lo + k).reduce((a, b) => cost(b) < cost(a) ? b : a);
            leads && !tone(last.pitch) && (last.len = Math.min(last.len, 2));
        }
        // (>2 >1: the scale's steps to the next bar's root, from the side they are written, or the other where that is off the
        // keyboard; in the octave the hand is in. A step beside an altered tone of the chord is that tone, and one
        // that rubs a tone of the chord is the chord's tone next to it, as is one before the bar's last eighth: the pedal lets nothing pass unheard, whatever the tune)
        for (let b = from; b < to; ++b)
        {
            const walk = list.filter(x => x.to && Math.floor(x.step/B) == b);
            if (!walk.length)
                continue;
            const before = list.filter(x => !x.to && Math.floor(x.step/B) == b && x.step < walk[0].step).pop(), then = list.filter(x => x.step == (b + 1)*B).map(x => x.pitch);
            const on = then.length ? Math.min(...then) : lo + studioMod(studioMod(chordAt(b + 1).root + key, 12) - lo, 12), c = chordAt(walk[0].step/B);
            const said = new Set; // (none twice: from the last one back)
            const step = (n, early) =>
            {
                const rubs = p => c.tones.some(t => [1, 11].includes(studioMod(p - key - t, 12)));
                const near = (p, early) => rubs(p) || early && !c.tones.includes(studioMod(p - key, 12)) || said.has(studioMod(p, 12)) ? [-1, 1, -2, 2, -3, 3, -4, 4, -5, 5].map(k => p + k).find(q => c.tones.includes(studioMod(q - key, 12)) && q != on && !rubs(q) && !said.has(studioMod(q, 12))) ?? NaN : p;
                const d = studioDegree(home, on - key)[0] + n, p = home[studioMod(d, 7)] + 12*Math.floor(d/7), pc = studioMod(p, 12);
                const odd = c.tones.includes(pc) ? undefined : c.tones.find(t => !home.includes(t) && [1, 11].includes(studioMod(t - pc, 12)));
                return near(key + p + (odd === undefined ? 0 : studioMod(odd - pc, 12) == 1 ? 1 : -1), early);
            };
            const turn = walk[0].to < 0 && step(walk[0].to) < lo - 2 ? -1 : 1, up = before && before.pitch - step(turn*walk[0].to) > 9 && walk.every(x => step(turn*x.to) + 12 <= hi) ? 12 : 0;
            for (const x of walk.reverse()) x.pitch = step(turn*x.to, x.step%B < B - 2) + up, said.add(studioMod(x.pitch, 12));
        }
        // (what is still under the lowest string is played an octave up: down there a run is a rumble)
        for (const x of list) if (x.pitch < lo - 3) x.pitch += 12;
        // (one with no clean tone near it is a rest)
        return list.filter(x => !Number.isNaN(x.pitch));
    };
    const comping = (text, from, to, gain = 1) =>
    {
        const { bars, hits } = studioParse('comp', text), list = [], most = Math.max(1, ...hits.map(h => h.voice || 0));
        // (a broken pattern written for four voices, over a chord of three: up and back down, no voice twice running)
        const voice = (h, n) => most < n || n < 2 ? Math.min(h.voice, n - 1) : (v => v < n ? v : 2*n - 2 - v)(h.voice%(2*n - 2));
        for (let b = from; b < to; b += bars)
            for (const h of hits)
            {
                const step = b*B + h.at, bar = Math.floor(step/B) + (h.push ? 1 : 0);
                if (step >= to*B)
                    continue;
                const strike = (v, at, len, vel, push = h.push) =>
                {
                    for (const [k, pitch] of v.entries())
                        (h.voice === null || voice(h, v.length) == k) && list.push({ step: at, len, vel: vel*gain*(k ? 1 : .94), pitch, push, soft: h.vel < .8 });
                };
                // (a hit held over the half of a bar of two chords moves to the second there)
                const len = Math.min(h.len, to*B - step), half = bar*B + B/2;
                if (split(bar) && step < half && step + len > half)
                    strike(voicing(bar), step, half - step, h.vel), strike(voicing(bar + .5), half, step + len - half, h.vel*.85, false);
                else
                    strike(voicing(h.push ? bar : step/B), step, len, h.vel);
            }
        // (a note struck again ends there: a broken chord's voice under the next whole one)
        for (const x of list)
            for (const y of list)
                y.pitch == x.pitch && y.step > x.step && y.step < x.step + x.len && (x.len = y.step - x.step);
        return list;
    };
    const drums = (row, text, from, to, gain = 1) =>
    {
        const set = blockEuclidSetting((d.euclid || {})[row]), list = [];
        if (set)
        {
            // (the person's Euclid dial instead of the pocket's line)
            const hits = blockOnsets(blockEuclid(...set)).map(i => Math.floor(i*B/set[1])).filter((s, i, a) => a.indexOf(s) == i);
            for (let b = from; b < to; ++b)
                for (const s of hits)
                    list.push({ step: b*B + s, vel: (s%4 ? .7 : .9)*gain });
            return list;
        }
        if (!text)
            return list;
        const { bars, notes } = studioParse('drums', text);
        for (let b = from; b < to; b += bars)
            for (const [at, vel] of notes)
                b*B + at < to*B && list.push({ step: b*B + at, vel: vel*gain });
        return list;
    };
    // the bass under its own Euclid dial: the dial's hits, on the tones the line it was drawn with has got to (so another bass is another one there too)
    const held = lib.tie ? '1 - - - - - - - - - - - - - - -' : '1 - - - - - - - - - - - - - . .'; // (a style of held notes rings on to the next bar)
    // (a bass that holds or strikes the ones: the dial's pattern all the same, where a person has set one)
    const drone = (text, from, to, gain) => blockEuclidSetting((d.euclid || {}).bass) ? bassLine(text, from, to, gain) : overChords(text, from, to, reg.bass, gain);
    const bassLine = (text, from, to, gain = 1, over = null) =>
    {
        const set = blockEuclidSetting((d.euclid || {}).bass), line = overChords(text, from, to, reg.bass, gain, over, bass.walk ? true : lib.inPlace ? from : false, !bass.walk && bass.leads || 0);
        if (!set)
            return line;
        return drums('bass', null, from, to, gain).map((x, i, all) =>
        {
            // (the chord's root, until the line has struck another note of it: a step on the way to the next chord is no place to stay)
            const c = chordAt(x.step/B), start = x.step - x.step%(split(Math.floor(x.step/B)) ? B/2 : B), root = reg.bass[0] + studioMod(studioMod(c.root + key, 12) - reg.bass[0], 12);
            const near = line.filter(y => y.step >= start && y.step <= x.step && c.tones.slice(0, 4).includes(studioMod(y.pitch - key, 12))).pop();
            // (none that would be held among the chords' lowest notes: an octave down)
            const pitch = !near ? root : near.pitch > Math.min(reg.bass[1], reg.chords[0] - 5) ? near.pitch - 12 : near.pitch;
            return { ...x, len: Math.min(4, (all[i + 1] ? all[i + 1].step : to*B) - x.step), pitch: pitch < reg.bass[0] - 3 ? root : pitch };
        });
    };

    // (inPlace, the library's: a part that comes in partway joins its line at the bar the section has got to, not at its first)
    const inPlace = (from, play) => lib.inPlace ? play(0).filter(x => x.step >= from*B) : play(from);

    // ---- patterns
    const patterns = [], index = new Map;
    const add = (inst, bars, notes, fixed, more = {}) =>
    {
        const pattern = fixed ? { inst, bars, notes, fixed: true, ...more } : { inst, bars, notes }, k = JSON.stringify(pattern);
        index.has(k) || (index.set(k, patterns.length), patterns.push(pattern));
        return index.get(k);
    };
    const round = v => Math.round(Math.min(1, v)*100)/100;
    // a section's notes of one part into patterns of up to 8 bars (a note may ring over the seam)
    const place = (list, inst, notes, bars) =>
    {
        if (!has(inst))
            return;
        for (let from = 0; from < bars; from += 8)
        {
            const size = Math.min(8, bars - from), here = notes.filter(x => x.step >= from*B && x.step < (from + size)*B).sort((a, b) => a.step - b.step || a.pitch - b.pitch);
            if (!here.length)
                continue;
            const tuples = here.map(x =>
            {
                if (inst < 4)
                    return [x.step - from*B, x.pop || 0, 1, round(x.vel)];
                const [degree, acc] = studioDegree(scale, x.pitch - key);
                return acc ? [x.step - from*B, degree, x.len, round(x.vel), acc] : [x.step - from*B, degree, x.len, round(x.vel)];
            });
            list.push([add(inst, size, tuples, inst > 3), from, from + size]);
        }
    };

    // ONE KEYBOARD (hands: a solo piano, every slot a part of two hands): no key is struck twice at once, nor by the
    // accompaniment while the tune holds it, and one pedal is under it all, down after each chord and up at the next
    // (pianoPedals: up, too, where the tune steps, so no two neighbours ring on together)
    const hands = lib.hands, keyboard = (parts, bars, turns) =>
    {
        const all = ['lead', ...(hands.reach ? ['bass', 'second', 'arp'] : ['second', 'arp', 'bass']), 'chords']; // (a key both hands want is the left hand's: another tune and its second voice move the chords, never the bass)
        all.forEach((slot, i) => parts[slot] = parts[slot].filter((x, n, list) => !all.slice(0, i).some(o => parts[o].some(y => y.pitch == x.pitch && (y.step == x.step || slot != 'second' && y.step < x.step && y.step + y.len > x.step))) &&
            !list.some((y, m) => m < n && y.pitch == x.pitch && y.step == x.step)));
        return (list, slot = studioSlots.findIndex((s, i) => i > 3 && s && has(i) && parts[s].length)) =>
        {
            for (let from = 0; slot > 0 && from < bars; from += 4)
            {
                // (a note held over from the four bars before counts here from their first step: the pedal must not catch it as its key comes up)
                const size = Math.min(4, bars - from), here = x => x.step + x.len > from*B && x.step < (from + size)*B;
                const line = [...parts.lead, ...parts.second].filter(here).map(x => { const [degree, acc] = studioDegree(scale, x.pitch - key), late = Math.max(0, from*B - x.step); return [x.step + late - from*B, degree, x.len - late, x.vel, acc]; });
                const pedals = pianoPedals(size, line, scale, B, turns.filter(s => s > from*B && s < (from + size)*B).map(s => s - from*B));
                pedals.length && list.push([add(slot, size, [], true, { pedals }), from, from + size]);
            }
        };
    };
    const rubato = hands && hands.rubato ? Math.round(musicRange(musicSeeded(d.variationSeed + 2), hands.rubato[0], hands.rubato[1])*1000)/1000 : 0;

    // ---- the form: whole, or cut to what the slowest tempo has room for (songMaxSeconds, the ending counted)
    // (a last chorus of 16 is two of 8: the chorus again, then its lift)
    // (stage: the first of the two, a step up from the chorus before it where the last still has chords and a bass of its own)
    const form = L.form.sections.flatMap(([kind, bars, own], i, all) => own ? [{ kind, bars, own }] : kind == 'final' && bars > 8 ? [{ kind: 'chorus', bars: bars - 8, stage: true }, { kind, bars: 8 }] :
        kind == 'final' && all[i + 1] && all[i + 1][0] == 'final' ? [{ kind: 'chorus', bars, stage: true }] : [{ kind, bars }]);
    const seconds = () => (form.reduce((s, f) => s + f.bars, 0) + 4)*4*60/d.bpm;
    while (seconds() > songMaxSeconds - 5 && form.some((f, i) => i && f.bars > 4 && f.kind != 'break'))
    {
        const long = form.reduce((a, b) => b.bars > a.bars ? b : a);
        long.bars -= 4;
    }

    // (a run-out, sEnd: the tune's opening, two bars of it, the chords it stands on and then home: the last chorus leads into it)
    // (at a slow tempo a run-out holds its last chord one bar and the beat goes on for one; and a song near two minutes and twenty
    // has no room for a run-out: it ends held)
    const slow = d.bpm < 90, full = slow && !lib.fade && (form.reduce((n, x) => n + x.bars, 0) + 3)*4*60/d.bpm > 140;
    const how = studioEndings(lib).includes(d.sEnd) && !(full && d.sEnd == 'run') ? d.sEnd : lib.fade && d.sEnd != 'run' ? 'fade' : 'hold', said = how == 'run' ? 2 : 0, opening = hook.strategy != 'groove' && hook.chorus ? lead(hook.chorus, 0, studioParse('line', hook.chorus).bars, .8) : [];
    // (the same bars whatever the tune: a reroll of the melody leaves the bass as it is)
    const rest = main.voiced[main.chords.length], ends = lifted || main, run = said ? { chords: [...ends.chords.slice(0, 2), homeChord, homeChord], voiced: [...ends.voiced.slice(0, 2), rest, rest] } : null; // (the chorus's own chords, where it has them: the words are the chorus's)

    const peak = k => k == 'chorus' || k == 'drop' || k == 'final', peakName = lib.peakName || 'chorus';
    const trace = [], chordEvents = bars => [...Array(bars).keys()].flatMap(b =>
    {
        // (a push sounds the next chord before its bar: its tones are the bar's too)
        const c = chordAt(b), next = chordAt(b + 1);
        const event = (at, len, c, tones) => ({ at, len, chord: { root: studioMod(c.root, 12), tones: [...new Set(tones)], quality: c.quality, bass: studioMod(c.root, 12) } });
        return c.then ? [event(b*B, B/2, c, c.tones), event(b*B + B/2, B/2, c.then, [...c.then.tones, ...next.tones])] : [event(b*B, B, c, [...c.tones, ...next.tones])];
    });
    const dust = musicSeeded(d.variationSeed + 1), crackle = [...Array(2*B)].map(() => ({ pop: Math.floor(dust()*8), vel: .45 + .45*dust() }));
    // (a layer that moves on halfway through a section)
    const seams = new Set; // (those the song has had)
    const rising = (play, one, two, bars) => [...play(one, 0, bars >> 1), ...inPlace(bars >> 1, x => play(two, x, bars))];
    let verses = 0, builds = 0, peaks = 0, pulls = 0, gone = 0, sang = null; // (gone: the song's bars before this section; sang: the tune's last note so far)
    // (the chords a section stands on: a break has its own; one that names its parts may say 'over': 'close' is the last chorus's own last four bars)
    // (loops.verse2 and verse2Top: a later verse's own chords or voicing under the same tune)
    const verseAt = x => x.kind == 'verse' || x.own && !x.own.over && (x.own.play || 'verse') == 'verse' && x.own.with.split(' ').includes('lead');
    // (an intro that says the verse, lead: 'verse', has had the first one's words: the verse after it is a later one, words and chords)
    const told = form[0].kind == 'intro' && hook[intro.lead] && intro.enter.lead < form[0].bars, firstVerse = told ? -1 : form.findIndex(verseAt);
    const other = loop.verse2 || loop.verse2Top ? progression(loop.verse2 || loop.chords, studioTops(loop.verse2Top || (loop.verse2 ? '' : loop.top), home)) : null;
    const singsChorus = x => x.own ? !x.own.over && x.own.play == 'chorus' && x.own.with.split(' ').includes('lead') : x.kind == 'chorus' || x.kind == 'drop' || x.kind == 'final' && x.bars != 8 && !loop.last || x.kind == 'intro' && intro.enter.lead !== undefined && !hook[intro.lead];
    // (hooks.farewell stands on the loop's second root, a step from home: an eight-bar goodbye comes back to that root for its last two bars)
    // (callBack, a style whose later verse says nothing in its fifth and sixth bars: there it calls once more, in the words the first verse has over those same chords)
    const called = hook =>
    {
        const rows = x => (x || '').split('|').map(y => y.trim()), a = rows(hook.verse), b = rows(hook.verse2), says = x => /[1-7]/.test(x);
        if (!lib.callBack || loop.verse2 || a.length != 8 || b.length != 8 || says(b[4]) || says(b[5]) || !says(a[4]) || a[4][0] == '-')
            return hook.verse2;
        return [...b.slice(0, 4), a[4], a[5], ...(b[6][0] == '-' ? [b[6].replace(/^(- ?)+/, x => x.replace(/-/g, '.')), b[7]] : b.slice(6))].join(' | ');
    };
    const parting = x => x.own && x.own.tune == 'farewell' && x.bars == 8 && loop.chords.length == 8, bow = [0, 1, 2, 3, 4, 5, 2, 3], bowTops = studioTops(loop.verse2Top || (loop.verse2 ? '' : loop.top), home);
    const goodbye = form.some(parting) ? progression(bow.map(i => (loop.verse2 || loop.chords)[i]), bowTops.length ? bow.map(i => bowTops[i]) : bowTops) : null;
    const under = x => !x ? null : parting(x) ? goodbye : lifted && singsChorus(x) ? lifted : other && verseAt(x) && form.indexOf(x) > firstVerse ? other : x.own && x.own.over ? { break: away, last: close, close: { chords: close.chords.slice(-4), voiced: close.voiced.slice(-5) } }[x.own.over] || main : x.kind == 'break' && !breakdown.home ? away : null;
    const sections = form.map(({ kind, bars, own, stage }, i) =>
    {
        const bare = d.sBare === 0 ? 0 : lib.finalBare, list = [], next = form[i + 1], last = form[i - 1], before = next && peak(next.kind) && (!peak(kind) || next.kind == 'final' && !bare), first = kind == 'verse' && !verses, final = kind == 'final';
        const parts = { kick: [], snare: [], hat: [], perc: [], bass: [], lead: [], chords: [], arp: [], second: [] }, P = pocket;
        const beat = (variant, from, to, rows = ['kick', 'snare', 'hat', 'perc']) => rows.forEach(r => parts[r].push(...inPlace(from, x => drums(r, (P[variant] || P.verse)[r], x, to))));
        const drumsAgain = (has = () => true) => Object.keys(P.again || {}).forEach(r => has(r) && !blockEuclidSetting((d.euclid || {})[r]) && (parts[r] = drums(r, P.again[r], 0, bars)));
        // (mid, a pocket's: rows of its own for every chorus between the first and the last, whatever its lift says)
        const middle = (has = () => true) => Object.keys(P.mid || {}).forEach(r => has(r) && (parts[r] = drums(r, P.mid[r], 0, bars)));
        // (a short build is the end of the climb, not its beginning)
        const climb = () => ['kick', 'snare', 'hat', 'perc'].forEach(r =>
        {
            const text = P.build[r], long = text && !blockEuclidSetting((d.euclid || {})[r]) ? studioParse('drums', text).bars : 0, skip = Math.max(0, long - bars);
            parts[r].push(...(skip ? drums(r, text, 0, long).filter(x => x.step >= skip*B).map(x => ({ ...x, step: x.step - skip*B })) : drums(r, text, 0, bars)));
        });
        lifts = [];
        line = under(form[i]) || (final && bars == 8 ? close : main), lineBars = bars, gone = form.slice(0, i).reduce((n, x) => n + x.bars, 0);
        own && own.wide && reg.wide && (line = wide());
        own && own.climb && line == close && loop.last && (line = loop.climbTop ? climbing() : reg.wide ? wide() : line);
        after = !next ? run ? [run.chords[0], run.voiced[0]] : [homeChord, line.voiced[line.chords.length]] : (l => [l.chords[0], l.voiced[0]])(under(next) || (hands && hands.reach && next.kind == 'final' && next.bars == 8 ? close : main));
        // (a cutoff of .8 is near 6 kHz, over nearly all a chord has in it: what is written here for the chords is taken over twice as far
        // from open, so that a verse is warmer than its chorus to the ear too; but never under .5, some 1.1 kHz, where nothing was written lower)
        const auto = [], deep = own ? 1.5 : 2.4, closed = (inst, v) => inst == 6 && v < 1 && !lib.openChords ? Math.min(v, Math.max(.5/(instruments[6].cutoff ?? 1), 1 - (1 - v)*deep)) : v;
        // (a tune part whose own filter is already low, a soft one, is closed as far as an open one would be, not by a share of the little it has)
        const share = (inst, v) => { const own = instruments[inst].cutoff ?? 1; return [5, 7, 9].includes(inst) && own < .75 ? Math.min(v, own) : closed(inst, v)*own; };
        const open = (inst, points) => has(inst) && !hands && auto.push({ inst, param: 'cutoff', points: points.map(([b, v]) => [b, Math.round(share(inst, v)*1000)/1000]) });
        // (struck chords as the second voice hears them: ringing a beat past their end, or to the end of their bar)
        const ringing = () => studioRings.includes(instruments[6].type) ? parts.chords.map(v => ({ ...v, len: Math.max(v.len, Math.min(v.len + 4, (Math.floor((v.step + v.len - 1)/16) + 1)*16 - v.step)) })) : parts.chords;
        // the tune's echo swells over a section's last bar and falls back
        const throws = bars => has(5) && (instruments[5].echo || 0) >= .1 && parts.lead.some(x => x.step >= (bars - 2)*B) &&
            auto.push({ inst: 5, param: 'echo', points: [[0, 1], [bars - 1.5, 1], [bars - .5, 1.5], [bars, 1]] });
        // (gaps, an arp's: short words, each in its own place of the bar. Where the tune sings (busy), has spoken, and leaves one of those
        // places free, a sixteenth either side, that word is said; never next to another bar of the arp)
        const spoken = new Map, words = (from, to, gain, busy) =>
        {
            const start = Math.min(...parts.lead.map(x => x.step));
            for (let b = from; arp.gaps && hook.strategy != 'groove' && b < to; ++b)
            {
                if (!busy(b) || parts.arp.some(x => Math.abs(Math.floor(x.step/B) - b) < 2))
                    continue;
                const word = arp.gaps.map(text => overChords(text, 0, to, reg.arp, gain).filter(x => Math.floor(x.step/B) == b)).find(w =>
                    w.length && w[0].step > start && !parts.lead.some(x => x.step <= w[w.length - 1].step + w[w.length - 1].len && x.step + x.len >= w[0].step));
                word && (parts.arp.push(...word), spoken.set(b, word.length));
            }
        };
        // (verse2, an arp's: its thin words in every verse after the first)
        let thinly = arp.thin;
        // the arp, bar by bar: it runs where the lead rests (or says no more than `under` notes) and thins where it sings
        const steady = mark =>
        {
            if (blockEuclidSetting((d.euclid || {}).kick))
                return;
            const states = Math.min(bars*B, ...[...parts.kick, ...parts.snare].map(x => x.step)), until = Math.floor(states/B)*B;
            const four = P.verse.kick && drums('kick', P.verse.kick, 0, 1).some(x => x.step == 4);
            for (let step = 0; mark && step < until; step += four ? 4 : 8)
                parts.kick.push({ step, vel: .6 });
            // (countIn, a style of machine drums: a broken kick alone says one, and nothing after it. Until the snare comes to set it against, a soft one says three)
            const snare = Math.min(bars*B, ...parts.snare.map(x => x.step));
            for (let from = 0; lib.countIn && from < Math.floor(snare/B)*B; from += B)
            {
                const own = parts.kick.map(x => x.step - from).filter(x => x >= 0 && x < B);
                own.length && !own.some(x => x > 6 && x < 10 || x == 4 || x == 12) && parts.kick.push({ step: from + 8, vel: .6 });
            }
        };
        const arpeggio = (from, to, gain = 1, under = 0, thin = false) =>
        {
            // (a library of replies: the arp's figure answers in any bar where the tune leaves its whole span free, from the
            // bar after the tune has first spoken (where it waits, enter, it was heard before); it grows into its lift from the second chorus,
            // or, where it has an `again`, says that in the second and grows from the third)
            if (lib.replies && !thin)
            {
                const text = peaks == 1 && arp.again || peaks && arp.lift || arp.full, spoke = hook.strategy != 'groove' && parts.lead.length && !((own || {}).enter || {}).lead ? Math.floor(Math.min(...parts.lead.map(x => x.step))/B) : -1, all = overChords(text, from, to, reg.arp, gain);
                // (one keyboard: where the bar's word has no room, the arp's short one, a beat long, never straight after another; and a hand
                // that would speak in a quarter of the bars or fewer, a stray word, keeps still; the last bar before a chorus is the lead-in's)
                // (run: one longer figure, in the fourth bar of a section after the first chorus)
                const long = hands && arp.run && peaks ? overChords(arp.run, from, to, reg.arp, gain) : [];
                const brief = hands && arp.short ? overChords(arp.short, from, to, reg.arp, gain) : [], said = [];
                for (let b = Math.max(from, spoke + 1), quick = false; b < (hands && before && parts.lead.length ? Math.min(to, bars - 1) : to); ++b)
                {
                    const free = list => { const word = list.filter(x => Math.floor(x.step/B) == b), start = Math.min(...word.map(x => x.step)), end = Math.max(...word.map(x => x.step + x.len)); return word.length && !parts.lead.some(x => x.step < end && x.step + x.len > start && !(hands && hands.under && x.step + hands.under <= start && x.step + x.len >= Math.min(end, (b + 1)*B - 4))) && word; };
                    const word = b%8 == 3 && free(long) || free(all) || !quick && free(brief) || [];
                    quick = word.length > 0;
                    word.length && said.push(word);
                }
                hands && said.length <= (to - from)/4 || parts.arp.push(...said.flat());
                words(from, to, gain, b => parts.lead.some(x => x.step < (b + 1)*B && x.step + x.len > b*B));
                return;
            }
            const said = {};
            for (const x of parts.lead) said[Math.floor(x.step/B)] = (said[Math.floor(x.step/B)] || 0) + 1;
            // (a note rung over from the bar before holds it back only while it lasts)
            const busy = b => !!(thin || (under ? (said[b] || 0) > under : said[b])), over = v => !thin && !under && parts.lead.some(x => x.step <= v.step && x.step + x.len > v.step);
            // (a figure written for this section, own.variant, starts with it)
            const mine = own && own.variant && arp[own.variant];
            for (const [text, want] of [[mine || peaks && arp.lift || arp.full, false], [thinly, true]])
                text && parts.arp.push(...overChords(text, from, to, reg.arp, gain, null, lib.arpRuns && !(mine && !want) ? gone + from : false).filter(x => busy(Math.floor(x.step/B)) == want && (want || !over(x))));
            thin || words(from, to, gain, busy);
        };
        if (own)
        {
            // A SECTION THAT NAMES ITS PARTS (with: who plays; play: the verse's lines, the chorus's or the lift's; filter: { slot:
            // [from, to] } of the slot's own cutoff): a form made by adding and taking away. A drop that comes again has the
            // second drop's hats and chords, and the tune's second ending
            const who = new Set(own.with.split(' ')), play = own.play || 'verse', again = play == 'chorus' && peak(kind) && peaks > 0, of = layer => play == 'lift' && layer.lift || (play == 'verse' ? verses && layer.verse2 || layer.verse : layer.chorus);
            // (variant: a name; the pocket's rows, the bass line, the chord rhythm and the arp's figure written under it are this section's own)
            const mine = layer => own.variant && layer[own.variant];
            for (const r of ['kick', 'snare', 'hat', 'perc'])
                who.has(r) && (mine(P) && P[own.variant][r] ? parts[r].push(...drums(r, P[own.variant][r], 0, bars)) : (play == 'lift' || again && r == 'hat') && P.lift && P.lift[r] ? parts[r].push(...drums(r, P.lift[r], 0, bars)) : beat(play == 'verse' ? verses && P.verse2 ? 'verse2' : 'verse' : 'chorus', 0, bars, [r]));
            again && drumsAgain(r => who.has(r) && !(mine(P) || {})[r]);
            again && middle(r => who.has(r) && !(mine(P) || {})[r]);
            // (left, right: the two hands' own lines here, written out)
            who.has('bass') && parts.bass.push(...(own.left ? bassLine(own.left, 0, bars) : own.bass == 'hold' ? drone(held, 0, bars, .85) : mine(bass) ? bassLine(mine(bass), 0, bars) : again && peaks > 1 && bars >= 8 && bass.again && bass.lift ? rising(bassLine, bass.chorus, bass.lift, bars) : bassLine(again && bass.again || of(bass), 0, bars)));
            who.has('chords') && parts.chords.push(...(own.right ? comping(own.right, 0, bars) : mine(comp) && own.chords != 'hold' ? comping(mine(comp), 0, bars) : again && peaks > 1 && bars >= 8 && comp.last && own.chords != 'hold' ? rising(comping, comp.lift || comp.chorus, comp.last, bars) :
                comping(own.chords == 'hold' ? comp.break : play == 'lift' && comp.last || again && comp.lift || of(comp), 0, bars)));
            // (an opening that said the verse, and a verse of the later words after it: the next one has the first's)
            const tune = play == 'verse' ? firstVerse < 0 && verses > 1 && hook.verse || verses && called(hook) || hook.verse || hook.chorus : hook.chorus, end = own.tune ? hook[own.tune] : play == 'lift' ? hook.last : again ? hook.again : null, tail = end ? Math.min(bars, studioParse('line', end).bars) : 0;
            if (who.has('lead') && tune)
            {
                // (eight bars of a riff of four or two: from the middle on it says what the hook's later verse says)
                const onward = play == 'verse' && !verses && !tail && bars >= 8 && tune == hook.verse && hook.verse2 && hook.verse2 != tune && studioParse('line', tune).bars <= 4 ? bars >> 1 : bars - tail;
                parts.lead.push(...lead(tune, 0, onward));
                onward < bars - tail && parts.lead.push(...lead(hook.verse2, onward, bars));
                tail && parts.lead.push(...lead(end, 0, tail).map(x => ({ ...x, step: x.step + (bars - tail)*B })));
                // (a tune that waits, enter: what answers it speaks up meanwhile)
                const waits = (own.enter || {}).lead;
                waits && (parts.lead = parts.lead.filter(x => x.step >= (waits < bars ? waits : bars >> 1)*B));
            }
            // (where there is no tune, the arp is the band's hook: it takes the lead's place, and the second voice's)
            const alone = hook.strategy == 'groove' && !who.has('arp') && (who.has('lead') || who.has('second'));
            // (duet: a section that has a written second voice for later may still ask for a plain one under its tune)
            // (says: a line of the hook written for the second voice, such as the answers in a tune's gaps)
            const says = who.has('second') && !alone && hook.strategy != 'groove' && own.says && hook[own.says];
            const later = hook.second && !says && !own.duet && hook.strategy != 'groove' && !studioHolds.includes(instruments[9].type) && play != 'lift' && who.has('second');
            (who.has('arp') || alone || later) && arpeggio(0, bars, 1, own.arpUnder ?? lib.arpUnder ?? 0), who.has('thin') && !alone && arpeggio(0, bars, .9, 0, true);
            // (secondHeld, the library's: its written second voices are all long notes, which strings can sing too)
            if (says)
                parts.second.push(...lead(says, 0, bars, .75));
            else if (who.has('second') && play == 'lift' && hook.second && (lib.secondHeld || !studioHolds.includes(instruments[9].type)))
                parts.second.push(...lead(hook.second, 0, bars, .8));
            else who.has('second') && !alone && !later && parts.second.push(...studioSecond(parts.lead, chordAt, key, ringing(), reg.second || [-2, 14], studioRings.includes(instruments[5].type), studioHolds.includes(instruments[9].type) || !parts.lead.length ? bars : 0, studioRings.includes(instruments[9].type) ? 4 : 0));
            // (enter: { part: bar }: it comes in there, inside the section)
            // (a section cut short for a slow tempo: by its half; an arp that leads the song waits for nobody)
            for (const [r, bar] of Object.entries(own.enter || {}).filter(([r]) => r != 'arp' || hook.strategy != 'groove'))
                parts[r] = parts[r].filter(x => x.step >= (bar < bars ? bar : bars >> 1)*B);
            // (exit: { part: bar }: it leaves there, a held note let go at the bar line)
            for (const [r, bar] of Object.entries(own.exit || {}))
                parts[r] = parts[r].filter(x => x.step < bar*B).map(x => x.step + x.len > bar*B ? { ...x, len: bar*B - x.step } : x);
            for (const [slot, [from, to]] of Object.entries(own.filter || {}))
                open(studioSlots.indexOf(slot), [[0, from], [bars, to]]);
            kind == 'intro' && steady(own.mark);
            play == 'verse' ? who.has('lead') && ++verses : peak(kind) && ++peaks;
        }
        else if (kind == 'intro')
        {
            const e = intro.enter, at = r => e[r] !== undefined && e[r] < bars ? e[r] : null, use = intro.drums || 'intro';
            for (const r of ['kick', 'snare', 'hat', 'perc'])
                at(r) !== null && beat(use, at(r), bars, [r]);
            // (a count of two bars in a longer opening: its first bar, then the beat, and its second bar, the pickup, once, at the end)
            if (use == 'count' && bars > 2)
                for (const r of ['kick', 'snare', 'hat', 'perc'])
                {
                    if (at(r) !== 0) continue;
                    const said = parts[r], bar = b => said.filter(x => Math.floor(x.step/B) == b);
                    parts[r] = [], beat('verse', 0, bars, [r]);
                    const plain = parts[r].filter(x => x.step >= B && x.step < (bars - 1)*B);
                    parts[r] = [...bar(0), ...plain, ...bar(1).map(x => ({ ...x, step: x.step + (bars - 2)*B }))];
                }
            at('bass') !== null && parts.bass.push(...(intro.bass == 'hold' ? drone(held, at('bass'), bars, .9) : bassLine(intro.bass == 'chorus' ? bass.chorus : bass.verse, at('bass'), bars)));
            at('chords') !== null && parts.chords.push(...inPlace(at('chords'), x => comping(intro.chords == 'hold' ? comp.break : intro.chords == 'chorus' ? comp.chorus : comp.verse, x, bars)));
            // (lead: the line of the hook it says, in place of the chorus; the first verse after it says the next)
            const said = hook[intro.lead] || hook.chorus;
            at('lead') !== null && hook.chorus && parts.lead.push(...lead(said, at('lead'), bars, .8)), at('lead') !== null && hook[intro.lead] && ++verses;
            at('arp') !== null && arpeggio(at('arp'), bars);
            for (const slot of intro.open || [])
                open(studioSlots.indexOf(slot), [[0, intro.from ?? .4], [bars, 1]]);
            // (THE BEAT IS THERE FROM THE FIRST BAR, overnight 22, intros.mark: until the kick or the snare states it, parts that play mostly between the beats
            // leave nothing to hear them against, and the kick then seems to come in late. A soft kick marks one and three there, or all four where the groove
            // does. A matter of the opening alone: another bass, chords or tune leaves the drums as they are)
            steady(intro.mark);
        }
        else if (kind == 'verse')
        {
            // (a first verse lets the groove speak before the voice comes in)
            // (not where a chorus has sung already: silence there is only a hole)
            const opening = first && !peaks, enter = opening && bars >= 8 && hook.strategy != 'groove' && !lib.verseSoon && !(intro.soon && last && last.kind == 'intro') ? 4 : 0;
            // (a later verse is never the first again: the chorus's hats, its bass from halfway, and the voice from its first bar)
            // (verse2 of a pocket, a bass, a chord rhythm: a later verse's own)
            const second = layer => !first && layer.verse2;
            beat(second(P) ? 'verse2' : 'verse', 0, bars, first || second(P) ? undefined : ['kick', 'snare', 'perc']);
            first || second(P) || beat('chorus', 0, bars, P.verse.perc ? ['hat'] : ['hat', 'perc']);
            const early = first && !peaks, turn = early ? bars : bars >> 1;
            // (after an opening chorus it starts bare, and its hats open halfway)
            first && !early && !(d.euclid || {}).hat && (parts.hat = parts.hat.filter(x => x.step < turn*B), beat('chorus', turn, bars, ['hat']));
            // (a loop that says so waits over its home note until the voice comes in)
            const wait = opening && loop.pedal ? Math.min(4, bars >> 1) : 0;
            // (a style may play its verses softer than its choruses)
            const soft = lib.verseSoft ?? 1;
            parts.bass.push(...bassLine(bass.verse, 0, wait, soft, homeChord), ...bassLine(second(bass) || bass.verse, wait, turn, soft), ...bassLine(bass.chorus, turn, bars, soft));
            parts.chords.push(...comping(second(comp) || comp.verse, 0, bars, .94*soft));
            // (the song's first verse sings the verse's own line, after a chorus too: two verses are never the same words twice)
            // (where the first sings verse2 already, a later one has verse3)
            const verse = verses && hook.verse3 || (verses || lib.verseLate) && hook.verse2 || hook.verse;
            // (four bars of words over eight: the second time they end as the hook's other verse does, or say all of it, where the ends are the same)
            const turned = (text, other) =>
            {
                const rows = x => x.split('|').map(y => y.trim()), a = rows(text), o = other ? rows(other) : [];
                // (a verse of four bars only, whose words stop after two: its third and fourth are the other verse's, written over the same chords)
                if (bars - enter == 4 && a.length >= 4 && o.length >= 4 && [a[2], a[3]].every(x => !/[1-7]/.test(x)))
                {
                    const rings = a[2].split(' ').findIndex(x => x != '-'), third = o[2].split(' ');
                    if (rings >= 0 && !third.slice(0, rings).some(x => /[1-7]/.test(x)) && (rings || third[0] != '-'))
                        return [a[0], a[1], third.map((x, i) => i < rings ? '-' : x).join(' '), o[3]].join(' | ');
                }
                if (a.length != 4 || o.length < 4 || bars - enter < 8 || text == other)
                    return text;
                // (or the other's second four, where it was written in eight)
                if (o.length == 8 && o[4][0] != '-' && o.slice(4).some((x, i) => x != a[i]))
                    return [...a, ...o.slice(4)].join(' | ');
                // (from its second bar on, with the step into it that is said there; all of it, where that bar rings on from its first)
                const ends = [a[0], ...o.slice(1, 4)], same = ends.every((x, k) => x == a[k]) || o[1][0] == '-' && o[0] != a[0];
                return [...a, ...(same ? o.slice(0, 4) : ends)].join(' | ');
            };
            verse && parts.lead.push(...lead(turned(verse == hook.verse2 ? called(hook) : verse, verse == hook.verse ? hook.verse2 : hook.verse), enter, bars, .92*soft));
            thinly = verses && arp.verse2 || arp.thin;
            // (the arp's full run is the chorus's: a first verse has its thin pattern at most)
            // (or a style brings it in halfway, so a first verse has its event)
            lib.replies ? arpeggio(0, bars, .88) : opening && lib.verseArp && bars >= 8 && hook.strategy != 'groove' ? (i && !(last && last.kind == 'intro' && intro.enter.arp !== undefined) || arpeggio(0, bars >> 1, .8, 0, !i), arpeggio(bars >> 1, bars, .85)) : arpeggio(0, bars, .9, 0, hook.strategy == 'groove' ? !!arp.thin : opening);
            open(6, [[0, lib.verseCutoff ?? .82], [bars - 2, lib.verseCutoff ?? .82], [bars, before ? 1 : lib.verseCutoff ?? .82]]);
            throws(bars);
            ++verses;
        }
        else if (peak(kind))
        {
            const again = peaks > 0;
            // (a third one before the last goes on where the second stopped: the first's lines, then from halfway the lift's)
            const third = peaks > 1 && !final && bars >= 8;
            beat('chorus', 0, bars);
            // (and the second one drums of its own, where the pocket has them)
            again && !final && drumsAgain();
            parts.bass.push(...(third && bass.again && bass.lift ? rising(bassLine, bass.chorus, bass.lift, bars) : bassLine(final && bass.lift || again && bass.again || bass.chorus, 0, bars)));
            parts.chords.push(...(third && comp.last ? rising(comping, comp.lift || comp.chorus, comp.last, bars) : comping(final && comp.last || again && comp.lift || comp.chorus, 0, bars)));
            if (hook.chorus)
            {
                // (the last time, the tune ends its own way, and a second time too where the hook has one)
                const end = final ? hook.last : again ? hook.again : null, tail = end ? Math.min(bars, studioParse('line', end).bars) : 0;
                parts.lead.push(...lead(hook.chorus, 0, bars).filter(x => x.step < (bars - tail)*B).map(x => tail && x.step + x.len > (bars - tail)*B ? { ...x, len: (bars - tail)*B - x.step } : x));
                tail && parts.lead.push(...lead(end, 0, tail).map(x => ({ ...x, step: x.step + (bars - tail)*B })));
            }
            // THE LIFT: the second voice is kept for the last chorus, which has every drum and the bass's and chords' own
            // lifts too; the choruses before it have the arp (one extra line a section: musicVoiceCap)
            const sung = parts.lead, holds = studioHolds.includes(instruments[9].type);
            const harmony = () =>
            {
                const voice = held => studioSecond(sung, b => chordAt(b), key, ringing(), reg.second || [-2, 14], studioRings.includes(instruments[5].type), held ? bars : 0, studioRings.includes(instruments[9].type) ? 4 : 0);
                // (it sings the whole phrase with the tune, or where the chords leave it too little room, one held tone a bar)
                const sings = holds || !sung.length ? null : voice(false);
                if (sings && sings.length >= sung.length*.75)
                {
                    // (a bar whose long note it cannot join, it leaves alone)
                    const got = new Set(sings.map(x => x.step)), lost = new Set(sung.filter(x => x.len >= 4 && !got.has(x.step)).map(x => Math.floor(x.step/B)));
                    parts.second.push(...sings.filter(x => !lost.has(Math.floor(x.step/B))));
                }
                else
                {
                    const tones = voice(true);
                    tones.length >= bars*.75 && parts.second.push(...tones);
                }
            };
            // (in a bar the last chorus leaves empty, it answers the tune's last bar)
            const answer = () =>
            {
                const at = b => x => Math.floor(x.step/B) == b, full = b => [...sung, ...parts.second].some(x => x.step < (b + 1)*B && x.step + x.len > b*B + 2);
                for (let b = 1; b < bars; ++b)
                    full(b) || parts.second.push(...studioSecond(sung.filter(at(b - 1)).map(x => ({ ...x, step: x.step + B, len: Math.min(x.len, (b + 1)*B - x.step - B) })), c => chordAt(c), key, ringing(), reg.second || [-2, 14], false, 0, studioRings.includes(instruments[9].type) ? 4 : 0));
            };
            // (with no tune to sing with, the arp is the band's hook: it stays)
            // (a written one is for a struck voice: strings and pads swell too slowly for a line and smear it, so they hold a tone a chord)
            if (final && has(9) && hook.second && !holds)
                parts.second.push(...lead(hook.second, 0, bars, .8));
            else final && has(9) && hook.strategy != 'groove' ? (harmony(), parts.second.length && !holds && answer()) : arpeggio(0, bars, 1, lib.arpUnder || 0);
            // (a player whose hand sings along in the last chorus still answers in its gaps: see below)
            final && hands && hands.thin && parts.second.length && arpeggio(0, bars, .85);
            final && !parts.second.length && !parts.arp.length && arpeggio(0, bars, 1, lib.arpUnder || 0);
            // (finalArp, the library's, how loud: a style the arp drives keeps it running under the second voice, so the last chorus is the fullest)
            final && lib.finalArp && parts.second.length && !parts.arp.length && arpeggio(0, bars, lib.finalArp, lib.arpUnder || 0);
            // (each chorus has more in it than the one before: the lift's hats from the second, all of it in the last)
            for (const r of P.lift ? (final ? ['kick', 'snare', 'hat', 'perc'] : stage && comp.last && (hook.second || bass.lift) ? ['kick', 'hat'] : again ? ['hat'] : []) : [])
                P.lift[r] && (parts[r] = drums(r, P.lift[r], 0, bars));
            again && !final && middle();
            // (a style may strip its last chorus to the chords and the tune for a moment, then bring the band back)
            if (final && bare && last && peak(last.kind))
            {
                // (the same bars whatever the tune: a reroll of the melody leaves the drums and the bass as they are)
                const until = bare*B;
                for (const r of ['kick', 'snare', 'perc', 'bass'])
                    parts[r] = parts[r].filter(x => x.step >= until);
                (d.euclid || {}).snare || P.fill.snare && parts.snare.push(...drums('snare', P.fill.snare, bare - 1, bare).filter(x => x.step >= until - 8));
            }
            // (no filter on it: a chorus lands with its chords and its arp as open as they were made (Frank, 2027-01-01), where a verse opens up to it. What
            // closes on the way out of it is studio-moves.js's. The tune's last words are thrown into the echo)
            throws(bars);
            ++peaks;
        }
        else if (kind == 'build')
        {
            // (a climb to the drop: the tune waits, the bass holds back from halfway, the chords find the chorus's rhythm as their filter opens)
            const turn = bars >> 1;
            P.build ? climb() : beat('verse', 0, bars);
            P.build || (d.euclid || {}).hat || (parts.hat = parts.hat.filter(x => x.step < turn*B), beat('chorus', turn, bars, ['hat']));
            // (rise, the library's: the second build's bass climbs its chord to the drop, where the first one's holds)
            parts.bass.push(...bassLine(bass.verse, 0, turn, .9), ...bassLine(builds++ && lib.rise || held, turn, bars, .8));
            parts.chords.push(...comping(comp.verse, 0, turn, .9), ...inPlace(turn, x => comping(comp.chorus, x, bars, .94)));
            arpeggio(0, turn, .8, 0, true), arpeggio(turn, bars, .9);
            open(6, [[0, .6], [bars, 1]]);
            has(7) && parts.arp.length && open(7, [[0, .5], [bars, 1]]);
            // (buildSays, the library's: once a drop has sung the tune, or where nothing has yet, a build says its opening bar in shorter and shorter pieces, louder each
            // time, and is silent before the drop. A note that rubs the chord it now stands on is that chord's nearest tone)
            if (lib.buildSays && (peaks || sang === null) && hook.strategy != 'groove' && has(5) && chorusLine.length)
            {
                const first = Math.min(...chorusLine.map(x => x.step)), from = first - first%4, cell = chorusLine.filter(x => x.step < from + B).map(x => ({ ...x, step: x.step - from }));
                const pieces = [[0, B], [B, B], [2*B, 8], [2*B + 8, 8], [3*B, 4], [3*B + 4, 4]];
                const skip = Math.max(0, bars - 4)*B;
                pieces.forEach(([at, long], i) => cell.filter(x => x.step < long).forEach(x =>
                {
                    const step = skip + at + x.step, c = chordAt(step/B), pcs = c.tones.map(t => studioMod(t + key, 12)), p = x.pitch + octave, near = [0, -1, 1, -2, 2].find(k => pcs.includes(studioMod(p + k, 12)));
                    const rubs = !pcs.includes(studioMod(p, 12)) && pcs.some(t => [1, 11].includes(studioMod(p - t, 12)));
                    parts.lead.push({ ...x, step, len: Math.min(x.len, long - x.step), vel: x.vel*(.62 + .06*i), pitch: rubs && near !== undefined ? p + near : p });
                }));
            }
        }
        else // a break
        {
            const k = breakdown;
            for (const r of k.drums || [])
                beat(k.beat || 'break', 0, bars, [r]);
            k.left ? parts.bass.push(...bassLine(k.left, 0, bars, k.soft ?? .9)) : k.bass == 'stop' ? parts.bass.push(...drone('1! - . . . . . . . . . . . . . .', 0, bars, .95)) : k.bass == 'hold' ? parts.bass.push(...drone(held, 0, bars, k.soft ?? .85)) : k.bass && parts.bass.push(...bassLine(k.bass == 'chorus' ? bass.chorus : bass.verse, 0, bars, k.soft ?? .9));
            // (a long one moves on halfway: the chords find their rhythm, the hats come in; with no arp to lead on, the phrase is heard again.
            // hats: the bar they come in on, where the tune's first words leave the bars before halfway empty)
            const turn = bars >= 8 ? bars >> 1 : bars;
            turn < bars && !k.beat && !(d.euclid || {}).hat && (parts.hat = [], beat('break', k.hats ?? turn, bars, ['hat']));
            // (stop-time: the band strikes the one and leaves the bar to whoever answers, opens: true, for a long break's first half, and then the chords are held; or no chords at all)
            if (k.right)
                parts.chords.push(...comping(k.right, 0, bars, .95));
            else if (k.chords == 'stop')
                parts.chords.push(...comping('X - . . . . . . . . . . . . . .'.replace(/ /g, ''), 0, k.opens ? turn : bars, .95), ...(k.opens ? inPlace(turn, x => comping(comp.break, x, bars, .92)) : []));
            // (whole: the chords' own row for a break, all eight bars of it, where otherwise the verse's rhythm comes back halfway; or, by its name, another of their rows)
            else if (k.whole)
                parts.chords.push(...comping(comp[k.whole] || comp.break, 0, bars, .92));
            else k.chords == 'none' || parts.chords.push(...comping(k.chords == 'verse' && turn == bars ? comp.verse : comp.break, 0, turn, .92), ...inPlace(turn, x => comping(comp.verse, x, bars, .92)));
            // (the tune's first phrase, remembered, once: then room)
            // (lead: 'again': words written for the break's own chords, four bars, the last four of it)
            // (hooks.away: such words of a hook's own, for any break of eight bars or more, whatever it remembers before them; a groove hook's too.
            // awayShort, the library's: a break of four bars says them too)
            const far = !k.home && loop.break && bars >= (lib.awayShort ? 4 : 8) && hook.away;
            // (or 'bridge': four bars written for a break alone, where the hook's 'again' ends a chorus)
            const own4 = typeof k.lead == 'string' && hook[k.lead];
            if (own4 && (hook.strategy != 'groove' || k.lead == 'bridge') && loop.break && !k.home)
            {
                const words = lead(own4, 0, Math.min(4, bars), .8);
                // (twice: a long break opens on their first two bars, softer, the same chords under them; then room, and all four)
                k.twice && bars >= 8 && parts.lead.push(...words.filter(x => x.step < 2*B).map(x => ({ ...x, len: Math.min(x.len, 4*B - 4 - x.step), vel: x.vel*.85 })));
                parts.lead.push(...words.map(x => ({ ...x, step: x.step + Math.max(0, bars - 4)*B })));
            }
            else if (k.lead && hook.chorus && hook.strategy != 'groove')
            {
                const phrase = (text, strict) =>
                {
                    const all = lead(text, 0, bars, .74), from = all.length ? Math.floor(all[0].step/B) : 0;
                    // (only where the break's chord takes it: no held note a semitone over a tone of it, no sharp or flat it does not have)
                    const takes = b => !all.some(x => Math.floor(x.step/B) == b && x.len > 2 && (c => c.tones.some(t => studioMod(x.pitch - key - t, 12) == 1 || strict && studioMod(t + key - x.pitch, 12) == 1) ||
                        !home.includes(studioMod(x.pitch - key, 12)) && !c.tones.includes(studioMod(x.pitch - key, 12)))(chordAt(x.step/B)));
                    return { all, from, takes };
                };
                // (tune: a break may name another of the hook's lines to remember, where its chords take that line's opening)
                const other = k.tune && hook[k.tune] ? phrase(hook[k.tune], true) : null, own = other && other.takes(other.from), { all, from, takes } = own ? other : phrase(hook.chorus);
                // (four bars of stop-time, or of no chords, go on with the tune's next two: a hole there is two bars of nothing)
                const half = turn == bars && bars == 4 && !k.arp && (k.chords == 'stop' || k.chords == 'none') ? 2 : turn;
                const span = takes(from + 1) ? Math.min(2, half - from) : 1, more = (!k.arp || k.twice || lib.replies) && half + from < bars && takes(half + from) ? takes(half + from + 1) ? span : 1 : 0;
                // (nor a short last note that leaned on one it leaves out)
                // (a long one lands and is let go a beat before the next section)
                // (or its last words, sRecall: the end of the tune, and then the chorus opens with its beginning. Where a break says
                // two phrases they are the opening and the end, a question and its answer; four bars running are the second four)
                const words = !own && d.sRecall == 'answer' && studioRecall(lead(hook.chorus, 0, studioParse('line', hook.chorus).bars, .74), studioParse('line', hook.chorus).bars, chordAt, home, key);
                const twice = half != 2 && more > 0, told = words && (half == 2 ? words(4, 0) : twice ? words(2, half) || words(4, half) : words(2, 0) || turn > 3 && words(4, 0) || k.chords != 'none' && k.chords != 'stop' && !far && words(2, bars - 2)) || [];
                const begun = told.length && !twice ? 0 : span, again = told.length ? 0 : more, short = x => x.step < bars*B - 4 && x.step + x.len > bars*B - 4 && x.len > 3 ? { ...x, len: bars*B - 4 - x.step } : x;
                const kept = all.map(short).filter(x => x.step < (from + begun)*B || x.step >= (half + from)*B && x.step < (half + from + again)*B && x.step + x.len <= bars*B - 4);
                parts.lead.push(...kept.filter(x => x.len > 4 || !all.some(y => y.step == x.step + x.len && !kept.some(z => z.step == y.step))), ...told.map(short));
            }
            if (far)
                parts.lead = parts.lead.filter(x => x.step < (bars - 4)*B).concat(lead(far, 0, 4, .8).map(x => ({ ...x, step: x.step + (bars - 4)*B })));
            (k.arp || hook.strategy == 'groove') && arpeggio(0, bars, .85);
            open(6, [[0, .55], [bars - 1, .75], [bars, 1]]);
            parts.arp.length && has(7) && open(7, [[0, .5], [bars, 1]]);
        }
        // (a break that leads to a verse hands over on the snare, softer than a fill: the band does not just stop)
        if (kind == 'break' && next && next.kind == 'verse' && !own && lib.pull !== null && P.fill.snare && !(d.euclid || {}).snare && !parts.snare.some(x => x.step >= bars*B - 8))
            parts.snare.push(...drums('snare', P.fill.snare, bars - 1, bars, .75).filter(x => x.step >= bars*B - 8));
        // (a chorus turns round in its last bar, where the pocket has a turn and no fill is coming)
        // (and so does a verse that a break follows)
        if (P.turn && next && !before && (peak(kind) || kind == 'verse' && !own && next.kind == 'break'))
            for (const r of Object.keys(P.turn))
                (d.euclid || {})[r] || own && !own.with.split(' ').includes(r) || (parts[r] = parts[r].filter(x => x.step < (bars - 1)*B).concat(drums(r, P.turn[r], bars - 1, bars)));
        // THE PULLBACK: the bar before a chorus plays the pocket's fill, and the bass (and the stabs) let go
        // (a style of slow arrivals has none: pull: null; nor has a section that says so)
        // (ways, the library's: other last bars than the fill, two of them a song in turn, from the one it drew, sWay. An opening of two bars takes none
        // where everybody stops: its second bar is where the beat is found)
        if (before && (lib.pull !== null || lib.ways) && !(own && own.pull === false))
        {
            const at = lib.ways ? Math.max(0, lib.ways.findIndex(w => w.id == d.sWay)) + pulls%2 : 0, short = kind == 'intro' && bars < 4, turned = lib.ways ? [...lib.ways.slice(at%lib.ways.length), ...lib.ways] : [], way = lib.ways ? short && turned.find(w => !w.stop) || turned[0] : null, left = r => own && own.exit && own.exit[r] < bars;
            const still = (own || kind == 'build') && !parts.kick.length, second = ++pulls%2 == 0, fill = way && way.drums || (P.fill2 && second ? P.fill2 : P.fill), seam = (bars - 1)*B;
            const climbs = kind == 'build' && lib.rise, pull = way ? { bass: way.bass ? B : 8, chords: way.chords ? B : 12, arp: 12, ...(way.pull || {}), ...(climbs ? { bass: (lib.pull || {}).bass ?? 8 } : {}) } : { bass: 8, chords: 12, arp: 12, ...(lib.pull || {}) };
            // (stop-time keeps its stroke on the one to the end: without it the bar is a hole)
            kind == 'break' && !own && breakdown.chords == 'stop' && (pull.chords = Math.max(pull.chords, 4));
            // (playing: true, a way's: its lines only where the section has the part already)
            const named = p => (!own || own.with.split(' ').includes(p)) && (!(way && way.playing) || parts[p].length > 0);
            // (a way's own bass line and chord rhythm for that bar; a build that has a climb of its own, rise, keeps it)
            if (way && way.bass && !climbs && named('bass') && !left('bass') && !blockEuclidSetting((d.euclid || {}).bass))
                parts.bass = parts.bass.filter(x => x.step < seam).map(x => ({ ...x, len: Math.min(x.len, seam - x.step) })).concat(overChords(way.bass, bars - 1, bars, reg.bass, .95, null, false, 1));
            if (way && way.chords && named('chords') && !left('chords'))
                parts.chords = parts.chords.filter(x => x.step < seam).map(x => ({ ...x, len: Math.min(x.len, seam - x.step) })).concat(comping(way.chords, bars - 1, bars, .95));
            for (const r of ['kick', 'snare', 'hat', 'perc'])
                // (a section that names its parts has the fill of those it names, or of all of them: with 'fill')
                if (!((d.euclid || {})[r]) && !left(r) && !(way && way.keep && !(way.drums || {})[r] && !(kind == 'break' && r == 'kick')) && (!own || own.with.split(' ').some(p => p == r || p == 'fill')))
                    // (a break keeps the kick for the chorus it leads to, and so does any climb that has none)
                    parts[r] = parts[r].filter(x => x.step < seam).concat(fill[r] && !(still && r == 'kick') && !(kind == 'break' && (r == 'kick' || r == 'perc')) ? drums(r, fill[r], bars - 1, bars) : []);
            // (a reply of a few notes is said whole or not at all: never its pickups alone)
            const word = parts.arp.filter(x => x.step >= seam);
            (lib.replies || !arp.thin) && word.some(x => x.step >= seam + pull.arp) && (parts.arp = parts.arp.filter(x => x.step < seam));
            for (const r of ['bass', 'chords', 'arp'])
                parts[r] = parts[r].filter(x => x.step < seam + pull[r] || x.push).map(x => x.step + x.len > seam + pull[r] && x.step < seam + pull[r] ? { ...x, len: seam + pull[r] - x.step } : x);
            // (a push into the drop stays: it is the drop's own chord, early)
        }
        // SEAMS (the library's, for a style with no drums): how the two hands leave a section, a bar of their own in place of the pattern's
        // last. to: the sections it leads into (chorus, final, or soft: any other); none comes twice in a song while another is left
        if (lib.seams && next && parts.bass.length && !(own && own.left) && !blockEuclidSetting((d.euclid || {}).bass))
        {
            const to = !peak(next.kind) ? 'soft' : next.kind == 'final' ? 'final' : 'chorus', fits = lib.seams.filter(x => x.to.split(' ').includes(to) && studioFits(x, loop)), fresh = fits.filter(x => !seams.has(x.id)), pool = fresh.length ? fresh : fits;
            const seam = pool.length && pool[studioHash(d.variationSeed + ' ' + i)%pool.length], from = seam && bars - studioParse('line', seam.bass).bars, soft = { verse: lib.verseSoft ?? 1, break: .9, intro: .9 }[kind] || 1;
            if (seam)
            {
                seams.add(seam.id), lifts = lifts.filter(x => x < from*B);
                for (const [slot, lay] of [['bass', bassLine], ['chords', comping]])
                    if (parts[slot].length)
                        parts[slot] = parts[slot].filter(x => x.step < from*B).map(x => ({ ...x, len: Math.min(x.len, from*B - x.step) })).concat(lay(seam[slot], from, bars, soft));
            }
        }
        // (a solo piano's tune is led in: where the last beat before a chorus is empty, two quiet notes step up into its first)
        if (hands && before && hook.chorus && !parts.lead.some(x => x.step + x.len > bars*B - 4))
        {
            const first = lead(hook.chorus, 0, 1).sort((a, b) => a.step - b.step || b.pitch - a.pitch)[0], steps = [];
            for (let p = first && first.step < 2 ? first.pitch - 1 : -99; p > first?.pitch - 6 && steps.length < 2; --p)
                home.includes(studioMod(p - key, 12)) && steps.unshift(p);
            // (none a half step from a tone of the chord it is heard with; where the second would be, one note of that chord instead)
            const under = chordAt(bars - 1), tones = (under.then || under).tones.map(x => studioMod(x + key, 12)), sits = p => tones.includes(studioMod(p, 12)) || !tones.some(x => [1, 11].includes(studioMod(p - x, 12)));
            const chord = steps.length ? [2, 3, 4, 5, 7].map(n => first.pitch - n).find(p => tones.includes(studioMod(p, 12))) : undefined;
            (steps.length == 2 && steps.every(sits) ? steps : steps.length && sits(steps[steps.length - 1]) ? steps.slice(-1) : chord === undefined ? [] : [chord])
                .forEach((pitch, i, l) => parts.lead.push({ step: bars*B - 2*(l.length - i), len: 2, pitch, vel: .5 + .06*(i + 2 - l.length) }));
        }
        // THE BASS GOES WITH THE PUSH: where the chords come in early on the next bar's chord, so does the bass
        for (const at of new Set(parts.chords.filter(x => x.push).map(x => x.step)))
        {
            const bar = Math.floor(at/B), end = (bar + 1)*B, root = studioMod(chordAt(bar + 1).root + key, 12);
            parts.bass = parts.bass.flatMap(x => x.step >= at && x.step < end ? [{ ...x, pitch: [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, 6, -6, 7, -7, 8, -8, 9, -9, 10, -10, 11, -11].map(k => x.pitch + k).find(p => studioMod(p, 12) == root && p >= reg.bass[0] && p <= reg.bass[1]) ?? x.pitch }] :
                x.step < at && x.step + x.len > at && x.pitch !== undefined && studioMod(x.pitch, 12) != root ? [{ ...x, len: at - x.step }] : [x]);
        }
        // (where a section has no bass, the chord's lowest voice is its root: without it a new chord is heard as an old one)
        // (nor has a chord in a bar before the bass comes in, as where a way into a chorus gives it only the last; a push over the seam is the chorus's, with its bass)
        if ((lib.ways || !parts.bass.length) && parts.chords.length && has(4) && (kind == 'break' || own))
            for (const at of new Set(parts.chords.map(x => x.step)))
            {
                const hit = parts.chords.filter(x => x.step == at), c = chordAt(hit[0].push ? Math.floor(at/B) + 1 : at/B), pc = studioMod(c.root + key, 12), len = Math.max(...hit.map(x => x.len));
                // (under every voice that sounds while it does: one struck later, from a chord laid down a voice at a time, may be a half step from it)
                const low = Math.min(...parts.chords.filter(x => x.step < at + len && x.step + x.len > at).map(x => x.pitch));
                // (a chord rolled up from the one, note by note, by the half bar: its root may be any of them, and where none is, the first stands on it)
                const rolled = hit.length < 2 && at%B == 0 && parts.chords.some(x => x.step > at && x.step <= at + 8) ? parts.chords.filter(x => x.step >= at && x.step <= at + 8) : null;
                if (rolled ? rolled.some(x => studioMod(x.pitch, 12) == pc) : hit.length < 2) continue;
                if (lib.ways && (hit[0].push && at >= bars*B - 4 || parts.bass.some(x => x.step < Math.max(Math.floor(at/B) + 1, (at + Math.max(...hit.map(y => y.len)))/B)*B)) || parts.chords.some(x => x.step <= at && x.step + x.len > at && studioMod(x.pitch, 12) == pc))
                    continue;
                // (a fifth under the rest or more: nearer, down there, it is mud)
                const near = low - 1 - studioMod(low - 1 - pc, 12), pitch = low - near >= 7 ? near : near - 12;
                if (pitch < -24)
                    continue;
                // (in place of the fifth, where there is one to spare: the chord gets its root, and no thicker)
                const fifth = hit.length > 3 && hit.find(x => studioMod(x.pitch - pc, 12) == 7);
                fifth && (parts.chords = parts.chords.filter(x => x != fifth));
                parts.chords.push({ ...hit[0], len, pitch });
            }
        // (yields, the library's: the chords leave the tune its beats. Under it their softer hits and single voices rest, where they are short; the
        // strong ones, the pushes and the first of each bar stay, so its rests are where the band speaks up. The last chorus keeps them all)
        if (lib.yields && !final && kind != 'break' && kind != 'intro' && parts.lead.length)
        {
            const opens = new Map;
            for (const x of parts.chords) opens.set(Math.floor(x.step/B), Math.min(opens.get(Math.floor(x.step/B)) ?? Infinity, x.step));
            parts.chords = parts.chords.filter(x => !x.soft || x.push || x.len > 4 || x.step == opens.get(Math.floor(x.step/B)) || !parts.lead.some(y => y.step <= x.step && y.step + y.len > x.step));
        }
        const barOf = x => Math.floor(x.step/B), told = b => parts.arp.filter(x => barOf(x) == b).length, all = hands && hands.under ? [...Array(bars).keys()].map(told) : null;
        studioClean(parts, chordAt, key, slot => studioRings.includes(instruments[studioSlots.indexOf(slot)].type), !!lib.replies, hook.strategy == 'groove', hands ? null : !!lib.tie);
        // (finalArp: a note of it a half step from the second voice's is left out, its ring counted)
        const ring = own ? 5 : 0; // (a figure with room in it rings; a run of sixteenths covers its own tail)
        if (final && lib.finalArp && parts.second.length)
            parts.arp = parts.arp.filter(x => !parts.second.some(y => y.step < x.step + Math.max(x.len, ring) && y.step + Math.max(y.len, ring) > x.step && [1, 11].includes(studioMod(x.pitch - y.pitch, 12))));
        // (finalAnswers: where the arp is an answer and no motor, it speaks under a second voice that holds or rests, not over one that moves)
        if (final && lib.finalAnswers && parts.second.length)
        {
            const word = parts.arp.sort((a, b) => a.step - b.step).reduce((w, x) => (w.length && x.step - w[w.length - 1].at(-1).step < 6 ? w[w.length - 1].push(x) : w.push([x]), w), []);
            parts.arp = word.filter(w => new Set(parts.second.map(y => y.step).filter(at => at >= w[0].step - 2 && at < Math.max(...w.map(x => x.step + x.len)) + 2)).size < 2).flat();
        }
        // (clearReplies, the library's: an answer half of whose notes strike keys the chords already hold is not heard: it is said an octave up,
        // where the tune rests, the register has room, and no chord note rubs there)
        if (lib.clearReplies)
            for (let i = 0, j; i < parts.arp.length; i = j)
            {
                parts.arp.sort((a, b) => a.step - b.step);
                for (j = i + 1; j < parts.arp.length && parts.arp[j].step - parts.arp[j - 1].step < 6; ++j);
                const word = parts.arp.slice(i, j), from = word[0].step, to = Math.max(...word.map(x => x.step + x.len)) + 2, holds = x => parts.chords.filter(c => c.step <= x.step && c.step + c.len > x.step);
                if (word.length > 6 || word.filter(x => holds(x).some(c => c.pitch == x.pitch)).length*2 < word.length || word.some(x => x.pitch + 12 > reg.arp[1] || holds(x).some(c => [1, 11, 13].includes(Math.abs(x.pitch + 12 - c.pitch)))) || parts.lead.some(x => x.step < to && x.step + x.len > from))
                    continue;
                for (const x of word) x.pitch += 12;
            }
        // (a short word, gaps, that lost a note to the tune or the chords is a stray note: not said)
        for (const [b, n] of spoken)
            parts.arp.filter(x => Math.floor(x.step/B) == b).length < n && (parts.arp = parts.arp.filter(x => Math.floor(x.step/B) != b));
        // (an answer of two or three notes that lost one of them is a stray note: left out)
        if (all)
        {
            const left = all.map((n, b) => told(b) == n);
            parts.arp = parts.arp.filter(x => left[barOf(x)]);
        }
        // (the last chorus's replies are the second voice's own, a bar's word whole or not at all)
        if (final && hands && hands.thin && parts.second.length)
        {
            const clash = new Set(parts.arp.filter(x => parts.second.some(y => y.step < x.step + x.len && y.step + y.len > x.step)).map(x => Math.floor(x.step/B)));
            parts.second.push(...parts.arp.filter(x => !clash.has(Math.floor(x.step/B)))), parts.arp = [];
        }
        // (one keyboard: in the last chorus the tune's long notes are octaves, the right hand's weight)
        if (final && hands && hands.octaves)
            for (const x of parts.lead.filter(x => x.len >= 6 && x.pitch - 12 >= (reg.second || [-2])[0]))
            {
                const low = x.pitch - 12, by = [...parts.chords, ...parts.second].filter(y => y.step < x.step + x.len && y.step + y.len > x.step && y.step != x.step || y.step == x.step && parts.chords.includes(y));
                if (by.some(y => Math.abs(y.pitch - low) == 1))
                    continue;
                parts.second = parts.second.filter(y => y.step != x.step);
                parts.second.push({ step: x.step, len: x.len, vel: x.vel*.72, pitch: low });
            }
        // (a last chorus with its bass from the first bar: its lift leaps into the chords' lowest notes, so a voice in the bass's lane goes up an
        // octave, or rests where another is there. Whichever bass it is: a reroll of the bass leaves the chords as they are)
        if (final && lib.finalBare && d.sBare !== undefined && !(bare && last && peak(last.kind)))
            parts.chords = parts.chords.flatMap(v =>
            {
                const beside = parts.chords.filter(y => y.step == v.step && y != v);
                return v.pitch >= reg.bass[1] || beside.length < 2 ? [v] : beside.some(y => Math.abs(y.pitch - v.pitch - 12) < 2) ? [] : [{ ...v, pitch: v.pitch + 12 }];
            });
        // (a run-out begins on the loop's own first chord, and a push says it early: a voice of it that rubs a second voice written to go home rests)
        if (!next && run)
            parts.chords = parts.chords.filter(p => !p.push || !parts.second.some(x => x.step <= p.step && x.step + x.len + 4 > p.step && [1, 11].includes(studioMod(x.pitch - p.pitch, 12))));
        parts.lead.length && (sang = parts.lead.reduce((a, b) => b.step >= a.step ? b : a).pitch);
        // (a style of held chords, tie: true: a voice that would be struck again at a bar line sounds on; so
        // does a tone two chords share, as a player keeps that finger down. The bass holds over a root that stays, whatever moves above it; not under its
        // Euclid dial, whose hits are all struck)
        if (lib.tie)
            for (const slot of ['chords', 'second', ...(blockEuclidSetting((d.euclid || {}).bass) ? [] : ['bass'])])
            {
                const held = new Map;
                parts[slot] = parts[slot].slice().sort((a, b) => a.step - b.step).filter(x =>
                {
                    const was = held.get(x.pitch);
                    if (was && x.step%B == 0 && was.step + was.len == x.step && (slot != 'bass' || chordAt(x.step/B).root == chordAt((x.step - 1)/B).root))
                        return was.len += x.len, false;
                    return held.set(x.pitch, x), true;
                });
            }
        // (vinyl is a bed under the whole song, not a part: two bars of pops, each its own, where a line would tick)
        if (instruments[3].type == 'crackle' && !(d.euclid || {}).perc)
            parts.perc = [...Array(bars*B).keys()].map(step => ({ step, ...crackle[step%crackle.length] }));
        // (A PULSE, the library's pulses, overnight 22: one line of clicks that runs under the whole song from its first verse, counted from the song's start and
        // not the section's, so it is a clock in the room and no drummer. peak: its fuller row, for the choruses)
        const pulse = d.sPulse && lib.pulses.find(p => p.id == d.sPulse), wakes = form.findIndex(x => x.kind == 'verse');
        // (the person's Euclid dial plays in its place, over the same bars, in a song that has none too)
        if (lib.pulses && has(1) && i >= wakes)
        {
            const from = i ? 0 : bars >> 1, loud = peak(kind) ? 1 : kind == 'break' ? .7 : .85;
            if (blockEuclidSetting((d.euclid || {}).snare))
                parts.snare = drums('snare', null, from, bars, loud);
            else if (pulse)
            {
                const { bars: n, notes } = studioParse('drums', peak(kind) && pulse.peak || pulse.row);
                for (let b = from; b < bars; ++b)
                    for (const [at, vel] of notes)
                        Math.floor(at/B) == studioMod(gone + b, n) && parts.snare.push({ step: b*B + at%B, vel: vel*loud });
            }
        }
        for (const slot of ['lead', 'second'])
            parts[slot] = studioTouch(parts[slot], lib.touch ?? .08);
        // (one player's two hands: what goes under the tune swells over four bars with it, and lets go)
        if (hands)
            for (const slot of ['chords', 'arp', 'bass'])
                parts[slot] = parts[slot].map(x => ({ ...x, vel: x.vel*[.95, 1, 1.05, 1][Math.floor(x.step/B)%4] }));
        // (the pedal turns with the chords: at a bar's half where it has two, and where one comes in early)
        // (thin: under a tune that moves, the inner notes are not struck again: a chord after the bar's first beat, in a beat where the tune
        // has a new note, is left to the one before it, which rings on (a bar keeps three inner notes). In the last chorus only the soft ones)
        if (hands && hands.thin)
        {
            const moves = new Set(parts.lead.map(x => x.step >> 2)), strikes = [...new Set(parts.chords.map(x => x.step))].sort((a, b) => a - b);
            for (const [i, at] of strikes.entries())
                if (at%B >= 4 && moves.has(at >> 2) && new Set(parts.chords.filter(x => x.step != at && x.step >= at - at%B && x.step < at - at%B + B).map(x => x.pitch)).size > 2 && strikes[i - 1] >= at - at%B && !parts.chords.some(x => x.step == at && (x.push || final && x.vel > .6)))
                {
                    const out = parts.chords.filter(x => x.step == at), before = strikes[i - 1];
                    for (const x of parts.chords)
                        for (const y of out) x.step == before && x.pitch == y.pitch && (x.len = Math.max(x.len, y.step + y.len - x.step));
                    parts.chords = parts.chords.filter(x => x.step != at), strikes[i] = before;
                }
        }
        // (and with the left hand's own steps, and where it is written to lift)
        const near = x => x.to || parts.bass.some(y => y.step < x.step && Math.floor(y.step/B) == Math.floor(x.step/B) && [1, 2].includes(Math.abs(y.pitch - x.pitch)));
        const pedal = hands && keyboard(parts, bars, [...parts.chords.filter(x => x.push).map(x => x.step), ...[...Array(bars).keys()].filter(split).map(b => b*B + B/2), ...lifts, ...(hands.reach ? parts.bass.filter(near).map(x => x.step) : [])]);
        hands && hands.reach && studioReach(parts, hands.reach);
        // (one keyboard: a reply left with one note, the others being keys the other hand wanted, is left out too; and a section left with a single one under its
        // tune has a stray word, as where the replies are written: none, then)
        all && (parts.arp = parts.arp.filter(x => told(barOf(x)) >= Math.min(2, all[barOf(x)])));
        hands && kind != 'intro' && parts.lead.length && new Set(parts.arp.map(barOf)).size <= bars/4 && (parts.arp = []);
        for (const slot of ['snare', 'perc'])
            slot == 'perc' && /hat|shaker|crackle|ride|cymbal/.test(instruments[3].type) || (parts[slot] = studioRise(slot, parts[slot]));
        hands || (parts.chords = studioCrown(parts.chords), parts.arp = studioPulse(parts.arp));
        studioSlots.forEach((slot, inst) => slot && place(list, inst, parts[slot], bars));
        pedal && pedal(list);
        const gains = { intro: [.92, .96], verse: [.88, .91], build: [.86, .95], break: [.8, .86], final: [1.07, 1.09] }[kind] || (stage ? [1.04, 1.06] : [1.03, 1.04]);
        const section = { name: peak(kind) ? peakName : kind, bars, chords: [...Array(bars).keys()].map(b => studioDegree(scale, chordAt(b).root)[0]),
            qualities: [...Array(bars).keys()].map(b => chordAt(b).quality), patterns: list, gain: (own && own.gain || (lib.gains || {})[kind] || gains).slice() };
        // (a bar of two chords says its second one, so what still rings of the first is let go there)
        const halves = [...Array(bars).keys()].map(b => { const c = split(b) && chordAt(b + .5); return c ? studioDegree(scale, c.root)[0] + '|' + c.quality : ''; });
        halves.some(x => x) && (section.halves = halves);
        auto.length && (section.auto = auto);
        rubato && (section.timeMap = { phrase: 4, amount: rubato });
        trace.push({ kind: section.name, bars, says: own && own.says, events: chordEvents(bars), energy: { intro: 1, verse: 2, break: 1, final: 4 }[kind] || 3, peak: peak(kind), finale: final });
        return section;
    });

    // ---- the ending: home, once, and its ring; or, sEnd, one of these:
    // stab    home struck short, all of it together, and the rest of the bar silent
    // run     the drums stop, the tune says its opening once more over its own chords, held, and then the last chord
    // beat    the last chord and the last word ring over two more bars of the drums and the bass, which stop on the one
    // rolled  the last chord a note at a time, up to the last word (one keyboard)
    {
        const fade = how == 'fade', bars = fade ? 4 : lib.fade ? said ? 2 : 3 : said && slow || how == 'stab' ? 1 : 2, on = slow ? 1 : 2; // (on: the bars the beat goes on)
        const bed = bars => instruments[3].type == 'crackle' && !(d.euclid || {}).perc ? [...Array(bars*B).keys()].map(step => ({ step, ...crackle[step%crackle.length] })) : null;
        // (what is played before the last chord)
        const over = { kick: [], snare: [], hat: [], perc: [], bass: [], lead: [], chords: [], arp: [], second: [] };
        if (said)
        {
            line = { chords: run.chords.slice(0, said + bars), voiced: run.voiced.slice(0, said + bars) }, lineBars = said + bars, after = [homeChord, rest];
            over.lead = opening.filter(x => x.step < said*B).map(x => ({ ...x, len: Math.min(x.len, said*B - x.step) }));
            over.chords = comping(comp.break, 0, said, .85), over.bass = drone(held, 0, said, .8), over.perc = bed(said) || [];
            // (where there is no tune, the arp is the hook)
            opening.length || (over.arp = overChords(arp.full, 0, said, reg.arp, .85));
            lib.fade || (d.euclid || {}).kick || over.kick.push({ step: 0, vel: .9 });
            studioClean(over, chordAt, key, slot => studioRings.includes(instruments[studioSlots.indexOf(slot)].type), !!lib.replies, !opening.length, !!lib.tie);
            over.lead.length && (sang = over.lead.reduce((a, b) => b.step >= a.step ? b : a).pitch);
        }
        // (a fade starts where the last section left off)
        const list = []; let v = main.voiced[main.chords.length]; const root = reg.bass[0] + studioMod(studioMod(homeChord.root + key, 12) - reg.bass[0], 12);
        const parts = { kick: lib.fade ? [] : [{ step: 0, vel: .9 }], hat: [], snare: [], perc: [], arp: [], second: [],
            bass: [{ step: 0, len: bars*B - 8, vel: .85, pitch: root }], chords: v.map(pitch => ({ step: 0, len: bars*B - 4, vel: .78, pitch })), lead: [] };
        // (the tune's last word: the chord's tone nearest where it sang)
        if (chorusLine.length && hook.strategy != 'groove')
        {
            // (a soft goodbye may have sung low since the last chorus: but no lower than the chord's own top)
            const end = hook.last ? written(hook.last) : chorusLine, from = sang ?? end[end.length - 1].pitch + octave, at = hands ? from : Math.max(from, ...v), tones = homeChord.tones.slice(0, 3).map(x => studioMod(x + key, 12));
            const near = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6, -7, 7].map(k => at + k).filter(p => p <= reg.lead[1] - 3), up = (lib.tie ? [1, 2] : [1]).find(k => at + k > reg.lead[1] - 3 && at + k <= reg.lead[1] + 3 && studioMod(at + k, 12) == tones[0]), leans = up !== undefined, step1 = leans ? at + up : [0, -1, 1, -2, 2].map(k => at + k).find(p => p <= Math.min(reg.lead[1], Math.max(reg.lead[1] - 3, at)) && studioMod(p, 12) == tones[0]);
            // (from the fifth, or where only the fifth is near, it falls home, or climbs there where the lane has room, or rests on the third: a fifth is a question.
            // A style of held notes, tie: true, never leaps to it: no further than a fourth)
            const clear = p => !v.some(q => [1, 11].includes(studioMod(p - q, 12))), usual = near.find(p => tones.includes(studioMod(p, 12)) && clear(p)), is = i => p => studioMod(p, 12) == tones[i] && Math.abs(p - from) <= (lib.tie ? 5 : 7) && p <= reg.lead[1] - 3 && (hands ? p >= reg.lead[0] : p >= Math.max(...v));
            const round = [0, -1, -2, -3, -4, -5, -6, -7, 1, 2, 3, 4, 5, 6, 7].map(k => from + k), home1 = step1 === undefined && (usual === undefined || studioMod(usual, 12) == tones[2]) ? round.find(is(0)) ?? round.find(p => is(1)(p) && clear(p)) : step1;
            home1 !== undefined && (v = v.filter(q => ![1, 11].includes(studioMod(home1 - q, 12))), parts.chords = parts.chords.filter(x => v.includes(x.pitch)));
            const pitch = [...(home1 === undefined ? [] : [home1]), ...near].find(p => tones.includes(studioMod(p, 12)) && !v.some(q => [1, 11].includes(studioMod(p - q, 12))));
            // (home where that is a step away; and not at the top of the tune's lane, where a long note is the harshest there is: but a tune that
            // ends on the half step under home goes home, short and soft up there, and in a style of held notes from a whole step too. It used to fall to the fifth, or say nothing)
            pitch !== undefined && parts.lead.push({ step: 0, len: Math.min(leans && !hands ? 8 : 20, bars*B - 2), vel: leans ? .6 : .7, pitch });
            // (one keyboard: the last word is the top of the last chord, whose higher notes go under it)
            if (hands && pitch !== undefined)
                parts.chords = [...new Set(v.map(p => p - 12*Math.ceil(Math.max(0, p - pitch + 1)/12)))].filter(p => p >= pitch - 16 && p > root + 6).sort((a, b) => a - b)
                    .filter((p, i, a) => !i || p - a[i - 1] > 1).map(p => ({ step: 0, len: bars*B - 4, vel: .78, pitch: p }));
            // (a last word sung high leaves the chord behind, and the end was two bare octaves: then the hand takes the chord's tones up under it)
            if (hands && pitch !== undefined && new Set(parts.chords.map(x => studioMod(x.pitch - pitch, 12)).filter(x => x)).size < 2)
                parts.chords = tones.filter(t => studioMod(pitch - t, 12)).map(t => pitch - studioMod(pitch - t, 12)).sort((x, y) => x - y).map(p => ({ step: 0, len: bars*B - 4, vel: .72, pitch: p }));
        }
        (d.euclid || {}).kick && (parts.kick = []), (d.euclid || {}).bass && (parts.bass = []);
        if (how == 'stab')
            for (const slot of ['bass', 'chords', 'lead'])
                parts[slot] = parts[slot].map(x => ({ ...x, len: slot == 'lead' ? 3 : 4, vel: x.vel + .08 }));
        if (how == 'beat')
        {
            line = { chords: [homeChord], voiced: [v] }, lineBars = Infinity;
            for (const r of ['kick', 'snare', 'hat', 'perc']) parts[r] = drums(r, pocket.chorus[r], 0, on);
            parts.perc = bed(on) || parts.perc, (d.euclid || {}).kick || parts.kick.push({ step: on*B, vel: .95 });
            parts.chords = parts.chords.flatMap(x => [{ ...x, len: Math.min(x.len, on*B - 2) }, { ...x, step: on*B, len: 8, vel: .8 }]), parts.lead = parts.lead.map(x => ({ ...x, len: Math.min(x.len, on*B - 2) }));
            parts.bass = [...bassLine(bass.walk ? held : bass.verse, 0, on, .9), ...(d.euclid || {}).bass ? [] : [{ step: on*B, len: 8, vel: .9, pitch: root }]];
        }
        if (how == 'rolled')
        {
            parts.chords = parts.chords.sort((a, b) => a.pitch - b.pitch).map((x, i) => ({ ...x, step: 2*i + 2, len: x.len - 2*i - 2 }));
            parts.lead = parts.lead.map(x => ({ ...x, step: 2*parts.chords.length + 2, len: Math.min(x.len, bars*B - 2*parts.chords.length - 2) }));
        }
        if (said)
            for (const slot in parts) parts[slot] = [...over[slot], ...(slot == 'kick' ? [] : parts[slot]).map(x => ({ ...x, step: x.step + said*B, vel: x.vel*.82 }))];
        const pedal = hands && keyboard(parts, bars, []), length = how == 'beat' ? on + 1 : said + bars;
        studioSlots.forEach((slot, inst) => slot && place(list, inst, parts[slot], length));
        // (the last chord's pedal stays down)
        pedal && list.push([add(4, bars, [], true, { pedals: [[1, bars*B]] }), 0, bars]);
        const under = said ? line.chords : [homeChord];
        // (a style that fades goes on from where the last section left it, however it ends)
        const left = (sections[sections.length - 1] || { gain: [1, 1] }).gain[1];
        sections.push({ name: 'ending', bars: length, chords: under.map(c => studioDegree(scale, c.root)[0]), qualities: under.map(c => c.quality), patterns: list, gain: fade ? [Math.min(.9, left), .1] : lib.fade ? [Math.min(.92, left), Math.min(.92, left)*.8] : { run: [.92, .74], beat: [1, .86], stab: [1, 1] }[how] || [.95, .7] });
        under.some(c => c.then) && (sections[sections.length - 1].halves = under.map(c => c.then ? studioDegree(scale, c.then.root)[0] + '|' + c.then.quality : ''));
        // (a player slows into the last chord)
        hands && hands.ritard && (delete sections[sections.length - 2].timeMap, sections[sections.length - 2].ritard = hands.ritard);
        // (and as dark as it was)
        const dark = lib.fade && (sections[sections.length - 2].auto || []).filter(a => a.param == 'cutoff').map(a => ({ ...a, points: [[0, a.points[a.points.length - 1][1]], [length, a.points[a.points.length - 1][1]]] }));
        dark && dark.length && (sections[sections.length - 1].auto = dark);
        trace.push({ kind: 'ending', events: said ? chordEvents(length) : [{ at: 0, len: length*B, chord: { root: homeChord.root, tones: homeChord.tones, quality: homeChord.quality, bass: homeChord.root } }] });
    }

    // (A KEY CHANGE, a trial, overnight 21: no library asks for it, keyLift: { by: semitones, share }, until it has been heard. The last chorus,
    // and the ending with it, a step or two up: only where a break or a build leads into it with no chord pushed over the bar line, and the
    // tune's top keeps within its lane)
    const crown = trace.findIndex(x => x.finale), before = sections[crown - 1];
    if (d.sLift && crown > 0 && !trace[crown - 1].peak && d.scale == loop.mode)
    {
        const notes = (s, inst) => s.patterns.flatMap(e => { const [p, from = 0, to] = Array.isArray(e) ? e : [e], x = patterns[p]; return x.inst == inst ? x.notes.map(n => ({ at: from*B + n[0], len: n[2], degree: n[1] })) : []; });
        const pitch = n => scale[studioMod(n.degree, scale.length)] + 12*Math.floor(n.degree/scale.length) + key, top = Math.max(...[5, 9].flatMap(i => notes(sections[crown], i).map(pitch)));
        const early = notes(before, 6).some(n => n.at >= before.bars*B - 3);
        early || top > reg.lead[1] || sections.slice(crown).forEach(s => s.key = d.sLift);
    }

    // (a band of keys played by hand has no filters to move)
    // (moves: how much it is to move, pinned.move; undefined: nothing here can)
    const moves = d.sMove && lib.moves && !hands ? studioMoveAmount(pinned) : undefined;
    const moved = moves ? studioMovement(lib.moves, d.sMove, { sections, instruments, patterns, trace, form, sung: hook.strategy != 'groove' }, moves) : 'still';
    moves === 0 && studioStill({ sections, instruments });

    const master = { mixRev: 4, reverbPre: .02, eq: [0, -1.5, -2], ...musicClone(lib.master), ...musicClone(palette.master || {}), ...(palette.eq ? { eq: palette.eq.slice() } : {}) };
    const pumps = studioPumpable(lib, instruments, patterns);
    pumps && studioPump(lib.pump, studioPumpOf(d, pinned), { sections, instruments, patterns, trace, master, scale, knobs: (d.knobs || {})[studioPumpPad] });

    arrangeTrace = Object.assign(trace, { studio: { loop: loop.id, hook: hook.id,
        strategy: hook.strategy, pocket: pocket.id, bass: bass.id, comp: comp.id, arp: arp.id, intro: intro.id, form: L.form.id, breakdown: breakdown.id, palette: palette.name, moved, ...(trace.builds && trace.builds.length ? { builds: trace.builds } : {}), ...(seams.size ? { seams: [...seams].join(' ') } : {}) } });
    return {
        v: 1, name: d.name, bpm: d.bpm, key, scale, parallel: false,
        beatsPerBar: 4, swing: d.swing, seed: d.variationSeed,
        instruments, patterns,
        sections, order: sections.map((s, i) => i), loop: 1, loopEnd: sections.length - 1,
        master,
        edit: { style: t.key, pinned, draws: d, palette: palette.name, ...(moves === undefined ? {} : { moves: true }), ...(pumps ? { pumps: true } : {}) },
    };
}

// a second voice under the tune: a tone of the chord a third to a sixth below, clear of the pads and of the tune as it
// rings. A plucked or struck one moves in the tune's rhythm; a sustained one (bars given) holds one note a chord, since
// its slow swell and release smear a moving line (overnight 9's ruling)
const studioHolds = ['spad', 'strings', 'brass', 'horns', 'warmpoly', 'polybrass', 'stringer'];
function studioSecond(tune, chordAt, key, pads, [lo, hi], ring, bars, own = 0)
{
    let last = null;
    const list = [], end = x => x.step + x.len + (ring ? 4 : 0);
    const slots = bars ? [...Array(bars).keys()].flatMap(b => chordAt(b).then ? [[b*16, 8], [b*16 + 8, 8]] : [[b*16, 16]]).map(([at, len]) =>
    {
        const over = tune.filter(x => x.step < at + len && end(x) > at);
        return { step: at, len, vel: .7, pitch: over.length ? Math.min(...over.map(x => x.pitch)) : (tune.find(x => x.step >= at) || tune[tune.length - 1] || { pitch: hi + 3 }).pitch };
    }) : tune;
    for (const x of slots)
    {
        const c = chordAt(x.step/16), tones = c.tones.map(p => studioMod(p + key, 12));
        // (a held tone lets go where the next chord comes in early)
        const push = bars ? pads.find(p => p.push && p.step > x.step && p.step < x.step + x.len) : null;
        push && (x.len = push.step - x.step);
        const here = [...pads, ...tune].filter(p => p.step < x.step + x.len + own && (tune.includes(p) ? end(p) : p.step + p.len) > x.step);
        const options = [3, 4, 5, 7, 8, 9].map(k => x.pitch - k).filter(p => tones.includes(studioMod(p, 12)) && p >= lo && p <= hi && !here.some(q => [1, 11].includes(studioMod(p - q.pitch, 12))));
        if (!options.length)
            continue;
        const pitch = options.sort((a, b) => (last === null ? 0 : Math.abs(a - last) + (bars && a == last ? 4 : 0) - Math.abs(b - last) - (bars && b == last ? 4 : 0)) || b - a)[0];
        list.push({ step: x.step, len: x.len, vel: x.vel*.8, pitch }), last = pitch;
    }
    return list;
}

// what is struck at one moment is for two hands (hands.reach, in half steps): five notes in each at most, no wider than that. Where it
// is not, the fewest of the chord's voices rest, the low ones first, then the replies' and the second voice's; never the tune's or the bass's. Two
// notes of the left hand too wide for it (a tenth over a chord whose third is a fourth) are rolled, the upper one a step late
function studioReach(parts, reach)
{
    const slots = ['bass', 'chords', 'arp', 'second', 'lead'], can = list =>
    {
        const p = list.map(x => x.pitch).sort((a, b) => a - b), hand = h => h.length < 6 && (!h.length || h[h.length - 1] - h[0] <= reach);
        return [...Array(p.length + 1).keys()].some(k => hand(p.slice(0, k)) && hand(p.slice(k)));
    };
    for (const x of parts.bass)
        parts.bass.some(y => y.step == x.step && x.pitch - y.pitch > reach) && x.len > 1 && (++x.step, --x.len);
    for (const step of new Set(slots.flatMap(k => parts[k].map(x => x.step))))
    {
        const at = k => parts[k].filter(x => x.step == step).sort((a, b) => a.pitch - b.pitch), all = slots.flatMap(at), spare = [...at('chords'), ...at('arp'), ...at('second')];
        if (can(all))
            continue;
        const sets = [...Array(1 << spare.length).keys()].map(n => spare.filter((x, i) => n >> i & 1)).sort((a, b) => a.length - b.length);
        const rest = new Set(sets.find(out => can(all.filter(x => !out.includes(x)))) || []);
        for (const k of ['chords', 'arp', 'second'])
            parts[k] = parts[k].filter(x => !rest.has(x));
    }
}

// a run of three or more hits on one drum, as in a fill, grows into its last one: no hand strikes them all alike. Ghost notes stay
// where they are, and a backbeat the run starts from stays a backbeat
function studioRise(row, hits)
{
    const runs = [], loud = x => x.vel >= .55;
    for (const x of hits.filter(loud).sort((a, b) => a.step - b.step))
    {
        const run = runs[runs.length - 1];
        run && x.step - run[run.length - 1].step <= 2 ? run.push(x) : runs.push([x]);
    }
    return [...hits.filter(x => !loud(x)), ...runs.flatMap(run =>
    {
        const keep = row == 'snare' && run[0].step%8 == 4 ? 1 : 0, n = run.length - keep;
        return run.length < 3 || n < 2 ? run : run.map((x, i) => i < keep ? x : { ...x, vel: x.vel*(.78 + .22*(i - keep)/(n - 1)) });
    })];
}

// a struck chord's top voice, which is a line somebody wrote (loops.top), sounds a little over the others
function studioCrown(chords)
{
    const at = new Map;
    for (const x of chords)
        at.set(x.step, [...at.get(x.step) || [], x.pitch]);
    return chords.map(x => (all => all.length < 3 ? x : { ...x, vel: x.vel*(x.pitch == Math.max(...all) ? 1.12 : .94) })(at.get(x.step)));
}

// a running arp's accents: the beat, the eighth, the sixteenth, and a slight swell over four bars. A bar of a few notes is a phrase: as written
function studioPulse(notes)
{
    const count = new Map, bar = x => Math.floor(x.step/16);
    for (const x of notes)
        count.set(bar(x), (count.get(bar(x)) || 0) + 1);
    return notes.map(x => count.get(bar(x)) < 6 ? x : { ...x, vel: Math.min(1, x.vel*(x.step%4 ? x.step%2 ? .84 : .92 : 1.06)*[.96, 1, 1.04, 1][bar(x)%4]) });
}

// how a player strikes a tune (touch: how much, 0 for a machine's): each phrase swells to its top and lets go after it, a note said
// again is said differently, and a short one off the beat is lighter. The written accents stay, and a phrase is as loud as it was
function studioTouch(notes, amount)
{
    if (!amount || !notes.length)
        return notes;
    const line = notes.slice().sort((a, b) => a.step - b.step), phrases = [[]];
    line.forEach((x, i) => { const p = line[i - 1]; p && x.step - p.step - p.len >= 4 && phrases.push([]); phrases[phrases.length - 1].push(x); });
    return phrases.flatMap(list =>
    {
        // (the top: the highest, the longest of those, and the last)
        const n = list.length - 1, top = list.reduce((a, x, i) => x.pitch > list[a].pitch || x.pitch == list[a].pitch && x.len >= list[a].len ? i : a, 0);
        const lean = [];
        list.forEach((x, i) =>
        {
            const at = amount*((i <= top ? top ? i/top : 1 : 1 - (i - top)/(n - top)) - (x.step%2 && x.len < 3 ? .4 : 0)), was = i && list[i - 1].pitch == x.pitch ? list[i - 1].vel + lean[i - 1] : null;
            lean.push(was !== null && Math.abs(x.vel + at - was) < .05 ? was - .05 - x.vel : at);
        });
        const mean = lean.reduce((a, b) => a + b, 0)/list.length;
        return list.map((x, i) => ({ ...x, vel: Math.max(.3, Math.min(1, x.vel + (n ? lean[i] - mean : 0))) }));
    });
}

// the end of a tune, for a break to remember: (bars, at) => its last bars at a place in the break, or its third and fourth, or null.
// notes: the whole tune, n bars of it. Only a phrase that stands by itself (nothing held or picked up into it, and not the
// opening's words again), and only over chords that take it: its long notes and its last one are theirs, nothing rubs them
function studioRecall(notes, n, chordAt, home, key)
{
    const from = (src, bars, at) => notes.filter(x => x.step >= src*16 && x.step < (src + bars)*16).map(x => ({ ...x, step: x.step + (at - src)*16, len: Math.min(x.len, (src + bars)*16 - x.step) }));
    const word = x => x.step + ':' + x.pitch, open = new Set(from(0, 4, 0).map(word));
    return (bars, at) =>
    {
        for (const src of bars > 2 ? [n - bars] : [n - 2, 2])
        {
            const list = from(src, bars, at), end = list[list.length - 1];
            if (src < 2 || list.length < 2 || notes.some(x => x.step < src*16 && (x.step + x.len > src*16 || x.step >= src*16 - 3)) || from(src, bars, 0).filter(x => open.has(word(x))).length > list.length*.6)
                continue;
            if (list.every(x =>
            {
                // (and the next bar's chord, where it is held into it)
                const pc = studioMod(x.pitch - key, 12), takes = c => c.tones.includes(pc) || x != end && x.len < 6 && home.includes(pc) && !c.tones.some(t => studioMod(pc - t, 12) == 1);
                return takes(chordAt(x.step/16)) && takes(chordAt((x.step + x.len - 1)/16));
            }))
                return list;
        }
        return null;
    };
}

// the voices that sound on past their written end, a beat or to the next chord (tools/proof.js reads them so)
const studioRings = ['pluck', 'bell', 'piano', 'mpiano', 'keys', 'vibes', 'marimba', 'kalimba', 'fmpiano'];

// NO RUB, the tune's notes being the tune: where a note of it and a voice of the chord sound a semitone apart (a major
// seventh, a minor ninth) for more than an eighth, that voice rests for that hit. An arp's note that rubs the chord or the
// tune moves to the nearest tone that does not, and stays under the tune.
// (still: a slow style, whose arp keeps one octave for a whole section; null: one keyboard)
// (alone: the song has no tune, only a word now and then; the arp leads, and does not duck under it)
function studioClean(parts, chordAt, key, rings, replies = false, alone = false, still = false)
{
    const meets = (v, x) => replies ? Math.min(v.step + v.len, x.step + x.len) - Math.max(v.step, x.step) : meet(v, 'arp', x, 'lead');
    const until = (x, slot) => { const end = x.step + x.len; return rings(slot) ? Math.max(end, Math.min(end + 4, (Math.floor((end - 1)/16) + 1)*16)) : end; };
    const meet = (a, sa, b, sb) => Math.min(until(a, sa), until(b, sb)) - Math.max(a.step, b.step);
    const rub = (a, b, step) =>
    {
        const lo = Math.min(a, b), m = studioMod(Math.abs(a - b), 12), c = chordAt(step/16);
        return m == 1 || m == 11 && !(c.intervals.includes(11) && studioMod(lo - key - c.root, 12) == 0);
    };
    // (a pushed chord counts from its first step: it lands bare on the tune's last word. And a voice of the chord above the tune rests under it: the tune is the top line)
    // (a voice above the tune goes an octave down, where the hit has room for it; on one keyboard as far as the F under middle C. In a
    // slow style a section may have no bass, and then a root stands under it: a fourth over that at least)
    const floor = still === null ? -4 : Math.max(-8, Math.min(...parts.chords.map(v => v.pitch)));
    for (const v of parts.chords)
        if (v.pitch - 12 >= floor && parts.lead.some(x => meet(v, 'chords', x, 'lead') > 0 && v.pitch > x.pitch))
        {
            const mates = parts.chords.filter(o => o != v && o.step < v.step + v.len && o.step + o.len > v.step);
            mates.every(o => { const d = Math.abs(o.pitch - v.pitch + 12); return d >= (o.pitch < -9 ? 5 : 3) && studioMod(d, 12) != 1 && studioMod(d, 12) != 11; }) && (v.pitch -= 12);
        }
    // (a voice that holds the very key the tune holds hides it: it goes an octave down where there is room; where there is none, and three others
    // carry the chord, it leaves that tone to the tune. Not on one keyboard, where the tune is the chord's own top)
    if (still !== null)
        parts.chords = parts.chords.filter(v =>
        {
            const over = parts.lead.filter(x => x.len >= 3 && x.pitch == v.pitch).reduce((sum, x) => sum + Math.max(0, Math.min(v.step + v.len, x.step + x.len) - Math.max(v.step, x.step)), 0);
            if (over < 3)
                return true;
            const mates = parts.chords.filter(o => o != v && o.step < v.step + v.len && o.step + o.len > v.step);
            if (v.pitch - 12 >= floor && mates.every(o => { const d = Math.abs(o.pitch - v.pitch + 12); return d >= (o.pitch < -9 ? 5 : 3) && studioMod(d, 12) != 1 && studioMod(d, 12) != 11; }))
                return v.pitch -= 12, true;
            return mates.filter(o => o.step <= v.step && o.step + o.len >= v.step + v.len).length < 3 || over < v.len*.4;
        });
    // (it rests while the tune is there: a held voice sounds up to the tune's note, and a pad's comes back after it)
    parts.chords = parts.chords.flatMap(v =>
    {
        const bad = parts.lead.filter(x => meet(v, 'chords', x, 'lead') > 0 && v.pitch > x.pitch || meet(v, 'chords', x, 'lead') > (v.push || v.len <= 2 && x.len >= 4 && x.step < v.step ? 0 : 2) && rub(v.pitch, x.pitch, v.push ? (Math.floor(v.step/16) + 1)*16 : Math.max(v.step, x.step)));
        if (!bad.length)
            return [v];
        const ring = rings('chords'), upTo = Math.min(...bad.map(x => x.step)) - (ring ? 4 : 0), from = Math.max(...bad.map(x => until(x, 'lead'))), end = v.step + v.len;
        return [...(upTo - v.step >= 4 ? [{ ...v, len: upTo - v.step }] : []), ...(!ring && !v.push && end - from >= 4 ? [{ ...v, step: from, len: end - from, vel: v.vel*.9 }] : [])];
    });
    // (the second voice's written lines were written over the chords, not over their ringing: a note that would rub against it, or against the tune,
    // for more than an eighth takes the nearest tone of the chord that does not)
    parts.second = (parts.second || []).flatMap(v =>
    {
        const near = [...parts.chords.map(x => [x, 'chords']), ...parts.lead.map(x => [x, 'lead'])].filter(([x, slot]) => meet(v, 'second', x, slot) > 2).map(([x]) => x), rubs = p => near.some(x => rub(p, x.pitch, v.step));
        if (!rings('chords') || !rubs(v.pitch))
            return [v];
        const c = chordAt(v.step/16), to = [-1, 1, -2, 2, -3, 3, -4, 4].map(k => v.pitch + k).find(p => c.pad.includes(studioMod(p - key, 12)) && !rubs(p));
        return to === undefined ? [] : [{ ...v, pitch: to }];
    });
    // (an arp over the tune goes under it a bar at a time, its figure whole)
    const bars = new Map;
    for (const v of parts.arp)
    {
        const bar = Math.floor(v.step/16), top = Math.min(...parts.lead.filter(x => meets(v, x) > 0).map(x => x.pitch));
        bars.set(bar, Math.max(bars.get(bar) || 0, !alone && top < v.pitch ? Math.ceil((v.pitch - top)/12) : 0));
    }
    // (one octave for a four-bar phrase where it can: the one most of its bars need)
    const usual = b => { const near = [0, 1, 2, 3].map(i => bars.get((b >> 2)*4 + i)).filter(x => x !== undefined).sort((x, y) => x - y); return near[near.length >> 1]; };
    const fold = new Map([...bars.keys()].map(b => [b, Math.max(bars.get(b), usual(b))]));
    // (and one octave while the chord stays: in a four-bar phrase a bar of it that goes down takes its neighbours over the chord along, where
    // they have the room. Not a reply, which is a word by itself)
    if (still === false && !replies)
    {
        const sits = (b, k) => parts.arp.every(v => Math.floor(v.step/16) != b || v.pitch - 12*k >= -5);
        for (let b = 0; fold.size && b <= Math.max(...fold.keys()); ++b)
        {
            const run = [b];
            while (run[run.length - 1]%4 < 3 && fold.has(run[run.length - 1]) && fold.has(run[run.length - 1] + 1) && !chordAt(b).then && chordAt(run[run.length - 1] + 1).text == chordAt(b).text) run.push(run[run.length - 1] + 1);
            // (the lowest octave any of them takes that all of them can, if it still clears the tune in each)
            let down = Math.max(...run.map(x => fold.get(x) || 0));
            while (down > 0 && !run.every(x => sits(x, down))) --down;
            run.length > 1 && run.every(x => down >= (bars.get(x) || 0)) && run.forEach(x => fold.set(x, down));
            b = run[run.length - 1];
        }
    }
    const lowest = Math.min(...parts.arp.map(v => v.pitch)), deep = still ? Math.min(Math.max(0, ...bars.values()), Math.max(0, Math.floor((lowest + 5)/12))) : null;
    // (a slow figure sent down for one low note of the tune may land on keys the pads are holding, where a bell is not heard:
    // then it takes the octave where most of it stands clear of them and of the tune)
    const holds = (p, v) => parts.chords.some(x => x.pitch == p && x.step <= v.step && x.step + x.len > v.step), clear = k => parts.arp.filter(v => !holds(v.pitch - 12*k, v) && !parts.lead.some(x => meets(v, x) > 0 && x.pitch < v.pitch - 12*k)).length;
    const whole = deep && parts.arp.filter(v => holds(v.pitch - 12*deep, v)).length >= parts.arp.length/2 ? [...Array(deep + 1).keys()].map(k => deep - k).reduce((a, b) => clear(b) > clear(a) ? b : a) : deep;
    parts.arp = parts.arp.map(v => ({ ...v, pitch: v.pitch - 12*(whole ?? fold.get(Math.floor(v.step/16))) }));
    const sunk = still ? new Set : new Set(parts.arp.filter(v => v.pitch < -5).map(v => Math.floor(v.step/16)));
    parts.arp = parts.arp.map(v => sunk.has(Math.floor(v.step/16)) ? { ...v, pitch: v.pitch + 12 } : v);
    // (and it leaves a chord that comes in early its moment)
    for (const at of new Set(parts.chords.filter(x => x.push).map(x => x.step)))
        parts.arp = parts.arp.filter(v => v.step < at || v.step >= (Math.floor(at/16) + 1)*16).map(v => v.step < at && v.step + v.len > at ? { ...v, len: at - v.step } : v);
    // (between two quick strikes of one note of the tune, the same note on the arp makes a stutter of its rhythm)
    const line = alone ? [] : parts.lead.slice().sort((a, b) => a.step - b.step), knock = (p, step) => line.some((x, i) => x.pitch == p && line[i + 1] && line[i + 1].pitch == p && x.step < step && step < line[i + 1].step && line[i + 1].step - x.step <= 4);
    const figure = new Map;
    for (const v of parts.arp) figure.set(Math.floor(v.step/16), (figure.get(Math.floor(v.step/16)) || 0) + 1);
    // (a run that would lose more than a quarter of its bar to a low tune is not left full of holes: each of those notes is
    // a tone of the figure under the tune, the nearest that is not its neighbour's. Not a reply, a slow figure or a hand of
    // the piano: there a note less is a breath)
    const topOf = v => alone ? Infinity : Math.min(...parts.lead.filter(x => meet(v, 'arp', x, 'lead') > 0 && meets(v, x) > 0).map(x => x.pitch)), lost = new Map;
    for (const v of parts.arp) v.pitch > topOf(v) && lost.set(Math.floor(v.step/16), (lost.get(Math.floor(v.step/16)) || 0) + 1);
    const runs = b => still === false && !replies && figure.get(b) >= 10 && lost.get(b) > figure.get(b)/4;
    const tones = new Map;
    for (const v of parts.arp) tones.set(Math.floor(v.step/16), (tones.get(Math.floor(v.step/16)) || new Set).add(studioMod(v.pitch, 12)));
    let said = null; // (the note before)
    parts.arp = parts.arp.sort((a, b) => a.step - b.step).flatMap((v, i, all) =>
    {
        const tune = parts.lead.filter(x => meet(v, 'arp', x, 'lead') > 0), pads = parts.chords.filter(x => meet(v, 'arp', x, 'chords') > 2), c = chordAt(v.step/16);
        const top = topOf(v), clean = p => !tune.concat(pads).some(x => rub(p, x.pitch, v.step)) && !knock(p, v.step);
        const pitch = v.pitch;
        const bar = Math.floor(v.step/16), under = top < Infinity && runs(bar) && (pitch > top || !clean(pitch)) ? [...Array(12).keys()].map(k => top - 1 - k).filter(p => p >= -7 && tones.get(bar).has(studioMod(p, 12)) && clean(p)) : [];
        if (under.length)
            return [{ ...v, pitch: said = under.find(p => p != said && !(all[i + 1] && all[i + 1].pitch == p)) ?? under[0] }];
        // (a note still over the tune is left out: folded down alone it would break the figure)
        if (pitch > top)
            return [];
        if (clean(pitch))
            return [{ ...v, pitch: said = pitch }];
        const near = [-1, 1, -2, 2, -3, 3, -4, 4, -5, 5].map(k => pitch + k).find(p => p <= top && p >= Math.min(-7, pitch) && c.pad.includes(studioMod(p - key, 12)) && clean(p));
        return near === undefined ? [] : [{ ...v, pitch: said = near }];
    });
    // (and where half of a slow figure is still on keys the pads hold, each of those is the chord's nearest tone that they do not)
    if (still && parts.arp.filter(v => holds(v.pitch, v)).length >= parts.arp.length/2)
        parts.arp = parts.arp.map((v, i, all) =>
        {
            const tune = parts.lead.filter(x => meet(v, 'arp', x, 'lead') > 0), pads = parts.chords.filter(x => meet(v, 'arp', x, 'chords') > 2), c = chordAt(v.step/16);
            const free = p => p <= topOf(v) && p >= 0 && !holds(p, v) && c.pad.includes(studioMod(p - key, 12)) && !tune.concat(pads).some(x => rub(p, x.pitch, v.step)) && !(all[i - 1] && all[i - 1].pitch == p);
            return holds(v.pitch, v) ? { ...v, pitch: [-1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -7, 7].map(k => v.pitch + k).find(free) ?? v.pitch } : v;
        });
    // (a bar of it with less than half its notes left is a stray note or two: none, then)
    parts.arp = parts.arp.filter(v => parts.arp.filter(x => Math.floor(x.step/16) == Math.floor(v.step/16)).length >= figure.get(Math.floor(v.step/16))/2);
}
