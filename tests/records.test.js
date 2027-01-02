'use strict';
// Song Spectra Records: the collection and its rules, the bands' next albums, and what counts as heard
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
global.localStorage = {};
const tools = require('../tools/records/collection.js'), g = tools.load(), src = f => fs.readFileSync(path.join(__dirname, '../src/records', f), 'utf8');
const albums = g.recordAlbums, clean = a => { const { songs, ...rest } = a; return JSON.stringify(rest); };
// (kept.js with the collection it needs, as a page has it; saved: what the browser kept)
const kept = saved => { global.localStorage = saved ? { songSpectraRecords: saved } : {}; return new Function('g', `const { recordHash, recordStored, recordFind, recordBandNamed, recordAlbums, recordNext } = g;\n${src('kept.js')}\nreturn { recordKept, recordHeard, recordHeardOf, recordWhole, recordOwned, recordEarned, recordPlayed, recordKeep };`)(g); };

test('nine genres of six albums, six to ten songs each, every one with its songs', () =>
{
    assert.equal(albums.length, 54);
    assert.deepEqual(g.recordStyles, ['techno', 'dnb', 'jazzhop', 'lofi', 'chiptune', 'house', 'synthwave', 'ambient', 'piano'], 'the shelves in their order on the wall');
    assert.deepEqual([...g.recordStyles].sort(), Object.keys(g.recordShapesOf).sort(), 'every genre has its shelf');
    for (const s of g.recordStyles)
        assert.equal(albums.filter(a => a.style == s).length, 6, s);
    assert.equal(g.recordBands.length, 45);
    for (const a of albums)
    {
        assert.ok(a.tracks.length >= 6 && a.tracks.length <= 10 && a.songs.length == a.tracks.length, a.id);
        assert.ok(a.tracks.includes(a.title), a.id + ' has its title song');
        assert.ok(g.recordShapesOf[a.style].includes(a.shape), a.id + ' has a shape its style allows');
        assert.ok(g.coverKinds[a.kind] && g.coverPalettes[a.palette], a.id + ' cover');
        for (const s of [a.sounds, a.sister])
            assert.ok(g.studioLibrary[a.style].palettes.some(p => p.name == s), a.id + ' ' + s);
    }
});
test('no title twice in the collection, no band twice, no colours twice on a shelf but by one band', () =>
{
    const titles = albums.flatMap(a => a.tracks), once = l => assert.deepEqual(l.filter((x, i) => l.indexOf(x) < i), []);
    once(titles), once(albums.map(a => a.id)), once(g.recordBands.map(b => b.name));
    for (const s of g.recordStyles)
        once(albums.filter(a => a.style == s).map(a => a.palette)), once(albums.filter(a => a.style == s).map(a => a.sounds + a.sister));
});
test('the tunes are dealt out: none twice by a band or on an album but as a reprise, none three times in a genre, a second time in another key and sound', () =>
{
    for (const s of g.recordStyles)
    {
        const by = {};
        for (const a of albums.filter(a => a.style == s))
            a.songs.forEach((x, k) => g.recordIsReprise(x.title) ? assert.equal(x.hook, a.songs[0].hook, a.id) : (by[x.hook] ||= []).push({ band: a.band, key: x.key, sounds: a.sounds }));
        for (const [hook, l] of Object.entries(by))
        {
            assert.ok(l.length <= 2, hook);
            l.length == 2 && assert.ok(l[0].band != l[1].band && l[0].key != l[1].key && l[0].sounds != l[1].sounds, hook);
        }
    }
});
test('from one song to the next the key never jumps', () =>
{
    let near = 0, all = 0;
    for (const a of albums)
        a.songs.slice(1).forEach((s, k) => { const d = g.recordApart(g.recordFifth(s), g.recordFifth(a.songs[k])); ++all, near += d < 2; assert.ok(d <= 2, `${a.id} song ${k + 2}`); });
    assert.ok(near/all > .85, `${near} of ${all} a step or none apart`);
});
test('the stored songs are the ones the seeds give: chosen again in the piano, made again everywhere', () =>
{
    const again = tools.choose(tools.load(['collection']), 'piano');
    for (const a of again)
        assert.deepEqual(a.songs, albums.find(x => x.id == a.id).songs, a.id);
    for (const a of albums)
        for (const k of [0, a.songs.length - 1])
        {
            const t = a.songs[k], song = g.recordSong(a, t);
            assert.equal(song.name, t.title), assert.equal(song.bpm, t.bpm), assert.equal(song.key, t.key), assert.equal(song.edit.draws.sHook, t.hook);
            assert.equal(Math.round(g.recordMeasure(song).seconds), t.seconds, `${a.id} song ${k + 1}`);
        }
});
test('an interlude is short and ends as its song does', () =>
{
    const shorts = albums.flatMap(a => a.songs.filter(s => s.short).map(s => [a, s]));
    assert.ok(shorts.length > 3);
    for (const [a, s] of shorts)
    {
        const song = g.recordSong(a, s);
        assert.ok(s.seconds >= 40 && s.seconds <= 80, `${a.id} ${s.title} ${s.seconds}`);
        assert.equal(song.order[song.order.length - 1], song.sections.length - 1);
    }
});
test('a band\'s next albums: the same each time, unlike the one before, no tune of the last two', () =>
{
    for (const band of g.recordBands)
    {
        let before = albums.filter(a => a.band == band.name).at(-1);
        for (let n = band.albums.length + 1; n < band.albums.length + 8; ++n)
        {
            const a = g.recordNext(band, n), same = clean(g.recordFind(a.id));
            assert.equal(clean(a), same, a.id);
            assert.ok(a.kind != before.kind && a.palette != before.palette && a.shape != before.shape && a.title != before.title, a.id);
            assert.ok(a.tracks.length >= 5 && a.tracks.length <= 10 && new Set(a.tracks).size == a.tracks.length && a.tracks.includes(a.title), a.id + ' ' + a.tracks);
            const hands = [n, n - 1, n - 2].map(i => g.recordTunes(band, i));
            for (const h of hands[0])
                assert.ok(!hands[1].has(h) && !hands[2].has(h), a.id + ' ' + h);
            before = a;
        }
        for (const a of albums.filter(a => a.band == band.name))
            a.songs.forEach(s => assert.ok(g.recordTunes(band, a.number).has(s.hook), a.id));
    }
    const a = g.recordFind('PIANO-02.2');
    for (const x of g.recordChoose(a, g.recordAllowed(a)));
    assert.equal(a.songs.length, a.tracks.length);
    const tunes = new Set(albums.find(x => x.id == 'PIANO-02').songs.map(s => s.hook));
    a.songs.forEach(s => assert.ok(!tunes.has(s.hook), s.hook));
});
test('ids that are no album find nothing', () =>
{
    for (const id of ['', 'LOFI', 'LOFI-07', 'LOFI-03.0', 'LOFI-03.1', 'LOFI-01.2', 'LOFI-06.3', 'LOFI-03.1000', 'constructor', '__proto__', 'LOFI-03.2x', 'lofi-03'])
        assert.equal(g.recordFind(id), undefined, id);
    assert.equal(g.recordFind('LOFI-01.3').number, 3);
});
test('heard: nine tenths really played, in pieces and out of order; skipping and hearing again add nothing', () =>
{
    const k = kept(), a = g.recordFind('LOFI-03');
    assert.equal(k.recordPlayed(a, 0, 0, 40, 100), false);
    assert.equal(k.recordPlayed(a, 0, 0, 40, 100), false, 'the same part again');
    assert.equal(k.recordPlayed(a, 0, 60, 100, 100), false, 'the middle skipped');
    assert.equal(k.recordHeard('LOFI-03', 0), false);
    assert.equal(k.recordPlayed(a, 0, 40, 45, 100), false);
    k.recordKeep();
    // (another visit goes on where the last one stopped)
    const later = kept(global.localStorage.songSpectraRecords);
    assert.equal(later.recordPlayed(a, 0, 45, 51, 100), true);
    assert.equal(later.recordHeard('LOFI-03', 0), true);
    // (little by little, as the page counts it)
    let done = false;
    for (let t = 0; t < 100 && !done; t += .23)
        done = later.recordPlayed(a, 1, t, t + .23, 100);
    assert.ok(done);
});
test('earned: a band\'s next album for each album of theirs heard whole, and never by a link', () =>
{
    const k = kept(), hear = id => { const a = g.recordFind(id); a.tracks.forEach((t, i) => k.recordPlayed(a, i, 0, 100, 100)); }, owned = id => k.recordOwned(g.recordFind(id));
    assert.ok(owned('LOFI-03') && !owned('LOFI-03.2') && !owned('LOFI-03.3'));
    hear('LOFI-03.2');
    assert.ok(!owned('LOFI-03.2') && !owned('LOFI-03.3'), 'heard from a link, still not theirs');
    const a = g.recordFind('LOFI-03');
    a.tracks.slice(1).forEach((t, i) => k.recordPlayed(a, i + 1, 0, 100, 100));
    assert.ok(!owned('LOFI-03.2'), 'one song missing');
    k.recordPlayed(a, 0, 0, 100, 100);
    assert.ok(owned('LOFI-03.2') && owned('LOFI-03.3') && !owned('LOFI-03.4'), 'what they heard before counts now');
    assert.deepEqual(k.recordEarned(g.recordBands.find(b => b.name == a.band)).map(x => x.id), ['LOFI-03.2', 'LOFI-03.3']);
    // (a band with two albums: either one heard brings the third, the other the fourth, and an earned one heard another)
    const two = g.recordBands.find(b => b.name == g.recordFind('LOFI-01').band), earned = () => k.recordEarned(two).map(x => x.id);
    assert.deepEqual(earned(), []);
    hear('LOFI-01');
    assert.deepEqual(earned(), ['LOFI-01.3']);
    assert.ok(owned('LOFI-01.3') && !owned('LOFI-01.4'));
    assert.deepEqual(k.recordEarned(two, g.recordFind('LOFI-01')).map(x => x.id), [], 'without the one just heard');
    hear('LOFI-01.3');
    assert.deepEqual(earned(), ['LOFI-01.3', 'LOFI-01.4']);
    hear('LOFI-06');
    assert.deepEqual(earned(), ['LOFI-01.3', 'LOFI-01.4', 'LOFI-01.5']);
});
test('what the browser kept, damaged or not ours, does no harm', () =>
{
    for (const bad of ['{', 'null', '[]', '{"heard":[1],"favorites":"x","parts":3,"songs":null,"volume":"loud"}', '{"heard":{"LOFI-03":"all","__proto__":[1]},"favorites":["nothing",5,"LOFI-02"],"wrapped":{}}'])
    {
        const k = kept(bad);
        assert.equal(k.recordHeardOf(g.recordFind('LOFI-03')), 0, bad);
        assert.ok(Array.isArray(k.recordKept.favorites) && k.recordKept.volume === .8);
    }
});
