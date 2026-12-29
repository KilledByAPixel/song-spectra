'use strict';

///////////////////////////////////////////////////////////////////////////////
// dj-filter.js - DJ mode's filter: one control over the whole mix, played by hand
//
// The middle is off. To the left the highs close, down to a deep muffle; to the right the bass
// goes, up to a thin sound. Press and drag on the picture (left and right sweeps, up and down
// sets how sharply it rings), or use the slider or the left and right arrow keys; let go and it
// glides back open. Hold (or Shift while letting go) keeps it; a double click or tap opens it.
//
// The sound: two ways from the songs to the speakers, side by side. dry is the mix untouched;
// wet goes through four filters, two low-pass and two high-pass (24 dB an octave each way).
// Only one is heard, but for some 20 ms as the control leaves or reaches the middle, so in the
// middle the sound is exactly the songs'.
// A filter that rings is louder at its cutoff: wet is turned down as the ringing goes up, and
// a soft ceiling rounds off what is left over .9 (no compressor: its look-ahead would delay wet
// against dry, and its make-up gain would lift it).
// The pair not in use rests just past hearing, at djFilterLow and djFilterHigh, never at 0 Hz or
// half the sample rate: there a browser takes the filter out at once, and the sound jumped (up to
// twice full level) as the control went from one side to the other.
//
// Called from: dj.html, after dj.js (context, master, analyser, $, now) and dj-visuals.js.
///////////////////////////////////////////////////////////////////////////////

const djFilterDead = .025; // the middle: this near it, the filter is off
const djFilterLow = 10, djFilterHigh = 20000; // where the high-pass and the low-pass rest, in Hz
const djFilterRing = 11; // the most the ringing adds, in dB (a biquad's Q is in dB for these types)

// what the filters are set to with the control at x (-1 to 1) and the ringing at ring (0 to 1)
function djFilterAt(x, ring, sampleRate)
{
    const u = Math.max(0, Math.abs(x) - djFilterDead)/(1 - djFilterDead), open = Math.min(djFilterHigh, sampleRate*.45);
    return {
        on: Math.abs(x) > djFilterDead,
        low: x < 0 ? Math.min(open, 18000*(120/18000)**u) : open,
        high: x > 0 ? 30*(4500/30)**u : djFilterLow,
        lowQ: 2.3 + (x < 0 ? djFilterRing*ring : 0), highQ: 2.3 + (x > 0 ? djFilterRing*ring : 0), // (only the side in use rings)
        level: .84*10**(-.55*djFilterRing*ring/20),
    };
}

// the filter between two nodes of a context (an OfflineAudioContext too: tools/studio/filter-check.js)
function djFilterMake(ctx, from, to)
{
    const biquad = (type, frequency, q) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = frequency; f.Q.value = q; return f; };
    const open = djFilterAt(0, 0, ctx.sampleRate).low, dry = ctx.createGain(), wet = ctx.createGain(), mute = ctx.createGain(), ceiling = ctx.createWaveShaper(),
        chain = [biquad('lowpass', open, 2.3), biquad('lowpass', open, -5.3), biquad('highpass', djFilterLow, 2.3), biquad('highpass', djFilterLow, -5.3)];
    // the ceiling: straight to .9, then rounded, never over .985 (its middle point is 0: silence stays silence)
    const n = 4097, curve = new Float32Array(n);
    for (let i = 0; i < n; ++i)
    {
        const v = (i/(n - 1)*2 - 1)*2, a = Math.abs(v); // (what comes in is halved first, so -2 to 2 is covered)
        curve[i] = a < .9 ? v : Math.sign(v)*(.9 + .085*Math.tanh((a - .9)/.085));
    }
    ceiling.curve = curve;
    mute.gain.value = 0;
    from.connect(dry), dry.connect(to);
    [from, ...chain, wet, ceiling, mute, to].reduce((a, b) => (a.connect(b), b));
    const set = (x, ring, t = ctx.currentTime, slow = .015) =>
    {
        const s = djFilterAt(x, ring, ctx.sampleRate), go = (param, v, c = slow) => param.setTargetAtTime(v, t, c);
        go(chain[0].frequency, s.low), go(chain[1].frequency, s.low), go(chain[2].frequency, s.high), go(chain[3].frequency, s.high);
        go(chain[0].Q, s.lowQ), go(chain[2].Q, s.highQ);
        go(wet.gain, s.level/2);
        // (a straight line, so that the way not in use ends at exactly 0, and dry at exactly 1)
        // (where the line stands is reckoned, never read: a browser may say what was last set, not where a ramp is)
        if (s.on != set.on)
        {
            const v = s.on ? 1 : 0, at = set.from + (set.to - set.from)*Math.min(1, Math.max(0, (t - set.since)/.02));
            for (const [g, a, b] of [[dry.gain, 1 - at, 1 - v], [mute.gain, at, v]])
                g.cancelScheduledValues(t), g.setValueAtTime(a, t), g.linearRampToValueAtTime(b, t + .02);
            set.from = at, set.to = v, set.since = t;
        }
        set.on = s.on;
    };
    set.on = false, set.from = set.to = set.since = 0;
    wet.gain.value = .42;
    return { set, chain, wet };
}

///////////////////////////////////////////////////////////////////////////////
// the control

master.disconnect(analyser);
const djFilter = djFilterMake(context, master, analyser);
const djF = { x: 0, ring: .25, hold: false, held: false, key: 0, drag: null, tap: 0, shown: 0, clock: 0 }; // (held: a hand is on it)
const djFilterCanvas = $('fx'), djFilterC = djFilterCanvas.getContext('2d');

// put the control at x with this much ringing
function djFilterSet(x, ring = djF.ring)
{
    djF.x = Math.max(-1, Math.min(1, x)), djF.ring = Math.max(0, Math.min(1, ring));
    djFilter.set(djF.x, djF.ring);
    $('filter').value = Math.round(djF.x*100);
    $('filter').setAttribute('aria-valuetext', Math.abs(djF.x) <= djFilterDead ? 'off' : `${djF.x < 0 ? 'highs' : 'bass'} cut ${Math.round(Math.abs(djF.x)*100)}%`);
}

function djFilterHold(on)
{
    djF.hold = !!on;
    $('hold').classList.toggle('on', djF.hold);
    $('hold').setAttribute('aria-pressed', djF.hold);
}

// a hand lets go: it glides back open, unless Hold (or Shift) keeps it there
function djFilterLetGo(shift)
{
    djF.held = false;
    shift && Math.abs(djF.x) > djFilterDead && djFilterHold(true);
}
function djFilterOpen()
{
    djFilterHold(false), djF.held = false;
}

// each frame: the arrow keys move it, and with no hand on it, it glides to the middle in about half a second
function djFilterFrame(clock)
{
    requestAnimationFrame(djFilterFrame);
    const dt = Math.min(.05, Math.max(0, (clock - djF.clock)/1e3));
    djF.clock = clock;
    if (djF.key)
        djFilterSet(djF.x + djF.key*dt*.9);
    else if (!djF.held && !djF.hold && djF.x)
    {
        const x = djF.x*Math.exp(-dt*7);
        djFilterSet(Math.abs(x) <= djFilterDead ? 0 : x);
    }
    djF.shown += ((Math.abs(djF.x) > djFilterDead ? 1 : 0) - djF.shown)*(1 - Math.exp(-dt*9));
    djFilterDraw();
}
// (a page out of sight gets no frames: let go there, it opens at once)
document.addEventListener('visibilitychange', () => document.hidden && (djF.key = 0, djF.drag = null, djF.held = false, djF.hold || djFilterSet(0)));

// the curve: how much of each pitch comes through, low on the left, drawn over the picture (hidden controls or not)
const djFilterN = 160, djFilterHz = Float32Array.from({ length: djFilterN }, (_, i) => 30*600**(i/(djFilterN - 1)));
function djFilterDraw()
{
    const el = djFilterCanvas, g = djFilterC;
    if (djF.shown < .01)
        return el.style.display == 'none' || (el.style.display = 'none');
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.max(1, innerWidth*dpr|0), h = Math.max(1, innerHeight*dpr|0);
    el.style.display = 'block';
    el.width != w || el.height != h ? (el.width = w, el.height = h) : g.clearRect(0, 0, w, h);
    const total = new Float32Array(djFilterN).fill(1), mag = new Float32Array(djFilterN), phase = new Float32Array(djFilterN);
    for (const f of djFilter.chain)
        f.getFrequencyResponse(djFilterHz, mag, phase), mag.forEach((m, i) => total[i] *= isFinite(m) ? m : 1);
    // (0 dB two fifths down the picture, +12 dB near its top, -36 dB at the floor)
    const y = m => h*Math.min(1.02, Math.max(.06, .4 - 20*Math.log10(Math.max(1e-4, m))/36*.6)), hue = now ? now.hue ?? 190 : 190;
    const line = new Path2D;
    total.forEach((m, i) => line[i ? 'lineTo' : 'moveTo'](i/(djFilterN - 1)*w, y(m)));
    const under = new Path2D(line);
    under.lineTo(w, h), under.lineTo(0, h), under.closePath();
    g.globalAlpha = djF.shown;
    const shade = g.createLinearGradient(0, h*.1, 0, h);
    shade.addColorStop(0, `hsl(${hue} 90% 65% / .2)`), shade.addColorStop(1, `hsl(${hue} 90% 60% / 0)`);
    g.fillStyle = shade, g.fill(under);
    g.lineJoin = 'round';
    for (const [width, color] of [[14, `hsl(${hue} 95% 60% / .12)`], [6, `hsl(${hue} 95% 65% / .3)`], [2, `hsl(${hue} 100% 88%)`]])
        g.lineWidth = width*dpr, g.strokeStyle = color, g.stroke(line);
    g.globalAlpha = 1;
}

///////////////////////////////////////////////////////////////////////////////
// hands: the picture, the slider, the keys

// press and drag on the picture (not on a button, a link or the start screen). A press moves nothing by itself: the filter
// follows from where it stands, 45% of the picture's width from the middle to an end, and a press that hardly moves is a tap
const djFilterSlop = 6;
addEventListener('pointerdown', e =>
{
    if (djF.drag || e.button || !$('start').hidden || !(e.target instanceof Element) || e.target.closest('button, a, input, label'))
        return;
    djF.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: djF.x, ring: djF.ring, on: false };
});
addEventListener('pointermove', e =>
{
    const d = djF.drag;
    if (!d || d.id != e.pointerId)
        return;
    if (!d.on)
    {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < djFilterSlop)
            return;
        d.on = djF.held = true, d.x = e.clientX, d.y = e.clientY, d.from = djF.x; // (it may have glided on since the press)
    }
    djFilterSet(d.from + (e.clientX - d.x)/(innerWidth*.45), d.ring - (e.clientY - d.y)/(innerHeight*.5));
});
for (const type of ['pointerup', 'pointercancel'])
    addEventListener(type, e =>
    {
        const d = djF.drag;
        if (!d || d.id != e.pointerId)
            return;
        djF.drag = null;
        if (d.on)
            return djFilterLetGo(e.shiftKey);
        if (type == 'pointercancel')
            return;
        // a tap: it brings back video mode's button, and the second of two opens the filter
        djVideo && djPeek(true);
        const t = performance.now();
        t - djF.tap < 350 ? (djF.tap = 0, djFilterOpen()) : djF.tap = t;
    });

$('filter').oninput = e => (djF.held = true, djFilterSet(e.target.value/100));
// (after a mouse the keys are the page's again; a keyboard keeps its place)
let djFilterKeyed = false;
$('filter').addEventListener('pointerdown', () => djFilterKeyed = false), $('filter').addEventListener('keydown', () => djFilterKeyed = true);
$('filter').onchange = () => (djFilterKeyed || $('filter').blur(), djFilterLetGo());
$('filter').ondblclick = djFilterOpen;
$('hold').onclick = () => djFilterHold(!djF.hold);

const djFilterKeys = { ArrowLeft: -1, ArrowRight: 1 };
addEventListener('keydown', e =>
{
    if (!djFilterKeys[e.code] || e.ctrlKey || e.metaKey || e.altKey || !$('start').hidden)
        return;
    e.preventDefault(); // (the slider's own steps too)
    djF.key = djFilterKeys[e.code];
});
addEventListener('keyup', e =>
{
    if (djFilterKeys[e.code] && djF.key == djFilterKeys[e.code])
        djF.key = 0, djFilterLetGo(e.shiftKey);
});
addEventListener('blur', () => djF.key = 0);

djFilterHold(false), djFilterSet(0), requestAnimationFrame(djFilterFrame);
