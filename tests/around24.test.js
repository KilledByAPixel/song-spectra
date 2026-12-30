'use strict';
// Overnight 24: a song played once through goes round its loop while it plays (playback.js music.around), on a stand-in for Web Audio with a clock of its own
const test = require('node:test'), assert = require('assert'), fs = require('fs'), path = require('path'), { playerFiles } = require('./load.js');
const source = [...playerFiles, 'playback'].map(f => fs.readFileSync(path.join(__dirname, '../src/player', f + '.js'), 'utf8')).join('\n');
const { musicLoad, musicRate } = new Function(source + '\nreturn { musicLoad, musicRate };')();
// four sections of one bar at 120: 2 s each; the loop is the middle two
const section = k => ({ name: 'abcd'[k], bars: 1, patterns: [k % 2] });
const song = { v: 1, bpm: 120, instruments: [{ type: 'akick' }, { type: 'sub' }], patterns: [{ inst: 0, notes: [[0], [4], [8]] }, { inst: 1, notes: [[0, 0, 14]] }], sections: [0, 1, 2, 3].map(section), order: [0, 1, 2, 3], loop: 1, loopEnd: 3 };
function stage()
{
    const param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }), node = x => ({ connect() {}, disconnect() {}, ...x }), sources = [];
    const context = { state: 'running', currentTime: 1, destination: {}, resume: () => Promise.resolve(), createGain: () => node({ gain: param() }),
        createBuffer: (n, length) => { const rows = Array.from({ length: n }, () => new Float32Array(length)); return { numberOfChannels: n, length, getChannelData: c => rows[c] }; },
        createBufferSource: () => { const s = node({ start(when, offset) { Object.assign(s, { when, offset }); }, stop(at) { s.stopped = at; } }); sources.push(s); return s; } };
    const music = musicLoad(song, { manual: true, ending: true, context }); while (!music.bakeStep(50));
    return { context, music, sources };
}
const near = (a, b, what) => assert(Math.abs(a - b) < .06, `${what}: ${a}, wanted ${b}`);

test('round the loop, off again, and on to the end', () =>
{
    const { context, music, sources } = stage(), beat = 1; // (a beat is half a second)
    music.around = [4*beat, 12*beat]; assert.deepEqual(music.around.map(Math.round), [4, 12]);
    music.play(0); let s = sources.at(-1);
    assert(s.loop); near(s.loopStart, 2, 'from'), near(s.loopEnd, 6, 'to');
    const t0 = context.currentTime;
    for (const [t, at] of [[1, 1], [5.5, 5.5], [6.5, 2.5], [10.5, 2.5], [21, 5]]) context.currentTime = t0 + t, near(music.time, at, 'after ' + t);
    assert(music.playing && !music.ended);
    // (off: from the same place, to the end and past it)
    music.around = null; s = sources.at(-1); assert(!s.loop); near(music.timeAt(context.currentTime + .1), 5.1, 'the place kept');
    context.currentTime += 2; near(music.time, 7, 'on past the loop'); context.currentTime += 60; assert(music.ended);
});
test('a play past the loop\'s end goes on to the song\'s, one started again in it goes round', () =>
{
    const { context, music, sources } = stage(); music.around = [4, 12]; music.play(13); assert(!sources.at(-1).loop); near(music.time, 6.5, 'where it was asked'); context.currentTime += 60; assert(music.ended);
    music.play(11); assert(sources.at(-1).loop); context.currentTime += 1; near(music.time, 2.5, 'round');
});
test('the loop moved while it plays: heard from the same place, or on to the end if that is past it', () =>
{
    const { context, music, sources } = stage(); music.around = [4, 12]; music.play(4); context.currentTime += 5; near(music.time, 3, 'round once'); const count = sources.length;
    music.around = [0, 8]; assert.equal(sources.length, count + 1), near(music.timeAt(context.currentTime + .1), 3.1, 'the place kept'); context.currentTime += 1.5; near(music.time, .5, 'round the new one');
    music.around = [0, 8]; assert.equal(sources.length, count + 1, 'the same one again changes nothing');
    music.play(10), near(music.time, 5, 'past it'); context.currentTime += 1; near(music.time, 6, 'on');
});
test('the seam is in step: what comes before the loop\'s end is what comes before its start; the song\'s own samples stay', () =>
{
    const { music, sources } = stage(), own = music.samples.map(x => x.slice()); music.around = [4, 12]; music.play(0);
    const b = sources.at(-1).buffer, from = Math.round(2*musicRate), to = Math.round(6*musicRate);
    for (let c = 0; c < b.numberOfChannels; ++c) { const d = b.getChannelData(c); assert(Math.abs(d[to - 1] - d[from - 1]) < 1e-6); assert.equal(d[to], own[c][to]); assert.equal(d[to - Math.round(.05*musicRate)], own[c][to - Math.round(.05*musicRate)]); }
    assert.deepEqual(music.samples, own);
});
