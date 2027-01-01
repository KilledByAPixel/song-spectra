'use strict';
// The bench page (src/bench): its keys, a place in a song whose sections move, a module's sounds, its exports, and the scripts dj.html loads.
// bench.js itself needs a page. What it decides without one is in bench-logic.js; a function of its own is run here by itself, on stand-ins for what it calls
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const logic = () => require('../src/bench/bench-logic.js');

// some of bench.js's own functions, as written there: around: what they call, by name
function bench(names, around)
{
    const code = names.map(name =>
    {
        const found = read('src/bench/bench.js').match(new RegExp(`^(async )?function ${name}\\([^]*?^}`, 'm'));
        assert(found, name);
        return found[0];
    });
    return new Function(...Object.keys(around), `${code.join('\n')}\nreturn { ${names.join()} };`)(...Object.values(around));
}

const press = (key, more = {}) => ({ key, code: key == ' ' ? 'Space' : 'Key' + key.toUpperCase(), ...more });

test('keys: undo and redo with Ctrl or with Cmd, and nothing else with either', () =>
{
    const { benchKey } = logic(), act = (...a) => benchKey(press(...a)).act;
    for (const mod of ['ctrlKey', 'metaKey'])
    {
        assert.equal(act('z', { [mod]: true }), 'undo', mod);
        assert.equal(act('Z', { [mod]: true, shiftKey: true }), 'redo', mod);
        assert.equal(act('y', { [mod]: true }), 'redo', mod);
        // (held, it steps on through the list)
        assert.equal(act('z', { [mod]: true, repeat: true }), 'undo', mod);
        // (the browser's own: reload, close)
        assert.deepEqual(benchKey(press('r', { [mod]: true })), {}, mod);
        assert.deepEqual(benchKey(press('m', { [mod]: true })), {}, mod);
    }
    assert.deepEqual(benchKey(press('z')), {});
    assert.deepEqual(benchKey(press('r', { altKey: true })), {});
});
test('keys: Space, R and M act once a press, however long they are held', () =>
{
    const { benchKey } = logic();
    for (const [key, act] of [[' ', 'toggle'], ['r', 'randomize'], ['R', 'randomize'], ['m', 'mutate']])
    {
        assert.equal(benchKey(press(key)).act, act);
        assert.equal(benchKey(press(key, { repeat: true })).act, undefined, key + ' held');
    }
    // (Space held must not scroll the page either)
    assert.equal(benchKey(press(' ')).ours, true);
    assert.equal(benchKey(press(' ', { repeat: true })).ours, true);
});
test('keys: Space is left to a button the keyboard is on, and plays after a mouse', () =>
{
    const { benchKey } = logic();
    assert.deepEqual(benchKey(press(' '), true), {});
    assert.deepEqual(benchKey(press(' ', { repeat: true }), true), {});
    assert.equal(benchKey(press(' '), false).act, 'toggle');
    assert.equal(benchKey(press('r'), true).act, 'randomize');
});
test('keys on the timeline: Ctrl+D or Cmd+D copies; arrows go on while held, the rest act once', () =>
{
    const { benchTimelineKey } = logic(), on = (key, more) => benchTimelineKey({ key, ...more });
    for (const mod of ['ctrlKey', 'metaKey'])
    {
        assert.equal(on('d', { [mod]: true }).act, 'copy', mod);
        // (held: still ours, or the browser makes a bookmark)
        assert.deepEqual(on('d', { [mod]: true, repeat: true }), { ours: true }, mod);
        // (Cmd+Left is the browser's Back)
        assert.deepEqual(on('ArrowLeft', { [mod]: true }), {}, mod);
    }
    for (const repeat of [false, true])
    {
        assert.deepEqual(on('ArrowLeft', { repeat }), { ours: true, act: 'pick', step: -1 });
        assert.deepEqual(on('ArrowRight', { repeat, shiftKey: true }), { ours: true, act: 'move', step: 1 });
    }
    for (const [key, act] of [['Delete', 'delete'], ['Backspace', 'delete'], ['Enter', 'play']])
        assert.equal(on(key).act, act), assert.deepEqual(on(key, { repeat: true }), { ours: true }, key + ' held');
    assert.deepEqual(on('d'), {});
    assert.deepEqual(on(' '), {});
});

// four sections, of 16, 32, 16 and 8 beats
const beats = [16, 32, 16, 8], ordered = ids => ids.map(i => beats[i]);
test('a place in a song: with its section when that is moved, and back again with an undo', () =>
{
    const { benchPlaceMoved } = logic(), ids = [0, 2, 3, 1], after = ordered(ids);
    assert.equal(benchPlaceMoved(20, beats, after, ids), 44, 'in the section moved');
    assert.equal(benchPlaceMoved(50, beats, after, ids), 18, 'in one it was moved past');
    for (let beat = 0; beat < 80; beat += .5) // (its end ringing out too)
        assert.equal(benchPlaceMoved(benchPlaceMoved(beat, beats, after, ids), after, beats, ids, true), beat, 'back to ' + beat);
});
test('a place in a song: a section copied or deleted', () =>
{
    const { benchPlaceMoved } = logic(), copied = [0, 1, 1, 2, 3], less = [0, 2, 3];
    assert.equal(benchPlaceMoved(20, beats, ordered(copied), copied), 20, 'the first of the two');
    assert.equal(benchPlaceMoved(50, beats, ordered(copied), copied), 82, 'after them');
    assert.equal(benchPlaceMoved(52, ordered(copied), beats, copied, true), 20, 'undone in the copy: in the one it was made from');
    assert.equal(benchPlaceMoved(20, beats, ordered(less), less), 20, 'the section playing deleted: the place stays');
    assert.equal(benchPlaceMoved(50, beats, ordered(less), less), 18, 'one before it deleted');
    assert.equal(benchPlaceMoved(18, ordered(less), beats, less, true), 50, 'and undone');
});
// a song showing: its order, over sections of 4, 8, 4 and 2 bars
const song = order => ({ order, sections: beats.map(b => ({ bars: b/4 })), beatsPerBar: 4 });
test('Undo before the moved song has taken over: the song still playing carries on where it is', () =>
{
    const { benchShift } = logic(), a = song([0, 1, 2, 3]), b = song([0, 2, 3, 1]), ids = b.order;
    // the move, heard at beat 20 of a: 44 of b
    const moved = benchShift({ beat: 20, shifted: 0, playing: a, was: a, next: b, ids });
    assert.equal(moved, 24);
    // undone while a still plays, in the same section or on in the next one
    for (const beat of [22, 50])
        assert.equal(benchShift({ beat, shifted: moved, playing: a, was: b, next: a, ids, back: true }), 0);
    // two moves, one undone
    const c = song([2, 0, 3, 1]), twice = benchShift({ beat: 20, shifted: moved, playing: a, was: b, next: c, ids: [1, 0, 2, 3] });
    assert.equal(twice, 24);
    assert.equal(benchShift({ beat: 20, shifted: twice, playing: a, was: c, next: b, ids: [1, 0, 2, 3], back: true }), 24);
    // Reset, which names no sections: the order it plays is back
    assert.equal(benchShift({ beat: 20, shifted: moved, playing: a, was: b, next: a }), 0);
});
test('Undo after the moved song has taken over: it goes back with its section', () =>
{
    const { benchShift } = logic(), a = song([0, 1, 2, 3]), b = song([0, 2, 3, 1]);
    assert.equal(benchShift({ beat: 44, shifted: 0, playing: b, was: b, next: a, ids: b.order, back: true }), -24);
    // any other change keeps the place it had
    assert.equal(benchShift({ beat: 20, shifted: 24, playing: a, was: b, next: song(b.order) }), 24);
});

test("a module's sounds can be heard again and again", () =>
{
    const button = data =>
    {
        const on = new Set;
        return { data, classList: { add: c => on.add(c), remove: c => on.delete(c), contains: c => on.has(c) } };
    };
    const play = button('data-modplay'), row = button('data-audition'), started = [], node = () => ({ connect() {}, disconnect() {}, start() { started.push(this); }, stop() {}, playbackRate: {}, gain: { setValueAtTime() {}, linearRampToValueAtTime() {} } });
    const { ownHear, auditionStop } = bench(['auditionStop', 'ownHear'], {
        audition: { token: 0, source: null },
        ownModule: { sounds: [{ zones: [{ data: new Int16Array(100).fill(9000), rate: 8000 }] }] },
        context: { currentTime: 0, resume() {}, createBuffer: () => ({ sampleRate: 8000, copyToChannel() {} }), createBufferSource: node, createGain: node }, master: {},
        // (what a selector finds: the buttons it names that are lit)
        document: { querySelectorAll: s => [play, row].filter(b => s.includes(`[${b.data}].on`) && b.classList.contains('on')) },
    });
    const lit = () => play.classList.contains('on');
    ownHear(0, play);
    assert(lit() && started.length == 1);
    started[0].onended();
    assert(!lit(), 'its light goes out with the sound');
    ownHear(0, play);
    assert(lit() && started.length == 2, 'pressed again, it is heard again');
    ownHear(0, play);
    assert(!lit() && started.length == 2, 'pressed while it sounds, it stops');
    ownHear(0, play), row.classList.add('on'), auditionStop();
    assert(!lit() && !row.classList.contains('on'));
});

test('an export that fails says so, on the page', async () =>
{
    const said = [], fail = () => { throw new Error('Array buffer allocation failed'); }, view = { order: [0], loop: 0, loopEnd: 1, name: 'x' };
    let extent = 'song';
    const around = {
        $: id => ({ value: id == 'extent' ? extent : 'stereo' }), status: (text, error) => said.push([text, !!error]), setTimeout: f => f(), afterPaint: f => f(),
        view, heard: view, song: {}, music: null, baking: 0, renders: 0, stems: 0, silenced: () => [], rowsOf: () => [], wantPacks() {}, packsPending: () => [], bakeWrong: () => false, packsMissed: () => false, fileName: () => 'x', once: () => view, seconds: String, ownOf: () => 0, zzfxR: 44100,
        songLoopOnly: fail, musicBake: fail, midiBytes: fail, download: fail, wavBytes: fail, mp3Bytes: fail, zzfxmNow: () => ({ text: '[]', song: [0, 0, 0, 120], rows: 1, channels: 1 }),
    };
    const page = bench(['exporting', 'exportSound', 'exportWav', 'exportMp3', 'exportMidi', 'exportZzfxm'], around);
    for (const [run, what] of [['exportWav', 'WAV'], ['exportMp3', 'MP3'], ['exportMidi', 'MIDI file'], ['exportZzfxm', 'ZzFXM file']])
        for (extent of ['song', 'loop'])
        {
            said.length = 0;
            await page[run]();
            await null;
            const [text, error] = said[said.length - 1] || [];
            assert(error, `${run}, ${extent}: ${text}`);
            assert.match(text, new RegExp(`the ${what} could not be made: Array buffer allocation failed`));
        }
});

test('Export MP3: the song the WAV would be, as an MP3, with its button off while it is made', async () =>
{
    const said = [], files = [], button = { disabled: false }, view = { order: [0], loop: 0, loopEnd: 1, name: 'x' }, sound = [new Float32Array(44100*90), new Float32Array(44100*90)];
    let extent = 'song', channels = 'stereo', asked;
    const around = {
        $: id => id == 'mp3' ? button : { value: id == 'extent' ? extent : channels }, status: text => said.push(text), setTimeout: f => f(), musicRate: 44100,
        view, heard: view, music: null, baking: 0, renders: 0, stems: 0, silenced: () => [], wantPacks() {}, packsPending: () => [], bakeWrong: () => false, packsMissed: () => false, fileName: () => 'x', once: () => view,
        seconds: s => s + ' s', songLoopOnly: song => ({ song, layout: { loopStart: 44100*30 } }), musicBake: (song, options) => ({ samples: options.mono ? sound.slice(1) : sound }), download: (...file) => files.push(file), wavBytes: () => assert.fail('no WAV'),
        mp3Bytes: async (samples, rate, progress) => (asked = [samples, rate, button.disabled], progress(.5), progress(1), new Uint8Array(2.2e6)),
    };
    const page = bench(['exporting', 'exportSound', 'exportMp3'], around);
    await page.exportMp3();
    assert.deepEqual(files[0].slice(1), ['x.mp3', 'audio/mpeg']), assert.equal(files[0][0].length, 2.2e6);
    assert.deepEqual([asked[0].length, asked[0][0].length, asked[1], asked[2]], [2, 44100*90, 44100, true], 'both channels, at the player\'s rate, with the button off');
    assert.equal(button.disabled, false, 'and on again');
    assert.match(said.at(-1), /^exported x\.mp3: 90 s, 2\.2 MB$/), assert.ok(said.some(s => /making the MP3… 50%/.test(s)));
    extent = 'loop', channels = 'mono';
    await page.exportMp3();
    assert.equal(files[1][1], 'x-loop-mono.mp3'), assert.deepEqual([asked[0].length, asked[0][0].length], [1, 44100*60], 'the loop alone, in mono');
    assert.match(said.at(-1), /for a loop without a gap, export the WAV/);
    // (one that fails says so, and the button comes back)
    around.mp3Bytes = async () => { throw new Error('the MP3 encoder did not load'); };
    const broken = bench(['exporting', 'exportSound', 'exportMp3'], around);
    await broken.exportMp3();
    assert.match(said.at(-1), /the MP3 could not be made: the MP3 encoder did not load/), assert.equal(button.disabled, false);
});

test('a recording longer than a sound of your own may be is known to be cut', () =>
{
    const { ownRecording, ownIsCut } = require('../src/own.js'), of = s => ownRecording([new Float32Array(8000*s).fill(.5)], 8000, 'a.wav');
    assert.equal(ownIsCut(of(30)), true);
    assert.equal(ownIsCut(of(20)), false);
    assert.equal(ownIsCut(of(3)), false);
    // (one out of a module is cut as it is used, by the same limit)
    assert.equal(ownIsCut({ zones: [{ data: new Int16Array(8000*21), rate: 8000 }] }), true);
    assert.equal(ownIsCut({ zones: [{ data: new Int16Array(8000), rate: 8000 }] }), false);
});

// a page's own scripts, in the order it loads them
const scripts = page => [...read(page).matchAll(/<script src="?([^">\s]+)/g)].map(m => m[1]);
test('dj.html loads the built player, the built generator and then every DJ file, each once', () =>
{
    const listed = scripts('dj.html'), dj = fs.readdirSync(path.join(root, 'src/bench')).filter(f => /^dj.*\.js$/.test(f)).map(f => 'src/bench/' + f);
    assert.deepEqual(listed.slice(0, 2), ['player.js', 'generator.js']);
    assert.deepEqual(listed.slice(2).sort(), dj.sort());
    // (the visuals add themselves to the list dj-visuals.js makes)
    const base = listed.indexOf('src/bench/dj-visuals.js');
    for (const f of listed.filter(f => /dj-/.test(f) && !/dj-visuals/.test(f)))
        if (/djVisuals\b/.test(read(f)))
            assert(listed.indexOf(f) > base, f + ' comes after dj-visuals.js');
});
test("the bench's own files come before bench.js, which uses them as it loads", () =>
{
    const listed = scripts('index.html');
    assert.equal(listed[listed.length - 1], 'src/bench/bench.js');
    assert(listed.includes('src/bench/bench-logic.js'));
    for (const f of listed)
        assert(fs.existsSync(path.join(root, f)), f);
});
