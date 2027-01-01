'use strict';

// Loads the player's source the way a game gets it: the files joined in order into one
// scope. Files that do not exist yet are skipped, so early tasks can run their tests.
// playback.js is left out: it needs Web Audio, which Node does not have.
// loadAll adds the generator's files after the player's, as the tool loads them.
const fs = require('fs'), path = require('path');

const playerFiles = ['hash', 'validate', 'instruments', 'sampler', 'piano-table', 'piano', 'synth', 'waves', 'layout', 'effects', 'bake'];
const generatorFiles = ['tables', 'studio', 'library/studio-synthwave', 'library/studio-house', 'library/studio-lofi', 'library/studio-dnb', 'library/studio-jazzhop', 'library/studio-chiptune', 'library/studio-techno', 'library/studio-ambient', 'library/studio-piano', 'studio-moves', 'studio-pump', 'styles', 'generate'];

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
