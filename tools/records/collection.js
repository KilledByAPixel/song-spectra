'use strict';
// Chooses the songs of all 54 albums and writes them to src/records/collection.js, then prints what came out. The same bands.js and generator give the same list.
//   node tools/records/collection.js [--check]    (--check: write nothing, and say whether the list stored is what comes out; for a test too: require it)
const fs = require('fs'), path = require('path'), { playerFiles, generatorFiles } = require('../../tests/load.js'), root = path.join(__dirname, '../..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const names = ['recordBands', 'recordShapes', 'recordShapesOf', 'recordHash', 'recordMinor', 'recordFifth', 'recordApart', 'recordSong', 'recordMeasure', 'recordChoose', 'recordFlip', 'recordGap', 'recordAlbums', 'recordNext', 'recordTunes', 'recordAfter', 'recordBandNamed', 'recordFind', 'recordAllowed', 'recordTaken', 'recordStyles', 'recordStored', 'coverKinds', 'coverPalettes', 'recordIsReprise',
    'musicStyles', 'studioLibrary', 'musicKeyName', 'songLayout', 'songValidate', 'musicRate', 'musicBake', 'musicSeeded', 'musicRegisterPack'];
const load = (without = []) => new Function([...playerFiles.map(f => `src/player/${f}.js`), ...generatorFiles.map(f => `src/generator/${f}.js`), ...['fonts', 'covers', 'covers-more', 'bands', 'flow', 'collection', 'next'].filter(f => !without.includes(f)).map(f => `src/records/${f}.js`)]
    .filter(f => fs.existsSync(path.join(root, f))).map(read).join('\n') + `\nreturn {${names.map(n => `${n}: typeof ${n} == 'undefined' ? undefined : ${n}`)}};`)();

// all the albums of a genre at once, a song each in turn, so a tune is dealt to one album before another needs it a second time
function choose(g, style)
{
    const albums = g.recordBands.filter(b => b.style == style).flatMap(b => b.albums.map(a => ({ ...a, style, band: b.name }))).sort((a, b) => a.id < b.id ? -1 : 1), used = {}; // (tune: who plays it)
    const allowed = (d, album) => { const by = used[d.sHook] || []; return by.length > 1 || by.some(u => u.band == album.band || u.key == d.key || u.sounds == album.sounds) ? Infinity : by.length ? 7 : 0; };
    const makers = albums.map(a => [a, g.recordChoose(a, (d, album, picked) => d.sHook == picked[0]?.sHook ? 0 : allowed(d, album))]);
    for (let songs = 0; makers.some(m => !m.done); ++songs)
        for (const m of makers)
            while (!m.done && (!m[0].songs || m[0].songs.length <= songs))
            {
                const was = m[0].songs?.length || 0;
                m[1].next().done && (m.done = true);
                const now = m[0].songs, s = now[now.length - 1];
                now.length > was && !g.recordIsReprise(s.title) && (used[s.hook] ||= []).push({ band: m[0].band, key: s.key, sounds: s.sounds });
            }
    return albums;
}
const text = albums => `'use strict';

///////////////////////////////////////////////////////////////////////////////
// collection.js - Song Spectra Records: the songs of the 54 albums. Made by tools/records/collection.js: change bands.js or flow.js and run that, not this
//
// album: [[seed, sounds (0 the album's own, 1 its sister), move, tempo, key, scale, tune, seconds], a song each]
///////////////////////////////////////////////////////////////////////////////

const recordStored =
{
${albums.map(a => `    '${a.id}': ${JSON.stringify(a.songs.map(s => [s.seed, s.sounds == a.sounds ? 0 : 1, s.move, s.bpm, s.key, s.scale, s.hook, s.seconds]))},`).join('\n')}
};
`;
module.exports = { load, choose, text };
if (require.main == module || require('worker_threads').workerData)
{
    // (three genres at a time, each on a thread of its own)
    const { Worker, isMainThread, parentPort, workerData } = require('worker_threads'), g = load(['collection']);
    if (!isMainThread)
        return void parentPort.postMessage(choose(g, workerData));
    const all = [], t0 = Date.now(), at = path.join(root, 'src/records/collection.js'), styles = Object.keys(g.recordShapesOf), made1 = {}, left = styles.slice();
    const one = async () => { while (left.length) { const style = left.shift(); made1[style] = await new Promise((yes, no) => new Worker(__filename, { workerData: style }).on('message', yes).on('error', no)); } };
    (async () => {
    await Promise.all([one(), one(), one()]);
    for (const style of styles)
    {
        const albums = made1[style], hooks = albums.flatMap(a => a.songs.map(s => s.hook)), steps = albums.flatMap(a => a.songs.slice(1).map((s, k) => g.recordApart(g.recordFifth(s), g.recordFifth(a.songs[k]))));
        all.push(...albums);
        console.log(`\n== ${style}: ${hooks.length} songs, ${new Set(hooks).size} tunes; keys a step or none apart ${Math.round(100*steps.filter(x => x < 2).length/steps.length)}%, further than two ${steps.filter(x => x > 2).length}`);
        for (const a of albums)
        {
            console.log(`${a.id} ${a.band}: ${a.title} (${g.recordShapes[a.shape].name}, ${a.sounds}) ${Math.round(a.songs.reduce((s, x) => s + x.seconds, 0)/60)} min`);
            console.log('   ' + a.songs.map(s => `${g.musicKeyName(s.key)}${g.recordMinor(s.scale) ? 'm' : ''} ${s.bpm}${s.sounds == a.sounds ? '' : '*'}${s.short ? ' short' : ''} ${s.seconds}s`).join(' | '));
        }
    }
    const made = text(all), titles = all.flatMap(a => a.tracks), twice = titles.filter((x, i) => titles.indexOf(x) < i);
    console.log(`\n${titles.length} songs, ${(all.flatMap(a => a.songs).reduce((s, x) => s + x.seconds, 0)/3600).toFixed(1)} hours, ${made.length} bytes, titles used twice: ${twice.join(', ') || 'none'}, ${((Date.now() - t0)/1e3).toFixed(0)} s`);
    if (process.argv.includes('--check'))
        console.log(fs.readFileSync(at, 'utf8').replace(/\r/g, '') == made ? 'the stored list is the same' : 'THE STORED LIST IS DIFFERENT');
    else
        fs.writeFileSync(at, made);
    })();
}
