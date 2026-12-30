'use strict';

///////////////////////////////////////////////////////////////////////////////
// dj-kaleidoscope.js - the notes as glass, in a ring of mirrors (overnight 24)
//
//   - twelve panes of glass are always there, turning, each lit by its own part of the spectrum
//   - every note drops a shape among them, by its part: the kick a ring that opens, the bass a wide one, snares and claps a star, hats sparks, chords a
//     triangle, a tune a diamond in the opposite colour, everything else a hexagon; its place is its pitch. The colours stand round the chord's
//   - the shapes drift, turn and grow, and leave a faint trail that turns slowly and sinks toward the middle
//   - the dish is seen through eight mirrors, turning slowly; a chord change turns them a little further, eased, and the kick breathes
//
// The trail is a picture of its own (dishSize squared), drawn over its last one each frame, faded; the dish is the trail with the shapes, sharp, on top;
// the screen is one shader that folds the dish.
//
// Called from: dj.html, after dj-visuals.js.
///////////////////////////////////////////////////////////////////////////////

{
    const dishSize = 1280, most = 48, panes = 12;
    const fadeFS = `precision highp float;
varying vec2 vUv;
uniform sampler2D uLast;
uniform float uTurn, uKeep, uShrink;
void main()
{
    vec2 p = vUv - .5;
    p = mat2(cos(uTurn), sin(uTurn), -sin(uTurn), cos(uTurn))*p*uShrink + .5;
    vec3 c = texture2D(uLast, p).rgb*step(abs(p.x - .5), .5)*step(abs(p.y - .5), .5);
    gl_FragColor = vec4(max(c*uKeep - (uKeep < 1. ? .0035 : 0.), 0.), 1.);
}`;
    const shapeVS = 'attribute vec4 aAt; attribute vec4 aColour; attribute vec2 aKind; varying vec2 vP; varying vec4 vColour; varying vec2 vKind; void main(){ vP = aAt.zw; vColour = aColour; vKind = aKind; gl_Position = vec4(aAt.xy, 0., 1.); }';
    const shapeFS = `precision highp float;
varying vec2 vP, vKind; // (kind: 0 ring, 1 disc, 2 star, 3 spark, 4 triangle, 5 diamond, 6 hexagon; how old, 0..1)
varying vec4 vColour;
float ngon(vec2 p, float n) { float a = atan(p.y, p.x), s = 6.2831853/n; return cos(floor(.5 + a/s)*s - a)*length(p); }
// an edge of glass: a thin bright line, a glow inside it, and the pane, lit from one side
float pane(float d, float e, vec2 p) { return 1.15*smoothstep(.022, .008, abs(d - e)) + step(d, e)*(.5*exp((d - e)*9.) + .1 + .12*p.y) + .25*exp(-abs(d - e)*22.); }
void main()
{
    float k = floor(vKind.x + .5), r = length(vP), d, light;
    if (k < .5) light = smoothstep(.03, .01, abs(r - .86)) + .35*exp(-abs(r - .86)*16.);
    else if (k < 1.5) light = .7*smoothstep(.02, .006, abs(r - .88)) + .5*smoothstep(.016, .004, abs(r - .74)) + .16*smoothstep(.88, .2, r);
    else if (k < 2.5) { float a = atan(vP.y, vP.x); d = r*(1. + .55*cos(a*6.)); light = pane(d, .6, vP) + exp(-r*9.); }
    else if (k < 3.5) light = exp(-r*r*14.) + .5*exp(-abs(vP.x)*26.)*exp(-abs(vP.y)*3.4);
    else { d = ngon(vP, k < 4.5 ? 3. : k < 5.5 ? 4. : 6.); float e = k < 4.5 ? .45 : .66; light = pane(d, e, vP) + .5*smoothstep(.014, .004, abs(d - e*.62)); }
    gl_FragColor = vec4(vColour.rgb*light*vColour.a*smoothstep(1., .92, r), 1.);
}`;
    const foldFS = `precision highp float;
varying vec2 vUv;
uniform sampler2D uDish;
uniform float uAspect, uSpin, uTurn, uKick, uT;
uniform vec3 uColour;
float hash(vec2 p) { p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
const float slice = .39269908; // (a sixteenth of a turn: eight pairs)
vec2 turned(vec2 p, float a) { return mat2(cos(a), sin(a), -sin(a), cos(a))*p; }
vec2 folded(vec2 p) { float a = mod(atan(p.y, p.x), 2.*slice); a = abs(a - slice); return length(p)*vec2(cos(a), sin(a)); }
vec3 dish(vec2 q, float spin) { return texture2D(uDish, clamp(turned(q, spin) + .5, .002, .998)).rgb; }
void main()
{
    vec2 p = (vUv - .5)*vec2(uAspect, 1.)*(1. - .035*uKick);
    float r = length(p);
    vec2 q = folded(turned(p, uTurn));
    // the near dish, its eye off the middle so that what is mirrored changes as it turns, and a smaller one behind
    vec3 light = dish(q*.72 - vec2(.27, .1), uSpin);
    vec2 far = folded(turned(p*1.9, -uTurn*.6 + slice));
    far = abs(mod(far + .5, 2.) - 1.) - .5; // (mirrored on outward)
    light += dish(far*.8, -uSpin*.7 + 2.)*.4*uColour*smoothstep(.0, .3, r);
    // the seams of the mirrors, faint
    float a = abs(mod(atan(q.y, q.x) + slice*.5, slice) - slice*.5);
    light += uColour*.05*exp(-a*r*220.)*smoothstep(.02, .2, r);
    light += uColour*(.03*smoothstep(1., .0, r) + (.05 + .2*uKick)*exp(-r*r*60.));
    light *= smoothstep(1.25, .3, length((vUv - .5)*vec2(1.5, 1.35)));
    vec3 outc = 1. - exp(-light*1.55);
    gl_FragColor = vec4(outc + (hash(gl_FragCoord.xy + fract(uT)*91.) - .5)/190., 1.);
}`;

    let fade = null, shape = null, fold = null, quad = null, dynamic = null, dishes = null;
    const s = { t: 0, spin: 0, turn: 0, more: 0, hB: 190, energy: .5 }, live = [], level = new Float32Array(panes), data = new Float32Array((most + panes)*6*10);
    const corner = [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]];
    const kindOf = n => n.lane === 0 ? 0 : n.drum ? /snare|clap/.test(n.type) ? 2 : 3 : /bass|sub|reese/.test(n.type) ? 1 : n.inst == 6 ? 4 : n.inst == 5 ? 5 : 6;

    djVisuals.push({
        id: 'kaleidoscope', name: 'Kaleidoscope', gl: true, maxPixels: 3e6, suits: ['house', 'dnb', 'chiptune'],
        warm(gl)
        {
            if (fade && gl.isProgram(fade))
                return;
            fade = djProgram(gl, djQuadVS, fadeFS), shape = djProgram(gl, shapeVS, shapeFS), fold = djProgram(gl, djQuadVS, foldFS);
            quad = djQuad(gl), dynamic = gl.createBuffer();
            dishes = [0, 1, 2].map(() =>
            {
                const texture = gl.createTexture(), frame = gl.createFramebuffer();
                gl.bindTexture(gl.TEXTURE_2D, texture);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, dishSize, dishSize, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
                for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
                gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
                gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
                gl.clearColor(0, 0, 0, 1), gl.clear(gl.COLOR_BUFFER_BIT);
                return { texture, frame };
            });
            gl.bindFramebuffer(gl.FRAMEBUFFER, null), gl.bindTexture(gl.TEXTURE_2D, null);
        },
        init({ gl })
        {
            this.warm(gl);
            s.hB = djS.chordHue, live.length = 0;
            return true;
        },
        frame(state)
        {
            const gl = djGL, dt = state.dt;
            s.t += dt;
            s.energy += (state.energy - s.energy)*(1 - Math.exp(-dt*1.5));
            s.hB = djHueToward(s.hB, state.chordHue, 1 - Math.exp(-dt*1.2));
            state.chordChanged && (s.more += Math.PI/8);
            const go = s.more*(1 - Math.exp(-dt*2.2));
            s.more -= go, s.turn += go + dt*(.03 + .05*s.energy), s.spin += dt*(.1 + .16*s.energy);
            for (const n of state.struck)
            {
                const kind = kindOf(n), low = kind < 2, a = (n.inst*2.399 + (n.drum ? n.lane : n.pitch*.55)) + s.spin*.3, far = low ? 0 : .1 + .3*(n.drum ? .75 : n.pitch01);
                live.length < most || live.shift();
                live.push({ kind, x: Math.cos(a)*far*2, y: Math.sin(a)*far*2, turn: a*3, size: [.62, .6, .26, .085, .34, .25, .2][kind]*(.6 + .6*n.vel), hue: [10, -28, 55, 80, 28, 175, 105][kind], vel: Math.min(1, n.vel), age: 0,
                    life: [.7, 1.1, .5, .3, 1.3, .9, .8][kind], spin: (n.inst%2 ? 1 : -1)*(.4 + n.pitch01) });
            }
            let k = 0;
            const put = (x, y, size, turn, kind, age, hue, light) =>
            {
                const [r, g, b] = djRGB(s.hB + hue, .92, .6), c = Math.cos(turn), q = Math.sin(turn);
                for (const [u, v] of corner)
                    data.set([x + (u*c - v*q)*size, y + (u*q + v*c)*size, u, v, r, g, b, light, kind, age], k), k += 10;
            };
            // the panes that are always there, by the spectrum from 60 Hz to 8 kHz
            const hz = context.sampleRate/2/state.freq.length;
            for (let i = 0; i < panes; ++i)
            {
                const v = (Math.max(0, (state.freq[60*133**(i/(panes - 1))/hz|0] || 0)/255 - .25)/.75)**1.7, a = i*2.399 + s.t*(i%2 ? .11 : -.08), far = .16 + .7*((i*.618)%1);
                level[i] += (v - level[i])*(1 - Math.exp(-dt*(v > level[i] ? 16 : 4)));
                put(Math.cos(a)*far, Math.sin(a)*far, .13 + .2*((i*.382)%1) + .06*level[i], a*2.3 + s.t*.2, 4 + i%3, 0, (i*47)%130 - 45, .1 + 1.1*level[i]);
            }
            for (let i = live.length; i--;)
            {
                const x = live[i];
                x.age += dt/x.life;
                if (x.age >= 1) { live.splice(i, 1); continue; }
                put(x.x, x.y, x.size*(x.kind ? .75 + .5*x.age : .2 + 1.5*x.age), x.turn + x.spin*x.age, x.kind, x.age, x.hue, x.vel*(1 - x.age)**1.4*Math.min(1, x.age*x.life/.02)*[.8, .7, 1, 1.3, 1, 1.5, 1][x.kind]);
            }

            // the trail: its last picture, a little turned, drawn in and faded, and a breath of the shapes on it; then the dish: the trail and the shapes, sharp
            const quadTo = p => { const at = gl.getAttribLocation(p, 'aPos'); gl.bindBuffer(gl.ARRAY_BUFFER, quad), gl.enableVertexAttribArray(at), gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0); };
            const last = dishes[0]; dishes[0] = dishes[1], dishes[1] = last;
            gl.activeTexture(gl.TEXTURE0), gl.viewport(0, 0, dishSize, dishSize);
            gl.bindBuffer(gl.ARRAY_BUFFER, dynamic), gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, k), gl.DYNAMIC_DRAW);
            for (const [to, from, turn, keep, shrink, much] of [[dishes[0], dishes[1], dt*.35, Math.exp(-dt*(state.paused ? .6 : 1.9)), 1 + dt*.2, Math.min(1, dt*4)], [dishes[2], dishes[0], 0, 1, 1, 1]])
            {
                gl.disable(gl.BLEND);
                gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
                gl.useProgram(fade), quadTo(fade), gl.bindTexture(gl.TEXTURE_2D, from.texture);
                gl.uniform1i(fade.u.uLast, 0), gl.uniform1f(fade.u.uTurn, turn), gl.uniform1f(fade.u.uKeep, keep), gl.uniform1f(fade.u.uShrink, shrink);
                gl.drawArrays(gl.TRIANGLES, 0, 6);
                gl.enable(gl.BLEND), gl.blendColor(much, much, much, 1), gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE);
                gl.useProgram(shape), gl.bindBuffer(gl.ARRAY_BUFFER, dynamic);
                [['aAt', 4, 0], ['aColour', 4, 16], ['aKind', 2, 32]].forEach(([name, n, from]) => { const at = gl.getAttribLocation(shape, name); gl.enableVertexAttribArray(at), gl.vertexAttribPointer(at, n, gl.FLOAT, false, 40, from); });
                gl.drawArrays(gl.TRIANGLES, 0, k/10);
                gl.disable(gl.BLEND);
            }
            // the screen: the dish through the mirrors
            gl.bindFramebuffer(gl.FRAMEBUFFER, null), gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
            gl.useProgram(fold), quadTo(fold), gl.bindTexture(gl.TEXTURE_2D, dishes[2].texture);
            const u = fold.u;
            gl.uniform1i(u.uDish, 0), gl.uniform1f(u.uAspect, gl.drawingBufferWidth/gl.drawingBufferHeight), gl.uniform1f(u.uSpin, s.spin), gl.uniform1f(u.uTurn, s.turn);
            gl.uniform1f(u.uKick, state.kick), gl.uniform1f(u.uT, s.t%1000), gl.uniform3fv(u.uColour, djRGB(s.hB, .8, .55));
            gl.drawArrays(gl.TRIANGLES, 0, 6);
            gl.bindTexture(gl.TEXTURE_2D, null);
        },
        dispose() {},
    });
}
