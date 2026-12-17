'use strict';
// vcsl-o9-survey.js - reads the fetched Overnight 9 VCSL files (tools/.cache/samples-o9/vcsl/,
// untrusted data: only read) and prints each one's format, length, peak, onset, ring time and
// pitch: the strongest spectral peak 40 Hz..6 kHz from 50 ms to 1 s after the onset, and the
// level of the named key (C3 = MIDI 60, the library's naming) against its octaves either side.
//   node tools/vcsl-o9-survey.js [substring]
const fs = require('fs'), path = require('path');
const B = require('./build-piano-pack.js');
const cache = path.join(__dirname, '.cache', 'samples-o9', 'vcsl'), files = JSON.parse(fs.readFileSync(path.join(cache, 'files.json'), 'utf8')).files;
const names = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const keyOf = p => { const m = /_([A-G]#?)(\d)_/.exec(path.basename(p)); return m ? 12*(+m[2] + 2) + names[m[1]] : null; };
// the strongest bin of mag between lo and hi Hz, parabola-refined
function peakIn(mag, rate, size, lo, hi)
{
    const binHz = rate/size, a = Math.max(2, Math.floor(lo/binHz)), b = Math.min(mag.length - 3, Math.ceil(hi/binHz));
    let best = a;
    for (let i = a; i <= b; ++i) mag[i] > mag[best] && (best = i);
    const y0 = Math.log(mag[best - 1] + 1e-20), y1 = Math.log(mag[best] + 1e-20), y2 = Math.log(mag[best + 1] + 1e-20), d = (y0 - 2*y1 + y2) ? .5*(y0 - y2)/(y0 - 2*y1 + y2) : 0;
    return { hz: (best + d)*binHz, mag: mag[best] };
}
const hzKey = hz => 69 + 12*Math.log2(hz/440);
for (const f of files.filter(f => f.path.endsWith('.wav') && f.path.includes(process.argv[2] || '')))
{
    const w = B.readWav(path.join(cache, ...f.path.split('/'))), [l, r = l] = w.channels, x = l.map((v, i) => .5*(v + r[i]));
    let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
    let onset = 0; while (Math.abs(x[onset]) < .05*peak) ++onset;
    // ring: the last 20 ms window within 60 dB of the loudest
    const win = Math.round(.02*w.rate), env = []; for (let i = onset; i + win <= x.length; i += win) env.push(B.rms(x, i, i + win));
    const ep = Math.max(...env); let t60 = env.length - 1; while (t60 > 0 && env[t60] < ep*1e-3) --t60; let t40 = env.length - 1; while (t40 > 0 && env[t40] < ep*1e-2) --t40;
    const size = 1 << 16, from = onset + Math.round(.05*w.rate), mag = B.spectrum(x, from, Math.min(Math.round(.95*w.rate), x.length - from), size);
    const top = peakIn(mag, w.rate, size, 40, 6000), key = keyOf(f.path);
    let oct = '';
    if (key != null) oct = [-12, 0, 12].map(o => { const hz = 440*2**((key + o - 69)/12), p = peakIn(mag, w.rate, size, hz*2**(-.5/12), hz*2**(.5/12)); return `${o}:${B.db(p.mag/top.mag).toFixed(0)}dB/${(100*(hzKey(p.hz) - key - o)).toFixed(0)}c`; }).join(' ');
    const pre = onset > Math.round(.01*w.rate) ? B.db(B.rms(x, 0, onset - Math.round(.005*w.rate))/peak).toFixed(0) : 'na';
    console.log(`${path.basename(f.path).padEnd(48)} ${w.rate} ${w.bits}b ${w.channels.length}ch ${(x.length/w.rate).toFixed(2)}s pk ${B.db(peak).toFixed(1)} on ${(1000*onset/w.rate).toFixed(0)}ms pre ${pre} t40 ${((t40 + 1)*win/w.rate).toFixed(1)} t60 ${((t60 + 1)*win/w.rate).toFixed(1)} key ${key} top ${hzKey(top.hz).toFixed(2)} ${oct}`);
}
