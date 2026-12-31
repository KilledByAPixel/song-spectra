'use strict';

///////////////////////////////////////////////////////////////////////////////
// play.js - Song Spectra Records: playing an album, one song after another
//
// recordPlay(album, k): plays song k and goes on to the end of the album. A song starts on its opening while the rest of it is made, and the next one is made
// while it plays; no more than two are kept (a whole song is some 80 MB). Between songs a breath, longer where the record is turned over; on an album whose
// songs run into each other (flow.js, a shape's joined) one fades into the next.
//
// recordEntry: the song playing ({ album, k, seconds, ... }), or null; recordTime(): where it is, in seconds; recordWaiting(): whether it is still being made. recordOn(what, f): f is called when 'song' (another song, or none), 'state' (paused or
// not, waiting or not), 'heard' (album, k: a song has now been heard whole) or 'failed' happens.
///////////////////////////////////////////////////////////////////////////////

let recordContext, recordMaster, recordPaused = false, recordEntry = null, recordAhead = null, recordFails = 0;
const recordListeners = {}, recordOn = (what, f) => (recordListeners[what] ||= []).push(f), recordSay = (what, ...of) => (recordListeners[what] || []).forEach(f => f(...of));
const recordFadeTime = 4, recordLeaving = [];

function recordAudio()
{
    if (!recordContext)
    {
        recordContext = new AudioContext, recordMaster = recordContext.createGain();
        recordMaster.gain.value = recordKept.volume**2;
        recordMaster.connect(recordContext.destination);
        recordContext.onstatechange = recordSound;
        for (const type of ['pointerdown', 'keydown'])
            addEventListener(type, recordSound);
        document.addEventListener('visibilitychange', recordSound);
    }
    return recordContext;
}
// the sound as the page wants it, running unless paused: asked for again at each click, key and change (dj.js keepSound)
function recordSound()
{
    const running = recordContext.state == 'running';
    running == recordPaused && (recordPaused ? recordContext.suspend() : recordContext.resume()).catch(() => {});
}
function recordVolume(v)
{
    recordKept.volume = Math.max(0, Math.min(1, v));
    recordMaster && recordMaster.gain.setTargetAtTime(recordKept.volume**2, recordContext.currentTime, .02);
}

// the recordings an album's songs play, fetched when it is opened, so its first song has them
function recordWantPacks(album)
{
    const k = album.songs.findIndex(s => s.sounds != album.sounds), songs = [album.songs[0], album.songs[k]].filter(Boolean).map(s => recordSong(album, s));
    songs.forEach(s => musicWantPacks(s));
}
const recordPacksPending = song => song.instruments.flatMap(x => { const type = instrumentType(x.type), id = type && type.sampled && (x.pack || type.sampled); return id && !musicPackRegistry.has(id) && musicPackLoads.has(id) ? [musicPackLoads.get(id)] : []; });

// a song on its way: made in small steps; hold: while the one playing is still being made
function recordLoad(album, k)
{
    const context = recordAudio(), gain = context.createGain(), entry = { album, k, gain, music: null, ready: false, whole: false, failed: false, dropped: false };
    gain.connect(recordMaster);
    const fail = e => { console.warn(e), entry.failed = true; };
    const load = () =>
    {
        if (entry.dropped)
            return;
        try
        {
            entry.music = musicLoad(entry.song, { context, destination: gain, quick: true, ending: true, laid: { song: entry.song, layout: entry.layout }, hold: () => entry != recordEntry && !!recordEntry && !recordEntry.whole && !recordEntry.failed,
                onpreview: () => entry.ready = true, onready: () => (entry.ready = entry.whole = true, recordFails = 0), onerror: fail });
        }
        catch (e) { fail(e); }
    };
    try
    {
        const song = recordSong(album, album.songs[k]);
        entry.song = songValidate(songUnroll(songValidate(song))), entry.layout = songLayout(entry.song), entry.seconds = entry.layout.length/musicRate;
        musicWantPacks(entry.song);
        const pending = recordPacksPending(entry.song);
        pending.length ? Promise.race([Promise.allSettled(pending), new Promise(r => setTimeout(r, 1500))]).then(load) : load();
    }
    catch (e) { fail(e); }
    return entry;
}
function recordDrop(entry)
{
    if (!entry)
        return;
    entry.dropped = true;
    entry.music && entry.music.cancel();
    setTimeout(() => entry.gain.disconnect(), 60);
}

function recordPlay(album, k, fadeIn = false)
{
    const old = recordEntry;
    // (on to the next while this one rings out: only where songs run into each other)
    if (old && fadeIn)
    {
        const t = recordContext.currentTime;
        old.gain.gain.setValueAtTime(1, t), old.gain.gain.linearRampToValueAtTime(0, t + recordFadeTime + 1), old.stopAt = t + recordFadeTime + 1.1, recordLeaving.push(old);
    }
    else
        recordDrop(old), recordLeaving.splice(0).forEach(recordDrop);
    recordPaused = false;
    if (recordAhead && recordAhead.album.id == album.id && recordAhead.k == k && !recordAhead.failed)
        recordEntry = recordAhead;
    else
        recordDrop(recordAhead), recordEntry = null, recordEntry = recordLoad(album, k);
    recordAhead = null;
    const entry = recordEntry;
    entry.at = 0, entry.fade = fadeIn;
    recordSound();
    recordBegin(entry);
    recordSay('song');
}
// start it if its opening is made; recordTick asks again until it is
function recordBegin(entry, beat = 0)
{
    if (entry.begun || !entry.music || !entry.ready)
        return;
    entry.begun = true, entry.last = 0;
    if (entry.fade)
        entry.gain.gain.setValueAtTime(0, recordContext.currentTime), entry.gain.gain.linearRampToValueAtTime(1, recordContext.currentTime + 2);
    entry.music.play(beat);
    recordSay('state');
}
function recordStop()
{
    recordDrop(recordEntry), recordDrop(recordAhead), recordLeaving.splice(0).forEach(recordDrop);
    recordEntry = recordAhead = null, recordPaused = false;
    recordSay('song');
}
function recordPause()
{
    if (!recordEntry)
        return;
    recordPaused = !recordPaused;
    recordSound();
    recordSay('state');
}
const recordTime = () => { const e = recordEntry; return !e ? 0 : e.begun && e.music.ended ? e.seconds : e.begun && e.music.playing ? Math.min(e.music.time, e.seconds) : e.at || 0; };
// to a place in the song, in seconds; past what is made so far, it waits for it
function recordSeek(seconds)
{
    const e = recordEntry;
    if (!e || !e.begun)
        return;
    seconds = Math.max(0, Math.min(e.seconds - .5, seconds));
    e.music.play(seconds*musicRate/e.layout.beatSamples);
    e.last = seconds, e.at = seconds;
}
const recordStepTo = by =>
{
    const e = recordEntry, k = e && e.k + by;
    if (!e)
        return;
    if (by < 0 && (recordTime() > 3 || k < 0))
        return recordPaused && recordPause(), recordSeek(0);
    k < e.album.songs.length ? recordPlay(e.album, k) : recordStop();
};
const recordWaiting = () => { const e = recordEntry; return !!e && !recordPaused && (!e.begun || !e.whole && e.music.time > 0 && e.music.stalled > 0 && e.music.runsOutAt < recordContext.currentTime); };

let recordWasWaiting = false, recordSaved = 0;
function recordTick()
{
    const e = recordEntry;
    if (recordContext)
        for (let i = recordLeaving.length; i--;)
            recordContext.currentTime > recordLeaving[i].stopAt && recordDrop(recordLeaving.splice(i, 1)[0]);
    if (!e)
        return;
    if (recordWaiting() != recordWasWaiting)
        recordWasWaiting = !recordWasWaiting, recordSay('state');
    // (one that cannot be made: the next, but not for ever)
    if (e.failed && !e.ready)
        return ++recordFails > 2 || e.k + 1 >= e.album.songs.length ? (recordFails = 0, recordStop(), recordSay('failed', true)) : (recordSay('failed', false), recordPlay(e.album, e.k + 1));
    if (!e.begun)
        return recordBegin(e);
    // what has played since the last look: only as much as the clock has run (a jump is not listening)
    const time = recordTime(), clock = recordContext.currentTime, ran = clock - (e.clock ?? clock);
    e.clock = clock;
    if (time > e.last && time - e.last <= ran + .3)
    {
        if (recordPlayed(e.album, e.k, e.last, time, e.seconds))
            recordKeep(), recordSay('heard', e.album, e.k);
        else if (performance.now() - recordSaved > 5000)
            recordSaved = performance.now(), recordKeep();
    }
    e.last = time;
    if (recordPaused)
        return;
    const next = e.k + 1 < e.album.songs.length, joined = recordShapes[e.album.shape].joined;
    e.whole && next && !recordAhead && !recordLeaving.length && (recordAhead = recordLoad(e.album, e.k + 1));
    const failedAt = e.failed && e.music.runsOutAt; // (its opening played, the rest could not be made)
    if (joined && next && time > e.seconds - recordFadeTime && recordAhead && recordAhead.ready)
        return recordPlay(e.album, e.k + 1, true);
    if (e.music.ended || failedAt && clock > failedAt)
    {
        // (a song rings out into about a second and a half of silence: that is the breath)
        e.over ??= clock;
        clock - e.over >= Math.max(0, (next ? recordGap(e.album, e.k + 1) : 1) - 1.5) && (next ? recordPlay(e.album, e.k + 1) : recordStop());
    }
}
setInterval(recordTick, 200);
addEventListener('pagehide', () => (recordTick(), recordKeep()));
