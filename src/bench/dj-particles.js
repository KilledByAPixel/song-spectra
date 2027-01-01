'use strict';

///////////////////////////////////////////////////////////////////////////////
// dj-particles.js - particles (overnight 10), WebGL point sprites
//
// Every note throws soft glowing particles (a radial glow with a hot centre, added together, so
// where they crowd they bloom), from a place set by its part and pitch:
//   - drums burst: the kick from the centre, snares and claps to its sides, hats and cymbals
//     as sparks falling from above, toms and percussion low
//   - the bass glows along the floor, by pitch
//   - pads (spad, strings, pad) drift as large warm orbs
//   - leads streak across the screen at their pitch's height, leaving a trail
//   - keys, bells, mallets and plucks sparkle at their pitch's height
// All of them ride a gentle curl flow through a field of dust that never dies (brighter with the
// energy, thrown outward by the kick), and a chord change tints the field toward its hue.
// At most 4000 live (a burst past that is cut short); dt is the kit's, capped, so a tab
// hidden a while resumes calmly.
//
// Called from: dj.html, after dj-visuals.js.
///////////////////////////////////////////////////////////////////////////////

const djParticleCap = 4000;
let djParticleCount = () => 0, djParticleNaN = () => false;
{
    const vs = `attribute vec2 aPos; attribute vec4 aCol; attribute float aSize;
uniform vec2 uRes; varying vec4 vCol;
void main()
{
    vCol = aCol;
    gl_PointSize = aSize;
    gl_Position = vec4(aPos/uRes*2. - 1., 0., 1.);
    gl_Position.y = -gl_Position.y;
}`;
    const fs = `precision mediump float;
varying vec4 vCol;
uniform vec3 uTint;
void main()
{
    vec2 d = gl_PointCoord - .5;
    float r2 = dot(d, d)*4.;
    if (r2 > 1.) discard;
    float glow = exp(-r2*4.5)*(1. - r2), hot = exp(-r2*28.);
    vec3 col = mix(vCol.rgb, uTint, .18);
    gl_FragColor = vec4((col*glow + vec3(1.)*hot*.45*vCol.a)*vCol.a, 1.);
}`;
    const bgFs = `precision mediump float;
varying vec2 vUv;
uniform vec2 uRes;
uniform vec3 uColA, uColB;
uniform float uKick;
void main()
{
    vec2 p = (vUv - vec2(.5, .47))*uRes/uRes.y;
    float r = length(p);
    vec3 col = uColA*(.13 + .09*uKick)*exp(-r*r*2.2) + uColB*.07*exp(-pow(length(p - vec2(.35, -.1)), 2.)*3.);
    col *= mix(.6, 1., smoothstep(1., .7, vUv.y));
    gl_FragColor = vec4(col, 1.);
}`;

    const cap = djParticleCap, F = 7; // per particle in the buffer: x, y, r, g, b, a, size
    const x = new Float32Array(cap), y = new Float32Array(cap), vx = new Float32Array(cap), vy = new Float32Array(cap),
        life = new Float32Array(cap), span = new Float32Array(cap), size = new Float32Array(cap), drag = new Float32Array(cap),
        rgb = new Float32Array(cap*3), alpha = new Float32Array(cap), kind = new Uint8Array(cap), flow = new Float32Array(cap);
    const data = new Float32Array(cap*F);
    let n = 0, program = null, bgProgram = null, buffer = null, quad = null, maxSize = 64;
    const s = { t: 0, hue: 190, tint: 190, kickPrev: 0, w: 1, h: 1, comets: [], side: 0 };
    const COMET = 1, TRAIL = 2, DUST = 3, dust = 480;

    djParticleCount = () => n;
    djParticleNaN = () =>
    {
        for (let i = 0; i < n; ++i)
            if (!Number.isFinite(x[i] + y[i] + vx[i] + vy[i] + life[i] + size[i]))
                return true;
        return false;
    };

    // one particle (none past the cap); size in CSS pixels, speeds in pixels a second
    function spawn(px, py, pvx, pvy, seconds, px2, hue, sat, light, a, k = 0, d = 1.2, fl = 1)
    {
        if (n >= cap)
            return -1;
        const i = n++, c = djRGB(hue, sat, light);
        x[i] = px, y[i] = py, vx[i] = pvx, vy[i] = pvy, life[i] = span[i] = seconds, size[i] = px2, drag[i] = d;
        rgb[i*3] = c[0], rgb[i*3 + 1] = c[1], rgb[i*3 + 2] = c[2], alpha[i] = a, kind[i] = k, flow[i] = fl;
        return i;
    }
    const rnd = (a, b) => a + Math.random()*(b - a);

    // what a note throws
    function emit(note, state)
    {
        const w = state.w, h = state.h, d = state.dpr, v = .45 + .55*Math.min(1, note.vel), t = note.type, hue = note.hue;
        const py = h*(.78 - .6*note.pitch01);
        if (note.drum)
        {
            const lane = note.lane;
            if (lane === 0)
            {
                // the kick: a ring of embers out from the centre, and a flash
                spawn(w/2, h*.5, 0, 0, .35, 420*v, hue + 20, 1, .55, .55*v, 0, 0, 0);
                const k = 40 + 30*v | 0;
                for (let i = 0; i < k; ++i)
                {
                    const a = i/k*Math.PI*2 + rnd(-.1, .1), sp = rnd(180, 420)*d*v;
                    spawn(w/2 + Math.cos(a)*30*d, h*.5 + Math.sin(a)*30*d, Math.cos(a)*sp, Math.sin(a)*sp, rnd(.9, 1.6), rnd(12, 26), djS.hue + rnd(-20, 20), .95, .58, .8, 0, 2.2);
                }
            }
            else if (lane === 1 || lane === 2)
            {
                const side = lane === 1 ? -1 : 1, cx = w*(.5 + side*.2), cy = h*.55;
                spawn(cx, cy, 0, 0, .25, 220*v, hue, 1, .6, .35*v, 0, 0, 0);
                for (let i = 0; i < 18; ++i)
                {
                    const a = rnd(0, Math.PI*2), sp = rnd(120, 340)*d*v;
                    spawn(cx, cy, Math.cos(a)*sp, Math.sin(a)*sp - 60*d, rnd(.5, 1.1), rnd(7, 15), hue + rnd(-15, 15), .9, .62, .75, 0, 2.6);
                }
            }
            else if (lane === 4 || lane === 5 || lane === 6)
            {
                // sparks falling from above
                const k = lane === 6 ? 14 : 3;
                for (let i = 0; i < k; ++i)
                    spawn(rnd(.1, .9)*w, rnd(.02, .25)*h, rnd(-20, 20)*d, rnd(30, 90)*d, rnd(.6, 1.4), rnd(5, 10), hue + rnd(-10, 10), .7, .75, .75*v, 0, .6);
            }
            else
            {
                const cx = rnd(.3, .7)*w;
                for (let i = 0; i < 8; ++i)
                {
                    const a = rnd(Math.PI, Math.PI*2), sp = rnd(90, 220)*d*v;
                    spawn(cx, h*.82, Math.cos(a)*sp, Math.sin(a)*sp, rnd(.5, 1), rnd(6, 12), hue, .9, .6, .6, 0, 2);
                }
            }
            return;
        }
        if (t == 'bass' || t == 'sub' || t == 'sbass' || t == 'reese' || t == 'dbass' || t == 'fatbass' || t == 'growlbass' || t == 'acidbass' || t == 'rubberbass' || t == 'hollowbass' || t == 'fingerbass')
        {
            const px = w*(.2 + .6*note.pitch01);
            for (let i = 0; i < 4; ++i)
                spawn(px + rnd(-40, 40)*d, h*rnd(.84, .92), rnd(-15, 15)*d, -rnd(15, 45)*d, rnd(1.2, 2.2), rnd(40, 80)*v, hue + rnd(-10, 10), .9, .5, .45*v, 0, .8);
            return;
        }
        if (t == 'pad' || t == 'spad' || t == 'strings' || t == 'warmpoly' || t == 'stringer' || t == 'polybrass')
        {
            for (let i = 0; i < 2; ++i)
                spawn(rnd(.12, .88)*w, py + rnd(-60, 60)*d, rnd(-12, 12)*d, rnd(-12, 6)*d, rnd(3, 5.5), rnd(80, 160), djHueToward(hue, state.hue, .6) + rnd(-15, 15), .95, .58, .32*v, 0, .2, 1.6);
            return;
        }
        if (t == 'lead' || t == 'slead' || t == 'chip' || t == 'brass' || t == 'fatlead' || t == 'horns' || t == 'sax' || t == 'trumpet' || t == 'clarinet' || t == 'altosax' || t == 'flugelhorn' || t == 'cello' || t == 'softlead')
        {
            // a comet across at the pitch's height, its trail left behind it (a few at once: past
            // that, or the same pitch again at once (a stereo twin), a spark instead)
            if (s.comets.length < 5 && !s.comets.some(i => Math.abs(y[i] - py) < 6*d && life[i] > 1.2))
            {
                const dir = ++s.side%2 ? -1 : 1;
                const i = spawn(dir > 0 ? -20*d : w + 20*d, py, dir*rnd(.6, .85)*w, rnd(-20, 20)*d, 1.5, 26*v, hue, 1, .65, .95, COMET, 0, .4);
                i >= 0 && s.comets.push(i);
                return;
            }
        }
        // keys, piano, bells, mallets, plucks: a bloom and a sparkle at the pitch's height
        const px = rnd(.22, .78)*w;
        spawn(px, py, 0, -10*d, .7, 70*v, hue, .9, .6, .3*v, 0, 0, .3);
        for (let i = 0; i < 8; ++i)
        {
            const a = rnd(0, Math.PI*2), sp = rnd(20, 100)*d;
            spawn(px, py, Math.cos(a)*sp, Math.sin(a)*sp - 25*d, rnd(.9, 2), rnd(11, 24)*v, hue + rnd(-12, 12), .9, .62, .7*v, 0, 1.4);
        }
    }

    djVisuals.push({
        id: 'particles', name: 'Particles', gl: true, maxPixels: 4e6, suits: ['ambient', 'piano', 'lofi', 'jazzhop'],
        // (its programs and buffers are made once, ahead, and again only after a lost context)
        warm(gl)
        {
            if (program && gl.isProgram(program))
                return;
            program = djProgram(gl, vs, fs);
            bgProgram = djProgram(gl, djQuadVS, bgFs);
            buffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
            quad = djQuad(gl);
        },
        init({ gl })
        {
            this.warm(gl);
            const range = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE);
            maxSize = range ? range[1] : 64;
            n = 0, s.comets.length = 0, s.hue = s.tint = djS.hue;
            const dpr = Math.min(2, devicePixelRatio || 1), w = s.w = Math.max(1, innerWidth*dpr|0), h = s.h = Math.max(1, innerHeight*dpr|0);
            for (let i = 0; i < dust; ++i)
                spawn(rnd(0, w), rnd(0, h), 0, 0, 1, rnd(2.5, 6.5)*(Math.random() < .08 ? 2.2 : 1), 0, 0, 0, rnd(.2, .55), DUST, .9, 1.2);
            return true;
        },
        frame(state)
        {
            const gl = djGL, dt = state.dt, d = state.dpr, scale = djGlCanvas.width/state.w;
            s.t += dt;
            s.hue = djHueToward(s.hue, state.hue, 1 - Math.exp(-dt*1.5));
            s.tint = djHueToward(s.tint, state.chordHue, 1 - Math.exp(-dt*1.2));
            // a resize: keep everything where it was on screen
            if (s.w != state.w || s.h != state.h)
            {
                const fx = state.w/s.w, fy = state.h/s.h;
                for (let i = 0; i < n; ++i)
                    x[i] *= fx, y[i] *= fy;
                s.w = state.w, s.h = state.h;
            }
            for (const note of state.struck)
                emit(note, state);
            // the dust takes the field's colours (every other mote the chord's), and the kick throws it out
            const dustA = djRGB(s.hue, .7, .68), dustB = djRGB(s.tint + 20, .8, .66), kick = state.kick > s.kickPrev + .2 ? state.kick : 0;
            s.kickPrev = state.kick;

            // move: drag, the curl flow (a stream function's curl: it never bunches up), age
            const t = s.t, k1 = 2.2/state.h, k2 = 3.1/state.h, fs = (30 + 40*state.energy)*d;
            for (let i = 0; i < n; ++i)
            {
                const px = x[i], py = y[i];
                // psi = sin(px*k1 + t*.3)*cos(py*k2 - t*.2); velocity = (dpsi/dy, -dpsi/dx)
                const u = -Math.sin(px*k1 + t*.3)*Math.sin(py*k2 - t*.2)*k2, v = -Math.cos(px*k1 + t*.3)*Math.cos(py*k2 - t*.2)*k1;
                if (kind[i] == DUST)
                {
                    life[i] = span[i]; // (dust never dies: it wraps round the edges)
                    x[i] < -20 ? x[i] += state.w + 40 : x[i] > state.w + 20 && (x[i] -= state.w + 40);
                    y[i] < -20 ? y[i] += state.h + 40 : y[i] > state.h + 20 && (y[i] -= state.h + 40);
                    const c = i%2 ? dustB : dustA;
                    rgb[i*3] = c[0], rgb[i*3 + 1] = c[1], rgb[i*3 + 2] = c[2];
                    if (kick)
                    {
                        const dx = px - state.w/2, dy = py - state.h/2, l = Math.hypot(dx, dy) + 1, push = kick*160*d*Math.min(1, 300*d/l);
                        vx[i] += dx/l*push, vy[i] += dy/l*push;
                    }
                }
                const damp = Math.exp(-drag[i]*dt);
                vx[i] = vx[i]*damp + u*state.h*fs*flow[i]*dt*.35;
                vy[i] = vy[i]*damp + v*state.h*fs*flow[i]*dt*.35;
                x[i] += vx[i]*dt, y[i] += vy[i]*dt;
                life[i] -= dt;
            }
            // comets leave trails
            for (let c = s.comets.length; c--;)
            {
                const i = s.comets[c];
                if (kind[i] != COMET || life[i] <= 0 || x[i] < -60*d || x[i] > state.w + 60*d)
                {
                    s.comets.splice(c, 1);
                    continue;
                }
                const steps = Math.min(8, 1 + Math.hypot(vx[i], vy[i])*dt/(4*d) | 0);
                for (let k = 0; k < steps; ++k)
                {
                    const f = k/steps, j = spawn(x[i] - vx[i]*dt*f, y[i] - vy[i]*dt*f, vx[i]*.04, vy[i]*.04 + rnd(-8, 8)*d, rnd(.35, .6), size[i]*.55, 0, 0, 0, alpha[i]*.5, TRAIL, 1.5, .5);
                    j >= 0 && (rgb[j*3] = rgb[i*3], rgb[j*3 + 1] = rgb[i*3 + 1], rgb[j*3 + 2] = rgb[i*3 + 2]);
                }
            }
            // the dead go (the last live one fills the gap; a comet's index moves with it; a dead
            // comet has already left the comet list above, its life having run out)
            for (let i = n; i--;)
                if (life[i] <= 0 || !Number.isFinite(x[i] + y[i]))
                {
                    const last = --n;
                    if (i != last)
                    {
                        x[i] = x[last], y[i] = y[last], vx[i] = vx[last], vy[i] = vy[last], life[i] = life[last], span[i] = span[last];
                        size[i] = size[last], drag[i] = drag[last], alpha[i] = alpha[last], kind[i] = kind[last], flow[i] = flow[last];
                        rgb[i*3] = rgb[last*3], rgb[i*3 + 1] = rgb[last*3 + 1], rgb[i*3 + 2] = rgb[last*3 + 2];
                        const c = s.comets.indexOf(last);
                        c >= 0 && (s.comets[c] = i);
                    }
                }

            // to the buffer: fading in fast, out slowly
            for (let i = 0; i < n; ++i)
            {
                const age = 1 - life[i]/span[i], o = i*F,
                    fade = kind[i] == DUST ? .8 + .8*state.energy + .6*state.kick : Math.min(1, age*12)*Math.min(1, life[i]/span[i]*2.2);
                data[o] = x[i]*scale, data[o + 1] = y[i]*scale;
                data[o + 2] = rgb[i*3], data[o + 3] = rgb[i*3 + 1], data[o + 4] = rgb[i*3 + 2];
                data[o + 5] = alpha[i]*fade;
                data[o + 6] = Math.min(maxSize, size[i]*d*scale*(kind[i] == TRAIL ? .5 + .5*life[i]/span[i] : 1));
            }

            const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
            gl.viewport(0, 0, W, H);
            // the room
            gl.disable(gl.BLEND);
            gl.useProgram(bgProgram);
            gl.bindBuffer(gl.ARRAY_BUFFER, quad);
            let at = gl.getAttribLocation(bgProgram, 'aPos');
            gl.enableVertexAttribArray(at);
            gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
            gl.uniform2f(bgProgram.u.uRes, W, H);
            gl.uniform3fv(bgProgram.u.uColA, djRGB(s.hue, .8, .5));
            gl.uniform3fv(bgProgram.u.uColB, djRGB(s.tint, .8, .5));
            gl.uniform1f(bgProgram.u.uKick, state.kick);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
            gl.disableVertexAttribArray(at);
            if (!n)
                return;
            // the particles, added
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE);
            gl.useProgram(program);
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n*F));
            const aPos = gl.getAttribLocation(program, 'aPos'), aCol = gl.getAttribLocation(program, 'aCol'), aSize = gl.getAttribLocation(program, 'aSize');
            gl.enableVertexAttribArray(aPos), gl.enableVertexAttribArray(aCol), gl.enableVertexAttribArray(aSize);
            gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, F*4, 0);
            gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, F*4, 8);
            gl.vertexAttribPointer(aSize, 1, gl.FLOAT, false, F*4, 24);
            gl.uniform2f(program.u.uRes, W, H);
            gl.uniform3fv(program.u.uTint, djRGB(s.tint, .9, .6));
            gl.drawArrays(gl.POINTS, 0, n);
            gl.disableVertexAttribArray(aCol), gl.disableVertexAttribArray(aSize), gl.disableVertexAttribArray(aPos);
            gl.disable(gl.BLEND);
        },
        dispose()
        {
            n = 0, s.comets.length = 0;
        },
    });
}
