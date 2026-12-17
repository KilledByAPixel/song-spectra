'use strict';

///////////////////////////////////////////////////////////////////////////////
// build.js - the single files a game includes
//
// Joins the player's source files, in their load order, into player.js, and the
// generator's into generator.js (which needs player.js loaded first). Nothing is
// minified or changed: the built file is the source, one file after another, under a
// header. Run it after changing anything in src/player:
//   node build.js
// tests/build.test.js fails when either file is not what this makes.
///////////////////////////////////////////////////////////////////////////////

const fs = require('fs'), path = require('path');
const { playerFiles, generatorFiles } = require('./tests/load.js');

const header = name => `// ${name} - Song Spectra, built by build.js from src/: do not edit.
// Copyright (C) 2026 Frank Force. AGPL-3.0-only (LICENSE). Songs it makes are yours: OUTPUT.md.
`;

// the text of player.js: every player file, playback last
function buildPlayer()
{
    return header('player.js') + [...playerFiles, 'playback']
        .map(f => fs.readFileSync(path.join(__dirname, 'src/player', f + '.js'), 'utf8').replace(/\r\n/g, '\n'))
        .join('\n');
}

// the text of generator.js: every style and the verbs (files not written yet are skipped)
function buildGenerator()
{
    return header('generator.js') + '// Needs player.js first.\n' + generatorFiles
        .map(f => path.join(__dirname, 'src/generator', f + '.js'))
        .filter(f => fs.existsSync(f))
        .map(f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'))
        .join('\n');
}

module.exports = { buildPlayer, buildGenerator };

if (require.main == module)
    for (const [name, build] of [['player.js', buildPlayer], ['generator.js', buildGenerator]])
    {
        fs.writeFileSync(path.join(__dirname, name), build());
        console.log(name, fs.statSync(path.join(__dirname, name)).size + ' bytes');
    }
