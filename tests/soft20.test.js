'use strict';
// Overnight 20: the electric piano led too hard in Lo-fi, and was picked by ear with its filter at .47. Every set where it leads has that filter
const test = require('node:test'), assert = require('assert'), { songWith, P } = require('../tools/studio/studio-check.js'); // (P: the copy of the library that songWith reads)
const leads = Object.entries(P.studioLibrary).flatMap(([style, lib]) => lib.palettes.filter(p => p.lead && p.lead.type == 'fmpiano').map(p => [style, p]));

test('every electric piano lead has the filter picked by ear', () =>
{
    assert(leads.length >= 4, 'no electric piano leads left to check');
    for (const [style, p] of leads)
        assert(p.lead.cutoff <= .47 && p.lead.cutoff >= .44, `${style} ${p.name}: filter ${p.lead.cutoff ?? 'open'}`);
});

test('a section never closes a soft tune part further than it would close an open one, nor any tune to nothing', () =>
{
    // (overnight 22: an opening starts a tune where its style says, .28 (330 Hz) or over but for Techno's riffs, whatever its own filter; studio-moves.js)
    // (a section's filter is a share of the part's own: a quarter of a soft lead's would be 135 Hz, no tune at all)
    let seen = 0;
    for (const [style, p] of leads)
        for (let seed = 192501; seed < 192513; ++seed)
        {
            const soft = songWith(style, { palette: p.name }, seed).song, was = p.lead.cutoff;
            let open;
            try { delete p.lead.cutoff, open = songWith(style, { palette: p.name }, seed).song; } finally { p.lead.cutoff = was; }
            soft.sections.forEach((s, k) => (s.auto || []).forEach(a =>
            {
                if (a.inst != 5 || a.param != 'cutoff') return;
                const b = open.sections[k].auto.find(b => b.inst == 5 && b.param == 'cutoff'), least = P.studioLibrary[style].moves?.start.lead ?? 1;
                a.points.forEach(([at, v], n) => (++seen, assert(v >= Math.min(b && b.points[n] ? b.points[n][1] : 1, was, least) - .002, `${style} ${p.name} ${seed} ${s.name}: ${v}`)));
            }));
        }
    assert(seen > 10, 'no section moved a lead');
});
