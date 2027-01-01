'use strict';

///////////////////////////////////////////////////////////////////////////////
// play.js - Song Spectra Records: playing an album, one song after another
//
// recordPlay(album, k): plays song k and goes on to the end of the album. A song starts on its opening while the rest of it is made. Then the album's other
// songs are made one at a time, the next one first, and kept until another album plays (recordMade), so skipping about in it is instant: packed to 16 bits, some
// 20 MB a song (one being played is 80). On a phone, or with little memory, only the songs beside the one playing are.
// Between songs a breath, longer where the record is turned over; on an album whose songs run into each other (flow.js, a shape's joined) one fades into the next.
//
// recordReach(): how much of the song playing is there, as { ready, doing }, parts of 1: up to ready it can play now; doing goes on to 1 as the rest is made (by
// how long that should take: a song's rest comes all at once, not from left to right), or, with the listener waiting at a place further on, to that place.
//
// recordEntry: the song playing ({ album, k, seconds, ... }), or null; recordTime(): where it is, in seconds; recordWaiting(): whether it is still being made. recordOn(what, f): f is called when 'song' (another song, or none), 'state' (paused or
// not, waiting or not), 'heard' (album, k: a song has now been heard whole) or 'failed' happens.
///////////////////////////////////////////////////////////////////////////////

let recordContext, recordMaster, recordPaused = false, recordEntry = null, recordAhead = null, recordFails = 0;
const recordMade = new Map, recordUnmade = new Set; // the album's songs made so far: { samples, beatSamples, song, layout, seconds } by number; and those that failed
let recordMadeOf = null; // (that album's id)
const recordFew = navigator.deviceMemory < 4 || matchMedia('(pointer:coarse)').matches;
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

// a made song packed small, and played again: as much of musicLoad's song as is used here
const recordPack = samples => samples.map(s => { const d = new Int16Array(s.length); for (let i = 0; i < d.length; ++i) d[i] = Math.max(-1, Math.min(1, s[i]))*32767; return d; });
function recordMusic(made, context, destination)
{
    const { samples, layout } = made, length = samples[0].length/musicRate, buffer = context.createBuffer(samples.length, samples[0].length, musicRate);
    samples.forEach((s, c) => { const d = buffer.getChannelData(c); for (let i = 0; i < d.length; ++i) d[i] = s[i]/32767; });
    let voice = null, startTime = 0;
    const music =
    {
        ready: true, stalled: 0, runsOutAt: undefined,
        play(beat = 0)
        {
            music.stop();
            const at = context.currentTime + .02, offset = Math.max(0, Math.min(length - .01, beat*layout.beatSamples/musicRate)), source = context.createBufferSource(), fader = context.createGain();
            source.buffer = buffer, source.connect(fader), fader.connect(destination);
            // (from the top as it is; from a place inside, faded in, or it clicks)
            offset && (fader.gain.setValueAtTime(0, at), fader.gain.linearRampToValueAtTime(1, at + .01));
            source.start(at, offset), startTime = at - offset, voice = { source, fader };
        },
        stop()
        {
            if (!voice)
                return;
            const t = context.currentTime, { source, fader } = voice;
            fader.gain.cancelScheduledValues(t), fader.gain.setValueAtTime(1, t), fader.gain.linearRampToValueAtTime(0, t + .015), source.stop(t + .02);
            voice = null;
        },
        cancel() { music.stop(); },
        get playing() { return !!voice && !music.ended; },
        get ended() { return !!voice && context.currentTime - startTime >= length; },
        get time() { return voice ? Math.max(0, context.currentTime - startTime) : 0; },
    };
    return music;
}

// a song on its way: made in small steps; hold: while the one playing is still being made
function recordLoad(album, k)
{
    const context = recordAudio(), gain = context.createGain(), entry = { album, k, gain, music: null, ready: false, whole: false, failed: false, dropped: false, worked: 0, part: 0 };
    gain.connect(recordMaster);
    const fail = e => { console.warn(e), entry.failed = true; };
    const made = recordMadeOf == album.id && recordMade.get(k);
    if (made)
    {
        try { Object.assign(entry, { song: made.song, layout: made.layout, seconds: made.seconds, music: recordMusic(made, context, gain), ready: true, whole: true }), recordFails = 0; }
        catch (e) { fail(e); }
        return entry;
    }
    // (how long it has been worked on, in ms: the time between slices, but for those it waited its turn)
    let last = 0;
    const hold = () =>
    {
        const wait = entry != recordEntry && !!recordEntry && !recordEntry.whole && !recordEntry.failed, now = performance.now();
        last && (entry.worked += Math.min(now - last, 200));
        last = wait ? 0 : now;
        return wait;
    };
    const whole = () =>
    {
        entry.ready = entry.whole = true, recordFails = 0;
        if (entry.dropped || recordMadeOf != album.id)
            return;
        try { recordMade.set(k, { samples: recordPack(entry.music.samples), song: entry.song, layout: entry.layout, seconds: entry.seconds }); }
        catch (e) { console.warn(e), recordUnmade.add(k); } // (no memory to keep it)
    };
    const load = () =>
    {
        if (entry.dropped)
            return;
        try
        {
            entry.music = musicLoad(entry.song, { context, destination: gain, quick: true, ending: true, laid: { song: entry.song, layout: entry.layout }, hold,
                onpreview: () => (entry.ready = true, entry.opened ??= entry.worked), onready: whole, onerror: fail });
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

// the album's next song to make: the one after the one playing first, then on and round
function recordMakeNext()
{
    const e = recordEntry, n = e.album.songs.length;
    if (recordAhead && (recordAhead.whole || recordAhead.failed))
        recordAhead.failed && recordUnmade.add(recordAhead.k), recordDrop(recordAhead), recordAhead = null;
    if (recordFew)
        for (const k of recordMade.keys())
            Math.abs(k - e.k) > 1 && recordMade.delete(k);
    if (!recordAhead && e.whole && !recordLeaving.length)
        for (let i = 1; i < n; ++i)
        {
            const k = (e.k + i)%n;
            if (!recordMade.has(k) && !recordUnmade.has(k) && (!recordFew || k == e.k + 1))
                return recordAhead = recordLoad(e.album, k);
        }
}
// whether song k could start now
const recordThere = k => recordMade.has(k) || !!recordAhead && recordAhead.k == k && recordAhead.ready;
function recordReach()
{
    const e = recordEntry;
    if (!e || e.whole)
        return { ready: e ? 1 : 0, doing: e ? 1 : 0 };
    const ready = e.music && e.ready ? Math.min(1, (e.music.preview || 0)/e.seconds) : 0, part = Math.min(.97, (e.worked - (e.opened || 0))/(musicBakeRate*e.seconds || 1)), at = recordTime()/e.seconds;
    e.part = Math.max(e.part, e.ready ? part : 0);
    return { ready, doing: ready + ((at > ready ? at : 1) - ready)*e.part };
}

function recordPlay(album, k, fadeIn = false)
{
    const old = recordEntry;
    if (recordMadeOf != album.id)
        recordMade.clear(), recordUnmade.clear(), recordMadeOf = album.id;
    // (on to the next while this one rings out: only where songs run into each other)
    if (old && fadeIn)
    {
        const t = recordContext.currentTime;
        old.gain.gain.setValueAtTime(1, t), old.gain.gain.linearRampToValueAtTime(0, t + recordFadeTime + 1), old.stopAt = t + recordFadeTime + 1.1, recordLeaving.push(old);
    }
    else
        recordDrop(old), recordLeaving.splice(0).forEach(recordDrop);
    recordPaused = false;
    const ahead = recordAhead && recordAhead.album.id == album.id && !recordAhead.failed && recordAhead;
    if (ahead && ahead.k == k)
        recordEntry = ahead, recordAhead = null;
    else
    {
        // (the one being made goes on being made, if this one is there already)
        ahead && recordMade.has(k) || (recordDrop(recordAhead), recordAhead = null);
        recordEntry = null, recordEntry = recordLoad(album, k);
    }
    const entry = recordEntry;
    entry.at = 0, entry.fade = fadeIn;
    recordSound();
    recordBegin(entry);
    recordSay('song');
}
// start it if its opening is made and nothing is paused (a play asks for the sound itself); recordTick asks again until it is
function recordBegin(entry)
{
    if (entry.begun || recordPaused || !entry.music || !entry.ready)
        return;
    entry.begun = true, entry.last = entry.at || 0;
    if (entry.fade)
        entry.gain.gain.setValueAtTime(0, recordContext.currentTime), entry.gain.gain.linearRampToValueAtTime(1, recordContext.currentTime + 2);
    entry.music.play((entry.at || 0)*musicRate/entry.layout.beatSamples);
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
    recordBegin(recordEntry); // (moved while it was paused, it starts there)
    recordSay('state');
}
const recordTime = () => { const e = recordEntry; return !e ? 0 : e.begun && e.music.ended ? e.seconds : e.begun && e.music.playing ? Math.min(e.music.time, e.seconds) : e.at || 0; };
// to a place in the song, in seconds; past what is made so far, it waits for it
function recordSeek(seconds)
{
    const e = recordEntry;
    if (!e || !e.seconds)
        return;
    seconds = Math.max(0, Math.min(e.seconds - .5, seconds));
    e.last = e.at = seconds, e.over = undefined;
    if (e.begun && recordPaused)
        e.music.stop(), e.begun = e.fade = false;
    e.begun && e.music.play(seconds*musicRate/e.layout.beatSamples); // (else recordBegin starts there)
    recordSay('state');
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
const recordWaiting = () => { const e = recordEntry; return !!e && !recordPaused && !e.failed && (!e.begun || !e.whole && !e.music.playing && recordContext.state == 'running' || !e.whole && e.music.time > 0 && e.music.stalled > 0 && e.music.runsOutAt < recordContext.currentTime); };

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
    // (one that cannot be made, or not as far as the place waited for: the next, but not for ever)
    if (e.failed && (!e.ready || e.begun && !recordPaused && recordContext.state == 'running' && !e.music.playing))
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
    recordMakeNext();
    const failedAt = e.failed && e.music.runsOutAt; // (its opening played, the rest could not be made)
    if (joined && next && time > e.seconds - recordFadeTime && recordThere(e.k + 1))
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
// (another tab kept something: taken in, and what this one has beyond it kept again, if the two wrote at the same moment. A page brought back by the Back
// button heard of nothing while it was away)
addEventListener('storage', e => e.key == 'songSpectraRecords' && e.newValue && (recordTake(e.newValue), recordTake() && recordKeep()));
addEventListener('pageshow', e => e.persisted && recordTake() && recordKeep());
