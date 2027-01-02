'use strict';
// The Records page itself (src/records/kept.js, play.js and shelf.js): what it keeps with more than one tab open, its keys, its ways back, its player
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), { browser, scripts } = require('./review2-records-page.js'), root = path.join(__dirname, '..');

// a song of an album heard whole, as the page finds it out while it plays
const hear = (p, id, songs) => p.run(`{ const a = recordFind('${id}'); for (const k of ${songs ? JSON.stringify(songs) : 'a.tracks.keys()'}) if (recordPlayed(a, k, 0, 200, 200)) recordKeep(), recordSay('heard', a, k); }`);
const go = async (p, hash) => { p.run(`location.hash = '${hash}'`), await p.pass(.1); };
const favor = async (p, id) => { await go(p, id), p.click(p.$$('.acts button').find(b => /Favorite/.test(b.textContent))), await p.pass(.1); };
const on = (p, id) => p.$(`#wall li[data-id="${id}"]`), name = (p, id) => on(p, id).querySelector('.name').textContent;
const playing = async (p, k, seconds = 3) => { p.click(p.$(`[data-k="${k}"]`)), await p.pass(seconds), assert.ok(p.get('recordEntry && recordEntry.begun'), 'it plays'); };

test('records.html loads the built player, the built generator, then every Records file, each after what it needs', () =>
{
    const files = fs.readdirSync(path.join(root, 'src/records')).filter(f => /\.js$/.test(f)).map(f => 'src/records/' + f), at = f => scripts.indexOf(`src/records/${f}.js`);
    assert.deepEqual(scripts.slice(0, 2), ['player.js', 'generator.js']);
    assert.deepEqual(scripts.slice(2).sort(), files.sort());
    assert.ok(at('covers') < at('covers-more') && at('bands') < at('next') && at('collection') < at('next') && at('next') < at('kept') && at('kept') < at('play') && at('play') < at('shelf'));
});

// ---- two tabs ----

test('a tab left open and closed last loses nothing the other tab kept', async () =>
{
    const b = browser(), idle = await b.open(), busy = await b.open();
    await favor(busy, 'LOFI-03'), hear(busy, 'LOFI-03'), await busy.pass(.1);
    busy.shut(), await b.settle();
    idle.shut(), await b.settle();
    const later = await b.open();
    assert.deepEqual(later.get('recordKept.favorites'), ['LOFI-03']);
    assert.deepEqual(later.get('recordKept.wrapped'), ['LOFI-03.2']);
    assert.ok(later.run(`recordWhole(recordFind('LOFI-03')) && recordOwned(recordFind('LOFI-03.2'))`));
});
test('a favorite let go and a record unwrapped in one tab stay so, whichever closes last', async () =>
{
    for (const last of ['the one that did it', 'the other'])
    {
        const b = browser(), first = await b.open();
        await favor(first, 'LOFI-03'), await favor(first, 'TECH-01'), hear(first, 'LOFI-03'), first.shut(), await b.settle();
        const one = await b.open(), two = await b.open();
        await favor(one, 'LOFI-03');
        await go(one, ''), one.click(on(one, 'LOFI-03.2').querySelector('.sleeve')), await one.pass(1);
        // (the other goes on with things of its own)
        await favor(two, 'AMB-01'), hear(two, 'AMB-01', [0]);
        for (const p of last == 'the other' ? [one, two] : [two, one])
            p.shut(), await b.settle();
        const { favorites, wrapped, heard } = b.kept();
        assert.deepEqual(favorites, ['TECH-01', 'AMB-01'], last), assert.deepEqual(wrapped, [], last), assert.deepEqual(heard['AMB-01'], [0], last);
    }
});
test('a favorite let go and taken again is one, with the last word winning', async () =>
{
    const b = browser(), one = await b.open(), two = await b.open();
    await favor(one, 'LOFI-03'), await favor(two, 'LOFI-03');
    assert.deepEqual(b.kept().favorites, [], 'the second tab showed it as one, and let go of it');
    await favor(one, 'LOFI-03');
    assert.deepEqual(b.kept().favorites, ['LOFI-03']);
    two.shut(), one.shut(), await b.settle();
    assert.deepEqual(b.kept().favorites, ['LOFI-03']);
});
test('both tabs writing at the same moment: what each wrote is kept', async () =>
{
    const b = browser(), one = await b.open(), two = await b.open();
    await go(one, 'LOFI-03'), await go(two, 'TECH-01');
    const heart = p => p.click(p.$$('.acts button').find(b => /Favorite/.test(b.textContent)));
    // (neither has heard of the other's when it writes, and one is closed at once)
    heart(one), hear(one, 'LOFI-03', [0, 1]), heart(two), hear(two, 'TECH-01', [3]), one.shut();
    await b.settle();
    assert.deepEqual(b.kept().favorites.sort(), ['LOFI-03', 'TECH-01']), assert.deepEqual(b.kept().heard, { 'TECH-01': [3], 'LOFI-03': [0, 1] });
    assert.ok(b.writes < 12, `and they come to rest: ${b.writes} writes`);
});
test('a song heard partly in one tab and partly in the other is heard, and both playing keep all of it', async () =>
{
    const b = browser(), one = await b.open(), two = await b.open(), part = (p, from, to) => p.run(`recordPlayed(recordFind('LOFI-03'), 0, ${from}, ${to}, 200) && (recordKeep(), recordSay('heard', recordFind('LOFI-03'), 0))`);
    part(one, 0, 60), part(two, 60, 120), one.run('recordKeep()'), two.run('recordKeep()'), await b.settle();
    part(one, 120, 150), one.run('recordKeep()'), await b.settle();
    part(two, 150, 185), await b.settle();
    assert.deepEqual(b.kept().heard, { 'LOFI-03': [0] }), assert.deepEqual(b.kept().parts, {});
    // (the first is still playing it: nothing to add)
    part(one, 150, 190), one.shut(), two.shut(), await b.settle();
    assert.deepEqual(b.kept().heard, { 'LOFI-03': [0] }), assert.deepEqual(b.kept().parts, {});
});
test('an album heard half in each tab brings its next record', async () =>
{
    const b = browser(), one = await b.open(), two = await b.open();
    hear(one, 'LOFI-03', [0, 1, 2, 3]), await b.settle(), hear(two, 'LOFI-03', [4, 5, 6, 7]), await one.pass(.1), await one.pass(.1);
    assert.deepEqual(b.kept().wrapped, ['LOFI-03.2']);
    assert.ok(on(one, 'LOFI-03.2').classList.contains('wrapped') && on(two, 'LOFI-03.2').classList.contains('wrapped'), 'on both walls');
});
test('a tab brought back by the Back button has what was done meanwhile, and keeps it', async () =>
{
    const b = browser(), first = await b.open();
    await favor(first, 'LOFI-03'), await favor(first, 'TECH-01'), await go(first, '');
    first.freeze(), await b.settle();
    const two = await b.open();
    await favor(two, 'LOFI-03'), await favor(two, 'AMB-01'), hear(two, 'AMB-01', [1]), two.shut(), await b.settle();
    first.thaw(), await first.pass(.1);
    assert.ok(!/♥/.test(name(first, 'LOFI-03')) && /♥/.test(name(first, 'AMB-01')), 'it shows them');
    first.shut(), await b.settle();
    assert.deepEqual(b.kept().favorites, ['TECH-01', 'AMB-01']), assert.deepEqual(b.kept().heard, { 'AMB-01': [1] });
});
test('an open page shows what another tab changes, and what it plays plays on', async () =>
{
    const b = browser(), open = await b.open('LOFI-03'), other = await b.open();
    await playing(open, 0);
    const before = open.get('recordTime()'), sounds = open.sound.length;
    await favor(other, 'LOFI-03'), hear(other, 'LOFI-03'), await open.pass(.5);
    assert.ok(open.$$('.acts button').some(x => x.textContent == '♥ Favorite' && x.attrs['aria-pressed'] == 'true'), 'the heart');
    assert.equal(open.$$('.songs .mark').filter(m => m.textContent == '●').length, 8, 'the songs heard');
    assert.ok(open.$('.also li[data-id="LOFI-03.2"]'), 'the record it brought');
    await go(open, ''), assert.match(name(open, 'LOFI-03'), /♥.*★/);
    await favor(other, 'LOFI-03'), await open.pass(.1);
    assert.doesNotMatch(name(open, 'LOFI-03'), /♥/, 'on the wall too');
    assert.ok(open.get('recordTime()') > before + .5 && open.sound.length == sounds && open.get('recordEntry.k') == 0, 'playing on');
    assert.deepEqual([open.errors, other.errors], [[], []]);
});
test('what was kept before this is read, and stays where a page of then finds it', async () =>
{
    const b = browser(), made = (await b.open()).get('recordMadeWith'), old = { favorites: ['TECH-01', 'LOFI-03'], heard: { 'LOFI-03': [0, 1, 2, 3, 4, 5, 6, 7], 'AMB-01': [2] }, parts: { 'AMB-01/0': 'ff3' }, wrapped: ['LOFI-03.2'], songs: {}, made, volume: .5 };
    b.keep(old);
    const p = await b.open();
    assert.deepEqual(p.get('recordKept.favorites'), old.favorites), assert.equal(p.$('#volume').value, '50');
    await favor(p, 'AMB-01'), p.shut(), await b.settle();
    const { favorites, heard, parts, wrapped, volume } = b.kept();
    assert.deepEqual({ favorites, heard, parts, wrapped, volume }, { favorites: [...old.favorites, 'AMB-01'], heard: old.heard, parts: old.parts, wrapped: old.wrapped, volume: .5 });
});

// ---- the keys ----

test('Space pauses after a click on a song, on Next, on a slider; N and P work from a slider', async () =>
{
    const p = await browser().open('LOFI-03'), paused = () => p.get('recordPaused'), k = () => p.get('recordEntry.k');
    await playing(p, 1);
    const at = p.get('recordTime()');
    p.press(' '), await p.pass(.3);
    assert.deepEqual([paused(), k()], [true, 1]), assert.ok(p.get('recordTime()') >= at, 'not from the top');
    p.press(' '), await p.pass(.3), assert.equal(paused(), false);
    p.click(p.$('#next')), await p.pass(2);
    p.press(' '), await p.pass(.3);
    assert.deepEqual([paused(), k()], [true, 2]);
    for (const slider of ['#seek', '#volume'])
    {
        p.click(p.$(slider));
        const was = paused();
        assert.ok(p.press(' ').defaultPrevented), await p.pass(.3), assert.equal(paused(), !was, slider);
        assert.equal(p.press('ArrowRight').defaultPrevented, false, 'the slider keeps its own keys');
    }
    p.press('n'), await p.pass(1), assert.equal(k(), 3);
    p.press('p'), await p.pass(1), assert.equal(k(), 2);
});
test('a button the keyboard has come to answers Space itself', async () =>
{
    const p = await browser().open('LOFI-03');
    await playing(p, 1);
    p.$('[data-k="4"]').focus(), p.press(' '), await p.pass(1);
    assert.deepEqual(p.get('[recordPaused, recordEntry.k]'), [false, 4]);
    assert.equal(p.document.activeElement.attrs['data-k'], '4', 'and keeps its place');
});
test('back at the wall by the mouse, Space pauses; by the keyboard, the sleeve is where one goes on', async () =>
{
    const p = await browser().open();
    p.click(on(p, 'LOFI-03').querySelector('.sleeve')), await p.pass(.1);
    await playing(p, 0);
    p.click(p.$('#back')), await p.pass(.1);
    p.press(' '), await p.pass(.3);
    assert.deepEqual([p.get('recordPaused'), p.$('#album').hidden], [true, true]);
    on(p, 'LOFI-03').querySelector('.sleeve').focus(), p.press('Enter'), await p.pass(.1);
    p.press('Escape'), await p.pass(.1);
    assert.equal(p.document.activeElement.closest('li').attrs['data-id'], 'LOFI-03');
    p.press('ArrowRight'), assert.equal(p.document.activeElement.closest('li').attrs['data-id'], 'LOFI-04', 'the wall\'s arrows');
});

// ---- playing ----

test('a Play whose songs are still being chosen shows that it was heard, and gives way to what is played since', async () =>
{
    const p = await browser().open(), started = [];
    p.win = started, p.run(`recordOn('song', () => recordEntry && page.win.push(recordEntry.album.id + ' ' + recordEntry.k))`);
    p.run(`start(recordFind('LOFI-03.2'), 0)`), await p.pass(.5);
    assert.ok(p.$('#said').classList.contains('up')), assert.match(p.$('#said').textContent, /Making the songs/);
    p.run(`start(recordFind('LOFI-01'), 0)`), await p.pass(6);
    assert.deepEqual(started, ['LOFI-01 0']), assert.ok(!p.$('#said').classList.contains('up'));
    // (a message of something else is not taken away by a song that starts at once)
    p.run(`say('A message'), start(recordFind('LOFI-01'), 1)`), await p.pass(1), assert.ok(p.$('#said').classList.contains('up')), started.pop();
    // (left alone it plays; the message stays until then, and goes)
    p.run(`start(recordFind('LOFI-03.3'), 0), start(recordFind('LOFI-01.3'), 1)`), await p.pass(1.5), assert.ok(p.$('#said').classList.contains('up'));
    await p.pass(7), assert.deepEqual(started, ['LOFI-01 0', 'LOFI-01.3 1']), assert.ok(!p.$('#said').classList.contains('up'));
});
test('Next, Previous and Pause let go of a Play still waiting for its songs', async () =>
{
    for (const button of ['#next', '#previous', '#play'])
    {
        const p = await browser().open('LOFI-03');
        await playing(p, 1);
        p.run(`start(recordFind('LOFI-03.2'), 0)`), await p.pass(.3), p.click(p.$(button)), await p.pass(6);
        assert.equal(p.get('recordEntry.album.id'), 'LOFI-03', button), assert.ok(!p.$('#said').classList.contains('up'), button);
    }
});
test('an album whose songs are still being chosen says so on its page', async () =>
{
    const p = await browser().open('LOFI-03.2');
    p.click(p.$('#playalbum')), await p.pass(.3);
    assert.match(p.$('#playalbum').textContent, /Making/);
    await p.pass(5), assert.equal(p.$('#playalbum').textContent, 'Pause');
});
test('a song whose rest cannot be made, waited for past its opening: on to the next, and not for ever', async () =>
{
    const p = await browser().open('LOFI-03');
    await playing(p, 0);
    p.run('recordSeek(recordEntry.seconds - 20)'), await p.pass(1);
    assert.ok(p.get('recordWaiting()'));
    p.baking = 'fails';
    for (let i = 0; i < 30 && p.get('recordEntry.k') == 0; ++i)
        await p.pass(.05);
    assert.equal(p.get('recordEntry.k'), 1), await p.pass(1);
    // (one stopped there goes on when it is played again, not before)
    p.run('recordSeek(60)'), await p.pass(.5), p.click(p.$('#play')), p.baking = 'fails', await p.pass(2);
    assert.deepEqual(p.get('[recordEntry.k, recordEntry.failed]'), [1, true]), p.click(p.$('#play')), await p.pass(1), assert.equal(p.get('recordEntry.k'), 2);
    for (let i = 0; i < 3 && p.get('!!recordEntry'); ++i)
        p.baking = 'fails', p.run('recordSeek(60)'), await p.pass(2);
    assert.ok(p.$('#player').hidden), assert.match(p.$('#said').textContent, /could not be made here/);
});
test('a seek while paused, or a pause before the song begins, leaves the sound off; it plays from there after', async () =>
{
    const p = await browser().open('LOFI-03');
    await playing(p, 1);
    p.press(' '), await p.pass(.5), p.sound.length = 0;
    p.run('recordSeek(8)'), await p.pass(1);
    assert.deepEqual(p.sound, []), assert.equal(p.get('recordTime()'), 8), assert.equal(p.$('#time').textContent, '0:08');
    p.click(p.$('#next')), await p.pass(.005), assert.equal(p.get('!!recordEntry.begun'), false), p.press(' '), await p.pass(.005), p.sound.length = 0, await p.pass(2);
    assert.ok(!p.sound.includes('running') && p.get('recordPaused'), `paused as it was being made: ${p.sound}`);
    p.run('recordSeek(5)'), p.press(' '), await p.pass(2);
    assert.deepEqual(p.sound.filter(x => x == 'running'), ['running']);
    assert.ok(Math.abs(p.get('recordTime()') - 7) < .2, p.get('recordTime()'));
});
test('the seek bar dragged out and back follows the song again', async () =>
{
    const p = await browser().open('LOFI-03'), bar = p.$('#seek');
    await playing(p, 1);
    bar.dispatch('pointerdown'), bar.value = 15, bar.dispatch('input'), await p.pass(.5);
    assert.equal(bar.value, '15', 'held, it stays');
    bar.value = 3, bar.dispatch('input'), bar.dispatch('pointerup'), await p.pass(2);
    assert.ok(+bar.value > 4 && +bar.value < 6, bar.value);
    // (a drag to elsewhere: the browser's own change comes too)
    bar.dispatch('pointerdown'), bar.value = 12, bar.dispatch('input'), bar.dispatch('pointerup'), bar.dispatch('change'), await p.pass(1);
    assert.ok(+bar.value > 12 && +bar.value < 14, bar.value);
});
test('the small cover by the song is drawn when the lettering comes, if the song came first', async () =>
{
    const p = await browser().open('LOFI-03', { fonts: false }), drawn = () => p.$('#thumb canvas').drawn.filter(x => x[0] == 'drawImage').length;
    await playing(p, 0), assert.equal(drawn(), 0);
    p.fontsCome(), await p.pass(.2), assert.equal(drawn(), 1);
});
test('the page keeps as much room for the player as it takes, as its width changes', async () =>
{
    const p = await browser().open('LOFI-03'), bar = p.$('#player'), room = () => p.document.documentElement.style.getPropertyValue('--bar');
    await playing(p, 0), assert.equal(room(), '76px');
    bar.offsetHeight = 88, (p.resized || []).forEach(f => f()), p.fire('resize'), assert.equal(room(), '88px');
});

// ---- the wall and the albums ----

test('"All records" goes to the wall, and to the place there one came from', async () =>
{
    const p = await browser().open('lofi'), wall = () => p.$('#album').hidden && p.run('location.hash');
    await go(p, 'lofi'), p.scroll = 700;
    await go(p, 'LOFI-01'), await go(p, 'LOFI-06');
    p.click(p.$('#back')), await p.pass(.1);
    assert.equal(wall(), '#lofi'), assert.equal(p.scroll, 700);
    // (straight from the wall it is a step back, so the browser's own Back does not lead into the album again)
    const entries = p.entry;
    await go(p, 'LOFI-02'), p.press('Escape'), await p.pass(.1);
    assert.equal(wall(), '#lofi'), assert.equal(p.entry, entries), assert.equal(p.scroll, 700);
});
test('"All records" on an album opened from a link goes to the wall, also after another album', async () =>
{
    for (const more of [[], ['LOFI-06'], ['LOFI-06', 'LOFI-03']])
    {
        const p = await browser().open('LOFI-01');
        for (const id of more) await go(p, id);
        p.click(p.$('#back')), await p.pass(.1);
        assert.ok(p.$('#album').hidden && !p.left && p.$$('#wall li').length >= 54, more.join());
        // (back among the albums by the browser's own button, then to the wall again)
        p.back(), await p.pass(.1), assert.ok(!p.$('#album').hidden);
        p.press('Escape'), await p.pass(.1), assert.ok(p.$('#album').hidden && !p.left);
    }
});
test('the browser\'s own Back goes through the albums one by one, to the place on the wall', async () =>
{
    const p = await browser().open(), shown = () => p.get('opened && opened.id');
    p.scroll = 1200, await go(p, 'LOFI-01'), await go(p, 'LOFI-06');
    p.back(), await p.pass(.1), assert.equal(shown(), 'LOFI-01');
    p.back(), await p.pass(.1), assert.equal(shown(), null), assert.equal(p.scroll, 1200);
});
test('the place on the wall is kept though a heart or a new record changed it meanwhile', async () =>
{
    const p = await browser().open();
    p.scroll = 900, await favor(p, 'LOFI-03'), hear(p, 'LOFI-03'), await p.pass(.1), p.press('Escape'), await p.pass(.1);
    assert.equal(p.scroll, 900), assert.match(name(p, 'LOFI-03'), /♥/), assert.ok(on(p, 'LOFI-03.2'));
});
test('a record unwrapped on its band\'s page is unwrapped on the wall', async () =>
{
    const p = await browser().open();
    hear(p, 'LOFI-03'), await p.pass(.1), assert.ok(on(p, 'LOFI-03.2').classList.contains('wrapped'));
    await go(p, 'LOFI-03'), p.click(p.$('.also .wrapped .sleeve')), await p.pass(1), await go(p, '');
    assert.ok(!on(p, 'LOFI-03.2').classList.contains('wrapped') && !on(p, 'LOFI-03.2').querySelector('.paper')), assert.doesNotMatch(name(p, 'LOFI-03.2'), /Unwrap/);
    p.click(on(p, 'LOFI-03.2').querySelector('.sleeve')), await p.pass(.1), assert.equal(p.get('opened.id'), 'LOFI-03.2', 'and opens at once');
});
test('a band with two albums sends a new one for each of them heard whole, the first as well', async () =>
{
    const p = await browser().open();
    hear(p, 'LOFI-01'), await p.pass(.1);
    assert.ok(on(p, 'LOFI-01.3').classList.contains('wrapped')), assert.match(p.$('#said').textContent, /sent you a new record/), assert.ok(!on(p, 'LOFI-01.4'));
    hear(p, 'LOFI-06'), await p.pass(.1);
    assert.ok(on(p, 'LOFI-01.4').classList.contains('wrapped')), assert.deepEqual(p.get('recordKept.wrapped'), ['LOFI-01.3', 'LOFI-01.4']);
    await go(p, 'LOFI-01'), assert.match(p.$('.unlock').textContent, /sent you a new album for it/);
    await go(p, 'LOFI-01.3'), assert.match(p.$('.unlock').textContent, /Listen to them all and .+ will send you their next album/);
});
test('an address with a stray % shows the wall', async () =>
{
    const p = await browser().open('50%');
    assert.equal(p.$$('#wall li').length, 54);
    await go(p, 'LOFI-01'), await go(p, '%E0%A4%A'), assert.ok(p.$('#album').hidden), assert.deepEqual(p.errors, []);
});
test('the keyboard keeps its place under "Also by" as songs change', async () =>
{
    const p = await browser().open('LOFI-01');
    await playing(p, 0);
    p.$('.also .sleeve').focus();
    const id = p.document.activeElement.closest('li').attrs['data-id'];
    p.press('n'), await p.pass(1);
    assert.ok(p.document.activeElement.closest('.also')), assert.equal(p.document.activeElement.closest('li').attrs['data-id'], id);
});
test('a message that has gone catches no clicks', () =>
{
    const css = fs.readFileSync(path.join(root, 'src/records/records.css'), 'utf8');
    assert.match(css, /#said button\{[^}]*visibility:hidden/), assert.match(css, /#said\.up button\{[^}]*visibility:visible/);
});
