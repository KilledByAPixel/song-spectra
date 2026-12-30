'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('./load.js');

const names = ['musicStyles', 'generate', 'songValidate', 'songLayout', 'songLoopOnly', 'songUnroll', 'instrumentTypes', 'instrumentInfo', 'musicRate'], g = loadAll(names);
const { midiBytes, midiDrums, midiPrograms, midiDrumKey } = new Function(...names, fs.readFileSync(path.join(__dirname, '../src/midi.js'), 'utf8') + '\nreturn { midiBytes, midiDrums, midiPrograms, midiDrumKey };')(...names.map(n => g[n]));

// a MIDI file read back, by a reader of its own: {ticks, tracks: [{name, notes, controls, program, markers, tempo, meter, key, end}]}
function read(bytes)
{
    let at = 0;
    const text = n => String.fromCharCode(...bytes.slice(at, at += n)), number = n => { let v = 0; while (n--) v = v*256 + bytes[at++]; return v; },
        size = () => { let v = 0, b; do b = bytes[at++], v = v*128 + (b & 127); while (b & 128); return v; };
    assert.strictEqual(text(4), 'MThd'), assert.strictEqual(number(4), 6), assert.strictEqual(number(2), 1);
    const count = number(2), ticks = number(2), tracks = [];
    for (let t = 0; t < count; ++t)
    {
        assert.strictEqual(text(4), 'MTrk');
        const stop = number(4) + at, track = { notes: [], controls: [], markers: [], open: {} };
        let now = 0;
        while (at < stop)
        {
            now += size();
            const status = bytes[at++], kind = status >> 4;
            if (status == 255)
            {
                const type = bytes[at++], data = bytes.slice(at, at + size()), body = bytes.slice(at, at += data.length), say = new TextDecoder().decode(body);
                type == 3 ? track.name = say : type == 6 ? track.markers.push([now, say]) : type == 81 ? track.tempo = body[0]*65536 + body[1]*256 + body[2] :
                    type == 88 ? track.meter = [body[0], 2**body[1]] : type == 89 ? track.key = [body[0] << 24 >> 24, body[1]] : type == 47 && (track.end = now, assert.strictEqual(at, stop));
                continue;
            }
            const a = bytes[at++], b = kind == 12 ? 0 : bytes[at++], channel = status & 15;
            assert.ok(status >= 128 && a < 128 && b < 128), assert.ok(track.channel === undefined || track.channel == channel), track.channel = channel;
            if (kind == 9 && b)
                assert.ok(!track.open[a], `key ${a} struck at ${now} while it is down`), track.open[a] = { from: now, key: a, velocity: b };
            else if (kind == 8 || kind == 9)
                assert.ok(track.open[a], `key ${a} let go at ${now} while it is up`), track.notes.push({ ...track.open[a], to: now }), delete track.open[a];
            else
                kind == 12 ? track.program = a : kind == 11 ? track.controls.push([now, a, b]) : assert.fail('an event of kind ' + kind);
        }
        assert.ok(!tracks.length || track.end >= tracks[0].end, 'every track lasts the whole song');
        assert.strictEqual(at, stop), assert.deepStrictEqual(track.open, {}, 'no note hangs'), assert.ok(track.end !== undefined);
        tracks.push(track);
    }
    assert.strictEqual(at, bytes.length);
    return { ticks, tracks };
}
const make = (style, seed) => g.songValidate(g.generate(style, {}, seeded(seed)));

for (const style of Object.keys(g.musicStyles))
    test(`${style}: read back, the file has the song's notes, as heard`, () =>
    {
        for (let k = 0; k < 6; ++k)
        {
            const song = make(style, 80100 + k), layout = g.songLayout(song), { ticks, tracks } = read(midiBytes(song)), seconds = tracks[0].tempo/1e6/ticks;
            const pitched = song.instruments.map((x, i) => i).filter(i => !g.instrumentInfo(song.instruments[i]).drum && layout.notes.some(n => n.inst == i));
            assert.strictEqual(tracks.filter(t => t.channel !== undefined && t.channel != 9).length, pitched.length);
            pitched.forEach((inst, t) =>
            {
                const track = tracks[t + 1], left = [...track.notes], mine = layout.notes.filter(n => n.inst == inst);
                assert.strictEqual(track.program, midiPrograms[song.instruments[inst].type]);
                for (const n of mine)
                {
                    const from = n.time/g.musicRate, i = left.findIndex(m => m.key == n.pitch + 57 && Math.abs(m.from*seconds - from) < .0011);
                    // (two of one key at one moment are one note)
                    if (i < 0)
                    {
                        assert.ok(track.notes.some(m => m.key == n.pitch + 57 && Math.abs(m.from*seconds - from) < .0011), `a note at ${from} s is missing`);
                        continue;
                    }
                    const m = left.splice(i, 1)[0], to = (n.time + n.length)/g.musicRate, again = track.notes.find(x => x.key == m.key && x.from == m.to);
                    assert.ok(Math.abs(m.to*seconds - to) < .0025 || again || mine.some(o => o != n && o.pitch == n.pitch && Math.abs(o.time - n.time) < 50), `a note at ${from} s ends at ${m.to*seconds}, not ${to}`);
                    assert.ok(m.to > m.from && m.velocity > 0 && Math.abs(m.velocity - Math.min(127, n.vel*(n.gain ?? 1)*127)) <= .5001 || mine.some(o => o != n && o.pitch == n.pitch && Math.abs(o.time - n.time) < 50));
                }
                assert.deepStrictEqual(left, [], 'nothing was added');
            });
            // the drums: every hit, each on its key
            const hits = layout.notes.filter(n => g.instrumentInfo(song.instruments[n.inst]).drum && midiDrumKey(song.instruments[n.inst])), kit = tracks.find(t => t.channel == 9);
            assert.strictEqual(!!kit, hits.length > 0);
            for (const n of hits)
                assert.ok(kit.notes.some(m => m.key == midiDrumKey(song.instruments[n.inst]) && Math.abs(m.from*seconds - n.time/g.musicRate) < .0011), 'a drum hit is missing');
            kit && assert.ok(kit.notes.length <= hits.length);
            // the first track
            assert.ok(Math.abs(tracks[0].end*seconds - layout.length/g.musicRate) < .002);
            const beat = 60/song.bpm;
            assert.ok(Math.abs(tracks[0].tempo/1e6 - beat) < beat*.001), assert.deepStrictEqual(tracks[0].meter, [song.beatsPerBar, 4]), assert.strictEqual(tracks[0].name, song.name);
            const sections = tracks[0].markers.filter(m => !/^Loop/.test(m[1]));
            assert.deepStrictEqual(sections.map(m => m[1].toLowerCase()), layout.sections.map(s => song.sections[s.section].name.toLowerCase()));
            sections.forEach((m, i) => assert.ok(Math.abs(m[0]*seconds - layout.sections[i].start/g.musicRate) < .002));
            for (const [name, sample] of [['Loop start', layout.loopStart], ['Loop end', layout.loopEnd]])
                assert.ok(Math.abs(tracks[0].markers.find(m => m[1] == name)[0]*seconds - sample/g.musicRate) < .002);
        }
    });

test('every voice has its place: a program, or a key on the drum map, or is left out on purpose', () =>
{
    for (const [type, t] of Object.entries(g.instrumentTypes))
        assert.ok(type in (t.drum ? midiDrums : midiPrograms), type + ' has no place in a MIDI file');
    assert.deepStrictEqual(Object.keys(midiDrums).filter(k => !midiDrums[k]).sort(), ['airbed', 'crackle', 'downlifter', 'impact', 'revswell', 'riser']);
    for (const key of Object.values(midiDrums))
        assert.ok(!key || key >= 35 && key <= 81);
});

test('a muted part is left out, and nothing else changes', () =>
{
    const song = make('house', 80200), used = new Set(g.songLayout(song).notes.map(n => n.inst)), all = read(midiBytes(song, { names: ['kick', 'snare', 'hat', 'perc', 'bass'] }));
    assert.ok(all.tracks.some(t => t.name == 'Bass'));
    const bassless = read(midiBytes(song, { silence: [4] }));
    assert.ok(used.has(4)), assert.strictEqual(bassless.tracks.length, all.tracks.length - 1);
    const kick = read(midiBytes(song, { silence: [0] })).tracks.find(t => t.channel == 9);
    assert.ok(!kick.notes.some(n => n.key == 36)), assert.ok(kick.notes.length);
    assert.deepStrictEqual(kick.notes, all.tracks.find(t => t.channel == 9).notes.filter(n => n.key != 36));
    assert.strictEqual(read(midiBytes(song, { silence: song.instruments.map((x, i) => i) })).tracks.length, 1); // (all muted: still a file)
});

test('a volume of 0 leaves a part out, and a drum turned down is hit softer', () =>
{
    const song = make('house', 80200), drum = t => t.channel == 9, hits = (s, key) => read(midiBytes(s)).tracks.find(drum)?.notes.filter(n => n.key == key).map(n => n.velocity) || [];
    const at = (i, vol) => ({ ...song, instruments: song.instruments.map((x, k) => k == i ? { ...x, vol } : x) }), snare = midiDrumKey(song.instruments[1]), mean = a => a.reduce((x, y) => x + y, 0)/a.length;
    assert.strictEqual(hits(at(1, 0), snare).length, 0), assert.ok(hits(song, snare).length);
    const half = mean(hits(at(1, song.instruments[1].vol/4), snare))/mean(hits(song, snare)); // (its loudness goes with the square of how hard it is hit)
    assert.ok(half > .4 && half < .62, String(half));
    assert.strictEqual(read(midiBytes(at(4, 0))).tracks.length, read(midiBytes(song)).tracks.length - 1);
    const none = { ...song, instruments: song.instruments.map(x => ({ ...x, vol: 0 })) }; assert.strictEqual(read(midiBytes(none)).tracks.length, 1);
});

test('the piano\'s pedal goes down and up, and ends up', () =>
{
    let pressed = 0;
    for (let k = 0; k < 6; ++k)
        for (const track of read(midiBytes(make('piano', 80300 + k))).tracks)
        {
            const pedal = track.controls.filter(c => c[1] == 64).map(c => c[2]);
            pressed += pedal.length, pedal.forEach((v, i) => assert.strictEqual(v, i%2 ? 0 : 127)), assert.strictEqual(pedal.length%2, 0);
        }
    assert.ok(pressed > 100);
});

test('a pedal lifted and pressed again at one moment lifts first', () =>
{
    const song = make('piano', 80310), i = song.patterns.findIndex(p => p.pedals && p.pedals.length);
    song.patterns[i].pedals = [[0, 4], [4, 8], [8, 12]];
    let same = 0;
    for (const track of read(midiBytes(song)).tracks)
    {
        const pedal = track.controls.filter(c => c[1] == 64);
        pedal.forEach((c, k) => { assert.strictEqual(c[2], k%2 ? 0 : 127), same += k && c[0] == pedal[k - 1][0]; });
    }
    assert.ok(same > 1);
});

test('an extended song exports all of itself', () =>
{
    const song = make('techno', 80400), longer = g.songValidate(g.songUnroll(song, 64, true)), a = read(midiBytes(song)), b = read(midiBytes(longer));
    assert.ok(b.tracks[0].end > a.tracks[0].end*1.3), assert.ok(b.tracks[0].markers.length > a.tracks[0].markers.length);
});

test('the key signature: A minor and C major have none, D minor one flat, E major four sharps', () =>
{
    const song = make('synthwave', 80500), key = (k, scale) => read(midiBytes({ ...song, key: k, scale })).tracks[0].key, minor = [0,2,3,5,7,8,10], major = [0,2,4,5,7,9,11];
    assert.deepStrictEqual([key(0, minor), key(3, major), key(5, minor), key(-5, major)], [[0, 1], [0, 0], [-1, 1], [4, 0]]);
    for (let k = -12; k <= 12; ++k) for (const s of [minor, major]) assert.ok(Math.abs(key(k, s)[0]) <= 6);
});

test('a song file made by hand, odd in every way, still makes a sound file', () =>
{
    const odd = g.songValidate({ v: 1, name: 'Ünïcode ♪ '.repeat(9), bpm: 41.7, beatsPerBar: 7, stepsPerBeat: 3, key: -12, instruments: [...Array(16)].map((x, i) => ({ type: i%2 ? 'slead' : 'nonsense', octave: i%2 ? 4 : -4, tune: .4, vol: 2, pan: -1 })),
        patterns: [...Array(16)].map((x, i) => ({ inst: i, bars: 1, notes: [[0, 7, 21, 1], [0, 7, 21, .5], [3, 7, 9, 1], [5, -7, 1, .01]] })), sections: [{ bars: 2, chords: [0], patterns: [...Array(16)].map((x, i) => [i, 0, 2]) }], order: [0, 0] });
    const { tracks } = read(midiBytes(odd));
    assert.strictEqual(tracks.length, 17), assert.ok(tracks.every((t, i) => !i || t.channel != 9 && t.notes.length));
});
