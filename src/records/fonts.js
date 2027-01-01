'use strict';

///////////////////////////////////////////////////////////////////////////////
// fonts.js - the lettering on the covers: free fonts kept with the project, so a cover looks the same on every computer
//
// await coverFontsLoad(from): loads them all; from: the folder they are in, or a function from a file's name to its address. Call it before coverDraw.
// A font that will not load is replaced by the nearest one the computer has. Licenses: fonts/LICENSES.txt
// The cover- ones go by names of ours: their licenses keep their own names for complete copies, and these hold Latin letters only
///////////////////////////////////////////////////////////////////////////////

// name on the covers: [file, the nearest a computer has, how large it is set against the others, file of its italic]; '-bold': a second file for bold
const coverFontList =
{
    grotesk: ['archivo', 'Helvetica Neue, Arial, sans-serif', 1], heavy: ['archivo-black', 'Arial Black, Arial, sans-serif', .94], narrow: ['anton', 'Impact, Arial Narrow, sans-serif', 1.02], round: ['jost', 'Century Gothic, Futura, sans-serif', 1.06],
    serif: ['dm-serif-display', 'Georgia, serif', 1.04, 'dm-serif-display-italic'], book: ['cormorant-garamond', 'Palatino Linotype, Georgia, serif', 1.2, 'cormorant-garamond-italic'], type: ['space-mono', 'Courier New, monospace', .88], wide: ['syne', 'Verdana, sans-serif', .96],
    retro: ['cover-retro', 'Century Gothic, sans-serif', 1], script: ['yellowtail', 'Segoe Script, cursive', 1.28], pixel: ['cover-pixel', 'Courier New, monospace', .66], fat: ['cover-fat', 'Georgia, serif', 1.04], groovy: ['shrikhand', 'Georgia, serif', 1],
};
const coverFonts = Object.fromEntries(Object.entries(coverFontList).map(([k, v]) => [k, `"Cover ${k}", ${v[1]}`]));

async function coverFontsLoad(from = 'src/records/fonts/')
{
    const at = typeof from == 'function' ? from : file => `${from}${file}.woff2`;
    // (each file stands for every weight, so the browser never smears one into a false bold)
    const all = Object.entries(coverFontList).flatMap(([k, [file, , , italic]]) => [[k, file, { weight: k == 'type' ? '100 500' : '100 900' }], ...k == 'type' ? [[k, file + '-bold', { weight: '600 900' }]] : [], ...italic ? [[k, italic, { weight: '100 900', style: 'italic' }]] : []]);
    const done = await Promise.allSettled(all.map(async ([k, file, how]) => document.fonts.add(await new FontFace('Cover ' + k, `url(${at(file)})`, how).load())));
    return done.filter(v => v.status == 'rejected').length; // how many failed
}
