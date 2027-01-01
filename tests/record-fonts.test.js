'use strict';
// The fonts of the record covers hold Latin letters only, and the Open Font License keeps a reserved name for complete copies: no font here goes by one
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { fontNames, fontRenamed, fontTables } = require('../tools/records/font-names.js');
const folder = path.join(__dirname, '../src/records/fonts'), files = fs.readdirSync(folder).filter(f => f.endsWith('.woff2'));
const read = f => fs.readFileSync(path.join(folder, f)), licences = fs.readFileSync(path.join(folder, 'LICENSES.txt'), 'utf8');

test('no font goes by a name its licence reserves, and each keeps its copyright', () =>
{
    let reserving = 0;
    for (const f of files)
    {
        const names = fontNames(read(f)), copyright = names.find(r => r.ids[3] == 0);
        assert(copyright && /copyright/i.test(copyright.text), f);
        const reserved = [...(copyright.text.split(/Reserved\s*Font\s*Names?/i)[1] || '').matchAll(/["']([^"']+)["']/g)].map(m => m[1].toLowerCase());
        reserving += !!reserved.length;
        for (const { ids, text } of names.filter(r => [1, 3, 4, 6, 16, 18, 21].includes(r.ids[3])))
            for (const name of reserved)
                assert(![name, name.replace(/ /g, '')].some(n => text.toLowerCase().includes(n)), `${f} is called "${text}" (name ${ids[3]})`);
    }
    assert(reserving >= 5, 'the copyright lines are read');
});
test('every font file has its licence, and the covers ask only for files that are there', () =>
{
    for (const f of files)
        assert(licences.includes(`==== ${f.replace(/(-italic|-bold)?\.woff2$/, '')}`), f);
    const list = new Function(fs.readFileSync(path.join(__dirname, '../src/records/fonts.js'), 'utf8') + '\nreturn coverFontList;')();
    for (const [name, [file, , , italic]] of Object.entries(list))
        for (const f of [file, italic].filter(Boolean))
            assert(files.includes(f + '.woff2'), name + ': ' + f);
});
test('a font renamed is the same font: only its names differ', () =>
{
    const was = read('anton.woff2'), now = fontRenamed(was, 'Some Other Name'), a = fontTables(was), b = fontTables(now);
    assert.equal(a.length, b.length);
    a.forEach((t, i) => t.tag == 5 || assert(t.data.equals(b[i].data) && t.size == b[i].size, 'table ' + t.tag));
    const names = fontNames(now);
    assert(names.some(r => r.text == 'SomeOtherName-Regular') && names.some(r => r.text == 'Some Other Name'));
    assert.deepEqual(names.filter(r => r.ids[3] == 0), fontNames(was).filter(r => r.ids[3] == 0));
    assert.equal(now.readUInt32BE(8), now.length);
});
