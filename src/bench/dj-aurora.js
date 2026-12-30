'use strict';

///////////////////////////////////////////////////////////////////////////////
// dj-aurora.js - curtains of light over a dark lake, for the quiet styles (overnight 24)
//
//   - four curtains, one behind the other, each a slow wave folded over itself, of upright rays that wander along it: the chord's colour at the foot, the
//     song's higher up
//   - a note of the tune, the chords or the bells lights the rays where its pitch is (low left, high right), softly up and slowly down
//   - the section's energy makes the curtains taller and brighter; the bass lifts them a little. Nothing here jumps
//   - under them a line of hills and their light in the water
//
// One full-screen shader, soft by nature, drawn at up to maxPixels.
//
// Called from: dj.html, after dj-visuals.js.
///////////////////////////////////////////////////////////////////////////////

{
    const noteCount = 12;
    const fs = `precision highp float;
varying vec2 vUv;
uniform float uAspect, uT, uEnergy, uBass;
uniform vec3 uFoot, uMid, uTop;
uniform vec3 uNote[${noteCount}]; // where along (0..1), how lit, how wide

float hash(vec2 p) { p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
float noise(vec2 p)
{
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3. - 2.*f);
    return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
// the light of the curtains at a place (x: 0..1 across, y: 0 at the shore, 1 at the top)
vec3 curtains(vec2 at)
{
    float lit = 0.;
    for (int i = 0; i < ${noteCount}; ++i)
    {
        float d = (at.x - uNote[i].x)/uNote[i].z;
        lit += uNote[i].y*exp(-d*d);
    }
    vec3 light = vec3(0.);
    for (int i = 0; i < 4; ++i)
    {
        float k = float(i), x = at.x*uAspect*(1.25 - .17*k) + k*5.3;
        // the fold: the curtain doubles back on itself, so that it is brighter where it turns
        float turn = noise(vec2(x*.8 - uT*.035, uT*.03 + k*7.)), fold = x + 1.5*turn;
        float foot = .1 + .115*k + .27*(noise(vec2(fold*1.05 + uT*.02, k*3.1 + uT*.017)) - .35) + .045*sin(fold*2.4 + uT*.19 + k*2.) + .03*uBass;
        float up = at.y - foot;
        float rays = noise(vec2(fold*9. + uT*.11, k*13. + uT*.08))*.6 + noise(vec2(fold*27. - uT*.16, k*17. + uT*.13))*.4;
        rays = .12 + 1.5*rays*rays;
        float tall = (.13 + .2*uEnergy)*(.55 + .9*rays)*(1. + .5*lit)*(1.15 - .1*k);
        float body = smoothstep(-.012, .035, up)*exp(-max(up, 0.)/tall);
        float crease = .5 + 1.1*pow(1. - abs(2.*turn - 1.), 3.);
        vec3 colour = mix(uFoot, uMid, smoothstep(.0, .22, up));
        colour = mix(colour, uTop, smoothstep(.16, .5, up));
        float hem = exp(-pow(up*42. - .5, 2.))*.5; // (its bright lower edge)
        light += colour*(body + hem*rays)*rays*crease*(.2 + .5*uEnergy + 1.5*lit)*(1. - .13*k);
    }
    return light;
}
void main()
{
    const float shore = .2;
    float x = vUv.x, water = step(vUv.y, shore), y = (vUv.y - shore)/(1. - shore);
    // (in the water: the same sky upside down, pressed together and rippled)
    float deep = (shore - vUv.y)/shore;
    vec2 at = vec2(x, y);
    if (water > .5)
    {
        float ripple = (noise(vec2(x*uAspect*7., deep*deep*30. + uT*.5)) - .5)*(.012 + .05*deep);
        at = vec2(x + ripple*.5, deep*.62 + ripple);
    }
    vec3 light = vec3(.004, .008, .02) + uTop*.035*(1. - at.y*.6);
    vec2 star = vec2(x*uAspect, y)*85., cell = floor(star), in01 = fract(star) - .5;
    float h = hash(cell);
    light += (1. - water)*vec3(.8, .87, 1.)*step(.982, h)*exp(-dot(in01, in01)*30.)*(.22 + .16*sin(uT*(.4 + h) + h*70.));
    light += curtains(at)*(1. - water*(.62 + .25*deep));
    // the hills on the far shore, and themselves in the water
    float hill = .012 + .05*noise(vec2(x*uAspect*2.1 + 3., 1.)) + .022*noise(vec2(x*uAspect*7. + 9., 2.)), high = water > .5 ? deep*.24 : y;
    light *= mix(.06, 1., smoothstep(hill - .003, hill + .003, high));
    light *= smoothstep(1.35, .35, length((vUv - .5)*vec2(1.15, 1.)));
    vec3 outc = 1. - exp(-light*1.5);
    gl_FragColor = vec4(outc + (hash(gl_FragCoord.xy + fract(uT)*91.) - .5)/190., 1.);
}`;

    let program = null, quad = null;
    // (its clock goes round, before its numbers get too big for the shader's fine steps, after whole turns of its sine; over the last of a round the picture
    // dissolves into the one the next opens with, as the noise does not come round: djDissolve)
    const round = 1600*Math.PI, over = 6;
    const s = { t: 0, hA: 190, hB: 190, energy: .4, bass: 0 }, notes = [], data = new Float32Array(noteCount*3);

    djVisuals.push({
        id: 'aurora', name: 'Aurora', gl: true, maxPixels: 1.6e6, suits: ['ambient', 'lofi', 'jazzhop', 'piano'],
        warm(gl)
        {
            if (!program || !gl.isProgram(program))
                program = djProgram(gl, djQuadVS, fs), quad = djQuad(gl);
        },
        init({ gl })
        {
            this.warm(gl);
            s.hA = djS.hue, s.hB = djS.chordHue, notes.length = 0;
            return true;
        },
        frame(state)
        {
            const gl = djGL, dt = state.dt;
            s.energy += (state.energy - s.energy)*(1 - Math.exp(-dt*.7));
            s.bass += (state.bass - s.bass)*(1 - Math.exp(-dt*2));
            s.t = (s.t + dt*(.8 + .6*s.energy))%round;
            s.hA = djHueToward(s.hA, state.hue, 1 - Math.exp(-dt*.5));
            s.hB = djHueToward(s.hB, state.chordHue, 1 - Math.exp(-dt*.6));
            for (const n of state.struck)
                if (!n.drum)
                {
                    notes.length < noteCount || notes.splice(notes.reduce((a, b, i) => b.now < notes[a].now ? i : a, 0), 1); // (the faintest makes way)
                    notes.push({ x: .06 + .88*n.pitch01, want: (.3 + .7*n.vel)*(n.pitch01 > .4 ? 1 : .6), now: 0, wide: .035 + .05*(1 - n.pitch01) });
                }
            for (let i = notes.length; i--;)
            {
                const n = notes[i]; // (up in a tenth of a second, down in one and a half)
                n.now += (n.want - n.now)*(1 - Math.exp(-dt*(n.want ? 14 : 1.5)));
                n.want && n.now > .85*n.want && (n.want = 0);
                !n.want && n.now < .01 && notes.splice(i, 1);
            }
            data.fill(1), notes.forEach((n, i) => data.set([n.x, n.now, n.wide], i*3));
            for (let i = notes.length; i < noteCount; ++i) data[i*3 + 1] = 0;

            gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
            gl.disable(gl.BLEND);
            gl.useProgram(program);
            const u = program.u, at = gl.getAttribLocation(program, 'aPos');
            gl.bindBuffer(gl.ARRAY_BUFFER, quad), gl.enableVertexAttribArray(at), gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
            gl.uniform1f(u.uAspect, gl.drawingBufferWidth/gl.drawingBufferHeight), gl.uniform1f(u.uT, s.t);
            gl.uniform1f(u.uEnergy, s.energy), gl.uniform1f(u.uBass, s.bass);
            gl.uniform3fv(u.uFoot, djRGB(s.hB, .9, .55)), gl.uniform3fv(u.uMid, djRGB(s.hB + 38, .85, .5)), gl.uniform3fv(u.uTop, djRGB(s.hA + 80, .8, .5));
            gl.uniform3fv(u['uNote[0]'], data);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
            djDissolve(gl, (s.t - round + over)/over, () => (gl.uniform1f(u.uT, s.t - round), gl.drawArrays(gl.TRIANGLES, 0, 6)));
        },
        dispose() {},
    });
}
