'use strict';

///////////////////////////////////////////////////////////////////////////////
// kept.js - Song Spectra Records: what the listener has: favorites, songs heard, the records their listening has brought
//
// Kept in this browser only (localStorage.songSpectraRecords); where that is refused, for this visit.
//
// HEARD: a song counts once at least nine tenths of its seconds have really played (recordPlayed says which, as they do). Skipping over a part leaves it unheard,
// hearing one twice adds nothing; in any order, over as many visits as it takes.
// EARNED: each album of a band's that the listener has and has heard whole brings the band's next one, whichever album it was: two heard bring two, and an earned
// one heard brings another. There is no other way to one. An album somebody else earned can be played from a link; what is heard of it counts when it becomes
// the listener's own.
//
// recordKept: { favorites: [ids], heard: { id: [song numbers] }, parts: { 'id/song': seconds played, a bit each, as hex }, wrapped: [ids not opened yet], songs: { id: its
//   songs as collection.js has them }, made (what they were made with: recordMadeWith), volume, changed: { favorites: { id: when it last became one or stopped
//   being one }, wrapped: the same, volume: when it was last set } }
///////////////////////////////////////////////////////////////////////////////

// (another collection means another generator: songs chosen with the old one are chosen again, so everyone has the same)
const recordMadeWith = recordHash(JSON.stringify(recordStored));
const recordNone = () => ({ favorites: [], heard: {}, parts: {}, wrapped: [], songs: {}, changed: { favorites: {}, wrapped: {}, volume: 0 }, made: recordMadeWith, volume: .8 });
const recordKept = recordNone();

// what the browser keeps, with whatever is no good left out
function recordClean(text)
{
    const kept = recordNone();
    try
    {
        const was = JSON.parse(text || '{}'), row = x => x && typeof x == 'object' && !Array.isArray(x) ? x : {}, only = (x, f) => Object.fromEntries(Object.entries(row(x)).filter(f)), times = x => only(x, ([, t]) => t > 0 && t < 1e15), changed = row(was.changed);
        kept.favorites = (Array.isArray(was.favorites) ? was.favorites : []).filter(id => typeof id == 'string' && recordFind(id));
        kept.wrapped = (Array.isArray(was.wrapped) ? was.wrapped : []).filter(id => typeof id == 'string');
        kept.heard = only(was.heard, ([id, l]) => Array.isArray(l) && /^[A-Z]+-\d\d(\.\d+)?$/.test(id));
        kept.parts = only(was.parts, ([name, bits]) => typeof bits == 'string' && /^[A-Z]+-\d\d(\.\d+)?\/\d+$/.test(name));
        kept.songs = was.made == recordMadeWith ? row(was.songs) : {};
        kept.changed = { favorites: times(changed.favorites), wrapped: times(changed.wrapped), volume: changed.volume > 0 && changed.volume < 1e15 ? changed.volume : 0 };
        kept.volume = was.volume >= 0 && was.volume <= 1 ? was.volume : .8;
    }
    catch (e) {}
    return kept;
}

// TWO TABS: each has what it read when it opened, and both write. So nothing is written over: what another tab kept is put together with what this one has.
// Songs heard, and the parts of one, only ever add up. A favorite and a wrapped record come and go: the last change to one counts, whichever tab made it
// (without a time, as kept before there were any: in if either has it).
function recordTogether(theirs, ours)
{
    const both = { ...theirs, heard: { ...theirs.heard }, parts: { ...theirs.parts }, songs: { ...theirs.songs, ...ours.songs }, changed: { ...theirs.changed } };
    for (const list of ['favorites', 'wrapped'])
    {
        const a = theirs.changed[list], b = ours.changed[list], when = both.changed[list] = { ...a };
        for (const id in b)
            when[id] = Math.max(b[id], a[id] || 0);
        both[list] = [...new Set([...theirs[list], ...ours[list]])].filter(id => (a[id] || 0) >= (b[id] || 0) && theirs[list].includes(id) || (b[id] || 0) >= (a[id] || 0) && ours[list].includes(id)).sort((x, y) => (when[x] || 0) - (when[y] || 0));
    }
    for (const id in ours.heard)
        both.heard[id] = [...new Set([...theirs.heard[id] || [], ...ours.heard[id]])];
    for (const name in ours.parts)
    {
        const x = both.parts[name] || '', y = ours.parts[name];
        both.parts[name] = Array.from({ length: Math.max(x.length, y.length) }, (v, i) => (parseInt(x[i] || '0', 16) | parseInt(y[i] || '0', 16)).toString(16)).join('');
    }
    for (const name in both.parts)
        (both.heard[name.split('/')[0]] || []).includes(+name.split('/')[1]) && delete both.parts[name];
    if (ours.changed.volume > theirs.changed.volume)
        both.volume = ours.volume, both.changed.volume = ours.changed.volume;
    return both;
}

const recordBits = {}; // (the song playing: its seconds, by 'id/song')
let recordNews = () => {}; // (the page's: called when another tab has changed what a page shows)
const recordStoredText = () => { try { return localStorage.songSpectraRecords; } catch (e) {} };
// take in what is kept (text: as another tab wrote it). Returns whether this tab has more than that
function recordTake(text = recordStoredText())
{
    const theirs = recordClean(text), shown = k => JSON.stringify([k.favorites, k.wrapped, k.heard]), all = k => JSON.stringify([k.favorites, k.wrapped, k.heard, k.parts, k.changed, k.volume]), was = shown(recordKept);
    Object.assign(recordKept, recordTogether(theirs, recordKept));
    for (const name in recordBits)
        delete recordBits[name]; // (read again, with what the other tab heard of the song)
    shown(recordKept) == was || recordNews();
    return all(recordKept) != all(theirs);
}
function recordKeep()
{
    recordTake();
    try { localStorage.songSpectraRecords = JSON.stringify(recordKept); } catch (e) {}
}
// put an album among the favorites or the wrapped ones, or take it out; the volume set
const recordLater = was => Math.max(Date.now(), (was || 0) + 1); // (a clock put back does not make this the older change)
function recordPut(list, id, on)
{
    recordKept[list] = [...recordKept[list].filter(x => x != id), ...on ? [id] : []];
    recordKept.changed[list][id] = recordLater(recordKept.changed[list][id]);
    recordKeep();
}
function recordVolumeSet(v)
{
    recordKept.volume = v, recordKept.changed.volume = recordLater(recordKept.changed.volume);
    recordKeep();
}

recordTake();

const recordHeard = (id, k) => !!recordKept.heard[id] && recordKept.heard[id].includes(k);
const recordHeardOf = album => album.tracks.filter((t, k) => recordHeard(album.id, k)).length;
const recordWhole = album => recordHeardOf(album) == album.tracks.length;

// a band's earned albums, in order: one for each album of theirs heard whole, those among the earned ones too (but: as if that album were not heard whole)
function recordEarned(band, but)
{
    const whole = a => a.id != (but && but.id) && recordWhole(a), list = [];
    let count = recordAlbums.filter(a => a.band == band.name && whole(a)).length;
    while (list.length < count)
    {
        const album = recordNext(band, band.albums.length + list.length + 1);
        list.push(album), whole(album) && ++count;
    }
    return list;
}
// whether an album is the listener's: one of the 54, or earned
const recordOwned = album => { const band = recordBandNamed(album.band); return album.number <= band.albums.length + recordEarned(band).length; };
// the album a band sends for the next one of theirs heard whole
const recordComing = band => recordNext(band, band.albums.length + recordEarned(band).length + 1);

// a song has played from one second to another (fractions of its own time). Returns true when that makes it heard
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
