'use strict';

// The public-domain skeletons (tools/pd-skeletons.js) curated into a library the Piano style
// draws from: src/generator/library/piano-pd.js (generated: do not edit by hand).
//   node tools/pd-library.js --candidates   the curated set before review: tools/.cache/pd-piano/candidates.json
//   node tools/pd-library.js                the library: only candidates a review saw and kept
// REVIEWS: tools/pd-reviews.json, { reviewed: [id#hash], rejected: [ids] }, filled from the review
// documents in docs/gates/ (each review's final JSON list of rejections). The first round's
// record (tools/pd-rejects.json) stays as it was.
// CURATION (fixed here, not tuned to taste), each metre on its own (a bar of 16 steps in 4/4,
// 12 in 3/4; a cell is two bars):
//   progressions  at least 3 different numerals, and at most 2 chromatic chords (a secondary
//                 dominant, a borrowed chord) in the 8 bars: colour, not a modulation
//   cells         4 to 9 notes, at least two different note lengths, at least 3 different tones;
//                 breathing (a beat of silence in a statement or a cadence, an eighth in a climax)
//                 yet sounding through at least 7/16 of the two bars; at most 4 from one piece; up to
//                 70 major and 40 minor a metre, round-robin across pieces
//   patterns      onsets in at least 2 beats, sounding half a bar in all; not oom-pah (kept out of
//                 the lyrical pools); at most 3 from one piece; up to 30 of each density a metre
// Velocities: the scores' MIDI is flat, so cells take the library's accents (the downbeat
// strongest, then the strong beats, the beat, the off-beat) and the left hand sits under the
// melody (.32 to .48, as pl-a1..3).
const fs = require('fs'), path = require('path');
const sk = JSON.parse(fs.readFileSync(path.join(__dirname, '.cache/pd-piano/skeletons.json'), 'utf8'));
const candidatesOnly = process.argv.includes('--candidates');

const barOf = meter => meter*4;
const accent = (s, meter) => { const b = barOf(meter); return s%b == 0 ? .64 : meter == 4 && s%8 == 0 ? .58 : s%4 == 0 ? .52 : .46; };
const lhAccent = (s, v, meter) => s == 0 && v == -4 ? .48 : (meter == 4 ? s%8 == 0 : s%12 == 0) ? .4 : s%4 == 0 ? .36 : .32;
const roundRobin = (list, perSource, cap) =>
{
    const by = new Map;
    for (const x of list)
        (by.get(x.source.mutopia) || by.set(x.source.mutopia, []).get(x.source.mutopia)).push(x);
    const out = [];
    for (let round = 0; round < perSource && out.length < cap; ++round)
        for (const group of by.values())
            group[round] && out.length < cap && out.push(group[round]);
    return out;
};
const brief = s => ({ mutopia: s.mutopia, composer: s.composer.replace(/ \(.*\)$/, ''), title: s.title, bar: s.bar });

const chromatic = c => c.includes('/') || c.startsWith('b') || c.startsWith('#');
const progressions = sk.progressions.filter(p => new Set(p.chords).size >= 3 && p.chords.filter(chromatic).length + (p.modes[0] == 'major' ? p.chords.filter(c => c == 'iv').length : 0) <= 2)
    .map(p => ({ id: p.id, rev: 1, role: p.role, cadence: p.cadence, chords: p.chords, modes: p.modes, meter: p.meter, source: brief(p.source) }));
const silence = c => { const span = 2*barOf(c.meter), on = new Array(span).fill(0); c.notes.forEach(n => { for (let s = n[0]; s < Math.min(span, n[0] + n[3]); ++s) on[s] = 1; }); return on.filter(x => !x).length; };
const goodCell = c => c.notes.length >= 4 && c.notes.length <= 9 && new Set(c.notes.map(n => n[3])).size >= 2 &&
    new Set(c.notes.map(n => n[1] + n[2])).size >= 3 && silence(c) >= (c.role == 'climax' ? 2 : 4) && 2*barOf(c.meter) - silence(c) >= 7/16*2*barOf(c.meter);
const shapeCell = c => ({ id: c.id, rev: 1, role: c.role, register: c.register, notes: c.notes.map(([s, k, v, len]) => [s, k, v, len, accent(s, c.meter)]), modes: c.modes, meter: c.meter, source: brief(c.source) });
const cells = [3, 4].flatMap(meter => [
    ...roundRobin(sk.cells.filter(c => c.meter == meter && goodCell(c) && c.modes[0] == 'major'), 4, 70),
    ...roundRobin(sk.cells.filter(c => c.meter == meter && goodCell(c) && c.modes[0] == 'minor'), 4, 40)]).map(shapeCell);
const accompaniments = [3, 4].flatMap(meter => ['sparse', 'flowing', 'busy'].flatMap(density =>
    roundRobin(sk.accompaniments.filter(a => a.meter == meter && a.density == density && new Set(a.notes.map(n => n[0] >> 2)).size >= 2 &&
        a.notes.reduce((s, n) => s + n[2], 0) >= barOf(meter)/2), 3, 30)))
    .map(a => ({ id: a.id, rev: 1, density: a.density, notes: a.notes.map(([s, v, len]) => [s, v, len, lhAccent(s, v, a.meter)]), meter: a.meter, source: brief(a.source) }));

if (candidatesOnly)
{
    fs.writeFileSync(path.join(__dirname, '.cache/pd-piano/candidates.json'), JSON.stringify({ progressions, cells, accompaniments }, null, 1));
    const count = (list, f) => list.reduce((m, x) => (m[f(x)] = (m[f(x)] || 0) + 1, m), {});
    console.log('candidates:', progressions.length, 'progressions', JSON.stringify(count(progressions, p => p.meter + '/4')), cells.length, 'cells', JSON.stringify(count(cells, c => c.meter + '/4')), accompaniments.length, 'patterns', JSON.stringify(count(accompaniments, a => a.meter + '/4')));
    return;
}

const reviews = JSON.parse(fs.readFileSync(path.join(__dirname, 'pd-reviews.json'), 'utf8'));
// a review is of an entry's content: reviewed lists id#hash (sha1 of its chords or notes), so an
// entry re-extracted differently under the same id waits for a new review
const hash = x => x.id + '#' + require('crypto').createHash('sha1').update(JSON.stringify(x.chords || x.notes)).digest('hex').slice(0, 8);
const reviewed = new Set(reviews.reviewed), rejected = new Set(reviews.rejected), kept = x => reviewed.has(hash(x)) && !rejected.has(x.id);
// THE FIRST ROUND CARRIED: its reviewed entries (library/piano-pd-1.js, all 4/4) join this round's,
// less those this round's curation leaves out by source (marches, rags, drills, études, famous
// themes: the same tests as tools/pd-skeletons.js); a cell must still pass the library gate
// (tests/library.test.js, composeCell)
const r1 = new Function(fs.readFileSync(path.join(__dirname, '../src/generator/library/piano-pd-1.js'), 'utf8') + '\nreturn libraryPianoPD1;')();
const notLyrical = /\b(march|marche|rag|polka|galop|exercise|exercises|übung|übungsstücke|etude|étude|etüde|fugue|fuga|toccata|tarantella|mazurka)\b|sousa|czerny|joplin|turpin|hunter|lanciers|gladiator/i;
const tooFamous = /symphony no\.? ?5|symphonie no\.? ?5|hall of the mountain king|stars and stripes|raindrop|prelude:? op\.? ?28,? no\.? ?15|alla turca|für elise|fur elise|moonlight|mondschein/i;
const carried = x => !notLyrical.test(x.source.composer + ' ' + x.source.title) && !tooFamous.test(x.source.title) && !rejected.has(x.id);
const round1 = x => ({ ...x, meter: 4, round: 1 });
const lib = { id: 'piano-pd', rev: 2, status: 'pd-skeletons, reviewed (round 2, with round 1 carried)',
    progressions: [...progressions.filter(kept), ...r1.progressions.filter(carried).map(round1)],
    cells: [...cells.filter(kept), ...r1.cells.filter(carried).map(round1)],
    accompaniments: [...accompaniments.filter(kept), ...r1.accompaniments.filter(carried).map(round1)] };
const pieces = [...new Set([...lib.progressions, ...lib.cells, ...lib.accompaniments].map(x => x.source.mutopia))].length;
const text = `'use strict';

///////////////////////////////////////////////////////////////////////////////
// library/piano-pd.js - skeletons from public-domain piano scores (GENERATED by
// tools/pd-library.js from tools/pd-skeletons.js: do not edit by hand)
//
// Progressions (numerals a bar), two-bar melodic cells (chord tones, scale steps and chromatic
// approaches, as library/piano-lyrical.js) and left-hand patterns, in 4/4 and 3/4 (each entry's
// meter), taken from ${pieces} solo-piano pieces of the Mutopia Project whose editions are dedicated
// to the public domain (each entry names its piece and bar; provenance and hashes:
// docs/SOURCES.md). Only entries a fresh review saw and kept (tools/pd-reviews.json). A skeleton,
// not the piece: a cell is realized over the song's own chords in its own key.
//
// Counts: ${lib.progressions.length} progressions, ${lib.cells.length} cells, ${lib.accompaniments.length} patterns.
// Called from: piano.js (the lyrical writing draws on it alongside the reviewed library).
///////////////////////////////////////////////////////////////////////////////

const libraryPianoPD = ${JSON.stringify(lib)};
`;
fs.writeFileSync(path.join(__dirname, '../src/generator/library/piano-pd.js'), text);
console.log(`piano-pd.js: ${(text.length/1024).toFixed(0)} KB, ${pieces} pieces, ${lib.progressions.length} progressions, ${lib.cells.length} cells, ${lib.accompaniments.length} patterns`);
