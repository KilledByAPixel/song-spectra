'use strict';
// The pages' keys with the focus in a control (src/bench/bench-logic.js benchKeeps), and the language the pages say they are in.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8'), { benchKeeps } = require('../src/bench/bench-logic.js');

test('the page has its keys after a slider, a box or a button is used with the mouse', () =>
{
    for (const [tag, type] of [['INPUT', 'range'], ['INPUT', 'checkbox'], ['BUTTON', 'submit'], ['SUMMARY'], ['BODY'], ['DIV']])
        assert.equal(benchKeeps(tag, type, false), '', tag + ' ' + type);
});
test('a field typed in keeps every key, however the focus came', () =>
{
    for (const keyed of [false, true])
        for (const [tag, type] of [['INPUT', 'number'], ['INPUT', 'text'], ['INPUT', 'search'], ['INPUT', ''], ['TEXTAREA', 'textarea'], ['SELECT', 'select-one']])
            assert.equal(benchKeeps(tag, type, keyed), 'all', tag + ' ' + type);
});
test('with the keyboard on it, a button or a box keeps Space; a slider has no use for it', () =>
{
    for (const [tag, type] of [['INPUT', 'checkbox'], ['BUTTON', 'submit'], ['SUMMARY']])
        assert.equal(benchKeeps(tag, type, true), 'space', tag + ' ' + type);
    assert.equal(benchKeeps('INPUT', 'range', true), '');
});

test('the pages say their language', () =>
{
    for (const page of ['index.html', 'dj.html'])
        assert.match(read(page), /<html lang=en>/, page);
});
