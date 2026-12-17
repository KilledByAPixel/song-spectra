'use strict';
// Overnight 12, Task 2: the two leads the user heard as harsh (the Techno lead, the Lo-fi lead), made
// softer by SOUND only (no note moves: tools/note-identity.js). No harshness meter passed calibration
// (.superpowers/overnight-12/sound-REPORT.md), so each fix is pinned here by what it changed, dry, as
// tools/brilliance.js renders a voice (its 2-bar phrase at every register the part plays), with a floor
// on each side so the fix cannot drift into a dull or buried lead.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate']);

// The Techno lead owned the mix's 2-5 kHz (its share of the mix's own 2-5 kHz -0.9 dB, the highest of the
// four leads rated; its 2-5 kHz over the whole mix -16.1 dB, Synthwave's -20.6) and was drawn +5 dB hot
// (vol 1.8) in a third of songs or more. That draw is now 1.3: its songs' lead sits 1.2-1.9 dB lower over
// the mix (inside the +-2 dB the plan allows), its presence over the mix 1.2-2.0 dB lower. The saw and its
// sweep are as they were.
test('Techno lead: the hot level draw is 1.3, not 1.8 (both slots, still drawn)', () =>
{
    const vols = new Set;
    for (let seed = 1001; seed <= 1040; ++seed)
    {
        const song = P.generate('techno', {}, seeded(seed));
        for (const k of [4, 5])
            song.instruments[k].type == 'slead' && vols.add(song.instruments[k].vol);
    }
    assert.deepStrictEqual([...vols].sort(), [1, 1.3]);
});

// the dullness floor (overnight 11 saw Techno's octave-1 saw fall under -45 dB brilliance): the Techno lead's
// brightest take, dry, stays over -45 dB, and under the -35 dB harsh line
test('Techno lead: its brightest take stays between -45 and -35 dB brilliance (not dulled, not harsh)', () =>
{
    const { measure } = require('../tools/brilliance.js');
    const row = measure(['techno'], 8, 'slead').find(r => r.role == 'lead');
    assert.ok(row && row.max > -45 && row.max < -35, `techno lead slead ${row && row.max.toFixed(1)} dB`);
});

// the Lo-fi lead, worst first. Rhodes (fmpiano): the brightest Lo-fi lead in the song (2-5 kHz share -9.8 dB
// against Tape's -24), so it plays the FM piano's tone .3: its softening corner 3031 Hz, not 4000 (synth.js,
// synthFmSoftHz; every other style's fmpiano plays .5, 4000 Hz, bit for bit as before)
function dry(style, k, type, seeds)
{
    const B = require('../tools/brilliance.js'), { profile } = require('../tools/judge/mix-profile.js'), rows = [];
    for (let seed = 1001; seed < 1001 + seeds; ++seed)
    {
        const song = B.P.generate(style, {}, seeded(seed)), inst = song.instruments[k];
        if (!inst || inst.type != type)
            continue;
        const layout = B.P.songLayout(B.P.songValidate(JSON.parse(JSON.stringify(song))));
        for (const shift of B.registers(song, layout, k, inst, 'lead'))
        {
            const { bands } = profile(B.render(song, inst, 'lead', shift), B.P.musicRate);
            rows.push({ seed, shift, brilliance: bands.brilliance, presence: bands.presence });
        }
    }
    const sorted = key => rows.map(r => r[key]).sort((a, b) => a - b);
    return { n: rows.length, max: key => sorted(key).at(-1), median: key => sorted(key)[rows.length >> 1] };
}

test('Lo-fi Rhodes lead (fmpiano): tone .3, its top and presence softened, not dulled', () =>
{
    for (let seed = 1001; seed <= 1060; ++seed)
    {
        const lead = P.generate('lofi', {}, seeded(seed)).instruments[5];
        lead.type == 'fmpiano' && assert.deepStrictEqual(lead.knobs, [.3, .5, .5], `${seed}`);
    }
    const r = dry('lofi', 5, 'fmpiano', 60);
    assert.ok(r.n >= 10, `${r.n} takes`);
    // before: brilliance max -34.5 dB (over the harsh line), presence (3-6 kHz) max -10.5
    assert.ok(r.max('brilliance') < -40, `brilliance max ${r.max('brilliance').toFixed(1)}`);
    assert.ok(r.max('presence') < -12, `presence max ${r.max('presence').toFixed(1)}`);
    // the floor: still an electric piano with a top (median before: brilliance -37.7, presence -14.0)
    assert.ok(r.median('brilliance') > -52 && r.median('presence') > -20, `medians ${r.median('brilliance').toFixed(1)} ${r.median('presence').toFixed(1)}`);
});

// part B: the held fmpiano voices of tests/overnight9.test.js (harshFound), on the same lever: House's counter
// (brilliance max -31.5 dB, seed 1005 +1) and Jazz-hop's Corner lead (-33.4, seed 1002 +9) play tone .3, the
// softening corner 3031 Hz. The House/Jazz-hop chords' fmpiano (max -41.0/-41.8) stay at .5.
for (const [style, k, role, before] of [['house', 7, 'counter', [-31.5, -36.7]], ['jazzhop', 5, 'lead', [-33.4, -37.9]]])
    test(`${style} ${role} (fmpiano): tone .3, under the harsh line, not dulled`, () =>
    {
        for (let seed = 1001; seed <= 1060; ++seed)
        {
            const inst = P.generate(style, {}, seeded(seed)).instruments[k];
            inst && inst.type == 'fmpiano' && assert.deepStrictEqual(inst.knobs, [.3, .5, .5], `${seed}`);
        }
        const r = dry(style, k, 'fmpiano', 24);
        assert.ok(r.n >= 4, `${r.n} takes`);
        // before (8 seeds): brilliance max/mean ${before}
        assert.ok(r.max('brilliance') < -36, `brilliance max ${r.max('brilliance').toFixed(1)}`);
        // the floor: an electric piano with a top still (the good-rated tops sat in [-63, -38])
        assert.ok(r.median('brilliance') > -55 && r.median('presence') > -24, `medians ${r.median('brilliance').toFixed(1)} ${r.median('presence').toFixed(1)}`);
    });
