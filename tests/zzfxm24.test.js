'use strict';
// Overnight 24: a song as ZzFXM (src/zzfxm.js), read back and played by ZzFXM's own code (src/zzfxm-player.js)
const test = require('node:test'), assert = require('assert'), fs = require('fs'), path = require('path'), { loadAll, seeded } = require('./load.js');
const names = ['musicRate', 'songValidate', 'songLayout', 'songLoopOnly', 'musicBake', 'musicClone', 'instrumentInfo', 'instrumentTypes', 'generate', 'studioLibrary', 'musicStyles', 'setArrange', 'arrangeEdit', 'arrangeOf'], g = loadAll(names);
const code = f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8').replace("'use strict';", ''), X = new Function(...names, code('zzfxm-player.js') + code('zzfxm.js') + '\nreturn { zzfxM, zzfxG, zzfxmSong, zzfxmDrums };')(...names.map(n => g[n]));
const heard = s => { const v = g.musicClone(s); v.instruments.forEach(i => i.type == 'piano' && (i.type = 'mpiano', delete i.pack)); return g.songValidate(v); };
// every note of an exported song: [row, instrument, frequency], as zzfxM walks it; and that no sound is cut by a channel left out or cut short
function read([instruments, patterns, sequence])
{
    const out = [], channels = Math.max(...patterns.map(p => p.length)), step = 0; let total = 0;
    for (const p of sequence) total += patterns[p][0].length - 2;
    for (let c = 0; c < channels; ++c)
    {
        let row = 0;
        for (const p of sequence)
        {
            const pattern = patterns[p], size = pattern[0].length - 2, ch = pattern[c];
            if (ch)
                for (let k = 2; k < ch.length; ++k) { const v = ch[k] || 0; Math.trunc(v) > 0 && out.push([row + k - 2, ch[0] || 0, (instruments[ch[0] || 0][2] || 220)*2**(Math.trunc(v)/12 - 1)]); }
            ch && assert.equal(ch.length - 2, size, 'a channel is as long as its pattern');
            row += size;
        }
    }
    return { notes: out, total };
}
for (const style of Object.keys(g.musicStyles))
    test(`${style}: the same notes at the same steps, and ZzFXM plays them`, () =>
    {
        const made = g.generate(style, {}, seeded(246001)), song = heard(made), layout = g.songLayout(song), hook = g.studioLibrary[style].hooks.find(h => h.id == made.edit.draws.sHook), groove = hook.strategy == 'groove';
        const full = X.zzfxmSong(song, { groove }), small = X.zzfxmSong(song, { groove, small: true }), loop = X.zzfxmSong(song, { groove, small: true, loop: true });
        const steps = l => l.reduce((a, k) => a + song.sections[k].bars, 0)*layout.barSteps, near = (a, b) => Math.abs(1200*Math.log2(a/b)) < 2;
        for (const [x, order, name] of [[full, song.order, 'full'], [small, song.order, 'small'], [loop, song.order.slice(song.loop, song.loopEnd), 'loop']])
        {
            assert(/^[[\],.\d-]+$/.test(x.text), 'only numbers'); const back = new Function('"use strict"; return ' + x.text)(), { notes, total } = read(back);
            assert.equal(total, steps(order), name + ' is as long'); assert.equal(back[3], Math.round(song.bpm*10)/10); assert(back[2].every(p => back[1][p]) && back[1].every(p => p[0]), 'the first channel is always there');
            assert.deepEqual(read(x.song).notes.map(n => n.slice(0, 3).join()), notes.map(n => n.slice(0, 3).join()), 'the text is the song');
            // (each is a note of ours, at its step, at its pitch)
            // (no sound that nothing plays; the drums as the table has them, but for their volume)
            assert.deepEqual([...new Set(notes.map(n => n[1]))].sort((a, b) => a - b), back[0].map((s, i) => i), name + ': every sound is played'); assert(x.song[1].every((p, i) => back[2].includes(i)), name + ': every pattern is played');
            x.song[0].forEach((s, i) => { const type = song.instruments[x.from[i]].type, made = X.zzfxmDrums[type]; made && assert.deepEqual([...s].slice(1), Array.from(made).slice(1), type + ' as it was made'); });
            const start = name == 'loop' ? layout.stepAt(layout.loopStart) : 0, pitched = layout.notes.filter(n => !g.instrumentInfo(song.instruments[n.inst]).drum), ours = new Map;
            for (const n of pitched) { const at = Math.round(layout.stepAt(n.time) - start); ours.has(at) || ours.set(at, []), ours.get(at).push(220*2**(n.pitch/12)); }
            const tuned = notes.filter(n => !g.instrumentInfo(song.instruments[x.from[n[1]]]).drum);
            const strange = tuned.filter(n => !(ours.get(n[0]) || []).some(f => near(f, n[2])));
            assert(strange.length <= 2, `${name}: ${strange.length} of ${tuned.length} notes are not the song's: ${JSON.stringify(strange.slice(0, 3))}`);
            name == 'full' && assert(tuned.length >= .85*pitched.length, `${tuned.length} of ${pitched.length} notes`);
        }
        assert(small.channels <= 8 && small.channels < full.channels && small.text.length < full.text.length, `${small.channels} of ${full.channels} channels`);
        const some = loop.song[2].slice(0, 4), rows = some.reduce((a, p) => a + loop.song[1][p][0].length - 2, 0), [l, r] = X.zzfxM(loop.song[0], loop.song[1], some, loop.song[3]), rowSize = 44100/loop.song[3]*60 >> 2; let peak = 0;
        for (let i = 0; i < l.length; i += 3) { assert(Number.isFinite(l[i] || 0) && Number.isFinite(r[i] || 0)); peak = Math.max(peak, Math.abs(l[i] || 0)); }
        assert(Math.abs(l.length - rows*rowSize) <= rowSize && peak > .1 && peak < 1.3, `${l.length} ${rows*rowSize} ${peak}`);
    });
test('nothing to play: said, not a crash', () =>
{
    const song = heard(g.generate('house', {}, seeded(5)));
    assert.throws(() => X.zzfxmSong(song, { silence: song.instruments.map((x, i) => i) }), /nothing to play/);
    assert.throws(() => X.zzfxmSong(song, { small: true, silence: song.instruments.map((x, i) => i).filter(i => i != 3) }), /nothing to play/);
});
test('muted parts are left out, an arrangement by hand is followed, and a song of one drum is a song', () =>
{
    const made = g.generate('house', {}, seeded(246002)), song = heard(made), all = X.zzfxmSong(song), quiet = X.zzfxmSong(song, { silence: [0, 4] });
    assert.equal(quiet.song[0].length, all.song[0].length - 2); assert(!quiet.from.includes(0) && !quiet.from.includes(4), 'a muted part leaves its sound out too');
    const short = heard(g.setArrange(made, g.arrangeEdit(g.arrangeOf(made), 'delete', 1))); assert.equal(X.zzfxmSong(short).rows, all.rows - song.sections[1].bars*16);
    const one = X.zzfxmSong(g.songValidate({ v: 1, instruments: [{ type: 'akick' }], patterns: [{ inst: 0, notes: [[0], [8]] }], sections: [{ bars: 1, patterns: [0] }] })); assert.equal(one.channels, 1), assert.equal(one.rows, 16);
});
