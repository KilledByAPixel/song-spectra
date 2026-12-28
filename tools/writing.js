'use strict';

// Pass 3 writing diagnostics (plan §4, layer 2): DEFECT DETECTORS AND REGRESSION GAUGES,
// NEVER A TASTE ORACLE. They read the validated, expanded layout (what the bake plays) and
// say where the writing has a known defect; they cannot say a melody is good.
//   node tools/writing.js piano [from] [to]       development seeds (default 1001..1100)
//   node tools/writing.js --calibrate             the defect calibration (docs/gates)
// Each metric's contract (input, defect, direction, threshold, blind spots) is frozen in
// docs/gates/pass-3-writing-metrics.md before any tuning; a metric that fails its
// calibration is disabled as a gate, never re-thresholded to pass.
//
// METRICS (one song)
//   cadence      share of phrase ends (every 4 bars; melody's last note in the phrase) that land
//                on a tone of the harmony sounding under them; and of section ends that land
//                on the tonic triad. Higher is better.
//   collide      share of melody onsets with an accompaniment/bass note (band styles: bass
//                and pad, not the counter-line, which may be a descant) held within a
//                semitone below the melody or above it. Lower is better.
//   mud          share of bars with two notes under C3 sounding together a third or less
//                apart (the low register's close thirds). Lower is better.
//   rest         share of the melody's bars (in sections where it plays) with a melody rest of
//                a beat or more: the melody breathes. A range, not a direction (0 and 1 are
//                both defects).
//   repeat       share of melody bars that repeat an earlier bar exactly (pitch and rhythm);
//                and distinct4: distinct 4-bar melody spans over all spans. Repetition is
//                needed; all-repetition is the defect.
//   arc          the 4-bar energy curve (onsets x mean velocity x voices sounding, per 4
//                bars, over the max); early = the second 4-bar block's share of the peak
//                (1 = everything at once); range = 1 - min/max; flips = direction changes
//                per chance (alternating loud/quiet blocks: 1)
//   dynamics     the standard deviation of the melody's velocities (flat dynamics: ~0)

const fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('../tests/load.js');
const P = loadAll(['generate', 'songValidate', 'songLayout', 'musicPedalReleases', 'instrumentInfo']);

const pcOf = p => ((57 + Math.round(p))%12 + 12)%12;
const bandStyles = new Set(['techno', 'piano', 'synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'house', 'jazzhop']);

function roles(v)
{
    const style = v.edit && v.edit.style;
    if (style == 'piano' && v.instruments.length == 2) // (two hands and nothing else: a song written by hand)
        return { melody: [1], accomp: [0] };
    // (band styles have 8 to 13 slots: 4 bass, 5 lead, 6 chords, 7 counter, 8 riser, 9 second voice, 10 bed, 11-12
    // events; matched by style name, and an eight-slot song of any style but Techno as before. The counter-line and the
    // second voice may ride above the lead: a descant, not a collision; riser, bed and events are not harmony)
    if (v.instruments.length == 8 && style && style != 'techno' || bandStyles.has(style) && v.instruments.length >= 8)
        return { melody: [5], accomp: [4, 6], counter: [7], second: v.instruments.length > 9 ? [9] : [] };
    const info = v.instruments.map(P.instrumentInfo);
    return { melody: [], accomp: v.instruments.map((_, k) => k).filter(k => !info[k].drum) };
}

function analyse(song, options = {})
{
    const v = P.songValidate(song), l = P.songLayout(v), release = P.musicPedalReleases(v, l),
        st = l.stepSamples, barSteps = l.barSteps, spb = v.stepsPerBeat, bars = Math.round(l.length/st/barSteps), r = roles(v),
        drum = v.instruments.map(i => P.instrumentInfo(i).drum), tonic = new Set([0, 2, 4].map(d => (v.key + 57 + v.scale[d % v.scale.length])%12));
    const notes = l.notes.filter(n => v.instruments[n.inst].vol).map(n => ({ ...n, start: n.step, keyEnd: n.step + Math.round(l.stepAt(n.time + n.length) - l.stepAt(n.time)),
        soundEnd: release.has(n) ? n.step + Math.round(l.stepAt(release.get(n)) - l.stepAt(n.time)) : n.step + Math.round(l.stepAt(n.time + n.length) - l.stepAt(n.time)) }));
    // (calibration only: a transform of the laid-out notes, for defects a song file cannot state)
    options.transform && options.transform(notes, { roles: r, barSteps, spb, bars, drum,
        sections: l.sections.map(s => ({ start: Math.round(s.start/st), end: Math.round(s.end/st), chords: v.sections[s.section].chords || [0] })) });
    const mel = notes.filter(n => r.melody.includes(n.inst)), acc = notes.filter(n => r.accomp.includes(n.inst) && !drum[n.inst]);
    const out = { bars };

    // cadence: the last melody note of each 4-bar phrase, against the accompaniment sounding
    // as it starts (the pedal counts); section ends against the tonic triad
    const sectionEnds = new Set(l.sections.map(s => Math.round(s.end/st/barSteps)));
    let phrases = 0, landed = 0, ends = 0, home = 0;
    for (let b = 4; b <= bars; b += 4)
    {
        const last = mel.filter(n => n.start >= (b - 4)*barSteps && n.start < b*barSteps).pop();
        if (!last)
            continue;
        ++phrases;
        const under = new Set(acc.filter(a => a.start <= last.start && last.start < a.soundEnd).map(a => pcOf(a.pitch)));
        under.has(pcOf(last.pitch)) && ++landed;
        if (sectionEnds.has(b))
            ++ends, tonic.has(pcOf(last.pitch)) && ++home;
    }
    out.cadence = phrases ? landed/phrases : null;
    out.cadenceHome = ends ? home/ends : null;

    // v2 (docs/gates/overnight-2-writing-metrics-v2.md): phrases of 4 bars from each section's
    // own first bar (the last one ending at the section's end); section ends counted only
    // where the section's last chord is the tonic (a designed close)
    let phrases2 = 0, landed2 = 0, closes = 0, home2 = 0;
    for (const sec of l.sections)
    {
        const s0 = Math.round(sec.start/st), s1 = Math.round(sec.end/st), chords = v.sections[sec.section].chords || [0];
        for (let p = s0; p < s1; p += 4*barSteps)
        {
            const pEnd = Math.min(s1, p + 4*barSteps), last = mel.filter(n => n.start >= p && n.start < pEnd).pop();
            if (!last)
                continue;
            ++phrases2;
            const under = new Set(acc.filter(a => a.start <= last.start && last.start < a.soundEnd).map(a => pcOf(a.pitch)));
            under.has(pcOf(last.pitch)) && ++landed2;
            if (pEnd == s1 && chords[(Math.round((s1 - s0)/barSteps) - 1) % chords.length] == 0)
                ++closes, tonic.has(pcOf(last.pitch)) && ++home2;
        }
    }
    out.cadence2 = phrases2 ? landed2/phrases2 : null;
    out.cadenceHome2 = closes ? home2/closes : null;

    // collide: an accompaniment note held within a semitone below the melody, or above it
    let onsets = 0, hits = 0;
    for (const n of mel)
    {
        ++onsets;
        acc.some(a => a.start <= n.start && n.start < a.keyEnd && a.pitch >= n.pitch - 1) && ++hits;
    }
    out.collide = onsets ? hits/onsets : null;

    // mud: two notes under C3 (pitch -9) sounding together a third or less apart
    let muddy = 0;
    for (let b = 0; b < bars; ++b)
    {
        let found = false;
        for (let t = b*barSteps; t < (b + 1)*barSteps && !found; t += spb)
        {
            const low = notes.filter(n => !drum[n.inst] && n.pitch < -9 && n.start <= t && t < n.soundEnd).map(n => n.pitch).sort((x, y) => x - y);
            for (let i = 1; i < low.length && !found; ++i)
                low[i] - low[i - 1] > 0 && low[i] - low[i - 1] <= 4 && (found = true);
        }
        found && ++muddy;
    }
    out.mud = muddy/bars;

    // the melody bar by bar: its events, and its rests of a beat or more
    const barEvents = [], playing = [];
    for (let b = 0; b < bars; ++b)
    {
        const inBar = mel.filter(n => n.start >= b*barSteps && n.start < (b + 1)*barSteps);
        barEvents.push(inBar.map(n => `${n.start - b*barSteps}:${Math.round(n.pitch)}:${n.keyEnd - n.start}`).join(' '));
        playing.push(inBar.length > 0);
    }
    let breathing = 0, melodicBars = 0;
    for (let b = 0; b < bars; ++b)
    {
        if (!playing[b])
            continue;
        ++melodicBars;
        let run = 0, best = 0;
        for (let t = b*barSteps; t < (b + 1)*barSteps; ++t)
            mel.some(n => n.start <= t && t < n.keyEnd) ? run = 0 : best = Math.max(best, ++run);
        best >= spb && ++breathing;
    }
    out.rest = melodicBars ? breathing/melodicBars : null;

    // repeat: exact bar repeats, and distinct 4-bar spans
    const seen = new Set;
    let repeats = 0;
    barEvents.forEach((e, b) => { if (!playing[b]) return; seen.has(e) ? ++repeats : seen.add(e); });
    out.repeat = melodicBars ? repeats/melodicBars : null;
    const spans = new Set;
    let spanCount = 0;
    for (let b = 0; b + 4 <= bars; b += 4)
        if (playing.slice(b, b + 4).some(Boolean))
            ++spanCount, spans.add(barEvents.slice(b, b + 4).join('|'));
    out.distinct4 = spanCount ? spans.size/spanCount : null;

    // arc: energy per 4 bars
    const energy = [];
    for (let b = 0; b < bars; b += 4)
    {
        const inBlock = notes.filter(n => n.start >= b*barSteps && n.start < (b + 4)*barSteps);
        const voices = new Set(inBlock.map(n => n.inst)).size, vel = inBlock.length ? inBlock.reduce((s, n) => s + n.vel, 0)/inBlock.length : 0;
        energy.push(inBlock.length*vel*voices);
    }
    const peak = Math.max(...energy, 1e-9);
    out.arc = energy.map(e => +(e/peak).toFixed(2));
    out.early = energy.length > 1 ? energy[1]/peak : 1;
    out.range = 1 - Math.min(...energy)/peak;
    // flips: how often the curve changes direction (by more than 10% of the peak), per
    // chance to: an arc builds and releases a few times; alternating blocks flip every time
    let flips = 0, last = 0, chances = 0;
    for (let i = 1; i < energy.length; ++i)
    {
        const d = (energy[i] - energy[i - 1])/peak, dir = d > .1 ? 1 : d < -.1 ? -1 : 0;
        if (!dir) continue;
        last && (++chances, dir != last && ++flips);
        last = dir;
    }
    out.flips = chances ? flips/chances : 0;

    // dynamics: the melody's velocity spread
    const vels = mel.map(n => n.vel), mean = vels.reduce((s, x) => s + x, 0)/(vels.length || 1);
    out.dynamics = vels.length ? Math.sqrt(vels.reduce((s, x) => s + (x - mean)**2, 0)/vels.length) : null;
    out.melodySignature = barEvents.slice(0, 16).join('|');
    return out;
}

// a batch: median, the lower tail (10th percentile, or 90th where lower is better), and the
// failure rate against each metric's frozen threshold
const metricRules = {
    cadence: { better: 'high', fail: x => x < .5 },
    cadenceHome: { better: 'high', fail: x => x < .5 },
    cadence2: { better: 'high', fail: x => x < .5 }, // (v2: overnight-2-writing-metrics-v2.md)
    cadenceHome2: { better: 'high', fail: x => x < .5 },
    collide: { better: 'low', fail: x => x > .1 },
    mud: { better: 'low', fail: x => x > .25 },
    rest: { better: 'range', fail: x => x < .1 || x > .9 },
    repeat: { better: 'range', fail: x => x > .75 },
    distinct4: { better: 'high', fail: x => x < .34 },
    early: { better: 'low', fail: x => x > .9 },
    range: { better: 'high', fail: x => x < .3 },
    flips: { better: 'low', fail: x => x > .8 },
    dynamics: { better: 'high', fail: x => x < .03 },
};
function batch(results)
{
    const out = {};
    for (const [k, rule] of Object.entries(metricRules))
    {
        const xs = results.map(r => r[k]).filter(x => x != null).sort((a, b) => a - b);
        if (!xs.length) continue;
        const q = f => xs[Math.min(xs.length - 1, Math.floor(f*xs.length))];
        out[k] = { median: +q(.5).toFixed(3), tail: +(rule.better == 'low' ? q(.9) : q(.1)).toFixed(3), failRate: +(xs.filter(rule.fail).length/xs.length).toFixed(2) };
    }
    // cross-seed diversity: how many songs share their first 16 melody bars with another
    const sigs = results.map(r => r.melodySignature), dup = sigs.filter((s, i) => sigs.indexOf(s) != i).length;
    out.diversity = { duplicateOpenings: dup, songs: results.length };
    return out;
}

// FULLNESS (overnight 5, task 11; a gauge, frozen 2026-11-27 before any reading): per section of a
// validated song's layout, sampled on every beat,
//   middleCover  the share of beats where a pitched note other than the lead sounds, or is
//                struck, between MIDI 48 and 72 (C3 to C5: -9 to 15 semitones from A3)
//                (REVISED 02:25, after the first reading, before any change was judged by it: it
//                read only the beat's middle, so chords played as stabs or comping, rhythmic
//                support, read as empty; a beat with a middle note struck in it now counts)
//   parts        the mean number of pitched instruments sounding or struck in a beat (the lead
//                included) (REVISED with middleCover, for the same reason: a counter of short notes
//                on the beat read as silent)
// The lead: slot 5. Drums (instrumentInfo drum) never count.
// "Fuller" here means support under the melody, not note count: never tune to it.
function fullness(P, v, style)
{
    const l = P.songLayout(v), lead = [5], beat = l.beatSamples;
    const pitched = l.notes.filter(n => !P.instrumentInfo(v.instruments[n.inst]).drum && v.instruments[n.inst].type != 'none');
    return { perSection: l.sections.map(sec =>
    {
        let beats = 0, covered = 0, parts = 0;
        for (let t = sec.start + beat/2; t < sec.end; t += beat)
        {
            const from = t - beat/2, on = pitched.filter(n => n.time < from + beat && n.time + n.length > from);
            ++beats;
            pitched.some(n => !lead.includes(n.inst) && n.pitch >= -9 && n.pitch <= 15 && n.time < from + beat && n.time + n.length > from) && ++covered;
            parts += new Set(on.map(n => n.inst)).size;
        }
        return { name: v.sections[sec.section].name, middleCover: beats ? covered/beats : 0, parts: beats ? parts/beats : 0 };
    }) };
}

module.exports = { analyse, batch, metricRules, fullness };

if (require.main == module && !process.argv.includes('--calibrate'))
{
    const [style = 'piano', from = 1001, to = 1100] = process.argv.slice(2);
    const results = [];
    for (let s = +from; s <= +to; ++s)
        results.push(analyse(P.generate(style, {}, seeded(s))));
    console.log(style, `${from}..${to}`, JSON.stringify(batch(results), null, 1));
}
