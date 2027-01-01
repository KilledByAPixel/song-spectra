'use strict';

///////////////////////////////////////////////////////////////////////////////
// dj.js - DJ mode: endless music, one generated song after another, and a visualiser
//
// Uses only what a game would: player.js and generator.js. Each song plays through once
// (twice round its loop if it is under a minute), and the next is baked meanwhile and crossfaded in
// over three seconds. The styles to draw from are the ones lit at the top right.
//
// The first visual, the notes (the others are in dj-visuals.js and its kit), reads the song's
// own note list (music.notes): every note is a glowing bar on a scrolling roll, pitched notes
// by height, drums in lanes along the bottom, each part its colour; a kick swells the light,
// and the spectrum runs along the floor.
//
// Called from: dj.html.
///////////////////////////////////////////////////////////////////////////////

const $ = id => document.getElementById(id);
const context = new AudioContext, analyser = context.createAnalyser(), master = context.createGain();
analyser.fftSize = 2048;
analyser.smoothingTimeConstant = .75;
master.connect(analyser);
analyser.connect(context.destination);

const fade = 3, hurry = .4; // seconds of crossfade, and of a song already fading out when Next is pressed again
const styleKeys = Object.keys(musicStyles);
let enabled = new Set(styleKeys);

// a playing song: {music, gain, start (context time), end (when to hand over), style}
let now = null, next = null, paused = false;
// the songs after next, their openings only (small; a whole song is some 80 MB), so Next pressed several times in a row has
// a song each time
let later = [];
const laterCount = 2;
const leaving = []; // songs fading out: each stops when the audio clock passes its stopAt
const trails = []; // songs stopped whose last notes are still scrolling off the screen
// the choices of each style's last twelve songs that played, so its next one brings another tune and another opening
// (generateFresh; handOver adds to it). The songs drawn ahead come before the next one too, so they count as long as they are
// still to come: one let go never does
const heardDraws = {};
const freshSong = style => generateFresh(style, {}, [...heardDraws[style] || [],
    ...[next, ...later].filter(e => e && e.style == style && e.song && !e.dropped).map(e => e.song.edit.draws)]);

// a part's colour by its instrument type
const typeHue = { kick: 0, snare: 28, clap: 35, hat: 52, shaker: 60, cymbal: 70, crackle: 80, tom: 15, perc: 90,
    bass: 195, sub: 210, lead: 280, chip: 300, pluck: 320, bell: 170, keys: 150, pad: 140, piano: 45, custom: 100 };
// the synth voices take their family's hue
Object.assign(typeHue, { tick: 90, akick: 0, boomkick: 0, punchkick: 0, woodkick: 0, asnare: 28, boomsnare: 28, punchsnare: 28, woodsnare: 28, woodtom: 15, ahat: 52,
    sbass: 195, fatbass: 195, growlbass: 195, acidbass: 195, rubberbass: 195, hollowbass: 195, fingerbass: 195, softlead: 280, slead: 280, fatlead: 280, brass: 265, horns: 265, sax: 265, trumpet: 265, clarinet: 265, altosax: 265, flugelhorn: 265, polybrass: 265, cello: 140, spad: 140, warmpoly: 140, stringer: 140, dubstab: 150, filterpluck: 320 });
// (overnight 10: the voices of overnights 3 to 10, each its own signature hue)
Object.assign(typeHue, { kitsnare: 28, kithat: 52, suscymbal: 70, reese: 205, dbass: 22, strings: 335, mpiano: 45, own: 100, ownhit: 90,
    vibes: 185, marimba: 32, kalimba: 48, fmpiano: 230 });
// each drum type's lane on the floor (kicks, snares and claps, toms, hats, the rest)
const drumLane = { tick: 1, akick: 0, boomkick: 0, punchkick: 0, woodkick: 0, asnare: 1, boomsnare: 1, punchsnare: 1, woodsnare: 1, kitsnare: 1, clap: 2, tom: 3, woodtom: 3,
    ahat: 4, kithat: 4, shaker: 5, ownhit: 5, cymbal: 6, suscymbal: 6, crackle: 7 };
const drumTypes = new Set(Object.keys(drumLane));

// a song's own colour (overnight 10): its style's, nudged a little by its name so no two songs
// are quite alike; a style not in the table takes the hue of its busiest melodic voice
// (the HUD's --hue once came from instruments[0], always the kick, so always red)
const styleHue = { techno: 188, synthwave: 312, chiptune: 100, dnb: 152, ambient: 248, lofi: 28, piano: 212, house: 268, jazzhop: 12 };
function songHue(song, style)
{
    let h = 0;
    for (const ch of String(song.name || ''))
        h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193);
    const jitter = ((h >>> 0)%25) - 12;
    if (styleHue[style] !== undefined)
        return (styleHue[style] + jitter + 360)%360;
    const counts = new Map;
    for (const p of song.patterns || [])
    {
        const inst = song.instruments[p.inst];
        inst && typeHue[inst.type] !== undefined && !drumTypes.has(inst.type) && counts.set(inst.type, (counts.get(inst.type) || 0) + (p.notes ? p.notes.length : 0));
    }
    const busiest = [...counts].sort((a, b) => b[1] - a[1])[0];
    return busiest ? typeHue[busiest[0]] : 190;
}

// the loads still on their way for the packs a song plays (each settles when its pack is in)
function packsPending(song)
{
    const out = [];
    for (const instrument of song.instruments)
    {
        const type = instrumentType(instrument.type), id = type && type.sampled && (instrument.pack || type.sampled);
        id && !musicPackRegistry.has(id) && musicPackLoads.has(id) && out.push(musicPackLoads.get(id));
    }
    return out;
}

// songs that failed since one was last baked whole, and when another may be drawn (ms): at once after the first, then later
// each time, up to ten seconds, so a device that can bake none (out of memory) is not kept busy trying
let failures = 0, retryAt = 0;
const retryWait = n => n < 2 ? 0 : Math.min(10, 2**(n - 2))*1e3, mayDraw = () => performance.now() >= retryAt;

// a new song in one of the lit styles, baking at once
// (a song that fails to make or bake is marked failed, and tick draws another)
// It can start on its opening while the rest bakes (ready), so a click on start or on Next is answered in a
// moment, not after the whole bake's several seconds; whole: all of it is baked
// packWait (the first song): wait up to that many seconds for its sample packs before baking,
// so song #1 plays its samples, not the DSP fallbacks (the packs preload while the start screen shows)
// drawn: a song already made ({ style, song }: the first, made while the start screen shows)
function bakeNext(packWait, drawn)
{
    const keys = [...enabled], style = drawn ? drawn.style : keys[Math.random()*keys.length|0] || 'techno';
    const gain = context.createGain(), entry = { style, gain, music: null, ready: false, whole: false, failed: false, dropped: false };
    gain.gain.value = 0;
    gain.connect(master);
    const fail = entry.fail = () => (entry.failed = true, retryAt = performance.now() + retryWait(++failures));
    try
    {
        entry.song = drawn ? drawn.song : freshSong(style);
        entry.hue = songHue(entry.song, style);
        musicWantPacks(entry.song); // (overnight 4: its orchestral packs, for the songs after it)
        const load = () =>
        {
            if (entry.dropped)
                return;
            try
            {
                entry.music = musicLoad(entry.song, { context, destination: gain, quick: true, hold: () => waits(entry), onpreview: () => entry.ready = true,
                    onready: () => (entry.ready = entry.whole = true, failures = 0), onerror: fail });
            }
            catch (e)
            {
                fail();
            }
        };
        const pending = packWait ? packsPending(entry.song) : [];
        pending.length ? Promise.race([Promise.allSettled(pending), new Promise(r => setTimeout(r, packWait*1e3))]).then(load) : load();
    }
    catch (e)
    {
        fail();
    }
    return entry;
}

// a song made ahead that is not wanted any more
function drop(entry)
{
    entry.dropped = true;
    entry.music && entry.music.cancel();
    entry.gain.disconnect();
}
// the songs ahead: the next, and the ones after it
function fill()
{
    later = later.filter(e => !e.failed || drop(e));
    // (one that failed with its opening baked can still play that, so it stands by until another can take its place)
    next && next.failed && (!next.ready || later[0] && later[0].ready) && (drop(next), next = null);
    next ||= later.shift() || (mayDraw() ? bakeNext() : null);
    while (later.length < laterCount && mayDraw())
        later.push(bakeNext());
}
// whether a song's bake waits its turn: the openings ahead first, one after another, then the rest of the song playing, then
// the rest of the next one. But the song playing goes before all, if its opening would run out before the rest is baked
function waits(entry)
{
    const ahead = [next, ...later], opening = ahead.find(e => e && !e.ready && !e.failed), at = ahead.indexOf(entry),
        short = now && !now.whole && !now.failed && now.music.preview - now.music.time < musicBakeRate*now.length/1e3 + 3;
    return entry == now ? !short && !!opening : at < 0 ? false : !!short || (entry.ready ? !!opening || at > 0 || now && !now.whole : entry != opening);
}

// when a song ends: its planned end, later by any time it waited, held, for its bake (a quick start on a slow
// machine: playback.js music.stalled; the final review), or when skip asked, on the clock (a stall must not put that off).
// One whose bake failed ends where its opening runs out
const endOf = e => Math.min(e.failed ? e.music.runsOutAt ?? 0 : e.end + (e.music.stalled || 0), e.skipAt ?? Infinity);

// start a baked song now, fading it in (no fade for the first)
function begin(entry, fadeIn)
{
    // (a quick start begins before the bake has made music.layout: the plan is the same)
    const t = context.currentTime, music = entry.music, layout = music.layout || songLayout(songValidate(entry.song)),
        seconds = layout.length/musicRate, loop = (layout.length - layout.loopStart)/musicRate;
    entry.length = seconds, entry.loopStart = layout.loopStart/musicRate, entry.layout = layout;
    try
    {
        music.play(0);
    }
    catch (e)
    {
        entry.fail(); // (no memory for its sound: on to the next)
    }
    entry.start = t, entry.fadedIn = !!fadeIn;
    // through once; only a very short song goes round its loop once more (the generator's songs, 66 seconds and up, have
    // an ending, and starting over after it sounds like a mistake)
    entry.end = t + seconds + (seconds < 60 ? loop : 0);
    entry.gain.gain.cancelScheduledValues(t);
    entry.gain.gain.setValueAtTime(fadeIn ? 0 : 1, t);
    fadeIn && entry.gain.gain.linearRampToValueAtTime(1, t + fade);
    document.documentElement.style.setProperty('--hue', Math.round(entry.hue ?? 190));
    $('title').textContent = entry.song.name;
    showSub();
}

function showSub()
{
    if (!now)
    {
        // (the first song is on its way: say so, so the wait never looks like a pause)
        $('start').hidden && ($('next').textContent = 'starting the music…');
        return;
    }
    const s = now.song, style = musicStyles[now.style].name, t = Math.max(0, endOf(now) - context.currentTime);
    $('sub').textContent = `${style} · ${Math.round(s.bpm)} bpm · ${musicKeyName(s.key)} ${musicScaleNames[musicScaleOf(s.scale)] || ''}`;
    $('next').textContent = paused ? 'paused' : now.skipAt !== undefined ? 'here comes the next song…' : `next song in ${t/60|0}:${String(t%60|0).padStart(2, '0')}` + (next && !next.ready ? ' (making it)' : '');
}

// hand over to the next song: it fades in while this one fades out
function handOver()
{
    if (!next || !next.ready)
        return false;
    const old = now, t = context.currentTime;
    keepSound(); // (in case the click's unlock is still on its way)
    if (old)
    {
        old.gain.gain.cancelScheduledValues(t);
        old.gain.gain.setValueAtTime(old.fadedIn ? Math.min(1, (t - old.start)/fade) : 1, t); // (reckoned: a browser may say what was last set, not where a fade is)
        old.gain.gain.linearRampToValueAtTime(0, t + fade);
        old.stopAt = t + fade + .1; // by the audio clock, which a pause stops too
        old.fadesFrom = [t, old.fadedIn ? Math.min(1, (t - old.start)/fade) : 1];
        // its own bake, if it still runs, is given up, so the next songs' go faster (what is baked plays on through the fade)
        old.music.ready || old.music.cancel(true);
        // Next again while others still fade out: those go now, so there are never three songs at once for long
        for (const e of leaving)
            if (e.stopAt > t + hurry + .1)
            {
                const [from, level] = e.fadesFrom, gain = e.gain.gain;
                gain.cancelScheduledValues(t), gain.setValueAtTime(level*Math.max(0, 1 - (t - from)/fade), t), gain.linearRampToValueAtTime(0, t + hurry);
                e.stopAt = t + hurry + .1;
            }
        leaving.push(old);
    }
    now = next;
    begin(now, !!old);
    const past = heardDraws[now.style] = heardDraws[now.style] || [];
    past.push(now.song.edit.draws), past.length > 12 && past.shift();
    next = null, fill();
    old && typeof djSongChanged == 'function' && djSongChanged(); // (the visuals: Auto visual moves on)
    return true;
}

function tick()
{
    now && fill(); // (until the first song plays, start sees to its own)
    if (now && !paused && context.currentTime > endOf(now) - fade)
        handOver();
    // songs that have faded out let go of their audio (their notes scroll on, off the screen)
    for (let i = leaving.length; i--;)
        if (context.currentTime >= leaving[i].stopAt)
        {
            leaving[i].stoppedTime = leaving[i].music.time, leaving[i].stoppedAt = context.currentTime;
            trails.push(leaving[i]);
            leaving[i].music.stop();
            leaving[i].gain.disconnect();
            leaving.splice(i, 1);
        }
    // (and are let go: only the notes visual draws them, and it may not be the one showing)
    for (let i = trails.length; i--;)
        context.currentTime - trails[i].stoppedAt > 12 && trails.splice(i, 1);
    showSub();
}

///////////////////////////////////////////////////////////////////////////////
// the visualiser

const canvas = $('view'), c = canvas.getContext('2d'), freq = new Uint8Array(analyser.frequencyBinCount);
let glow = 0;

// the scrolling notes: the first of the visuals (dj-visuals.js), drawn on the 2D canvas, sized by the kit
function drawNotesView(state)
{
    const w = canvas.width, h = canvas.height, dpr = state.dpr, hue = state.hue;

    // the room: dark, lit a little by the kick (which fades by the clock, not by the frame: a fast screen's was gone sooner)
    glow *= .9**(state.dt*60);
    state.calm && (glow = 0);
    const bg = c.createRadialGradient(w/2, h*.55, 0, w/2, h*.55, Math.max(w, h)*.75);
    bg.addColorStop(0, `hsl(${hue} 60% ${8 + glow*14}%)`);
    bg.addColorStop(1, '#05040a');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);

    if (!now)
        return;
    const span = state.calm ? 15 : 6, lead = .3, x0 = w*lead, top = h*.18;
    c.globalCompositeOperation = 'lighter';
    // the songs fading out and stopped draw first, only the notes they had begun: those
    // scroll on off the left edge (a stopped song with none left in view is let go)
    for (const e of leaving)
        drawNotes(e, true, w, h, span, lead);
    for (let i = trails.length; i--;)
        drawNotes(trails[i], true, w, h, span, lead) || trails.splice(i, 1);
    drawNotes(now, false, w, h, span, lead);

    // the now line
    c.globalAlpha = .5;
    c.fillStyle = `hsl(${hue} 90% 70%)`;
    c.fillRect(x0 - dpr, top*.8, 2*dpr, h*.98 - top*.8);

    drawSpectrum(w, h, hue, state.freq);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
}

// a song's notes on the scrolling roll; returns how many were in view
// (begun: only the notes that have started, for a song on its way out)
function drawNotes(entry, begun, w, h, span, lead)
{
    const music = entry.music;
    // (a song still baking has its notes already: entry.layout, from begin)
    const notes = music && entry.length !== undefined && (music.notes || entry.layout.notes);
    if (!notes)
        return 0;
    const dpr = Math.min(2, devicePixelRatio || 1), song = entry.song, rate = musicRate, x0 = w*lead, pxs = w/span,
        drumLanes = h*.16, top = h*.18, bottom = h*.8 - drumLanes, back = lead*span, ahead = span*(1 - lead);

    // where the song is: its own clock while it plays, carried on by the audio clock once stopped
    const t = music.playing ? music.time : entry.stoppedTime !== undefined ? entry.stoppedTime + context.currentTime - entry.stoppedAt : 0;
    // the pitched notes' range, for their heights (once a song)
    if (!entry.range)
    {
        let lo = Infinity, hi = -Infinity;
        for (const n of notes)
            if (!drumTypes.has(song.instruments[n.inst].type))
                lo = Math.min(lo, n.pitch), hi = Math.max(hi, n.pitch);
        lo == Infinity && (lo = 0, hi = 12);
        entry.range = [lo, Math.max(hi, lo + 12)];
    }
    const [lo, hi] = entry.range;

    // which notes are in view: the song loops, so look round the loop both ways
    // (wrapped: the song has played past its end once, so its clock has gone round to the loop's start)
    const loopStart = entry.loopStart, loopLength = entry.length - loopStart, wrapped = music.playing && context.currentTime - entry.start - (music.stalled || 0) >= entry.length;
    const at = (noteTime, dur) =>
    {
        let d = noteTime - t;
        if (music.playing && noteTime >= loopStart && loopLength > 0) // (a stopped song never comes round again)
        {
            // a loop note wholly gone off the left comes round again ahead
            if (d + dur < -back)
                d += loopLength;
            // just after the clock wraps to the loop's start, the loop's last notes are still trailing
            else if (wrapped && d > ahead && d - loopLength + dur >= -back)
                d -= loopLength;
        }
        return d;
    };

    // begun: only notes that had started by now, or for a stopped song by when it stopped
    const last = !begun ? ahead : music.playing ? 0 : entry.stoppedTime - t;
    let shown = 0;
    for (const n of notes)
    {
        const inst = song.instruments[n.inst], dur = Math.max(.06, n.length/rate), d = at(n.time/rate, dur);
        if (d > last || d + dur < -back)
            continue;
        ++shown;
        const x = x0 + d*pxs, drum = drumTypes.has(inst.type), h0 = typeHue[inst.type] ?? 200,
            playing = d <= 0 && d + (drum ? .12 : dur) > 0;
        let y, bw, bh;
        if (drum)
        {
            const lane = drumLane[inst.type] ?? -1;
            y = h*.8 + lane*drumLanes/8;
            bw = Math.max(3*dpr, .08*pxs);
            bh = drumLanes/9;
        }
        else
        {
            y = bottom - (n.pitch - lo)/(hi - lo)*(bottom - top);
            bw = Math.max(3*dpr, dur*pxs);
            bh = Math.max(3*dpr, h*.012);
        }
        const fadeIn = Math.min(1, (span*(1 - lead) - d)/1.5), past = d + dur < 0;
        c.globalAlpha = (past ? .35 : .75)*fadeIn*(.5 + .5*n.vel);
        c.fillStyle = `hsl(${h0} 95% ${playing ? 75 : 58}%)`;
        if (playing)
        {
            c.shadowColor = `hsl(${h0} 100% 60%)`;
            c.shadowBlur = 24*dpr;
            !begun && drumLane[inst.type] === 0 && (glow = Math.max(glow, n.vel));
        }
        c.fillRect(x, y - bh/2, bw, bh);
        c.shadowBlur = 0;
    }
    return shown;
}

// the spectrum along the floor
// (freq: the analyser's bins this frame)
function drawSpectrum(w, h, hue, freq)
{
    const bars = 64, gap = w/bars;
    for (let i = 0; i < bars; ++i)
    {
        const lo2 = 1 + (2**(i/bars*9.5)|0), hi2 = 1 + (2**((i + 1)/bars*9.5)|0);
        let v = 0;
        for (let k = lo2; k <= hi2 && k < freq.length; ++k)
            v = Math.max(v, freq[k]);
        v = (v/255)**1.6;
        c.globalAlpha = .18 + .5*v;
        c.fillStyle = `hsl(${(hue + i*3)%360} 95% 60%)`;
        c.fillRect(i*gap, h - v*h*.12, gap*.7, v*h*.12);
    }
}

///////////////////////////////////////////////////////////////////////////////
// wiring

$('styles').innerHTML = styleKeys.map(k => `<button data-style=${k}>${musicStyles[k].name}</button>`).join('');
// (the buttons stay: made anew, the one just pressed lost the keyboard's place)
function showStyles()
{
    for (const b of $('styles').querySelectorAll('button'))
        b.classList.toggle('on', enabled.has(b.dataset.style)), b.setAttribute('aria-pressed', enabled.has(b.dataset.style));
}
$('styles').onclick = e =>
{
    const k = e.target.dataset.style;
    if (!k)
        return;
    enabled.has(k) ? enabled.size > 1 && enabled.delete(k) : enabled.add(k);
    saveStyles();
    showStyles();
    // (songs made ahead in a style switched off are let go, so Next never brings one)
    if (now)
    {
        later = later.filter(e => enabled.has(e.style) || drop(e));
        next && !enabled.has(next.style) && (drop(next), next = null);
        fill();
    }
    // (on the start screen, song #1 is drawn already: a style switched off draws it again, from the lit ones)
    if (!$('start').hidden && first && !enabled.has(first.style))
        try { drawFirst(); } catch (e) { first = null; }
};

// the sound as the page wants it: running, unless it is paused. A browser takes a moment over each change, drops a resume
// made before a suspend has taken effect (Chrome), and stops the sound by itself (a phone call), so one is asked for only
// where the two differ, and looked at again whenever the state changes, at a click or a key, and when the page is back in sight
function keepSound()
{
    const running = context.state == 'running';
    running == paused && (paused ? context.suspend() : context.resume()).catch(() => {}); // (refused: until the next of those)
}
context.onstatechange = keepSound;
for (const type of ['pointerdown', 'keydown'])
    addEventListener(type, keepSound);
document.addEventListener('visibilitychange', keepSound);

function start()
{
    $('start').hidden = true;
    document.body.classList.toggle('waiting', false);
    keepSound();
    // (song #1 in a style no longer lit is let go: bakeNext draws from the lit ones; Overnight 11, #9)
    next = bakeNext(1.5, first && enabled.has(first.style) ? first : undefined);
    first = null;
    showSub();
    // the first song starts as soon as its opening is baked
    const wait = setInterval(() => next.ready ? (clearInterval(wait), handOver()) : next.failed && mayDraw() && (drop(next), next = bakeNext(1.5)), 50);
}

function pause()
{
    if (!now) // (nothing is playing yet: the first song is still on its way)
        return;
    paused = !paused;
    keepSound();
    $('pause').textContent = paused ? 'Play' : 'Pause';
    $('pause').classList.toggle('on', paused);
}

// skip: the next song now, also in the middle of a change, if its opening is baked (otherwise as soon as it is)
function skip()
{
    if (!now)
        return;
    paused && pause(); // (Next while paused plays the next song)
    now.skipAt = Math.min(now.skipAt ?? Infinity, context.currentTime + fade);
    handOver() || showSub();
}

// (off, like the bench's Save song, until the song format settles: restore its button in dj.html and its onclick line)
function save()
{
    if (!now)
        return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(now.song)], { type: 'application/json' }));
    a.download = now.song.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}

// (an iPhone's browsers have no full screen: neither the button nor its key is shown there)
const canFull = !!document.documentElement.requestFullscreen && document.fullscreenEnabled;
const full = () => canFull && (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}));
$('full').hidden = $('fullkey').hidden = !canFull;

// the lit styles are remembered, and so are the styles that choice has seen (djKnown): a style
// added since (a new genre) starts lit, and a style the user switched off stays off.
// A djStyles saved before djKnown existed (overnight 10) saw the DJ's first seven styles: those it
// left out were switched off (Overnight 11: it once counted only its own as seen, so they came back on)
const djLegacyStyles = ['techno', 'synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'piano'];
function saveStyles()
{
    try { localStorage.djStyles = [...enabled].join(); localStorage.djKnown = styleKeys.join(); } catch (e) {}
}
try
{
    const saved = (localStorage.djStyles || '').split(',').filter(k => musicStyles[k]);
    if (saved.length)
    {
        const known = new Set(localStorage.djKnown ? localStorage.djKnown.split(',') : [...djLegacyStyles, ...saved]);
        enabled = new Set([...saved, ...styleKeys.filter(k => !known.has(k))]);
        saveStyles();
    }
}
catch (e) {}

$('start').onclick = start;
$('pause').onclick = pause;
$('skip').onclick = skip;
$('full').onclick = full;
onkeydown = e =>
{
    if (e.ctrlKey || e.metaKey || e.altKey) // (the browser's own: Ctrl+F finds)
        return;
    // (a button the keyboard has come to answers Space itself; the start screen is one big button, and any other place is the page's)
    const button = e.target.closest && e.target.closest('button'), ours = e.code == 'Space' && (!button || button == $('start'));
    (ours || button && e.code == 'Enter' && e.repeat) && e.preventDefault();
    if (e.repeat) // (a key held acts once)
        return;
    if (ours) $('start').hidden ? pause() : start();
    if (e.code == 'KeyN') skip();
    if (e.code == 'KeyF') full();
};

// (a button pressed with a mouse or a finger gives the keys back to the page: only the keyboard's own way to it keeps them there)
addEventListener('click', e =>
{
    const button = e.detail && e.target.closest && e.target.closest('button');
    button && button.blur();
});

// while the start screen shows: the first song is drawn and its sample packs fetched first, then
// every other pack, so a click plays song #1 on its samples at once (start waits a moment for any
// still on their way); songs baked before a pack arrives play its DSP fallback
// (a style toggle on the start screen that switches song #1's style off draws it again: Overnight 11, #9)
let first = null;
// draw song #1 from the lit styles; returns its packs' loads
function drawFirst()
{
    const keys = [...enabled], style = keys[Math.random()*keys.length|0] || 'techno';
    first = { style, song: freshSong(style) };
    return musicWantPacks(first.song);
}
setTimeout(() =>
{
    const rest = () =>
        musicWantPacks({ instruments: Object.keys(instrumentTypes).filter(t => instrumentTypes[t].sampled).map(type => ({ type })) });
    try
    {
        if ($('start').hidden) // (clicked already: start drew its own)
            return rest();
        Promise.allSettled(drawFirst()).then(rest);
    }
    catch (e)
    {
        first = null;
        rest();
    }
}, 0);

showStyles();
setInterval(tick, 200);
