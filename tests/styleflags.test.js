'use strict';

// overnight 10, Task 1: the arrangement code reads what a style does from its table (named
// properties, documented at the top of styles.js), not from which style it is, so a new style
// opts in by its table
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('./load.js');

// lines that may still test a style by its key (each one ledgered as a ruling)
const allowed = [];

test('no arrangement code tests a style by key', () =>
{
    const found = [];
    for (const file of ['arrange.js', 'arrange-sound.js', 'band.js'])
        fs.readFileSync(path.join(__dirname, '../src/generator', file), 'utf8').split('\n').forEach((line, i) =>
        {
            if (/\bt\.key\s*[!=]==?|includes\(\s*t\.key\s*\)/.test(line) && !allowed.some(a => line.includes(a)))
                found.push(`${file}:${i + 1}: ${line.trim().slice(0, 100)}`);
        });
    assert.deepStrictEqual(found, []);
});

// (temporary: kept until the new styles have landed, so their tables can't leak into the
// seven; deleted before the audio polish changes the seven on purpose)
test('the seven styles generate the same songs as before the refactor', () =>
{
    const A = loadAll(['generate']), golden = require('./fixtures/styleflags-golden.json');
    const fnv = s => { let h = 0x811C9DC5; for (let i = 0; i < s.length; ++i) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(16).padStart(8, '0'); };
    const differ = [];
    for (const [key, hash] of Object.entries(golden))
    {
        const [style, seed] = key.split('-');
        fnv(JSON.stringify(A.generate(style, {}, seeded(+seed)))) != hash && differ.push(key);
    }
    assert.deepStrictEqual(differ, []);
});
