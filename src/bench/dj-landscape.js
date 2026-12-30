'use strict';

///////////////////////////////////////////////////////////////////////////////
// dj-landscape.js - a flight down a valley between ridges made of the music (overnight 24)
//
//   - the ridges: rolling hills either side of a flat valley, as high as the spectrum now, the bass nearest the valley and the treble out at the
//     edges, all of them alive at once and not only the nearest
//   - over the horizon a sun in the chord's colour, cut by the dark bars of an old poster, swelling a little with the bass
//   - each kick sends a wave of light along the ground from the viewer to the horizon
//   - a tune's notes are stars that come out over the ridges, at the height of their pitch
//   - the section's energy sets the speed
//
// One grid of 128 by 90 squares, moved in the vertex shader, drawn from the far end to the near one (there is no depth buffer: the near hills cover the
// far ones). Its lines get thinner than a pixel far away, and fade out there instead of shimmering.
//
// Called from: dj.html, after dj-visuals.js.
///////////////////////////////////////////////////////////////////////////////

{
    const columns = 128, rows = 90, bands = 16, starCount = 24;
    const groundVS = `precision highp float;
attribute vec2 aAt; // the column -1..1, the row 0..${rows}
uniform float uFly, uAspect, uBand[${bands}], uWave, uWaveKick, uSway;
varying vec2 vCell;
varying float vFar, vHigh, vWave;
float hash(vec2 p)
{
    p = fract(p*vec2(.1031, .1130));
    p += dot(p, p.yx + 33.33);
    return fract((p.x + p.y)*p.x);
}
// (round: how many squares until it comes again along the flight, so that the hills meet themselves where it starts over)
float noise(vec2 p, float round)
{
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3. - 2.*f);
    float a = mod(i.y, round), b = mod(i.y + 1., round);
    return mix(mix(hash(vec2(i.x, a)), hash(vec2(i.x + 1., a)), f.x), mix(hash(vec2(i.x, b)), hash(vec2(i.x + 1., b)), f.x), f.y);
}
float band(float x)
{
    float at = clamp(x, 0., .999)*${bands - 1}., v = 0.;
    for (int i = 0; i < ${bands}; ++i)
        v += uBand[i]*max(0., 1. - abs(at - float(i)));
    return v;
}
void main()
{
    float side = abs(aAt.x), row = aAt.y + floor(uFly), far = (aAt.y - fract(uFly) + .9)*.17;
    // (wider apart toward the edges, where the hills are)
    float x = aAt.x*(3.2 + 6.8*side);
    float hill = .62*noise(vec2(x*.75 + 40., row*.15625), 160.) + .38*noise(vec2(x*1.9 + 9., row*.375), 384.);
    float valley = smoothstep(.13, .5, side), level = band((side - .13)/.87);
    float high = valley*(.08 + hill*hill*(.55 + 2.9*level)) + (1. - valley)*.05*uBand[0]*sin(row*.9019807);
    float wave = exp(-pow((far - uWave)*2.4, 2.))*uWaveKick;
    high += wave*.07;
    vCell = vec2(aAt.x*${columns / 2}., row);
    vFar = far/${(rows * .17).toFixed(1)}, vHigh = high, vWave = wave;
    // the eye: .62 over the valley, looking a little down
    // (far is the point's w, not divided by here: the nearest row slides behind the eye before the next takes its place, and there a division turns it over,
    // across the whole picture for a frame. The clipping cuts it off at the eye)
    vec2 p = vec2((x + uSway*far*.12)/uAspect, high - .62)*1.55;
    gl_Position = vec4(p.x, p.y + .1*far, 0., far);
}`;
    const groundFS = `#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec2 vCell;
varying float vFar, vHigh, vWave;
uniform vec3 uLow, uTop, uSky;
uniform float uEnergy;
void main()
{
    vec2 wide = fwidth(vCell), away = abs(fract(vCell - .5) - .5);
    vec2 on = (1. - smoothstep(wide*.5, wide*1.5, away))*smoothstep(.75, .25, wide);
    float line = max(on.x*.75, on.y), glow = max(exp(-away.x*9.), exp(-away.y*9.))*smoothstep(.5, .1, max(wide.x, wide.y));
    vec3 colour = mix(uLow, uTop, clamp(vHigh*1.1, 0., 1.));
    float near = pow(1. - clamp(vFar, 0., 1.), 1.4);
    vec3 light = colour*.045*(1. + 2.*vHigh) + colour*(line*(.55 + .5*uEnergy) + glow*.13)*(.25 + .75*near);
    light += mix(colour, vec3(1.), .35)*vWave*(line*1.5 + .16);
    // the far end sinks into the light over the horizon
    light = mix(light, uSky*.42, smoothstep(.45, 1., vFar));
    gl_FragColor = vec4(1. - exp(-light*1.5), 1.);
}`;
    const skyFS = `precision highp float;
varying vec2 vUv;
uniform float uAspect, uBass, uT;
uniform vec3 uSun, uSunLow, uSky;
uniform vec4 uStar[${starCount}]; // x, y, light, size
float hash(vec2 p) { p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
void main()
{
    vec2 p = vec2((vUv.x - .5)*uAspect, vUv.y - .55);
    float up = max(p.y, 0.);
    vec3 light = uSky*(.05 + .5*exp(-up*5.5)) + uSun*.12*exp(-up*14.);
    // a few still stars
    vec2 cell = floor(p*70.), in01 = fract(p*70.) - .5;
    float h = hash(cell);
    light += vec3(.75, .8, 1.)*step(.985, h)*exp(-dot(in01, in01)*40.)*(.25 + .2*sin(uT*(.5 + h*1.7) + h*90.))*smoothstep(.02, .25, up);
    // the sun: pale at its top, deep at its foot, cut by bars that widen downward
    float r = .185 + .012*uBass, d = length(p - vec2(0., .115)), y = (p.y - .115)/r;
    float disc = smoothstep(r, r - .003, d), bar = fract(y*5.5 - uT*.05), cut = y < .25 ? smoothstep(.02, .05, bar - (.25 - y)*.42) : 1.;
    vec3 sun = mix(uSunLow, mix(uSun, vec3(1., .96, .85), .45), smoothstep(-.9, .9, y));
    light = mix(light, sun*1.25, disc*cut);
    light += uSun*(.32 + .2*uBass)*exp(-max(d - r, 0.)*9.)*(1. - disc);
    for (int i = 0; i < ${starCount}; ++i)
    {
        vec2 q = p - uStar[i].xy;
        float l = uStar[i].z;
        light += mix(uSun, vec3(1.), .55)*l*(exp(-dot(q, q)*9000./uStar[i].w) + .35*exp(-abs(q.x)*260.)*exp(-abs(q.y)*38./uStar[i].w) + .35*exp(-abs(q.y)*260.)*exp(-abs(q.x)*38./uStar[i].w));
    }
    vec3 outc = 1. - exp(-light*1.35);
    gl_FragColor = vec4(outc + (hash(gl_FragCoord.xy + fract(uT)*91.) - .5)/200., 1.);
}`;

    let ground = null, sky = null, quad = null, grid = null, order = null, count = 0;
    const s = { fly: 0, t: 0, hA: 190, hB: 190, wave: 99, waveKick: 0, kickPrev: 0, energy: .5, bass: 0 };
    const level = new Float32Array(bands), stars = [], starData = new Float32Array(starCount*4);

    djVisuals.push({
        id: 'landscape', name: 'Landscape', gl: true, maxPixels: 3.7e6, suits: ['synthwave', 'techno', 'chiptune'],
        warm(gl)
        {
            if (ground && gl.isProgram(ground))
                return;
            if (!gl.getExtension('OES_standard_derivatives'))
                throw new Error('no derivatives here');
            ground = djProgram(gl, groundVS, groundFS), sky = djProgram(gl, djQuadVS, skyFS), quad = djQuad(gl);
            const at = [], index = [];
            for (let row = 0; row <= rows; ++row)
                for (let k = 0; k <= columns; ++k) at.push(k/columns*2 - 1, row);
            for (let row = rows; row--;) // (from the far end)
                for (let k = 0; k < columns; ++k)
                {
                    const a = row*(columns + 1) + k, b = a + columns + 1;
                    index.push(a, a + 1, b, b, a + 1, b + 1);
                }
            count = index.length;
            gl.bindBuffer(gl.ARRAY_BUFFER, grid = gl.createBuffer()), gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(at), gl.STATIC_DRAW);
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order = gl.createBuffer()), gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
        },
        init({ gl })
        {
            this.warm(gl);
            s.hA = djS.hue, s.hB = djS.chordHue, stars.length = 0;
            return true;
        },
        frame(state)
        {
            const gl = djGL, dt = state.dt, aspect = gl.drawingBufferWidth/gl.drawingBufferHeight;
            s.energy += (state.energy - s.energy)*(1 - Math.exp(-dt*1.5));
            s.bass += (state.bass - s.bass)*(1 - Math.exp(-dt*(state.bass > s.bass ? 12 : 4)));
            s.fly = (s.fly + (state.paused ? .4 : 2.5 + 9*s.energy)*dt)%1024; // (the hills come round again after 1024 rows, without a seam)
            s.t += dt;
            s.hA = djHueToward(s.hA, state.hue, 1 - Math.exp(-dt*.8));
            s.hB = djHueToward(s.hB, state.chordHue, 1 - Math.exp(-dt*1.2));
            state.kick > s.kickPrev + .2 && (s.wave = .3, s.waveKick = state.kick);
            s.kickPrev = state.kick;
            s.wave += dt*(5 + s.wave*3.2), s.waveKick *= Math.exp(-dt*1.4);
            // the spectrum in 16 steps, 40 Hz to 11 kHz, quick up and slow down
            const freq = state.freq, hz = context.sampleRate/2/freq.length;
            for (let i = 0; i < bands; ++i)
            {
                const a = Math.max(1, 40*275**(i/bands)/hz|0), b = Math.max(a + 1, 40*275**((i + 1)/bands)/hz|0);
                let v = 0;
                for (let k = a; k < b; ++k) v = Math.max(v, freq[k] || 0);
                v = (Math.max(0, v/255 - .2)/.8)**1.6*(.8 + .5*i/bands);
                level[i] += (v - level[i])*(1 - Math.exp(-dt*(v > level[i] ? 20 : 4.5)));
            }
            for (const n of state.struck)
                if (!n.drum && n.pitch01 > .45 && stars.length < starCount)
                    stars.push({ x: ((n.pitch*.618034%1 + 1)%1*2 - 1)*aspect*.46, y: .16 + .26*n.pitch01, light: .35 + .65*n.vel, age: 0 });
            starData.fill(0);
            for (let i = stars.length; i--;)
                (stars[i].age += dt) > 1.6 && stars.splice(i, 1);
            stars.forEach((a, i) => starData.set([a.x, a.y, a.light*Math.min(1, a.age/.03)*(1 - a.age/1.6)**2, 1 + a.light], i*4));

            gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
            gl.disable(gl.BLEND), gl.disable(gl.DEPTH_TEST), gl.disable(gl.CULL_FACE);
            const skyColour = djRGB(s.hB + 35, .8, .34), low = djRGB(s.hA, .95, .52), top = djRGB(s.hB + 55, .95, .6);
            gl.useProgram(sky);
            let u = sky.u, at = gl.getAttribLocation(sky, 'aPos');
            gl.bindBuffer(gl.ARRAY_BUFFER, quad), gl.enableVertexAttribArray(at), gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
            gl.uniform1f(u.uAspect, aspect), gl.uniform1f(u.uBass, s.bass), gl.uniform1f(u.uT, s.t%1000);
            gl.uniform3fv(u.uSun, djRGB(s.hB, .95, .58)), gl.uniform3fv(u.uSunLow, djRGB(s.hB + 42, .95, .5)), gl.uniform3fv(u.uSky, skyColour);
            gl.uniform4fv(u['uStar[0]'], starData);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
            gl.useProgram(ground);
            u = ground.u, at = gl.getAttribLocation(ground, 'aAt');
            gl.bindBuffer(gl.ARRAY_BUFFER, grid), gl.enableVertexAttribArray(at), gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
            gl.uniform1f(u.uFly, s.fly), gl.uniform1f(u.uAspect, aspect), gl.uniform1f(u.uWave, s.wave), gl.uniform1f(u.uWaveKick, s.waveKick);
            gl.uniform1f(u.uSway, Math.sin(s.t*.13)), gl.uniform1f(u.uEnergy, s.energy);
            gl.uniform1fv(u['uBand[0]'], level);
            gl.uniform3fv(u.uLow, low), gl.uniform3fv(u.uTop, top), gl.uniform3fv(u.uSky, skyColour);
            gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
        },
        dispose() {},
    });
}
