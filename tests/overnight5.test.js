'use strict';
// Overnight 5: shorter intros, fuller writing, the drums' feel (docs/plan-overnight-5.md, tasks 9-14).
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'songValidate', 'songLayout']);
const songs = (style, count = 40) => [...Array(count).keys()].map(k => P.songValidate(P.generate(style, {}, seeded(1001 + k))));
const allStyles = ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'techno', 'house', 'jazzhop'];

// ---- task 9: intros of 2 or 4 bars, now and then 8, and an 8-bar intro develops ----
test('intros: at most 8 bars, 8 in at most a quarter of songs (and at least one), two lengths or more', () =>
{
    for (const style of allStyles)
    {
        const lengths = songs(style).map(v => v.sections[v.order[0]]).filter(s => s.name == 'intro').map(s => s.bars);
        assert.ok(lengths.length >= 30, `${style}: ${lengths.length} songs open with an intro`);
        assert.ok(lengths.every(b => b <= 8), `${style}: ${lengths}`);
        const eights = lengths.filter(b => b == 8).length;
        assert.ok(eights >= 1 && eights <= lengths.length/4, `${style}: ${eights} of ${lengths.length} intros are 8 bars`);
        assert.ok(new Set(lengths).size >= 2, `${style}: one length only`);
    }
});

test('an 8-bar intro develops: something enters at its bar 4 or later', () =>
{
    for (const style of allStyles)
        for (const v of songs(style))
        {
            const intro = v.sections[v.order[0]];
            if (intro.name != 'intro' || intro.bars != 8) continue;
            const l = P.songLayout(v), bar = l.stepSamples*l.barSteps, end = l.sections[0].end;
            const first = new Map;
            for (const n of l.notes)
                n.time < end && !first.has(n.inst) && first.set(n.inst, n.time);
            assert.ok([...first.values()].some(t => t >= 4*bar - 1), `${style} ${v.name}: every part starts in the intro's first 4 bars`);
        }
});

// ---- task 10: Piano, fuller: fewer still songs, a moving left hand that sounds the third ----
const pianoSongs = [...Array(100).keys()].map(k => P.generate('piano', {}, seeded(1001 + k)));
// the left hand (instrument 0) in a song's A sections: onsets a bar, and the share of bars it sounds the chord's third in
function leftHandA(song)
{
    const v = P.songValidate(song), l = P.songLayout(v), bar = l.barSteps, n = v.scale.length;
    let bars = 0, onsets = 0, thirds = 0;
    l.sections.forEach(s =>
    {
        const sec = v.sections[s.section];
        if (sec.name != 'A') return;
        const first = Math.round(l.stepAt(s.start)), count = sec.bars;
        for (let b = 0; b < count; ++b)
        {
            const lo = first + b*bar, hi = lo + bar, root = sec.chords[b % sec.chords.length];
            const third = (((v.key + v.scale[(root + 2) % n] + 12*Math.floor((root + 2)/n)) % 12) + 12) % 12;
            const here = l.notes.filter(x => x.inst == 0 && x.step >= lo && x.step < hi);
            ++bars, onsets += here.length;
            here.some(x => ((Math.round(x.pitch) % 12) + 12) % 12 == third) && ++thirds;
        }
    });
    return { bars, perBar: bars ? onsets/bars : 0, thirds: bars ? thirds/bars : 0 };
}
test('Piano: at most one song in five is still', () =>
{
    const still = pianoSongs.filter(s => s.edit.draws.feel == 'still').length;
    assert.ok(still <= 20, `${still} of 100`);
});
test('Piano: outside still songs, the left hand moves (4 onsets a bar or more in its A sections) and sounds the third in 3 bars of 4', () =>
{
    const rows = pianoSongs.filter(s => s.edit.draws.feel != 'still').map(leftHandA).filter(r => r.bars);
    const perBar = rows.reduce((a, r) => a + r.perBar, 0)/rows.length, thirds = rows.reduce((a, r) => a + r.thirds, 0)/rows.length;
    assert.ok(perBar >= 4, `${perBar.toFixed(2)} onsets a bar`);
    assert.ok(thirds >= .75, `the third in ${(100*thirds).toFixed(0)}% of bars`);
});

// ---- task 11: band styles, fuller where they peak ----
const { fullness } = require('../tools/writing.js');
const F = loadAll(['songLayout', 'instrumentInfo']);
test('every chorus or drop is fuller than the first verse: its middle covered more (or at least 85%), as many parts or more', () =>
{
    for (const style of allStyles)
        for (const v of songs(style))
        {
            const rows = fullness(F, v, style).perSection, verse = rows.find(r => r.name == 'verse');
            if (!verse) continue;
            for (const r of rows.filter(r => r.name == 'chorus' || r.name == 'drop'))
            {
                assert.ok(r.middleCover > verse.middleCover || r.middleCover >= .85, `${style} ${v.name}: ${r.name} covers ${r.middleCover.toFixed(2)}, the verse ${verse.middleCover.toFixed(2)}`);
                // (overnight 10, the voice cap: a peak can no longer add a line over its verse, and its one extra may cover a
                // few beats less than the verse's: a tenth of a part)
                // (Ambient sounds three lines at most, the same three in a verse and a peak: its parts are not compared)
                // (Deep house: its cores' drop tunes rest more than their verses, sparse and hooky: .15)
                style == 'ambient' || assert.ok(r.parts >= verse.parts - (style == 'house' ? .15 : .1),`${style} ${v.name}: ${r.name} ${r.parts.toFixed(2)} parts, the verse ${verse.parts.toFixed(2)}`);
            }
        }
});

// ---- task 14: the drums' feel, learned from real drummers (docs/reference/groove-stats.json) ----
const D = loadAll(['musicStyles', 'blockFillFeel']);
const played = ['lofi', 'dnb']; // (Action's feel taken out after listening, 2026-11-27)
test('a played style\'s kick, snare backbeat and hats follow its feel table (each scaled to the drum\'s top level)', () =>
{
    const top = { 0: 1, 1: .95, 2: .82 }, rowOf = { 0: 'kick', 1: 'snare', 2: 'hat' };
    for (const style of played)
    {
        let backbeats = 0, ghosted = 0;
        const feel = D.musicStyles[style].drumFeel;
        assert.ok(feel, style + ': a feel table');
        for (const v of songs(style, 20))
        {
            const n = v.beatsPerBar*v.stepsPerBeat;
            if (n != 16 || (feel.skip || []).includes(v.edit && v.edit.draws.groove)) continue;
            // (overnight 6: a part is one pattern a section, so every length is read, not the 2-bar ones; a
            // build's snare roll, a fill (a section's last bar) and the phrase's turn in each fourth bar apart)
            const builds = new Set(v.sections.filter(s => s.name == 'build' || s.name == 'ending').flatMap(s => s.patterns.map(x => x[0])));
            for (const p of v.patterns.filter((p, pi) => p.bars >= 2 && !builds.has(pi) && [0, 1, 2].includes(p.inst)))
                for (const [step, , , vel] of p.notes)
                {
                    const pos = step % 16, row = rowOf[p.inst], table = feel[row];
                    if (step >= (p.bars - 1)*n || step % (4*n) >= 4*n - 2) continue;
                    if (row == 'snare' && pos % 8 != 4) continue; // (the backbeat; ghosts apart)
                    if (row == 'snare' && ++backbeats && vel <= .4 && ++ghosted) continue; // (a backbeat displaced now and then leaves a ghost: counted below)
                    if (row == 'hat' && step % (2*n) >= 2*n - 2) continue;  // (the phrase's last lift)
                    const want = table[pos]/Math.max(...table)*top[p.inst];
                    assert.ok(Math.abs(vel - want) <= .1, `${style} ${v.name}: ${row} at ${pos}: ${vel} against ${want.toFixed(2)}`);
                }
        }
        assert.ok(ghosted <= .12*backbeats, `${style}: ${ghosted} of ${backbeats} backbeats are ghosts`); // (Adventure's hand drums may leave it soft)    }
    }
});
test('the machine styles keep the grid: no lag on their drums', () =>
{
    for (const style of ['techno', 'synthwave', 'chiptune'])
        for (const v of songs(style, 20))
            v.instruments.slice(0, 4).forEach((i, k) => assert.ok(!i.lag, `${style} ${v.name}: drum ${k} lags ${i.lag}`));
});
test('a fill rises as the drummers\' do: its loudest hit kept, the rest closer to it by the measured ramp', () =>
{
    const fill = { snare: [8, 10, 12, 13, 14, 15].map((s, i) => [s, 0, 1, +(.42 + .55*i/5).toFixed(2)]), perc: [] };
    const out = D.blockFillFeel(fill, .166);
    const vels = out.snare.map(x => x[3]);
    assert.strictEqual(Math.max(...vels), .97);
    assert.ok(Math.min(...vels) >= .78, `the softest ${Math.min(...vels)}`);
    vels.forEach((x, i) => i && assert.ok(x >= vels[i - 1], 'still rising'));
});

// ---- task 16: band leads from public-domain cells (the Piano style's Mutopia library) ----
const M = loadAll(['blockMelody', 'libraryPianoPD', 'musicScales']);
test('a cells lead is four public-domain cells over 8 bars: a statement twice, a climax, a cadence', () =>
{
    const cells = M.libraryPianoPD.cells.filter(c => (c.meter || 4) == 4);
    const onsetsOf = c => c.notes.filter(x => x[1] != 'r').map(x => x[0]).join(',');
    for (const [scaleName, mode] of [['minor', 'minor'], ['major', 'major'], ['dorian', 'minor']])
        for (let k = 0; k < 8; ++k)
        {
            const scale = M.musicScales[scaleName];
            const notes = M.blockMelody('cells', seeded(400 + k), { barSteps: 16, beats: 4, scaleLength: 7, scale, bars: 8, chords: [0, 5, 2, 6], register: 3 });
            const unit = u => notes.filter(x => x[0] >= 32*u && x[0] < 32*(u + 1)).map(x => x[0] - 32*u).join(',');
            const of = role => cells.filter(c => c.role == role && c.modes.includes(mode)).map(onsetsOf);
            assert.ok(of('statement').includes(unit(0)), `${scaleName} ${k}: bars 1-2 are a statement cell: ${unit(0)}`);
            assert.strictEqual(unit(1), unit(0), 'the statement again');
            assert.ok(of('climax').concat(of('statement')).includes(unit(2)), `bars 5-6: ${unit(2)}`);
            assert.ok(of('cadence').concat(of('statement')).includes(unit(3)), `bars 7-8: ${unit(3)}`);
            for (const [step, d, len, vel, acc = 0] of notes)
                assert.ok(Number.isInteger(d) && Math.abs(acc) <= 1 && len >= 1 && vel > 0 && step + len <= 8*16, JSON.stringify([step, d, len, vel, acc]));
        }
});
