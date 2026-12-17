'use strict';

// The song sheet (tools/song-sheet.js): every section and every playing part is in the text, fields
// that may come (section.auto, section.key, instrument.move) print, and the picture is a whole PNG.
const test = require('node:test'), assert = require('node:assert'), zlib = require('node:zlib');
const { sheetText, songPicture, benchPiano, loadTree } = require('../tools/song-sheet.js');
const { P, seeded } = loadTree(undefined, false);

for (const style of ['synthwave', 'piano'])
    test(`${style}: the sheet has every section and every part`, () =>
    {
        const song = benchPiano(P.generate(style, {}, seeded(1001)), P), text = sheetText(song, P), v = P.songValidate(song), l = P.songLayout(v),
            [, sections, notes] = text.split(/^== /m).slice(1);
        l.sections.forEach((s, k) =>
        {
            const title = new RegExp(`^-- ${k + 1} ${v.sections[s.section].name} `, 'm');
            assert.match(sections, title);
            assert.match(notes, title);
        });
        const roles = style == 'piano' ? ['LH', 'RH'] : ['kick', 'snare', 'hat', 'perc', 'bass', 'lead', 'chords', 'counter'];
        for (const k of new Set(l.notes.filter(n => v.instruments[n.inst].vol).map(n => n.inst)))
            roles[k] && assert.match(notes, new RegExp(`^${roles[k]} +[0-9]`, 'm'), roles[k]);
        assert.ok(!/NaN|undefined/.test(text));
    });

const small = () => ({ v: 1, name: 'small', bpm: 120, key: 0, scale: [0, 2, 4, 5, 7, 9, 11], instruments: [{ type: 'akick' }, { type: 'slead', echo: .2 }],
    patterns: [{ inst: 0, bars: 1, notes: [[0, 0, 1, 1], [8, 0, 1, .5]] }, { inst: 1, bars: 1, fixed: true, notes: [[0, 0, 4, .8], [6, 2, 2, .6]] }],
    sections: [{ name: 'A', bars: 2, chords: [0, 3], patterns: [0, 1] }], order: [0] });

test('notes, grids and fields to come', () =>
{
    // a player that passes them through (this one may not, yet)
    const ahead = { ...P, songValidate: s => Object.assign(P.songValidate(s), { sections: s.sections.map((x, k) => ({ ...P.songValidate(s).sections[k], key: x.key, auto: x.auto })),
        instruments: s.instruments.map((x, k) => ({ ...P.songValidate(s).instruments[k], move: x.move })) }) };
    const song = small();
    song.sections[0].key = 2;
    song.sections[0].auto = [{ inst: 1, param: 'vol', points: [[0, 0], [2, 1]] }];
    song.instruments[1].move = [{ param: 'pan', shape: 'sine', bars: 4, depth: .3, phase: 0 }];
    const text = sheetText(song, ahead);
    assert.match(text, /X\.\.\. \.\.\.\. x\.\.\. \.\.\.\./);
    assert.match(text, /1 \w#?\d:4@80 {2}2\.3 \w#?\d:2@60/);
    assert.match(text, /key \+2 semitones: B/);
    assert.match(text, /auto part1 vol: bar 1 = 0 -> bar 3 = 1/);
    assert.match(text, /move part1: param pan/);
});

test('the picture is a whole PNG', () =>
{
    const png = songPicture(small(), P);
    let at = 8, width, height;
    const data = [];
    while (at < png.length)
    {
        const size = png.readUInt32BE(at), type = png.toString('latin1', at + 4, at + 8), body = png.subarray(at + 8, at + 8 + size);
        assert.strictEqual(png.readUInt32BE(at + 8 + size), zlib.crc32(png.subarray(at + 4, at + 8 + size)));
        type == 'IHDR' && (width = body.readUInt32BE(0), height = body.readUInt32BE(4));
        type == 'IDAT' && data.push(body);
        at += size + 12;
    }
    assert.strictEqual(width, 1600);
    assert.strictEqual(zlib.inflateSync(Buffer.concat(data)).length, height*(width*3 + 1));
});
