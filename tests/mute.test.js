'use strict';
// Overnight 11, Task 6 (Review Focus 6): the bench's fast mute and solo (bake.js SILENCE and A WINDOW).
//   - a muted export is the whole song's mix less that part, through the same master: the part is left out
//     of what is heard and nothing else (a muted kick still pumps the bass; a muted hat still chokes the open
//     one), and no track is rendered again for it
//   - a window (options.from to options.until) is the whole bake's samples there, within the tolerance of its
//     warm-up (the echo, the plate and the master start from silence a little before the window), and it reads
//     every track from the cache; so is a window worked from an earlier bake's mix (options.mix, kept with
//     options.keepMix), the parts whose mute differs added or taken away
const test = require('node:test'), assert = require('node:assert');
const { loadAll, seeded } = require('./load.js');
const P = loadAll(['generate', 'musicBake', 'musicFinishSteps', 'songValidate', 'songUnroll', 'songLayout', 'musicStyleNamed', 'musicRate']);
const run = steps => { for (;;) { const s = steps.next(); if (s.done) return s.value; } };

// the song as the bench hears it: once through, ending (songUnroll), a Synthwave song of a little over two minutes
const song = P.songValidate(P.songUnroll(P.songValidate(P.generate('synthwave', {}, seeded(1))), 0, false)), layout = P.songLayout(song);
const rowOf = name => P.musicStyleNamed('synthwave').rows.find(r => r[0] == name)[1];
const every = song.instruments.map((_, i) => i), but = group => every.filter(i => !group.includes(i));
const stems = new Map, renders = new Map, opts = { ending: true, stems, renders };
const whole = P.musicBake(song, opts).samples; // (and the cache filled)

// the largest difference over [from, to) of a against b (b's samples counted from bFrom)
const worst = (a, b, from, to, bFrom = 0) =>
{
    let w = 0;
    for (let c = 0; c < a.length; ++c)
        for (let i = from; i < to; ++i)
            w = Math.max(w, Math.abs(a[c][i] - b[c][i - bFrom]));
    return w;
};

test('a muted export is the whole mix less that part, through the master; nothing is rendered again', () =>
{
    for (const name of ['lead', 'kick', 'hat'])
    {
        const group = rowOf(name), kept = stems.size;
        const muted = P.musicBake(song, { ...opts, silence: group }).samples;
        assert.strictEqual(stems.size, kept, name + ': a mute renders no track');
        // the mix before the master, whole and of the part alone (every driver in place), less one another
        const all = P.musicBake(song, { ...opts, premaster: true }).samples, part = P.musicBake(song, { ...opts, premaster: true, silence: but(group) }).samples;
        const less = all.map((ch, c) => ch.map((x, i) => x - part[c][i]));
        run(P.musicFinishSteps(less[0], less[1], song, layout, null));
        // (up to the song's end: past it an export's ring-out is trimmed where it falls silent)
        const end = layout.length, diff = worst(muted, less, 0, end), heard = worst(muted, whole, 0, end);
        assert.ok(diff < 1e-5, `${name}: the muted export is the mix less the part through the master (largest difference ${diff})`);
        assert.ok(heard > .01, `${name}: the part was heard (it changes the export by ${heard})`);
    }
    // a part that drives nothing: muted is the same as its volume at 0, sample for sample
    const lead = rowOf('lead'), off = JSON.parse(JSON.stringify(song));
    lead.forEach(i => off.instruments[i].vol = 0);
    const muted = P.musicBake(song, { ...opts, silence: lead }).samples, zero = P.musicBake(off, { ending: true }).samples;
    assert.strictEqual(worst(muted, zero, 0, Math.min(muted[0].length, zero[0].length)), 0, 'the lead muted is the lead at volume 0');
});

// Ruling (overnight 11): a window's bounds, from its warm-up. 3 s (the default, the bench's longer window): under
// 3e-4 (-70 dBFS) anywhere (measured 6.8e-5). 1 s (the bench's first window, heard within a moment of the click):
// under 3e-2 (-30 dBFS; measured 1.2e-2, the plate's tail from before the warm-up, in the window's first moments)
// (overnight 22: 4e-2 for the first song: the tune's last words now go into the plate at a section's end, a louder tail; measured 3.3e-2)
// and under 2e-3 (-54 dBFS) from a second in. Cost if wrong: a mute's first half second carries a trace of the
// reverb the part left before it, far under the mute's own change, until the longer window takes over.
test('a window is the whole bake there, from the cache', () =>
{
    const R = P.musicRate, seconds = layout.length/R;
    const kept = P.musicBake(song, { ...opts, keepMix: true }), keptMuted = P.musicBake(song, { ...opts, keepMix: true, silence: rowOf('lead') });
    assert.ok(kept.mix && kept.mix.length == 2 && kept.silence.length == 0 && keptMuted.silence.join() == rowOf('lead').join(), 'a kept mix, and what it left silent');
    for (const [what, silence, mix] of [['all', []], ['lead muted', rowOf('lead')], ['lead soloed', but(rowOf('lead'))],
        ['lead muted, from the whole mix', rowOf('lead'), kept], ['lead back, from the mix without it', [], keptMuted], ['lead soloed, from the mix without it', but(rowOf('lead')), keptMuted]])
    {
        const exact = silence.length ? P.musicBake(song, { ...opts, silence }).samples : whole;
        for (const at of [.4, 31.3, seconds/2, seconds - 2.5])
            for (const [warm, bound, later] of [[undefined, 3e-4, 3e-4], [1, 4e-2, 2e-3]])
            {
                const from = Math.round(at*R), until = Math.min(layout.length, from + 3*R), kept = stems.size, where = `${what} at ${at.toFixed(1)} s, warm-up ${warm ?? 'default'}`;
                const w = P.musicBake(song, { ...opts, silence, from, until, warm, mix });
                assert.strictEqual(stems.size, kept, where + ': no track rendered');
                assert.strictEqual(w.from, from, where + ': the window says where it starts');
                assert.strictEqual(w.samples[0].length, until - from, where + ': the window length');
                const diff = worst(exact, w.samples, from, until, from), on = worst(exact, w.samples, Math.min(until, from + R), until, from);
                assert.ok(diff < bound && on < later, `${where}: the window is the whole bake there (largest difference ${diff}, from a second in ${on})`);
            }
    }
});

// (overnight 11's review: every Lo-fi song has the master's dust, whose held samples were counted from the window's
// start, not the song's, so every window of every Lo-fi song was off by about 0.15 (-16 dBFS) all through it. The
// hold now falls where the whole bake's does.) Ruling: the dust's bounds. The 1 s warm-up keeps the bounds above. The
// default 3 s warm-up is the whole bake there but for a stray quantisation step: the dust rounds the mix to 10 to 14
// bits, and the warm-up's last trace (about 1e-6) now and then tips a sample over a step's edge. So: under 2 of the
// dust's steps anywhere (2 x 2^-(13 - 4 dusty), 1.3e-3 here; measured 4.8e-4 to 8.4e-4 over seeds 1-3, one step),
// and an RMS difference under 1e-4 (measured 6e-7 to 5e-5; it was about 5e-3). Cost if wrong: now and then a sample
// one quantisation step off, -60 dBFS, in a song whose dust adds such steps everywhere.
test("a window of a Lo-fi song (the master's dust) is the whole bake there", () =>
{
    const lofi = P.songValidate(P.songUnroll(P.songValidate(P.generate('lofi', {}, seeded(1))), 0, false)), lay = P.songLayout(lofi);
    assert.ok(lofi.master.dusty > 0, 'the song has the dust');
    const R = P.musicRate, cache = { ending: true, stems: new Map, renders: new Map }, lead = P.musicStyleNamed('lofi').rows.find(r => r[0] == 'lead')[1];
    const whole = P.musicBake(lofi, { ...cache, keepMix: true }), muted = P.musicBake(lofi, { ...cache, silence: lead }).samples;
    const step = 2**-(13 - 4*lofi.master.dusty);
    for (const [what, silence, mix, exact] of [['all', [], undefined, whole.samples], ['lead muted', lead, undefined, muted], ['lead muted, from the whole mix', lead, whole, muted]])
        for (const at of [31.3, 66.5])
            for (const [warm, bound, later] of [[undefined, 2*step, 2*step], [1, 3e-2, 2e-3]])
            {
                const from = Math.round(at*R), until = Math.min(lay.length, from + 3*R), where = `Lo-fi, ${what} at ${at} s, warm-up ${warm ?? 'default'}`;
                const w = P.musicBake(lofi, { ...cache, silence, from, until, warm, mix });
                const diff = worst(exact, w.samples, from, until, from), on = worst(exact, w.samples, Math.min(until, from + R), until, from);
                let e = 0;
                for (let c = 0; c < 2; ++c)
                    for (let i = from; i < until; ++i)
                        e += (exact[c][i] - w.samples[c][i - from])**2;
                const rms = Math.sqrt(e/(2*(until - from)));
                assert.ok(diff < bound && on < later, `${where}: the window is the whole bake there (largest difference ${diff}, from a second in ${on})`);
                warm ?? assert.ok(rms < 1e-4, `${where}: the RMS difference ${rms}`);
            }
});
