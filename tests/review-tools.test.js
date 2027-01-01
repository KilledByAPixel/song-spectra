'use strict';

// The command-line tools say how they are used when they are not told what to read, rather than crash or print nothing.
const test = require('node:test'), assert = require('node:assert'), path = require('path'), { spawnSync } = require('child_process');
const run = (tool, ...args) => spawnSync(process.execPath, [path.join(__dirname, '../tools', tool), ...args], { encoding: 'utf8', timeout: 20000 });

for (const [tool, args] of [['score-print.js', []], ['score-print.js', ['polka', '5']], ['score-print.js', ['piano']], ['writing.js', ['--calibrate']], ['writing.js', ['polka']],
    ['roughness.js', []], ['roughness.js', ['polka']], ['studio/studio-check.js', []], ['studio/studio-check.js', ['polka']], ['studio/hook-check.js', []], ['studio/hook-check.js', ['nowhere']],
    ['studio/mix-check.js', []], ['voices/levels.js', []], ['voices/levels.js', ['piano']], ['voices/rings.js', []], ['records/same.js', []], ['records/bake-check.js', []], ['judge/mix-profile.js', []]])
    test(`${tool} ${args.join(' ')}: shows its usage`, () =>
    {
        const { status, stdout, stderr } = run(tool, ...args);
        assert.match(stderr, new RegExp('^usage: node tools/' + tool + ' .*\\n(styles: .*\\n)?$'), stderr || stdout);
        assert.strictEqual(stdout, '');
        assert.strictEqual(status, 1);
    });

// (run with no file in tools/.cache, whatever was downloaded here: nothing is read from it or written to it)
const empty = `import fs from 'node:fs';
for (const name of ['readFileSync', 'existsSync', 'writeFileSync', 'mkdirSync'])
{
    const real = fs[name];
    fs[name] = (file, ...more) =>
    {
        if (!/[\\\\/]\\.cache([\\\\/]|$)/.test(String(file)))
            return real(file, ...more);
        if (name == 'existsSync')
            return false;
        throw Error('ENOENT: ' + file);
    };
}`;
for (const [tool, fetch] of [['build-piano-pack.js', 'fetch-piano-sources.js'], ['piano-measure.js', 'fetch-piano-sources.js'], ['build-dbass-o10.js', 'fetch-sources.js vsco2-orch'],
    ['build-pack.js', 'fetch-sources.js vcsl-kit'], ['build-packs-o9.js', 'fetch-vcsl-o9.js']])
    test(`${tool}: says what to download first`, () =>
    {
        const { status, stdout, stderr } = spawnSync(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(empty), path.join(__dirname, '../tools', tool)], { encoding: 'utf8', timeout: 20000 });
        assert.strictEqual(stderr, `no samples yet: run node tools/${fetch} first\n`);
        assert.strictEqual(stdout, '');
        assert.strictEqual(status, 1);
    });

test('score-print.js and writing.js read a generated song', () =>
{
    const score = run('score-print.js', 'piano', '301', '--no-summary'), writing = run('writing.js', 'piano', '1001', '1002');
    assert.match(score.stdout, /^SCORE /, score.stderr);
    assert.match(writing.stdout, /^piano 1001\.\.1002 \{/, writing.stderr);
});

test('score-print.js calls the pad of a pumping song a pad', () =>
{
    const { loadAll, seeded } = require('./load.js'), { printScore } = require('../tools/score-print.js');
    const score = printScore(loadAll(['generate']).generate('house', { pump: 1 }, seeded(1001)), { expand: 'all' });
    assert.match(score, /^  pad {5}/m);
    assert.doesNotMatch(score, /\bbed\b/);
});
