'use strict';
// NOTE IDENTITY (overnight 12): a sound-only change must leave every generated note where it was.
// Generates all 9 styles × N seeds in two trees and compares each song with its SOUND fields stripped
// (an instrument's knobs, levels, sends, filters and motion; the master; the section automation; the
// edit record of the draws). Everything else must match exactly: notes, sections, order, tempo, key,
// each instrument's type, octave, glide and timing.
//   node tools/note-identity.js <baseTree> <tree> [seeds=40] [firstSeed=1001]
// Exits 1 on the first difference and prints it.
const path = require('path');

const STYLES = ['synthwave', 'chiptune', 'dnb', 'ambient', 'lofi', 'techno', 'piano', 'house', 'jazzhop'];
const SOUND = new Set(['knobs', 'vol', 'trim', 'reverb', 'pan', 'move', 'sweep', 'pump', 'pumpMode', 'cutoff',
    'echo', 'ensemble', 'chorus', 'grit', 'hp', 'phaser']);

// the song without its sound fields
function notesOf(song)
{
    const { master, edit, ...rest } = song;
    return { ...rest,
        instruments: song.instruments.map(i => Object.fromEntries(Object.entries(i).filter(([k]) => !SOUND.has(k)))),
        sections: song.sections.map(({ auto, ...s }) => s) };
}

// the first path where two values differ, or null
function firstDiff(a, b, at = '')
{
    if (a === b || (typeof a == 'number' && typeof b == 'number' && Object.is(a, b)))
        return null;
    if (typeof a != 'object' || typeof b != 'object' || a === null || b === null || Array.isArray(a) != Array.isArray(b))
        return `${at || '(root)'}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`.slice(0, 300);
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys)
    {
        const d = firstDiff(a[k], b[k], at + '.' + k);
        if (d)
            return d;
    }
    return null;
}

function generator(tree)
{
    const L = require(path.join(path.resolve(tree), 'tests/load.js'));
    return { A: L.loadAll(['generate']), seeded: L.seeded };
}

function compareTrees(baseTree, tree, seeds = 40, first = 1001, styles = STYLES)
{
    const a = generator(baseTree), b = generator(tree);
    for (const style of styles)
        for (let seed = first; seed < first + seeds; ++seed)
        {
            const d = firstDiff(notesOf(a.A.generate(style, {}, a.seeded(seed))), notesOf(b.A.generate(style, {}, b.seeded(seed))));
            if (d)
                return `${style} seed ${seed}: ${d}`;
        }
    return null;
}

module.exports = { notesOf, firstDiff, compareTrees, STYLES, SOUND };

if (require.main === module)
{
    const [baseTree, tree, seeds = 40, first = 1001] = process.argv.slice(2);
    if (!baseTree || !tree)
        throw new Error('usage: node tools/note-identity.js <baseTree> <tree> [seeds] [firstSeed]');
    const d = compareTrees(baseTree, tree, +seeds, +first);
    console.log(d ? 'NOTES DIFFER: ' + d : `notes identical: ${STYLES.length} styles x ${seeds} seeds`);
    process.exit(d ? 1 : 0);
}
