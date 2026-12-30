'use strict';

// The command-line tools say how they are used when they are not told what to read, rather than crash or print nothing.
const test = require('node:test'), assert = require('node:assert'), path = require('path'), { spawnSync } = require('child_process');
const run = (tool, ...args) => spawnSync(process.execPath, [path.join(__dirname, '../tools', tool), ...args], { encoding: 'utf8' });

for (const [tool, args] of [['score-print.js', []], ['score-print.js', ['polka', '5']], ['score-print.js', ['piano']], ['writing.js', ['--calibrate']], ['writing.js', ['polka']]])
    test(`${tool} ${args.join(' ')}: shows its usage`, () =>
    {
        const { status, stdout, stderr } = run(tool, ...args);
        assert.match(stderr, new RegExp('^usage: node tools/' + tool), stderr || stdout);
        assert.strictEqual(stdout, '');
        assert.strictEqual(status, 1);
    });

test('score-print.js and writing.js read a generated song', () =>
{
    const score = run('score-print.js', 'piano', '301', '--no-summary'), writing = run('writing.js', 'piano', '1001', '1002');
    assert.match(score.stdout, /^SCORE /, score.stderr);
    assert.match(writing.stdout, /^piano 1001\.\.1002 \{/, writing.stderr);
});
