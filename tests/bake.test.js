'use strict';
const test = require('node:test'), assert = require('node:assert');
const { musicBake, musicBakeSteps } = require('./load.js').loadPlayer(['musicBake', 'musicBakeSteps']);

// 120 bpm: a step is 5513 samples
const STEP = 5513;
const song = more => ({ v: 1,
    instruments: [{ type: 'akick' }, { type: 'sbass', octave: -2 }],
    patterns: [{ inst: 0, notes: [[0], [4], [8], [12]] }, { inst: 1, notes: [[2, 0, 2], [10, 2, 2]] }],
    sections: [{ bars: 2, patterns: [0, 1] }],
    ...more });
const rms = (s, from = 0, to = s.length) => Math.sqrt(s.slice(from, to).reduce((e, x) => e + x*x, 0)/(to - from));
const peak = s => s.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

test('a bake is the song\'s length, in stereo, and clean', () =>
{
    const { samples: [left, right], layout } = musicBake(song());
    assert.strictEqual(left.length, 32*STEP);
    assert.strictEqual(right.length, 32*STEP);
    assert.strictEqual(layout.notes.length, 12);
    assert.ok(left.every(isFinite) && right.every(isFinite));
    assert.ok(peak(left) > .1 && peak(left) <= 1);
});

test('the same song bakes to the same samples', () =>
{
    assert.deepStrictEqual(musicBake(song()).samples, musicBake(song()).samples);
});

test('a bake does not change the song it was given', () =>
{
    const input = song(), before = JSON.stringify(input);
    musicBake(input);
    assert.strictEqual(JSON.stringify(input), before);
});

// (overnight 10, one master: the old finish brought every song to one loudness; the master bus does not, a
// generated song sets its own level, so the instruments' volume is heard, and never past full scale)
test('the volume of the instruments is heard, and never past full scale', () =>
{
    const mid = ([l, r]) => rms(l.map((x, i) => (x + r[i])/2));
    const levels = [.5, 1, 2].map(v => { const s = song(); s.instruments.forEach(i => i.vol = v); const b = musicBake(s).samples; assert.ok(peak(b[0]) <= 1 && peak(b[1]) <= 1); return mid(b); });
    assert.ok(levels[0] < levels[1] && levels[1] < levels[2], 'louder: ' + levels.map(x => x.toFixed(3)));
});

test('a note sounds where the layout puts it', () =>
{
    const { samples: [left] } = musicBake(song({ patterns: [{ inst: 0, notes: [[8]] }], sections: [{ bars: 1, patterns: [0] }] }));
    assert.strictEqual(peak(left.slice(0, 8*STEP)), 0);
    assert.ok(peak(left.slice(8*STEP, 9*STEP)) > .1);
});

test('pan moves a sound to one side, centre is both sides alike', () =>
{
    // (no saturation: it would bend the louder side more; a hat, as the master bus makes the lows mono)
    const one = pan => musicBake(song({ instruments: [{ type: 'ahat', pan }], patterns: [{ inst: 0, notes: [[0]] }],
        sections: [{ bars: 1, patterns: [0] }], master: { drive: 0 } })).samples;
    const [cl, cr] = one(0), [ll, lr] = one(-1), [rl, rr] = one(.5);
    assert.deepStrictEqual(cl, cr);
    assert.ok(peak(ll) > .1 && peak(lr) < .03*peak(ll), 'hard left: ' + peak(lr)/peak(ll));
    assert.ok(Math.abs(peak(rr)/peak(rl) - 3) < .06, 'half right is 1.5 to .5: ' + peak(rr)/peak(rl));
});

// (overnight 11: a type with no voice now plays one of its family, validate.js songVoiceFor; an empty
// slot, type 'none', is the silent one)
test('volume 0 and an empty slot are silent, and do not stop the rest', () =>
{
    const { samples: [left] } = musicBake(song({ instruments: [{ type: 'akick', vol: 0 }, { type: 'none' }, { type: 'ahat' }],
        patterns: [{ inst: 0, notes: [[0]] }, { inst: 1, notes: [[4]] }, { inst: 2, notes: [[8]] }],
        sections: [{ bars: 1, patterns: [0, 1, 2] }] }));
    assert.strictEqual(peak(left.slice(0, 8*STEP)), 0);
    assert.ok(peak(left.slice(8*STEP)) > 0);
});

// (overnight 11, carry-over #7: an old song naming the removed glock rendered that part silent)
test('a part whose type has no voice is heard, on a voice of its family', () =>
{
    for (const type of ['glock', 'theremin', 'snare'])
    {
        const { samples: [left] } = musicBake(song({ instruments: [{ type, knobs: [.5, .5, .5] }, { type: 'none' }],
            patterns: [{ inst: 0, notes: [[0, 0, 4], [8, 2, 4]] }], sections: [{ bars: 1, patterns: [0] }] }));
        assert.ok(left.every(isFinite), type);
        assert.ok(peak(left) > .05, type + ' is heard: ' + peak(left));
        assert.ok(peak(left) <= 1, type);
    }
});

test('a song with no notes bakes to silence', () =>
{
    const { samples: [left, right] } = musicBake(song({ sections: [{ bars: 1, patterns: [] }] }));
    assert.strictEqual(left.length, 16*STEP);
    assert.ok(left.every(x => x == 0) && right.every(x => x == 0));
});

test('a note ringing past the end of the song is cut there', () =>
{
    // a pad rings for seconds; the song is one bar
    const { samples: [left] } = musicBake(song({ instruments: [{ type: 'spad' }], patterns: [{ inst: 0, notes: [[12, 0, 4]] }], sections: [{ bars: 1, patterns: [0] }] }));
    assert.strictEqual(left.length, 16*STEP);
    assert.ok(left.every(isFinite));
    assert.ok(peak(left.slice(15*STEP)) > 0);
});

test('the echo send adds repeats after the sound', () =>
{
    const one = echo => musicBake(song({ instruments: [{ type: 'asnare', echo }], patterns: [{ inst: 0, notes: [[0]] }],
        sections: [{ bars: 1, patterns: [0] }], master: { echoSteps: 4, echoFeedback: .5 } })).samples[0];
    assert.strictEqual(peak(one(0).slice(4*STEP, 5*STEP)), 0);
    assert.ok(peak(one(1).slice(4*STEP, 5*STEP)) > 0);
});

test('the sweep opens the filter over a section', () =>
{
    // a saw lead held for the whole 4 bars, the filter opening under it
    const { samples: [left] } = musicBake(song({ instruments: [{ type: 'slead', knobs: [1,0,0], sweep: 1 }],
        patterns: [{ inst: 0, bars: 4, notes: [[0, 0, 64]] }], sections: [{ bars: 4, patterns: [0], sweep: [0,1] }] }));
    assert.ok(rms(left, 56*STEP, 60*STEP) > 3*rms(left, 2*STEP, 6*STEP), 'louder once open');
});

test('the bake can be taken a slice at a time', () =>
{
    const steps = musicBakeSteps(song());
    let slices = 0, last;
    while (!(last = steps.next()).done)
        ++slices;
    assert.ok(slices > 5, slices + ' slices');
    assert.deepStrictEqual(last.value.samples, musicBake(song()).samples);
});

test('a bad song fails before any work is done', () =>
{
    assert.throws(() => musicBake({ v: 9, instruments: [{}], patterns: [{}], sections: [{}] }), /newer player/);
    assert.throws(() => musicBake(null), /not an object/);
});

test('the longest song allowed bakes', () =>
{
    // sixteenth-note hats at 240 bpm, where a bar is a second: five 60-bar sections fit
    const { samples: [left] } = musicBake({ v: 1, bpm: 240, instruments: [{ type: 'ahat' }],
        patterns: [{ inst: 0, notes: Array.from({ length: 16 }, (_, i) => [i]) }],
        sections: [{ bars: 60, patterns: [0] }], order: Array(64).fill(0) });
    assert.ok(Math.abs(left.length/44100 - 300) < 1, left.length/44100 + ' seconds');
    assert.ok(peak(left) > 0);
});

test('a chord sounds all its notes', () =>
{
    const one = notes => musicBake(song({ instruments: [{ type: 'slead', knobs: [1,0,0] }], patterns: [{ inst: 0, notes }],
        sections: [{ bars: 1, patterns: [0] }], master: { drive: 0 } })).samples[0];
    const root = one([[0, 0, 4]]), fifth = one([[0, 3, 4]]), both = one([[0, 0, 4], [0, 3, 4]]);
    // with no saturation each bake is only levelled, so the shapes add up: the chord is
    // neither of its notes alone
    const shape = s => { const p = peak(s); return s.slice(0, 4*STEP).map(x => x/p); };
    assert.notDeepStrictEqual(shape(both), shape(root));
    assert.notDeepStrictEqual(shape(both), shape(fifth));
    assert.ok(rms(both, 0, 4*STEP) > 0);
});

test('long notes piled on each other stay clean', () =>
{
    // a pad rings for seconds, and here one starts on every beat
    const { samples: [left, right] } = musicBake(song({ instruments: [{ type: 'spad', knobs: [0,1,1], vol: 2 }],
        patterns: [{ inst: 0, notes: [[0, 0, 16], [4, 2, 16], [8, 4, 16], [12, 6, 16]] }],
        sections: [{ bars: 8, patterns: [0] }] }));
    assert.ok(left.every(isFinite) && right.every(isFinite));
    assert.ok(peak(left) <= 1 && peak(left) > .1);
});

test('no slice of a bake takes long', () =>
{
    // the example song (a generated Synthwave song, over two minutes); the target on the maintainer's
    // machine is 20 ms a slice, and this bound is loose for slower machines
    const song = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../songs/example.json'), 'utf8'));
    // the best of three runs: other test files run at the same time and steal the processor
    const once = () =>
    {
        const steps = musicBakeSteps(song);
        let worst = 0;
        for (let done = 0; !done;)
        {
            const t = performance.now();
            done = steps.next().done;
            worst = Math.max(worst, performance.now() - t);
        }
        return worst;
    };
    const worst = Math.min(once(), once(), once());
    assert.ok(worst < 40, 'the longest slice took ' + worst.toFixed(1) + ' ms');
});

test('a reverb send leaves a tail after the sound; no send, no reverb', () =>
{
    const one = (reverb, reverbSize) => musicBake(song({ instruments: [{ type: 'asnare', reverb }], patterns: [{ inst: 0, notes: [[0]] }],
        sections: [{ bars: 1, patterns: [0] }], master: { reverbSize } })).samples[0];
    assert.strictEqual(peak(one(0, .5).slice(4*STEP, 8*STEP)), 0);
    assert.ok(peak(one(1, .5).slice(4*STEP, 8*STEP)) > 0);
    // with nothing sent, the room's size changes nothing
    assert.deepStrictEqual(one(0, .1), one(0, .9));
});

test('a note ringing past the end carries on at the loop point: the seam is smooth', () =>
{
    // a saw pad held through the last bar and on past the end; the song starts silent
    const { samples: [left] } = musicBake(song({ instruments: [{ type: 'spad', knobs: [0, 1, 0] }],
        patterns: [{ inst: 0, bars: 2, notes: [[24, 0, 8]] }], sections: [{ bars: 2, patterns: [0] }], master: { drive: 0 } }));
    const n = left.length, jumps = [];
    for (let i = n - STEP; i < n; ++i)
        jumps.push(Math.abs(left[i] - left[i-1]));
    const typical = jumps.reduce((a, b) => Math.max(a, b)), seam = Math.abs(left[0] - left[n-1]);
    assert.ok(typical > 0, 'the pad is sounding at the end');
    assert.ok(seam <= 1.5*typical, `the seam jumps ${seam}, the pad's own steps reach ${typical}`);
    assert.ok(peak(left.slice(0, STEP)) > 0, 'its tail is heard at the top');
});

test('the tail lands where the loop starts, not on the intro', () =>
{
    const { samples: [left], layout } = musicBake(song({ instruments: [{ type: 'spad', knobs: [0, 1, 0] }],
        patterns: [{ inst: 0, notes: [[8, 0, 8]] }],
        sections: [{ bars: 1, patterns: [] }, { bars: 1, patterns: [0] }], order: [0, 1], loop: 1 }));
    assert.strictEqual(layout.loopStart, 16*STEP);
    assert.strictEqual(peak(left.slice(0, 16*STEP)), 0, 'the intro stays silent');
    assert.ok(peak(left.slice(16*STEP, 18*STEP)) > 0, 'the tail rings at the loop point');
});

test('a tail longer than the loop wraps round it again and again', () =>
{
    // a one-bar loop (2 s) in a large room: the reverb rings for many seconds
    const { samples: [left, right] } = musicBake(song({ instruments: [{ type: 'asnare', reverb: 1 }],
        patterns: [{ inst: 0, notes: [[0]] }], sections: [{ bars: 1, patterns: [0] }], master: { reverbSize: 1, reverbDamp: 0 } }));
    assert.strictEqual(left.length, 16*STEP);
    assert.ok(left.every(isFinite) && right.every(isFinite));
    assert.ok(peak(left) <= 1);
    // the end of the bar, long after the snare, still rings with the wrapped tail
    assert.ok(rms(left, 12*STEP, 16*STEP) > .05*rms(left, 0, 4*STEP), 'the room fills the whole loop');
});

test('a mono bake is one channel of the song\'s length', () =>
{
    const { samples } = musicBake(song(), { mono: true });
    assert.strictEqual(samples.length, 1);
    assert.strictEqual(samples[0].length, 32*STEP);
    assert.ok(samples[0].every(isFinite) && peak(samples[0]) > .1 && peak(samples[0]) <= 1);
});

test('a centred song bakes the same in mono as on either side in stereo', () =>
{
    // centred, with an echo (a centred echo stays centred) but no reverb (it spreads wide)
    const centred = song({ instruments: [{ type: 'akick' }, { type: 'sbass', octave: -2, echo: .5 }] });
    const [mono] = musicBake(centred, { mono: true }).samples, [left, right] = musicBake(centred).samples;
    assert.deepStrictEqual(left, right);
    assert.deepStrictEqual(mono, left);
});

test('mono ignores pan and still reverbs', () =>
{
    const [mono] = musicBake(song({ instruments: [{ type: 'asnare', pan: -1, reverb: 1 }], patterns: [{ inst: 0, notes: [[0]] }],
        sections: [{ bars: 1, patterns: [0] }] }), { mono: true }).samples;
    assert.ok(peak(mono.slice(0, STEP)) > .1);
    assert.ok(peak(mono.slice(8*STEP)) > 0, 'the room rings on');
});

test('mono is quicker to bake than stereo', () =>
{
    const long = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../songs/example.json'), 'utf8'));
    const time = mono => { const t = performance.now(); musicBake(long, { mono }); return performance.now() - t; };
    time(false); // warm up
    const stereo = time(false), mono = time(true);
    assert.ok(mono < stereo, `mono ${mono.toFixed(0)} ms, stereo ${stereo.toFixed(0)} ms`);
});

test('tape wobble keeps the loop seamless, with the loop at the top or after an intro', () =>
{
    // a steady saw pad over the whole song, so any gap or jump at the seam shows
    for (const order of [[0], [1, 0]])
    {
        const { samples: [left], layout } = musicBake(song({ instruments: [{ type: 'spad', knobs: [0, 0, 0] }],
            patterns: [{ inst: 0, bars: 2, notes: [[0, 0, 32]] }],
            sections: [{ bars: 2, patterns: [0] }, { bars: 1, patterns: [] }], order, loop: order.length - 1,
            master: { drive: 0, wobble: 1 } }));
        const start = layout.loopStart, end = left.length;
        // the first 60 samples after the loop point are as loud as the last 60 before the end
        const head = rms(left, start, start + 60), tail = rms(left, end - 60, end);
        assert.ok(head > .5*tail, `after the seam ${head}, before it ${tail} (order ${order})`);
        // and the step across the seam is no bigger than the pad's own steps
        let own = 0;
        for (let i = end - 2000; i < end; ++i) own = Math.max(own, Math.abs(left[i] - left[i-1]));
        assert.ok(Math.abs(left[start] - left[end - 1]) <= 1.5*own, `seam ${Math.abs(left[start] - left[end - 1])}, own ${own}`);
    }
});

test('an ending bake rings out past the song, then falls silent, as loud as the loop', () =>
{
    // four bars (8 s), so the loop's fold (a 4 s tail, from the top) leaves the second half alone
    const s = song({ instruments: [{ type: 'akick' }, { type: 'sbass', octave: -2, reverb: .6 }], sections: [{ bars: 4, patterns: [0, 1] }], loop: 0 });
    const loop = musicBake(s), end = musicBake(s, { ending: true });
    const n = loop.samples[0].length;
    // the loudness is measured on the song alone; the loop's differs only by its folded ring
    assert.ok(Math.abs(end.gain/loop.gain - 1) < .01, `gain ${end.gain} against ${loop.gain}`);
    assert.ok(end.samples[0].length > n && end.samples[1].length == end.samples[0].length);
    for (let i = n/2; i < n; ++i)
        assert.ok(Math.abs(end.samples[0][i]/end.gain - loop.samples[0][i]/loop.gain) < 1e-6, 'the song itself is the same as the loop');
    assert.ok(end.samples[0].every(isFinite) && peak(end.samples[0]) <= 1);
    assert.ok(peak(end.samples[0].slice(n, n + 2000)) > 1e-3, 'the ring-out carries the last notes');
    assert.ok(peak(end.samples[0].slice(-100)) < 1e-4, 'and fades out at the end');
    // a mono ending is one channel; a preview ignores it
    assert.strictEqual(musicBake(s, { ending: true, mono: true }).samples.length, 1);
    assert.deepStrictEqual(musicBake(s, { ending: true, until: STEP*8 }).samples, musicBake(s, { until: STEP*8 }).samples);
});

// ---- choke groups (overnight 3) ----
test('a hit in a choke group cuts what still rings in it, and only that', () =>
{
    // an open hat on step 0 (it rings about half a second, longer than two steps), a closed
    // hat on step 2; drive off, so the bake is linear but for its one finishing gain
    const open = { type: 'ahat', knobs: [1, .5, .5], voiceRev: 2 }, closed = { type: 'ahat', knobs: [0, .5, .5], voiceRev: 2 };
    const hats = (a, b, steps = [[0], [2]]) => ({ v: 1, master: { drive: 0 }, instruments: [a, b],
        patterns: [{ inst: 0, notes: [steps[0]] }, { inst: 1, notes: [steps[1]] }], sections: [{ bars: 1, patterns: [0, 1] }] });
    const dry = s => { const b = musicBake(s); return b.samples[0].map(x => x/b.gain); };
    const both = dry(hats({ ...open, chokeGroup: 1 }, { ...closed, chokeGroup: 1 })), alone = dry(hats({ ...open, vol: 0 }, closed)),
        free = dry(hats(open, closed));
    const cut = 2*STEP + Math.round(.01*44100);
    // after the cut and its fade, only the closed hat is left
    for (let i = cut; i < cut + 2*STEP; ++i)
        assert.ok(Math.abs(both[i] - alone[i]) < 1e-6, 'sample ' + i + ' still rings');
    // before the closed hat, the open hat sounds whole
    assert.ok(rms(both, 0, 2*STEP) > .01);
    // without the group, the open hat rings on under the closed one
    assert.ok(rms(free.map((x, i) => x - alone[i]), cut, cut + STEP) > 1e-3);
    // hits at the same moment do not cut each other
    const together = dry(hats({ ...open, chokeGroup: 1 }, { ...closed, chokeGroup: 1 }, [[0], [0]])),
        closedAt0 = dry(hats({ ...open, vol: 0 }, closed, [[0], [0]]));
    assert.ok(rms(together.map((x, i) => x - closedAt0[i]), STEP, 2*STEP) > 1e-3, 'the open hat was cut by a hit at its own moment');
    // a repeated hit cuts its own ringing (one instrument in a group; overnight 6: the hit it is held
    // against follows a silent one, so that it too is a repeat, in a repeat's shade)
    const self = dry({ v: 1, master: { drive: 0 }, instruments: [{ ...open, chokeGroup: 2 }], patterns: [{ inst: 0, notes: [[0], [2]] }], sections: [{ bars: 1, patterns: [0] }] }),
        once = dry({ v: 1, master: { drive: 0 }, instruments: [open], patterns: [{ inst: 0, notes: [[0, 0, 1, 0], [2]] }], sections: [{ bars: 1, patterns: [0] }] });
    const g = rms(self, cut, cut + STEP)/rms(once, cut, cut + STEP);
    for (let i = cut; i < cut + STEP; ++i)
        assert.ok(Math.abs(self[i] - once[i]*g) < 1e-5, 'a repeated hit kept ringing at ' + i);
});

test('a choke group survives saving and loading, and a bad one is dropped', () =>
{
    const { songValidate } = require('./load.js').loadPlayer(['songValidate']);
    const s = { v: 1, instruments: [{ type: 'ahat', chokeGroup: 3 }, { type: 'ahat', chokeGroup: 9 }, { type: 'ahat', chokeGroup: 1.5 }], patterns: [{ inst: 0 }], sections: [{ bars: 1 }] };
    const v = songValidate(s);
    assert.deepStrictEqual(v.instruments.map(i => i.chokeGroup), [3, undefined, undefined]);
    assert.deepStrictEqual(songValidate(JSON.parse(JSON.stringify(v))), v);
});

test('choked bakes agree with a warm render cache, and a preview with its song', () =>
{
    const s = { v: 1, master: { drive: 0 }, instruments: [{ type: 'ahat', knobs: [1, .5, .5], voiceRev: 2, chokeGroup: 1 }, { type: 'ahat', knobs: [0, .5, .5], voiceRev: 2, chokeGroup: 1 }],
        patterns: [{ inst: 0, notes: [[0], [8]] }, { inst: 1, notes: [[2], [6], [10], [14]] }], sections: [{ bars: 2, patterns: [0, 1] }] };
    const renders = new Map, cold = musicBake(s), warm = (musicBake(s, { renders }), musicBake(s, { renders }));
    assert.deepStrictEqual(warm.samples, cold.samples);
    const until = 10*STEP, preview = musicBake(s, { until });
    for (let i = 0; i < until - 2*STEP; i += 97)
        assert.ok(Math.abs(preview.samples[0][i]/preview.gain - cold.samples[0][i]/cold.gain) < 1e-5, 'preview differs at ' + i);
});

// ---- dusty, the sampler's character (overnight 3) ----
test('dusty colours the mix, stays finite, and keeps a preview its song\'s beginning', () =>
{
    const { songValidate } = require('./load.js').loadPlayer(['songValidate']);
    // (an intro before the loop: a preview is held to the song's beginning before the loop point)
    const s = dusty => song({ master: { dusty }, instruments: [{ type: 'akick' }, { type: 'slead', knobs: [1, 0, .3] }], patterns: [{ inst: 0, notes: [[0], [4], [8], [12]] }, { inst: 1, notes: [[0, 4, 6], [8, 7, 8]] }],
        sections: [{ bars: 2, patterns: [0, 1] }, { bars: 2, patterns: [0, 1] }], order: [0, 1], loop: 1 });
    assert.strictEqual(songValidate(s(.6)).master.dusty, .6);
    assert.strictEqual(songValidate(s(0)).master.dusty, undefined); // (off, and not written)
    const plain = musicBake(s(0)), dusty = musicBake(s(.6));
    assert.ok(dusty.samples[0].every(isFinite) && dusty.samples[1].every(isFinite));
    assert.ok(peak(dusty.samples[0]) <= 1);
    assert.ok(rms(dusty.samples[0].map((x, i) => x - plain.samples[0][i])) > 1e-3, 'dusty changed nothing');
    const until = 20*STEP, preview = musicBake(s(.6), { until });
    for (let i = 0; i < until; i += 31)
        assert.ok(Math.abs(preview.samples[0][i]/preview.gain - dusty.samples[0][i]/dusty.gain) < 1e-5, 'preview differs at ' + i);
});

// ---- the gated reverb (overnight 3) ----
test('a gated reverb sounds after each hit and is shut after its hold', () =>
{
    const { songValidate } = require('./load.js').loadPlayer(['songValidate']);
    const s = gate => ({ v: 1, master: { drive: 0 }, instruments: [{ type: 'punchsnare', knobs: [.5, .5, .2], voiceRev: 2, gate }],
        patterns: [{ inst: 0, notes: [[4], [12]] }], sections: [{ bars: 2, patterns: [0] }, { bars: 2, patterns: [0] }], order: [0, 1], loop: 1 });
    assert.strictEqual(songValidate(s(.5)).instruments[0].gate, .5);
    assert.strictEqual(songValidate(s(0)).instruments[0].gate, undefined);
    const dry = musicBake(s(0)), wet = musicBake(s(.5)), d = dry.samples[0].map(x => x/dry.gain), w = wet.samples[0].map(x => x/wet.gain);
    const hit = 4*STEP, hold = Math.round(.32*44100), close = Math.round(.015*44100);
    // the burst: louder than the dry snare's own tail just after the hit
    assert.ok(rms(w, hit + 2000, hit + hold - 2000) > 1.5*rms(d, hit + 2000, hit + hold - 2000), 'no burst');
    // shut: after the hold and its close, until the next hit, only the dry sound
    for (let i = hit + hold + close + 10; i < 12*STEP; ++i)
        assert.ok(Math.abs(w[i] - d[i]) < 1e-6, 'the gate is open at ' + i);
    const until = 30*STEP, preview = musicBake(s(.5), { until });
    for (let i = 0; i < 32*STEP && i < until; i += 29)
        assert.ok(Math.abs(preview.samples[0][i]/preview.gain - w[i]) < 1e-5, 'preview differs at ' + i);
});

test('a quieter style\'s loudness lowers its finish by that many dB', () =>
{
    const { songValidate } = require('./load.js').loadPlayer(['songValidate']);
    const plain = musicBake(song()), quiet = musicBake(song({ master: { loudness: -6 } }));
    assert.strictEqual(songValidate(song({ master: { loudness: -20 } })).master.loudness, -12);
    assert.strictEqual(songValidate(song({ master: { loudness: 0 } })).master.loudness, undefined);
    const ratio = rms(quiet.samples[0])/rms(plain.samples[0]);
    assert.ok(Math.abs(20*Math.log10(ratio) + 6) < .05, ratio);
});

// ---- glide (overnight 3) ----
test('a gliding bass slides from the note it follows, and caches agree', () =>
{
    const { songValidate } = require('./load.js').loadPlayer(['songValidate']);
    const s = glide => ({ v: 1, master: { drive: 0 }, instruments: [{ type: 'reese', knobs: [.2, .5, .2], voiceRev: 2, octave: -1, glide }],
        patterns: [{ inst: 0, notes: [[0, 0, 4], [4, 4, 4], [8, 4, 4], [14, 0, 2]] }], sections: [{ bars: 1, patterns: [0] }, { bars: 1, patterns: [0] }], order: [0, 1], loop: 1 });
    assert.strictEqual(songValidate(s(.5)).instruments[0].glide, .5);
    assert.strictEqual(songValidate(s(0)).instruments[0].glide, undefined);
    const plain = musicBake(s(0)), slid = musicBake(s(.5)), p = plain.samples[0], g = slid.samples[0];
    // the first note has nothing to slide from: the same; the second slides: different at its start
    assert.ok(rms(p.map((x, i) => x/plain.gain - g[i]/slid.gain), 0, 3*STEP) < 1e-6, 'the first note changed');
    assert.ok(rms(p.map((x, i) => x/plain.gain - g[i]/slid.gain), 4*STEP, 5*STEP) > 1e-3, 'no slide');
    // the third note (the same pitch as the second) does not slide; the fourth, after a rest, does not
    const renders = new Map, cold = musicBake(s(.5)), warm = (musicBake(s(.5), { renders }), musicBake(s(.5), { renders }));
    assert.deepStrictEqual(warm.samples, cold.samples);
    const until = 20*STEP, preview = musicBake(s(.5), { until });
    for (let i = 0; i < 16*STEP; i += 37)
        assert.ok(Math.abs(preview.samples[0][i]/preview.gain - g[i]/slid.gain) < 1e-5, 'preview differs at ' + i);
});

// (overnight 12: STEP DAMPING looked for a note's next strike a second away by walking every later note of its
// instrument up to the next chord change: with no chord change, and no note a second away, each note walked to the
// song's end, n² over a mallet part. Counted, not timed: how often a note's pitch is read in a bake, a mallet part
// (vibes, step damped) against the same part on bells (no step damping), on a song of 1024 notes, one chord, every
// step a stack of minor thirds so that no note is ever damped)
test('step damping reads each mallet note a few times, not once per later note (no n² on a hostile song)', () =>
{
    const { songValidate, songLayout } = require('./load.js').loadPlayer(['songValidate', 'songLayout']);
    const reads = type =>
    {
        const notes = [];
        for (let s = 0; s < 16; ++s)
            for (let j = 0; j < 4; ++j)
                notes.push([s, -24 + 3*j, 1]);
        const v = songValidate({ v: 1, bpm: 240, scale: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], instruments: [{ type, knobs: [.5, 0, 0] }],
            patterns: [{ inst: 0, bars: 1, notes }], sections: [{ bars: 16, chords: [0], patterns: [[0, 0, 16]] }] });
        const layout = songLayout(v);
        let n = 0;
        for (const note of layout.notes)
        {
            let p = note.pitch;
            Object.defineProperty(note, 'pitch', { get: () => (++n, p), set: x => p = x });
        }
        musicBake(v, { ending: true, laid: { song: v, layout } });
        return { notes: layout.notes.length, reads: n };
    };
    const bell = reads('bell'), vibes = reads('vibes');
    assert.equal(vibes.notes, 1024);
    assert.ok(vibes.reads <= 4*bell.reads, `vibes read a note's pitch ${vibes.reads} times, bells ${bell.reads}, over ${vibes.notes} notes`);
});
