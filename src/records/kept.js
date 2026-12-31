'use strict';

///////////////////////////////////////////////////////////////////////////////
// kept.js - Song Spectra Records: what the listener has: favorites, songs heard, the records their listening has brought
//
// Kept in this browser only (localStorage.songSpectraRecords); where that is refused, for this visit.
//
// HEARD: a song counts once at least nine tenths of its seconds have really played (recordPlayed says which, as they do). Skipping over a part leaves it unheard,
// hearing one twice adds nothing; in any order, over as many visits as it takes.
// EARNED: a band's album n + 1 is the listener's once the whole of album n, one of theirs, is heard. There is no other way to it. An album somebody else earned
// can be played from a link; what is heard of it counts when it becomes the listener's own.
//
// recordKept: { favorites: [ids], heard: { id: [song numbers] }, parts: { 'id/song': seconds played, a bit each, as hex }, wrapped: [ids not opened yet], songs: { id: its
//   songs as collection.js has them }, made (what they were made with: recordMadeWith), volume }
///////////////////////////////////////////////////////////////////////////////

// (another collection means another generator: songs chosen with the old one are chosen again, so everyone has the same)
const recordMadeWith = recordHash(JSON.stringify(recordStored));
const recordKept = { favorites: [], heard: {}, parts: {}, wrapped: [], songs: {}, made: recordMadeWith, volume: .8 };
function recordRead()
{
    try
    {
        const was = JSON.parse(localStorage.songSpectraRecords || '{}'), row = x => x && typeof x == 'object' && !Array.isArray(x) ? x : {};
        recordKept.favorites = (Array.isArray(was.favorites) ? was.favorites : []).filter(id => typeof id == 'string' && recordFind(id));
        recordKept.wrapped = (Array.isArray(was.wrapped) ? was.wrapped : []).filter(id => typeof id == 'string');
        recordKept.heard = Object.fromEntries(Object.entries(row(was.heard)).filter(([id, l]) => Array.isArray(l) && /^[A-Z]+-\d\d(\.\d+)?$/.test(id)));
        recordKept.parts = row(was.parts);
        recordKept.songs = was.made == recordMadeWith ? row(was.songs) : {};
        recordKept.volume = was.volume >= 0 && was.volume <= 1 ? was.volume : .8;
    }
    catch (e) {}
}
function recordKeep()
{
    try { localStorage.songSpectraRecords = JSON.stringify(recordKept); } catch (e) {}
}
recordRead();

const recordHeard = (id, k) => !!recordKept.heard[id] && recordKept.heard[id].includes(k);
const recordHeardOf = album => album.tracks.filter((t, k) => recordHeard(album.id, k)).length;
const recordWhole = album => recordHeardOf(album) == album.tracks.length;

// whether an album is the listener's: one of the 54, or earned by the one before it
function recordOwned(album)
{
    const band = recordBandNamed(album.band), first = band.albums.length;
    for (let n = first; n < album.number; ++n)
        if (!recordWhole(n <= first ? recordAlbums.find(a => a.id == band.albums[n - 1].id) : recordNext(band, n)))
            return false;
    return true;
}
// a band's earned albums, in order
function recordEarned(band)
{
    const list = [];
    for (let last = recordAlbums.find(a => a.id == band.albums[band.albums.length - 1].id); recordWhole(last);)
        list.push(last = recordAfter(last));
    return list;
}

// a song has played from one second to another (fractions of its own time). Returns true when that makes it heard
const recordBits = {}; // (the song playing: its seconds, by 'id/song')
function recordPlayed(album, k, from, to, seconds)
{
    if (recordHeard(album.id, k) || !(to > from) || !(seconds > 0))
        return false;
    const name = album.id + '/' + k, count = Math.ceil(seconds), bits = recordBits[name] ||= recordPart(name, count);
    // (a second is heard when its middle has played)
    for (let i = Math.max(0, Math.ceil(from - .5)); i + .5 < to && i < count; ++i)
        bits[i] = 1;
    if (bits.reduce((a, b) => a + b, 0) < .9*count)
        return recordKept.parts[name] = recordPacked(bits), false;
    (recordKept.heard[album.id] ||= []).push(k);
    delete recordKept.parts[name], delete recordBits[name];
    return true;
}
const recordPacked = bits => { let s = ''; for (let i = 0; i < bits.length; i += 4) s += (bits[i] | bits[i + 1] << 1 | bits[i + 2] << 2 | bits[i + 3] << 3).toString(16); return s; };
const recordPart = (name, count) => { const s = String(recordKept.parts[name] || ''); return Array.from({ length: count }, (x, i) => parseInt(s[i >> 2] || '0', 16) >> i%4 & 1 || 0); };
const recordShare = (album, k, seconds) => recordHeard(album.id, k) ? 1 : recordPart(album.id + '/' + k, Math.ceil(seconds)).reduce((a, b) => a + b, 0)/Math.ceil(seconds);
