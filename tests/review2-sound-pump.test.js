'use strict';
// Which kicks a part goes down under (src/player/bake.js musicKicks) and how (effects.js effectSidechainSteps): every kick voice, a person's own sound in
// the kick's place, none where no kick is there to hear, less where its volume curve has it lower; and never a jump
const test = require('node:test'), assert = require('assert'), { loadAll, seeded } = require('./load.js');
const g = loadAll(['musicBake', 'musicRate', 'instrumentTypes', 'effectSidechainSteps', 'generate', 'setOwn', 'repin', 'songValidate', 'songLayout', 'musicRegisterOwn', 'studioPumps', 'studioLibrary']), R = g.musicRate, beat = R/2;

// a held tone at 120 bpm, two bars of it and the kick under it at these steps of each bar; how far the tone is down, in share of its level, at a place in beats
const song = (steps, kick = {}, tone = {}, section = {}) => ({ v: 1, bpm: 120, seed: 1, master: { drive: 0 }, instruments: [{ type: 'akick', ...kick }, { type: 'sub', knobs: [0, 0, .5], pump: .8, pumpMode: 'kick', ...tone }],
    patterns: [{ inst: 0, notes: steps.map(s => [s]) }, { inst: 1, bars: 2, notes: [[0, 7, 32, 1]] }], sections: [{ bars: 2, patterns: [[0, 0, 2], 1], ...section }], order: [0] });
const bake = (s, o) => g.musicBake(s, { silence: [0], premaster: true, mono: true, ending: true, ...o }).samples[0];
const flat = bake(song([], {}, { pump: 0 })), rms = (x, a, n) => { let s = 0; for (let i = a; i < a + n; ++i) s += x[i]*x[i]; return Math.sqrt(s/n); };
const down = (x, at) => 1 - rms(x, Math.round(at*beat), 400)/rms(flat, Math.round(at*beat), 400);
const near = (a, b, by, who) => assert(Math.abs(a - b) <= by, `${who}: ${a.toFixed(3)}, not ${b}`);

test('every kick voice is a kick to duck under, where it plays and nowhere else', () =>
{
    const kicks = Object.keys(g.instrumentTypes).filter(t => /kick/.test(t)); assert(kicks.length >= 4);
    for (const type of kicks)
        for (const pumpBack of [0, .8])
        {
            const x = bake(song([6, 10], { type }, { pumpBack })); // (beats 1.5 and 2.5)
            for (const at of [1.5, 2.5, 5.5, 6.5]) near(down(x, at), .8, .06, `${type}, beat ${at}`);
            for (const at of [0, 1, 4, 5]) near(down(x, at), 0, .01, `${type}, beat ${at}`);
        }
});
test('where a part follows the kick and there is none to hear it stays up; a kick that is only muted still pumps', () =>
{
    for (const [who, x] of [['no kick', song([])], ['another drum', song([0, 4], { type: 'clap' })], ['volume 0', song([0, 4, 8, 12], { vol: 0 })]])
    {
        const y = bake(x);
        for (const at of [0, .02, 1, 2, 3, 4]) near(down(y, at), 0, .001, `${who}, beat ${at}`);
    }
    assert.deepEqual(bake(song([0, 8]), { silence: [0] }).slice(R), bake(song([0, 8], { type: 'akick' }), { silence: [0] }).slice(R));
    near(down(bake(song([0, 8])), 2), .8, .06, 'muted');
});
test('a kick whose volume curve has it at 0 pumps nothing, one turned down pumps less, and one back up pumps whole', () =>
{
    for (const pumpBack of [0, .8])
    {
        // (the curve: whole, half from the second bar on, nothing from its third beat)
        const x = bake(song([0, 4, 8, 12], {}, { pumpBack }, { auto: [{ inst: 0, param: 'vol', points: [[0, 1], [1, 1], [1, .5], [1.5, .5], [1.5, 0], [1.75, 0], [1.75, 1], [2, 1]] }] }));
        for (const [at, want] of [[2, .8], [3, .8], [4, .4], [5, .4], [6, 0], [7, .8]]) near(down(x, at), want, .05, `back ${pumpBack}, beat ${at}`);
    }
    // (louder than it was made is no deeper than the part goes)
    near(down(bake(song([0, 8], {}, {}, { auto: [{ inst: 0, param: 'vol', points: [[0, 2], [2, 2]] }] })), 2), .8, .05, 'turned up');
    // (a kick a few ms before the section it opens is that section's own)
    const two = song([0, 4, 8, 12], { lag: -4 }); two.sections = [{ bars: 1, patterns: [0, [1, 0, 1]], auto: [{ inst: 0, param: 'vol', points: [[0, 1], [.75, 1], [.75, 0], [1, 0]] }] }, { bars: 1, patterns: [0, [1, 0, 1]] }], two.order = [0, 1];
    const plain = JSON.parse(JSON.stringify(two)); plain.instruments[1].pump = 0;
    const a = bake(two), b = bake(plain), part = at => 1 - rms(a, Math.round(at*beat), 400)/rms(b, Math.round(at*beat), 400);
    near(part(3), 0, .01, 'silent for the last beat'); near(part(4), .8, .08, 'and there on the one');
});
test('the room too goes by the kick as it is heard', () =>
{
    const wet = (o, kick, auto) => { const s = song([0, 4, 8, 12], kick, { reverb: .8, pump: 0 }, auto ? { auto } : {}); s.master = { drive: 0, mixRev: 4, reverbSize: .5, ...o }; return bake(s); };
    const still = wet({}), same = x => x.every((v, i) => v == still[i]), off = [{ inst: 0, param: 'vol', points: [[0, 0], [2, 0]] }];
    assert(!same(wet({ roomPump: .6 })), 'it pumps'); assert(same(wet({ roomPump: .6 }, { vol: 0 })), 'volume 0'); assert(same(wet({ roomPump: .6 }, {}, off)), 'its curve at 0');
});
test('the kept tracks know the kick: a change to how it is heard is heard in what follows it', () =>
{
    const stems = new Map, auto = v => ({ auto: [{ inst: 0, param: 'vol', points: [[0, v], [2, v]] }] });
    for (const s of [song([0, 8]), song([0, 8], {}, {}, auto(.5)), song([0, 8], {}, {}, auto(0)), song([0, 8], { vol: 0 }), song([0, 8], { type: 'clap' }), song([0, 8], { type: 'ownhit', kick: true }), song([0, 8])])
        assert.deepEqual(bake(s, { stems }), bake(s));
});
test('a person\'s own sound in the kick\'s place is the kick', () =>
{
    const zone = { root: 0, cents: 0, lo: -72, hi: 84, layers: [{ gain: 1, data: Int16Array.from({ length: 4000 }, (_, i) => 20000*Math.sin(i/20)*Math.exp(-i/900)) }] };
    g.musicRegisterOwn({ id: 'user:0badcafe', rev: 1, hash: '0badcafe', decoderRev: 1, sampleRate: R, velMap: [0, 0, 0, 0], zones: [zone], pitch: null, bytes: 8000 });
    for (const style of ['house', 'jazzhop'])
    {
        const made = g.generate(style, { pump: 1 }, seeded(5)), mine = g.setOwn(made, 0, { pack: 'user:0badcafe' }), other = g.setOwn(made, 1, { pack: 'user:0badcafe' });
        assert(mine.instruments[0].type == 'ownhit' && g.songValidate(mine).instruments[0].kick, style); assert(!g.songValidate(other).instruments[1].kick, style + ': a snare is none');
        const o = { silence: made.instruments.map((_, i) => i).filter(i => i != 10), premaster: true, mono: true, ending: true };
        assert.deepEqual(bake(mine, o), bake(made, o), style + ': the pad goes down as it did');
    }
});
for (const style of ['lofi', 'jazzhop'])
    test(`${style}: with Pump on, the pad goes down where the kick is`, () =>
    {
        for (let seed = 1; seed <= 4; ++seed)
        {
            const s = g.songValidate(g.generate(style, { pump: 1 }, seeded(7919*seed))), l = g.songLayout(s), only = { silence: s.instruments.map((_, i) => i).filter(i => i != 10), premaster: true, mono: true, ending: true };
            const x = s.instruments[10]; x.reverb = x.echo = 0, delete x.chorus;
            const a = bake(s, only); x.pump = 0; const b = bake(s, only), left = at => rms(a, at, 200)/rms(b, at, 200), pads = l.notes.filter(n => n.inst == 10);
            const kicks = l.notes.filter(n => n.inst == 0 && pads.some(p => p.time + 9000 < n.time && p.time + p.length > n.time + 9000)).map(n => n.time); assert(kicks.length > 8);
            for (const t of kicks) assert(left(t + 20) < .35, `${style} ${seed}: ${left(t + 20).toFixed(2)} of its level on the kick at ${(t/l.beatSamples).toFixed(2)}`);
        }
    });
test('no jump, however close two kicks are: the second dip starts from where the first had got to', () =>
{
    for (const back of [undefined, .8])
        for (const levels of [undefined, [1, .5, 1], [1, .2, .6]])
            for (const ms of [3, 20, 60, 120, 199, 201, 400])
            {
                const x = new Float32Array(R).fill(1), t = [5000, 5000 + Math.round(ms*R/1000), 5000 + Math.round(2.2*ms*R/1000)]; let most = 0;
                for (const s of g.effectSidechainSteps(x, t, .5, beat, back, levels)); for (let i = 1; i < R; ++i) most = Math.max(most, Math.abs(x[i] - x[i - 1]));
                assert(most < .5/132*1.1, `${ms} ms apart, back ${back}, levels ${levels}: a step of ${most.toFixed(4)}`); near(x[5000], .5, .001, 'the first'); levels || near(x[t[1]], .5, .001, 'the second');
            }
});
