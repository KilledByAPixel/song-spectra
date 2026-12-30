'use strict';

// No slice of a bake may hold up a game's frame for long, for the songs the generator
// actually writes (the review found piano slices of 50 to 100 ms and techno's long pads
// at 30 to 65 ms). The target is about 20 ms; the bound here is loose for slow machines.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js'), { bestTime, slices, worstSlice } = require('./clock.js');
const { generate, musicBakeSteps } = loadAll(['generate', 'musicBakeSteps']);

test('the clock counts a slice that is slow every time, and not one that was held up', () =>
{
    const wait = ms => { for (const t = performance.now(); performance.now() - t < ms;); };
    let run = 0;
    const bake = slow => function*() { ++run; yield wait(1); yield wait(slow(run)); yield wait(1); };
    assert.ok(worstSlice({}, bake(() => 60)) >= 60);
    run = 0;
    assert.ok(Math.max(...slices({}, bake(k => k == 1 ? 60 : 1))) >= 60);
    run = 0;
    assert.ok(worstSlice({}, bake(k => k < 3 ? 60 : 1)) < 60);
    // and the same for one time of a whole run
    let runs = 0;
    assert.ok(bestTime(40, () => wait(60)).ms >= 60);
    assert.ok(bestTime(40, () => wait(++runs < 3 ? 60 : 1)).ms < 40);
    assert.ok((runs = 0, bestTime(40, () => ++runs)).result == 1 && runs == 1, 'a run in time is not run again');
});

// Pass 3: the piano on its samples (sampler.js), when a pack is at hand: the shipped one, or
// the candidate tools/build-piano-pack.js leaves in its cache (not in a clean checkout)
const fs = require('fs'), path = require('path');
const pack = ['../packs/piano-upright.mgpk', '../tools/.cache/packs/piano-upright-ima4.mgpk'].map(f => path.join(__dirname, f)).find(f => fs.existsSync(f));
test('no slice of a generated piano song on the sampled piano takes long', { skip: !pack && 'no sample pack here (none shipped, none built)' }, () =>
{
    const S = loadAll(['generate', 'musicBakeSteps', 'musicRegisterPack']), rng = seeded(7);
    S.musicRegisterPack(fs.readFileSync(pack));
    slices(S.generate('piano', {}, rng), S.musicBakeSteps); // warm up
    let worst = 0;
    for (let k = 0; k < 2; ++k)
    {
        worst = Math.max(worst, worstSlice(S.generate('piano', {}, rng), S.musicBakeSteps));
    }
    assert.ok(worst < 40, `the longest slice took ${worst.toFixed(1)} ms`);
});

for (const style of ['piano', 'techno', 'synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'house', 'jazzhop'])
    test(`no slice of a generated ${style} song takes long`, () =>
    {
        const rng = seeded(7);
        slices(generate(style, {}, rng), musicBakeSteps); // warm up
        let worst = 0;
        for (let k = 0; k < 2; ++k)
        {
            worst = Math.max(worst, worstSlice(generate(style, {}, rng), musicBakeSteps));
        }
        assert.ok(worst < 40, `the longest slice took ${worst.toFixed(1)} ms`);
    });
