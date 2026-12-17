'use strict';

// The proofreader as a gauge (overnight 7): what sounds together in whole songs, from the layout.
//   node tools/proof.js [style,...] [count, 40] [first seed, 1001] [--tree DIR]
// Defined before its first reading, 2026-12-02 (src/generator/proof.js has the definitions):
//   every pitched note of the layout, at its own sounding pitch (keys, lifts and octaves applied),
//   on a sixteenth grid of the song's steps; plucked and struck voices (pluck, bell, piano,
//   mpiano, keys, chip; overnight 11: the mallets vibes, marimba, kalimba, which the player mutes at the
//   chord change like bell) ring a beat past their written end, or to the next chord change if sooner
//   (the player mutes them there); a mallet, to where its instrument next strikes a second away (stepDamp). Shares are of the steps where two or more pitched notes sound.
//   The chord at a step, for the colour exemption, is the band arranger's trace where there is one.
//   Flow, of the tune (the band lead, slot 5; Techno's 4; Piano's right hand 1): stepShare (moves of
//   two semitones or less). held (added 2026-12-02 from the corpus lane, before any gate was set): a clash
//   whose two notes overlap by more than an eighth, so neither is a passing note (POP909 median 1.0%), leapShare (moves of eight or more), notes a bar, restShare (bars where it
//   rests a beat or more). pocketLock: the bass's onsets on a kick onset or a beat.
const path = require('path'), fs = require('fs');
const root = path.join(__dirname, '..');

function proofSong(song, P, trace, dry = [])
{
    const v = P.songValidate(song), l = P.songLayout(v), ss = l.stepSamples, beat = v.stepsPerBeat || 4, bar = l.barSteps;
    const style = song.edit && song.edit.style, tuneInst = style == 'techno' ? 4 : style == 'piano' ? 1 : 5, bassInst = style == 'techno' ? 3 : style == 'piano' ? 0 : 4;
    const steps = Math.ceil(l.length/ss), changes = (l.chordChanges || []).map(t => Math.round(t/ss)).sort((a, b) => a - b);
    const ringing = ['pluck', 'bell', 'piano', 'mpiano', 'keys', 'chip', 'vibes', 'marimba', 'kalimba'].filter(t => !dry.includes(t)); // (dry: types read dry, as before overnight 11)
    const notes = [], kicks = new Set();
    for (const n of l.notes)
    {
        const inst = v.instruments[n.inst], info = P.instrumentInfo(inst), step = Math.round(n.time/ss), len = Math.max(1, Math.round(n.length/ss));
        if (!inst.vol || inst.type == 'none')
            continue;
        if (info.drum)
        {
            n.inst == 0 && kicks.add(step);
            continue;
        }
        const end = step + len, next = changes.find(c => c >= end) ?? Infinity;
        const ring = ringing.includes(inst.type) ? Math.max(0, Math.min(beat, next - end)) : 0;
        const part = n.inst == tuneInst ? 'lead' : n.inst == bassInst ? 'bass' : inst.type == 'drone' ? 'drone' : 'p' + n.inst;
        notes.push({ step, len, pitch: Math.round(n.pitch), part, ring, inst: n.inst, damp: !!info.stepDamp });
    }
    // (overnight 11: the player damps a mallet where its instrument next strikes a second away, bake.js stepDamp)
    const strikes = {};
    notes.filter(x => x.damp).sort((a, b) => a.step - b.step).forEach(x => (strikes[x.inst] ||= []).push(x));
    for (const x of notes.filter(x => x.damp && x.ring))
    {
        const at = strikes[x.inst].find(y => y.step > x.step && Math.abs(y.pitch - x.pitch) >= 1 && Math.abs(y.pitch - x.pitch) <= 2);
        at && (x.ring = Math.max(0, Math.min(x.ring, at.step - x.step - x.len)));
    }
    // the chord at a step, from the arranger's own trace (band songs), as pitch classes in the layout's frame
    let chordAt = () => null;
    if (trace && trace.length)
    {
        let first = 0;
        const spans = [];
        l.sections.forEach(s =>
        {
            const sec = v.sections[s.section], t = trace[s.section], from = Math.round(s.start/ss), key = v.key + (sec.key || 0);
            t && t.events && spans.push({ from, to: Math.round(s.end/ss), events: t.events, key });
        });
        chordAt = step =>
        {
            const sp = spans.find(x => step >= x.from && step < x.to);
            if (!sp) return null;
            const at = step - sp.from, e = sp.events.filter(x => x.at <= at).pop();
            return e ? (e.chord.pad || e.chord.tones).map(t => proofMod(t + sp.key, 12)) : null;
        };
    }
    const r = proofRead(notes, steps, chordAt, 'lead', 'bass');
    // flow of the tune
    const tune = notes.filter(x => x.part == 'lead').sort((a, b) => a.step - b.step), moves = [];
    for (let k = 1; k < tune.length; ++k)
        tune[k].step != tune[k - 1].step && moves.push(Math.abs(tune[k].pitch - tune[k - 1].pitch));
    const bars = Math.ceil(steps/bar), restBars = new Set();
    for (let b = 0; b < bars; ++b)
    {
        const on = new Uint8Array(bar);
        tune.filter(x => x.step < (b + 1)*bar && x.step + x.len > b*bar).forEach(x => { for (let s = Math.max(x.step, b*bar); s < Math.min(x.step + x.len, (b + 1)*bar); ++s) on[s - b*bar] = 1; });
        let run = 0, best = 0;
        for (const x of on) run = x ? 0 : run + 1, best = Math.max(best, run);
        best >= beat && restBars.add(b);
    }
    const bass = notes.filter(x => x.part == 'bass');
    return { ...r, flow: {
        stepShare: moves.length ? moves.filter(d => d <= 2).length/moves.length : 0,
        leapShare: moves.length ? moves.filter(d => d >= 8).length/moves.length : 0,
        tunePerBar: tune.length/bars, restShare: restBars.size/bars,
        pocketLock: bass.length ? bass.filter(x => kicks.has(x.step) || x.step % beat == 0).length/bass.length : 0 } };
}

module.exports = { proofSong };

if (require.main == module)
{
    const args = process.argv.slice(2), t = args.indexOf('--tree'), tree = t >= 0 ? path.resolve(args.splice(t, 2)[1]) : root;
    const L = require(path.join(tree, 'tests/load.js'));
    const P = L.loadAll(['generate', 'songValidate', 'songLayout', 'instrumentInfo', 'arrangeLast']);
    // (an older tree has no proof.js of its own: this one's)
    if (typeof proofRead == 'undefined') { const g = new Function(fs.readFileSync(path.join(root, 'src/generator/proof.js'), 'utf8') + ';return { proofRead, proofMod };')(); global.proofRead = g.proofRead, global.proofMod = g.proofMod; }
    const styles = (args[0] || 'synthwave,chiptune,dnb,ambient,lofi,techno,piano').split(','), count = +args[1] || 40, first = +args[2] || 1001;
    const med = a => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
    for (const style of styles)
    {
        const rows = [];
        for (let k = 0; k < count; ++k)
        {
            const song = P.generate(style, {}, L.seeded(first + k)), trace = P.arrangeLast ? P.arrangeLast() : null;
            rows.push(proofSong(song, P, ['piano', 'techno'].includes(style) ? null : trace));
        }
        const pct = k => (100*med(rows.map(r => r.share[k]))).toFixed(1) + '%', f = k => med(rows.map(r => r.flow[k])).toFixed(2), pairs = {};
        rows.forEach(r => Object.entries(r.pairs).forEach(([k, v]) => pairs[k] = (pairs[k] || 0) + v));
        console.log(style.padEnd(10), 'held', pct('held'), 'clash', pct('clash'), 'worst', (100*Math.max(...rows.map(r => r.share.clash))).toFixed(1) + '%', 'colour', pct('colour'), 'tritone', pct('tritone'), 'lowMud', pct('lowMud'), 'mudHeld', pct('mudHeld'), 'crowd', pct('crowd'), 'cross', pct('cross'),
            '| step', f('stepShare'), 'leap', f('leapShare'), 'tune/bar', f('tunePerBar'), 'rest', f('restShare'), 'pocket', f('pocketLock'),
            '| pairs', Object.entries(pairs).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x.join(':')).join(' '));
    }
}
