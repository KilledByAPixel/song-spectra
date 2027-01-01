'use strict';
// Overnight 21: a shared link shows a picture and a line about the page: every page names its own, and the picture is there in the size they say.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
test('the pages describe themselves for a shared link, with a picture of 1200 by 630 that exists', () =>
{
    const texts = [];
    for (const page of ['index.html', 'dj.html', 'records.html'])
    {
        const html = fs.readFileSync(path.join(root, page), 'utf8').split('</head>')[0], meta = k => (new RegExp(`<meta (?:property|name)="?${k}"? content="([^"]*)"`).exec(html) || [])[1];
        for (const k of ['description', 'og:title', 'og:description', 'og:image', 'og:image:alt', 'twitter:title', 'twitter:description', 'twitter:image'])
            assert(meta(k), page + ' has no ' + k);
        assert.equal(meta('twitter:card'), 'summary_large_image'), assert.equal(meta('og:type'), 'website'), assert.equal(meta('og:image'), meta('twitter:image')), assert(meta('description').length <= 200, page + ': a description is cut at 200');
        // (a page's own copy may name the picture with the whole address of its site)
        const png = fs.readFileSync(path.join(root, meta('og:image').split('/').pop()));
        assert.equal(png.toString('latin1', 1, 4), 'PNG'), assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [+meta('og:image:width'), +meta('og:image:height')]), assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
        texts.push(meta('og:title'), meta('description'), meta('og:image'));
    }
    assert.equal(new Set(texts).size, 9, 'each page its own');
});
