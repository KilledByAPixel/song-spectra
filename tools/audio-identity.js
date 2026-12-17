'use strict';
// AUDIO IDENTITY (overnight 12): a change that claims "no audio change" (a speed-up, a runtime fix, a
// simplification) must bake every sample bit-identically. Bakes all 9 styles × N seeds, plus one hostile
// all-vibes song (every melodic part played on vibes, the slow path of mallet damping), in two trees and
// compares the Float32 samples bit for bit.
//   node tools/audio-identity.js <baseTree> <tree> [seeds=2] [firstSeed=1001]
// Exits 1 on the first difference and prints it.
const fs = require('fs'), path = require('path');

const STYLES = ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'techno', 'piano', 'house', 'jazzhop'];

function player(tree)
{
    tree = path.resolve(tree);
    const L = require(path.join(tree, 'tests/load.js'));
    const P = L.loadAll(['generate', 'songValidate', 'musicBake', 'musicRegisterPack', 'instrumentType']);
    for (const f of fs.readdirSync(path.join(tree, 'packs')).filter(f => f.endsWith('.mgpk')))
        try { P.musicRegisterPack(fs.readFileSync(path.join(tree, 'packs', f))); } catch (e) {}
    return { P, seeded: L.seeded };
}

// the first sample where two bakes differ, or null
function firstSampleDiff(x, y)
{
    if (x.length != y.length)
        return `channels ${x.length} != ${y.length}`;
    for (let c = 0; c < x.length; ++c)
    {
        if (x[c].length != y[c].length)
            return `channel ${c} length ${x[c].length} != ${y[c].length}`;
        const a = new Uint32Array(x[c].buffer, x[c].byteOffset, x[c].length), b = new Uint32Array(y[c].buffer, y[c].byteOffset, y[c].length);
        for (let i = 0; i < a.length; ++i)
            if (a[i] !== b[i])
                return `channel ${c} sample ${i}: ${x[c][i]} != ${y[c][i]}`;
    }
    return null;
}

// a hostile song: a generated Jazz-hop song with every pitched part on vibes
function allVibes(t, seed)
{
    const song = t.P.generate('jazzhop', {}, t.seeded(seed));
    song.instruments.forEach(i => { if (i.type != 'none' && !/kick|snare|hat|perc|clap|cymbal|kit|noise/i.test(i.type)) i.type = 'vibes'; });
    return song;
}

function songs(t, seeds, first)
{
    const out = [];
    for (const style of STYLES)
        for (let seed = first; seed < first + seeds; ++seed)
            out.push([`${style} ${seed}`, () => t.P.generate(style, {}, t.seeded(seed))]);
    out.push(['hostile all-vibes', () => allVibes(t, first)]);
    return out;
}

const bake = (t, song) => t.P.musicBake(t.P.songValidate(song), { ending: true }).samples;

function compareTrees(baseTree, tree, seeds = 2, first = 1001)
{
    const a = player(baseTree), b = player(tree), A = songs(a, seeds, first), B = songs(b, seeds, first);
    for (let i = 0; i < A.length; ++i)
    {
        const d = firstSampleDiff(bake(a, A[i][1]()), bake(b, B[i][1]()));
        if (d)
            return `${A[i][0]}: ${d}`;
    }
    return null;
}

module.exports = { firstSampleDiff, compareTrees, allVibes };

if (require.main === module)
{
    const [baseTree, tree, seeds = 2, first = 1001] = process.argv.slice(2);
    if (!baseTree || !tree)
        throw new Error('usage: node tools/audio-identity.js <baseTree> <tree> [seeds] [firstSeed]');
    const d = compareTrees(baseTree, tree, +seeds, +first);
    console.log(d ? 'AUDIO DIFFERS: ' + d : `audio bit-identical: ${STYLES.length} styles x ${seeds} seeds + hostile all-vibes`);
    process.exit(d ? 1 : 0);
}
