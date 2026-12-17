'use strict';

///////////////////////////////////////////////////////////////////////////////
// band.js - one builder for the band styles
//
// Synthwave, chiptune, drum and bass, ambient and lo-fi (styles.js)
// are each a table of choices given to musicBandStyle. Every band style has eight
// instrument slots:
//   0 kick, 1 snare, 2 hat, 3 percussion, 4 bass, 5 lead, 6 chords, 7 counter-melody
//
// HARMONY & VOICE LEADING:
//   Chords, bass, lead and counter-melody are generated as key-relative (`fixed: true`)
//   multi-bar patterns that know each section's exact chord progression (progA for
//   intro/verse/break/build, progB for chorus/drop). That keeps melodies in a singable
//   register, gives chords buttery voice leading, keeps bass deep across every chord,
//   and lets counter-melodies interlock with the lead's phrasing rests.
//
// ARRANGEMENT BY ENERGY:
//   Each section carries energy 1..4; parts enter at their style's threshold (`enter`),
//   drums step up from 2-bar calm to 2-bar busy grooves at energy >= 3, musical fills
//   lead into energy lifts, and sweeps shape intros, builds and breaks.
//
// Called from: styles.js.
///////////////////////////////////////////////////////////////////////////////

// a voice's own gain in a style's slot (instrument.trim), by the table
// (a piano is heard on the synth piano unless samples are asked for: its level there)
const bandLevel = (style, slot, type) => typeof bandBalance != 'undefined' && bandBalance[style]?.[slot]?.[type == 'piano' ? 'mpiano' : type] || 1;
const bandSlots = ['kick', 'snare', 'hat', 'perc', 'bass', 'lead', 'chords', 'counter'];
const bandColours = ['var(--kick)', 'var(--snare)', 'var(--hat)', 'var(--perc)', 'var(--bass)', 'var(--lead)', 'var(--pad)', 'var(--counter)'];

const bandRange = (rng, r) => Array.isArray(r) ? musicRange(rng, r[0], r[1]) : r;

// REGISTERS BY ABSOLUTE PITCH (writeRev 2). Notes are [step, degree, length, velocity,
// accidental?]; pitchOf gives a note's sounding pitch (semitones from A3); moving a note
// by n degrees moves it an octave.
// the whole line by octaves, its median nearest a target pitch
function bandRegister(notes, pitchOf, n, target)
{
    if (!notes.length)
        return;
    const sorted = notes.map(pitchOf).sort((a, b) => a - b), k = Math.round((target - sorted[sorted.length >> 1])/12);
    notes.forEach(x => x[1] += k*n);
}
// DEVELOPMENT (writeRev 2): an 8-bar lead's notes ([step, degree, length, velocity]) varied
// for a section's return, over its chords (roots as degrees, a chord a bar, looping).
// the nearest degree to d that is a tone of the chord on root r
const bandSnap = (d, r, n) => { for (const k of [0, -1, 1, -2, 2]) { const t = (((d + k - r)%n) + n)%n; if (t == 0 || t == 2 || t == 4) return d + k; } return d; };
// sequence: bars 5-8 restate bars 1-4 a degree up or down, on-beat notes taken to the chord;
// ornament: a long note before a leap gives its last eighth to a passing step; ending: bars
// 7-8 settle on one long chord tone (a breath before the next section); close: bar 8 lands on
// the tonic triad (over a section's closing tonic); hook: bars 1-2 and
// 5-6 take another lead's opening two bars (the verse's hook in the chorus), fitted to these chords
function bandVary(notes, how, o, extra)
{
    const bs = o.barSteps, n = o.scaleLength, half = 4*bs, chordOf = step => o.chords[Math.floor(step/bs) % o.chords.length];
    const fit = x => (x[0] % 4 == 0 ? [x[0], bandSnap(x[1], chordOf(x[0]), n), ...x.slice(2)] : [...x]);
    let out = notes.map(x => [...x]);
    if (how == 'sequence')
        out = out.filter(x => x[0] < half).concat(out.filter(x => x[0] < half).map(x => fit([x[0] + half, x[1] + extra, ...x.slice(2)])));
    else if (how == 'hook')
    {
        const own = out.filter(x => (x[0] % half) >= 2*bs), mean = list => list.reduce((s, x) => s + x[1], 0)/list.length;
        // (by octaves to sit with this lead's own notes)
        const lift = own.length && extra.length ? n*Math.round((mean(own) - mean(extra))/n) : 0;
        const cell = extra.filter(x => x[0] < 2*bs).map(x => [x[0], x[1] + lift, ...x.slice(2)]);
        out = own.concat(cell.map(fit), cell.map(x => fit([x[0] + half, ...x.slice(1)])));
    }
    else if (how == 'ornament')
        out = out.flatMap((x, k) =>
        {
            const next = out[k + 1];
            return next && x[2] >= 4 && next[0] == x[0] + x[2] && Math.abs(next[1] - x[1]) >= 2 ?
                [[x[0], x[1], x[2] - 2, x[3]], [x[0] + x[2] - 2, x[1] + Math.sign(next[1] - x[1]), 2, +(x[3]*.85).toFixed(2)]] : [x];
        });
    else if (how == 'close')
    {
        // a close: bars 1-7 as written (cut at bar 8), then bar 8's downbeat on a tone of the
        // tonic triad nearest the line's last note, a bar less a breath (the section's last
        // chord is the tonic: bandStage's closes)
        const keep = out.filter(x => x[0] < 7*bs).map(x => [x[0], x[1], Math.min(x[2], 7*bs - x[0]), ...x.slice(3)]), last = keep[keep.length - 1];
        out = last ? keep.concat([[7*bs, bandSnap(last[1], 0, n), bs - 2, last[3]]]) : out;
    }
    else if (how == 'period')
    {
        // a PERIOD (overnight 4, t.periods): the close's bar 8 (on the tonic triad), and bar 4's
        // downbeat on a tone of the half cadence's triad (extra: its degree, the fifth) nearest
        // the line's note before it, a bar less a breath: the question asked, then answered
        out = bandVary(out, 'close', o);
        const before = out.filter(x => x[0] < 3*bs), last = before[before.length - 1];
        if (last)
        {
            const rest = out.filter(x => x[0] >= 4*bs);
            before.forEach(x => x[2] = Math.min(x[2], 3*bs - x[0]));
            out = before.concat([[3*bs, bandSnap(last[1], extra, n), bs - 2, last[3]]], rest);
        }
    }
    else if (how == 'ending')
    {
        const keep = out.filter(x => x[0] < 6*bs), last = keep[keep.length - 1];
        out = last ? keep.concat([[6*bs, bandSnap(last[1], chordOf(6*bs), n), bs + bs/2, last[3]]]) : out;
        last && (last[2] = Math.min(last[2], 6*bs - last[0]));
    }
    return out.sort((a, b) => a[0] - b[0]);
}

// the whole line down by octaves until its top is at or under a ceiling
function bandCeiling(notes, pitchOf, n, ceiling)
{
    for (let k = 0; k < 3 && notes.length && Math.max(...notes.map(pitchOf)) > ceiling; ++k)
        notes.forEach(x => x[1] -= n);
}
// a pad's notes under the lead: each note by octaves into [lo, the lowest lead note sounding
// with it - gap] (a chord's tones fold one by one: the voicing reorders, its pitch classes
// stay); a note that cannot fit above lo leaves the voicing (the chord thins under a low
// melody rather than crowd it). The pad repeats every padSteps under a longer lead, so a
// note's lead is every pass of it.
// THE LEAD AGAINST ITS HARMONY (overnight 3, writeRev 2): a lead note that holds (a dotted
// eighth or more, or an eighth on a beat) a semitone from a pad or bass note sounding under its
// first two beats is
// the rub the user heard as "out of key" (Synthwave: 12% of the lead's time, tools/clash.js).
// Two cases. The lead is the odd one out (not a tone of the bar's triad): it moves by the
// smallest scale step to a triad tone that rubs with nothing. The pad's colour is (the lead is
// on a triad tone; the pad's seventh or ninth sits a semitone off): that pad note goes, in that
// bar of the pattern. Whole-step colours (ninths over the root, sixths) are left as they are,
// and so are short passing notes. The pads repeat every padSteps under the lead.
// pitchOf(inst, x): a note's pitch; chords: the bar's chord degrees; pads: a note list.
function bandConsonant(lead, pads, chords, pitchOf, o, scale, key, padSteps)
{
    const n = scale.length, pc = p => ((Math.round(p) % 12) + 12) % 12, semi = (a, b) => { const d = (a - b + 12) % 12; return d == 1 || d == 11; };
    // what sounds under a lead note's first two beats (the pads repeat every padSteps)
    const sounding = (list, at, len) => { const a = at % padSteps, b = a + len; return list.filter(y => y[0] < b && a < y[0] + y[2]); };
    const beat = o.barSteps/o.beats;
    for (const x of lead)
    {
        if (!(x[2] >= .75*beat || x[2] >= beat/2 && x[0] % beat == 0))
            continue;
        const bar = Math.floor(x[0]/o.barSteps), chord = chords[bar % chords.length];
        // (the triad as the chord writer voices it: scale steps 0 2 4, or 0 1 3 in a five-note scale)
        const triad = blockVoicingTones('triad', n).map(k => pc(key + harmonySemitone(scale, chord + k)));
        // (against the chords part only, the pads and the bar's triad, not the bass line: a
        // bass reroll must leave the melody as it was (the tool's contract); the bass mostly
        // plays the triad's root, which is counted)
        const span = Math.min(x[2], 2*beat), padNow = sounding(pads, x[0], span);
        const around = [...padNow.map(y => pc(pitchOf(6, y))), ...triad];
        const p = pc(pitchOf(5, x));
        if (!around.some(q => semi(p, q)))
            continue;
        if (triad.includes(p))
        {
            // the pad's colour rubs: drop the pad notes a semitone off, but never the root (in a
            // scale whose triad holds a semitone, in-sen's, its other tone goes under a held lead)
            for (const y of padNow)
                if (semi(p, pc(pitchOf(6, y))) && pc(pitchOf(6, y)) != triad[0])
                    pads.splice(pads.indexOf(y), 1);
            continue;
        }
        // a landing place rubs with no pad tone and not with the chord's root: a triad tone if one
        // does, else any scale tone that does (in a scale whose triad holds a semitone, in-sen's,
        // no triad tone may; a neighbour that sits clear is the better note there)
        const clear = q => !padNow.some(r => semi(q, pc(pitchOf(6, r)))) && !semi(q, triad[0]);
        let landed = false;
        for (const needTriad of [true, false])
            for (const step of [-1, 1, -2, 2])
            {
                if (landed)
                    break;
                const y = [...x];
                y[1] += step, y.length > 4 && (y[4] = 0);
                const q = pc(pitchOf(5, y));
                if ((!needTriad || triad.includes(q)) && clear(q))
                    x[1] = y[1], x.length > 4 && (x[4] = 0), landed = true;
            }
    }
}

// open (overnight 5, a sustained voice): then, below C4 (pitch 3), no two notes struck together a
// tone or less apart; the upper goes up an octave if it still sits under the lead, else it is left
// out
function bandUnder(notes, pitchOf, n, lo, lead, leadPitch, padSteps, leadSteps, gap, open = false)
{
    const keep = notes.filter(x =>
    {
        let floor = Infinity;
        for (let at = 0; at < leadSteps; at += padSteps)
            for (const y of lead)
                y[0] < at + x[0] + x[2] && at + x[0] < y[0] + y[2] && (floor = Math.min(floor, leadPitch(y)));
        const hi = floor - gap;
        while (pitchOf(x) < lo)
            x[1] += n;
        while (pitchOf(x) > hi && pitchOf(x) - 12 >= lo)
            x[1] -= n;
        x.hi = hi;
        return pitchOf(x) <= hi;
    });
    const drop = new Set;
    if (open)
        for (const step of new Set(keep.map(x => x[0])))
        {
            const chord = keep.filter(x => x[0] == step);
            for (let pass = 0; pass < 8; ++pass)
            {
                const live = chord.filter(x => !drop.has(x)).sort((a, b) => pitchOf(a) - pitchOf(b));
                const k = live.findIndex((x, i) => i && pitchOf(x) - pitchOf(live[i - 1]) <= 2 && pitchOf(live[i - 1]) < 3);
                if (k < 0)
                    break;
                const x = live[k];
                if (pitchOf(x) + 12 <= x.hi)
                    x[1] += n;
                else
                    drop.add(x); // (a held tone alone rather than a held second)
            }
        }
    const kept = keep.filter(x => !drop.has(x));
    kept.forEach(x => delete x.hi);
    notes.length = 0;
    notes.push(...kept);
}

// THE KITS (overnight 3): a kit is a preset, the kick, snare and hat voices and their knob
// ranges, drawn as one so they belong together. A style lists the kits it draws from with
// weights (t.kits); 'style' keeps the style's own drum sounds. The kit is drawn from its own
// seed (the drums' seed), so every other draw of a song is what it was. The style's volume,
// pan and effects for each slot stay; the kit gives the type and knobs. The kit's hat is in a
// choke group, so a hat cuts the last one's ring (an open hat closed by the next hit).
const bandKits =
{
    // 808-style: a long round kick, a soft snare, metallic darker hats
    boom:  { kick: { type: 'boomkick', knobs: [[.15, .6], [.3, .62], [.2, .6]] },
             snare: { type: 'boomsnare', knobs: [[.25, .7], [.4, .85], [.3, .7]] },
             hat: { type: 'ahat', knobs: [[.02, .14], [.3, .58], [.7, .95]] } },
    // 909-style: a hard short kick, a noisy bright snare, bright hats
    punch: { kick: { type: 'punchkick', knobs: [[.3, .7], [.2, .55], [.5, .92]] },
             snare: { type: 'punchsnare', knobs: [[.3, .7], [.5, .9], [.3, .7]] },
             hat: { type: 'ahat', knobs: [[.02, .14], [.6, .9], [.35, .62]] } },
    // acoustic, by its modes (synth.js THE WOOD KIT): a felt kick, a snare by stick or brush, and
    // toms like timpani; it takes a tom snare and a tom percussion slot as well,
    // and leaves the hats (a shaker, or the style's own) alone
    wood:  { kick: { type: 'woodkick', knobs: [[.2, .7], [.3, .7], [.2, .6]] },
             snare: { type: 'woodsnare', knobs: [[.3, .7], [.3, .7], [.1, .9]], takes: ['asnare', 'tom'] },
             perc: { type: 'woodtom', knobs: [[.2, .7], [.4, .8], [.3, .7]], takes: ['tom'] } },
    // overnight 4: a studio kit, the felt kick under a recorded snare and hats (CC0 VCSL samples;
    // each on its synthesized voice without its pack)
    studio: { kick: { type: 'woodkick', knobs: [[.25, .6], [.3, .6], [.3, .6]] },
             snare: { type: 'kitsnare', knobs: [[.4, .6], [.4, .6], [.4, .6]] },
             hat: { type: 'kithat', knobs: [[.02, .1], [.4, .7], [.4, .7]] } },
};
const bandKitSlots = ['kick', 'snare', 'hat', 'perc'];
// a tom for the fills, of either kind
// the chord voices that hold: their chords are opened out (overnight 5)
const bandSustained = ['spad', 'strings', 'brass'];
const bandTom = type => type == 'tom' || type == 'woodtom';
// a kit takes a slot only where the style plays the plain drum there (a shaker for a hat or a
// tom for a snare is the style's own choice, and stays)
const bandKitFamily = { kick: 'akick', snare: 'asnare', hat: 'ahat' };
const bandKitTakes = (t, kit, slot) =>
{
    const own = t.sounds[slot] && (Array.isArray(t.sounds[slot]) ? t.sounds[slot] : [t.sounds[slot]]);
    const k = bandKits[kit] && bandKits[kit][slot];
    return !!(k && own && (k.takes || [bandKitFamily[slot]]).includes(own[0].type));
};
// the kit a song draws: a name in bandKits, or 'style'
function bandKit(t, drumSeed)
{
    return t.kits ? blockWeighted(musicSeeded((drumSeed ^ 0x6B17) || 1), t.kits) : 'style';
}
// a slot's sound options: the kit's, or the style's
function bandKitSound(t, kit, slot)
{
    const own = t.sounds[slot] && (Array.isArray(t.sounds[slot]) ? t.sounds[slot] : [t.sounds[slot]]);
    const k = bandKitTakes(t, kit, slot) ? bandKits[kit][slot] : null;
    if (!k)
        return own;
    const { takes, ...sound } = k;
    return [{ ...own[0], ...sound, ...(slot == 'hat' ? { chokeGroup: 1 } : {}) }];
}

function bandSound(rng, options)
{
    if (!options)
        return null;
    const list = Array.isArray(options) ? options : [options], pick = musicInt(rng, list.length);
    return { pick, knobs: list[pick].knobs.map(r => bandRange(rng, r)) };
}

// THE STAGED ARRANGEMENT (writeRev 2): which parts play where in one section. The style's
// thresholds (on: its enter table) still say which parts a section's energy allows; within the
// section, parts enter across 4-bar blocks (a first verse opens with at most kick, bass, chords
// and lead; hats, snare and the counter-line join a block in), a second verse drops the
// counter-line, a break subtracts (the pads and the counter-line alone, then bass and hats), the
// last section thins before the loop's return, and a fill leads into every peak and into the
// return. s: { kind, energy, bars, i, form, on, put, isPeak, busyRows, calmRows, fillSnare,
// fillPerc, crashPerc, bass, lead, chords, counter }
function bandStage(s)
{
    const { kind, energy, bars, i, form, on, put } = s, prev = form[i - 1], next = form[i + 1];
    const block = bars >= 8 ? 4 : bars >> 1, firstOfKind = !form.slice(0, i).some(f => f.kind == kind), last = i == form.length - 1;
    const peak = f => f && (f.kind == 'chorus' || f.kind == 'drop');
    // (overnight 3: a song that drew no fills has none; the staging ignored the draw before)
    const fillHere = s.fills !== false && bars > 1 && (peak(next) || last || (next && next.energy > energy));
    // each part's [from, to] bars in the section (null: silent)
    const span = {};
    for (const slot of bandSlots)
        span[slot] = on(slot, energy) ? [0, bars] : null;
    const enterAt = (slot, at) => span[slot] && (span[slot][0] = at);
    const exitAt = (slot, at) => span[slot] && (span[slot][1] = at);
    // (a style with no pads (Chiptune): the bass takes their place, from the top of an intro
    // and a break, where the pads would have held the harmony alone)
    if (kind == 'intro')
    {
        (s.noPads ? ['kick', 'hat', 'snare'] : ['bass', 'kick', 'hat', 'snare']).forEach(slot => enterAt(slot, block));
        bars >= 8 ? enterAt('lead', block) : (span.lead = null); // (a lead in the intro: a tease, its second half)
        // (overnight 5: an 8-bar intro develops: if nothing would enter half way, at this energy,
        // the hats and the lead's tease come in there)
        if (bars >= 8 && !bandSlots.some(slot => span[slot] && span[slot][0] >= block))
            span.hat = [block, bars], span.lead = [block, bars];
    }
    else if (kind == 'verse')
        firstOfKind ? ['hat', 'snare', 'perc', 'counter'].forEach(slot => enterAt(slot, block)) : (span.counter = null);
    else if (kind == 'build')
        ['snare', 'perc', 'counter'].forEach(slot => enterAt(slot, block));
    else if (kind == 'break')
    {
        for (const slot of ['kick', 'snare', 'perc', 'lead'])
            span[slot] = null;
        span.counter = [0, bars];
        span.bass = [s.noPads ? 0 : block, bars], span.hat = [block, bars];
        // (a style's own break: parts that stay through it (t.breakKeeps), where its energy allows)
        for (const slot of s.breakKeeps || [])
            on(slot, Math.max(energy, 2)) && (span[slot] = [0, bars]);
    }
    else if (kind == 'outro')
        ['kick', 'snare', 'hat', 'perc', 'counter'].forEach(slot => exitAt(slot, block));
    if (peak(s) && firstOfKind)
        enterAt('counter', block);
    // (a bed under the whole song: lo-fi's vinyl crackle plays wherever its energy allows,
    // never staged out)
    s.percBed && on('perc', energy) && (span.perc = [0, bars]);
    if (last && peak(s) && bars >= 8)
        exitAt('counter', bars - block), exitAt('perc', bars - block);
    // (overnight 3: with no counter-line there to thin (and a bed that stays), the hats leave the
    // last block instead, so something always thins before the ending)
    if (last && peak(s) && bars >= 8 && !span.counter)
        exitAt('hat', bars - block);
    // A CLOSE (the overnight-2 audit: no tonic close in 9 of 10 songs): a peak going down to a
    // lower section, and the song's last section before the loop, end their last 4-bar block on
    // the tonic (chords and bass), the lead landing on the tonic triad at its last downbeat and
    // the counter-line out for that bar. Only where the lead plays whole 8-bar phrases there.
    // (a drifting style closes only its last section: t.closeLast)
    const closing = s.close && bars >= 8 && bars % 8 == 0 && span.lead && span.lead[0] % 8 == 0 &&
        (last || (!s.closeLast && peak(s) && next && next.energy < energy));
    closing && span.counter && exitAt('counter', Math.min(span.counter[1], bars - 1));
    // A PERIOD (overnight 4; a style that writes them, t.periods: Adventure): a verse whose lead
    // plays whole 8-bar phrases asks and answers in every one: its first 4 bars end on the
    // fifth (a half cadence: s.half's chords and bass), its second 4 on the tonic (the close's)
    const period = s.half && kind == 'verse' && bars % 8 == 0 && span.lead && span.lead[0] % 8 == 0 && span.lead[1] == bars;

    for (const k of [0, 1, 2, 3])
    {
        const slot = bandSlots[k], row = (energy >= 3 ? s.busyRows : s.calmRows)[k], fill = k == 1 ? s.fillSnare : k == 3 ? s.fillPerc : -1;
        const [from, to] = span[slot] || [bars, bars];
        if (fillHere && fill >= 0 && (k == 1 || span[slot]))
            put(row, from, Math.min(to, bars - 1)), put(fill, bars - 1);
        else
            put(row, from, to);
    }
    // a crash entering a peak from below (unless the percussion slot is playing there)
    if (peak(s) && prev && prev.energy < energy && s.crashPerc >= 0 && !(span.perc && span.perc[0] == 0))
        put(s.crashPerc, 0, 1);
    // (a pitched part entering inside its cycle starts there: s.from rotates its pattern, so
    // its bars meet the section's chords, and the counter-line the lead's rests, as written)
    for (const slot of ['bass', 'chords', 'counter'])
    {
        if (!span[slot])
            continue;
        const [from, to] = span[slot], closer = closing && slot != 'counter' ? s.close[slot == 'bass' ? 'bassPattern' : 'chordsPattern'] : -1;
        if (period && slot != 'counter' && from % 4 == 0)
        {
            const key = slot == 'bass' ? 'bassPattern' : 'chordsPattern';
            for (let b = from; b < to; b += 4)
                put(b % 8 < 4 ? s.half[key] : s.close[key], b, Math.min(to, b + 4));
        }
        else
            closer >= 0 && to == bars && from <= bars - 4 ? (put(s.from(s[slot], from), from, bars - 4), put(closer, bars - 4, bars)) : put(s.from(s[slot], from), from, to);
    }
    // the lead: as written the first time a section kind comes, its return varied after that (a
    // verse in sequence, a chorus ornamented, both from the third time), and the second half of
    // a long section ending settled
    if (span.lead)
    {
        const [from, to] = span.lead, times = form.slice(0, i).filter(f => f.kind == kind).length;
        const name = kind == 'build' || !times ? 'base' : times == 1 ? (peak(s) ? 'orn' : 'seq') : 'seqOrn';
        if (period)
            for (let b = from; b < to; b += 8)
                put(s.leads[name + 'Period'], b, Math.min(to, b + 8));
        else if (closing)
            to - from > 8 ? (put(s.leads[name], from, to - 8), put(s.leads[name + 'Close'], to - 8, to)) : put(s.leads[name + 'Close'], from, to);
        else if (to - from > 8)
            put(s.from(s.leads[name], from), from, from + 8), put(s.leads[name + 'End'], from + 8, to);
        else
            put(s.from(s.leads[name], from), from, to);
    }
    return { closing, period };
}

function musicBandStyle(t)
{
    const sound = slot => t.sounds[slot] && (Array.isArray(t.sounds[slot]) ? t.sounds[slot] : [t.sounds[slot]]);
    // a song's drum sounds under its kit: the kit's types, with knobs from the kit's own seed
    const kitSounds = d =>
    {
        // (a song drawn before the kits has none: its own sounds, as it always had)
        const kit = d.kit || 'style';
        if (kit == 'style' || !bandKits[kit])
            return { kit: 'style', drums: d.drumSounds };
        const krng = musicSeeded((d.drumSeed ^ 0x51A7) || 1);
        return { kit, drums: d.drumSounds.map((s, i) => s && bandKitTakes(t, kit, bandSlots[i]) ?
            { pick: 0, knobs: bandKits[kit][bandSlots[i]].knobs.map(r => bandRange(krng, r)) } : s) };
    };

    const parts =
    {
        drums: rng => (drumSeed => ({
            drumSeed,
            kit: bandKit(t, drumSeed), // (from the seed: no draw spent)
            groove: blockWeighted(rng, t.drums.grooves),
            hats: blockWeighted(rng, t.drums.hats),
            drumDensity: bandRange(rng, t.drums.density),
            fills: rng() < (t.drums.fills ?? .65),
            drumSounds: [0, 1, 2, 3].map(i => bandSound(rng, t.sounds[bandSlots[i]])),
        }))(musicInt(rng, 1e9)),
        bass: rng => ({
            bassSeed: musicInt(rng, 1e9),
            bassMethod: blockWeighted(rng, t.bass.methods),
            bassDensity: bandRange(rng, t.bass.density),
            bassSound: bandSound(rng, t.sounds.bass),
        }),
        melody: rng => ({
            melodySeed: musicInt(rng, 1e9),
            melodyA: blockWeighted(rng, t.melody.methods),
            melodyB: blockWeighted(rng, t.melody.methods),
            melodyDensity: bandRange(rng, t.melody.density),
            counterMethod: blockWeighted(rng, t.counter ? t.counter.methods : { gaps: 2, arpeggio: 2 }),
            counterDensity: bandRange(rng, t.counter ? t.counter.density : .45),
            leadSound: bandSound(rng, t.sounds.lead),
            counterSound: bandSound(rng, t.sounds.counter),
            leadOctave: musicPick(rng, t.melody.octaves || [0]),
        }),
        chords: rng => ({
            chordSeed: musicInt(rng, 1e9),
            mood: musicPick(rng, t.moods),
            chordRhythm: blockWeighted(rng, t.chords.rhythms),
            voicing: blockWeighted(rng, t.chords.voicings),
            chordSound: bandSound(rng, t.sounds.chords),
        }),
        // (overnight 6: a planned song's form is a journey, with its opening and the plan's seed: arrange.js)
        form: (rng, d) => t.writeRev >= 3 && (!d || d.writeRev >= 3) ? arrangeForm(rng, t) : ({
            form: musicPick(rng, t.forms).map(([kind, energy]) => ({ kind, energy, bars: musicPick(rng, t.bars[kind] || [8]) })),
        }),
    };

    return {
        name: t.name,
        scales: t.scales, beats: t.beats || [4], // (overnight 8: what a song can draw, for the core checks)
        drumFeel: t.drums.feel || null, // (overnight 5: the drums' feel table, if the style plays one)
        palettes: t.palettes || null, // (overnight 9: its curated palettes, styles.js)
        parts,
        partInstruments: { drums: [0, 1, 2, 3], bass: [4], melody: [5, 7, 9], chords: [6, 10] },
        voices: { core: [4, 5, 6], lines: t.lines, spare: [10, 9, 3] }, // (overnight 10: bass, lead, chords; counter, second voice and bed take turns; past 9 parts the bed, then the second voice, then the perc leave: generate.js)
        rows: bandSlots.map((s, i) => [s == 'counter' ? 'counter' : s, [i], bandColours[i]]).concat([['voice 2', [9], 'var(--counter)'], ['bed', [10], 'var(--pad)']]), // (the last two where a song has them)
        euclidRows: ['kick', 'snare', 'hat', 'perc', 'bass'],

        draw(pinned, rng)
        {
            const m = t.master;
            const master = {
                drive: bandRange(rng, m.drive),
                echoSteps: musicPick(rng, m.echoSteps),
                echoFeedback: bandRange(rng, m.echoFeedback),
                reverbSize: bandRange(rng, m.reverbSize),
                reverbDamp: bandRange(rng, m.reverbDamp ?? .5),
                tone: bandRange(rng, m.tone ?? 1),
                wobble: bandRange(rng, m.wobble ?? 0),
                echoPump: m.echoPump ?? 0,
            };
            if (m.echoTone != undefined)
                master.echoTone = bandRange(rng, m.echoTone);
            if (m.reverbCut != undefined)
                master.reverbCut = bandRange(rng, m.reverbCut);
            // Pass 3: a style that opts in draws its songs with the revised mix (no random
            // draw is spent, so every other choice is the same as before)
            if (t.voiceRev)
                master.mixRev = 4, master.reverbPre = .02, master.eq = [0, -1.5, -2]; // overnight 4: the master bus; overnight 9: its fourth revision (effects.js effectMasterSteps)
            // (overnight 4: how hard the bus compressor works, from a seed of the drive's own
            // draw: no draw spent)
            if (m.glue)
                master.glue = +bandRange(musicSeeded((Math.floor(master.drive*1e6) ^ 0x6105) || 1), m.glue).toFixed(3);
            // (overnight 3: a style's sampler character, master.dusty, from a seed of the drive's
            // own draw: no draw spent)
            // (a style that sits quieter: its finish's target, in dB, no draw spent)
            if (m.loudness)
                master.loudness = m.loudness;
            if (m.dusty)
                master.dusty = +bandRange(musicSeeded((Math.floor(master.drive*1e6) ^ 0xD057) || 1), m.dusty).toFixed(3);
            const d = {
                ...(t.voiceRev ? { voiceRev: t.voiceRev } : {}),
                ...(t.writeRev ? { writeRev: t.writeRev } : {}), // (no random draw spent)
                name: musicName(rng),
                bpm: pinned.bpm ?? musicInt(rng, t.bpm[1] - t.bpm[0] + 1) + t.bpm[0],
                key: pinned.key ?? musicInt(rng, 12) - 5,
                scale: pinned.scale ?? musicPick(rng, t.scales),
                beats: musicPick(rng, t.beats || [4]),
                swing: rng() < (t.swing ? t.swing[0] : 0) ? musicRange(rng, t.swing[1], t.swing[2]) : 0,
                variationSeed: musicInt(rng, 1e6),
                master,
                ...parts.drums(rng), ...parts.bass(rng), ...parts.melody(rng), ...parts.chords(rng), ...parts.form(rng),
                knobs: {}, vols: {}, euclid: {},
            };
            // (overnight 9: the song's palette, from its variation seed: no draw spent; its EQ for the master's)
            if (t.palettes)
            {
                const pal = t.palettes[musicInt(musicSeeded((d.variationSeed ^ 0x9A1E7) || 1), t.palettes.length)];
                d.palette = pal.name;
                pal.eq && master.mixRev >= 4 && (master.eq = [...pal.eq]);
            }
            return d;
        },

        build(d, pinned)
        {
            const scale = musicScales[d.scale] || musicScales.minor, n = scale.length, beats = d.beats,
                barSteps = beats * 4, o = { barSteps, beats, scaleLength: n };
            // THE REVISED WRITING (writeRev 2, a style that opts in; overnight 2, slice 1): the same
            // draws, then registers by absolute pitch and a staged arrangement (bandRevise)
            const v2 = d.writeRev >= 2;

            // instruments from drawn sounds
            const kit = kitSounds(d), drawn = [...kit.drums, d.bassSound, d.leadSound, d.chordSound, d.counterSound];
            // (overnight 9: a palette's sounds: where the drawn one is another, the palette's, each knob as far
            // through its own range as the drawn knob was through the drawn sound's, so a reroll of the part
            // still moves it; a knob the drawn sound held fixed, from a seed of the slot's and its part's: no draw spent)
            const pal = t.palettes && d.palette && t.palettes.find(p => p.name == d.palette);
            pal && [['bass', 4], ['lead', 5], ['chords', 6], ['counter', 7]].forEach(([slot, i]) =>
            {
                const list = sound(slot), k = pal[slot] && list ? list.findIndex(o => o.type == pal[slot]) : -1;
                if (k >= 0 && drawn[i] && drawn[i].pick != k)
                {
                    const prng = musicSeeded(((d.variationSeed + 7919*i + (i == 4 ? d.bassSeed : i == 6 ? d.chordSeed : d.melodySeed)) ^ 0x9A1E7) || 1), was = list[Math.min(drawn[i].pick, list.length - 1)].knobs;
                    drawn[i] = { pick: k, knobs: list[k].knobs.map((r, j) =>
                    {
                        const o = was[j], v = drawn[i].knobs[j];
                        if (!Array.isArray(r) || !Array.isArray(o) || !(o[1] > o[0]) || !Number.isFinite(v))
                            return bandRange(prng, r);
                        return +(r[0] + Math.min(1, Math.max(0, (v - o[0])/(o[1] - o[0])))*(r[1] - r[0])).toFixed(3);
                    }) };
                }
            });
            const instruments = bandSlots.map((slot, i) =>
            {
                const options = i < 4 ? bandKitSound(t, kit.kit, slot) : sound(slot), s = drawn[i];
                if (!options || !s)
                    return { type: 'none', vol: 0 };
                // (rhythm: a sound's own chord rhythm, read below; not an instrument field)
                const { knobs, type, rhythm, ...rest } = options[Math.min(s.pick, options.length - 1)];
                const inst = { type, knobs: (d.knobs && d.knobs[i]) || s.knobs, ...rest };
                // (the revised writing places the lead by absolute pitch instead: bandRegister)
                slot == 'lead' && (inst.octave = (inst.octave || 0) + (v2 ? 0 : d.leadOctave));
                // the voice revision rides in the draws: a song drawn before Pass 3 keeps its
                // first voices through every reroll, volume change and repin
                d.voiceRev && (inst.voiceRev = d.voiceRev);
                // (overnight 6: every voice a slot may draw set to one level: balance-table.js)
                const trim = d.writeRev >= 3 ? bandLevel(t.key, i, type) : 1;
                trim != 1 && (inst.trim = trim);
                return inst;
            });

            // (overnight 4: a chord sound may play one rhythm of its own, the sampled strings
            // held: no draw spent, the drawn rhythm otherwise)
            const chordOptions = sound('chords'), chordRhythm = chordOptions && d.chordSound && chordOptions[Math.min(d.chordSound.pick, chordOptions.length - 1)].rhythm || d.chordRhythm;

            // overnight 6: a planned song (arrange.js): the eight slots as drawn, and a second voice (9)
            // whose sound comes from the melody's own seed
            if (d.writeRev >= 3)
            {
                // (a counter never on the lead's own instrument where the style has another: two bells are one blur)
                const others = [].concat(sound('counter') || []).filter(x => x.type != instruments[5].type);
                if (instruments[7].type == instruments[5].type && others.length)
                {
                    const { knobs, rhythm, ...rest } = others[0], kr = musicSeeded((d.melodySeed ^ 0x7C0) || 1), trim = bandLevel(t.key, 7, rest.type);
                    instruments[7] = { ...rest, knobs: (d.knobs && d.knobs[7]) || knobs.map(r => bandRange(kr, r)), ...(d.voiceRev ? { voiceRev: d.voiceRev } : {}), ...(trim != 1 ? { trim } : {}) };
                }
                const second = arrangeStyles[t.key].second, sr = musicSeeded((d.melodySeed ^ 0x2E2D) || 1), fit = (second || []).filter(x => x.type != instruments[5].type || second.length < 2), pick = fit[musicInt(sr, fit.length)];
                if (pick)
                {
                    const { knobs, up, ...rest } = pick;
                    const trim = bandLevel(t.key, 9, rest.type);
                    trim != 1 && (rest.trim = trim);
                    instruments[9] = { ...rest, knobs: (d.knobs && d.knobs[9]) || knobs.map(r => bandRange(sr, r)), voiceRev: d.voiceRev };
                }
                // (overnight 10, Q7: a style's lead glides in a share of its songs, t.glide [chance, amount], the slead
                // only (the reese's slide, a step of 5 semitones or less: bake.js); its own seed, no draw spent)
                t.glide && instruments[5].type == 'slead' && musicSeeded((d.melodySeed ^ 0x611D) || 1)() < t.glide[0] && (instruments[5].glide = t.glide[1]);
                return arrangeBuild(t, d, pinned, { instruments, chordRhythm, heldChords: !!(chordOptions && d.chordSound && chordOptions[Math.min(d.chordSound.pick, chordOptions.length - 1)].rhythm) });
            }

            // patterns, deduplicated by content
            const patterns = [], index = new Map;
            const add = (inst, bars, notes, fixed = false) =>
            {
                if (!notes.length || instruments[inst].type == 'none')
                    return -1;
                const pattern = { inst, bars, notes: notes.map(x => x.map(v => v || 0)) };
                if (fixed)
                    pattern.fixed = true;
                const key = JSON.stringify(pattern);
                index.has(key) || (index.set(key, patterns.length), patterns.push(pattern));
                return index.get(key);
            };

            // chords: two progressions (ensure B contrasts with A when possible)
            const crng = musicSeeded(d.chordSeed);
            let progA = blockProgression(crng, d.mood, n);
            let progB = blockProgression(crng, d.mood, n);
            if (progB.join() == progA.join())
                progB = blockProgression(crng, d.mood, n);
            // (the revised writing: no diminished triad on a bar of its own (the overnight-2 audit:
            // 6 of 10 songs). A chord whose triad is diminished in the scale becomes the chord a
            // third below, its rootless-seventh reading: vii° V, minor's ii° VII, dorian's vi° IV)
            if (v2 && n == 7 && !t.keepDim) // (a style may keep the tension: t.keepDim, Action)
            {
                const dim = r => ((scale[(r + 4) % 7] - scale[r % 7]) + 12) % 12 == 6;
                const fix = list => list.map(c => { const r = ((c % 7) + 7) % 7; return dim(r) ? c - 2 : c; });
                progA = fix(progA), progB = fix(progB);
            }
            // (overnight 3: a style whose harmony moves slowly holds each chord two bars, t.chordHold:
            // the progression's first two chords, each twice; everything is written against it)
            if (v2 && t.chordHold == 2)
                progA = [progA[0], progA[0], progA[1], progA[1]], progB = [progB[0], progB[0], progB[1], progB[1]];

            // voice-led 4-bar chord patterns (added to the song below, after the melodies, which
            // the revised writing voices them under; the draws are made in the same order)
            // (overnight 5: the scale, for sus chords that never stack a semitone; a sustained voice's
            // chords opened out, with no close seconds below C4: blocks.js blockOpenVoicing)
            // (the revised writing only, which every new song has: a song of before it rebuilds as it was)
            const chordO = v2 ? { ...o, scale, open: bandSustained.includes(instruments[6].type), base: d.key + 12*(instruments[6].octave || 0), functionalSevenths: !!t.functionalSevenths } : o;
            const chordANotes = blockChords(chordRhythm, crng, { ...chordO, bars: 4, voicing: d.voicing, chords: progA });
            const chordBNotes = blockChords(chordRhythm, crng, { ...chordO, bars: 4, voicing: d.voicing, chords: progB });
            let chordsA = -1, chordsB = -1;
            const addChords = () => (chordsA = add(6, 4, chordANotes, true), chordsB = add(6, 4, chordBNotes, true));
            v2 || addChords();

            // drums: 2-bar calm & busy phrases (living groove), plus curated 1-bar fill
            const euclid = d.euclid || {}, drng = musicSeeded(d.drumSeed);
            const grooveName = beats == 3 && !d.euclid?.kick && d.groove != 'sparse' ? 'waltz' : d.groove;
            // (overnight 5: a played style's drums by its feel, rules from real drummers: styles.js
            // drums.feel; its fills rise as theirs do)
            const feel = v2 && t.drums.feel && !(t.drums.feel.skip || []).includes(grooveName) ? t.drums.feel : null;
            const felt = f => feel ? blockFillFeel(f, feel.fillRamp) : f;
            const drums = density => blockDrums(drng, { groove: grooveName, hats: t.drums.hatsFor || d.hats, barSteps, bars: 2, density, euclid, feel });
            const calm = drums(d.drumDensity * .6), busy = drums(d.drumDensity), fill = felt(blockFill(drng, o));
            const percAll = t.drums.percEvery; // lo-fi vinyl crackle
            if (percAll && !euclid.perc)
                // (after listening, 2026-11-27: each pop one of eight, where every one was the same
                // pop and sounded like a digital tick; the crackle's pitch picks its noise and tone)
                calm.perc = busy.perc = [...Array(barSteps * 2).keys()].map(s => [s, instruments[3].type == 'crackle' ? musicInt(drng, 8) : 0, 1, +(.45 + .45 * drng()).toFixed(2)]);

            const drumRow = (bar, k) => add(k, 2, bar[bandSlots[k]]);
            const calmRows = [0, 1, 2, 3].map(k => drumRow(calm, k)), busyRows = [0, 1, 2, 3].map(k => drumRow(busy, k));
            const baseSnareBar = busy.snare.filter(x => x[0] < barSteps - 6);
            const fillSnare = add(1, 1, baseSnareBar.concat(fill.snare));
            const fillPerc = bandTom(instruments[3].type) ? add(3, 1, fill.perc) : -1;
            const crashPerc = instruments[3].type == 'cymbal' ? add(3, 1, [[0, 0, 1, .85]]) : -1;
            // (the revised writing: a vocabulary of fills, each section the next (the overnight-2
            // audit: one fill all song, and a tom fill on a kit without toms left one snare hit);
            // drawn on streams of their own, only the kinds this kit can play)
            const tom = bandTom(instruments[3].type);
            const fillSet = v2 ? [0, 1, 2, 3, 4, 5, 6, 7].map(k => felt(blockFill(musicSeeded(d.drumSeed + 101 + k), { ...o, fillKinds: t.fillKinds }))).filter(f => tom || !f.perc.length)
                .filter((f, k, all) => all.findIndex(g => JSON.stringify(g) == JSON.stringify(f)) == k).slice(0, 3) : [];
            const fillSnares = fillSet.map(f => add(1, 1, baseSnareBar.concat(f.snare))), fillPercs = fillSet.map(f => tom && f.perc.length ? add(3, 1, f.perc) : -1);

            // bass: 4-bar register-folded & chord-aware for A and B progressions
            const makeBass = (chords, seedOffset) =>
            {
                const brng = musicSeeded(d.bassSeed + seedOffset);
                if (blockEuclidSetting(euclid.bass))
                {
                    const [h, steps, r] = blockEuclidSetting(euclid.bass);
                    const onsets = blockOnsets(blockEuclid(h, steps, r)).map(i => Math.floor(i * barSteps / steps))
                        .filter((s, i, a) => a.indexOf(s) == i);
                    const fifth = n <= 5 ? 3 : 4;
                    return [0, 1, 2, 3].flatMap(bar =>
                    {
                        const root = blockBassRoot(chords[bar % chords.length], n);
                        return onsets.map((s, k) =>
                            [bar * barSteps + s, k % 3 == 2 ? (root + fifth <= 7 ? root + fifth : root + fifth - n) : root,
                                Math.max(1, (onsets[k + 1] ?? barSteps) - s), k ? .8 : .95]);
                    });
                }
                const kickBar0 = calm.kick.filter(x => x[0] < barSteps).map(x => x[0]);
                return blockBass(d.bassMethod, brng, { ...o, bars: 4, density: d.bassDensity, kick: kickBar0, chords });
            };
            const bassA = add(4, 4, makeBass(progA, 0), true);
            const bassB = add(4, 4, makeBass(progB, 17), true);

            // melodies: 8-bar Question-Answer phrases for verse (A) and lifted chorus/drop (B),
            // plus interlocking counter-melodies that respect the lead's breathing space
            const mrng = musicSeeded(d.melodySeed);
            const verseReg = Math.round(n * .45), chorusReg = Math.round(n * .75);
            // (overnight 5: the scale too, for a lead of public-domain cells: blocks.js cells)
            const leadANotes = blockMelody(d.melodyA, mrng, { ...o, scale, bars: 8, density: d.melodyDensity, chords: progA, register: verseReg });
            let leadBNotes = blockMelody(d.melodyB, mrng, { ...o, scale, bars: 8, density: Math.min(1, d.melodyDensity + .15), chords: progB, register: chorusReg });
            // (the revised writing: the chorus opens with the verse's hook, before its counter-line is written)
            const leadNotes = {}, closes = {};
            // (overnight 4: a period's half cadence and its answer, t.periods: the fifth's degree,
            // the A progression ending on it, and ending on the tonic)
            const fifthDegree = n <= 5 ? 3 : 4, halfChords = progA.slice(0, 3).concat(fifthDegree), closeChordsA = progA.slice(0, 3).concat(0);
            let half = null;
            // (three songs in four: not every theme is a period; from the song's seed, no draw spent)
            const periods = t.periods && v2 && musicSeeded((d.variationSeed ^ 0x9E71) || 1)() < .75;
            v2 && (leadBNotes = bandVary(leadBNotes, 'hook', { ...o, chords: progB }, leadANotes));
            const counterANotes = blockCounter(d.counterMethod, mrng, { ...o, bars: 8, density: d.counterDensity, chords: progA, leadNotes: leadANotes });
            // (overnight 5: a style's peaks may break the chord into an arpeggio on the counter, a
            // layer heard all through the chorus, where a counter in the lead's gaps barely plays)
            const counterBNotes = blockCounter(v2 && t.peakCounter || d.counterMethod, mrng, { ...o, bars: 8, density: v2 && t.peakCounter ? Math.max(d.counterDensity, .6) : d.counterDensity, chords: progB, leadNotes: leadBNotes });
            if (v2)
            {
                // the lead by absolute pitch (verse around D4-D5, chorus around G4-G5); the
                // counter-line under the lead's top; the pads between C3 and under the lead's floor
                const pitch = (inst, x) => d.key + 12*(instruments[inst].octave || 0) + (x[4] || 0) + harmonySemitone(scale, x[1]);
                // (overnight 3: the verse's median sits at E4, under its G#4 target, because the
                // two are fitted by octaves together with the chorus at least 3 over the verse,
                // and blockMelody writes them only about two degrees apart. Raising the targets
                // moved nothing; moving by degrees would change what is a chord tone. Left as is.)
                const reg = { verse: 11, chorus: 16, lo: -3, hi: 29, ...(t.registers || {}) }, verseAt = reg.verse, chorusAt = reg.chorus;
                bandRegister(leadANotes, x => pitch(5, x), n, verseAt);
                bandRegister(leadBNotes, x => pitch(5, x), n, chorusAt);
                // ...then the two placed together (the overnight-2 audit: the chorus at the verse's
                // pitch in 4 of 10): of the octave moves of each, the one nearest both targets with
                // the chorus's median at least 3 semitones over the verse's, and every note from
                // F#3 (-3) to D6 (29), out-of-range notes and a chorus not above costing most
                const median = list => { const p = list.map(x => pitch(5, x)).sort((a, b) => a - b); return p[p.length >> 1]; };
                if (leadANotes.length && leadBNotes.length)
                {
                    const span = list => [Math.min(...list.map(x => pitch(5, x))), Math.max(...list.map(x => pitch(5, x)))];
                    const [mA, mB, [loA, hiA], [loB, hiB]] = [median(leadANotes), median(leadBNotes), span(leadANotes), span(leadBNotes)];
                    let best = null;
                    for (const kA of [-1, 0, 1])
                        for (const kB of [-1, 0, 1])
                        {
                            const out = Math.max(0, reg.lo - (loA + 12*kA)) + Math.max(0, hiA + 12*kA - reg.hi) + Math.max(0, reg.lo - (loB + 12*kB)) + Math.max(0, hiB + 12*kB - reg.hi);
                            const cost = Math.abs(mA + 12*kA - verseAt) + Math.abs(mB + 12*kB - chorusAt) + 4*out + (mB + 12*kB < mA + 12*kA + 3 ? 30 : 0);
                            (!best || cost < best[0]) && (best = [cost, kA, kB]);
                        }
                    leadANotes.forEach(x => x[1] += best[1]*n), leadBNotes.forEach(x => x[1] += best[2]*n);
                }
                // each lead's returns (bandVary): a sequence (up or down, by the melody's seed)
                // for a verse, ornaments for a chorus, both from the third time; and each with
                // a settling ending, for the second half of a 16-bar section
                const up = d.melodySeed % 2 ? 1 : -1;
                for (const [letter, lead, prog] of [['A', leadANotes, progA], ['B', leadBNotes, progB]])
                {
                    const oo = { ...o, chords: prog }, seq = bandVary(lead, 'sequence', oo, up), orn = bandVary(lead, 'ornament', oo);
                    const kinds = { base: lead, seq, orn, seqOrn: bandVary(seq, 'ornament', oo) };
                    for (const k of Object.keys(kinds))
                        kinds[k + 'End'] = bandVary(kinds[k], 'ending', oo), kinds[k + 'Close'] = bandVary(kinds[k], 'close', oo);
                    // (overnight 4: a period's lead, for a style that writes them)
                    if (periods && letter == 'A')
                        for (const k of ['base', 'seq', 'orn', 'seqOrn'])
                            kinds[k + 'Period'] = bandVary(kinds[k], 'period', { ...oo, chords: halfChords.concat(closeChordsA) }, fifthDegree);
                    leadNotes[letter] = kinds;
                }
                // a close: the progression's last bar on the tonic, for a section's last block
                for (const [letter, prog, seed] of [['A', progA, 7], ['B', progB, 11]])
                {
                    const chords = prog.slice(0, 3).concat(0);
                    closes[letter] = { chords, chordNotes: blockChords(chordRhythm, musicSeeded(d.chordSeed + seed), { ...chordO, bars: 4, voicing: d.voicing, chords }), bassNotes: makeBass(chords, 23 + seed) };
                }
                // (overnight 4: a period's half cadence, the A progression's last bar on the fifth)
                if (periods)
                    half = { chords: halfChords, chordNotes: blockChords(chordRhythm, musicSeeded(d.chordSeed + 13), { ...chordO, bars: 4, voicing: d.voicing, chords: halfChords }), bassNotes: makeBass(halfChords, 29) };
                for (const [letter, counter, chords] of [['A', counterANotes, chordANotes], ['B', counterBNotes, chordBNotes]])
                {
                    const every = Object.values(leadNotes[letter]).flat(), top = Math.max(...every.map(x => pitch(5, x)));
                    instruments[7].type != 'none' && bandCeiling(counter, x => pitch(7, x), n, top - 3);
                    // no unison with the lead (the audit: 5 of 10): a counter note meeting the lead's
                    // pitch as it sounds moves a third below
                    for (const x of counter)
                        leadNotes[letter].base.some(y => y[0] <= x[0] && x[0] < y[0] + y[2] && pitch(5, y) == pitch(7, x)) && (x[1] -= 2);
                    for (const c of [chords, closes[letter].chordNotes].concat(letter == 'A' && half ? [half.chordNotes] : []))
                        instruments[6].type != 'none' && bandUnder(c, x => pitch(6, x), n, -9, every, x => pitch(5, x), 4*barSteps, 8*barSteps, 2, v2 && bandSustained.includes(instruments[6].type));
                }
                // the lead against its harmony (bandConsonant), every version of it, each over
                // the pads and bass it plays with (a close's over the close's)
                for (const [letter, prog, padsOf] of [['A', progA, chordANotes], ['B', progB, chordBNotes]])
                    for (const k in leadNotes[letter])
                    {
                        const close = k.endsWith('Close');
                        if (k.endsWith('Period'))
                            bandConsonant(leadNotes[letter][k], half.chordNotes.concat(closes[letter].chordNotes.map(x => [x[0] + 4*barSteps, ...x.slice(1)])),
                                halfChords.concat(closeChordsA), pitch, o, scale, d.key, 8*barSteps);
                        else
                            bandConsonant(leadNotes[letter][k], close ? closes[letter].chordNotes : padsOf,
                                close ? closes[letter].chords : prog, pitch, o, scale, d.key, 4*barSteps);
                    }
                addChords();
                for (const letter in closes)
                    closes[letter].chordsPattern = add(6, 4, closes[letter].chordNotes, true), closes[letter].bassPattern = add(4, 4, closes[letter].bassNotes, true);
                half && (half.chordsPattern = add(6, 4, half.chordNotes, true), half.bassPattern = add(4, 4, half.bassNotes, true));
            }
            const leadA = add(5, 8, leadANotes, true);
            const leadB = add(5, 8, leadBNotes, true);
            const counterA = add(7, 8, counterANotes, true);
            const counterB = add(7, 8, counterBNotes, true);
            // (the revised writing's returns, as patterns: leads.A.seqEnd ...)
            const leads = {};
            for (const letter in leadNotes)
            {
                leads[letter] = {};
                for (const k in leadNotes[letter])
                    leads[letter][k] = add(5, 8, leadNotes[letter][k], true);
            }

            // a pattern as it sounds entering at bar `at` of a section: its own bar at % bars first
            const rotate = (index, at) =>
            {
                const p = patterns[index], total = p ? p.bars*barSteps : 0, by = p ? (at % p.bars)*barSteps : 0;
                return by ? add(p.inst, p.bars, p.notes.map(([step, ...rest]) => [(step - by + total) % total, ...rest]).sort((a, b) => a[0] - b[0]), p.fixed) : index;
            };

            // fit within 300 s limit at slow tempos (room left for the ending after the loop)
            const form = d.form.map(f => ({ ...f })), barSeconds = beats * 60 / d.bpm;
            while (form.reduce((s, f) => s + f.bars, 0) * barSeconds > 260)
            {
                const longest = form.reduce((a, b) => b.bars > a.bars ? b : a);
                if (longest.bars <= 4)
                    break;
                longest.bars = Math.max(4, longest.bars / 2 | 0);
            }

            const on = (slot, energy) => energy >= (t.enter[slot] ?? 1);
            // NO SILENT BAR (overnight 3; the standing rule): a bar of a revised section in which
            // nothing would sound (an intro's first bars on pads whose notes went under the lead,
            // a break's first bar) holds the bar's chord on the pads, or its root on the bass
            const heldAt = (() => { const v = chordANotes.map(x => x[1]).sort((a, b) => a - b); return n*Math.floor((v.length ? v[v.length >> 1] : 0)/n); })();
            const fillQuiet = (list, bars, chords) =>
            {
                const heard = new Uint8Array(bars), live = inst => instruments[inst] && instruments[inst].type != 'none' && instruments[inst].vol !== 0;
                for (const [p, from, to] of list)
                {
                    const pat = patterns[p];
                    if (!pat || !live(pat.inst))
                        continue;
                    for (let b = from; b < to; ++b)
                    {
                        const pb = (b - from) % pat.bars;
                        pat.notes.some(x => Math.floor(x[0]/barSteps) <= pb && pb*barSteps < x[0] + Math.max(1, x[2] || 1)) && (heard[b] = 1);
                    }
                }
                for (let b = 0; b < bars; ++b)
                    if (!heard[b])
                    {
                        const c = chords[b % chords.length];
                        live(6) ? list.push([add(6, 1, [0, 2, 4].map(k => [0, heldAt + c + k, barSteps, .6]), true), b, b + 1]) :
                            live(4) && list.push([add(4, 1, [[0, c - n, barSteps, .7]], true), b, b + 1]);
                    }
            };
            const sections = form.map(({ kind, energy, bars }, i) =>
            {
                const prev = form[i - 1], next = form[i + 1], list = [], busier = energy >= 3,
                    isPeak = kind == 'chorus' || kind == 'drop',
                    fills = d.fills && next && next.energy > energy && bars > 1;
                const put = (pattern, from = 0, to = bars) => pattern >= 0 && to > from && list.push([pattern, from, to]);
                if (v2)
                {
                    const fk = fillSnares.length ? i % fillSnares.length : -1;
                    const staged = bandStage({ kind, energy, bars, i, form, on, put, isPeak, busyRows, calmRows, crashPerc, fills: !!d.fills, breakKeeps: t.breakKeeps, percBed: !!t.drums.percEvery, closeLast: !!t.closeLast, noPads: instruments[6].type == 'none' || !on('chords', energy), // (overnight 5: no pads in this section: a style's pads may enter late)
                        fillSnare: fk >= 0 ? fillSnares[fk] : fillSnare, fillPerc: fk >= 0 ? fillPercs[fk] : fillPerc, from: rotate, close: isPeak ? closes.B : closes.A, half: isPeak ? null : half,
                        bass: isPeak ? bassB : bassA, leads: isPeak ? leads.B : leads.A, chords: isPeak ? chordsB : chordsA, counter: isPeak ? counterB : counterA,
                        loop: form[0].kind == 'intro' && form.length > 1 ? 1 : 0 });
                    const sweep = kind == 'build' ? [.15, 1] : kind == 'intro' ? [.42, 1] : kind == 'break' ? [.85, .48] : null;
                    const prog = isPeak ? progB : progA, closed = staged.closing && (isPeak ? closes.B : closes.A).chords;
                    const chords = staged.period ? [...Array(bars).keys()].map(b => (b % 8 < 4 ? halfChords : closeChordsA)[b % 4]) :
                        closed ? [...Array(bars).keys()].map(b => (b >= bars - 4 ? closed : prog)[b % 4]) : prog;
                    fillQuiet(list, bars, chords);
                    return { name: kind, bars, chords, patterns: list, sweep };
                }

                for (const k of [0, 1, 2, 3])
                    if (on(bandSlots[k], energy))
                    {
                        const row = (busier ? busyRows : calmRows)[k];
                        if (fills && k == 1 && fillSnare >= 0)
                            put(row, 0, bars - 1), put(fillSnare, bars - 1);
                        else if (fills && k == 3 && fillPerc >= 0)
                            put(row, 0, bars - 1), put(fillPerc, bars - 1);
                        else
                            put(row);
                    }
                // crash accent when entering a peak section
                if (isPeak && prev && prev.energy < energy && crashPerc >= 0 && !on('perc', energy))
                    put(crashPerc, 0, 1);

                on('bass', energy) && put(isPeak ? bassB : bassA);
                on('lead', energy) && put(isPeak ? leadB : leadA);
                on('chords', energy) && put(isPeak ? chordsB : chordsA);
                on('counter', energy) && put(isPeak ? counterB : counterA);

                const sweep = kind == 'build' ? [.15, 1] :
                    kind == 'intro' ? [.42, 1] :
                    kind == 'break' ? [.85, .48] : null;
                return {
                    name: kind, bars,
                    chords: isPeak ? progB : progA,
                    patterns: list,
                    sweep,
                };
            });

            // (overnight 9: no risers: the user rated them bad in every style)

            // THE ONE-BEAT DROP (overnight 3, movement; the revised writing): before a peak entered
            // from below, in half the songs (from their own seed, no draw spent; never in a style
            // that turns it off, t.dropBeat: false), the kick, hats, percussion and bass stop for
            // the section's last beat, so the snare's fill (or the riser) leads in alone and the
            // downbeat lands on space. One beat, never a bar.
            const dr = musicSeeded((d.variationSeed ^ 0x0D0B) || 1);
            if (v2 && t.dropBeat !== false && dr() < .5)
                form.forEach((f, i) =>
                {
                    if (!i || !(f.kind == 'chorus' || f.kind == 'drop') || form[i - 1].energy >= f.energy)
                        return;
                    const before = sections[i - 1], last = before.bars - 1, cutFrom = barSteps - barSteps/beats;
                    before.patterns = before.patterns.flatMap(([p, from, to]) =>
                    {
                        const pat = patterns[p];
                        if (!pat || ![0, 2, 3, 4].includes(pat.inst) || to != before.bars || from > last)
                            return [[p, from, to]];
                        const at = ((last - from) % pat.bars)*barSteps;
                        const bar = pat.notes.filter(x => x[0] >= at && x[0] < at + barSteps && x[0] - at < cutFrom)
                            .map(([s, ...rest]) => { const y = [s - at, ...rest]; y[2] !== undefined && (y[2] = Math.min(y[2], cutFrom - y[0])); return y; });
                        // (a part with nothing left before the drop rests that bar)
                        const cut = add(pat.inst, 1, bar, pat.fixed), keep = from < last ? [[p, from, last]] : [];
                        return cut >= 0 ? [...keep, [cut, last, before.bars]] : keep;
                    });
                });

            const first = form[0].kind == 'intro' && form.length > 1 ? 1 : 0;

            // THE ENDING (after the loop: played once, the song's end; layout.js songUnroll). One of
            // three, from a seed of the song's own (no draw spent):
            //   cadence  two bars stepping home (a predominant, then the dominant: bVI bVII in a
            //            minor key, IV V in a major one) under the groove and a fill, then all hit
            //            the tonic together and hold it, slowing a little
            //   hit      a fill bar on the dominant, then the tonic hit and held
            //   fade     the verse's groove thinning and fading over its progression, then the
            //            tonic held (more often in the gentle styles)
            // The lead steps to the tonic (3 2 1 in minor, 6 7 8 in major) at its chorus register;
            // the pads and the bass hold the tonic triad and the tonic at their own.
            {
                const er = musicSeeded((d.variationSeed ^ 0x0E7D) || 1), gentle = t.gentle;
                // (a style may name its own: t.ending.kinds, and how much its cadence slows, t.ending.ritard)
                const kind = musicPick(er, t.ending?.kinds || (gentle ? ['fade', 'fade', 'cadence'] : ['cadence', 'cadence', 'hit', 'fade']));
                const endRitard = t.ending?.ritard ?? .3;
                const B = barSteps, minorish = scale.includes(3) && !scale.includes(4), deg = s => scale.indexOf(s);
                const [p1, p2] = ((minorish ? [[8, 10], [5, 10], [5, 7]] : [[5, 7], [9, 7], [2, 7]]).find(([a, b]) => deg(a) >= 0 && deg(b) >= 0) || [0, 0]).map(deg);
                const mid = (list, fallback) => { const v = list.map(x => x[1]).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : fallback; };
                const leadT = n*Math.round(mid(leadBNotes, 0)/n), padT = n*Math.floor(mid(chordANotes, 0)/n),
                    bassT = n*Math.floor(mid(bassA >= 0 ? patterns[bassA].notes : [], 0)/n);
                const steps = minorish ? [leadT + 2, leadT + 1] : [leadT - 2, leadT - 1];
                const triad = (r, at, len, vel = .8) => [0, 2, 4].map(k => [at, padT + r + k, len, vel]);
                const pulse = (r, bar) => [0, 1, 2, 3].slice(0, beats).map(q => [bar*B + q*4, bassT + r, 3, q ? .8 : .95]);
                const hit = at => { const list = []; add(0, 1, [[0, 0, 1, 1]]) >= 0 && list.push([add(0, 1, [[0, 0, 1, 1]]), at, at + 1]);
                    add(1, 1, [[0, 0, 1, .9]]) >= 0 && list.push([add(1, 1, [[0, 0, 1, .9]]), at, at + 1]); crashPerc >= 0 && list.push([crashPerc, at, at + 1]); return list; };
                let ending;
                if (kind == 'fade')
                {
                    const bars = 8, list = [], put = (p, from, to) => p >= 0 && to > from && list.push([p, from, to]);
                    put(calmRows[0], 0, 4), put(calmRows[2], 0, 6), put(bassA, 0, 6), put(chordsA, 0, 6), put(counterA, 0, 4);
                    put(add(4, 2, [[0, bassT, 2*B, .85]], true), 6, 8);
                    put(add(6, 2, triad(0, 0, 2*B, .7), true), 6, 8);
                    put(add(5, 2, [[0, leadT, 2*B, .7]], true), 6, 8);
                    ending = { name: 'ending', bars, chords: [...Array(6).keys()].map(b => progA[b % progA.length]).concat(0, 0), patterns: list, gain: [1, .4], ritard: .25 };
                }
                else
                {
                    const lead = kind == 'cadence' ? [[0, steps[0], B - 4, .8], [B, steps[1], B - 4, .85], [2*B, leadT, 2*B, .9]] : [[0, steps[1], B - 4, .85], [B, leadT, 2*B, .9]];
                    const pads = kind == 'cadence' ? [...triad(p1, 0, B), ...triad(p2, B, B), ...triad(0, 2*B, 2*B, .85)] : [...triad(p2, 0, B), ...triad(0, B, 2*B, .85)];
                    const bass = kind == 'cadence' ? [...pulse(p1, 0), ...pulse(p2, 1), [2*B, bassT, 2*B, .95]] : [...pulse(p2, 0), [B, bassT, 2*B, .95]];
                    const lead0 = kind == 'cadence' ? 2 : 1, bars = lead0 + 2, list = [], put = (p, from, to) => p >= 0 && to > from && list.push([p, from, to]);
                    put(add(5, bars, lead, true), 0, bars), put(add(6, bars, pads, true), 0, bars), put(add(4, bars, bass, true), 0, bars);
                    // the groove into the hit, its last bar a fill
                    put(busyRows[0], 0, lead0), put(busyRows[2], 0, lead0), put(busyRows[3], 0, lead0);
                    lead0 > 1 && put(busyRows[1], 0, lead0 - 1);
                    put(fillSnare, lead0 - 1, lead0);
                    list.push(...hit(lead0));
                    ending = { name: 'ending', bars, chords: (kind == 'cadence' ? [p1, p2] : [p2]).concat(0, 0), patterns: list, ...(kind == 'cadence' && endRitard ? { ritard: endRitard } : {}) };
                }
                sections.push(ending);
            }

            return {
                v: 1, name: d.name, bpm: d.bpm, key: d.key, scale: scale.slice(), parallel: false,
                beatsPerBar: beats, swing: d.swing, seed: d.variationSeed,
                instruments, patterns,
                sections: sections.map(s => s.sweep ? s : (delete s.sweep, s)),
                order: sections.map((s, i) => i), loop: first, loopEnd: sections.length - 1,
                master: d.master,
                edit: { style: t.key, pinned, draws: d, ...(d.palette ? { palette: d.palette } : {}) },
            };
        },
    };
}
