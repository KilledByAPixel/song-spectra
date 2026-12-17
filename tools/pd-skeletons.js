'use strict';

// Skeletons from public-domain piano scores (plan §3.3 D.2): progressions with their harmonic
// rhythm and cadences, two-bar melodic cells (rhythm and contour, in the library's own terms),
// and left-hand patterns, taken from the Mutopia MIDI files tools/fetch-pd-piano.js downloaded.
// Not the pieces themselves: a progression is a list of numerals, a cell is chord tones and
// scale steps (realized over the song's own chords in its own key), a pattern is chord-tone
// shapes. Each entry names its source piece and its metre.
//   node tools/pd-skeletons.js      writes tools/.cache/pd-piano/skeletons.json and a report
//
// SECOND VERSION (overnight 2), from the reviews docs/gates/pass-3-pd-review-*.md:
//   - metres: 4/4, 2/2 and 2/4 (in pairs) as a 16-step bar; 3/4 as a 12-step bar
//   - the bar grid is phased to the score (a pickup shifts every bar): the offset that puts the
//     most bass onsets on bar lines
//   - SOURCES: marches, rags, polkas, drills (exercises, études, fugues) and themes too famous to
//     reuse are left out (the lyrical family only: tagged, not deleted, for later styles)
//   - CHORDS: the bass and strong beats weigh more; a tonic over the dominant in the bass before
//     V is the cadential 6/4 (V); a weak bar between two bars of one chord is that chord (a
//     passing or neighbour sonority); vii° beside a V is V7
//   - PROGRESSIONS: at least 4 changes in bars 1-6, no chord more than 2 bars running, not 5 of
//     8 bars on I and V, every secondary dominant resolves to its chord, a contrast does not
//     reach I by bar 2; every bar named with confidence but at most one (likely, and not in the
//     cadence); windows step by 4 bars, and one sharing 6 of 8 chords with an earlier is a duplicate
//   - CELLS: each chord tone's octave is chosen against where compose.js will place it (anchor +
//     composeShape), so a chord change keeps the source contour; bar 1 sounds (at least 2
//     notes, the first by beat 2); onsets on the beat grid (not all off it); no sixteenth
//     blips; scale steps of at most 2, approaches at most an eighth; the top voice continuous
//     (no leap over an octave); not figuration (an even run of chord tones, a two-note
//     oscillation, three repeats); the role from the shape (climax: rises at least a fifth to a
//     peak after its start; cadence: ends long on the root or third; else statement)
//   - PATTERNS: a root bass on the downbeat; at least 2 different chord tones with the third
//     (or seventh) among them; sounding past the middle of the bar; nothing a third or seventh
//     close over the bass; the density from onsets and the fastest note (sparse: up to 3 onsets
//     on the eighth grid; flowing: 4 to 6 on the eighth grid; busy: sixteenths or more);
//     oom-pah (bass on the strong beats, chords on the others) tagged, not lyrical

const fs = require('fs'), path = require('path');
const { readMidi } = require('./midi.js');
const { playerFiles } = require('../tests/load.js');
const H = new Function([...playerFiles.map(f => `src/player/${f}.js`), 'src/generator/tables.js', 'src/generator/harmony.js']
    .map(f => path.join(__dirname, '..', f)).filter(fs.existsSync).map(f => fs.readFileSync(f, 'utf8')).join('\n') +
    '\nreturn { harmonyParse, harmonyRealize, harmonyPitch, musicScales };')();

const dir = path.join(__dirname, '.cache/pd-piano'), index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
const candidates = {
    major: ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°', 'V7', 'ii7', 'IVmaj7', 'iv', 'bVI', 'bVII', 'V/V', 'V7/V', 'V/vi', 'V7/vi', 'V/ii', 'V7/IV'],
    minor: ['i', 'ii°', 'III', 'iv', 'v', 'V', 'VI', 'VII', 'V7', 'iv7', '#vii°', '#vii°7', 'V/III', 'V/iv', 'V7/iv'],
};
// a secondary dominant and the chord it must resolve to
const resolvesTo = { 'V/V': ['V', 'V7'], 'V7/V': ['V', 'V7'], 'V/vi': ['vi'], 'V7/vi': ['vi'], 'V/ii': ['ii', 'ii7'], 'V7/IV': ['IV', 'IVmaj7'], 'V/III': ['III'], 'V/iv': ['iv', 'iv7'], 'V7/iv': ['iv', 'iv7'] };
const pcs = (numeral, scale) => H.harmonyRealize({ ...H.harmonyParse(numeral, scale), bass: 0 }, scale).map(t => ((H.harmonyPitch(scale, t)%12) + 12)%12);
const composeShape = v => [0, 4, 7, 10][((v%4) + 4)%4] + 12*Math.floor(v/4); // (as compose.js)

// sources outside the lyrical family (by title or composer), and themes too famous to reuse
const notLyrical = /\b(march|marche|rag|polka|galop|exercise|exercises|übung|übungsstücke|etude|étude|fugue|fuga|toccata|tarantella|mazurka)\b|sousa|czerny|joplin|turpin|hunter/i;
const tooFamous = /symphony no\.? ?5|symphonie no\.? ?5|hall of the mountain king|stars and stripes|raindrop|prelude op\.? ?28,? no\.? ?15|alla turca|für elise|fur elise|moonlight|mondschein/i;

function analyse(entry)
{
    const m = readMidi(fs.readFileSync(path.join(dir, entry.file)));
    const [num, den] = m.timeSig;
    const meter = num/den == 1 || num/den == .5 ? 4 : num == 3 && den == 4 ? 3 : 0;
    if (!meter || !m.keySig) return null;
    const minor = m.keySig.minor, scaleName = minor ? 'minor' : 'major', scale = H.musicScales[scaleName];
    const tonic = ((m.keySig.sharps*7 + (minor ? 9 : 0))%12 + 12)%12;
    const step = m.division/4, barSteps = meter*4;
    const staves = m.tracks.filter(t => t.notes.length);
    if (staves.length != 2) return null;
    const avg = t => t.notes.reduce((s, n) => s + n.pitch, 0)/t.notes.length;
    const [treble, bass] = avg(staves[0]) >= avg(staves[1]) ? staves : [staves[1], staves[0]];
    const q = n => ({ ...n, s: Math.round(n.tick/step), len: Math.max(1, Math.round(n.dur/step)), rel: n.pitch - 60 - tonic });
    let T = treble.notes.map(q), B = bass.notes.map(q);
    // phase the bar grid: the offset putting the most bass onsets on bar lines (a pickup)
    let phase = 0, best = -1;
    for (let o = 0; o < barSteps; ++o)
    {
        const hits = B.filter(n => (n.s - o)%barSteps == 0).length;
        hits > best && (best = hits, phase = o);
    }
    T = T.map(n => ({ ...n, s: n.s - phase })).filter(n => n.s >= 0);
    B = B.map(n => ({ ...n, s: n.s - phase })).filter(n => n.s >= 0);
    const bars = Math.ceil(Math.max(...T.concat(B).map(n => n.s + n.len))/barSteps);
    if (bars < 8) return null;
    const pc = p => ((p%12) + 12)%12, strong = s => s%barSteps == 0 ? 2 : s%(barSteps/(meter == 3 ? 3 : 2)) == 0 ? 1.5 : 1;

    // each bar's chord
    let chords = [];
    for (let b = 0; b < bars; ++b)
    {
        const inBar = T.concat(B).filter(n => n.s < (b + 1)*barSteps && n.s + n.len > b*barSteps), w = new Array(12).fill(0);
        const low = B.filter(n => n.s >= b*barSteps && n.s < b*barSteps + 4).sort((x, y) => x.pitch - y.pitch)[0];
        for (const n of inBar)
            w[pc(n.rel)] += (Math.min(n.s + n.len, (b + 1)*barSteps) - Math.max(n.s, b*barSteps))*strong(Math.max(n.s, b*barSteps));
        low && (w[pc(low.rel)] += 12);
        const total = w.reduce((s, x) => s + x, 0);
        let top = null;
        for (const c of candidates[scaleName])
        {
            const tones = pcs(c, scale), hit = tones.reduce((s, t) => s + w[t], 0), root = tones[0];
            const score = hit/total - .02*tones.length + (low && pc(low.rel) == root ? .08 : 0) - (c.includes('/') || c.startsWith('b') || c == 'iv' && !minor ? .04 : 0);
            (!top || score > top.score) && (top = { numeral: c, score, cover: hit/total, bass: low && pc(low.rel) });
        }
        chords.push(total ? top : null);
    }
    const home = minor ? 'i' : 'I', dominantPc = (tonic + 7)%12 - tonic, isV = c => c && /^V7?$/.test(c.numeral);
    chords = chords.map((c, b) =>
    {
        if (!c) return c;
        const prev = chords[b - 1], next = chords[b + 1];
        // the cadential 6/4: a tonic over the dominant in the bass, before V
        if (c.numeral == home && c.bass == ((7%12) + 12)%12 && isV(next)) return { ...c, numeral: 'V', cover: Math.max(c.cover, .8) };
        // a passing or neighbour sonority: a weaker bar between two bars of one chord
        if (prev && next && prev.numeral == next.numeral && prev.numeral != c.numeral && c.cover < .85) return { ...c, numeral: prev.numeral };
        // vii° beside a V: the dominant without its root
        if (/^#?vii°/.test(c.numeral) && (isV(prev) || isV(next))) return { ...c, numeral: 'V7' };
        return c;
    });
    const confident = c => c && c.cover >= .66, likely = c => c && c.cover >= .55;

    // progressions: 8-bar windows by phrase
    const progressions = [];
    for (let b = 0; b + 8 <= bars; b += 4)
    {
        const win = chords.slice(b, b + 8);
        // every bar named with confidence, but one, which must still be likely and not a cadence bar
        const unsure = win.map((c, i) => confident(c) ? -1 : i).filter(i => i >= 0);
        if (unsure.length > 1 || unsure.some(i => i >= 6 || !likely(win[i]))) continue;
        const ns = win.map(c => c.numeral), base = n => n.replace('7', '');
        const changes = ns.slice(1, 6).filter((n, i) => n != ns[i]).length;
        let held = 1, maxHeld = 1;
        for (let i = 1; i < 8; ++i) held = ns[i] == ns[i - 1] ? held + 1 : 1, maxHeld = Math.max(maxHeld, held);
        const tonicDominant = ns.filter(n => n == home || base(n) == 'V').length;
        const secondaryOk = ns.every((n, i) => !resolvesTo[n] || (i + 1 < 8 && resolvesTo[n].includes(ns[i + 1])));
        if (changes < 4 || maxHeld > 2 || tonicDominant >= 5 || !secondaryOk) continue;
        const last = ns.slice(-2).map(base).join(' ');
        const type = last == `V ${home}` ? 'closed' : last == (minor ? 'iv i' : 'IV I') ? 'plagal' : last == (minor ? 'V VI' : 'V vi') ? 'deceptive' : base(ns[7]) == 'V' ? 'open' : null;
        if (!type) continue;
        const role = ns[0] == home ? 'statement' : ns[1] != home ? 'contrast' : null;
        role && progressions.push({ chords: ns, cadence: type, role, bar: b, mode: scaleName, meter });
    }

    // the melody: the treble's highest note at each onset
    const top = [];
    for (const n of T)
        (!top.length || top[top.length - 1].s != n.s) ? top.push(n) : n.pitch > top[top.length - 1].pitch && (top[top.length - 1] = n);
    const inScale = p => scale.includes(pc(p));
    const degreeOf = p => { let d = Math.floor(p/12)*7; while (scale[(d%7 + 7)%7] + 12*Math.floor(d/7) < p) ++d; while (scale[(d%7 + 7)%7] + 12*Math.floor(d/7) > p) --d; return d; };
    const cells = [], span = 2*barSteps;
    for (let b = 0; b + 2 <= bars; b += 2)
    {
        if (!confident(chords[b]) || !confident(chords[b + 1])) continue;
        const notes = top.filter(n => n.s >= b*barSteps && n.s < b*barSteps + span);
        if (notes.length < 4 || notes.length > 9) continue;
        // bar 1 sounds; the grid is right; no blips; the top voice is continuous
        const inBar1 = notes.filter(n => n.s < (b + 1)*barSteps);
        if (inBar1.length < 2 || inBar1[0].s - b*barSteps > 4) continue;
        if (!notes.some(n => (n.s - b*barSteps)%4 == 0) || notes.filter(n => (n.s - b*barSteps)%2).length > notes.length/2) continue;
        const lenOf = (n, i) => Math.min(n.len, (i + 1 < notes.length ? notes[i + 1].s : b*barSteps + span) - n.s);
        if (notes.some((n, i) => lenOf(n, i) < 2)) continue;
        if (notes.some((n, i) => i && Math.abs(n.rel - notes[i - 1].rel) > 12)) continue;
        // not figuration
        const rels = notes.map(n => n.rel), lens = notes.map(lenOf);
        const run = new Set(lens).size == 1 && notes.length >= 6;
        const oscillates = rels.length >= 5 && rels.every((r, i) => i < 2 || r == rels[i - 2]) && rels[0] != rels[1];
        const repeats = rels.some((r, i) => i >= 2 && r == rels[i - 1] && r == rels[i - 2]);
        if (run || oscillates || repeats) continue;
        const root0 = pcs(chords[b].numeral, scale)[0], anchor = notes[0].rel - pc(notes[0].rel - root0);
        const out = [];
        let ok = true;
        notes.forEach((n, i) =>
        {
            const k = Math.floor((n.s - b*barSteps)/barSteps), tones = pcs(chords[b + k].numeral, scale), idx = tones.indexOf(pc(n.rel));
            const len = lenOf(n, i), vel = .6, s = n.s - b*barSteps;
            if (idx >= 0)
            {
                // the octave whose placement (anchor + composeShape) lands nearest the note
                let v = idx, bestD = 99;
                for (let o = -3; o <= 4; ++o) { const d = Math.abs(anchor + composeShape(idx + 4*o) - n.rel); d < bestD && (bestD = d, v = idx + 4*o); }
                out.push([s, 'c', v, len, vel]);
            }
            else if (inScale(n.rel) && i > 0 && Math.abs(degreeOf(n.rel) - degreeOf(notes[i - 1].rel)) <= 2)
                out.push([s, 's', degreeOf(n.rel) - degreeOf(notes[i - 1].rel), len, vel]);
            else if (i + 1 < notes.length && Math.abs(notes[i + 1].rel - n.rel) == 1 && len <= 2)
                out.push([s, 'a', n.rel - notes[i + 1].rel, len, vel]);
            else ok = false;
        });
        ok = ok && out[0][1] == 'c' && out.every((x, i) => x[1] != 'a' || (out[i + 1] && out[i + 1][1] == 'c'));
        if (!ok) continue;
        // the role from the shape
        const peakAt = rels.indexOf(Math.max(...rels)), lastNote = out[out.length - 1];
        const role = peakAt > 0 && rels[peakAt] - rels[0] >= 7 ? 'climax' :
            lastNote[1] == 'c' && [0, 1].includes(((lastNote[2]%4) + 4)%4) && lastNote[3] >= barSteps/2 && lastNote[0] >= barSteps ? 'cadence' : 'statement';
        cells.push({ notes: out, bar: b, mode: scaleName, meter, role, range: Math.max(...rels) - Math.min(...rels) });
    }

    // left-hand patterns
    const patterns = [];
    for (let b = 0; b < bars; ++b)
    {
        if (!confident(chords[b])) continue;
        const inBar = B.filter(n => n.s >= b*barSteps && n.s < (b + 1)*barSteps);
        if (inBar.length < 2 || inBar.length > 10) continue;
        const tones = pcs(chords[b].numeral, scale), low = inBar.slice().sort((x, y) => x.s - y.s || x.pitch - y.pitch)[0];
        if (low.s != b*barSteps || pc(low.rel) != tones[0]) continue;
        const notes = [];
        let ok = true;
        for (const n of inBar)
        {
            const idx = tones.indexOf(pc(n.rel));
            if (idx < 0 || n.pitch < low.pitch) { ok = false; break; }
            const v = n === low ? -4 : idx + 4*Math.floor((n.rel - (low.rel + 12))/12);
            notes.push([n.s - b*barSteps, v, Math.min(n.len, (b + 1)*barSteps - n.s)]);
        }
        if (!ok) continue;
        const idxs = new Set(notes.filter(x => x[1] != -4).map(x => ((x[1]%4) + 4)%4));
        if (!(idxs.has(1) || idxs.has(3)) || new Set(notes.map(x => ((x[1]%4) + 4)%4)).size < 2) continue;
        if (!notes.some(([s, , len]) => s + len > barSteps/2)) continue;
        if (notes.some(([, v]) => v == -3 || v == -1)) continue; // a third or seventh close over the bass
        const onsets = [...new Set(notes.map(x => x[0]))].sort((x, y) => x - y), eighth = onsets.every(s => s%2 == 0);
        const strongBeats = meter == 3 ? [0] : [0, 8], chordsOff = onsets.filter(s => !strongBeats.includes(s)).every(s => notes.filter(x => x[0] == s).length >= 2);
        const oompah = onsets.length >= 3 && chordsOff && notes.filter(x => x[0] == 0).length == 1;
        const density = oompah ? 'oompah' : !eighth || onsets.length > 6 ? 'busy' : onsets.length <= 3 ? 'sparse' : 'flowing';
        patterns.push({ notes, bar: b, meter, density });
    }
    return { progressions, cells, patterns, bars, meter };
}

const out = { pieces: [], progressions: [], cells: [], accompaniments: [] }, seen = { c: new Set, a: new Set };
let used = 0, skipped = { notLyrical: 0, tooFamous: 0 };
for (const [id, e] of Object.entries(index))
{
    const label = `${e.title} ${e.composer}`;
    if (tooFamous.test(label)) { ++skipped.tooFamous; continue; }
    if (notLyrical.test(label)) { ++skipped.notLyrical; continue; }
    let r;
    try { r = analyse(e); } catch (err) { continue; }
    if (!r) continue;
    ++used;
    const source = { mutopia: +id, title: e.title, composer: e.composer, licence: e.licence, sha256: e.sha256 };
    out.pieces.push({ ...source, meter: r.meter, bars: r.bars, progressions: r.progressions.length, cells: r.cells.length, patterns: r.patterns.length });
    for (const p of r.progressions)
    {
        // a duplicate: sharing 6 of its 8 chords, place by place, with one already taken
        if (out.progressions.some(q => q.meter == p.meter && q.modes[0] == p.mode && q.chords.filter((c, i) => c == p.chords[i]).length >= 6)) continue;
        out.progressions.push({ id: `pd2-p${id}-${p.bar}`, rev: 1, role: p.role, cadence: p.cadence, chords: p.chords, modes: [p.mode], meter: p.meter, source: { ...source, bar: p.bar + 1 } });
    }
    for (const c of r.cells)
    {
        const key = c.meter + JSON.stringify(c.notes.map(n => n.slice(0, 4)));
        if (seen.c.has(key)) continue;
        seen.c.add(key);
        out.cells.push({ id: `pd2-c${id}-${c.bar}`, rev: 1, role: c.role, register: [0, 12], notes: c.notes, modes: [c.mode], meter: c.meter, source: { ...source, bar: c.bar + 1 } });
    }
    for (const a of r.patterns)
    {
        const key = a.meter + JSON.stringify(a.notes);
        if (seen.a.has(key)) continue;
        seen.a.add(key);
        out.accompaniments.push({ id: `pd2-a${id}-${a.bar}`, rev: 1, density: a.density, notes: a.notes, meter: a.meter, source: { ...source, bar: a.bar + 1 } });
    }
}
fs.writeFileSync(path.join(dir, 'skeletons.json'), JSON.stringify(out, null, 1));
const count = (list, f) => list.reduce((m, x) => (m[f(x)] = (m[f(x)] || 0) + 1, m), {});
console.log(`pieces analysed ${used} of ${Object.keys(index).length}; left out ${JSON.stringify(skipped)}`);
console.log('progressions', out.progressions.length, JSON.stringify(count(out.progressions, p => `${p.meter}/4 ${p.modes[0]} ${p.role}`)));
console.log('cells', out.cells.length, JSON.stringify(count(out.cells, c => `${c.meter}/4 ${c.modes[0]} ${c.role}`)));
console.log('patterns', out.accompaniments.length, JSON.stringify(count(out.accompaniments, a => `${a.meter}/4 ${a.density}`)));
