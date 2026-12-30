'use strict';

///////////////////////////////////////////////////////////////////////////////
// dj-ring.js - the radial spectrum (overnight 10), Canvas 2D (so it runs without WebGL too)
//
// A ring of frequency bars, mirrored left and right (the bass at the bottom, the treble at the
// top), round a glowing core:
//   - the core swells and flares on the kick, and a shock ring runs out from it
//   - inside the bars, the waveform as a smooth halo
//   - each bar keeps a peak tip that falls back slowly
//   - the ring's colours come from the parts sounding (typeHue), turning smoothly round it
//   - a note struck lights an arc beyond the ring, by its part and pitch, in its colour
//   - the ring spins, and widens with the section's energy
//
// Called from: dj.html, after dj-visuals.js.
///////////////////////////////////////////////////////////////////////////////

{
    const N = 120; // bars each side
    const level = new Float32Array(N), peak = new Float32Array(N), hold = new Float32Array(N);
    const halo = new Float32Array(160);
    const hues = new Float32Array(6), arcs = [], shocks = [];
    const s = { rot: 0, energy: .5, kickPrev: 0, core: 0 };

    // a bar's level: the analyser's bins at its frequency (log-spaced, 35 Hz to 14 kHz),
    // read between bins at the bottom, where a bar is narrower than a bin
    function band(freq, i)
    {
        const nyquist = context.sampleRate/2, bins = freq.length;
        const f0 = 35*Math.pow(14000/35, i/N), f1 = 35*Math.pow(14000/35, (i + 1)/N);
        const b0 = f0/nyquist*bins, b1 = f1/nyquist*bins;
        if (b1 - b0 < 1)
        {
            const k = Math.floor(b0), f = b0 - k;
            return (freq[k]*(1 - f) + freq[Math.min(bins - 1, k + 1)]*f)/255;
        }
        let v = 0;
        for (let k = b0|0; k <= Math.min(bins - 1, b1|0); ++k)
            v = Math.max(v, freq[k]);
        return v/255;
    }

    djVisuals.push({
        id: 'ring', name: 'Ring', gl: false, suits: ['house', 'lofi', 'synthwave'],
        init()
        {
            level.fill(0), peak.fill(0), hold.fill(0), halo.fill(0);
            hues.fill(djS.hue);
            arcs.length = shocks.length = 0;
            return true;
        },
        frame(state)
        {
            const c2 = c, w = state.w, h = state.h, dt = state.dt, dpr = state.dpr, cx = w/2, cy = h*.53;
            s.energy += (state.energy - s.energy)*(1 - Math.exp(-dt*1.5));
            s.rot += dt*(.04 + .32*s.energy*s.energy);
            s.core += (state.kick - s.core)*(1 - Math.exp(-dt*(state.kick > s.core ? 30 : 6)));
            const R = Math.min(w, h)*(.2 + .035*s.energy)*(1 + .05*s.core), reach = Math.min(w, h)*(.15 + .05*s.energy);

            // the parts sounding: their hues, round the ring (the song's own when none)
            const now = [...new Set(state.sounding.map(n => Math.round(n.hue)))].sort((a, b) => a - b).slice(0, hues.length);
            now.length || now.push(state.hue);
            for (let i = 0; i < hues.length; ++i)
                hues[i] = djHueToward(hues[i], now[i%now.length], 1 - Math.exp(-dt*2));

            // the room
            c2.globalCompositeOperation = 'source-over';
            c2.globalAlpha = 1;
            const bg = c2.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h)*.7);
            bg.addColorStop(0, `hsl(${state.hue} 55% ${7 + 6*s.core}%)`);
            bg.addColorStop(.6, `hsl(${state.chordHue} 50% 4%)`);
            bg.addColorStop(1, '#030207');
            c2.fillStyle = bg;
            c2.fillRect(0, 0, w, h);
            c2.globalCompositeOperation = 'lighter';

            // faint guide circles, for depth
            c2.lineWidth = dpr;
            c2.strokeStyle = `hsl(${state.hue} 60% 60% / .07)`;
            c2.beginPath();
            for (const k of [1.9, 2.5, 3.3])
                c2.moveTo(cx + R*k, cy), c2.arc(cx, cy, R*k, 0, Math.PI*2);
            c2.stroke();

            // the core
            const coreR = R*(.62 + .3*s.core);
            const core = c2.createRadialGradient(cx, cy, 0, cx, cy, coreR*1.6);
            core.addColorStop(0, `hsl(${hues[0]} 100% ${70 + 25*s.core}% / ${.55 + .45*s.core})`);
            core.addColorStop(.35, `hsl(${hues[1%hues.length]} 95% 55% / ${.25 + .35*s.core})`);
            core.addColorStop(1, `hsl(${hues[0]} 90% 40% / 0)`);
            c2.fillStyle = core;
            c2.fillRect(cx - coreR*1.6, cy - coreR*1.6, coreR*3.2, coreR*3.2);
            if (s.core > .05)
            {
                const bloom = c2.createRadialGradient(cx, cy, 0, cx, cy, R*4);
                bloom.addColorStop(0, `hsl(${state.hue} 90% 60% / ${.16*s.core})`);
                bloom.addColorStop(1, `hsl(${state.hue} 90% 60% / 0)`);
                c2.fillStyle = bloom;
                c2.fillRect(0, 0, w, h);
            }

            // shock rings from the kick
            if (state.kick > s.kickPrev + .2)
                shocks.length < 8 && shocks.push({ r: coreR*.8, a: state.kick });
            s.kickPrev = state.kick;
            for (let i = shocks.length; i--;)
            {
                const k = shocks[i];
                k.r += dt*R*(2.2 + 2*s.energy), k.a *= Math.exp(-dt*3);
                if (k.a < .02 || k.r > Math.max(w, h))
                {
                    shocks.splice(i, 1);
                    continue;
                }
                c2.strokeStyle = `hsl(${hues[0]} 90% 70% / ${k.a*.35})`;
                c2.lineWidth = 3*dpr;
                c2.beginPath();
                c2.arc(cx, cy, k.r, 0, Math.PI*2);
                c2.stroke();
            }

            // the bars' levels: quick up, slower down; the peaks hold, then fall
            for (let i = 0; i < N; ++i)
            {
                const v = Math.min(1, Math.pow(band(state.freq, i), 1.5)*(1 + i/N*.6));
                level[i] = v > level[i] ? level[i] + (v - level[i])*Math.min(1, dt*30) : level[i] + (v - level[i])*Math.min(1, dt*9);
                if (level[i] >= peak[i])
                    peak[i] = level[i], hold[i] = .35;
                else if ((hold[i] -= dt) < 0)
                    peak[i] = Math.max(level[i], peak[i] - dt*.5);
            }

            // the colours round the ring: a conic gradient through the parts' hues, mirrored
            const conic = c2.createConicGradient(Math.PI/2 + s.rot, cx, cy);
            const stops = hues.length;
            for (let i = 0; i <= stops; ++i)
            {
                const hh = hues[Math.min(stops - 1, i)];
                conic.addColorStop(i/stops/2, `hsl(${hh} 95% 62%)`);
                conic.addColorStop(1 - i/stops/2, `hsl(${hh} 95% 62%)`);
            }

            // the bars, mirrored: a soft wide pass for glow, then the bright line
            const path = new Path2D(), tips = new Path2D();
            for (let side = -1; side <= 1; side += 2)
                for (let i = 0; i < N; ++i)
                {
                    const a = Math.PI/2 + s.rot + side*(i + .5)/N*Math.PI, ca = Math.cos(a), sa = Math.sin(a);
                    const len = 2*dpr + level[i]*reach, pk = R + 3*dpr + peak[i]*reach + 4*dpr;
                    path.moveTo(cx + ca*R, cy + sa*R);
                    path.lineTo(cx + ca*(R + len), cy + sa*(R + len));
                    tips.moveTo(cx + ca*pk, cy + sa*pk);
                    tips.lineTo(cx + ca*(pk + 2.5*dpr), cy + sa*(pk + 2.5*dpr));
                }
            const barW = Math.max(1.5*dpr, R*Math.PI/N*.55);
            c2.strokeStyle = conic;
            c2.lineCap = 'round';
            c2.globalAlpha = .22;
            c2.lineWidth = barW*3.2;
            c2.stroke(path);
            c2.globalAlpha = .95;
            c2.lineWidth = barW;
            c2.stroke(path);
            c2.globalAlpha = .9;
            c2.strokeStyle = 'rgba(255,255,255,.85)';
            c2.lineWidth = barW*.9;
            c2.stroke(tips);

            // the waveform halo inside the ring (half the cycle, mirrored, so it closes smoothly)
            const wave = state.wave, H = halo.length, step = Math.max(1, (wave.length/2/H)|0);
            for (let i = 0; i < H; ++i)
            {
                const v = (wave[i*step] - 128)/128;
                halo[i] += (v - halo[i])*Math.min(1, dt*25);
            }
            const hr = R*.86, amp = R*(.16 + .1*s.energy), haloPath = new Path2D();
            for (let k = 0; k <= 2*H; ++k)
            {
                const i = k <= H ? k : 2*H - k, j = Math.min(H - 1, i);
                const sm = (halo[Math.max(0, j - 1)] + 2*halo[j] + halo[Math.min(H - 1, j + 1)])/4;
                const a = Math.PI/2 + s.rot*.5 + k/(2*H)*Math.PI*2, rr = hr + sm*amp*Math.sin(Math.PI*i/H*.999 + .001)**.35;
                k ? haloPath.lineTo(cx + Math.cos(a)*rr, cy + Math.sin(a)*rr) : haloPath.moveTo(cx + Math.cos(a)*rr, cy + Math.sin(a)*rr);
            }
            haloPath.closePath();
            c2.strokeStyle = `hsl(${hues[1%hues.length]} 90% 70%)`;
            c2.globalAlpha = .2;
            c2.lineWidth = 7*dpr;
            c2.stroke(haloPath);
            c2.globalAlpha = .85;
            c2.lineWidth = 1.6*dpr;
            c2.stroke(haloPath);

            // the notes struck: arcs beyond the ring, placed by their part and pitch
            for (const n of state.struck)
                if (!n.drum && arcs.length < 160)
                {
                    const side = n.inst%2 ? 1 : -1, a = Math.PI/2 + side*(.15 + .8*n.pitch01)*Math.PI;
                    arcs.push({ a, hue: n.hue, life: 1, r: R + reach + 18*dpr, v: .5 + .5*Math.min(1, n.vel) });
                }
            c2.lineCap = 'round';
            for (let i = arcs.length; i--;)
            {
                const q = arcs[i];
                q.life -= dt*1.1, q.r += dt*R*.35;
                if (q.life <= 0)
                {
                    arcs.splice(i, 1);
                    continue;
                }
                const a = q.a + s.rot, span = .05 + .07*q.v;
                c2.strokeStyle = `hsl(${q.hue} 95% 66%)`;
                c2.globalAlpha = q.life*q.life*.8*q.v;
                c2.lineWidth = 3*dpr;
                c2.beginPath();
                c2.arc(cx, cy, q.r, a - span, a + span);
                c2.stroke();
            }
            c2.globalAlpha = 1;
            c2.globalCompositeOperation = 'source-over';
            // the vignette, darker under the HUD
            const vig = c2.createLinearGradient(0, 0, 0, h);
            vig.addColorStop(0, 'rgba(0,0,0,.45)');
            vig.addColorStop(.22, 'rgba(0,0,0,0)');
            vig.addColorStop(.88, 'rgba(0,0,0,0)');
            vig.addColorStop(1, 'rgba(0,0,0,.4)');
            c2.fillStyle = vig;
            c2.fillRect(0, 0, w, h);
        },
        dispose() {},
    });
}
