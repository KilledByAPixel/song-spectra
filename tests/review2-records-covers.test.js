'use strict';
// The covers of Song Spectra Records (src/records/covers.js, covers-more.js): a cover is the same picture at every size it is drawn
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');

// covers.js and covers-more.js on a stand-in for a canvas: what is drawn on it, and the dots put there; look(size): what is found where the names go
function covers(look)
{
    const sheet = () => { const c = { width: 0, height: 0, calls: [] }, stops = () => ({ addColorStop() {} });
        const g = new Proxy({ canvas: c, createLinearGradient: stops, createRadialGradient: stops, measureText: t => ({ width: t.length*10 }), createImageData: (w, h) => ({ width: w, data: new Uint8ClampedArray(4*w*h) }),
            putImageData: image => { c.image = image; }, drawImage: (from, ...at) => { c.calls.push('drawImage'), from.image && (c.image = from.image); }, getImageData: () => ({ data: look(c.width) }) },
            { get: (t, k) => k in t ? t[k] : (...of) => { c.calls.push(k + ' ' + of.map(x => typeof x == 'number' ? x.toFixed(3) : typeof x)); }, set: (t, k, v) => (t[k] = v, k == 'shadowBlur' || k == 'fillStyle' && typeof v == 'string' && c.calls.push(k + ' ' + v), true) });
        return c.getContext = () => g, c; };
    const src = ['src/player/hash.js', 'src/records/fonts.js', 'src/records/covers.js', 'src/records/covers-more.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
    const draw = new Function('document', src + '\nreturn coverDraw;')({ createElement: sheet });
    return (size, settings) => { const c = sheet(); c.width = c.height = size, draw(c, settings); return c; };
}
test('the dust of an attractor takes the same shape at every size', () =>
{
    const draw = covers(() => new Uint8ClampedArray(400)), settings = { seed: 6023, kind: 'attractor', palette: 'voltage', letters: 'corners', band: 'A', title: 'B' };
    for (const seed of [1, 2, 3, 4])
    {
        // (where there is dust, on a grid of 20 by 20)
        const where = [560, 330, 900, 1200].map(size =>
        {
            const { data, width } = draw(size, { ...settings, seed }).image, on = new Set;
            for (let i = 0; i < data.length; i += 4)
                data[i] == data[0] && data[i + 1] == data[1] && data[i + 2] == data[2] || on.add((i/4/width*20/width | 0)*20 + (i/4%width*20/width | 0));
            return on;
        });
        for (const on of where.slice(1))
            assert.ok([...on].filter(x => !where[0].has(x)).length + [...where[0]].filter(x => !on.has(x)).length < .15*where[0].size, `seed ${seed}: ${where.map(w => w.size)}`);
    }
});
test('how the names are set on a cover is chosen once, for every size', () =>
{
    // (what is the same whatever the size)
    const drawn = (draw, size, settings) => draw(size, settings).calls.filter(c => !/^setTransform/.test(c) && c != `fillRect 0.000,0.000,${size}.000,${size}.000`).map(c => c.replace(/^shadowBlur [1-9].*/, 'shadowBlur'));
    // (plain enough at one size, too busy at another, as thin lines are)
    const busy = new Uint8ClampedArray(5200).map((v, i) => i%52 < 4 ? 255 : 0), plain = new Uint8ClampedArray(5200);
    for (const [at560, other] of [[busy, plain], [plain, busy]])
        for (const letters of ['corners', 'base', 'crown', 'spine', 'pile'])
        {
            const draw = covers(size => size == 560 ? at560 : other), settings = { seed: 3, kind: 'arcs', palette: 'ice', letters, font: 'grotesk', band: 'The Band', title: 'A Title' };
            const first = drawn(draw, 330, settings);
            for (const size of [560, 1200, 330])
                assert.deepEqual(drawn(draw, size, settings), first, `${letters} at ${size}`);
        }
});
