'use strict';

// Loads the player's source the way a game gets it: the files joined in order into one
// scope. Files that do not exist yet are skipped, so early tasks can run their tests.
// playback.js is left out: it needs Web Audio, which Node does not have.
// loadAll adds the generator's files after the player's, as the tool loads them.
const fs = require('fs'), path = require('path');

const playerFiles = ['hash', 'validate', 'instruments', 'sampler', 'piano-table', 'piano', 'synth', 'layout', 'effects', 'bake'];
const generatorFiles = ['tables', 'blocks', 'techno', 'harmony', 'library/piano-lyrical', 'library/piano-pd-1', 'library/piano-pd', 'compose', 'library/hooks-a', 'library/hooks-b', 'library/progressions', 'library/grooves', 'library/cores-synthwave-a', 'library/cores-synthwave-b', 'library/cores-lofi-a', 'library/cores-lofi-b', 'library/cores-dnb-a', 'library/cores-dnb-b', 'library/cores-synthwave-c', 'library/cores-synthwave-d', 'library/cores-synthwave-e', 'library/cores-lofi-c', 'library/cores-lofi-d', 'library/cores-lofi-e', 'library/cores-dnb-c', 'library/cores-dnb-d', 'library/cores-dnb-e', 'library/cores-house-a', 'library/cores-house-b', 'library/cores-house-c', 'library/cores-house-d', 'library/cores-house-e', 'library/cores-jazzhop-a', 'library/cores-jazzhop-b', 'library/cores-jazzhop-c', 'library/cores-jazzhop-d', 'library/cores-jazzhop-e', 'corevary', 'theme', 'proof', 'arrange', 'arrange-sound', 'piano', 'balance-table', 'band', 'styles', 'generate'];

function join(folder, files)
{
    return files
        .map(f => path.join(__dirname, '../src', folder, f + '.js'))
        .filter(f => fs.existsSync(f))
        .map(f => fs.readFileSync(f, 'utf8'))
        .join('\n');
}

function loadPlayer(names)
{
    return new Function(`${join('player', playerFiles)}\nreturn {${names.join()}};`)();
}

function loadAll(names)
{
    return new Function(`${join('player', playerFiles)}\n${join('generator', generatorFiles)}\nreturn {${names.join()}};`)();
}

// a seeded random function for tests (mulberry32)
function seeded(seed)
{
    return () =>
    {
        seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0)/4294967296;
    };
}

module.exports = { loadPlayer, loadAll, seeded, playerFiles, generatorFiles };
