'use strict';

// A Pass 3 song without its Pass 3 sound fields (voiceRev, pedalGroup, pack, pattern pedals,
// master.mixRev, draws.voiceRev): the same notes for the first-revision renderer. Used to make
// the "same JSON, baseline renderer" cell of the comparison matrix (plan §4), and by tests to
// show that Run A changed how Piano and Synthwave sound, not what they play.
function stripRev(input)
{
    const song = JSON.parse(JSON.stringify(input));
    for (const i of song.instruments || [])
        delete i.voiceRev, delete i.pedalGroup, delete i.pack;
    // patterns that only carry a pedal (no notes) go, and sections stop naming them
    const keep = (song.patterns || []).map(p => !(p.pedals && !p.notes.length)), index = [];
    keep.reduce((n, k, i) => (index[i] = k ? n : -1, k ? n + 1 : n), 0);
    song.patterns = (song.patterns || []).filter((_, i) => keep[i]);
    for (const s of song.sections || [])
        s.patterns = s.patterns.map(p => Array.isArray(p) ? [index[p[0]], ...p.slice(1)] : index[p]).filter(p => (Array.isArray(p) ? p[0] : p) >= 0);
    for (const p of song.patterns)
        delete p.pedals;
    song.master && delete song.master.mixRev;
    if (song.edit && song.edit.draws)
    {
        delete song.edit.draws.voiceRev;
        song.edit.draws.master && delete song.edit.draws.master.mixRev;
    }
    return song;
}

// the reverse: the same notes with the revised voices switched on, as the generator now writes
function addRev(input, { pedals } = {})
{
    const song = JSON.parse(JSON.stringify(input));
    for (const i of song.instruments || [])
        i.type != 'none' && (i.voiceRev = 2);
    if (song.instruments.some(i => i.type == 'piano'))
        song.instruments.forEach(i => i.type == 'piano' && (i.pedalGroup = 1));
    else
        song.master.mixRev = 2;
    pedals && pedals(song);
    return song;
}

module.exports = { stripRev, addRev };
