'use strict';

// No slice of a bake may hold up a game's frame for long, for the songs the generator
// actually writes (the review found piano slices of 50 to 100 ms and techno's long pads
// at 30 to 65 ms). The target is about 20 ms; the bound here is loose for slow machines.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const { generate, musicBakeSteps } = loadAll(['generate', 'musicBakeSteps']);

function worstSlice(song)
{
    const steps = musicBakeSteps(song);
    let worst = 0;
    for (let done = 0; !done;)
    {
        const t = performance.now();
        done = steps.next().done;
        worst = Math.max(worst, performance.now() - t);
    }
    return worst;
}

// Pass 3: the piano on its samples (sampler.js), when a pack is at hand: the shipped one, or
// the candidate tools/build-piano-pack.js leaves in its cache (not in a clean checkout)
const fs = require('fs'), path = require('path');
const pack = ['../packs/piano-upright.mgpk', '../tools/.cache/packs/piano-upright-ima4.mgpk'].map(f => path.join(__dirname, f)).find(f => fs.existsSync(f));
test('no slice of a generated piano song on the sampled piano takes long', { skip: !pack && 'no sample pack here (none shipped, none built)' }, () =>
{
    const S = loadAll(['generate', 'musicBakeSteps', 'musicRegisterPack']), rng = seeded(7);
    S.musicRegisterPack(fs.readFileSync(pack));
    const worstOf = song =>
    {
        const steps = S.musicBakeSteps(song);
        let worst = 0;
        for (let done = 0; !done;)
        {
            const t = performance.now();
            done = steps.next().done;
            worst = Math.max(worst, performance.now() - t);
        }
        return worst;
    };
    worstOf(S.generate('piano', {}, rng)); // warm up
    let worst = 0;
    for (let k = 0; k < 2; ++k)
    {
        const song = S.generate('piano', {}, rng);
        worst = Math.max(worst, Math.min(worstOf(song), worstOf(song)));
    }
    assert.ok(worst < 40, `the longest slice took ${worst.toFixed(1)} ms`);
});

for (const style of ['piano', 'techno', 'synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'house', 'jazzhop'])
    test(`no slice of a generated ${style} song takes long`, () =>
    {
        const rng = seeded(7);
        worstSlice(generate(style, {}, rng)); // warm up
        // each song's worst slice is the best of two runs: other test files run at the
        // same time and steal the processor for a moment
        let worst = 0;
        for (let k = 0; k < 2; ++k)
        {
            const song = generate(style, {}, rng);
            worst = Math.max(worst, Math.min(worstSlice(song), worstSlice(song)));
        }
        assert.ok(worst < 40, `the longest slice took ${worst.toFixed(1)} ms`);
    });
