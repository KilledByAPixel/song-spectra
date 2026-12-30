'use strict';

///////////////////////////////////////////////////////////////////////////////
// dj-visuals.js - DJ mode's visual kit (overnight 10)
//
// A registry of visuals, one drawing at a time, and what each frame knows of the music:
//   djVisuals: [{ id, name, gl, init(ctx) -> bool, frame(state), dispose() }]
//     gl: draws with WebGL on the shared <canvas id=gl> (skipped without WebGL, ?nogl, or once
//     the context is lost); otherwise draws with Canvas 2D on <canvas id=view>.
//     init: called when the visual is shown, ctx { gl, glCanvas, c, canvas }; false: it can't run
//     here, and the kit moves on. dispose: called when another visual takes over.
//     warm(gl) (a WebGL visual's, optional): make its programs ahead of time, so the first switch
//     to it doesn't stall on a shader compile; the kit calls it once the page has loaded, one visual
//     after another (djWarmAll), and a switch waits for it with the old visual still drawing.
//   djState(): { dt (capped at .1 s; slower, with calm, under "reduce motion"), calm, time, w, h, dpr (capped at 2), hue, freq, wave, kick (0..1,
//     decaying), bass (0..1), struck: [{ type, hue, pitch01, vel, drum, lane, inst }] (notes begun
//     since the last frame), sounding: [the same, for notes now sounding], chordChanged,
//     chordHue (the hue of the chord now, from the pitch classes sounding just after its change:
//     the layout's chordChanges are times only), energy (0..1, the section's, smoothed), entry,
//     filter: { x, ring: the control (dj-filter.js); lp, hp: how far the highs are closed and the bass is cut, 0..1, smoothed. lp is the hand's or the
//     song's own big build's, whichever is more } }
//   energy: the playing section's busyness against the song's others (notes a second and parts
//   playing, from music.layout.sections and the notes), so a chorus or a drop is near 1.
//
// The filter shows in every visual (overnight 24, djLook): as the highs close the picture dims and blurs, and its light comes back as they open; as the
// bass goes it thins out, hard and pale, and the kick's light goes with it.
//
// Auto visual (djAutoNext) takes the visuals that suit the song's style first (suits: [style...]), and still goes through them all before one comes again.
//
// Switching (the Visual button, V, Auto visual on each song change) crossfades: the last frame
// of the old visual is held on <canvas id=fade> and faded out over .35 s over the new one.
// H hides the HUD for video (H or Esc brings it back). Remembered: djVisual, djVisualAuto.
// Without a keyboard (Overnight 11, #4): the Hide button; then a click or a tap shows a small corner
// button (Show controls) for djPeekMs, fading out after, and that button brings the HUD back.
// dj.html?nogl runs without WebGL. Hooks for tools/dj-check.js: djSetVisual, djVisualId,
// djSetAuto, djSetVideo, djProbe, djFrameStats, djClockSkew, djLastState, djMaxDt, djRenderer.
//
// Called from: dj.html, after dj.js; the visuals (dj-tunnel.js, dj-ring.js, dj-particles.js)
// register themselves after it.
///////////////////////////////////////////////////////////////////////////////

const djVisuals = [];
const djNoGL = new URLSearchParams(location.search).has('nogl');
const djGlCanvas = $('gl'), djFade = $('fade'), djFadeC = djFade.getContext('2d');
let djGL = null, djGLLost = false;
let djClockSkew = 0, djMaxDt = 0, djLastState = null; // (djClockSkew: a test moves the clock)
let djActive = null, djPending = null, djFadeStart = -1, djAuto = false, djVideo = false;
const djStats = {}, djProbes = [];

// the shared WebGL context (one for every WebGL visual; they set all their own state each frame)
if (!djNoGL)
{
    try
    {
        djGL = djGlCanvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
    }
    catch (e)
    {
        djGL = null;
    }
    djGlCanvas.addEventListener('webglcontextlost', e =>
    {
        e.preventDefault();
        djGLLost = true;
        for (const v of djVisuals)
            v.gl && (v.ready = v.warmed = false, v.made = null); // (its buffers and programs went with the context)
        const showing = djPending || djActive;
        if (showing && showing.gl)
        {
            djActive && djActive.gl && (djActive = null); // (nothing of it to dispose of: the context took it)
            djSwitch(djNextVisual(djVisualIndexOf(showing.id)), false, true);
        }
    });
    // (an extension is asked for again in a new context, or its questions have no answer)
    djGlCanvas.addEventListener('webglcontextrestored', () => { djGLLost = false, djGL.getExtension('KHR_parallel_shader_compile'), setTimeout(djWarmAll, 100); });
}

const djRenderer = () =>
{
    if (!djGL)
        return 'none';
    const info = djGL.getExtension('WEBGL_debug_renderer_info');
    return String(info ? djGL.getParameter(info.UNMASKED_RENDERER_WEBGL) : djGL.getParameter(djGL.RENDERER));
};

// a WebGL program from two shader sources; p.u: its uniforms' places by name. (Overnight 24: the shaders of five visuals took the page 2.6 s while it loaded,
// far longer on a busy computer, and nothing answered meanwhile. The browser can make them on the side, where it has KHR_parallel_shader_compile; but asking
// how it went waits until it is done. So that is asked at the first look at p.u, which throws, with the log, if it failed)
const djSide = djGL && djGL.getExtension('KHR_parallel_shader_compile');
let djMade = []; // (the programs made since the kit last looked)
function djProgram(gl, vs, fs)
{
    const shader = (type, src) =>
    {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
    };
    const p = gl.createProgram(), both = [shader(gl.VERTEX_SHADER, vs), shader(gl.FRAGMENT_SHADER, fs)];
    both.forEach(s => gl.attachShader(p, s));
    gl.linkProgram(p);
    let u = null;
    Object.defineProperty(p, 'u', { get()
    {
        if (u)
            return u;
        if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
            throw new Error('dj program: ' + both.map(s => gl.getShaderInfoLog(s) || '').join(' ') + gl.getProgramInfoLog(p));
        u = {};
        const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
        for (let i = 0; i < n; ++i)
        {
            const name = gl.getActiveUniform(p, i).name;
            u[name] = gl.getUniformLocation(p, name);
        }
        return u;
    } });
    djMade.push(p);
    return p;
}

// a visual's programs under way, if they are not yet; are they done? (No waiting. One that cannot be made is broken, and the kit moves on)
function djWarm(v)
{
    if (!v.gl || !v.warm || v.warmed || !djUsable(v))
        return true;
    try
    {
        v.made || (djMade = [], v.warm(djGL), v.made = djMade);
        if (djSide && !v.made.every(p => djGL.getProgramParameter(p, djSide.COMPLETION_STATUS_KHR)))
            return false;
        v.made.forEach(p => p.u), v.warmed = true;
    }
    catch (e)
    {
        console.warn(e);
        v.broken = true;
    }
    return true;
}
// every visual's, one after another: a computer with a song to make as well is not asked for all of them at once
function djWarmAll()
{
    const v = djVisuals.find(v => v.gl && v.warm && !v.warmed && djUsable(v));
    v && setTimeout(djWarmAll, djWarm(v) ? 100 : 30);
}

// a full-screen triangle pair, its vertex shader passing uv (0..1, y up)
const djQuadVS = 'attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos*.5 + .5; gl_Position = vec4(aPos, 0., 1.); }';
function djQuad(gl)
{
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    return b;
}

// a second picture over the one just drawn, k of the way there (0..1; none at 0 or under)
function djDissolve(gl, k, draw)
{
    if (k <= 0)
        return;
    gl.enable(gl.BLEND), gl.blendColor(0, 0, 0, k), gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
    draw();
    gl.disable(gl.BLEND);
}

// hue (degrees), saturation, lightness (0..1) to [r, g, b] 0..1
function djRGB(h, s, l)
{
    h = ((h%360) + 360)%360/360;
    const f = n =>
    {
        const k = (n + h*12)%12;
        return l - s*Math.min(l, 1 - l)*Math.max(-1, Math.min(k - 3, 9 - k, 1));
    };
    return [f(0), f(8), f(4)];
}

// a hue moved toward another along the shorter way round, by k (0..1)
function djHueToward(from, to, k)
{
    const d = ((to - from + 540)%360) - 180;
    return (from + d*k + 360)%360;
}

///////////////////////////////////////////////////////////////////////////////
// the state of the music, each frame

const djWave = new Uint8Array(analyser.fftSize);
const djS = { lastClock: -1, time: 0, hue: 190, kick: 0, energy: .5, chordHue: 190, chordTarget: 190, entry: null, lp: 0, hp: 0 };

// per song, once: the energy of each section of its layout, and its pitch range
function djSongInfo(entry)
{
    if (entry.vis)
        return entry.vis;
    const layout = entry.layout, notes = entry.music && (entry.music.notes || layout && layout.notes);
    if (!layout || !notes)
        return null;
    const song = entry.song, sections = layout.sections, count = sections.map(() => 0), parts = sections.map(() => new Set);
    let lo = Infinity, hi = -Infinity, k = 0;
    for (const n of notes)
    {
        const type = song.instruments[n.inst].type;
        if (type == 'none')
            continue;
        while (k < sections.length - 1 && n.time >= sections[k].end)
            ++k;
        ++count[k];
        parts[k].add(n.inst);
        drumTypes.has(type) || (lo = Math.min(lo, n.pitch), hi = Math.max(hi, n.pitch));
    }
    lo == Infinity && (lo = 0, hi = 12);
    const raw = sections.map((s, i) => .6*count[i]/Math.max(1e-6, (s.end - s.start)/musicRate) + .4*parts[i].size*4);
    const min = Math.min(...raw), max = Math.max(...raw);
    entry.vis = {
        notes, lo, hi: Math.max(hi, lo + 12),
        energy: raw.map(x => max - min < 1e-6 ? .6 : .12 + .88*(x - min)/(max - min)),
        cursor: -1, last: -1, active: [],
    };
    return entry.vis;
}

// the index of the first note at or after a sample time
function djNoteAt(notes, sample)
{
    let a = 0, b = notes.length;
    while (a < b)
    {
        const m = a + b >> 1;
        notes[m].time < sample ? a = m + 1 : b = m;
    }
    return a;
}

// a note as the visuals see it
function djNote(entry, info, n, gain)
{
    const type = entry.song.instruments[n.inst].type, drum = drumTypes.has(type);
    return { type, inst: n.inst, hue: typeHue[type] ?? 200, drum, lane: drum ? drumLane[type] ?? -1 : -1,
        pitch01: drum ? .5 : Math.max(0, Math.min(1, (n.pitch - info.lo)/(info.hi - info.lo))), vel: n.vel*gain, pitch: n.pitch,
        end: n.time + Math.max(n.length || 0, (drum ? .15 : .1)*musicRate) };
}

// the notes of a song begun since the last frame (none across a jump: a seek, a loop's wrap, a
// tab hidden a while), and its notes still sounding
function djFollow(entry, struck, sounding, gain)
{
    const music = entry.music, info = music && music.playing && djSongInfo(entry);
    if (!info)
        return null;
    const notes = info.notes, t = music.time*musicRate, layout = entry.layout;
    let changed = false;
    if (info.cursor < 0 || t < info.last || t - info.last > .25*musicRate)
    {
        info.cursor = djNoteAt(notes, t), info.active.length = 0;
    }
    else
    {
        for (; info.cursor < notes.length && notes[info.cursor].time <= t; ++info.cursor)
        {
            const n = notes[info.cursor];
            if (entry.song.instruments[n.inst].type == 'none' || struck.length > 96)
                continue;
            const x = djNote(entry, info, n, gain);
            struck.push(x);
            info.active.length < 64 && info.active.push(x);
        }
        for (const at of layout.chordChanges || [])
            if (at > info.last && at <= t)
                changed = true;
    }
    info.last = t;
    for (let i = info.active.length; i--;)
        info.active[i].end < t ? info.active.splice(i, 1) : sounding.push(info.active[i]);
    // the playing section's energy
    let energy = .5;
    for (let i = 0; i < layout.sections.length; ++i)
        if (t >= layout.sections[i].start && t < layout.sections[i].end)
            energy = info.energy[i];
    return { changed, energy, info, t };
}

// how far a song's own big build has closed its sound at a sample time, 0..1: its kick's filter, which nothing else moves (studio-moves.js studioBigBuild)
function djBuild(entry, t)
{
    const layout = entry.layout, s = layout.sections.find(s => t >= s.start && t < s.end), auto = s && (entry.song.sections[s.section].auto || []).find(a => a.inst == 0 && a.param == 'cutoff');
    if (!auto)
        return 0;
    const bar = (layout.stepAt(t) - layout.stepAt(s.start))/layout.barSteps, p = auto.points, j = p.findIndex(q => q[0] > bar), own = entry.song.instruments[0].cutoff ?? 1,
        v = j < 0 ? p[p.length - 1][1] : !j ? p[0][1] : p[j - 1][1] + (p[j][1] - p[j - 1][1])*(bar - p[j - 1][0])/(p[j][0] - p[j - 1][0]);
    return Math.max(0, Math.min(1, (own - v)/(own*.8)));
}

// the hue of the chord just begun: from the lowest pitched note sounding just after the change
// (by its pitch class round the circle of fifths, so a change by a fifth is a small turn)
function djChordHue(info, t, base)
{
    const notes = info.notes, end = t + .3*musicRate;
    let low = null;
    for (let i = djNoteAt(notes, t - .05*musicRate); i < notes.length && notes[i].time < end; ++i)
    {
        const type = djS.entry.song.instruments[notes[i].inst].type;
        if (!drumTypes.has(type) && type != 'none' && (!low || notes[i].pitch < low.pitch))
            low = notes[i];
    }
    if (!low)
        return null;
    const pc = ((Math.round(low.pitch)%12) + 12)%12, fifths = pc*7%12;
    return (base + (fifths - 6)*13 + 360)%360;
}

// "reduce motion" in the system's settings: the visuals drift at a third of their speed, follow the tune and the chords but not the drums,
// whose light flashes, move with a slower spectrum, and change into one another slowly
const djCalm = matchMedia('(prefers-reduced-motion: reduce)');

function djState()
{
    const calm = djCalm.matches;
    const clock = (performance.now() + djClockSkew)/1e3;
    const dt = djS.lastClock < 0 ? 1/60 : Math.min(.1, Math.max(0, clock - djS.lastClock));
    djS.lastClock = clock;
    djS.time += calm ? dt*.35 : dt;
    analyser.smoothingTimeConstant = calm ? .95 : .75;
    const dpr = Math.min(2, devicePixelRatio || 1);
    analyser.getByteFrequencyData(freq);
    analyser.getByteTimeDomainData(djWave);

    const struck = [], sounding = [];
    let changed = false, energy = .35, entryNow = now, built = 0;
    if (now)
    {
        if (djS.entry != now)
            djS.entry = now, djS.chordTarget = now.hue ?? 190;
        const followed = djFollow(now, struck, sounding, 1);
        if (followed)
        {
            energy = followed.energy;
            built = djBuild(now, followed.t);
            if (followed.changed)
            {
                changed = true;
                const h = djChordHue(followed.info, followed.t, now.hue ?? 190);
                h !== null && (djS.chordTarget = h);
            }
        }
        for (const e of leaving) // (a song fading out still sounds, more softly)
            djFollow(e, struck, sounding, Math.max(0, Math.min(1, e.gain.gain.value)));
    }
    const k = 1 - Math.exp(-dt*2.5);
    djS.hue = djHueToward(djS.hue, now ? now.hue ?? 190 : djS.hue, k);
    djS.chordHue = djHueToward(djS.chordHue, djS.chordTarget, 1 - Math.exp(-dt*1.6));
    djS.energy += (energy - djS.energy)*(1 - Math.exp(-dt*1.2));
    djS.kick *= Math.exp(-dt*7);
    for (const n of struck)
        n.lane === 0 && (djS.kick = Math.max(djS.kick, Math.min(1, .35 + .75*n.vel)));
    let bass = 0;
    for (let i = 1; i < 8; ++i)
        bass += freq[i];
    // (the control's own middle is off: dj-filter.js's djFilterDead)
    const x = typeof djF == 'undefined' ? 0 : djF.x, u = Math.max(0, Math.abs(x) - .025)/.975, soon = 1 - Math.exp(-dt*14);
    djS.lp += (Math.max(x < 0 ? u : 0, built) - djS.lp)*soon;
    djS.hp += ((x > 0 ? u : 0) - djS.hp)*soon;
    paused && (djS.kick = 0);

    const w = Math.max(1, innerWidth*dpr|0), h = Math.max(1, innerHeight*dpr|0);
    return djLastState = { dt: calm ? dt*.35 : dt, calm, time: djS.time, w, h, dpr, hue: djS.hue, freq, wave: djWave, kick: calm ? 0 : djS.kick*(1 - .8*djS.hp), filter: { x, ring: x ? djF.ring : 0, lp: djS.lp, hp: djS.hp }, bass: bass/7/255,
        struck: paused ? [] : calm ? struck.filter(n => !n.drum) : struck, sounding, chordChanged: changed, chordHue: djS.chordHue, energy: djS.energy, entry: entryNow, paused };
}

///////////////////////////////////////////////////////////////////////////////
// choosing and switching

const djUsable = v => !v.broken && (!v.gl || djGL && !djGLLost);
const djVisualIndexOf = id => djVisuals.findIndex(v => v.id == id);
const djVisualId = () => (djPending || djActive || {}).id || djSavedVisual();
function djSavedVisual()
{
    try { return localStorage.djVisual || 'notes'; } catch (e) { return 'notes'; }
}
// the next usable visual after index i
function djNextVisual(i)
{
    for (let k = 1; k <= djVisuals.length; ++k)
    {
        const v = djVisuals[((i + k)%djVisuals.length + djVisuals.length)%djVisuals.length];
        if (djUsable(v))
            return v;
    }
    return djVisuals[0];
}

// show a visual from the next frame (remember: the choice is saved; quick: no crossfade)
function djSwitch(v, remember = true, quick = false)
{
    if (!v)
        return false;
    djPending = v;
    djPending.quick = quick;
    remember && (() => { try { localStorage.djVisual = v.id; } catch (e) {} })();
    djShowButton();
    return true;
}
function djSetVisual(id)
{
    const v = djVisuals[djVisualIndexOf(id)];
    return !!v && djUsable(v) && djSwitch(v);
}
const djCycle = () => djSwitch(djNextVisual(djVisualIndexOf(djVisualId())));
// (a song change: Auto visual moves on, to one that suits the new song's style if one is still to come in this round, else the next one to come)
let djSeen = [];
function djAutoNext()
{
    const here = djVisualId(), usable = djVisuals.filter(djUsable);
    djSeen = djSeen.filter(id => id != here).concat(here);
    let left = usable.filter(v => !djSeen.includes(v.id));
    left.length || (djSeen = [here], left = usable.filter(v => v.id != here));
    return left.find(v => now && (v.suits || []).includes(now.style)) || left[0] || usable[0];
}
function djSongChanged()
{
    djAuto && djSwitch(djAutoNext());
}
function djSetAuto(on)
{
    djAuto = !!on;
    try { localStorage.djVisualAuto = djAuto ? '1' : '0'; } catch (e) {}
    djShowButton();
}
function djSetVideo(on)
{
    djVideo = !!on;
    document.body.classList.toggle('video', djVideo);
    djPeek(false);
}
// video mode's corner button: shown on a click or a tap, for djPeekMs, then it fades (dj.html's CSS)
const djPeekMs = 3000;
let djPeekTimer = 0;
function djPeek(on)
{
    clearTimeout(djPeekTimer);
    document.body.classList.toggle('peek', !!on);
    on && (djPeekTimer = setTimeout(() => djPeek(false), djPeekMs));
}
function djShowButton()
{
    const v = djVisuals[djVisualIndexOf(djVisualId())];
    $('visual') && ($('visual').textContent = 'Visual: ' + (v ? v.name : '…'));
    $('auto') && $('auto').classList.toggle('on', djAuto);
}

// take on the pending visual: hold the old one's last frame to fade out, start the new one
function djTakeOver(state)
{
    const v = djPending, old = djActive;
    djPending = null;
    // (a broken old visual, one that just threw, is not drawn again and has no frame worth fading from, even when
    // a V or Auto replaced its quick switch before this frame: Overnight 11)
    if (old && !v.quick && !old.broken)
    {
        // (a WebGL canvas's buffer is cleared once its frame is shown: the old visual draws one more, so the
        // snapshot is its last frame and not black; the final review)
        const fw = Math.max(1, state.w/2|0), fh = Math.max(1, state.h/2|0);
        if (old.gl && !djGLLost)
            try { old.frame(state); } catch (e) { console.warn(e); }
        djFade.width != fw && (djFade.width = fw), djFade.height != fh && (djFade.height = fh);
        djFadeC.globalAlpha = 1;
        djFadeC.drawImage(old.gl ? djGlCanvas : canvas, 0, 0, fw, fh);
        djFadeStart = performance.now();
        djFade.style.opacity = 1;
        djFade.style.display = 'block';
    }
    if (old)
        try { old.dispose(); } catch (e) { console.warn(e); }
    djActive = null;
    let ok = false;
    try
    {
        ok = djUsable(v) && v.init({ gl: v.gl ? djGL : null, glCanvas: djGlCanvas, c, canvas }) !== false;
    }
    catch (e)
    {
        console.warn(e);
    }
    if (!ok)
    {
        v.broken = true;
        return djSwitch(djNextVisual(djVisualIndexOf(v.id)), false, true);
    }
    v.ready = true;
    djActive = v;
    djGlCanvas.style.display = v.gl ? 'block' : 'none';
    canvas.style.display = v.gl ? 'none' : 'block';
    djShowButton();
}

///////////////////////////////////////////////////////////////////////////////
// the frames

// the filter on the picture, whichever visual draws it: nothing at all while it is open
let djLookNow = '';
function djLook({ lp, hp })
{
    const a = Math.round(lp*50)/50, b = Math.round(hp*50)/50, look = !a && !b ? '' : `brightness(${((1 - .66*a**.8)*(1 + .12*b)).toFixed(3)}) saturate(${(1 - .3*a - .6*b).toFixed(3)}) contrast(${(1 + .3*b).toFixed(3)})` +
        (a > .05 ? ` blur(${(a*a*innerHeight/75).toFixed(1)}px)` : '');
    look != djLookNow && (djGlCanvas.style.filter = canvas.style.filter = djFade.style.filter = djLookNow = look);
}

function djSize(state)
{
    if (canvas.width != state.w || canvas.height != state.h)
        canvas.width = state.w, canvas.height = state.h;
    if (djActive && djActive.gl)
    {
        // (a visual may draw fewer pixels than the screen's, its maxPixels: the GPU's share at 4K)
        const scale = Math.min(1, Math.sqrt((djActive.maxPixels || 4e6)/(state.w*state.h))), gw = Math.max(1, state.w*scale|0), gh = Math.max(1, state.h*scale|0);
        if (djGlCanvas.width != gw || djGlCanvas.height != gh)
            djGlCanvas.width = gw, djGlCanvas.height = gh;
    }
}

function djFrame()
{
    requestAnimationFrame(djFrame);
    const t0 = performance.now(), state = djState(), t1 = performance.now();
    if (!djActive && !djPending)
    {
        // (the first frame: the visual chosen last time, if it can run here)
        const saved = djVisuals[djVisualIndexOf(djSavedVisual())];
        djSwitch(saved && djUsable(saved) ? saved : djNextVisual(-1), false, true);
    }
    // (a visual not ready yet: the one before it goes on)
    djPending && djWarm(djPending) && djTakeOver(state);
    if (!djActive || djActive.gl && djGLLost)
        return;
    djSize(state);
    djLook(state.filter);
    const t2 = performance.now();
    try
    {
        djActive.frame(state);
    }
    catch (e)
    {
        console.warn(e);
        djActive.broken = true;
        djSwitch(djNextVisual(djVisualIndexOf(djActive.id)), false, true);
        throw e;
    }
    const t3 = performance.now(), st = djStats[djActive.id] || (djStats[djActive.id] = { sum: 0, n: 0, max: 0 });
    st.sum += t3 - t2, st.n++, st.max = Math.max(st.max, t3 - t2);
    const ss = djStats.state || (djStats.state = { sum: 0, n: 0, max: 0 });
    ss.sum += t1 - t0, ss.n++, ss.max = Math.max(ss.max, t1 - t0);
    djMaxDt = Math.max(djMaxDt, state.dt);

    // the old visual's last frame fades out over the new one
    if (djFadeStart >= 0)
    {
        const f = (performance.now() - djFadeStart)/(state.calm ? 1500 : 350);
        f >= 1 ? (djFadeStart = -1, djFade.style.display = 'none') : djFade.style.opacity = (1 - f*f*(3 - 2*f)).toFixed(3);
    }
    djProbes.length && djProbeNow();
}

// for the checks: how lit and how varied the visual's canvas is, after the next frame
function djProbe()
{
    return new Promise(r => djProbes.push(r));
}
function djProbeNow()
{
    const src = djActive.gl ? djGlCanvas : canvas, small = document.createElement('canvas');
    small.width = 64, small.height = 36;
    const sc = small.getContext('2d', { willReadFrequently: true });
    sc.drawImage(src, 0, 0, 64, 36);
    const d = sc.getImageData(0, 0, 64, 36).data;
    let max = 0, sum = 0, sum2 = 0, n = 0;
    for (let i = 0; i < d.length; i += 4)
    {
        const l = .3*d[i] + .59*d[i + 1] + .11*d[i + 2];
        max = Math.max(max, l), sum += l, sum2 += l*l, ++n;
    }
    const mean = sum/n, result = { visual: djActive.id, max: Math.round(max), mean: +mean.toFixed(1), spread: +Math.sqrt(Math.max(0, sum2/n - mean*mean)).toFixed(1) };
    djProbes.splice(0).forEach(r => r(result));
}
// mean and worst frame() ms per visual (and of djState, as 'state'); reset: start counting afresh
function djFrameStats(reset)
{
    const out = {};
    for (const k in djStats)
        out[k] = { mean: +(djStats[k].sum/Math.max(1, djStats[k].n)).toFixed(3), max: +djStats[k].max.toFixed(2), frames: djStats[k].n };
    reset && Object.keys(djStats).forEach(k => delete djStats[k]);
    return out;
}

///////////////////////////////////////////////////////////////////////////////
// the notes: the first visual, the default

djVisuals.push({ id: 'notes', name: 'Notes', gl: false, suits: ['chiptune', 'jazzhop', 'piano'], init: () => true, frame: drawNotesView, dispose() {} });

///////////////////////////////////////////////////////////////////////////////
// wiring

try { djAuto = localStorage.djVisualAuto == '1'; } catch (e) {}
$('visual').onclick = () => djCycle();
$('auto').onclick = () => djSetAuto(!djAuto);
$('hide').onclick = () => djSetVideo(true);
$('show').onclick = () => djSetVideo(false);
// (a click or tap in video mode shows the corner button; a drag plays the filter and shows nothing: dj-filter.js)
addEventListener('keydown', e =>
{
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) // (a key held acts once: V would flash)
        return;
    if (e.code == 'KeyV') djCycle();
    if (e.code == 'KeyH') djSetVideo(!djVideo);
    if (e.code == 'Escape') djSetVideo(false);
});
// (once every script has run: the page may draw a frame between two scripts as they load,
// before the later visuals have registered)
addEventListener('DOMContentLoaded', () =>
{
    djShowButton();
    requestAnimationFrame(djFrame);
    setTimeout(djWarmAll, 100);
});
