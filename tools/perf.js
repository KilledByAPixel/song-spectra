'use strict';

// Bake cost of Piano and Synthwave songs as the generator writes them now (Pass 3 revised
// voices), with and without the sample pack: worst slice, whole bake time, time to a quick
// preview, and memory (array buffers at their peak during the bake).
//   node tools/perf.js            (run with nothing else busy: these are timings)
// The test gate is tests/slices.test.js (40 ms bound); this reports the numbers behind it.

const fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('../tests/load.js');
const P = loadAll(['generate', 'musicBakeSteps', 'musicRegisterPack', 'musicRenderContext', 'musicRate']);

function run(song, options = {})
{
    const steps = P.musicBakeSteps(song, options), t0 = performance.now();
    let worst = 0, peak = 0, slices = 0;
    for (let done = false; !done; ++slices)
    {
        const t = performance.now();
        done = steps.next().done;
        worst = Math.max(worst, performance.now() - t);
        slices % 64 || (peak = Math.max(peak, process.memoryUsage().arrayBuffers));
    }
    return { worst: +worst.toFixed(1), total: Math.round(performance.now() - t0), peakMB: Math.round(peak/1048576) };
}

function report(label, ctx)
{
    for (const style of ['piano', 'synthwave'])
        for (const seed of [7, 301, 302])
        {
            global.gc && gc();
            const song = P.generate(style, {}, seeded(seed));
            run(song, { renderCtx: ctx }); // warm up
            const whole = run(song, { renderCtx: ctx }), preview = run(song, { renderCtx: ctx, until: 8*P.musicRate });
            console.log(label.padEnd(8), `${style}-${seed}`.padEnd(15), JSON.stringify({ worstSliceMs: whole.worst, bakeMs: whole.total, previewMs: preview.total, peakArrayBuffersMB: whole.peakMB }));
        }
}

report('dsp', P.musicRenderContext());
const pack = ['../packs/piano-upright.mgpk', '../tools/.cache/packs/piano-upright-ima4.mgpk'].map(f => path.join(__dirname, f)).find(f => fs.existsSync(f));
if (pack)
{
    P.musicRegisterPack(fs.readFileSync(pack));
    report('sampled', P.musicRenderContext());
}
