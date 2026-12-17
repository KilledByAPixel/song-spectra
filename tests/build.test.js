'use strict';
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');

test('player.js is current: what build.js makes from the source now', () =>
{
    const { buildPlayer } = require('../build.js');
    // (a checkout may turn line ends into CRLF: compare the text, not the bytes)
    const text = fs.readFileSync(path.join(root, 'player.js'), 'utf8').replace(/\r\n/g, '\n');
    assert.strictEqual(text, buildPlayer(), 'run node build.js');
});

test('player.js bakes a song to the same samples as the source files', () =>
{
    const built = new Function(fs.readFileSync(path.join(root, 'player.js'), 'utf8') + '\nreturn musicBake;')();
    const source = require('./load.js').loadPlayer(['musicBake']).musicBake;
    const song = JSON.parse(fs.readFileSync(path.join(root, 'songs/example.json'), 'utf8'));
    assert.deepStrictEqual(built(song).samples, source(song).samples);
});

test('player.js holds every player file, in order, and nothing to strip', () =>
{
    const text = fs.readFileSync(path.join(root, 'player.js'), 'utf8');
    const { playerFiles } = require('./load.js');
    let at = 0;
    for (const f of [...playerFiles, 'playback'])
    {
        const next = text.indexOf(`// ${f}.js - `, at);
        assert.ok(next > at || (next >= 0 && !at), f + '.js is missing or out of order');
        at = next;
    }
    assert.ok(!/module\.exports|require\(/.test(text));
});

test('generator.js is current, and makes songs with player.js loaded first', () =>
{
    const { buildGenerator } = require('../build.js');
    const text = fs.readFileSync(path.join(root, 'generator.js'), 'utf8').replace(/\r\n/g, '\n');
    assert.strictEqual(text, buildGenerator(), 'run node build.js');
    const both = fs.readFileSync(path.join(root, 'player.js'), 'utf8') + '\n' + text;
    const { generate, musicBake } = new Function(both + '\nreturn {generate, musicBake};')();
    const { seeded } = require('./load.js');
    const song = generate('techno', {}, seeded(1));
    assert.ok(musicBake(song).samples[0].length > 44100*30);
});

test('the bench page loads every source file, in the load order (overnight 6: it had missed the new ones)', () =>
{
    const { playerFiles, generatorFiles } = require('./load.js'), root = require('path').join(__dirname, '..'), fs = require('fs');
    const listed = [...fs.readFileSync(root + '/index.html', 'utf8').matchAll(/<script src=(src\/(?:player|generator)\/[^>]+)\.js>/g)].map(m => m[1]);
    const want = [...playerFiles.map(f => 'src/player/' + f), 'src/player/playback', ...generatorFiles.map(f => 'src/generator/' + f)].filter(f => fs.existsSync(`${root}/${f}.js`));
    assert.deepStrictEqual(listed, want);
});
