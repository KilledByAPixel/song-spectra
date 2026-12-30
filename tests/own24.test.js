'use strict';
// Overnight 24: a person's own sounds: read from a recording, a MOD or an XM (src/modules.js), tuned and looped (src/own.js), and played as an instrument
const test = require('node:test'), assert = require('assert'), fs = require('fs'), path = require('path'), { loadAll, seeded } = require('./load.js'), { moduleSounds } = require('../src/modules.js');
const names = ['musicRate', 'songValidate', 'songLayout', 'musicClone', 'instrumentInfo', 'instrumentRender', 'musicRenderContext', 'musicRegisterOwn', 'musicPackRegistry', 'samplerHash', 'samplerKernelTable', 'generate', 'reroll', 'mutate', 'setOwn', 'setFilter', 'musicStyles', 'musicBake'], g = loadAll(names);
const own = new Function(...names, fs.readFileSync(path.join(__dirname, '../src/own.js'), 'utf8').replace("'use strict';", '') + '\nreturn { ownPitch, ownRecording, ownPack, ownCanLoop, ownHasLoop };')(...names.map(n => g[n]));
const rate = 44100, tone = (hz, seconds, f, at = rate) => Int16Array.from({ length: Math.round(seconds*at) }, (_, i) => 20000*f(i/at*hz % 1, i/at)), sine = p => Math.sin(2*Math.PI*p), saw = p => 1 - 2*p, near = (a, b, by, what) => assert(a !== null && Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`);
const recording = (data, at = rate) => ({ name: 'x', zones: [{ data, rate: at, root: 3, lo: -72, hi: 84, volume: 1, loop: null }] });
const play = (pack, pitch, seconds, knobs = [0, .3, 0, .5], type = 'own') => { g.musicRegisterOwn(pack); return g.instrumentRender({ type, knobs, voiceRev: 2, pack: pack.id }, pitch, seconds, 2, g.musicRenderContext()); };
const heard = x => own.ownPitch(Int16Array.from(x, v => v*20000), g.musicRate), level = (x, a, b) => Math.sqrt(x.slice(Math.round(a*g.musicRate), Math.round(b*g.musicRate)).reduce((s, v) => s + v*v, 0)/((b - a)*g.musicRate));

test('the pitch of a recording is heard; noise and a drum have none', () =>
{
    for (const [hz, f] of [[55, saw], [110, saw], [220, sine], [440, p => saw(p)*.6 + sine(p*2)*.3], [987.77, sine]])
        near(own.ownPitch(tone(hz, .8, (p, t) => f(p)*Math.exp(-t*2)), rate), 12*Math.log2(hz/220), .06, hz + ' Hz');
    const rng = seeded(1);
    assert.equal(own.ownPitch(tone(1, .6, () => rng()*2 - 1), rate), null);
    assert.equal(own.ownPitch(tone(1, .3, (p, t) => (rng()*2 - 1)*Math.exp(-t*30)), rate), null);
});
test('a voice: sung low and high, trembling, sliding and breathy, its note is heard', () =>
{
    for (const [hz, tremble, slide, breath] of [[110, .4, .3, .08], [110, .6, .3, .08], [165, .4, .3, .08], [220, .2, .8, .3], [330, .2, .8, .3]])
    {
        const rng = seeded(3); let at = 0;
        const voice = Int16Array.from({ length: 1.5*rate }, (_, i) =>
        {
            const t = i/rate, f0 = hz*2**((tremble*Math.sin(2*Math.PI*5.2*t)*Math.min(1, t*2) + slide*(t - .75))/12), bump = (f, c, w) => Math.exp(-(((f - c)/w)**2)); let y = 0; at += f0/rate;
            for (let k = 1; k < 16; ++k) y += (bump(f0*k, 750, 220) + .6*bump(f0*k, 1200, 260) + .2*bump(f0*k, 2600, 400) + .06)/k**.4*sine(at*k);
            return 9000*(y + breath*(rng()*2 - 1))*Math.min(1, t*9, (1.5 - t)*9);
        });
        near(own.ownPitch(voice, rate), 12*Math.log2(hz/220), .3, `${hz} Hz, trembling ${tremble}, sliding ${slide}`);
    }
});
test('a recording plays in tune over three octaves, from any rate', () =>
{
    for (const [hz, at] of [[196, 44100], [523.25, 48000], [130.81, 22050]])
    {
        const pack = own.ownPack(recording(tone(hz, 1.2, (p, t) => saw(p)*Math.exp(-t), at), at));
        for (const pitch of [-12, 0, 7, 12, 24]) near(heard(play(pack, pitch, .5)), pitch, .08, `${hz} Hz at ${at}, key ${pitch}`);
    }
});
test('a decoded recording: one channel, from where it begins; two that cancel out, the left', () =>
{
    const x = Float32Array.from({ length: 44100 }, (_, i) => i < 11025 ? 0 : .1*Math.sin(i*2*Math.PI*220/44100)), s = own.ownRecording([x, x.map(v => -v)], 44100, 'a.wav'), z = s.zones[0];
    near(z.data.length, 33075 + 88, 5, 'its silence cut'); near(z.data.reduce((a, v) => Math.max(a, Math.abs(v)), 0), 32000, 40, 'as loud as it can be'); near(own.ownPack(s).pitch, 0, .06, 'its pitch');
    assert.throws(() => own.ownRecording([new Float32Array(9999)], 44100, ''), /no sound/); assert.equal(own.ownRecording([new Float32Array(44100*30).fill(.5)], 44100, '').zones[0].data.length, 44100*20);
});
test('held: without a loop it ends by itself, with one it goes on, level, and stops after the note', () =>
{
    const sound = recording(tone(220, .7, (p, t) => saw(p)*.8)); assert(own.ownCanLoop(sound) && !own.ownHasLoop(sound));
    assert(play(own.ownPack(sound), 0, 3).length <= .72*g.musicRate);
    const long = play(own.ownPack(sound, { loop: true }), 0, 3, [0, 0, 0, .5]);
    near(long.length/g.musicRate, 3.03, .02, 'its length'); near(heard(long.slice(2*g.musicRate)), 0, .08, 'in the loop');
    const l = [.3, .9, 1.5, 2.1, 2.7].map(t => 20*Math.log10(level(long, t, t + .2))); assert(Math.max(...l) - Math.min(...l) < 1.5, l.join());
    let jump = 0; for (let i = 1; i < long.length - 300; ++i) jump = Math.max(jump, Math.abs(long[i] - long[i - 1])); assert(jump < 1.7*1.25, 'no click: ' + jump);
    assert(!own.ownCanLoop(recording(tone(220, .1, saw))));
});
test('its knobs: start, ring, soft and tuning; a drum plays as it is, on its own key', () =>
{
    const pack = own.ownPack(recording(tone(220, 2, (p, t) => (t < .5 ? .1 : 1)*sine(p))));
    assert(level(play(pack, 0, .5, [.6, 0, 0, .5]), 0, .3) > 5*level(play(pack, 0, .5, [0, 0, 0, .5]), 0, .3));
    near(play(pack, 0, .5, [0, 1, 0, .5]).length/g.musicRate, 2, .01, 'rings on'); near(play(pack, 0, .5, [0, 0, 0, .5]).length/g.musicRate, .53, .01, 'does not');
    near(heard(play(pack, 0, 1.5, [.6, 0, 0, .5 + 7/48])), 7, .08, 'tuned up a fifth');
    assert(level(play(pack, 0, .5, [.6, 0, 1, .5]), 0, .1) < .4*level(play(pack, 0, .5, [.6, 0, 0, .5]), 0, .1));
    const hit = tone(150, .4, (p, t) => sine(p)*Math.exp(-t*8)), drum = own.ownPack(recording(hit), { drum: true }), out = play(drum, 0, 0, [0, 1, 0, .5], 'ownhit');
    near(out.length/g.musicRate, .4, .01, 'the whole hit'); near(play(drum, 0, 0, [0, .3, 0, .5], 'ownhit').length/g.musicRate, .21, .01, 'cut shorter'); near(heard(out), 12*Math.log2(150/220), .15, 'as recorded');
});

// a MOD with one 32-sample wave, looped from its first sample, as chip sounds are
function mod({ wave = Array.from({ length: 32 }, (_, i) => i < 16 ? 90 : -90), loop = [0, 32], cut = 0 } = {})
{
    const b = new Uint8Array(1084 + 1024 + wave.length), word = (at, v) => (b[at] = v >> 8, b[at + 1] = v & 255);
    b.set([...'chip'].map(c => c.charCodeAt(0)), 20), word(42, wave.length/2), b[45] = 64, word(46, loop[0]/2), word(48, loop[1]/2), b[950] = 1, b.set([...'M.K.'].map(c => c.charCodeAt(0)), 1080), b.set(wave.map(v => v & 255), 2108);
    return cut ? b.slice(0, b.length - cut) : b;
}
// an XM: one instrument of two recordings (16 bits, there and back; 8 bits, forward), the second from key 60 up
function xm()
{
    const out = [], u8 = v => out.push(v & 255), u16 = v => (u8(v), u8(v >> 8)), u32 = v => (u16(v), u16(v >> 16)), text = (t, n) => { for (let i = 0; i < n; ++i) u8(i < t.length ? t.charCodeAt(i) : 0); };
    text('Extended Module: ', 17), text('TEST', 20), u8(26), text('a test', 20), u16(0x104), u32(276), u16(1), u16(0), u16(2), u16(1), u16(1), u16(1), u16(6), u16(125); for (let i = 0; i < 256; ++i) u8(0);
    u32(9), u8(0), u16(64), u16(0);
    u32(263), text('two of them', 22), u8(0), u16(2), u32(40); for (let i = 0; i < 96; ++i) u8(i < 60 ? 0 : 1); while (out.length < 336 + 9 + 263) u8(0);
    // (8363 Hz at middle C: a wave of 64 is 130.67 Hz, near C; the first a triangle of 32 there and 32 back)
    const a = Array.from({ length: 600 }, (_, i) => Math.round(24000*(1 - Math.abs((i % 64)/16 - 2)))), c = Array.from({ length: 640 }, (_, i) => (i % 32 < 16 ? 80 : -80));
    u32(1200), u32(2*512), u32(2*32), u8(64), u8(0), u8(16 | 2), u8(128), u8(12), u8(0), text('low', 22); // (its wave is an octave under the other's: told by its relative note)
    u32(640), u32(320), u32(320), u8(32), u8(0), u8(1), u8(128), u8(0), u8(0), text('high', 22);
    let last = 0; for (const v of a) u16(v - last), last = v;
    last = 0; for (const v of c) u8(v - last), last = v;
    return Uint8Array.from(out);
}
test('a long recording, begun late: still heard; a very long loop there and back: laid out', () =>
{
    const pack = own.ownPack(recording(tone(220, 20, sine)));
    for (const pitch of [0, -12]) for (const start of [.5, 1]) assert(level(play(pack, pitch, 1, [start, 0, 0, .5]), .1, .9) > .3, start + ' at ' + pitch);
    const long = recording(tone(220, 4, sine)); long.zones[0].loop = { from: 100, to: 170000, back: true };
    assert.equal(own.ownPack(long, { loop: true }).zones[0].layers[0].loopEnd - own.ownPack(long, { loop: true }).zones[0].layers[0].loopStart, 2*169900);
});
test('a MOD: a chip wave of 32 samples plays in tune and for as long as it is held', () =>
{
    const { sounds } = moduleSounds(mod()); assert.equal(sounds.length, 1); assert.equal(sounds[0].name, 'chip'); assert.deepEqual(sounds[0].zones[0].loop, { from: 0, to: 32, back: false });
    const pack = own.ownPack(sounds[0], { loop: true });
    for (const pitch of [-12, 0, 12]) { const x = play(pack, pitch, 1); near(x.length/g.musicRate, 1.16, .02, 'held'); near(heard(x.slice(9000)), pitch, .08, 'key ' + pitch); }
    assert.equal(moduleSounds(mod({ loop: [0, 2] })).sounds[0].zones[0].loop, null); // (a loop of one word: none)
});
test('an XM: 16 and 8 bits, there and back, a recording for each stretch of keys', () =>
{
    const { title, sounds: [s] } = moduleSounds(xm()); assert.equal(title, 'TEST'); assert.equal(s.name, 'two of them'); assert.equal(s.zones.length, 2);
    assert.deepEqual(s.zones.map(z => [z.lo, z.hi, z.data.length, z.volume]), [[-45, 14, 600, 1], [15, 50, 640, .5]]); assert.deepEqual(s.zones.map(z => z.loop.back), [true, false]);
    near(s.zones[0].rate, 16726, 1, 'the rate it was made at, by its relative note'); near(s.zones[1].rate, 8363, 1, 'and the other\'s');
    assert.equal(s.zones[0].data[33], Math.round(24000*(1 - Math.abs(33/16 - 2)))); assert.equal(s.zones[1].data[16], -80*256);
    const pack = own.ownPack(s, { loop: true }), x = play(pack, 0, 1), laid = pack.zones[0].layers[0].data; let step = 0; for (let i = 1; i < laid.length; ++i) step = Math.max(step, Math.abs(laid[i] - laid[i - 1])); assert(step <= 1500, 'there and back, no jump where it turns: ' + step); near(x.length/g.musicRate, 1.16, .02, 'held');
    for (const pitch of [-9, 0]) near(heard(play(pack, pitch, 1).slice(12000)), pitch, .1, 'key ' + pitch);
});
test('files cut short or scrambled are refused with a word, or read as far as they go: never a crash, never slow', () =>
{
    let read, refused;
    const { ms } = require('./clock.js').bestTime(60e3, () =>
    {
        const rng = seeded(5); read = refused = 0;
        for (const whole of [mod(), xm()])
            for (let n = 0; n < 250; ++n)
            {
                const b = whole.slice(0, n % 3 ? whole.length : Math.floor(rng()*whole.length));
                for (let k = n % 3 ? 1 + Math.floor(rng()*12) : 0; k--;) b[Math.floor(rng()*(rng() < .6 ? Math.min(700, b.length) : b.length))] = rng()*256;
                try { const m = moduleSounds(b); ++read; for (const s of m ? m.sounds.slice(0, 3) : []) try { play(own.ownPack(s, { loop: !!(n & 1) }), 0, .05); } catch (e) { assert.match(e.message, /no sound in it/); } }
                catch (e) { assert.match(e.message, /^(mod|xm): /, e.stack), ++refused; }
            }
    });
    assert(read > 50 && refused > 20, `${read} ${refused}`); assert(ms < 60e3, ms.toFixed(0) + ' ms');
    assert.equal(moduleSounds(new Uint8Array(3000)), null); assert.throws(() => own.ownPack(recording(new Int16Array(5000))), /no sound/);
});
test('on a part: the same notes, kept through every change, taken off without a trace; only where the sound is', () =>
{
    const song = g.generate('house', {}, seeded(247001)), pack = own.ownPack(recording(tone(262, .9, (p, t) => saw(p)*Math.exp(-t*3)))), hit = own.ownPack(recording(tone(90, .3, (p, t) => sine(p)*Math.exp(-t*12))), { drum: true });
    assert.throws(() => g.setOwn(song, 6, { pack: 'user:00000000' }), /not here/);
    g.musicRegisterOwn(pack), g.musicRegisterOwn(hit);
    let next = g.setOwn(g.setOwn(song, 6, { pack: pack.id, trim: 2 }), 1, { pack: hit.id });
    const sure = (s, what) => { const v = g.songValidate(s); assert.deepEqual([v.instruments[6].type, v.instruments[6].pack, v.instruments[6].trim, v.instruments[1].type, v.instruments[1].pack], ['own', pack.id, 2, 'ownhit', hit.id], what); return v; };
    const v = sure(next, 'set'); assert.deepEqual(g.songLayout(v).notes.map(n => [n.inst, n.time, n.inst == 1 || n.pitch]), g.songLayout(g.songValidate(song)).notes.map(n => [n.inst, n.time, n.inst == 1 || n.pitch]));
    assert(g.songLayout(v).notes.filter(n => n.inst == 1).every(n => n.pitch == 0)); // (a drum: as recorded)
    assert(v.instruments[6].cutoff > .9 && !v.instruments[6].grit);
    sure(g.reroll(next, 'chords', seeded(3)), 'new chords'), sure(g.mutate(next, seeded(4)), 'mutate'), sure(g.setFilter(next, 6, { offset: -.5 }), 'filter');
    next = g.setOwn(next, 6, { knobs: [.2, .4, .1, .6] }); assert.deepEqual(sure(next, 'knobs').instruments[6].knobs, [.2, .4, .1, .6]);
    const back = g.setOwn(g.setOwn(next, 6, null), 1, null); assert.deepEqual(back.instruments, song.instruments); assert.deepEqual(back.sections, song.sections);
    // (elsewhere: a tab without the sound)
    const other = loadAll(['songValidate', 'reroll', 'generate']); assert.equal(other.songValidate(next).instruments[6].pack, undefined); assert.notEqual(other.reroll(next, 'drums', seeded(1)).instruments[6].type, 'own');
});
