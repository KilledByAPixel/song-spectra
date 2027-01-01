'use strict';

///////////////////////////////////////////////////////////////////////////////
// covers-more.js - more kinds of cover for Song Spectra Records, added to coverKinds (load it after covers.js)
//
// The same rules as there: (g, r, p, accent, { band, title, top }) on a square of 1000 units, everything from the seeded source r.
///////////////////////////////////////////////////////////////////////////////

const coverPath = (g, list, fill) => { g.fillStyle = fill, g.beginPath(), list.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)), g.closePath(), g.fill(); };
// (a dot-at-a-time picture is worked out at the size shown, so thin lines stay sharp)
const coverFine = (g, times = 1) => Math.min(1400, Math.round(g.canvas.width*times));

Object.assign(coverKinds,
{
    // an arcade in hard sunlight, its shadow and the light through its arches lying across an empty square
    monolith(g, r, p, accent)
    {
        const flip = r() < .5, horizon = r.at(560, 640), low = .42, tall = r.at(1.1, 1.45), bays = r.int(4, 6), round = r() < .7, slant = r.at(1.1, 1.7), drift = r.at(.25, .7), far = 1.15 + bays*1.25;
        if (flip) g.translate(1000, 0), g.scale(-1, 1);
        const at = (x, y, z) => [560 + x*620/z, horizon + y*620/z], shape = (list, fill) => coverPath(g, list.map(q => at(...q)), fill), fallen = ([x, y, z]) => { const h = low - y; return [x + h*slant, low, z + h*drift]; };
        g.fillStyle = coverLinear(g, 0, 0, 0, horizon, [p[1], p[2], p[3]]), g.fillRect(0, 0, 1000, horizon + 1), g.fillStyle = coverLinear(g, 0, horizon, 0, 1000, [coverMix(p[3], p[4], .3), p[4]]), g.fillRect(0, horizon, 1000, 1000);
        const sx = r.at(690, 850), ss = r.at(50, 95); coverDisc(g, sx, r.at(270, 400), ss, r() < .6 ? accent : p[4]);
        // (a tower a long way off)
        const tower = r.at(700, 900), tw = r.at(26, 50), th = r.at(110, 230); g.fillStyle = coverMix(p[4], p[3], .5), g.fillRect(tower, horizon - th, tw, th + 6), g.fillStyle = p[1], g.fillRect(tower - tw*.8, horizon - th, tw*.8, th + 6);
        const wall = [[-.62, low, .5], [-.62, low - tall, .5], [-.62, low - tall, far], [-.62, low, far]], shadow = coverMix(p[1], p[0], .35), arches = [];
        for (let k = 0; k < bays; ++k) { const a = 1 + k*1.25, b = a + .85, top = low - tall*.68, list = [[-.62, low, a]]; if (round) for (let i = 0; i <= 20; ++i) { const w = Math.PI*i/20; list.push([-.62, top - Math.sin(w)*.17, (a + b)/2 - Math.cos(w)*(b - a)/2]); } else list.push([-.62, top - .1, a], [-.62, top - .1, b]); list.push([-.62, low, b]), arches.push(list); }
        shape([wall[0], fallen(wall[1]), fallen(wall[2]), wall[3]], shadow); for (const a of arches) shape(a.map(fallen), coverMix(p[4], p[3], .25));
        shape(wall, coverLinear(g, 0, 0, 560, 0, [coverMix(p[2], p[0], .45), coverMix(p[2], p[1], .3)])); shape([wall[1], [-.62, low - tall + .05, .5], [-.62, low - tall + .05, far], wall[2]], coverMix(p[3], p[4], .4));
        for (const a of arches) { shape(a, p[0]); g.save(), g.beginPath(), a.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...at(...q))), g.clip(), shape(a.map(([x, y, z]) => [x - .16, y, z]), coverMix(p[3], p[4], .55)), g.restore(); }
        // (a ball left on the square)
        const [bx, by] = at(.42, low, 1.55), bs = r.at(34, 58); g.save(), g.translate(bx, by), g.fillStyle = shadow, g.beginPath(), g.ellipse(bs*1.3, 0, bs*1.7, bs*.26, -.08, 0, 7), g.fill(), g.restore(), coverDisc(g, bx, by - bs*.9, bs, coverRadial(g, bx - bs*.4, by - bs*1.4, 0, bs*1.7, [coverMix(accent, p[4], .6), accent, coverMix(accent, p[0], .65)]));
    },
    // a glowing curve on the screen of a measuring instrument: two slow pendulums drawing together
    scope(g, r, p, accent, { top })
    {
        const y0 = (1000 + top)/2 - 10, size = Math.min(400, 960 - y0), step = 50, f = r.of([[2, 3], [3, 4], [3, 5], [1, 2], [4, 5], [5, 6]]), off = r.at(.002, .012), a = r()*7, b = r()*7, fade = r.at(.006, .014), turns = 34, copies = r.int(1, 3), colours = [p[2], p[3], accent, p[4]];
        g.fillStyle = coverRadial(g, 500, y0, 0, 800, [coverMix(p[0], p[1], .55), p[0]]), g.fillRect(0, 0, 1000, 1000);
        g.lineWidth = 1.2; for (let k = 0; k <= 20; ++k) { g.strokeStyle = coverFade(p[2], k%5 ? .13 : .34), g.beginPath(), g.moveTo(k*step, 0), g.lineTo(k*step, 1000), g.moveTo(0, k*step), g.lineTo(1000, k*step), g.stroke(); }
        g.save(), g.globalCompositeOperation = 'lighter', g.lineJoin = 'round';
        for (let c = 0; c < copies; ++c) for (const [wide, strong] of [[9, .05], [1.7, .62]])
            for (let part = 0; part < 60; ++part)
            {
                g.strokeStyle = coverFade(coverRamp(colours, part/60), strong), g.lineWidth = wide, g.beginPath();
                for (let i = 0; i <= 90; ++i) { const t = (part + i/90)/60*turns*Math.PI*2/Math.max(...f)*2, w = Math.exp(-t*fade), x = Math.sin(t*(f[0] + off) + a + c*.09)*.82 + Math.sin(t*f[1]*.5 + b)*.18, y = Math.sin(t*f[1] + b + c*.05)*.82 + Math.sin(t*(f[0]*.5 - off))*.18; g[i ? 'lineTo' : 'moveTo'](500 + x*size*w, y0 + y*size*w); }
                g.stroke();
            }
        g.restore();
    },
    // brush and water: mountains going back into mist, and a red seal
    ink(g, r, p, accent, { top })
    {
        const noise = coverNoise(r), paper = coverMix(p[4], '#fffdf6', .35), n = r.int(4, 5), dark = coverMix(p[0], p[1], .2), side = r.of([-1, 1]);
        g.fillStyle = paper, g.fillRect(0, 0, 1000, 1000); const sx = 500 + side*r.at(120, 280), ss = r.at(55, 95); coverDisc(g, sx, top + 70 + ss, ss, coverFade(accent, .8));
        for (let k = 0; k < n; ++k)
        {
            const t = k/(n - 1), base = top + 260 + (700 - top)*t, tall = 330 - 70*t, lean = 500 - side*(k%2 ? -1 : 1)*r.at(120, 330), wide = r.at(210, 360);
            for (let wash = -1; wash < 7; ++wash)
            {
                const up = x => base - tall*Math.exp(-(((x - lean)/wide)**2))*(.55 + .6*noise(x*.009, k*7 + wash*.05, 4)) - 90*noise(x*.006 + 5, k*5 + wash*.07, 4);
                g.fillStyle = wash < 0 ? coverLinear(g, 0, base - tall*.95, 0, base + 60, [paper, paper, coverFade(paper, 0)]) : coverLinear(g, 0, base - tall*.95, 0, base + 60, [coverFade(dark, .07 + .2*t), coverFade(dark, .05 + .12*t), coverFade(dark, 0)]), g.beginPath(), g.moveTo(-20, base + 80); for (let x = -20; x <= 1020; x += 4) g.lineTo(x, up(x) + Math.max(0, wash)*3*noise(x*.03, Math.max(0, wash), 1)); g.lineTo(1020, base + 80), g.fill();
            }
        }
        // (a few strokes of reed, a boat, birds)
        g.strokeStyle = coverFade(dark, .85), g.lineCap = 'round'; const rx = side > 0 ? 90 : 860; for (let i = 0; i < 13; ++i) { const x = rx + r.at(-70, 90), lean = r.at(-70, 90), h = r.at(120, 300); for (let u = 0; u < 1; u += .04) g.lineWidth = 6*(1 - u) + .8, g.beginPath(), g.moveTo(x + lean*u*u, 1005 - h*u), g.lineTo(x + lean*(u + .05)**2, 1005 - h*(u + .05)), g.stroke(); }
        for (let i = r.int(3, 5); i--;) { const x = sx - side*r.at(110, 330), y = top + r.at(50, 190), s = r.at(9, 17); g.lineWidth = 3, g.beginPath(), g.moveTo(x - s, y - s*.5), g.quadraticCurveTo(x - s*.3, y - s*.6, x, y), g.quadraticCurveTo(x + s*.3, y - s*.6, x + s, y - s*.5), g.stroke(); }
        const qx = side > 0 ? 868 : 74, qy = 846, q = 58; g.fillStyle = '#b8281f', g.fillRect(qx, qy, q, q), g.strokeStyle = paper, g.lineWidth = 4; g.strokeRect(qx + 7, qy + 7, q - 14, q - 14); for (let i = 0; i < 4; ++i) { g.beginPath(); r() < .5 ? (g.moveTo(qx + 16, qy + 17 + i*8), g.lineTo(qx + r.of([28, 42]), qy + 17 + i*8)) : (g.moveTo(qx + 17 + i*8, qy + 16), g.lineTo(qx + 17 + i*8, qy + r.of([28, 42]))), g.stroke(); }
    },
    // coloured lights crossing: brighter where they meet in the dark, or inks darker where they meet on paper
    lights(g, r, p, accent, { top })
    {
        const dark = r() < .6, n = r.int(3, 5), y0 = (1000 + top)/2 - 10, far = r.at(105, 165), size = Math.min(r.at(210, 270), 960 - y0 - far*.6), turn = r()*6.3, what = r.of(['ring', 'ring', 'row']), colours = dark ? [p[1], accent, p[2], p[3], p[1]] : [accent, p[3], p[2], p[1], p[3]];
        g.fillStyle = dark ? coverRadial(g, 500, y0, 0, 800, [coverMix(p[0], p[1], .35), p[0]]) : p[4], g.fillRect(0, 0, 1000, 1000), g.save(), g.globalCompositeOperation = dark ? 'screen' : 'multiply';
        for (let i = 0; i < n; ++i)
        {
            const w = turn + i/n*6.2832, t = i/(n - 1)*2 - 1, x = what == 'row' ? 500 + t*250 : 500 + far*Math.cos(w), y = what == 'row' ? y0 + t*250*Math.sin(turn)*.8 : y0 + far*Math.sin(w), c = colours[i];
            if (dark) coverDisc(g, x, y, size*1.35, coverRadial(g, x, y, size*.9, size*1.35, [coverFade(c, .45), coverFade(c, 0)])); coverDisc(g, x, y, size, coverRadial(g, x - size*.3, y - size*.3, 0, size*1.35, [c, coverMix(c, p[dark ? 0 : 4], .3)]));
        }
        g.restore();
    },
    // striped ribbons over and under one another without an end
    ribbons(g, r, p, accent)
    {
        const n = r.int(4, 8), s = 1000/n, dark = r() < .5, ground = dark ? p[0] : p[4], whole = v => Math.round(v*g.unit)/g.unit, coats = [[1, ground], [.62, dark ? p[4] : p[0]], [.54, r.of([p[2], accent])], [.3, p[3]], [.1, dark ? p[0] : p[4]]];
        g.fillStyle = ground, g.fillRect(0, 0, 1000, 1000);
        const strand = path => { for (const [w, c] of coats) g.strokeStyle = c, g.lineWidth = s*w*(w == 1 ? .74 : 1), g.beginPath(), path(), g.stroke(); };
        for (let j = 0; j < n; ++j) for (let i = 0; i < n; ++i)
        {
            g.save(), g.beginPath(), g.rect(whole(i*s), whole(j*s), whole(i*s + s) - whole(i*s), whole(j*s + s) - whole(j*s)), g.clip(), g.translate((i + .5)*s, (j + .5)*s), g.rotate(r.int(0, 3)*Math.PI/2);
            if (r() < .3) strand(() => { g.moveTo(-s, 0), g.lineTo(s, 0); }), strand(() => { g.moveTo(0, -s), g.lineTo(0, s); });
            else strand(() => g.arc(-s/2, -s/2, s/2, 0, 7)), strand(() => g.arc(s/2, s/2, s/2, 0, 7));
            g.restore();
        }
    },
    // stained glass: a rose window, or broken pieces
    glass(g, r, p, accent)
    {
        const rose = r() < .5, noise = coverNoise(r), seeds = [], colours = [p[1], p[2], p[3], accent, coverMix(p[2], p[4], .35), coverMix(p[1], p[2], .5)], y0 = 510;
        if (rose) { const k = r.int(8, 14); seeds.push([500, y0, 3]); for (let ring = 1; ring < 7; ++ring) { const m = ring == 1 ? k/2|0 : ring > 3 ? k*2 : k, c = [r.int(0, 5), r.int(0, 5)]; for (let i = 0; i < m; ++i) { const w = (i + ring%2*.5)/m*6.2832, q = ring*108 - 12; seeds.push([500 + q*Math.cos(w), y0 + q*Math.sin(w), c[i%2]]); } } }
        else for (let i = 0; i < 74; ++i) { let best, far = -1; for (let k = 0; k < 7; ++k) { const q = [r()*1000, r()*1000], d = Math.min(9e9, ...seeds.map(v => Math.hypot(v[0] - q[0], v[1] - q[1]))); d > far && (far = d, best = q); } seeds.push([...best, r.int(0, 5)]); }
        const tint = seeds.map(v => coverRgb(coverMix(colours[v[2]], r() < .5 ? p[4] : p[0], r.at(0, .22)))), lead = coverRgb(p[0]), light = coverRgb(p[4]);
        coverDots(g, (x, y) =>
        {
            let a = 1e9, b = 1e9, i = 0, m = 0; for (let k = 0; k < seeds.length; ++k) { const d = (seeds[k][0] - x)**2 + (seeds[k][1] - y)**2; d < a ? (b = a, m = i, a = d, i = k) : d < b && (b = d, m = k); }
            const edge = (b - a)/2/Math.hypot(seeds[i][0] - seeds[m][0], seeds[i][1] - seeds[m][1]), on = Math.max(0, Math.min(1, (edge - 4.5)/1.6)), glow = (.12 + .4*Math.max(0, 1 - Math.hypot(x - 500, y - y0)/620))*(.5 + noise(x*.02, y*.02, 2)), c = tint[i];
            return [0, 1, 2].map(k => { const v = c[k] + (light[k] - c[k])*glow*.75; return lead[k] + (v*Math.min(1, .62 + edge*.02) - lead[k])*on; });
        }, coverFine(g));
    },
    // circles as big as they can be without touching
    bubbles(g, r, p, accent)
    {
        const dark = r() < .5, ground = dark ? p[0] : p[4], inside = r() < .45, colours = [dark ? p[4] : p[0], p[1], p[2], p[3], accent], list = [], big = r.at(110, 190);
        g.fillStyle = ground, g.fillRect(0, 0, 1000, 1000);
        for (let i = 0; i < 9000 && list.length < 900; ++i)
        {
            const x = r()*1000, y = r()*1000; let q = inside ? 400 - Math.hypot(x - 500, y - 520) : big; q = Math.min(q, big*Math.max(.14, 1 - i/2600)); for (const [a, b, c] of list) if ((q = Math.min(q, Math.hypot(a - x, b - y) - c - 4)) < 4) break; if (q < 4) continue;
            list.push([x, y, q]); const c = r.of(colours), d = r.of(colours), what = r(); coverDisc(g, x, y, q, c);
            if (what < .3 && q > 14) for (let k = 3; k; --k) coverDisc(g, x, y, q*k/4, k%2 ? d : c); else if (what < .5 && q > 10) coverDisc(g, x, y, q*.55, ground); else if (what < .68 && q > 16) g.fillStyle = d, g.beginPath(), g.arc(x, y, q, .8, .8 + Math.PI), g.fill();
        }
    },
    // the dust of a strange attractor: one point thrown about a million times, more on a larger one, so the dust is as thick. (Whether a shape is full enough is seen on a grid of one size, so it is the same
    // shape at all of them)
    attractor(g, r, p, accent, { top })
    {
        const n = coverFine(g), m = coverJudged, dark = r() < .75, y0 = (1000 + top)/2; let field, high, tries = 0;
        do
        {
            const [a, b, c, d] = [r.of([-1, 1])*r.at(1.2, 2), r.of([-1, 1])*r.at(1.2, 2), r.at(.4, 1.3)*r.of([-1, 1]), r.at(.4, 1.3)*r.of([-1, 1])], wide = 1 + Math.abs(c), tall = 1 + Math.abs(d), k = Math.min(.45/wide, .44*(1000 - top)/1000/tall), spot = (x, y, n) => (y0/1000*n + y*(n*k)|0)*n + (n/2 + x*(n*k)|0), seen = new Uint8Array(m*m); let x = .1, y = .1; field = new Float32Array(n*n);
            for (let i = 0, most = 1300000*(n/m)**2; i < most; ++i) { const u = Math.sin(a*y) + c*Math.cos(a*x), v = Math.sin(b*x) + d*Math.cos(b*y); x = u, y = v, ++field[spot(x, y, n)], i > 60000 || (seen[spot(x, y, m)] = 1); if (i == 60000 && seen.reduce((a, b) => a + b, 0) < m*m*.055) { x = NaN; break; } }
            high = isNaN(x) ? 0 : 1;
        }
        while (!high && ++tries < 40);
        const ground = coverRgb(dark ? p[0] : p[4]), ramp = Array.from({ length: 256 }, (_, i) => coverRgb(coverRamp(dark ? [p[0], p[1], p[2], accent, p[4]] : [p[4], p[3], p[2], p[1], p[0]], i/255)));
        const sorted = field.filter(q => q).sort(), most = Math.log(1 + sorted[Math.floor(sorted.length*.997)]);
        coverDots(g, (x, y) => { const v = field[Math.round(y*n/1000)*n + Math.round(x*n/1000)]; return v ? ramp[Math.min(255, 30 + Math.log(1 + v)/most*225|0)] : ground; }, n);
    },
    // a heap of blocks seen from a corner above, lit from one side
    blocks(g, r, p, accent, { top })
    {
        const n = r.int(6, 12), w = 830/n/2, h = w*.5, noise = coverNoise(r), dark = r() < .5, tall = r.at(170, 300), towers = r() < .5, y0 = Math.max(top + tall*.9, 860 - 2*n*h);
        g.fillStyle = coverLinear(g, 0, 0, 0, 1000, dark ? [p[0], p[1]] : [p[4], coverMix(p[4], p[3], .7)]), g.fillRect(0, 0, 1000, 1000);
        for (let j = 0; j < n; ++j) for (let i = 0; i < n; ++i)
        {
            const v = towers ? r()**2.2 : Math.max(0, noise(i*.42, j*.42, 2)*1.7 - .45), up = 14 + Math.round(v*tall/h)*h, x = 500 + (i - j)*w, y = y0 + (i + j)*h, c = r() < .06 ? accent : coverRamp([p[1], p[2], p[3]], Math.min(1, v + r()*.12));
            coverPath(g, [[x - w, y - up], [x, y + h - up], [x, y + h + 10], [x - w, y + 10]], coverMix(c, p[0], .28)), coverPath(g, [[x + w, y - up], [x, y + h - up], [x, y + h + 10], [x + w, y + 10]], coverMix(c, p[0], .6)), coverPath(g, [[x, y - h - up], [x + w, y - up], [x, y + h - up], [x - w, y - up]], coverMix(c, p[4], .4));
            if (up > 60 && r() < .5) for (let k = 14; k < up - 16; k += 16) r() < .6 && coverPath(g, [[x + w*.2, y + h*.8 - k], [x + w*.8, y + h*.2 - k], [x + w*.8, y + h*.2 - k - 7], [x + w*.2, y + h*.8 - k - 7]], coverFade(p[4], .75));
        }
    },
    // one tree alone, bare or in blossom
    tree(g, r, p, accent, { top })
    {
        const dark = r() < .5, ground = dark ? p[0] : p[4], wood = dark ? coverMix(p[3], p[4], .5) : p[0], leaves = r() < .7, tips = [], base = r.at(850, 890), noise = coverNoise(r);
        g.fillStyle = coverLinear(g, 0, 0, 0, base, [ground, coverMix(ground, p[dark ? 1 : 3], .75)]), g.fillRect(0, 0, 1000, 1000), coverDisc(g, 500 + r.at(-90, 90), top + 330, r.at(210, 270), dark ? coverMix(p[1], p[2], .55) : coverMix(p[3], p[4], .5));
        g.strokeStyle = wood, g.lineCap = 'round';
        const grow = (x, y, a, long, wide, deep) =>
        {
            for (let k = 0; k < 5; ++k) { const u = x + Math.cos(a)*long/5, v = y + Math.sin(a)*long/5; g.lineWidth = Math.max(1, wide*(1 - k*.06)), g.beginPath(), g.moveTo(x, y), g.lineTo(u, v), g.stroke(), x = u, y = v, a += r.at(-.11, .11); }
            if (!deep || y < top + 20) return void tips.push([x, y]); const n = r() < .22 ? 3 : 2; for (let i = 0; i < n; ++i) grow(x, y, a + (n == 2 ? (i ? 1 : -1)*r.at(.24, .52) : (i - 1)*.5 + r.at(-.1, .1)), long*r.at(.72, .86), wide*.67, deep - 1);
        };
        grow(500, base + 10, -Math.PI/2 + r.at(-.06, .06), Math.min(175, (base - top)*.215), 36, 8);
        if (leaves) for (const [x, y] of tips) for (let k = 0; k < 4; ++k) coverDisc(g, x + r.at(-13, 13), y + r.at(-13, 13), r.at(3, 8.5), coverFade(r.of([accent, accent, p[3], coverMix(accent, p[4], .5)]), r.at(.55, .95)));
        g.fillStyle = dark ? coverMix(p[0], p[1], .3) : p[1], g.beginPath(), g.moveTo(0, 1000); for (let x = 0; x <= 1000; x += 10) g.lineTo(x, base + 26*(noise(x*.006, 3, 2) - .5)); g.lineTo(1000, 1000), g.fill(); if (leaves) for (let i = 0; i < 70; ++i) coverDisc(g, 500 + r.at(-1, 1)*r.at(0, 370), base + r.at(8, 60), r.at(2, 6), coverFade(accent, .8));
    },
    // thread wound from pin to pin around a ring
    thread(g, r, p, accent, { top })
    {
        const n = r.int(220, 340), k = r.of([2, 3, 4, 5, 6, 7]) + r.of([0, 0, r.at(.1, .9)]), y0 = (1000 + top)/2 - 8, size = Math.min(425, 965 - y0), dark = r() < .7, ground = dark ? p[0] : p[4], colours = dark ? [p[2], p[3], accent, p[4]] : [p[0], p[1], accent], at = i => [500 + size*Math.cos(i/n*6.2832 - 1.5708), y0 + size*Math.sin(i/n*6.2832 - 1.5708)];
        g.fillStyle = dark ? coverRadial(g, 500, y0, 0, 760, [coverMix(p[0], p[1], .5), p[0]]) : ground, g.fillRect(0, 0, 1000, 1000);
        for (let i = 0; i < n; ++i) { const a = at(i), b = at(i*k), t = Math.hypot(a[0] - b[0], a[1] - b[1])/size/2; g.strokeStyle = coverFade(coverRamp(colours, t), .72), g.lineWidth = 1.5, g.beginPath(), g.moveTo(...a), g.lineTo(...b), g.stroke(); } for (let i = 0; i < n; ++i) coverDisc(g, ...at(i), 2.3, dark ? p[4] : p[0]);
    },
    // another cover's picture with its brightest parts run down the page like wet paint
    glitch(g, r, p, accent, more)
    {
        const n = coverFine(g), c = coverSheet(n), d = c.getContext('2d', { willReadFrequently: true }); d.unit = n/1000, d.setTransform(d.unit, 0, 0, d.unit, 0, 0), d.save(), coverKinds[r.of(['sun', 'planet', 'skyline', 'crystal', 'face', 'mushrooms', 'moth', 'plant'])](d, r, p, accent, more), d.restore();
        const image = d.getImageData(0, 0, n, n), v = new Uint32Array(image.data.buffer), was = v.slice(), light = q => (q & 255)*.3 + (q >> 8 & 255)*.59 + (q >> 16 & 255)*.11, noise = coverNoise(r), down = r() < .6, cut = r.at(75, 115), at = (a, b) => down ? b*n + a : a*n + b;
        for (let a = 0; a < n; ++a)
        {
            const reach = noise(a/n*26, 5, 2); if (reach > .4) for (let b = n*.12|0; b < n;) { if (light(was[at(a, b)]) < cut) { ++b; continue; } let e = b; const most = b + n*(.08 + reach*.6); while (e < n && e < most && (light(was[at(a, e)]) > cut || e < b + n*.12*reach)) ++e; const run = []; for (let q = b; q < e; ++q) run.push(was[at(a, q)]); run.sort((x, y) => light(y) - light(x)); run.forEach((q, i) => v[at(a, b + i)] = q); b = e; }
        }
        d.putImageData(image, 0, 0), g.drawImage(c, 0, 0, 1000, 1000);
        for (let i = r.int(5, 10); i--;) { const y = r()*1000, h = r.at(5, 46), x = r.at(-90, 90); g.drawImage(c, 0, y*d.unit, n, h*d.unit, x, y, 1000, h); r() < .4 && (g.fillStyle = coverFade(accent, .75), g.fillRect(r()*800, y, r.at(40, 260), h*.3)); }
    },
    // the pattern two chemicals make when they fight: brain coral, zebra, fingerprint
    coral(g, r, p, accent)
    {
        const n = 220, noise = coverNoise(r), dark = r() < .5, small = r.int(2, 3), large = small*2, tip = r.at(-.012, .012), blur = (src, q) => { const mid = new Float32Array(n*n), out = new Float32Array(n*n), w = 2*q + 1; for (const [from, to, a, b] of [[src, mid, 1, n], [mid, out, n, 1]]) for (let j = 0; j < n; ++j) { let sum = 0; for (let i = -q; i <= q; ++i) sum += from[(i + n)%n*a + j*b]; for (let i = 0; i < n; ++i) to[i*a + j*b] = sum/w, sum += from[(i + q + 1)%n*a + j*b] - from[(i - q + n)%n*a + j*b]; } return out; };
        let field = Float32Array.from({ length: n*n }, () => r()); for (let k = 0; k < 26; ++k) { const a = blur(blur(field, small), small), b = blur(blur(field, large), large); field = a.map((v, i) => Math.max(0, Math.min(1, .5 + (v - b[i] + tip)*9))); } field = blur(field, 1);
        const at = (x, y) => { const u = Math.min(n - 1.001, x*n/1000), v = Math.min(n - 1.001, y*n/1000), i = u|0, j = v|0, a = u - i, b = v - j, q = j*n + i; return (field[q]*(1 - a) + field[q + 1]*a)*(1 - b) + (field[q + n]*(1 - a) + field[q + n + 1]*a)*b; };
        const [back, one, two, hot] = [dark ? p[0] : p[4], dark ? p[3] : p[1], dark ? p[2] : p[0], accent].map(coverRgb), bx = r.at(380, 620), by = r.at(420, 600), size = r.at(200, 290);
        coverDots(g, (x, y) => { const v = at(x, y), on = Math.max(0, Math.min(1, (v - .5)*7 + .5)), t = noise(x*.002, y*.002, 1), inside = Math.max(0, Math.min(1, (size - Math.hypot(x - bx, y - by))*.7)); return [0, 1, 2].map(c => { const q = one[c] + (two[c] - one[c])*t; return back[c] + ((q + (hot[c] - q)*inside) - back[c])*on; }); }, coverFine(g));
    },
    // marbled paper: drops of colour let fall one into another, then drawn through with a comb
    marble(g, r, p, accent)
    {
        const colours = [p[0], p[1], p[2], p[3], p[4], accent].map(coverRgb), steps = [], n = r.int(34, 52), x0 = r.at(350, 650), y0 = r.at(380, 640), tight = r() < .4; for (let i = 0; i < n; ++i) steps.push([tight ? x0 + r.at(-60, 60) : r.at(-60, 1060), tight ? y0 + r.at(-60, 60) : r.at(-60, 1060), r.at(70, 210), r.int(0, 5)]);
        for (let i = r.int(3, 7); i--;) steps.push([r.at(0, 1000), r() < .5 ? 0 : 1, r.of([-1, 1])*r.at(80, 230), -1]);
        steps.reverse(); const ground = colours[r.of([0, 4])];
        coverDots(g, (x, y) => { for (const [a, b, q, c] of steps) { if (c < 0) { b ? y += q*Math.exp(-Math.abs(x - a)/70) : x += q*Math.exp(-Math.abs(y - a)/70); continue; } const u = x - a, v = y - b, d = u*u + v*v; if (d < q*q) return colours[c]; const k = Math.sqrt(1 - q*q/d); x = a + u*k, y = b + v*k; } return ground; }, coverFine(g, 1.7));
    },
    // bands that swell and bend, as if something lay under the paper
    stripes(g, r, p, accent)
    {
        const n = r.int(22, 38), bumps = Array.from({ length: r.int(1, 3) }, () => [r.at(230, 770), r.at(280, 760), r.at(130, 280), r.at(.45, .85)*r.of([1, 1, -1])]), dark = r() < .5, across = r() < .4, wave = r.at(0, 34), f = r.at(.005, .011), colours = dark ? [p[4], p[3], p[2]] : [p[0], p[1], accent];
        g.fillStyle = dark ? p[0] : p[4], g.fillRect(0, 0, 1000, 1000), across && (g.translate(1000, 0), g.rotate(Math.PI/2));
        const at = (x, y) => { let u = x + wave*Math.sin(y*f + x*.004); for (const [a, b, q, k] of bumps) { const d = Math.hypot(x - a, y - b)/q; u += (x - a)*k*Math.exp(-d*d*1.1); } return u; };
        for (let k = -6; k < n + 6; ++k) { const a = k*1000/n, b = a + 500/n; g.fillStyle = coverRamp(colours, k < 0 ? 0 : k/n), g.beginPath(); for (let y = -10; y <= 1010; y += 8) g.lineTo(at(a, y), y); for (let y = 1010; y >= -10; y -= 8) g.lineTo(at(b, y), y); g.fill(); }
    },
    // little creatures from an arcade machine that never was
    sprites(g, r, p, accent, { top })
    {
        const n = r.of([1, 3, 4, 5]), s = Math.min(900, 960 - top)/n, dark = r() < .7, colours = dark ? [p[2], p[3], p[4], accent] : [p[0], p[1], p[2], accent], x0 = 500 - s*n/2, y0 = top + (985 - top - s*n)/2, back = dark ? p[0] : p[4];
        g.fillStyle = back, g.fillRect(0, 0, 1000, 1000); g.fillStyle = coverFade(dark ? p[1] : p[3], .3); for (let y = 0; y < 1000; y += 10) g.fillRect(0, y, 1000, 3);
        for (let j = 0; j < n; ++j) for (let i = 0; i < n; ++i)
        {
            const m = n == 1 ? 15 : r.of([9, 11]), q = Math.floor(s*.78/m), half = m + 1 >> 1, body = r.of(colours), eye = r.int(2, 3), row = r.int(m*.3|0, m*.45|0), ox = x0 + i*s + (s - q*m)/2, oy = y0 + j*s + (s - q*m)/2, on = [];
            for (let v = 0; v < m; ++v) for (let u = 0; u < half; ++u) { const edge = Math.hypot((half - 1 - u)/half, (v - m/2 + .5)/m*2), full = edge < .45 || r() < 1.25 - edge*1.05; on[v*m + u] = on[v*m + m - 1 - u] = full; }
            for (let v = 0; v < m; ++v) for (let u = 0; u < m; ++u) { const w = Math.min(u, m - 1 - u), look = v >= row && v < row + (n == 1 ? 2 : 1) && w >= half - 1 - eye && w < half - eye + (n == 1 ? 1 : 0); if (!on[v*m + u] && !look) continue; g.fillStyle = look ? back : v > m*.7 ? coverMix(body, p[1], .45) : v < m*.22 ? coverMix(body, p[4], .4) : body, g.fillRect(ox + u*q, oy + v*q, q + .4, q + .4); }
        }
    },
    // seeds set by the golden angle, as in a sunflower
    seeds(g, r, p, accent, { top })
    {
        const n = r.int(500, 1100), y0 = (1000 + top)/2 - 5, size = Math.min(440, 975 - y0), dark = r() < .6, petals = r.int(3, 8), strong = r.at(0, .6), colours = dark ? [accent, p[4], p[3], p[2]] : [accent, p[2], p[1], p[0]], square = r() < .3, twist = r()*6;
        g.fillStyle = dark ? p[0] : p[4], g.fillRect(0, 0, 1000, 1000);
        for (let i = 1; i < n; ++i) { const t = Math.sqrt(i/n), a = i*2.39996323 + twist, x = 500 + size*t*Math.cos(a), y = y0 + size*t*Math.sin(a), q = size/Math.sqrt(n)*.86*(.32 + .68*t)*(1 - strong*(.5 + .5*Math.cos(a*petals + t*5))); g.fillStyle = coverRamp(colours, t); square ? (g.save(), g.translate(x, y), g.rotate(a), g.fillRect(-q, -q*.7, q*2, q*1.4), g.restore()) : coverDisc(g, x, y, q, g.fillStyle); }
    },
    // a chart of a sky nobody has seen
    chart(g, r, p, accent, { top })
    {
        const y0 = (1000 + top)/2 - 8, size = Math.min(420, 965 - y0), stars = []; g.fillStyle = coverRadial(g, 500, y0, 0, 800, [coverMix(p[0], p[1], .55), p[0]]), g.fillRect(0, 0, 1000, 1000);
        g.strokeStyle = coverFade(p[3], .5), g.lineWidth = 1.6; const ring = (x, y, q) => { g.beginPath(), g.arc(x, y, q, 0, 7), g.stroke(); }; ring(500, y0, size), ring(500, y0, size - 24);
        for (let i = 0; i < 120; ++i) { const w = i/120*6.2832, q = size - (i%10 ? 8 : 24); g.beginPath(), g.moveTo(500 + size*Math.cos(w), y0 + size*Math.sin(w)), g.lineTo(500 + q*Math.cos(w), y0 + q*Math.sin(w)), g.stroke(); }
        g.save(), g.beginPath(), g.arc(500, y0, size - 24, 0, 7), g.clip(), g.strokeStyle = coverFade(p[2], .5); for (let k = 1; k < 4; ++k) ring(500, y0, (size - 24)*k/4); for (let i = 0; i < 12; ++i) g.beginPath(), g.moveTo(500, y0), g.lineTo(500 + size*Math.cos(i*Math.PI/6), y0 + size*Math.sin(i*Math.PI/6)), g.stroke();
        g.strokeStyle = coverFade(accent, .65), g.setLineDash([9, 7]), ring(500 + r.at(-150, 150), y0 + r.at(-150, 150), size*r.at(.6, .85)), g.setLineDash([]); const milk = r()*3; for (let i = 0; i < 1500; ++i) { const u = r.at(-1, 1)*size, v = (r() + r() + r() - 1.5)*120 + Math.sin(u*.006)*50; coverDisc(g, 500 + u*Math.cos(milk) - v*Math.sin(milk), y0 + u*Math.sin(milk) + v*Math.cos(milk), r.at(.5, 1.7), coverFade(p[4], r.at(.1, .5))); }
        for (let i = 0; i < 400 && stars.length < 62; ++i) { const w = r()*7, q = Math.sqrt(r())*(size - 50), s = [500 + q*Math.cos(w), y0 + q*Math.sin(w), 2 + r()**3*8]; stars.every(v => Math.hypot(v[0] - s[0], v[1] - s[1]) > 46) && stars.push(s); }
        g.strokeStyle = coverFade(p[4], .7), g.lineWidth = 2; const free = new Set(stars); for (let k = r.int(5, 7); k--;) { let s = r.of([...free]); free.delete(s); for (let m = r.int(3, 6); m-- && free.size;) { const next = [...free].sort((a, b) => Math.hypot(a[0] - s[0], a[1] - s[1]) - Math.hypot(b[0] - s[0], b[1] - s[1]))[r.int(0, Math.min(1, free.size - 1))]; if (Math.hypot(next[0] - s[0], next[1] - s[1]) > 170) break; g.beginPath(), g.moveTo(s[0], s[1]), g.lineTo(next[0], next[1]), g.stroke(), free.delete(next), s = next; } }
        for (const [x, y, q] of stars) coverDisc(g, x, y, q*3, coverRadial(g, x, y, 0, q*3, [coverFade(p[4], .4), coverFade(p[4], 0)])), coverDisc(g, x, y, q, q > 6 ? accent : p[4]); g.restore();
    },
    // ink pressed in a folded sheet, a little of it soaked out around the edge
    blot(g, r, p, accent, { top })
    {
        const noise = coverNoise(r), dark = r() < .35, y0 = (1000 + top)/2, [back, one, two] = [dark ? p[0] : p[4], dark ? p[4] : p[0], accent].map(coverRgb), f = r.at(.0042, .0062), long = r.at(.75, 1);
        coverDots(g, (x, y) =>
        {
            const u = Math.abs(x - 500), v = y - y0, away = Math.hypot(u/390, v/(400*long)*(1000/(1060 - top*.4))), n = noise(u*f + 3, y*f, 6), h = n - .3 - .34*away**1.8, on = Math.max(0, Math.min(1, h*150)), wash = Math.max(0, Math.min(1, (h + .03)*150))*.26, m = noise(u*f*1.4 + 30, y*f*1.4 + 9, 3), red = Math.max(0, Math.min(1, (m - .57)*90)), deep = .8 + .2*Math.min(1, h*7);
            return [0, 1, 2].map(c => { const q = one[c] + (two[c] - one[c])*red; return back[c] + (q - back[c])*Math.max(on*deep, wash); });
        }, coverFine(g));
    },
    // a doorway of light inside a doorway of light
    glow(g, r, p, accent, { top })
    {
        const what = r.of(['door', 'arch', 'ring', 'pane']), n = r.int(3, 6), dark = r() < .6, y0 = (1000 + top)/2 + 10, list = (dark ? [p[0], p[1], p[2], accent, p[4]] : [p[3], p[2], accent, p[4]]), tint = Array.from({ length: n + 1 }, (_, i) => coverRgb(coverRamp(list, i/n))), w = what == 'pane' ? 390 : what == 'door' ? 290 : 340, h = Math.min(what == 'ring' ? 340 : 410, 955 - y0), drop = r() < .5 ? 0 : .5, noise = coverNoise(r);
        const away = (x, y, k) => { const s = 1 - k/n*.86, a = Math.abs(x - 500), b = y - y0 - h*(1 - s)*drop, c = w*s, d = h*s; if (what == 'ring') return c - Math.hypot(a, b); if (what == 'arch') { const e = -d + c; return b < e ? c - Math.hypot(a, b - e) : Math.min(c - a, d - b); } const q = 40*s, u = a - c + q, v = Math.abs(b) - d + q; return q - Math.hypot(Math.max(0, u), Math.max(0, v)) - Math.min(0, Math.max(u, v)); };
        coverDots(g, (x, y) => { const v = tint[0].slice(); for (let k = 0; k < n; ++k) { const d = away(x, y, k), on = d > 0 ? Math.min(1, d/7 + .5) : 0, halo = d > 0 ? 0 : .5*Math.exp(d/46), t = tint[k + 1], q = on*(.74 + .26*Math.exp(-Math.max(0, d)/60)); for (let c = 0; c < 3; ++c) v[c] += (t[c] - v[c])*Math.max(q, halo); } const s = (noise(x*.01, y*.01, 2) - .5)*8; return v.map(c => c + s); }, coverFine(g));
    },
    // the edge of a world, very close, with the sun just behind it
    crescent(g, r, p, accent)
    {
        const size = r.at(620, 900), a = r.at(.9, 2.2), x = 500 + Math.cos(a)*size*r.at(.8, .9), y = 560 + Math.sin(a)*size*r.at(.8, .9), up = a + Math.PI + r.at(-.35, .35), noise = coverNoise(r), lx = Math.cos(up), ly = Math.sin(up);
        g.fillStyle = p[0], g.fillRect(0, 0, 1000, 1000); for (let i = 0; i < 380; ++i) coverDisc(g, r()*1000, r()*1000, r()**4*3 + .5, coverFade(r() < .85 ? p[4] : accent, r.at(.2, 1)));
        const near = [0, p[0], p[1], p[2], p[3], p[4]].slice(1).map(coverRgb), c = coverSheet(coverFine(g)), d = c.getContext('2d'), n = c.width, image = d.createImageData(n, n);
        for (let j = 0, i = 0; j < n; ++j) for (let k = 0; k < n; ++k, i += 4)
        {
            const u = (k*1000/n - x)/size, v = (j*1000/n - y)/size, q = Math.hypot(u, v), face = Math.max(0, (u*lx + v*ly)/q); let t, on;
            if (q < 1) { const edge = Math.sqrt(1 - q*q); t = face**3*Math.max(0, 1 - edge*1.75)*(1 + .5*(noise(u*9 + 9, v*9 + 9, 4) - .5)*Math.min(1, edge*5)) + .05*noise(u*7 + 9, v*7 + 9, 4), on = Math.min(1, (1 - q)*size*.7); } else t = 1, on = 0;
            const halo = face**4*Math.exp(-Math.abs(q - 1)*(q > 1 ? 15 : 60)), s = Math.min(3.999, t*4), m = s|0, w = s - m;
            for (let e = 0; e < 3; ++e) image.data[i + e] = q < 1 ? near[m][e] + (near[m + 1][e] - near[m][e])*w + (near[4][e] - near[m][e])*halo*.6 : near[3][e] + (near[4][e] - near[3][e])*halo; image.data[i + 3] = 255*Math.max(on, halo*.9);
        }
        d.putImageData(image, 0, 0), g.drawImage(c, 0, 0, 1000, 1000);
        for (let k = r.int(2, 4); k--;) { const q = size*(1.12 + k*.13 + r.at(0, .05)), w = up + r.at(-.3, .3); g.strokeStyle = coverFade(p[4], .5), g.lineWidth = 1.6, g.beginPath(), g.arc(x, y, q, 0, 7), g.stroke(), coverDisc(g, x + q*Math.cos(w), y + q*Math.sin(w), r.at(6, 17), k ? p[3] : accent); }
    },
    // koi from above, under still water and lily leaves
    koi(g, r, p, accent, { top })
    {
        const dark = r() < .65, water = dark ? [coverMix(p[1], p[0], .25), p[0]] : [p[4], coverMix(p[3], p[4], .35)], n = r.int(3, 5), turn = r()*6.3, y0 = (1000 + top)/2, noise = coverNoise(r), body = dark ? p[4] : coverMix(p[4], '#ffffff', .5);
        g.fillStyle = coverRadial(g, 500, y0, 0, 800, water), g.fillRect(0, 0, 1000, 1000);
        for (let k = 0; k < 4; ++k) { const x = r()*1000, y = r()*1000; for (let i = 1; i < 6; ++i) g.strokeStyle = coverFade(dark ? p[3] : p[1], .26 - i*.04), g.lineWidth = 2.2, g.beginPath(), g.arc(x, y, i*r.at(30, 38), 0, 7), g.stroke(); }
        for (let f = 0; f < n; ++f)
        {
            const w = turn + f/n*6.2832, away = r.at(190, 270), size = r.at(150, 200), bend = r.at(.5, 1.1)*(r() < .8 ? 1 : -1), head = [500 + away*Math.cos(w), y0 + away*Math.sin(w)*Math.min(1, (1000 - top)/900)], spine = []; let a = w + Math.PI/2 + r.at(-.4, .4), x = head[0] + Math.cos(a)*size*.6, y = head[1] + Math.sin(a)*size*.6;
            for (let i = 0; i <= 40; ++i) spine.push([x, y, a]), x -= Math.cos(a)*size*.045, y -= Math.sin(a)*size*.045, a -= bend*.045*Math.sin(i/40*3.4 + .3);
            const wide = u => size*.2*(u < .25 ? Math.sqrt(1 - (1 - u/.25)**2*.96) : Math.max(.1, Math.cos((u - .25)/.75*1.5))), side = (i, s, q = 1) => { const [a, b, c] = spine[i], v = wide(i/40)*q*s; return [a - Math.sin(c)*v, b + Math.cos(c)*v]; }, whole = [...spine.map((_, i) => side(i, 1)), ...spine.map((_, i) => side(40 - i, -1))];
            const fin = (i, s, long, spread, back) => { const [x, y] = side(i, s, .85), c = spine[i][2] + Math.PI - s*spread; g.fillStyle = back, g.beginPath(), g.moveTo(x, y), g.quadraticCurveTo(x + Math.cos(c - s*.5)*long*.8, y + Math.sin(c - s*.5)*long*.8, x + Math.cos(c)*long, y + Math.sin(c)*long), g.quadraticCurveTo(x + Math.cos(c + s*.55)*long*.7, y + Math.sin(c + s*.55)*long*.7, ...side(Math.min(40, i + 5), s, .85)), g.fill(); };
            const all = shade => { const c = shade || coverFade(body, .72); fin(12, 1, size*.36, .75, c), fin(12, -1, size*.36, .75, c), fin(25, 1, size*.2, .6, c), fin(25, -1, size*.2, .6, c); const [x, y, q] = spine[39], b = q + Math.PI; for (const s of [-1, 1]) g.fillStyle = c, g.beginPath(), g.moveTo(x, y), g.quadraticCurveTo(x + Math.cos(b + s*.7)*size*.3, y + Math.sin(b + s*.7)*size*.3, x + Math.cos(b + s*.5 + bend*.25)*size*.52, y + Math.sin(b + s*.5 + bend*.25)*size*.52), g.quadraticCurveTo(x + Math.cos(b)*size*.24, y + Math.sin(b)*size*.24, x, y), g.fill(); coverPath(g, whole, shade || body); };
            g.save(), g.translate(20, 30), all(coverFade(p[0], dark ? .4 : .16)), g.restore(), all();
            g.save(), g.beginPath(), whole.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)), g.clip(); for (let k = r.int(3, 5); k--;) { const i = r.int(2, 34), [x, y] = side(i, r.at(-.7, .7)), c = r() < .78 ? accent : dark ? p[2] : p[0]; g.fillStyle = c, g.beginPath(); for (let e = 0; e < 26; ++e) { const v = e/26*6.2832, q = size*(.09 + .16*noise(Math.cos(v)*1.4 + f*3 + 5, Math.sin(v)*1.4 + k*3 + 5, 2)); g[e ? 'lineTo' : 'moveTo'](x + q*Math.cos(v), y + q*Math.sin(v)); } g.fill(); }
            g.strokeStyle = coverFade(p[0], .22), g.lineWidth = 2.5, g.beginPath(), spine.slice(6, 38).forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)), g.stroke(), g.restore(); for (const s of [-1, 1]) coverDisc(g, ...side(3, s, .72), size*.022, p[0]);
        }
        for (let k = r.int(4, 6); k--;) { const e = r()*6.3, x = 500 + Math.cos(e)*r.at(400, 540), y = y0 + Math.sin(e)*r.at(390, 520), q = r.at(60, 125), a = r()*6.3, c = coverMix(p[1], p[2], r.at(.35, .9)); g.fillStyle = coverFade(p[0], .28), g.beginPath(), g.moveTo(x + 14, y + 20), g.arc(x + 14, y + 20, q, a, a + 5.8), g.fill(); g.fillStyle = c, g.beginPath(), g.moveTo(x, y), g.arc(x, y, q, a, a + 5.8), g.fill(); g.strokeStyle = coverFade(p[3], .45), g.lineWidth = 2, g.beginPath(); for (let i = 1; i < 9; ++i) g.moveTo(x, y), g.lineTo(x + q*.9*Math.cos(a + i*.65), y + q*.9*Math.sin(a + i*.65)); g.stroke(); }
    },
    // a moth pinned flat, its wings different every time
    moth(g, r, p, accent, { top })
    {
        const dark = r() < .6, ground = dark ? p[0] : p[4], y0 = (1000 + top)/2 - 30, k = Math.min(1, (1000 - top)/860), noise = coverNoise(r), coats = dark ? [p[2], p[3], p[1], p[4]] : [p[1], p[2], p[0], p[3]], edge = dark ? p[4] : p[0], eye = [r.at(.5, .66), r.at(.1, .16)], bars = r.int(3, 6), lobes = r.at(14, 34);
        g.fillStyle = dark ? coverRadial(g, 500, y0, 0, 760, [coverMix(p[0], p[1], .55), p[0]]) : ground, g.fillRect(0, 0, 1000, 1000), g.save(), g.translate(500, y0), g.scale(k, k);
        // (a wing: how far it reaches at each angle, bands across it, veins, and an eye)
        const wing = (from, to, long, wave, c, spot) =>
        {
            const reach = Array.from({ length: 61 }, (_, i) => { const t = i/60; return long*(.3 + .7*Math.sin(Math.PI*Math.min(1, t*.78 + .24))**.8)*(1 + wave*.05*Math.sin(t*lobes))*(.95 + .1*noise(t*4, long, 2)); }), at = (i, q) => { const a = from + (to - from)*i/60; return [Math.cos(a)*reach[i]*q + 14, Math.sin(a)*reach[i]*q]; };
            const layer = (q, colour) => { g.fillStyle = colour, g.beginPath(), g.moveTo(10, 0); for (let i = 0; i <= 60; ++i) g.lineTo(...at(i, typeof q == 'function' ? q(i/60) : q)); g.closePath(), g.fill(); };
            layer(1, edge), layer(.975, c[0]); for (let b = 0; b < bars; ++b) { const q = .9 - b*.8/bars; layer(t => q + .05*noise(t*7 + b*3, b*5 + long*.01, 2) - .02, c[(b + 1)%c.length]), layer(t => q - .05 + .05*noise(t*7 + b*3, b*5 + long*.01, 2) - .02, c[b%2 ? 0 : 2]); }
            g.strokeStyle = coverFade(edge, .4), g.lineWidth = 2; for (let i = 5; i < 60; i += 7) g.beginPath(), g.moveTo(14, 0), g.lineTo(...at(i, .97)), g.stroke();
            const [x, y] = at(spot, eye[0]), q = long*eye[1]; coverDisc(g, x, y, q, edge), coverDisc(g, x, y, q*.86, accent), coverDisc(g, x, y, q*.5, p[0]), coverDisc(g, x - q*.15, y - q*.16, q*.16, p[4]);
        };
        const low = r.at(240, 350), high = r.at(370, 455), wave = r.of([0, .5, 1.3]), up = r.at(-1.2, -.72), down = r.at(1.2, 1.5);
        for (const s of [-1, 1]) g.save(), g.scale(s, 1), g.translate(0, 40), wing(down, .1, low, wave, coats, 28), g.restore(), g.save(), g.scale(s, 1), g.translate(0, -20), wing(.22, up, high, wave*.6, [coats[1], coats[0], coats[2], coats[3]], 30), g.restore();
        for (const s of [-1, 1]) { g.strokeStyle = edge, g.lineWidth = 4, g.lineCap = 'round', g.beginPath(), g.moveTo(s*8, -92), g.quadraticCurveTo(s*30, -190, s*105, -232), g.stroke(); g.lineWidth = 2; for (let i = 2; i < 12; ++i) { const t = i/12, x = s*(8*(1 - t)**2 + 60*t*(1 - t) + 105*t*t), y = -92*(1 - t)**2 - 380*t*(1 - t) - 232*t*t, q = 24*Math.sin(Math.PI*t) + 5; g.beginPath(), g.moveTo(x - s*q*.4, y - q), g.lineTo(x, y), g.lineTo(x + s*q, y + q*.35), g.stroke(); } }
        for (let i = 0; i < 13; ++i) { const t = i/12; g.fillStyle = i%2 ? coats[0] : coverMix(coats[2], p[0], .2), g.beginPath(), g.ellipse(0, -70 + t*245, 30*(1 - t*.62) + 3, 15, 0, 0, 7), g.fill(); } coverDisc(g, 0, -88, 23, coats[1]), coverDisc(g, -13, -97, 6, p[0]), coverDisc(g, 13, -97, 6, p[0]); g.restore();
    },
    // a face put together from a few plain shapes
    face(g, r, p, accent, { top })
    {
        const h = 940 - top, y = v => top + 30 + v*h, dark = r() < .4, colours = [p[1], p[2], p[3], accent], ground = dark ? p[0] : p[4], left = r.of(colours), other = c => { let q; do q = r.of(colours); while (q == c); return q; }, right = other(left), line = dark ? p[4] : p[0], wide = r.at(235, 290), cx = 500, turn = r() < .5 ? 1 : -1;
        g.fillStyle = ground, g.fillRect(0, 0, 1000, 1000); coverDisc(g, 500 + turn*r.at(170, 260), y(.3), r.at(180, 260), coverMix(other(right), ground, .3)); g.translate(500, 0), g.scale(turn, 1), g.translate(-500, 0);
        // (shoulders and neck, then the two halves of the head)
        g.fillStyle = other(left), g.beginPath(), g.ellipse(cx, 1040, 400, h*.21, 0, 0, 7), g.fill(), g.fillStyle = coverMix(right, p[0], .35), g.fillRect(cx - 75, y(.68), 150, h*.24);
        const half = (s, c) => { g.save(), g.beginPath(), g.rect(s < 0 ? 0 : cx, 0, s < 0 ? cx : 1000, 1000), g.clip(), g.fillStyle = c, g.beginPath(), g.ellipse(cx, y(.44), wide, h*.36, 0, 0, 7), g.fill(), g.restore(); }; half(-1, left), half(1, right);
        // hair: a cap, stripes or a bun
        const hair = r.int(0, 2), hc = dark ? p[3] : p[0]; g.save(), g.beginPath(), g.ellipse(cx, y(.44), wide + 14, h*.36 + 14, 0, 0, 7), g.clip(), g.fillStyle = hc; if (hair == 1) for (let i = 0; i < 9; ++i) g.fillRect(cx - wide - 10 + i*(wide*2 + 20)/9, 0, (wide*2 + 20)/18, y(.24)); else coverPath(g, [[0, 0], [1000, 0], [1000, y(.36)], [cx + 30, y(.17)], [0, y(.3)]], hc); g.restore(); hair == 2 && coverDisc(g, cx + 40, y(.07), h*.085, hc);
        // brow and nose in one line, the eyes unlike each other, the mouth
        const ey = y(.42), e1 = cx - wide*.46, e2 = cx + wide*.46, q = r.at(46, 60), lid = r() < .5; g.strokeStyle = line, g.lineWidth = 13, g.lineCap = g.lineJoin = 'round', g.beginPath(), g.arc(e1, ey, q*1.55, Math.PI*1.1, Math.PI*1.72), g.quadraticCurveTo(cx + 4, ey, cx + 6, y(.55)), g.lineTo(cx - 46, y(.565)), g.stroke();
        coverPath(g, [[e1 - q*1.35, ey], [e1, ey - q*.9], [e1 + q*1.35, ey], [e1, ey + q*.9]], p[4]), coverDisc(g, e1, ey, q*.52, p[0]), coverDisc(g, e1 - q*.15, ey - q*.17, q*.14, p[4]); coverDisc(g, e2, ey, q*.95, dark ? p[4] : p[0]), coverDisc(g, e2, ey, q*.55, accent == right ? p[4] : accent), coverDisc(g, e2, ey, q*.24, p[0]); if (lid) g.fillStyle = coverMix(right, p[0], .3), g.beginPath(), g.arc(e2, ey, q, Math.PI, 0), g.fill();
        const my = y(.665), mw = r.at(62, 92), mouth = accent == left ? p[0] : accent; g.fillStyle = mouth, g.beginPath(), g.arc(cx - mw*.4, my, mw*.42, Math.PI, 0), g.arc(cx + mw*.4, my, mw*.42, Math.PI, 0), g.fill(), g.fillStyle = coverMix(mouth, p[0], .35), g.beginPath(), g.ellipse(cx, my, mw*.82, mw*.45, 0, 0, Math.PI), g.fill();
        // an earring, a cheek
        r() < .7 && (g.fillStyle = p[3] == right ? p[4] : p[3], coverPath(g, [[cx + wide - 4, y(.52)], [cx + wide + 34, y(.61)], [cx + wide - 38, y(.61)]], g.fillStyle)); coverDisc(g, e1 - 12, y(.565), 30, coverFade(accent == left ? p[4] : accent, .55));
    },
    // toadstools in the grass after rain
    mushrooms(g, r, p, accent, { top })
    {
        const dark = r() < .5, noise = coverNoise(r), base = r.at(850, 900), stem = dark ? coverMix(p[4], p[3], .3) : coverMix(p[4], '#ffffff', .4), n = r.int(5, 8), room = base - top; g.fillStyle = coverLinear(g, 0, 0, 0, base, dark ? [p[0], coverMix(p[1], p[0], .2)] : [p[4], coverMix(p[3], p[4], .45)]), g.fillRect(0, 0, 1000, 1000);
        coverDisc(g, r.at(300, 700), top + room*.42, room*.33, dark ? coverMix(p[1], p[2], .4) : coverMix(p[3], p[4], .1));
        const list = Array.from({ length: n }, (_, i) => { const big = i < 2; return { x: big ? (i ? r.at(620, 720) : r.at(290, 400)) : r.at(80, 920), tall: room*(big ? r.at(.5, .76) : r.at(.15, .38)), wide: big ? r.at(150, 215) : r.at(52, 100), lean: r.at(-60, 60), c: big ? (i ? p[2] : accent) : r.of([accent, p[2], p[3]]), z: big ? 0 : 1 }; }).sort((a, b) => a.z - b.z || b.tall - a.tall);
        for (const { x, tall, wide, lean, c } of list)
        {
            const X = x + lean, Y = base + 12 - tall, w = wide*.17, h = wide*r.at(.72, 1); g.fillStyle = coverLinear(g, x - w, 0, x + w*1.6, 0, [stem, coverMix(stem, p[1], .5)]), g.beginPath(), g.moveTo(x - w*1.5, base + 30), g.quadraticCurveTo(x - w*.6, Y + tall*.5, X - w, Y), g.lineTo(X + w, Y), g.quadraticCurveTo(x + w*1.1, Y + tall*.5, x + w*1.7, base + 30), g.fill();
            g.fillStyle = coverMix(stem, p[1], .35), g.beginPath(), g.ellipse(X, Y, wide*.96, wide*.17, 0, 0, 7), g.fill(), g.strokeStyle = coverFade(p[0], .3), g.lineWidth = 1.6, g.beginPath(); for (let i = -9; i <= 9; ++i) g.moveTo(X + i*w*.1, Y - 2), g.lineTo(X + wide*.94*Math.sin(i/9*1.5), Y + wide*.165*Math.cos(i/9*1.5)); g.stroke();
            const cap = () => { g.beginPath(), g.moveTo(X - wide, Y), g.bezierCurveTo(X - wide*.95, Y - h*.95, X - wide*.4, Y - h*1.2, X, Y - h*1.2), g.bezierCurveTo(X + wide*.4, Y - h*1.2, X + wide*.95, Y - h*.95, X + wide, Y), g.quadraticCurveTo(X, Y + wide*.13, X - wide, Y); };
            g.save(), cap(), g.fillStyle = coverLinear(g, X - wide, Y - h, X + wide, Y, [coverMix(c, p[4], .22), c, coverMix(c, p[0], .4)]), g.fill(), g.clip(); for (let i = 0; i < 15; ++i) { const u = r.at(-.95, .95), v = r.at(.08, 1.05), q = wide*r.at(.05, .13)*(1 - Math.abs(u)*.3); g.fillStyle = coverFade(coverMix(p[4], '#ffffff', .3), .92), g.beginPath(), g.ellipse(X + u*wide, Y - v*h, q*(1 - Math.abs(u)*.45), q*.82, u*.7, 0, 7), g.fill(); } g.restore();
        }
        g.fillStyle = dark ? coverMix(p[0], p[1], .25) : p[1], g.beginPath(), g.moveTo(0, 1000); for (let x = 0; x <= 1000; x += 10) g.lineTo(x, base + 30*(noise(x*.007, 2, 2) - .5)); g.lineTo(1000, 1000), g.fill(); g.lineCap = 'round'; for (let i = 0; i < 150; ++i) { const x = r()*1000, h = r.at(22, 80), b = r.at(-24, 24); g.strokeStyle = coverMix(dark ? p[1] : p[1], r() < .5 ? p[2] : p[0], r.at(0, .5)), g.lineWidth = r.at(2, 5), g.beginPath(), g.moveTo(x, base + 30), g.quadraticCurveTo(x, base - h*.4, x + b, base + 10 - h), g.stroke(); }
        for (let i = 0; i < 46; ++i) coverDisc(g, r()*1000, top + r()*room*.9, r.at(1.5, 5), coverFade(dark ? p[4] : p[1], r.at(.15, .6)));
    },
    // slices of fruit, cut across
    citrus(g, r, p, accent)
    {
        const dark = r() < .5, ground = dark ? p[r.int(0, 1)] : r.of([p[4], p[3]]), list = [], flesh = [accent, p[3], p[2]].filter(c => c != ground), pith = coverMix(p[4], '#ffffff', .4); g.fillStyle = ground, g.fillRect(0, 0, 1000, 1000);
        const leaf = (x, y, a, long) => { const c = coverMix(p[1], p[2], r()*.8); g.save(), g.translate(x, y), g.rotate(a), g.fillStyle = c == ground ? p[2] : c, g.beginPath(), g.moveTo(0, 0), g.quadraticCurveTo(long*.5, -long*.42, long, 0), g.quadraticCurveTo(long*.5, long*.42, 0, 0), g.fill(), g.strokeStyle = coverFade(p[4], .5), g.lineWidth = 3, g.beginPath(), g.moveTo(8, 0), g.lineTo(long*.86, 0), g.stroke(), g.restore(); };
        for (let i = 0; i < 1500 && list.length < 26; ++i) { const s = i < 200 ? r.at(150, 215) : i < 700 ? r.at(90, 140) : r.at(48, 74), x = r.at(-40, 1040), y = r.at(-40, 1040); if (list.every(([a, b, c]) => Math.hypot(a - x, b - y) > c + s + 16)) list.push([x, y, s]); }
        for (const [x, y, s] of list) if (r() < .5) { const a = r()*6.3; for (const k of [-.45, .45]) leaf(x + s*.8*Math.cos(a), y + s*.8*Math.sin(a), a + k, s*.75); }
        for (const [x, y, s] of list)
        {
            const c = r.of(flesh), rind = coverMix(c, p[0], .14), n = r.int(8, 11), turn = r()*6.3, half = r() < .2, cut = () => { g.beginPath(), g.arc(0, 0, s, 0, half ? Math.PI : 7), g.closePath(), g.clip(); };
            g.save(), g.translate(x + 9, y + 13), g.rotate(half ? turn : 0), g.fillStyle = coverFade(p[0], .22), g.beginPath(), g.arc(0, 0, s, 0, half ? Math.PI : 7), g.fill(), g.restore();
            g.save(), g.translate(x, y), g.rotate(turn), cut(), coverDisc(g, 0, 0, s, rind), coverDisc(g, 0, 0, s*.93, pith);
            for (let k = 0; k < n; ++k)
            {
                const a = k/n*6.2832, w = 6.2832/n, q = s*.86, i = s*.09, gap = s*.028/q; g.fillStyle = coverMix(c, p[4], r.at(.02, .16)), g.strokeStyle = g.fillStyle, g.lineWidth = s*.07, g.lineJoin = 'round', g.beginPath(), g.moveTo(Math.cos(a + w/2)*i*1.9, Math.sin(a + w/2)*i*1.9); for (let u = 0; u <= 8; ++u) { const b = a + gap*2.6 + (w - gap*5.2)*u/8; g.lineTo(Math.cos(b)*q*.95, Math.sin(b)*q*.95); } g.closePath(), g.fill(), g.stroke();
                g.strokeStyle = coverFade(p[4], .4), g.lineWidth = s*.016, g.lineCap = 'round', g.beginPath(); for (let u = 0; u < 9; ++u) { const b = a + w*r.at(.24, .76), d = r.at(.4, .74)*q; g.moveTo(Math.cos(b)*d, Math.sin(b)*d), g.lineTo(Math.cos(b)*(d + s*.09), Math.sin(b)*(d + s*.09)); } g.stroke();
            }
            coverDisc(g, 0, 0, s*.07, pith), g.restore();
        }
    },
    // balloons over low hills in the morning
    balloons(g, r, p, accent, { top })
    {
        const dusk = r() < .35, noise = coverNoise(r), sky = dusk ? [p[0], p[1], p[2]] : [p[2], p[3], p[4]], colours = [accent, p[0], p[1], p[4], p[2], p[3]], list = []; g.fillStyle = coverLinear(g, 0, 0, 0, 820, sky), g.fillRect(0, 0, 1000, 1000);
        coverDisc(g, r.at(150, 850), r.at(560, 680), r.at(60, 100), coverFade(dusk ? p[3] : '#ffffff', .75));
        for (let k = 0; k < 5; ++k) { const x = r()*1000, y = top + r.at(60, 560), w = r.at(90, 170); g.fillStyle = coverFade(dusk ? p[3] : '#ffffff', dusk ? .18 : .6), g.beginPath(); for (let i = 0; i < 5; ++i) { const u = i/4*2 - 1, q = w*(.34 - .16*u*u)*r.at(.8, 1.2); g.moveTo(x + u*w + q, y), g.arc(x + u*w, y - q*.3, q, 0, 7); } g.rect(x - w, y - w*.1, w*2, w*.24), g.fill('nonzero'); }
        const balloon = (x, y, s) =>
        {
            const two = r.of([[0, 3], [1, 4], [2, 3], [0, 5], [1, 5]]).map(i => colours[i]), n = r.of([3, 4, 5]), band = r() < .5, edge = v => v < 0 ? Math.sqrt(1 - v*v) : v < .35 ? Math.cos(v*.72) : Math.max(.15, Math.cos(.252) - (v - .35)*.88), low = 1.25;
            const strip = (a, b, c) => { g.fillStyle = c, g.beginPath(); for (let i = 0; i <= 40; ++i) { const v = -1 + (1 + low)*i/40; g.lineTo(x + s*edge(v)*a, y + v*s); } for (let i = 40; i >= 0; --i) { const v = -1 + (1 + low)*i/40; g.lineTo(x + s*edge(v)*b, y + v*s); } g.fill(); };
            strip(-1, 1, two[0]); for (let k = -n; k < n; ++k) if (k & 1) strip(Math.sin(k/n*Math.PI/2), Math.sin((k + 1)/n*Math.PI/2), two[1]);
            if (band) { g.save(), g.beginPath(), g.rect(x - s, y + s*.02, s*2, s*.3), g.clip(), strip(-1, 1, colours[r.int(0, 3)]), g.restore(); }
            g.save(), g.beginPath(), g.arc(x, y, s*1.6, 0, 7), g.clip(), strip(-1, 1, coverLinear(g, x - s, y - s, x + s, y + s*.6, [coverFade('#ffffff', .28), coverFade('#ffffff', 0), coverFade(p[0], .42)])), g.restore();
            g.strokeStyle = coverFade(p[0], .8), g.lineWidth = Math.max(1, s*.016), g.beginPath(); for (const u of [-1, 1]) g.moveTo(x + u*s*.17, y + s*low), g.lineTo(x + u*s*.12, y + s*1.52); g.stroke(); g.fillStyle = coverMix(p[1], p[0], .5), g.fillRect(x - s*.14, y + s*1.5, s*.28, s*.2), g.fillStyle = coverMix(p[3], p[1], .3), g.fillRect(x - s*.155, y + s*1.48, s*.31, s*.05);
        };
        for (let i = 0; i < 900 && list.length < 9; ++i) { const s = !list.length ? r.at(165, 195) : list.length < 3 ? r.at(80, 115) : r.at(26, 54), x = r.at(s*.8, 1000 - s*.8), y = r.at(top + s*1.12, Math.max(top + s*1.2, 760 - s*1.6)); if (list.every(([a, b, c]) => Math.abs(a - x) > (c + s)*1.02 || Math.abs(b - y) > (c + s)*1.45)) list.push([x, y, s]); }
        list.reverse().forEach(b => balloon(...b));
        for (let k = 0; k < 3; ++k) { g.fillStyle = coverMix(coverMix(p[2], p[1], .3 + k*.3), dusk ? p[0] : p[1], .25 + k*.2), g.beginPath(), g.moveTo(0, 1000); for (let x = 0; x <= 1000; x += 8) g.lineTo(x, 850 + k*52 - 90*(noise(x*.0045 + k*7, k*3, 2) - .35)); g.lineTo(1000, 1000), g.fill(); }
    },
    // a cabin in the snow at night, somebody home
    cabin(g, r, p, accent, { top })
    {
        const noise = coverNoise(r), snow = coverMix(p[4], p[3], .25), base = r.at(740, 780), warm = coverLight(accent) > .35 ? accent : p[3], hx = r.at(400, 620), hw = r.at(150, 185), hh = r.at(100, 125); g.fillStyle = coverLinear(g, 0, 0, 0, base, [p[0], coverMix(p[0], p[1], .7), p[1], coverMix(p[1], p[2], .5)]), g.fillRect(0, 0, 1000, 1000);
        for (let i = 0; i < 150; ++i) coverDisc(g, r()*1000, r()*base*.8, r()**3*2.6 + .8, coverFade(p[4], r.at(.3, .95))); const mx = hx > 510 ? r.at(170, 330) : r.at(690, 840), my = top + r.at(100, 160), ms = r.at(44, 70); coverDisc(g, mx, my, ms*3.2, coverRadial(g, mx, my, ms*.8, ms*3.2, [coverFade(p[4], .28), coverFade(p[4], 0)])), coverDisc(g, mx, my, ms, p[4]);
        for (let k = 0; k < 2; ++k) { g.fillStyle = coverMix(p[1], k ? p[0] : p[2], k ? .3 : .45), g.beginPath(), g.moveTo(0, 1000); for (let x = 0; x <= 1000; x += 5) g.lineTo(x, base - 40 - (k ? 130 : 260)*noise(x*(k ? .008 : .0055) + k*9, k*5, 4)); g.lineTo(1000, 1000), g.fill(); }
        const pine = (x, y, h) => { const w = h*.27, c = coverMix(p[0], p[1], r.at(.05, .4)); g.fillStyle = c, g.fillRect(x - h*.02, y - h*.1, h*.04, h*.12); for (let k = 0; k < 5; ++k) { const t = k/5, a = y - h*(.08 + (1 - t)*0) - h*.17*k, q = w*(1 - t*.8), e = h*.3; coverPath(g, [[x - q, a], [x, a - e], [x + q, a]], c); coverPath(g, [[x - q*.72, a - e*.28], [x, a - e], [x + q*.5, a - e*.5], [x + q*.1, a - e*.42], [x - q*.2, a - e*.52]], coverFade(snow, .85)); } };
        for (let i = 0; i < 15; ++i) { const x = i*72 + r.at(-26, 26); pine(x, base + 20, r.at(120, 210)*(Math.abs(x - hx) < hw + 40 ? .8 : 1.15)); }
        const ground = (y, c, k) => { g.fillStyle = c, g.beginPath(), g.moveTo(0, 1000); for (let x = 0; x <= 1000; x += 8) g.lineTo(x, y + 44*(noise(x*.0045 + k, k, 2) - .5)); g.lineTo(1000, 1000), g.fill(); }; ground(base, coverLinear(g, 0, base, 0, 1000, [coverMix(snow, p[2], .2), coverMix(snow, p[2], .5)]), 3);
        // (light on the snow, then the house)
        const y = base + 46; coverDisc(g, hx, y, 330, coverRadial(g, hx, y, 0, 330, [coverFade(warm, .5), coverFade(warm, 0)])); const wall = coverMix(p[0], p[1], .3); g.fillStyle = wall, g.fillRect(hx - hw, y - hh, hw*2, hh); g.strokeStyle = coverFade(p[2], .35), g.lineWidth = 2.5, g.beginPath(); for (let k = 1; k < 7; ++k) g.moveTo(hx - hw, y - hh*k/7), g.lineTo(hx + hw, y - hh*k/7); g.stroke();
        const cx = hx + hw*.5; g.fillStyle = coverMix(wall, p[2], .25), g.fillRect(cx - 17, y - hh*2.35, 34, hh*.9), g.fillStyle = snow, g.fillRect(cx - 21, y - hh*2.42, 42, 11); for (let i = 0; i < 26; ++i) { const t = i/26; coverDisc(g, cx + 70*t*t + 16*Math.sin(t*8), y - hh*2.5 - t*170, 10 + t*24, coverFade(p[4], .13*(1 - t))); }
        coverPath(g, [[hx - hw - 34, y - hh + 6], [hx - hw*.58, y - hh*1.98], [hx + hw*.58, y - hh*1.98], [hx + hw + 34, y - hh + 6]], snow); coverPath(g, [[hx - hw - 34, y - hh + 6], [hx + hw + 34, y - hh + 6], [hx + hw + 24, y - hh - 8], [hx - hw - 24, y - hh - 8]], coverMix(snow, p[2], .45));
        for (const u of [-.62, .16, .62]) { const w = hw*.27, h = hh*.42, x = hx + u*hw - w/2, v = y - hh*.76; g.fillStyle = coverMix(warm, '#ffffff', .25), g.fillRect(x, v, w, h), g.strokeStyle = p[0], g.lineWidth = 4, g.strokeRect(x, v, w, h), g.beginPath(), g.moveTo(x + w/2, v), g.lineTo(x + w/2, v + h), g.moveTo(x, v + h/2), g.lineTo(x + w, v + h/2), g.stroke(); } g.fillStyle = coverMix(accent, p[0], .35), g.fillRect(hx - hw*.36, y - hh*.72, hw*.28, hh*.72);
        ground(base + 74, coverMix(snow, '#ffffff', .15), 11); pine(hx > 510 ? r.at(70, 160) : r.at(840, 930), base + 150, r.at(330, 420)); for (let i = 0; i < 13; ++i) { const t = i/12; g.fillStyle = coverFade(p[2], .5), g.beginPath(), g.ellipse(hx - hw*.2 + 110*Math.sin(t*2.6) + (i%2 ? 9 : -9)*(1 + t), base + 84 + t*150, 5 + t*5, 3 + t*3.4, .3, 0, 7), g.fill(); }
        for (let i = 0; i < 210; ++i) coverDisc(g, r()*1000, r()*1000, r.at(1.4, 5), coverFade('#ffffff', r.at(.35, .9)));
    },
    // a cassette, or a few of them
    cassette(g, r, p, accent, { top })
    {
        const dark = r() < .4, ground = dark ? p[1] : r.of([p[3], p[4]]), n = r.of([1, 1, 3]), y0 = (1000 + top)/2, bodies = [p[0], p[2], accent, p[4]].filter(c => c != ground); g.fillStyle = ground, g.fillRect(0, 0, 1000, 1000);
        const box = (x, y, w, h, q, c) => { g.fillStyle = c, g.beginPath(), g.roundRect(x, y, w, h, q), g.fill(); };
        for (let k = 0; k < n; ++k)
        {
            const body = n == 1 ? r.of(bodies) : bodies[k%bodies.length], light = coverLight(body) > .5, line = light ? p[0] : p[4], paper = body == p[4] ? p[3] : coverMix(p[4], '#ffffff', .2), tones = [accent, p[2], p[3], p[1]].filter(c => c != body); g.save(), g.translate(500, n == 1 ? y0 : y0 + (k - 1)*Math.min(255, (1000 - top)*.29)), g.rotate(n == 1 ? r.at(-.2, .2) : r.at(-.07, .07)), g.scale(n == 1 ? 1 : .56, n == 1 ? 1 : .56);
            g.save(), g.translate(16, 24), box(-390, -245, 780, 490, 26, coverFade(p[0], .3)), g.restore(), box(-390, -245, 780, 490, 26, body), g.strokeStyle = coverFade(line, .3), g.lineWidth = 3, g.beginPath(), g.roundRect(-378, -233, 756, 466, 18), g.stroke();
            box(-340, -205, 680, 330, 14, paper); g.save(), g.beginPath(), g.roundRect(-340, -205, 680, 330, 14), g.clip(); const how = r.int(0, 2); if (how == 0) for (let i = 0; i < 4; ++i) g.fillStyle = tones[i%tones.length], g.fillRect(-340, -90 + i*44, 680, 44); else if (how == 1) for (let i = 0; i < 4; ++i) coverPath(g, [[-90 + i*90, 125], [0 + i*90, 125], [240 + i*90, -110], [150 + i*90, -110]], tones[i%tones.length]); else for (let i = 4; i; --i) coverDisc(g, 0, 125, i*78, tones[i%tones.length]); g.restore();
            g.strokeStyle = coverFade(p[0], .4), g.lineWidth = 3, g.beginPath(), g.moveTo(-300, -120), g.lineTo(300, -120), g.stroke(); g.strokeStyle = p[1], g.lineWidth = 5, g.lineCap = 'round', g.beginPath(), g.moveTo(-290, -148); for (let i = 1; i < 34; ++i) g.lineTo(-290 + i*9, -148 + r.at(-16, 9)); g.stroke();
            box(-205, -62, 410, 128, 64, coverMix(p[0], body, .12)); const full = r.at(.25, .75); g.save(), g.beginPath(), g.rect(-95, -44, 190, 92), g.clip(), g.fillStyle = coverMix(p[0], p[1], .5), g.fillRect(-95, -44, 190, 92), coverDisc(g, -140, 2, 60 + 70*full, coverMix(p[1], p[0], .1)), coverDisc(g, 140, 2, 130 - 70*full, coverMix(p[1], p[0], .1)), g.fillStyle = coverFade('#ffffff', .1), g.fillRect(-95, -44, 190, 30), g.restore();
            for (const u of [-140, 140]) { coverDisc(g, u, 2, 48, p[4]), coverDisc(g, u, 2, 34, coverMix(p[0], p[1], .2)); const a = r()*2; g.fillStyle = p[4]; for (let i = 0; i < 6; ++i) g.save(), g.translate(u, 2), g.rotate(a + i*1.0472), g.fillRect(20, -5, 16, 10), g.restore(); }
            coverPath(g, [[-250, 245], [-222, 152], [222, 152], [250, 245]], coverMix(body, light ? p[0] : p[4], .13)); for (const [u, q] of [[-165, 15], [165, 15], [-85, 11], [85, 11]]) coverDisc(g, u, 210, q, coverMix(p[0], body, .2)); for (const [u, v] of [[-362, -218], [362, -218], [-362, 218], [362, 218]]) coverDisc(g, u, v, 9, coverMix(body, line, .4)); g.restore();
        }
    },
    // round waves, row before row, as on old cloth
    waves(g, r, p, accent, { top })
    {
        const n = r.int(4, 7), s = 1000/n/2, rings = r.int(4, 6), dark = r() < .5, noise = coverNoise(r), hot = r.int(2, 5), start = top + r.at(150, 290); g.fillStyle = coverLinear(g, 0, 0, 0, start + 200, dark ? [p[0], p[1]] : [p[4], coverMix(p[3], p[4], .4)]), g.fillRect(0, 0, 1000, 1000);
        const q = r.at(80, 130); coverDisc(g, r.at(250, 750), start - 20, q, accent); const line = dark ? p[4] : p[0];
        for (let j = 0, y = start; y < 1000 + s*2; ++j, y += s*.5) for (let i = -1; i <= n; ++i)
        {
            const x = (i*2 + (j & 1) + 1)*s, lift = 34*(noise(x*.004, j*.3, 2) - .5), t = Math.min(1, j/14), base = coverRamp(dark ? [p[2], p[1], p[0]] : [p[2], p[2], p[1]], Math.max(0, Math.min(1, t + (noise(x*.006 + 9, j*.4, 2) - .5)*.8))), c = Math.floor(noise(i*1.7 + 3, j*1.3 + 5, 1)*9) == hot ? accent : base;
            for (let k = rings; k; --k) coverDisc(g, x, y + lift + s, s*1.03*k/rings, k == rings ? line : k%2 == rings%2 ? coverMix(p[4], c, .12) : c), k == rings && coverDisc(g, x, y + lift + s, s*1.03 - 4, c);
        }
    },
    // birds on the wires
    wires(g, r, p, accent, { top })
    {
        const sky = r.of([[p[3], p[4]], [p[4], p[3]], [accent, p[3]], [p[1], p[2]]]), line = coverLight(sky[0]) + coverLight(sky[1]) > .7 ? p[0] : p[4], n = r.int(4, 6), tilt = r.at(-90, 90), from = top + r.at(120, 190), step = r.at(82, 108), sag = r.at(30, 95), pole = r() < .7 ? r.of([r.at(130, 220), r.at(780, 870)]) : 0, spots = []; g.fillStyle = coverLinear(g, 0, 0, 0, 1000, sky), g.fillRect(0, 0, 1000, 1000);
        const wire = (k, x) => { const u = (x - 500)/500; return from + k*step + tilt*u + sag*(1 - u*u)*(1 + k*.07); };
        g.strokeStyle = g.fillStyle = line, g.lineCap = 'round'; for (let k = 0; k < n; ++k) { g.lineWidth = 3.6, g.beginPath(); for (let x = -10; x <= 1010; x += 10) g.lineTo(x, wire(k, x)); g.stroke(); }
        if (pole) { g.fillRect(pole - 13, from - 105, 26, 1200); for (let k = 0; k < n; k += 2) { const y = wire(k, pole); g.fillRect(pole - 105, y + 6, 210, 13); for (const u of [-88, -46, 46, 88]) g.fillRect(pole + u - 6, y - 14, 12, 22); } }
        const bird = (x, y, s, way, c) =>
        {
            g.save(), g.translate(x, y), g.scale(way*s, s), g.fillStyle = c, g.beginPath(), g.moveTo(-50, 8), g.quadraticCurveTo(-26, -8, -14, -25), g.bezierCurveTo(-6, -44, 4, -50, 12, -52), g.bezierCurveTo(16, -66, 36, -66, 39, -52), g.lineTo(51, -47), g.lineTo(38, -43), g.bezierCurveTo(37, -24, 26, -5, 4, -3), g.quadraticCurveTo(-14, -2, -50, 8), g.fill(); coverDisc(g, 28, -54, 2.6, sky[0]); g.strokeStyle = c, g.lineWidth = 3, g.beginPath(), g.moveTo(4, -5), g.lineTo(5, 2), g.moveTo(12, -6), g.lineTo(13, 2), g.stroke(); g.restore();
        };
        const flock = r.int(9, 17); for (let i = 0; i < 400 && spots.length < flock; ++i) { const k = r.int(0, n - 1), x = r.at(60, 940); if (Math.abs(x - pole) > 130 && spots.every(([a, b]) => b != k || Math.abs(a - x) > 88)) spots.push([x, k]); }
        const odd = r.int(0, spots.length - 1), hot = sky.includes(accent) ? (line == p[0] ? p[1] : p[3]) : accent; spots.forEach(([x, k], i) => bird(x, wire(k, x) - 2, r.at(1, 1.25), r() < .5 ? 1 : -1, i == odd ? hot : line));
        for (let i = r.int(2, 4); i--;) { const x = r.at(100, 900), y = top + r.at(40, 100), s = r.at(14, 24); g.strokeStyle = line, g.lineWidth = 4, g.beginPath(), g.moveTo(x - s, y - s*.4), g.quadraticCurveTo(x - s*.3, y - s*.7, x, y), g.quadraticCurveTo(x + s*.3, y - s*.7, x + s, y - s*.4), g.stroke(); }
    },
    // piano keys that would not lie flat: a long wave of them, or a spiral
    keys(g, r, p, accent, { top })
    {
        const spiral = r() < .45, ground = r.of([p[1], p[2], p[3], accent]), y0 = (1000 + top)/2, room = 1000 - top, white = coverMix(p[4], '#ffffff', .3), n = spiral ? 70 : 42, lit = [accent, p[2], p[3], p[1]].filter(c => c != ground), swing = r.at(.16, .24)*room*r.of([-1, 1]), slant = r.at(-.14, .14)*room, turns = r.at(2, 2.4), start = r()*6.3, way = r.of([-1, 1]);
        g.fillStyle = ground, g.fillRect(0, 0, 1000, 1000);
        // (along the row, u 0 to 1: the middle of the keys and how long they are there)
        const mid = u => { if (!spiral) return [-90 + 1180*u, y0 + swing*Math.sin(u*6.6 + .3) + slant*(u*2 - 1)]; const a = start + way*turns*6.2832*u, d = room*(.47 - .4*u**.85)*.86; return [500 + d*Math.cos(a), y0 + d*Math.sin(a)]; }, long = u => spiral ? room*(.082 - .056*u) : room*(.15 + .05*Math.sin(u*5 + 1));
        const edge = (u, s) => { const [x, y] = mid(u), [a, b] = mid(u + .001), d = Math.hypot(a - x, b - y), w = long(u)*s*(spiral ? way : 1); return [x - (b - y)/d*w, y + (a - x)/d*w]; }, key = (a, b, s, t, c) => { const list = []; for (let i = 0; i <= 4; ++i) list.push(edge(a + (b - a)*i/4, s)); for (let i = 4; i >= 0; --i) list.push(edge(a + (b - a)*i/4, t)); coverPath(g, list, c); };
        g.save(), g.translate(16, 26); for (let i = 0; i < n; ++i) key(i/n, (i + 1.04)/n, -1, 1, coverMix(ground, p[0], .4)); g.restore(); for (let i = 0; i < n; ++i) key(i/n, (i + 1.04)/n, -1.05, 1.05, p[0]);
        const down = new Set(Array.from({ length: r.int(4, 7) }, () => r.int(2, n - 3))); for (let i = 0; i < n; ++i) { const c = down.has(i) ? r.of(lit) : white; key((i + .05)/n, (i + .95)/n, -1, 1, c), key((i + .05)/n, (i + .95)/n, .88, 1, coverMix(c, p[0], .16)); }
        for (let i = 1; i < n; ++i) if (![0, 3].includes(i%7)) { const a = (i - .29)/n, b = (i + .29)/n; key(a, b, -1, .22, p[0]), key(a + .1/n, b - .1/n, -.96, .12, coverMix(p[0], p[4], .17)); }
    },
});
