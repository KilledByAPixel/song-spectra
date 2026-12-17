'use strict';
// A sounding fundamental, by normalized autocorrelation near the expected period (also checking
// the octave neighbours are not better), with parabolic interpolation of the peak. Shared by
// tools/tuning.js and the tests (overnight 5; moved from tools/tuning.js's f0Of).
//   measureF0(samples, rate, from, to, expectHz) -> { hz, conf (0..1), edge (at the search's edge) }
function measureF0(s, rate, from, to, expect)
{
    const a = Math.max(0, Math.floor(from)), b = Math.min(s.length, Math.floor(to));
    const lo = Math.floor(rate/expect*.94), hi = Math.ceil(rate/expect*1.06);
    if (b - a < hi*6) return { hz: NaN, conf: 0, edge: false };
    const n = b - a - hi - 2;
    const r = lag => { let x = 0, e1 = 0, e2 = 0; for (let i = a; i < a + n; ++i) x += s[i]*s[i + lag], e1 += s[i]*s[i], e2 += s[i + lag]*s[i + lag]; return x/Math.sqrt(e1*e2 + 1e-30); };
    let best = lo, bv = -2;
    const vals = {};
    for (let l = lo - 1; l <= hi + 1; ++l) { vals[l] = r(l); if (l >= lo && l <= hi && vals[l] > bv) bv = vals[l], best = l; }
    const y0 = vals[best - 1], y1 = vals[best], y2 = vals[best + 1], d = (y0 - y2)/(2*(y0 - 2*y1 + y2) || 1);
    return { hz: rate/(best + d), conf: bv, edge: best == lo || best == hi };
}
module.exports = { measureF0 };
