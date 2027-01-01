'use strict';

///////////////////////////////////////////////////////////////////////////////
// covers.js - Song Spectra Records: an album's cover, drawn in code from a seed
//
// coverDraw(canvas, { seed, kind, palette, letters, band, title }): draws the cover to fill a square canvas. The same choices give the same picture.
//   kind: one of coverKinds; palette: one of coverPalettes; letters: one of coverLetters (how the names are set); font: one of coverFontList. Any left out is drawn from the seed.
//   returns the choices made.
//
// Load fonts.js first, and wait for its coverFontsLoad.
//
// Everything is drawn on a square of 1000 units. A kind draws the picture, then the names are set where the letters say, in the palette's colour that
// stands out most from what is under them, then paper grain and wear go over all of it.
//
// A cover is the same at every size: whatever is chosen by looking at the picture drawn so far is chosen on one of coverJudged pixels (coverInk; the attractor).
///////////////////////////////////////////////////////////////////////////////

// dark to light; accent: a colour for one strong thing
const coverPalettes =
{
    dusk:   { ink: ['#0b1026', '#2b2d6e', '#a03d8f', '#ff7a59', '#ffd9a0'], accent: '#ff7a59' },
    lagoon: { ink: ['#06262e', '#0f5c63', '#2fa59a', '#f2b950', '#f7ecd0'], accent: '#f2b950' },
    rust:   { ink: ['#2a1313', '#7c2e1f', '#c8613a', '#e8b07a', '#f6e7cf'], accent: '#c8613a' },
    press:  { ink: ['#141414', '#4a4a48', '#9a9a94', '#d6d4cb', '#f4f1e8'], accent: '#d8322a' },
    forest: { ink: ['#13211a', '#2f4f3a', '#7c9a5e', '#d9c77e', '#f3eeda'], accent: '#e2793f' },
    ice:    { ink: ['#0d1b2a', '#33597d', '#7fb2cf', '#cfe5ee', '#f7fbfc'], accent: '#f26b5b' },
    candy:  { ink: ['#2b1240', '#6a2a8c', '#ff4f9a', '#ffb03b', '#fff1d6'], accent: '#27c4c0' },
    acid:   { ink: ['#0d0d0d', '#21401a', '#5fae1c', '#d9f23a', '#f5f5ee'], accent: '#d9f23a' },
    cobalt: { ink: ['#08134a', '#1b3fd1', '#6f9bff', '#ffb9a8', '#f4f0e6'], accent: '#ff5b3e' },
    plum:   { ink: ['#1c0f1e', '#4e2340', '#9b4a63', '#e2a08a', '#f8e5d7'], accent: '#e8c15a' },
    sand:   { ink: ['#332c22', '#87765a', '#c6b087', '#e6d8b8', '#f8f2e4'], accent: '#2f6f73' },
    mint:   { ink: ['#12323a', '#3a8c84', '#9bd6bd', '#ffb38a', '#fff6ea'], accent: '#ef6f5a' },
    ember:  { ink: ['#1a0a0a', '#6b0f16', '#d3222a', '#f28f3b', '#f9eadb'], accent: '#f28f3b' },
    lilac:  { ink: ['#221d3b', '#5c4f94', '#a99bd8', '#f0b7c9', '#fbf0f2'], accent: '#f2d45c' },
    primary:   { ink: ['#14213d', '#1d4ea8', '#e63027', '#f7c325', '#f6efdc'], accent: '#f7c325' }, // red, blue, yellow
    kelly:     { ink: ['#062a1b', '#0b7a43', '#3fbf74', '#bfe8c7', '#f5fbf2'], accent: '#f4d21f' }, // bright greens
    seventies: { ink: ['#2b1a10', '#6b4423', '#b5722a', '#dcae3f', '#f3e6c8'], accent: '#2f8f83' }, // brown, mustard, teal
    gold:      { ink: ['#0c0b09', '#2e2a20', '#7d6a35', '#d4af4f', '#f5ecd2'], accent: '#e9c46a' }, // black and gold
    blueprint: { ink: ['#0a2a66', '#1550b0', '#5c93de', '#bcd6f5', '#ffffff'], accent: '#ffd23f' }, // blue and white
    lemon:     { ink: ['#1d1d1b', '#6a6412', '#cdbb00', '#ffe21a', '#fffbe0'], accent: '#1b63d8' }, // yellow and black
    peacock:   { ink: ['#041f2c', '#06506b', '#0a9396', '#5fd068', '#eefbe6'], accent: '#3a5bff' }, // petrol, green, blue
    slate:     { ink: ['#1b242c', '#3f5261', '#7d93a3', '#c3d0d8', '#f3f6f7'], accent: '#ff8a1f' }, // cool grey, one orange
    chrome:    { ink: ['#0a0a0a', '#3b3b3b', '#8a8a8a', '#cfcfcf', '#ffffff'], accent: '#1f5bff' }, // no colour but one blue
    choco:     { ink: ['#20130f', '#4a2c24', '#8a6552', '#8fd6bd', '#eefaf3'], accent: '#8fd6bd' }, // brown and mint
    sky:       { ink: ['#123a5c', '#2f7fc1', '#7cc4ee', '#cdeaf8', '#fffdf2'], accent: '#ffc928' }, // a clear day
    olive:     { ink: ['#1c2112', '#4a5426', '#8b9440', '#c9c98a', '#f4f1dc'], accent: '#b5482f' }, // army green, brick
    garden:    { ink: ['#17203a', '#3d4f9b', '#8e7cc3', '#9fce8e', '#f3f7e6'], accent: '#f3e36b' }, // violet-blue and leaf
    voltage:   { ink: ['#070a12', '#10324a', '#00a6c8', '#37f0e0', '#eaffff'], accent: '#37f0e0' }, // black and cyan
};

// ---- small tools ----

// a seeded random source: r(), r.of(list), r.at(low, high), r.int(low, high)
function coverRandom(seed)
{
    let s = seed*2654435761 >>> 0 || 1;
    const r = () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296; };
    r.of = list => list[Math.floor(r()*list.length)], r.at = (a, b) => a + r()*(b - a), r.int = (a, b) => Math.floor(r.at(a, b + 1));
    return r;
}
const coverRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const coverMix = (a, b, t) => { const x = coverRgb(a), y = coverRgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v)*Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')).join(''); };
const coverFade = (hex, a) => `rgba(${coverRgb(hex).join()},${a})`;
// along a list of colours, t 0 to 1
const coverRamp = (list, t) => { const x = Math.max(0, Math.min(.9999, t))*(list.length - 1), i = Math.floor(x); return coverMix(list[i], list[i + 1], x - i); };
// smooth noise, about 0 to 1, a feature a unit
function coverNoise(r)
{
    const table = Float32Array.from({ length: 4096 }, r), at = (x, y) => table[(x*73 + y*179 + (x*y & 31)*7) & 4095];
    const one = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u*u*(3 - 2*u), b = v*v*(3 - 2*v); return (at(i, j)*(1 - a) + at(i + 1, j)*a)*(1 - b) + (at(i, j + 1)*(1 - a) + at(i + 1, j + 1)*a)*b; };
    return (x, y, octaves = 3) => { let sum = 0, all = 0; for (let k = 0, w = 1, f = 1; k < octaves; ++k, w *= .5, f *= 2) sum += w*one(x*f + 40 + k*17.3, y*f + 40 + k*9.1), all += w; return sum/all; };
}
const coverLinear = (g, x0, y0, x1, y1, stops) => { const f = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => f.addColorStop(i/(stops.length - 1), c)); return f; };
const coverRadial = (g, x, y, r0, r1, stops) => { const f = g.createRadialGradient(x, y, r0, x, y, r1); stops.forEach((c, i) => f.addColorStop(i/(stops.length - 1), c)); return f; };
const coverDisc = (g, x, y, r, fill) => { g.fillStyle = fill, g.beginPath(), g.arc(x, y, r, 0, 7), g.fill(); };
const coverSheet = size => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
// a picture made a dot at a time: at(x, y) gives [r, g, b], x and y in units
function coverDots(g, at, size = 1000)
{
    const c = coverSheet(size), d = c.getContext('2d'), image = d.createImageData(size, size), k = 1000/size;
    for (let y = 0, i = 0; y < size; ++y) for (let x = 0; x < size; ++x, i += 4) { const v = at(x*k, y*k); image.data[i] = v[0], image.data[i + 1] = v[1], image.data[i + 2] = v[2], image.data[i + 3] = 255; }
    d.putImageData(image, 0, 0), g.drawImage(c, 0, 0, 1000, 1000);
}

// ---- the kinds: (g, r, p, accent, { band, title, top }), top: how far down the names come, so the picture keeps out of their way ----

const coverKinds =
{
    // a big sun going down behind hills or into water
    sun(g, r, p)
    {
        const horizon = r.at(610, 720), x = r.of([500, 500, r.at(300, 700)]), size = r.at(190, 290), y = horizon - size*r.at(.25, .8), water = r() < .6, slats = water && r() < .7, noise = coverNoise(r);
        g.fillStyle = coverLinear(g, 0, 0, 0, horizon, [p[0], p[1], p[2], p[3]]), g.fillRect(0, 0, 1000, 1000);
        for (let i = 0; i < 90; ++i) g.fillStyle = coverFade(p[4], r()*.7), g.fillRect(r()*1000, r()*horizon*.5, r.at(1.5, 3.5), r.at(1.5, 3.5));
        coverDisc(g, x, y, size*2.2, coverRadial(g, x, y, size*.6, size*2.2, [coverFade(p[3], .55), coverFade(p[3], 0)]));
        const c = coverSheet(1000), d = c.getContext('2d');
        coverDisc(d, x, y, size, coverLinear(d, 0, y - size, 0, y + size, [p[4], p[3], p[2]]));
        if (slats) { d.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 7; ++k) d.fillRect(0, y + size*(k*.15 - .05), 1000, size*(.018 + k*.012)); }
        g.drawImage(c, 0, 0);
        const ridge = (base, tall, rough, colour) => { g.fillStyle = colour, g.beginPath(), g.moveTo(0, 1000); for (let i = 0; i <= 200; ++i) g.lineTo(i*5, base - tall*noise(i*rough, base*.01, 4)); g.lineTo(1000, 1000), g.fill(); };
        if (water)
        {
            ridge(horizon + 8, 90, .035, coverMix(p[1], p[2], .3));
            g.fillStyle = coverLinear(g, 0, horizon, 0, 1000, [p[2], p[1], p[0]]), g.fillRect(0, horizon, 1000, 400);
            const up = horizon - y, deep = 1000 - horizon;
            for (let v = 7; v < deep; v += 11)
            {
                const t = v/deep, half = v < up ? Math.sqrt(size*size - (up - v)**2) : size; g.fillStyle = coverFade(r() < .6 ? p[4] : p[3], .9 - .55*t);
                for (let u = -half + r.at(-7, 7); u < half - 6;) { const w = Math.min(half + r.at(-7, 7) - u, half*r.at(.25, 1.5 - .8*t)); w > 4 && g.fillRect(x + u, horizon + v, w, 4.5), u += w + r.at(8, 16 + 60*t); }
            }
        }
        else
            for (let k = 0; k < 4; ++k) ridge(horizon + 40 + k*75, 210 - k*20, .022 + k*.007, coverMix(coverMix(p[1], p[2], .5), p[0], .15 + k*.28));
    },
    // a map's height lines
    contour(g, r, p)
    {
        const noise = coverNoise(r), light = r() < .5, levels = r.int(13, 20), hills = Array.from({ length: 3 }, () => [r()*1000, r()*1000, r.at(180, 380), r.at(-.5, .7)]), ramp = (light ? [p[4], p[3], p[2]] : [p[0], p[1], p[2]]).map(coverRgb), line = coverRgb(light ? p[0] : p[3]);
        const n = 1001, field = new Float32Array(n*n), high = (x, y) => noise(x*.0032, y*.0032, 2) + hills.reduce((s, [a, b, w, h]) => s + h*Math.exp(-((x - a)**2 + (y - b)**2)/w/w), 0)*.6;
        for (let y = 0; y < n; ++y) for (let x = 0; x < n; ++x) field[y*n + x] = high(x, y);
        let low = 9, top = -9; for (const v of field) low = Math.min(low, v), top = Math.max(top, v);
        coverDots(g, (x, y) =>
        {
            const i = (y|0)*n + (x|0), v = (field[i] - low)/(top - low)*levels, slope = Math.hypot(field[i + 1] - field[i], field[i + n] - field[i])/(top - low)*levels + 1e-5, k = Math.floor(v), near = Math.min(v - k, k + 1 - v)/slope, wide = k%5 == 0 && v - k < .5 || k%5 == 4 && v - k > .5 ? 2.6 : 1.3,
                on = Math.max(0, Math.min(1, wide - near + .5))*.85, t = k/levels*2, a = ramp[Math.min(1, t|0)], b = ramp[Math.min(1, t|0) + 1], u = Math.min(1, t - Math.min(1, t|0));
            return [0, 1, 2].map(c => (a[c] + (b[c] - a[c])*u)*(1 - on) + line[c]*on);
        });
    },
    // quarter circles, half circles and discs on a grid
    arcs(g, r, p, accent)
    {
        const n = r.of([3, 4, 5]), s = 1000/n, ground = p[4], colours = [p[0], p[1], p[2], p[3], accent], pick = not => { let c; do c = r.of(colours); while (c == not); return c; };
        g.fillStyle = ground, g.fillRect(0, 0, 1000, 1000);
        for (let j = 0; j < n; ++j) for (let i = 0; i < n; ++i)
        {
            const back = r() < .35 ? ground : pick(), front = r() < .2 && back != ground ? ground : pick(back), what = r.int(0, 6);
            g.save(), g.translate((i + .5)*s, (j + .5)*s), g.rotate(r.int(0, 3)*Math.PI/2), g.beginPath(), g.rect(-s/2, -s/2, s + .5, s + .5), g.clip(), g.fillStyle = back, g.fillRect(-s, -s, 2*s, 2*s);
            if (what < 2) coverDisc(g, -s/2, -s/2, s, front);
            else if (what == 2) for (let k = 4; k; --k) coverDisc(g, -s/2, -s/2, s*k/4, k%2 ? back : front);
            else if (what == 3) coverDisc(g, 0, -s/2, s/2, front), coverDisc(g, 0, s/2, s/2, pick(back));
            else if (what == 4) coverDisc(g, 0, 0, s*.5, front), coverDisc(g, 0, 0, s*.2, back);
            else if (what == 5) g.fillStyle = front, g.beginPath(), g.moveTo(-s/2, -s/2), g.lineTo(s/2, -s/2), g.lineTo(-s/2, s/2), g.fill();
            else { g.fillStyle = front; for (let k = 0; k < 4; ++k) g.fillRect(-s/2, -s/2 + k*s/4, s, s/8); }
            g.restore();
        }
    },
    // cut paper: hills in layers, or a hole cut deeper and deeper
    paper(g, r, p, accent, { top })
    {
        const noise = coverNoise(r), hole = r() < .5, dark = r() < .5, list = dark ? [p[0], p[1], p[2], p[3], p[4]] : [p[4], p[3], p[2], p[1], p[0]], n = r.int(5, 7);
        const shade = () => { g.shadowColor = 'rgba(0,0,0,.5)', g.shadowBlur = 34*g.unit, g.shadowOffsetY = 12*g.unit; };
        if (hole)
        {
            const x = r.at(430, 570), y = r.at(420, 560); g.fillStyle = coverRamp(list, 1), g.fillRect(0, 0, 1000, 1000), coverDisc(g, x + r.at(-60, 60), y + r.at(-60, 60), r.at(60, 90), accent);
            for (let k = n - 1; k >= 0; --k)
            {
                g.save(), shade(), g.fillStyle = coverRamp(list, k/n), g.beginPath(), g.rect(-100, -100, 1200, 1200);
                const size = 150 + 330*((n - k)/n)**1.05; for (let a = 0; a <= 160; ++a) { const w = a/160*Math.PI*2, q = size*(.68 + .62*noise(Math.cos(w)*1.3 + 3 + k*.23, Math.sin(w)*1.3 + 3 + k*.17, 2)); g[a ? 'lineTo' : 'moveTo'](x + q*Math.cos(w), y + q*Math.sin(w)); }
                g.closePath(), g.fill('evenodd'), g.restore();
            }
            return;
        }
        g.fillStyle = coverMix(list[0], list[1], .25), g.fillRect(0, 0, 1000, 1000);
        const size = r.at(90, 150), high = Math.max(top + 25 + size, r.at(250, 400)); g.save(), shade(), coverDisc(g, r.at(top == 320 ? 620 : 280, 760), top == 320 ? 290 : high, size, accent), g.restore();
        for (let k = 0; k < n; ++k)
        {
            g.save(), shade(), g.shadowOffsetY = -6*g.unit, g.fillStyle = coverRamp(list, .28 + .72*k/(n - 1)), g.beginPath(), g.moveTo(-60, 1100);
            for (let i = -10; i <= 210; ++i) g.lineTo(i*5, Math.max(430, top + 270) + k*(top == 215 ? 88 : 95) - 230*(noise(i*(.02 + k*.002), k*3.7, 2) - .35)); g.lineTo(1060, 1100), g.fill(), g.restore();
        }
    },
    // a printed picture in dots, two inks a little out of line
    halftone(g, r, p, accent)
    {
        const what = r.of(['ball', 'flower', 'moon', 'wave']), petals = r.int(5, 9), x = r.at(440, 560), y = r.at(420, 560), size = r.at(300, 380), turn = r()*6;
        const light = (px, py) => // (how dark the ink is, 0 to 1)
        {
            const dx = (px - x)/size, dy = (py - y)/size, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) + turn;
            if (what == 'ball') return d > 1 ? .12 + .2*py/1000 : 1 - Math.max(0, -dx*.45 - dy*.6 + Math.sqrt(1 - d*d)*.66);
            if (what == 'moon') return d > 1 ? .72 : Math.hypot(dx + .45, dy + .18) < .86 ? .62 : .04;
            if (what == 'flower') { const edge = .55 + .45*Math.abs(Math.cos(a*petals/2)); return d < .2 ? .95 : d < edge ? .25 + .6*(d/edge)**2 : .06 + .12*py/1000; }
            return .5 + .48*Math.sin(px*.011 + 2.2*Math.sin(py*.007 + turn) + py*.004);
        };
        g.fillStyle = p[4], g.fillRect(0, 0, 1000, 1000);
        const screen = (colour, step, angle, ox, oy, power) => { const c = Math.cos(angle), s = Math.sin(angle); g.fillStyle = colour, g.beginPath(); for (let i = -80; i < 80; ++i) for (let j = -80; j < 80; ++j) { const u = i*step, v = j*step, px = 500 + u*c - v*s, py = 500 + u*s + v*c; if (px < -20 || py < -20 || px > 1020 || py > 1020) continue; const q = step*.72*Math.sqrt(Math.max(0, light(px, py)))**power; q > .8 && (g.moveTo(px + ox + q, py + oy), g.arc(px + ox, py + oy, q, 0, 7)); } g.fill(); };
        const step = r.at(15, 21); g.globalCompositeOperation = 'multiply', screen(accent, step, .26, r.at(5, 9), r.at(-7, 7), .8), screen(p[1], step, 1.05, 0, 0, 1.5), g.globalCompositeOperation = 'source-over';
    },
    // thousands of lines carried along by a slow current
    flow(g, r, p, accent)
    {
        const noise = coverNoise(r), dark = r() < .6, round = r() < .45, twist = r.at(2, 4.5), f = r.at(.0014, .0026), colours = dark ? [p[1], p[2], p[3], p[4]] : [p[0], p[1], p[2], accent];
        g.fillStyle = dark ? p[0] : p[4], g.fillRect(0, 0, 1000, 1000), g.save(), g.lineCap = 'round';
        round && (g.beginPath(), g.arc(500, 500, 370, 0, 7), g.clip());
        for (let i = 0; i < 2300; ++i)
        {
            let x = r.at(-80, 1080), y = r.at(-80, 1080); g.strokeStyle = coverFade(coverRamp(colours, noise(x*.002 + 9, y*.002, 2)*1.5 - .25 + r.at(-.1, .1)), r.at(.35, .95)), g.lineWidth = r.at(.7, 4.2), g.beginPath(), g.moveTo(x, y);
            for (let k = r.int(14, 46); k--;) { const a = noise(x*f, y*f, 2)*Math.PI*twist; x += Math.cos(a)*8, y += Math.sin(a)*8, g.lineTo(x, y); }
            g.stroke();
        }
        g.restore();
    },
    // a city at night over a wet street
    skyline(g, r, p)
    {
        const ground = r.at(720, 800), sky = r() < .5 ? [p[0], p[1], p[2]] : [p[0], p[0], p[1], p[2], p[3]];
        g.fillStyle = coverLinear(g, 0, 0, 0, ground, sky), g.fillRect(0, 0, 1000, 1000);
        const mx = r.at(200, 800), my = r.at(200, 340), ms = r.at(60, 120); coverDisc(g, mx, my, ms*3, coverRadial(g, mx, my, ms*.8, ms*3, [coverFade(p[4], .3), coverFade(p[4], 0)])), coverDisc(g, mx, my, ms, p[4]);
        for (let layer = 0; layer < 3; ++layer)
            for (let x = -20; x < 1000;)
            {
                const w = r.at(45, 125)*(1 + layer*.15), h = r.at(.35, 1)*(500 - layer*110), colour = coverMix(coverMix(p[1], p[2], .5), p[0], .35 + layer*.32), y = ground - h;
                g.fillStyle = colour, g.fillRect(x, y, w, h + 2); r() < .3 && g.fillRect(x + w*.45, y - 50, 4, 52); r() < .3 && g.fillRect(x + w*.2, y - 22, w*.6, 24);
                const pitch = 15 + layer*3, on = r.at(.12, .55); if (layer) for (let v = y + 14; v < ground - 14; v += pitch*1.35) for (let u = x + 8; u < x + w - 11; u += pitch) r() < on && (g.fillStyle = coverFade(r() < .75 ? p[3] : p[4], r.at(.45, 1)), g.fillRect(u, v, pitch*.5, pitch*.62));
                x += w + r.at(-4, layer ? 10 : 2);
            }
        const now = coverSheet(1000), d = now.getContext('2d'); d.drawImage(g.canvas, 0, 0, 1000, 1000);
        g.fillStyle = p[0], g.fillRect(0, ground, 1000, 1000);
        for (let y = 0; y < 1000 - ground; y += 3) { const shift = Math.sin(y*.21)*y*.045 + r.at(-1.5, 1.5)*(1 + y*.02); g.globalAlpha = .62*(1 - y/(1000 - ground)*.75), g.drawImage(now, 0, ground - y*2 - 3, 1000, 3, shift, ground + y, 1000, 3); }
        g.globalAlpha = 1;
    },
    // a cluster of crystals with light behind
    crystal(g, r, p, accent, { top })
    {
        g.fillStyle = coverRadial(g, 500, 520, 40, 760, [coverMix(p[2], p[3], .4), p[1], p[0]]), g.fillRect(0, 0, 1000, 1000);
        for (let i = 0; i < 70; ++i) coverDisc(g, r()*1000, r()*1000, r.at(1, 3.2), coverFade(p[4], r.at(.2, .8)));
        const n = r.int(9, 13), base = r.at(800, 850), shards = Array.from({ length: n }, (_, i) => { const t = (i + .5)/n*2 - 1; return { a: t*1.02 + r.at(-.1, .1), long: r.at(.75, 1.1)*Math.min(640, (base - top - 20)/1.1)*(1 - .52*Math.abs(t)), wide: r.at(46, 92), x: 500 + t*150, z: r() }; }).sort((a, b) => b.long - a.long);
        for (const s of shards)
        {
            const tint = coverRamp([p[1], p[2], p[3], accent], s.z), w = s.wide, h = s.long, tip = r.at(.16, .3)*h, mid = r.at(-.25, .35)*w;
            const face = (list, colour) => { g.fillStyle = colour, g.beginPath(), list.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)), g.closePath(), g.fill(); };
            g.save(), g.translate(s.x, base), g.rotate(s.a);
            face([[-w, 0], [mid, 0], [mid, -h + tip], [-w*.86, -h + tip*1.15]], coverLinear(g, 0, -h, 0, 0, [coverMix(tint, p[4], .72), tint]));
            face([[mid, 0], [w, 0], [w*.86, -h + tip*.95], [mid, -h + tip]], coverLinear(g, 0, -h, 0, 0, [coverMix(tint, p[4], .2), coverMix(tint, p[0], .62)]));
            face([[-w*.86, -h + tip*1.15], [mid, -h + tip], [mid*.4, -h]], coverMix(tint, p[4], .9)), face([[mid, -h + tip], [w*.86, -h + tip*.95], [mid*.4, -h]], coverMix(tint, p[4], .45));
            g.strokeStyle = coverFade(p[4], .55), g.lineWidth = 1.6, g.beginPath(), g.moveTo(mid, 0), g.lineTo(mid, -h + tip), g.lineTo(mid*.4, -h), g.stroke(), g.restore();
        }
        g.fillStyle = coverLinear(g, 0, base - 90, 0, 1000, [coverFade(p[0], 0), p[0], p[0]]), g.fillRect(0, base - 90, 1000, 400);
    },
    // soft fields of colour: stacked, or one drifting into another
    fields(g, r, p, accent)
    {
        const noise = coverNoise(r), stacked = r() < .5;
        if (stacked)
        {
            const order = r() < .5 ? [p[0], p[2], p[3]] : [p[3], p[1], accent], ground = r() < .5 ? p[1] : p[4], cuts = [70, r.at(330, 470), r.at(620, 700), 930].map((y, i) => i == 3 ? 930 : y), back = coverRgb(ground), inks = order.map(coverRgb);
            coverDots(g, (x, y) =>
            {
                const wob = (noise(x*.012, y*.012, 3) - .5)*34, v = back.slice(), brush = .9 + .16*noise(x*.05, y*.006, 2);
                for (let k = 0; k < 3; ++k) { const d = Math.min(y - cuts[k] - 12, cuts[k + 1] - 12 - y, x - 80, 920 - x) + wob, on = Math.max(0, Math.min(1, d/26 + .5)); for (let c = 0; c < 3; ++c) v[c] += (inks[k][c]*brush - v[c])*on*.96; }
                return v;
            }, 500);
            return;
        }
        const spots = Array.from({ length: 6 }, (_, i) => [r()*1000, r()*1000, coverRgb([p[1], p[2], p[3], p[4], p[2], p[0]][i]), r.at(.7, 1.5)]);
        coverDots(g, (x, y) => { const u = x + (noise(x*.002, y*.002, 2) - .5)*560, w = y + (noise(x*.002 + 5, y*.002 + 5, 2) - .5)*560; let all = 0, v = [0, 0, 0]; for (const [a, b, c, k] of spots) { const q = k/(((u - a)**2 + (w - b)**2)/4e4 + .12)**1.7; all += q; for (let i = 0; i < 3; ++i) v[i] += c[i]*q; } return v.map(c => c/all); }, 400);
    },
    // two sets of rings through one another
    moire(g, r, p, accent)
    {
        const a = [r.at(150, 450), r.at(250, 750)], b = [r.at(550, 850), r.at(250, 750)], k = r.at(.13, .24), bend = r() < .5, two = [[p[0], p[4]], [p[1], p[4]], [p[0], accent]][r.int(0, 2)].map(coverRgb), hot = coverRgb(accent), core = r.at(130, 210), noise = coverNoise(r);
        coverDots(g, (x, y) =>
        {
            const w = bend ? (noise(x*.003, y*.003, 2) - .5)*160 : 0, d1 = Math.hypot(x - a[0], y - a[1]) + w, d2 = Math.hypot(x - b[0], y - b[1]) - w, v = Math.sin(d1*k)*Math.sin(d2*k), t = Math.max(0, Math.min(1, v*5 + .5)), disc = Math.max(0, Math.min(1, core - Math.hypot(x - 500, y - 500)));
            return [0, 1, 2].map(c => { const q = two[0][c] + (two[1][c] - two[0][c])*t; return two[1] == hot ? q : q + (hot[c]*(.35 + .65*t) - q)*disc; });
        });
    },
    // a banded planet, sometimes with rings
    planet(g, r, p, accent)
    {
        const noise = coverNoise(r), x = r.at(420, 580), y = r.at(440, 580), size = r.at(210, 300), tilt = r.at(-.5, .5), rings = r() < .65;
        g.fillStyle = coverRadial(g, x + 200, y - 260, 0, 1000, [coverMix(p[1], p[0], .35), p[0]]), g.fillRect(0, 0, 1000, 1000);
        for (let i = 0; i < 320; ++i) coverDisc(g, r()*1000, r()*1000, r()**4*3.4 + .6, coverFade(r() < .8 ? p[4] : p[3], r.at(.25, 1)));
        const ring = front => { g.save(), g.translate(x, y), g.rotate(tilt), g.beginPath(), g.rect(-900, front ? 0 : -900, 1800, 900), g.clip(); for (let k = 0; k < 26; ++k) { const q = 1.35 + k*.03; if (k == 14 || k == 15) continue; g.strokeStyle = coverFade(coverRamp([p[2], p[3], p[4]], noise(k*.6, 3, 1)), .35 + .6*noise(k*.9, 8, 1)), g.lineWidth = size*.026, g.beginPath(), g.ellipse(0, 0, size*q, size*q*.24, 0, 0, 7), g.stroke(); } g.restore(); };
        rings && ring(false);
        g.save(), g.beginPath(), g.arc(x, y, size, 0, 7), g.clip(), g.translate(x, y), g.rotate(tilt);
        for (let v = -size*1.05; v < size*1.05; v += 3) { g.fillStyle = coverRamp([p[1], p[2], p[3], p[4], p[2]], noise(v*.018 + 20, 2, 3)*1.6 - .3), g.beginPath(), g.moveTo(-size*1.1, v); for (let u = -10; u <= 10; ++u) g.lineTo(u*size*.11, v + 16*(noise(u*.35 + 9, v*.01 + 9, 2) - .5)); g.lineTo(size*1.1, v + 80), g.lineTo(-size*1.1, v + 80), g.fill(); }
        g.restore(), coverDisc(g, x, y, size + 1, coverRadial(g, x - size*.45, y - size*.5, size*.2, size*1.75, [coverFade(p[0], 0), coverFade(p[0], .35), coverFade(p[0], .97)]));
        rings && ring(true);
        const mx = x + r.of([-1, 1])*size*r.at(1.15, 1.5), my = y - size*r.at(.9, 1.3), ms = size*r.at(.09, .17); coverDisc(g, mx, my, ms, coverLinear(g, mx - ms, my - ms, mx + ms, my + ms, [p[4], accent, p[0]]));
    },
    // stems and leaves before a plain disc
    plant(g, r, p, accent)
    {
        const dark = r() < .4, ground = dark ? p[0] : p[4]; g.fillStyle = ground, g.fillRect(0, 0, 1000, 1000), coverDisc(g, r.at(400, 600), r.at(380, 480), r.at(230, 310), dark ? coverMix(p[1], p[0], .2) : coverMix(p[3], p[4], .15));
        const leaf = (x, y, a, long, wide, colour) =>
        {
            g.save(), g.translate(x, y), g.rotate(a), g.fillStyle = colour, g.beginPath(), g.moveTo(0, 0), g.bezierCurveTo(long*.25, -wide, long*.75, -wide*.8, long, 0), g.bezierCurveTo(long*.75, wide*.8, long*.25, wide, 0, 0), g.fill();
            g.globalAlpha = .5, g.fillStyle = coverMix(colour, p[0], .35), g.beginPath(), g.moveTo(0, 0), g.bezierCurveTo(long*.25, wide, long*.75, wide*.8, long, 0), g.closePath(), g.fill(), g.globalAlpha = 1;
            g.strokeStyle = coverFade(ground, .55), g.lineWidth = 2, g.beginPath(), g.moveTo(0, 0), g.lineTo(long*.94, 0); for (let k = 1; k < 6; ++k) for (const s of [-1, 1]) g.moveTo(long*k*.15, 0), g.lineTo(long*(k*.15 + .13), s*wide*.55*Math.sin(Math.PI*(k*.15 + .1))); g.stroke(), g.restore();
        };
        const stems = r.int(4, 6), fan = r() < .4;
        for (let i = 0; i < stems; ++i)
        {
            const t = (i + .5)/stems*2 - 1, x0 = 500 + t*110, lean = t*r.at(.35, .62) + r.at(-.08, .08), tall = r.at(600, 780)*(1 - .28*Math.abs(t)), colour = coverRamp(dark ? [p[2], p[3], p[4]] : [p[0], p[1], p[2]], r()), at = u => [x0 + Math.sin(lean)*tall*u + lean*170*u*u, 1010 - Math.cos(lean*.8)*tall*u];
            g.strokeStyle = colour, g.lineWidth = 7, g.lineCap = 'round', g.beginPath(), g.moveTo(...at(0)); for (let u = .05; u <= 1; u += .05) g.lineTo(...at(u)); g.stroke();
            const pairs = fan ? 0 : r.int(5, 8), size = r.at(95, 150); for (let k = 0; k < pairs; ++k) { const u = .26 + .7*k/pairs, [x, y] = at(u); for (const s of [-1, 1]) leaf(x, y, -Math.PI/2 + lean*1.5 + s*r.at(.7, 1.05), size*(1.15 - .55*u), size*(.34 - .1*u), coverMix(colour, p[4], r.at(0, .16))); }
            const [x, y] = at(1); if (fan) for (let k = -5; k <= 5; ++k) leaf(x, y, -Math.PI/2 + lean + k*.27, 190 - Math.abs(k)*11, 21, coverMix(colour, p[4], r.at(0, .16))); else if (r() < .55) { for (let k = 0; k < 7; ++k) leaf(x, y, k/7*6.283, 74, 26, accent); coverDisc(g, x, y, 17, dark ? p[4] : p[0]); } else leaf(x, y, -Math.PI/2 + lean*1.5, size*.8, size*.26, colour);
        }
    },
    // dunes one before another, lit along their tops, under a low sun
    ridges(g, r, p, accent, { top })
    {
        const noise = coverNoise(r), n = r.int(16, 26), dark = r() < .7, ground = dark ? p[0] : p[4], hot = r.int(3, n - 4), ball = r.at(70, 120), bx = r.at(260, 740);
        g.fillStyle = coverLinear(g, 0, 0, 0, 500, [ground, coverMix(ground, p[dark ? 1 : 3], .6)]), g.fillRect(0, 0, 1000, 1000), g.lineJoin = 'round', coverDisc(g, bx, top + 40 + ball, ball, accent);
        for (let k = 0; k < n; ++k)
        {
            const t = k/(n - 1), y = top + 210 + (800 - top)*t, colour = k == hot ? accent : coverRamp(dark ? [p[1], p[2], p[3]] : [p[3], p[2], p[1]], t);
            const high = x => y - 210*noise(x*.0052 + k*.09, k*.17, 2)**1.6*(.35 + noise(x*.0016 + 7, k*.08, 1)); g.beginPath(), g.moveTo(-10, y); for (let i = 0; i <= 260; ++i) g.lineTo(i*4 - 20, high(i*4 - 20));
            g.lineTo(1030, 1010), g.lineTo(-30, 1010), g.fillStyle = coverLinear(g, 0, y - 150, 0, y + 60, [coverMix(ground, colour, .85), coverMix(ground, colour, .12)]), g.fill();
            g.strokeStyle = coverMix(colour, dark ? p[4] : p[0], .35), g.lineWidth = 2.6, g.beginPath(); for (let i = 0; i <= 260; ++i) g[i ? 'lineTo' : 'moveTo'](i*4 - 20, high(i*4 - 20)); g.stroke();
        }
    },
    // nothing but the band's name, as big as it goes (it sets the names itself)
    words(g, r, p, accent, { band, title, font: given })
    {
        const lines = band.toUpperCase().split(' ').filter(w => w != 'THE' && w != 'AND' && w != '&'), font = coverFace(r, given, ['heavy', 'narrow', 'grotesk', 'fat', 'wide', 'retro', 'groovy']), ground = r.of([p[4], accent, p[0], p[3]]), dark = coverLight(ground) < .4, how = r.of(['stack', 'echo', 'shift']), ink = dark ? p[4] : p[0], second = ground == accent ? p[1] : accent;
        g.fillStyle = ground, g.fillRect(0, 0, 1000, 1000), g.textBaseline = 'alphabetic', g.textAlign = 'left';
        const wordy = how == 'echo' ? [lines[0]] : lines, tall = how == 'echo' ? 0 : 790/wordy.length;
        const big = (word, x, y, h, colour, line) => { g.save(), g.font = `900 200px ${coverFonts[font]}`; const m = g.measureText(word), up = m.actualBoundingBoxAscent, sx = 900/(m.actualBoundingBoxRight + m.actualBoundingBoxLeft), sy = Math.max(sx/1.8, Math.min(sx*1.8, h/up)); g.translate(x + m.actualBoundingBoxLeft*sx, y), g.scale(sx, sy); line ? (g.strokeStyle = colour, g.lineWidth = 5/Math.min(sx, sy)*1, g.strokeText(word, 0, 0)) : (g.fillStyle = colour, g.fillText(word, 0, 0)); g.restore(); };
        if (how == 'echo') for (let k = 0; k < 6; ++k) big(wordy[0], 50, 190 + k*128, 108, k == 2 ? second : ink, k != 2 && k%2);
        else wordy.forEach((w, k) => { const y = 50 + tall*(k + 1) - 12, h = tall - 34; how == 'shift' && (g.globalCompositeOperation = dark ? 'screen' : 'multiply', big(w, 66, y + 16, h, second)); big(w, 50, y, h, ink), g.globalCompositeOperation = 'source-over'; });
        coverText(g, how == 'echo' ? `${band}  /  ${title}` : title, 50, 945, 900, 42, 'grotesk', { ink, weight: 700 });
        return true;
    },
};
const coverLight = hex => { const [r, g, b] = coverRgb(hex); return (.299*r + .587*g + .114*b)/255; };

// ---- the names ----

// a face for the names: the one asked for, or one of those that suit; the face for the smaller line under it; and capitals where the face has good ones
const coverFace = (r, given, list) => { const f = r.of(list); return coverFonts[given] ? given : f; };
const coverSmall = { heavy: 'grotesk', narrow: 'grotesk', retro: 'round', wide: 'grotesk', script: 'round', fat: 'book', groovy: 'round' }, coverUnder = f => coverSmall[f] || f, coverCaps = (f, text) => f == 'script' || f == 'groovy' || f == 'fat' ? text : text.toUpperCase(), coverSpread = (f, space) => f == 'script' || f == 'groovy' || f == 'fat' || f == 'pixel' ? 0 : space;
// text of at most a width: smaller if it must be. align: left, center, right; space: between letters, in ems. Returns its height
function coverText(g, text, x, y, width, size, font, { ink, weight = 400, italic = false, align = 'left', space = 0, shade } = {})
{
    size *= coverFontList[font][2]; // (so that all look about as large)
    const set = s => g.font = `${italic ? 'italic ' : ''}${weight} ${s}px ${coverFonts[font]}`, wide = () => [...text].reduce((sum, c) => sum + g.measureText(c).width, 0) + (text.length - 1)*space*size;
    set(size); const full = space ? wide() : g.measureText(text).width; full > width && (size *= width/full, set(size));
    g.save(), g.fillStyle = ink, g.textBaseline = 'alphabetic', shade && (g.shadowColor = shade, g.shadowBlur = 18*g.unit);
    for (let lay = shade ? 3 : 1; lay--;) if (!space) g.textAlign = align, g.fillText(text, x, y);
    else { g.textAlign = 'left'; let at = x - (align == 'center' ? wide()/2 : align == 'right' ? wide() : 0); for (const c of text) g.fillText(c, at, y), at += g.measureText(c).width + space*size; }
    g.restore();
    return size;
}
// the colour of a palette that stands out most on a part of the picture, and whether it needs a shade behind it. (As found on a picture of coverJudged pixels:
// thin lines and dots look busier at one size than at another)
const coverJudged = 560, coverFound = new Map; // (what was found for each cover, by its choices)
function coverInk(g, p, x, y, w, h)
{
    if (g.found)
        return { ...g.found };
    const u = g.unit, d = g.getImageData(Math.max(0, x*u|0), Math.max(0, y*u|0), Math.max(1, Math.min(w, 1000 - x)*u|0), Math.max(1, Math.min(h, 1000 - y)*u|0)).data; const light = i => (.299*d[i] + .587*d[i + 1] + .114*d[i + 2])/255; let sum = 0, square = 0, n = 0, jumps = 0;
    for (let i = 0; i + 12 < d.length; i += 52) { const v = light(i); sum += v, square += v*v, ++n, jumps += Math.abs(v - light(i + 12)) > .09; }
    const mean = sum/n, rough = Math.sqrt(Math.max(0, square/n - mean*mean)), ink = mean < .5 ? p[4] : p[0], gap = Math.abs(coverLight(ink) - mean);
    g.finds = { ink, shade: rough > .1 || gap < .5 || jumps/n > .012 ? coverFade(ink == p[4] ? p[0] : p[4], .9) : undefined, plain: rough < .13 && gap > .4 && jumps/n < .12, busy: rough > .2 };
    return { ...g.finds };
}
// (a bar or a panel under names that nothing would make readable)
function coverPanel(g, p, x, y, w, h) { const found = coverInk(g, p, x, y, w, h); if (found.plain) return found; const back = found.ink == p[4] ? p[0] : p[4]; g.fillStyle = back, g.fillRect(x, y, w, h); return { ink: found.ink }; }
const coverLetters =
{
    // small and quiet, top left and right
    corners(g, r, p, { band, title, font }) { const f = coverFace(r, font, ['grotesk', 'round', 'type', 'wide']), k = coverPanel(g, p, 0, 0, 1000, 118); coverText(g, band, 48, 78, 520, 42, f, { ...k, weight: 700 }), coverText(g, title, 952, 78, 370, 34, coverUnder(f), { ...k, align: 'right', weight: 500 }); },
    // the band big along the bottom, the title over it
    base(g, r, p, { band, title, font }) { const f = coverFace(r, font, ['heavy', 'narrow', 'round', 'retro', 'wide', 'groovy', 'fat']), k = coverPanel(g, p, 0, 790, 1000, 210); coverText(g, title, 50, f == 'script' ? 832 : 850, 900, 36, coverUnder(f), { ...k, space: coverSpread(f, .05), weight: 500 }); coverText(g, coverCaps(f, band), 46, 950, 908, 104, f, { ...k, weight: 800 }); },
    // wide-set in the middle of the top
    crown(g, r, p, { band, title, font }) { const f = coverFace(r, font, ['round', 'book', 'grotesk', 'retro', 'fat', 'wide']), k = coverPanel(g, p, 0, 0, 1000, 200); coverText(g, coverCaps(f, band), 500, 122, 860, f == 'fat' || f == 'script' || f == 'groovy' ? 80 : 62, f, { ...k, align: 'center', space: coverSpread(f, .18), weight: f == 'grotesk' ? 700 : 500 }), coverText(g, title, 500, 176, 760, 32, coverUnder(f), { ...k, align: 'center', space: coverSpread(f, .06), italic: f == 'book' || f == 'fat', weight: 500 }); },
    // the picture in a frame of paper, the names under it, as on a classical record
    frame(g, r, p, { band, title, font }) { const paper = coverMix(p[4], '#ffffff', .25), c = coverSheet(g.canvas.width), side = 70, size = 730, f = coverFace(r, font, ['serif', 'book', 'round', 'fat']); c.getContext('2d').drawImage(g.canvas, 0, 0); g.fillStyle = paper, g.fillRect(0, 0, 1000, 1000), g.drawImage(c, (1000 - size)/2, side, size, size); coverText(g, band, 500, 890, 860, 60, f, { ink: p[0], align: 'center' }), coverText(g, title, 500, 942, 760, 34, coverUnder(f), { ink: p[1], align: 'center', italic: ['serif', 'book', 'fat'].includes(f) }); },
    // a band of colour across, like a label
    strip(g, r, p, { band, title, font }, accent) { const y = r.of([90, 690, 760]), back = r.of([p[4], p[0], accent]), ink = coverLight(back) < .5 ? p[4] : p[0], f = coverFace(r, font, ['grotesk', 'narrow', 'type', 'retro', 'script', 'groovy']); g.fillStyle = back, g.fillRect(0, y, 1000, 168); coverText(g, band, 50, y + 92, 900, 82, f, { ink, weight: 700 }), coverText(g, title, 52, y + 142, 900, 34, coverUnder(f), { ink, weight: 500 }); },
    // up the left side
    spine(g, r, p, { band, title, font }) { const f = coverFace(r, font, ['grotesk', 'round', 'narrow', 'wide', 'retro']), k = coverPanel(g, p, 0, 0, 150, 1000); g.save(), g.translate(100, 950), g.rotate(-Math.PI/2); coverText(g, coverCaps(f, band), 0, 0, 560, 64, f, { ...k, weight: 700, space: coverSpread(f, .04) }), coverText(g, title, 900, 0, 300, 34, coverUnder(f), { ...k, align: 'right', weight: 500 }), g.restore(); },
    // a word a line, large, at the top left
    pile(g, r, p, { band, title, font })
    {
        const words = band.split(' '), lines = words.length > 3 ? [words.slice(0, 2).join(' '), words.slice(2).join(' ')] : words, f = coverFace(r, font, ['heavy', 'serif', 'grotesk', 'script', 'groovy', 'fat']), size = lines.length > 2 ? 96 : 116, under = ['serif', 'fat', 'groovy', 'script'].includes(f) ? 72 : 58, tall = 60 + lines.length*size*.98 + under, k = coverInk(g, p, 0, 0, 700, tall), weight = f == 'grotesk' ? 800 : 400;
        if (k.busy) { g.font = `${weight} ${size*coverFontList[f][2]}px ${coverFonts[f]}`, g.fillStyle = k.ink == p[4] ? p[0] : p[4], g.fillRect(0, 0, Math.min(1000, 50 + Math.max(...lines.map(w => g.measureText(w).width)) + 50), tall + 30), k.shade = undefined; }
        lines.forEach((w, i) => coverText(g, w, 50, 62 + size*.8 + i*size*.98, 900, size, f, { ...k, weight })), coverText(g, title, 54, 62 + size*.8 + (lines.length - 1)*size*.98 + under, 860, 38, coverUnder(f), { ...k, italic: f == 'serif' || f == 'fat', weight: 500 });
    },
};

// paper grain, a little light from above, and the wear of a sleeve that has been in and out of a shelf
function coverWear(g, r)
{
    const size = g.canvas.width, c = coverSheet(256), d = c.getContext('2d'), image = d.createImageData(256, 256); for (let i = 0; i < image.data.length; i += 4) { const v = r()*255; image.data[i] = image.data[i + 1] = image.data[i + 2] = v, image.data[i + 3] = 255; } d.putImageData(image, 0, 0);
    g.save(), g.globalCompositeOperation = 'overlay', g.globalAlpha = .11, g.setTransform(1, 0, 0, 1, 0, 0), g.fillStyle = g.createPattern(c, 'repeat'), g.fillRect(0, 0, size, size), g.restore();
    g.fillStyle = coverLinear(g, 0, 0, 1000, 1000, ['rgba(255,255,255,.07)', 'rgba(255,255,255,0)', 'rgba(0,0,0,.12)']), g.fillRect(0, 0, 1000, 1000);
    for (let i = 0; i < 90; ++i) { const along = r() < .5 ? r()**2*1000 : 1000 - r()**2*1000, edge = r.int(0, 3), long = r.at(3, 26), deep = r.at(.8, 2.4); g.fillStyle = `rgba(255,250,240,${r.at(.05, .24)})`; edge == 0 ? g.fillRect(along, 0, long, deep) : edge == 1 ? g.fillRect(along, 1000 - deep, long, deep) : edge == 2 ? g.fillRect(0, along, deep, long) : g.fillRect(1000 - deep, along, deep, long); }
}

function coverDraw(canvas, { seed = 1, kind, palette, letters, font, band = 'Nobody', title = 'Untitled' } = {})
{
    // (the choices first, each from its own source, so one given does not change the others)
    const draw = (list, given, k) => list[given] ? given : coverRandom(seed*31 + k).of(Object.keys(list));
    kind = draw(coverKinds, kind, 1), palette = draw(coverPalettes, palette, 2), letters = draw(coverLetters, letters, 3);
    const judged = canvas.width == coverJudged, key = JSON.stringify([seed, kind, palette, letters, font, band, title]);
    judged || coverFound.has(key) || coverDraw(coverSheet(coverJudged), { seed, kind, palette, letters, font, band, title });
    const g = canvas.getContext('2d', { willReadFrequently: true }), { ink: p, accent } = coverPalettes[palette]; g.unit = canvas.width/1000, g.found = judged ? null : coverFound.get(key), g.finds = null;
    g.setTransform(g.unit, 0, 0, g.unit, 0, 0), g.clearRect(0, 0, 1000, 1000), g.save();
    const done = coverKinds[kind](g, coverRandom(seed*31 + 4), p, accent, { band, title, font, top: { crown: 215, corners: 125, pile: 320 }[letters] || 60 }); g.restore();
    done || (g.save(), coverLetters[letters](g, coverRandom(seed*31 + 5), p, { band, title, font }, accent), g.restore());
    judged && coverFound.set(key, g.finds);
    coverWear(g, coverRandom(seed*31 + 6));
    return { seed, kind, palette, letters };
}
