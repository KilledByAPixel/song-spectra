'use strict';

///////////////////////////////////////////////////////////////////////////////
// piano-bench.js - a keyboard for comparing piano methods by ear (piano-bench.html)
//
// Every method makes one note's sound; one shared voice engine plays them (key down, key up
// with a damper fade, a pedal, optional reverb), so switching methods changes only the
// sound. With "match loudness" on, each method is scaled so a C4 at velocity .6 has the same
// RMS over its first second: louder is not mistaken for better.
//
// METHODS (add one: an entry in `methods`, with a prepare(), and a note(midi, vel) that
// resolves to { buffer, gain, rate })
//   synthesis   the player's own piano voices (player.js): additive (the original, and the
//               Pass 3 revision) and the string model; rendered per note at 44.1 kHz
//   packs       the CC0 samples as the player ships them (tools/build-piano-pack.js): mono,
//               24 kHz, PCM16 or 4-bit IMA-ADPCM, trimmed tails, rendered by sampler.js
//   raw         the same CC0 recordings as recorded: the original WAV files, 44.1 kHz
//               stereo, full length, played from the nearest sampled key (playback rate)
//
// Needs: player.js, and for packs and raw samples a local static server (node tools/serve.js)
// with the cache built (tools/fetch-piano-sources.js, tools/build-piano-pack.js,
// tools/piano-bench-sources.js).
///////////////////////////////////////////////////////////////////////////////

const $ = id => document.getElementById(id);
const ctx = new AudioContext;
const master = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain(), convolver = ctx.createConvolver();
master.gain.value = .8;
dry.connect(master);
convolver.connect(wet).connect(master);
master.connect(ctx.destination);
wet.gain.value = 0;

// a plain room: two seconds of decaying, darkening stereo noise (deterministic)
{
    const n = Math.round(2.2*ctx.sampleRate), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    let seed = 7;
    for (let c = 0; c < 2; ++c)
    {
        const d = ir.getChannelData(c);
        let lo = 0;
        for (let i = 0; i < n; ++i)
        {
            seed = Math.imul(seed, 1103515245) + 12345 | 0;
            const t = i/ctx.sampleRate;
            lo += (.5 - .4*Math.min(1, t/1.5))*(((seed >>> 8)/8388608 - 1) - lo);
            d[i] = lo*Math.exp(-3*t)*.5;
        }
    }
    convolver.buffer = ir;
}

const knobs = () => [+$('k0').value, +$('k1').value, +$('k2').value];
const toBuffer = samples => { const b = ctx.createBuffer(1, samples.length || 1, musicRate); b.getChannelData(0).set(samples); return b; };

// ---- the methods ----
const fetchBytes = url => fetch(url).then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status + ' ' + url)));
const renderMethod = (id, name, about, render) => ({ id, name, about, synth: true, prepare: async () => {},
    key: (midi, vel) => `${midi}|${musicVelBucket(vel)}|${knobs()}`,
    note: async (midi, vel) => ({ buffer: toBuffer(render(midi - 57, vel)), gain: vel }) });

function packMethod(id, name, file, about)
{
    let pack;
    return { id, name, about, prepare: async () => { pack ||= samplerDecode(new Uint8Array(await fetchBytes(file))); },
        key: (midi, vel) => `${midi}|${musicVelBucket(vel)}`,
        note: async (midi, vel) => ({ buffer: toBuffer(samplerRender(pack, midi - 57, musicVelBucket(vel))), gain: vel }) };
}

let sources;
const decoded = new Map;
function rawMethod(id, name, setId, about)
{
    let set;
    return { id, name, about,
        prepare: async () =>
        {
            sources ||= await (await fetch('tools/.cache/piano-bench/sources.json')).json();
            set = sources.sets.find(s => s.id == setId);
        },
        key: (midi, vel) => `${midi}|${rawLayer(vel)}`,
        note: async (midi, vel) =>
        {
            // the recording nearest the key in the layer the velocity picks (prefer one at or below:
            // played faster rather than slower)
            const layer = rawLayer(vel), list = set.samples.filter(s => s.layer == layer);
            const s = list.reduce((a, x) => { const d = x => Math.abs(midi - x.midi) + (x.midi > midi ? .5 : 0); return d(x) < d(a) ? x : a; });
            decoded.has(s.url) || decoded.set(s.url, fetchBytes(s.url).then(b => ctx.decodeAudioData(b)));
            return { buffer: await decoded.get(s.url), gain: 1, rate: 2**((midi - s.midi)/12) };
        } };
}
const rawLayer = vel => vel < .4 ? 0 : vel < .72 ? 1 : 2;

// 1Keys (Frank Force, 2020, https://github.com/KilledByAPixel/1Keys): its default instrument,
// sine partials at 1, 2, 4 and 8 times the note, each at .2/(1 + log2 j), held while the key
// is down. Rendered here as six held seconds (the bench's damper ends it at key up); a 2 ms
// fade in (1Keys starts its oscillators at full level). decay: the same partials struck, the
// experiment: each dies away, the higher ones sooner, as a piano's do.
function oneKeys(p, decay)
{
    const f0 = 220*2**(p/12), n = Math.round(6*musicRate), out = new Float32Array(n), ring = 1.2 + 3*Math.sqrt(220/Math.max(55, f0));
    for (const j of [1, 2, 4, 8])
    {
        const w = 2*Math.PI*f0*j/musicRate, g = .2/(1 + Math.log2(j)), k = decay ? Math.exp(-6.91/(ring/j**.6)/musicRate) : 1;
        if (f0*j > musicRate*.45) continue;
        let e = g;
        for (let i = 0; i < n; ++i, e *= k)
            out[i] += e*Math.sin(w*i);
    }
    for (let i = 0, ramp = Math.round(.002*musicRate); i < ramp; ++i)
        out[i] *= i/ramp;
    return out;
}

const methods = [
    renderMethod('synth-v1', 'Synth: additive (original)', 'The player\'s original piano: 40 stacked overtones with inharmonicity, three detuned strings, a noise thump; every note normalised to the same peak.',
        p => instrumentRender({ type: 'piano', knobs: knobs() }, p, 1)),
    renderMethod('synth-v2', 'Synth: additive, Pass 3 revision', 'The same additive model with a register loudness curve, velocity-dependent hammer hardness, and a softer felt attack.',
        (p, vel) => instrumentRender({ type: 'piano', knobs: knobs(), voiceRev: 2 }, p, 1, musicVelBucket(vel))),
    renderMethod('string', 'Synth: string model (Karplus-Strong)', 'A plucked/struck string: two tuned delay-line loops excited by noise. Closer to harpsichord or guitar.',
        p => pianoStringRender(knobs(), p)),
    packMethod('pack-up-pcm', 'CC0 Upright, as packed: PCM16 24 kHz mono', 'tools/.cache/packs/piano-upright-pcm16.mgpk',
        'VSCO-2 Upright Piano as the player would ship it before compression: mono, 24 kHz, 16-bit, tails trimmed, a root every 4 keys.'),
    packMethod('pack-up-ima', 'CC0 Upright, as packed: IMA-ADPCM 4-bit', 'tools/.cache/packs/piano-upright-ima4.mgpk',
        'The same, compressed to 4-bit ADPCM (1.46 MB): what the player would ship.'),
    rawMethod('raw-up', 'CC0 Upright, raw recordings', 'upright',
        'VSCO-2 Upright Piano (Ivy Audio), the original WAVs: 44.1 kHz stereo, 24-bit, full length; nearest of 23 sampled keys, 3 velocity layers.'),
    packMethod('pack-nr1-pcm', 'CC0 Upright Nr1, as packed: PCM16', 'tools/.cache/packs/piano-upright-nr1-pcm16.mgpk',
        'VSCO-2 Upright Nr1 as packed: mono, 24 kHz, 16-bit, trimmed.'),
    rawMethod('raw-nr1', 'CC0 Upright Nr1, raw recordings', 'upright-nr1',
        'VSCO-2 Upright Nr1, the original WAVs: 44.1 kHz stereo, 16-bit; sampled at C and G only, 3 velocity layers.'),
    renderMethod('1keys', '1Keys (Frank\'s): sine partials 1-2-4-8, held', '1Keys\' default instrument, exactly: four sines at 1, 2, 4 and 8 times the note, gains .2/(1+log2 j), steady while held. Velocity scales loudness only.',
        p => oneKeys(p, false)),
    renderMethod('1keys-decay', '1Keys partials, struck (experiment)', 'The same four partials, but struck: each decays like a piano string, the higher ones sooner. An experiment, not a model.',
        p => oneKeys(p, true)),
];

// ---- the voice engine ----
let method = methods[0], pedal = false;
const cache = new Map, level = new Map, voices = new Map, held = new Set;

async function note(m, midi, vel)
{
    const key = m.id + '|' + m.key(midi, vel);
    cache.has(key) || cache.set(key, m.note(midi, vel));
    return cache.get(key);
}

// a method's loudness: C4 at .6, RMS of its first second (with its rate and gain)
async function levelOf(m)
{
    if (!level.has(m.id))
    {
        const n = await note(m, 60, .6), d = n.buffer.getChannelData(0), len = Math.min(d.length, Math.round(n.buffer.sampleRate/(n.rate || 1)));
        let e = 0;
        for (let i = 0; i < len; ++i) e += d[i]*d[i];
        level.set(m.id, Math.sqrt(e/len)*n.gain || 1);
    }
    return level.get(m.id);
}

async function play(midi, vel, when = 0, m = method)
{
    const n = await note(m, midi, vel), norm = $('match').checked ? .08/await levelOf(m) : 1;
    stopVoice(midi, when, .03);
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = n.buffer;
    src.playbackRate.value = n.rate || 1;
    g.gain.value = n.gain*norm;
    src.connect(g);
    g.connect(dry);
    g.connect(convolver);
    const at = when || ctx.currentTime;
    src.start(at);
    voices.set(midi, { src, g });
    src.onended = () => voices.get(midi)?.src == src && voices.delete(midi);
}

// the damper: a fall of 60 ms high to 300 ms low
function stopVoice(midi, when = 0, tau)
{
    const v = voices.get(midi);
    if (!v) return;
    const at = Math.max(when || ctx.currentTime, ctx.currentTime);
    tau ??= .06 + .24*Math.min(1, Math.max(0, (84 - midi)/48));
    v.g.gain.cancelScheduledValues(at);
    v.g.gain.setValueAtTime(v.g.gain.value, at);
    v.g.gain.setTargetAtTime(0, at, tau/3);
    v.src.stop(at + tau*2);
    voices.delete(midi);
}

function keyDown(midi, vel = +$('vel').value)
{
    ctx.resume();
    held.add(midi);
    keyEl(midi)?.classList.add('down');
    play(midi, vel).catch(e => status('error: ' + e.message));
}
function keyUp(midi)
{
    held.delete(midi);
    keyEl(midi)?.classList.remove('down');
    pedal || stopVoice(midi);
}
function setPedal(on)
{
    pedal = on;
    $('pedal').classList.toggle('on', on);
    if (!on)
        for (const midi of [...voices.keys()])
            held.has(midi) || stopVoice(midi);
}

// ---- the phrase: four bars, a chord a bar, pedalled, a melody over it ----
// [beat, midi, beats, vel]
const phrase = (() =>
{
    const out = [], chords = [[48, 55, 64, 67], [45, 52, 60, 64], [41, 48, 57, 60], [43, 50, 59, 62]],
        melody = [[0, 72, 1.5, .62], [1.5, 74, 0.5, .5], [2, 76, 2, .66], [4, 76, 1, .58], [5, 72, 1, .52], [6, 69, 2, .55],
            [8, 72, 1.5, .6], [9.5, 69, .5, .48], [10, 65, 2, .54], [12, 67, 1, .56], [13, 71, 1, .6], [14, 74, 2, .64]];
    chords.forEach((c, bar) => { out.push([bar*4, c[0], 4, .55]); c.slice(1).forEach((m, k) => out.push([bar*4 + .5 + k*.5, m, 3.5 - k*.5, .42])); });
    return out.concat(melody).sort((a, b) => a[0] - b[0]);
})();
let phraseTimer = [];

async function playPhrase(m = method, start = ctx.currentTime + .3)
{
    const beat = 60/76;
    // render every note first, so the timing is exact
    await Promise.all(phrase.map(([, midi, , vel]) => note(m, midi, vel)));
    await levelOf(m);
    for (const [b, midi, beats, vel] of phrase)
    {
        const on = start + b*beat, bar = Math.floor(b/4), pedalUp = start + (bar + 1)*4*beat - .02, off = Math.max(on + beats*beat, pedalUp);
        play(midi, vel, on, m);
        // held by the pedal to the bar's end, then damped
        const id = setTimeout(() => stopVoice(midi, off), Math.max(0, (off - ctx.currentTime - .1)*1000));
        phraseTimer.push(id);
    }
    return start + 16*beat;
}

function stopAll()
{
    phraseTimer.forEach(clearTimeout);
    phraseTimer = [];
    for (const midi of [...voices.keys()]) stopVoice(midi, 0, .05);
}

// ---- the page ----
const status = text => $('status').textContent = text;
async function choose(m)
{
    method = m;
    document.querySelectorAll('#methods button').forEach(b => b.classList.toggle('on', b.dataset.id == m.id));
    $('about').textContent = m.about;
    $('knobs').style.opacity = m.synth ? 1 : .4;
    status('loading ' + m.name + '…');
    try
    {
        await m.prepare();
        await levelOf(m);
        status(m.name + ': ready');
    }
    catch (e)
    {
        status(m.name + ' is not available: ' + e.message + ' (build the cache: see the comment at the top of src/bench/piano-bench.js)');
    }
}

$('methods').innerHTML = methods.map((m, i) => `<button data-id=${m.id}>${i + 1}. ${m.name}</button>`).join('');
$('methods').onclick = e => { const b = e.target.closest('button'); b && choose(methods.find(m => m.id == b.dataset.id)); };
$('vel').oninput = () => $('velText').textContent = (+$('vel').value).toFixed(2);
$('pedal').onclick = () => setPedal(!pedal);
$('reverb').onchange = () => { wet.gain.value = $('reverb').checked ? .35 : 0; };
for (const k of ['k0', 'k1', 'k2'])
    $(k).onchange = () => { for (const key of [...cache.keys()]) key.startsWith('synth') || key.startsWith('string') ? cache.delete(key) : 0; level.delete(method.id); levelOf(method); };
$('phrase').onclick = () => { ctx.resume(); stopAll(); status('rendering the phrase…'); playPhrase().then(() => status(method.name + ': phrase')); };
$('stop').onclick = stopAll;
$('compare').onclick = async () =>
{
    ctx.resume();
    stopAll();
    let at = ctx.currentTime + .5;
    for (const m of methods)
    {
        try { await m.prepare(); } catch (e) { continue; }
        status('rendering ' + m.name + '…');
        const begin = at;
        at = await playPhrase(m, begin) + 1;
        phraseTimer.push(setTimeout(() => status('now: ' + m.name), Math.max(0, (begin - ctx.currentTime)*1000)));
    }
};

// the keyboard: C2 to C7
const low = 36, high = 96, whiteWidth = 26, isBlack = m => [1, 3, 6, 8, 10].includes(m%12);
const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
{
    let x = 0, html = '';
    for (let m = low; m <= high; ++m)
        if (isBlack(m))
            html += `<div class="key black" data-m=${m} style="left:${x - 8}px;width:16px"></div>`;
        else
        {
            html += `<div class="key white" data-m=${m} style="left:${x}px;width:${whiteWidth}px">${m%12 ? '' : `<span>C${m/12 - 1}</span>`}</div>`;
            x += whiteWidth;
        }
    $('keyboard').innerHTML = html;
    $('keyboard').style.width = x + 'px';
}
const keyEl = midi => document.querySelector(`.key[data-m="${midi}"]`);
let mouseKey = null;
$('keyboard').onpointerdown = e =>
{
    const k = e.target.closest('.key');
    if (!k) return;
    const r = k.getBoundingClientRect(), vel = .2 + .8*Math.min(1, Math.max(0, (e.clientY - r.top)/r.height));
    mouseKey = +k.dataset.m;
    keyDown(mouseKey, vel);
};
addEventListener('pointerup', () => { mouseKey != null && keyUp(mouseKey); mouseKey = null; });

let octave = 4;
const map = 'awsedftgyhujkolp;';
onkeydown = e =>
{
    if (e.repeat || e.target.tagName == 'INPUT' && e.target.type != 'range') return;
    const k = e.key.toLowerCase();
    if (e.code == 'Space') { e.preventDefault(); return setPedal(true); }
    if (k == 'z') return octave = Math.max(2, octave - 1), status('octave ' + octave);
    if (k == 'x') return octave = Math.min(6, octave + 1), status('octave ' + octave);
    if (/^[1-9]$/.test(k) && methods[+k - 1]) return choose(methods[+k - 1]);
    const i = map.indexOf(k);
    i >= 0 && keyDown(12*(octave + 1) + i);
};
onkeyup = e =>
{
    const k = e.key.toLowerCase();
    if (e.code == 'Space') return setPedal(false);
    const i = map.indexOf(k);
    i >= 0 && keyUp(12*(octave + 1) + i);
};

choose(methods[0]);
