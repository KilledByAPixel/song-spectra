'use strict';

///////////////////////////////////////////////////////////////////////////////
// dj-tunnel.js - the shader tunnel: DJ mode's WebGL showpiece (overnight 10)
//
// One full-screen fragment shader: a tunnel of flowing aurora plasma, flown through.
//   - its walls: domain-warped noise, in the song's colour and the chord's, with ribbons of
//     light rushing past; bass energy bends the tunnel's walls
//   - the kick: a light at the tunnel's end that blooms, a small zoom, and a ring of light
//     thrown down the tunnel
//   - a chord change turns the palette toward the chord's hue (state.chordHue, smoothed in the
//     kit and again here: a slow turn, never a jump)
//   - the section's energy sets the speed of flight and how bright the ribbons are
//   - a dark vignette, darker under the HUD, keeps its text readable
// Drawn at up to maxPixels (soft by nature, so a 4K screen need not shade every pixel).
//
// Called from: dj.html, after dj-visuals.js.
///////////////////////////////////////////////////////////////////////////////

{
    const fs = `precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uT, uFlow, uKick, uBass, uEnergy, uRot, uRing, uRingKick;
uniform vec3 uColA, uColB, uColC;

float hash(vec2 p)
{
    p = fract(p*vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x*p.y);
}
float hash3(vec3 p)
{
    p = fract(p*.3183099 + .1)*17.;
    return fract(p.x*p.y*p.z*(p.x + p.y + p.z));
}
float noise(vec3 x)
{
    vec3 i = floor(x), f = fract(x);
    f = f*f*(3. - 2.*f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1., 0., 0.)), f.x), mix(hash3(i + vec3(0., 1., 0.)), hash3(i + vec3(1., 1., 0.)), f.x), f.y),
        mix(mix(hash3(i + vec3(0., 0., 1.)), hash3(i + vec3(1., 0., 1.)), f.x), mix(hash3(i + vec3(0., 1., 1.)), hash3(i + vec3(1., 1., 1.)), f.x), f.y), f.z);
}
float fbm(vec3 p)
{
    float s = 0., a = .5;
    for (int i = 0; i < 4; ++i)
    {
        s += a*noise(p);
        p = p*2.03 + vec3(1.3, 7.1, 3.7);
        a *= .5;
    }
    return s/.9375;
}

void main()
{
    vec2 uv = (vUv - .5)*uRes/uRes.y;
    // the kick: a small push in, as if the tunnel breathed
    uv *= 1. - .05*uKick;
    // the tunnel's end drifts a little, so the flight curves
    vec2 p = uv - .08*vec2(sin(uT*.21), cos(uT*.17));
    float r = length(p);
    float a = atan(p.y, p.x) + uRot;
    // the bass bends the walls
    // the bass bends the walls (not the light at the end: that stays round)
    r *= 1. + uBass*(.11*sin(a*3. + uT*.9) + .06*sin(a*5. - uT*1.3))*smoothstep(.04, .3, r);
    r = max(r, .003);
    // (the depth stops deepening near the middle: past there the walls are too far to resolve,
    // and the noise would only shimmer)
    float z = .34/max(r, .07) + uFlow;
    vec2 ring = vec2(cos(a), sin(a)); // (round the tunnel without a seam)

    // the walls: domain-warped noise flowing toward the viewer
    vec3 P = vec3(ring*1.7, z*.42);
    vec2 w = vec2(fbm(P + vec3(0., 0., uT*.06)), fbm(P*1.13 + vec3(4.1, 2.3, -uT*.05)));
    float n = fbm(P + vec3(w*1.9, w.x*.6));
    // aurora filaments: the ridges of another warped layer
    float ridge = 1. - abs(2.*fbm(vec3(ring*2.7, z*.8) + vec3(w*1.3, uT*.04)) - 1.);
    float fil = pow(ridge, 7.);
    // speed lines along the walls
    float streak = pow(noise(vec3(ring*19., z*.07 - uT*.02)), 9.);
    // rings of light rushing past, broken up by the walls
    float band = fract(z*.3 + n*.35);
    float rib = smoothstep(0., .015, band)*exp(-band*16.)*smoothstep(.35, .75, n);

    vec3 base = mix(uColA, uColB, smoothstep(.3, .72, n));
    vec3 light = base*(.05 + 1.5*n*n*n);
    light += mix(uColB, uColC, smoothstep(.2, .9, w.y))*fil*(.7 + 1.3*uEnergy);
    light += mix(uColC, vec3(1.), .25)*streak*(.8 + 1.4*uEnergy);
    light += mix(base, vec3(1.), .4)*rib*(.6 + 1.2*uEnergy);

    // far is dark; then the light at the tunnel's end, which blooms on the kick
    float depth = smoothstep(.1, .62, r);
    light *= depth*depth*(1. + .5*uEnergy);
    light += mix(uColB, vec3(1.), .5)*exp(-r*r*(600. - 300.*uKick))*(.9 + 1.6*uKick);
    light += uColB*exp(-r*r*45.)*(.18 + .5*uKick);
    light += uColA*exp(-r*5.)*.12*(1. + 1.5*uKick);

    // a ring of light thrown down the tunnel on a kick
    float kr = uRing*(1. + .1*sin(a*4. + uT));
    light += mix(uColC, vec3(1.), .2)*exp(-pow((r - kr)*70., 2.))*uRingKick*1.4;

    // the vignette, darker toward the top (the title) and the bottom left (the keys)
    vec2 v = vUv - .5;
    float vig = smoothstep(1.05, .2, length(v*vec2(1.2, 1.55)));
    vig *= mix(.5, 1., smoothstep(1., .74, vUv.y));
    light *= vig;

    vec3 outc = 1. - exp(-light*1.4);
    outc = pow(outc, vec3(.95));
    outc += (hash(gl_FragCoord.xy + fract(uT)*91.) - .5)/180.;
    gl_FragColor = vec4(outc, 1.);
}`;

    let program = null, quad = null;
    // (the flight goes round, at 1000, before its numbers get too big for the shader's fine steps. The rings and the sines come round with it, whole turns
    // of theirs; the noise does not, so over the last of a round the picture dissolves into the one the next opens with: djDissolve)
    const round = 1000, over = 4, turns = 200*Math.PI;
    const s = { flow: 0, t: 0, back: 0, rot: 0, hA: 190, hB: 190, hC: 300, ring: 2, ringKick: 0, kickPrev: 0, bass: 0, energy: .5 };

    djVisuals.push({
        id: 'tunnel', name: 'Tunnel', gl: true, suits: ['techno', 'dnb', 'house'], maxPixels: 1.4e6,
        // (its program is made once, ahead (the kit warms it while the start screen shows: a
        // shader compile can take a moment), and again only after a lost context)
        warm(gl)
        {
            if (!program || !gl.isProgram(program))
                program = djProgram(gl, djQuadVS, fs), quad = djQuad(gl);
        },
        init({ gl })
        {
            this.warm(gl);
            s.hA = djS.hue, s.hB = djS.hue + 30, s.hC = djS.hue + 75;
            return true;
        },
        frame(state)
        {
            const gl = djGL, dt = state.dt;
            // the clock of flight runs with the energy; the palette turns slowly toward the song's and the chord's hues
            s.energy += (state.energy - s.energy)*(1 - Math.exp(-dt*1.5));
            s.bass += (state.bass - s.bass)*(1 - Math.exp(-dt*(state.bass > s.bass ? 14 : 4)));
            s.flow += dt*(.18 + .85*s.energy + .25*state.kick);
            s.t += dt;
            s.flow < round - over && (s.back = Math.floor(s.t/turns)*turns);
            s.flow >= round && (s.flow -= round, s.t -= s.back);
            s.rot += dt*(.03 + .05*s.energy);
            s.hA = djHueToward(s.hA, state.hue, 1 - Math.exp(-dt*.8));
            s.hB = djHueToward(s.hB, state.chordHue + 30, 1 - Math.exp(-dt*.9));
            s.hC = djHueToward(s.hC, state.chordHue + 75, 1 - Math.exp(-dt*.7));
            // a kick throws a ring of light out from the core
            if (state.kick > s.kickPrev + .2)
                s.ring = .04, s.ringKick = state.kick;
            s.kickPrev = state.kick;
            s.ring += dt*(1.1 + s.ring*2.2);
            s.ringKick *= Math.exp(-dt*2.2);

            gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
            gl.disable(gl.BLEND);
            gl.useProgram(program);
            gl.bindBuffer(gl.ARRAY_BUFFER, quad);
            const at = gl.getAttribLocation(program, 'aPos');
            gl.enableVertexAttribArray(at);
            gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
            const u = program.u;
            gl.uniform2f(u.uRes, gl.drawingBufferWidth, gl.drawingBufferHeight);
            gl.uniform1f(u.uKick, state.kick);
            gl.uniform1f(u.uBass, Math.min(1, s.bass*1.3));
            gl.uniform1f(u.uEnergy, s.energy);
            gl.uniform1f(u.uRot, s.rot);
            gl.uniform1f(u.uRing, s.ring);
            gl.uniform1f(u.uRingKick, s.ringKick);
            gl.uniform3fv(u.uColA, djRGB(s.hA, .85, .42));
            gl.uniform3fv(u.uColB, djRGB(s.hB, .9, .5));
            gl.uniform3fv(u.uColC, djRGB(s.hC, .85, .55));
            const draw = (flow, t) => (gl.uniform1f(u.uFlow, flow), gl.uniform1f(u.uT, t), gl.drawArrays(gl.TRIANGLES, 0, 6));
            draw(s.flow, s.t);
            djDissolve(gl, (s.flow - round + over)/over, () => draw(s.flow - round, s.t - s.back));
        },
        dispose() {},
    });
}
