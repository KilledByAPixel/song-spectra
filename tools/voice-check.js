'use strict';

// Overnight 3: voice health checks (docs/gates/overnight-3-voice-checks.md). Catches defects,
// certifies nothing about how a voice sounds.
//   node tools/voice-check.js [type ...]     every drum and synth type, or the ones named
//   node tools/voice-check.js --self         shows the checks catch planted defects
// For each type: knob corners and middles x pitches x velocity tiers, rendered as voiceRev 2.
// HARD FAILURES (exit code 1):
//   - not deterministic (two renders differ)
//   - a non-finite sample
//   - raw peak over 1 (the voice's own output, before any mix)
//   - silence (peak under 1e-3) where a sound was asked for
//   - an end click: the last sample over 2e-3 (a voice must end faded)
//   - a start click: the first sample over 2e-2
//   - DC: |mean| over the second half of the note over 2% of the note's peak and over 10% of
//     that half's RMS, measured only where the half is at least 20 ms long and above -60 dB
//     (calibrated on the voices as they were: chip's square sat at 49% of peak; a decaying
//     pluck's 0.4% and a tom's 1.4% are the low end of real tails, not defects)
//   - render time over 80 ms per second of sound (a diagnostic, not a failure, with --load:
//     the machine is shared)
// Diagnostics printed (not gates): length, peak, crest factor, attack (samples to 90% of peak).
const path = require('path');
const { loadPlayer } = require(path.join(__dirname, '../tests/load.js'));
const P = loadPlayer(['instrumentTypes', 'instrumentInfo', 'instrumentRender', 'songValidate', 'musicRate']);

const checks = (s, ms, held) =>
{
    const bad = [];
    let peak = 0, nonFinite = 0;
    for (const x of s) isFinite(x) ? (peak = Math.max(peak, Math.abs(x))) : ++nonFinite;
    nonFinite && bad.push(nonFinite + ' non-finite');
    peak > 1 && bad.push('peak ' + peak.toFixed(3));
    peak < 1e-3 && bad.push('silent');
    s.length && Math.abs(s[s.length - 1]) > 2e-3 && bad.push('end click ' + s[s.length - 1].toFixed(4));
    s.length && Math.abs(s[0]) > 2e-2 && bad.push('start click ' + s[0].toFixed(4));
    const half = s.subarray(s.length >> 1);
    if (half.length > .02*P.musicRate)
    {
        let sum = 0, sq = 0;
        for (const x of half) sum += x, sq += x*x;
        const mean = sum/half.length, rms = Math.sqrt(sq/half.length);
        rms > 1e-3*peak && Math.abs(mean) > .02*peak && Math.abs(mean) > .1*rms && bad.push('DC ' + mean.toExponential(2));
    }
    !underLoad && ms/Math.max(.05, s.length/P.musicRate) > 80 && bad.push('slow ' + ms.toFixed(0) + ' ms for ' + (s.length/P.musicRate).toFixed(2) + ' s');
    return { bad, peak };
};

const underLoad = process.argv.includes('--load');
const make = (type, knobs) => P.songValidate({ v: 1, instruments: [{ type, knobs, voiceRev: 2 }], patterns: [{ inst: 0 }], sections: [{ bars: 1 }] }).instruments[0];

function checkType(type)
{
    const info = P.instrumentInfo(make(type, [.5, .5, .5])), knobsN = (P.instrumentTypes[type].knobNames || []).length || 3;
    const values = [0, .5, 1], corners = [];
    for (let c = 0; c < 3**knobsN; ++c)
        corners.push([...Array(knobsN).keys()].map(i => values[Math.floor(c/3**i) % 3]));
    const pitches = info.drum ? [0, -7, 7] : [-24, 0, 24], seconds = info.hold ? 1 : .25;
    let failures = 0, worst = 0, maxLen = 0, maxPeak = 0;
    for (const knobs of corners)
        for (const pitch of pitches)
            for (const vel of [0, 3])
            {
                // (time: the best of three renders, as tests/slices.test.js does: a single short
                // note's time is mostly compile and collection noise; the limit is unchanged)
                const inst = make(type, knobs);
                let a, b, ms = Infinity;
                for (let run = 0; run < 3; ++run)
                {
                    const t = performance.now(), s = P.instrumentRender(inst, pitch, seconds, vel);
                    ms = Math.min(ms, performance.now() - t);
                    run ? (b = s) : (a = s);
                }
                const { bad, peak } = checks(a, ms, info.hold);
                (a.length != b.length || a.some((x, i) => x !== b[i])) && bad.push('not deterministic');
                maxLen = Math.max(maxLen, a.length), maxPeak = Math.max(maxPeak, peak), worst = Math.max(worst, ms);
                if (bad.length && failures++ < 6)
                    console.log(`  FAIL ${type} knobs ${knobs} pitch ${pitch} vel ${vel}: ${bad.join(', ')}`);
            }
    console.log(`${failures ? 'FAIL' : 'ok  '} ${type}: ${corners.length*pitches.length*2} renders, longest ${(maxLen/P.musicRate).toFixed(2)} s, peak ${maxPeak.toFixed(3)}, slowest ${worst.toFixed(1)} ms${failures ? `, ${failures} failing` : ''}`);
    return failures;
}

if (process.argv[2] == '--self')
{
    // planted defects: each must be caught
    const n = 4410, f = k => Float32Array.from({ length: n }, (_, i) => Math.sin(i*.05)*Math.exp(-i/800)*(1 - i/n));
    const planted = { nan: f().map((x, i) => i == 100 ? NaN : x), dc: f().map(x => x + .05), click: f().map((x, i) => i == n - 1 ? .3 : x),
        clip: f().map(x => x*1.5), silent: new Float32Array(n), start: f().map((x, i) => i ? x : .5) };
    let ok = !checks(f(), 1, false).bad.length;
    console.log('clean fixture passes:', ok);
    for (const [name, s] of Object.entries(planted))
    {
        const { bad } = checks(s, 1, false);
        console.log(`planted ${name}: ${bad.length ? 'caught (' + bad.join(', ') + ')' : 'MISSED'}`);
        ok = ok && bad.length > 0;
    }
    process.exit(ok ? 0 : 1);
}

const drums = Object.keys(P.instrumentTypes).filter(t => P.instrumentTypes[t].drum);
const named = process.argv.slice(2).filter(a => !a.startsWith('--')), types = named.length ? named : Object.keys(P.instrumentTypes).filter(t => t != 'piano');
let failed = 0;
for (const type of types)
    failed += checkType(type) ? 1 : 0;
console.log(failed ? `${failed} type(s) failing` : 'all clean', `(drum types: ${drums.join(' ')})`);
process.exit(failed ? 1 : 0);
