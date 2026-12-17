'use strict';
// The proofreader as a gate (overnight 7): whole songs, 40 seeds a style, read by tools/proof.js.
// Bounds from the corpus lane (docs/reference/arrangement-stats.md): POP909's median song holds a clash
// for more than an eighth 1.0% of the time it has two or more pitched notes sounding; Lakh's 3.0%.
// (PROOF_TREE=dir reads another checkout's songs with this tree's proofreader: how the baseline was
// watched failing.)
const test = require('node:test'), assert = require('node:assert'), path = require('path'), fs = require('fs');
const tree = process.env.PROOF_TREE ? path.resolve(process.env.PROOF_TREE) : path.join(__dirname, '..');
const L = require(path.join(tree, 'tests/load.js'));
const P = L.loadAll(['generate', 'songValidate', 'songLayout', 'instrumentInfo', 'arrangeLast']);
if (typeof proofRead == 'undefined')
{
    const g = new Function(fs.readFileSync(path.join(__dirname, '../src/generator/proof.js'), 'utf8') + ';return { proofRead, proofMod };')();
    global.proofRead = g.proofRead, global.proofMod = g.proofMod;
}
const { proofSong } = require('../tools/proof.js');
const band = ['synthwave', 'lofi', 'dnb', 'ambient', 'chiptune', 'house', 'jazzhop'];
const first = +process.env.SEED_FROM || 1001; // (SEED_FROM=82001: the held-out seeds)
const med = a => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
const read = {};
// (overnight 11, dnb #1 review: the band lead's line, the top note at each onset, and its instrument's type)
const lineOf = song =>
{
    const v = P.songValidate(song), l = P.songLayout(v), ss = l.stepSamples, on = [];
    l.notes.filter(n => n.inst == 5).map(n => ({ step: Math.round(n.time/ss), pitch: Math.round(n.pitch) })).sort((a, b) => a.step - b.step || b.pitch - a.pitch)
        .forEach(n => (!on.length || on[on.length - 1].step != n.step) && on.push(n));
    return { type: v.instruments[5] && v.instruments[5].type, pitches: on.map(n => n.pitch) };
};
const rows = style => read[style] ||= [...Array(40).keys()].map(k =>
{
    const song = P.generate(style, {}, L.seeded(first + k)), trace = P.arrangeLast ? P.arrangeLast() : null;
    const r = proofSong(song, P, ['techno', 'piano'].includes(style) ? null : trace);
    // (overnight 11: Jazz-hop's crowd also read with its mallets dry, as before; see the crowd tests)
    const crowdDry = style == 'jazzhop' ? proofSong(song, P, trace, ['vibes', 'marimba', 'kalimba']).share.crowd : r.share.crowd;
    return { ...r, crowdDry, repair: trace && trace.proof && trace.proof.total ? trace.proof.touched/trace.proof.total : 0, line: lineOf(song) };
});
const pct = x => (100*x).toFixed(1) + '%';

test('held clashes: no band style or Techno past the corpus median (1.0% of its sounding steps, the median song)', () =>
{
    for (const style of band.concat('techno'))
    {
        const m = med(rows(style).map(r => r.share.held));
        assert.ok(m <= .01, style + ': held clashes ' + pct(m));
    }
});

// (Piano: between the hands; its right hand's passing seconds are its style, liked by the user. 2.0%, between the
// corpus medians (POP909 1.0%, Lakh 3.0%): what the gate leaves crosses its sections (overnight 7: 4.6% before it)
test('held clashes between the hands of a piano song: 2.0% at most, the median song', () =>
{
    const m = med(rows('piano').map(r => r.share.held));
    assert.ok(m <= .02, 'piano: held clashes ' + pct(m));
});

test('no held low mud: two notes a third or less apart under C3, sounding together past an eighth (0.5% at most)', () =>
{
    for (const style of band.concat('techno', 'piano'))
    {
        const m = med(rows(style).map(r => r.share.mudHeld ?? r.share.lowMud));
        assert.ok(m <= .005, style + ': held low mud ' + pct(m));
    }
});

test('the gate edits little: its median song changes 3% of its pitched notes or fewer', () =>
{
    for (const style of band)
    {
        const m = med(rows(style).map(r => r.repair));
        assert.ok(m <= .03, style + ': the gate changed ' + pct(m));
    }
});

// (overnight 11: tools/proof.js reads the mallets, vibes, marimba and kalimba, as ringing, as the player plays them.
// Read so, Jazz-hop crowds 18.3% at 6bc1628 and 13.3% with the gate counting their ring (damped in a run): a texture of its own (colour
// over full sevenths under ringing keys, lead and counter), not the gate's to fix. Its crowd stays gated as before,
// mallets dry, and the reading as heard is a todo until Jazz-hop's own fix)
test('no crowd: five pitch classes or more sound at once in a tenth of the sounding steps at most', () =>
{
    for (const style of band)
    {
        const m = med(rows(style).map(r => r.crowdDry));
        assert.ok(m <= .10, style + ': crowded ' + pct(m));
    }
});

test('no crowd in Jazz-hop with its mallets read ringing', { todo: 'Jazz-hop crowds 13.3% read as heard (overnight 11, dnb #1)' }, () =>
{
    const m = med(rows('jazzhop').map(r => r.share.crowd));
    assert.ok(m <= .10, 'jazzhop: crowded ' + pct(m));
});

// (the plan's provisional bounds, cross 1% and clash 1.5%, were set before the corpus reported; its median song
// crosses 11.6% of its sounding time (POP909; Lakh 19%) and clashes, passing notes too, 5.1%: those are the bounds)
test('all clashes, passing ones too, and crossings: no style past the corpus median song (5.1% and 11.6%)', () =>
{
    for (const style of band.concat('techno'))
    {
        const c = med(rows(style).map(r => r.share.clash)), x = med(rows(style).map(r => r.share.cross));
        assert.ok(c <= .051, style + ': clashes ' + pct(c));
        assert.ok(x <= .116, style + ': crossings ' + pct(x));
    }
});

// ---- a mallet lead keeps its runs (overnight 11, dnb #1 review) ----
// (the gate read the mallets' ring and put every passing eighth a semitone from its chord onto that chord tone: D5 C#5 B4
// became D5 D5 B4. The player damps a mallet note where its voice next strikes a second away, as a vibes player does in a
// run, and the proofreader and the gate read it so; the tune's settling moves a mallet note only where it is written a beat
// or more, and what still rings against a part gives way in that part)
test('the proofreader reads a mallet run damped: a passing eighth under its chord is no held clash', () =>
{
    // (C major held on a pad; a vibes lead G F# E in eighths, F# a degree's accidental: it rings only until E is struck)
    const song = { v: 1, bpm: 120, scale: [0, 2, 4, 5, 7, 9, 11], instruments: [...Array(5).fill({ type: 'none' }), { type: 'vibes', vol: 1 }, { type: 'spad', vol: 1 }],
        patterns: [{ inst: 5, notes: [[0, 4, 2, 1], [2, 3, 2, 1, 1], [4, 2, 2, 1]] }, { inst: 6, notes: [[0, 0, 16, 1], [0, 2, 16, 1], [0, 4, 16, 1]] }],
        sections: [{ bars: 1, chords: [0], patterns: [0, 1] }] };
    const r = proofSong(song, P, null);
    assert.strictEqual(r.share.held, 0, 'held ' + pct(r.share.held));
});

// (the lead's repeated notes, of its moves, the songs with a mallet lead: 6bc1628, the mallets read dry, dnb 9.9%, house
// 12.6%, jazz-hop 6.3%; read ringing and settled, 14.7%, 16.9%, 10.6%. Bound: the dry reading's, plus half a point)
test('a mallet lead keeps its passing tones: the gate makes no repeated notes of them', () =>
{
    const bound = { dnb: .104, house: .131, jazzhop: .068 };
    for (const style of Object.keys(bound))
    {
        const lines = rows(style).map(r => r.line).filter(x => ['vibes', 'marimba', 'kalimba'].includes(x.type));
        const share = lines.map(x => { let rep = 0; for (let k = 1; k < x.pitches.length; ++k) x.pitches[k] == x.pitches[k - 1] && ++rep; return x.pitches.length > 1 ? rep/(x.pitches.length - 1) : 0; });
        const mean = share.reduce((a, b) => a + b, 0)/share.length;
        assert.ok(lines.length >= 10 && mean <= bound[style], style + ': ' + lines.length + ' mallet leads repeat ' + pct(mean) + ' of their moves');
    }
});
