'use strict';
// Overnight 7's style rounds: what the critics heard in the skeletons, held as numbers over 40 seeds a style.
// (FLOW_TREE=dir reads another checkout's songs: how these were watched failing.)
const test = require('node:test'), assert = require('node:assert'), path = require('path');
const tree = process.env.FLOW_TREE ? path.resolve(process.env.FLOW_TREE) : path.join(__dirname, '..');
const L = require(path.join(tree, 'tests/load.js'));
const P = L.loadAll(['generate', 'songValidate', 'songLayout', 'arrangeLast']);
const band = ['synthwave', 'lofi', 'dnb', 'chiptune', 'house', 'jazzhop'];
const first = +process.env.SEED_FROM || 1001; // (SEED_FROM=82001: the held-out seeds)
const mod = x => ((x % 12) + 12) % 12;

test('the first chorus or drop sings higher than the verses and builds before it (in three songs of four, a style, at least)', () =>
{
    for (const style of band)
    {
        let below = 0, n = 0;
        for (let k = 0; k < 40; ++k)
        {
            const v = P.songValidate(P.generate(style, {}, L.seeded(first + k))), tr = P.arrangeLast(), l = P.songLayout(v);
            let before = null;
            for (const sec of l.sections)
            {
                const t = tr[sec.section];
                if (!t || t.kind == 'ending')
                    continue;
                const notes = l.notes.filter(x => x.inst == 5 && x.time >= sec.start && x.time < sec.end);
                if (!notes.length)
                    continue;
                const top = Math.max(...notes.map(x => x.pitch));
                if (t.peak)
                {
                    before !== null && (++n, top <= before && ++below);
                    break;
                }
                (t.kind == 'verse' || t.kind == 'build') && (before = Math.max(before ?? -99, top));
            }
        }
        assert.ok(below <= .3*n, `${style}: ${below} of ${n} first peaks no higher than their verse`);
    }
});

test('a chorus or drop that opens off the tonic is entered from its own dominant, from itself, or (vi) deceptively from V', () =>
{
    for (const style of ['synthwave', 'lofi', 'dnb', 'house', 'jazzhop'])
    {
        let joins = 0, led = 0;
        for (let k = 0; k < 40; ++k)
        {
            const v = P.songValidate(P.generate(style, {}, L.seeded(first + k))), tr = P.arrangeLast();
            if (!v.scale || v.scale.length != 7) // (seven-note harmony: the handoff's own condition)
                continue;
            for (let i = 0; i + 1 < tr.length; ++i)
            {
                const a = tr[i], b = tr[i + 1];
                if (!b.peak || a.peak || !a.events || !b.events || b.lifted || a.kind == 'ending' || b.kind == 'ending')
                    continue;
                const target = b.events[0].chord.root, last = a.events[a.events.length - 1].chord.root;
                if (target == 0)
                    continue;
                ++joins, (last == target || last == mod(target + 7) || last == 7 && (target == 8 || target == 9)) && ++led;
            }
        }
        assert.ok(led >= .9*joins, `${style}: ${led} of ${joins} peaks off the tonic entered from their dominant`);
    }
});

test('a second verse is no copy of the first, note for note (one song in ten at most, a style)', () =>
{
    for (const style of ['synthwave', 'lofi', 'dnb', 'house', 'jazzhop'])
    {
        let copies = 0;
        for (let k = 0; k < 40; ++k)
        {
            const v = P.songValidate(P.generate(style, {}, L.seeded(first + k))), tr = P.arrangeLast(), l = P.songLayout(v);
            const seen = [];
            let copied = false;
            for (const sec of l.sections)
            {
                const t = tr[sec.section];
                if (!t || t.kind != 'verse')
                    continue;
                const tune = l.notes.filter(x => x.inst == 5 && x.time >= sec.start && x.time < sec.end).map(x => Math.round((x.time - sec.start)/l.stepSamples) + ':' + Math.round(x.pitch)).join();
                tune && seen.some(([index, was]) => index != sec.section && was == tune) && (copied = true);
                seen.push([sec.section, tune]);
            }
            copied && ++copies;
        }
        assert.ok(copies <= 4, `${style}: ${copies} of 40 songs sing a verse again note for note`);
    }
});

test('a core is sung as written only where its bars line up with the harmony\'s (8 and its multiples, 6, and 10 with its tag)', () =>
{
    const Q = L.loadAll(['arrangeCoreLine']), bar = 16;
    const sheet = { tune: [...Array(8).keys()].map(b => [b*bar, b, 8, .8]) }; // (bar b sings pitch b)
    const core = { verse: sheet, chorus: sheet }, s = { op: 'state', letter: 'A', kind: 'verse' };
    for (const bars of [12, 4])
        assert.strictEqual(Q.arrangeCoreLine(core, {}, s, bars, bar, 0, [-30, 30]), null, bars + ' bars: sung over the wrong chords');
    for (const bars of [8, 16, 6])
        assert.ok(Q.arrangeCoreLine(core, {}, s, bars, bar, 0, [-30, 30]).length, bars + ' bars: sung');
    // (overnight 8: ten bars' harmony is the eight and the last two again; the tune says the same bars)
    const ten = Q.arrangeCoreLine(core, {}, s, 10, bar, 0, [-30, 30]), pitchAt = b => ten.find(x => x.step == b*bar).pitch - ten[0].pitch;
    assert.deepStrictEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(pitchAt), [0, 1, 2, 3, 4, 5, 6, 7, 6, 7], 'ten bars: the core, then its last two again');
});
