'use strict';

///////////////////////////////////////////////////////////////////////////////
// playback.js - a baked song playing through Web Audio
//
// musicLoad starts baking a song and returns at once with the object a game holds: play,
// stop, volume, where the music is now, and (once baked) the notes and samples it was
// made from. The bake runs a few milliseconds at a time so it never holds up a frame:
// on its own by default, or from the game's loop with options.manual. One looping buffer
// source plays the whole song; after the end it returns to the song's loop point.
//
// QUICK START (options.quick): a whole bake takes seconds. Quick, the song's opening is
// baked first (a preview, bake.js) and a play starts on that within a fraction of a
// second while the rest bakes; then the whole song takes over at the same place,
// crossfaded over a moment. The two are the same sound in step to the sample, so the
// crossfade only glides the preview's loudness (it measured its own) to the song's. A
// play from past the preview's end waits for the whole song.
// (overnight 10: on a busy machine the whole bake can outlast the preview. Then the preview
// fades out at its last bar line, and the whole song resumes FROM THAT BAR when it is ready:
// a pause, never a jump past what was not heard. The user heard a song "just stop right in the
// middle of the verse". The preview is sized with a margin, from the rate this machine baked the
// last preview at.)
//
// A WINDOW (options.window, with quick and ending; overnight 11, the bench's mute and solo): the preview is not
// the song's opening but a few seconds from quickBeat on (bake.js A WINDOW: the whole bake's samples there, its
// tracks from the instrument cache), so a change that keeps the place is heard at once wherever the song is: a
// short window with a short warm-up first (musicWindowFirst), then, if the whole bake will take longer than
// that lasts, a longer and closer one from a second before the first one's end (as the longer preview above;
// the two meet in a crossfade there, a little ahead if it comes early), then the whole song. A window that runs
// out holds at its end (a few seconds hold no bar line to wait for). A play from before the window waits for the
// whole song. music.previewFrom: where the preview starts (0 but for a window).

// A stop fades out over 15 ms: a cut to silence clicks.
//
// FROM ANOTHER LOAD (music.play(beat, other); overnight 11's review): other, a load of the same song playing on the
// same context (the bench's mute, the song before it), hands over to this one where it is, as the preview does to the
// song: a moment ahead (musicLead), so the two are in step to the sample, and crossfaded over musicFollowFade, the
// one falling as the other rises, so they never add up past full level. (The bench stopped the old one, a 15 ms
// fade, and started the new one at full level at a time already past: for those 15 ms the two near-identical mixes
// sounded together, up to twice the level, and the new one ran late.) If this one cannot play there yet, other
// stops and this one starts when it can, as from a play.
//
// The audio context is the player's own, made on the first play, or the game's
// (options.context), so music and sound effects can share one. Browsers keep a context
// suspended until the page has had a click or a key: a play before that waits for the
// first one and starts then.
//
// The only file of the player that needs a browser; the rest runs anywhere.
//
// Called from: games and the tool's pages.
///////////////////////////////////////////////////////////////////////////////

let musicContext;         // the player's own audio context, shared by every song
let musicBakeRate = 60;   // milliseconds a whole bake has taken a second of song, lately
const musicWindowFirst = { seconds: 2.5, warm: 1 }; // the first window (A WINDOW): its length and warm-up, in seconds
const musicLead = .05, musicFollowFade = .1; // (FROM ANOTHER LOAD: how far ahead it is scheduled, and its crossfade, in seconds)

// fetch a sample pack (a .mgpk file, from this page's own server: never a URL a song names)
// and register it. Resolves to its entry; rejects on a failed fetch, a bad pack or a timeout,
// and a pack that arrives after its timeout is not registered. Songs already loading are never
// changed by it (musicLoad's VOICES). options: timeout (ms, default 15000), signal (an
// AbortSignal to give up early).
function musicLoadPack(url, options = {})
{
    const controller = typeof AbortController == 'function' ? new AbortController : null;
    let timedOut = false, timer;
    options.signal && options.signal.addEventListener('abort', () => controller && controller.abort(), { once: true });
    const timeout = new Promise((_, reject) => timer = setTimeout(() =>
    {
        timedOut = true;
        controller && controller.abort();
        reject(new Error('pack: timed out: ' + url));
    }, options.timeout || 15000));
    const load = fetch(url, controller ? { signal: controller.signal } : {})
        .then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error('pack: ' + r.status + ' ' + url)))
        .then(bytes =>
        {
            if (timedOut || options.signal && options.signal.aborted)
                throw new Error('pack: arrived too late: ' + url);
            return musicRegisterPack(new Uint8Array(bytes));
        });
    return Promise.race([load, timeout]).finally(() => clearTimeout(timer));
}

// OVERNIGHT 4: the packs a song's sampled instruments play from, fetched the first time a
// song needs one (from base, this page's own folder of packs; the file is the pack's id, but
// for the piano's). Returns the promises of the loads it started (one per pack, ever: a pack
// already registered or loading is not fetched again). The song bakes on each pack's DSP
// fallback until the pack is registered; a caller rebakes then if it wants the samples.
const musicPackFiles = { upright: 'piano-upright' }, musicPackLoads = new Map;
function musicWantPacks(song, base = 'packs/')
{
    const started = [];
    for (const instrument of song && Array.isArray(song.instruments) ? song.instruments : [])
    {
        // (overnight 12: the voice the bake plays, songValidate's: a retired type its stand-in, the glock the vibes)
        const name = instrument && typeof instrument.type == 'string' && instrument.type.slice(0, 16) || 'none';
        const type = instrumentType(songVoiceFor(name)), id = type && type.sampled && (instrument.pack || type.sampled);
        if (!id || !musicApprovedPacks.includes(id) || musicPackRegistry.has(id) || musicPackLoads.has(id))
            continue;
        const load = musicLoadPack(base + (musicPackFiles[id] || id) + '.mgpk');
        load.catch(e => (musicPackLoads.delete(id), console.warn(e.message))); // (a failed load may be tried again later)
        musicPackLoads.set(id, load);
        started.push(load);
    }
    return started;
}

// song: a song object (from a song file's JSON)
// options:
//   context  an AudioContext to play through, instead of the player's own
//   destination  an audio node of that context to play into (a game's music bus, a
//            tool's analyser), instead of the speakers
//   mono     bake one channel (quicker; some platforms want it)
//   manual   do not bake on its own: the game calls music.bakeStep(ms) every frame
//   quick    bake the opening first and play that while the rest bakes (above)
//   quickBeat  with quick: a beat the preview must reach well past (where a play will start)
//   window   with quick and ending: the preview is a window from quickBeat (A WINDOW above); a number: its first piece so many seconds long (a change that
//            touches every track takes longer to go on from there)
//   silence  instruments left out of what is heard (bake.js SILENCE)
//   keepMix  keep the whole bake's mix before the master (music.mix, music.silence: bake.js KEEPMIX)
//   mix      a window's: an earlier load of this song (its mix and silence) to work from (bake.js A WINDOW FROM A MIX)
//   laid     {song, layout}: the song as songValidate and songLayout made it, if the caller has them (no need to again)
//   stems    a Map to keep each instrument's finished track in between bakes (bake.js, the
//            instrument cache, overnight 4): a change to one instrument renders only that one
//   renders  a Map to keep note renders in between bakes (bake.js), so a song changed a
//            little bakes quicker after the one before
//   hold     asked before each slice of the bake: true puts it off a moment (several songs baking, one before another: dj.js)
//   onpreview  called once, quick, when the preview is baked and can play
//   onready  called once, when the bake is done
//   onerror  called once if the bake fails part way (music.error holds why; nothing plays)
//   ending   play the song once through and ring out (bake.js AN ENDING), never round the
//            loop: music.ended says when it has finished (a page plays songUnroll's song so)
// Throws what songValidate throws when there is no song to play.
// THE VOICES (Pass 3): the sample packs registered when musicLoad is called are what this
// song renders with, its preview and its whole bake alike; a pack that arrives later is
// heard from the next musicLoad. music.voiceModes says, per instrument, what it renders with
// ('legacy', 'dsp' or 'sampled:<pack>...'), so a tool can show it.
function musicLoad(input, options = {})
{
    // the preview runs past quickBeat by as long as the whole bake should take (at the
    // rate bakes have gone lately), and a margin
    const validated = options.laid ? options.laid.song : songValidate(input), plan = options.laid ? options.laid.layout : songLayout(validated), seconds = plan.length/musicRate, loopSeconds = plan.loopStart/musicRate,
        ending = !!options.ending,
        // (a window: from the beat, if there is room for one before the end)
        windowFrom = Math.max(0, (options.quickBeat || 0)*plan.beatSamples/musicRate),
        windowed = !!options.quick && !!options.window && ending && windowFrom < seconds - 2,
        quickSeconds = windowed ? Math.min(seconds, windowFrom + (+options.window > 1 ? +options.window : musicWindowFirst.seconds)) : options.quick && !options.window ? (options.quickBeat || 0)*plan.beatSamples/musicRate +
            Math.min(24, Math.max(6, 3 + 2*musicBakeRate*seconds/1e3)) : 0,
        quick = windowed || quickSeconds > 0 && quickSeconds < seconds,
        renderCtx = musicRenderContext(),
        bakeOptions = { mono: options.mono, renders: options.renders, stems: options.stems, renderCtx, ending, silence: options.silence, keepMix: options.keepMix,
            laid: { song: validated, layout: plan } },
        windowOf = (at, warm) => windowed ? { from: Math.round(at*musicRate), warm, mix: options.mix } : {};
    let steps = musicBakeSteps(input, quick ? { ...bakeOptions, until: quickSeconds*musicRate, ...windowOf(windowFrom, musicWindowFirst.warm) } : bakeOptions);
    steps.next(); // the first slice validates, so a bad song throws here and now

    let context, gain, whole, opening, preview, voices = [], volume = 1, wanted = 0, from = 0,
        startTime = 0, started = 0, cancelled = 0,
        round = null, // an ending's loop to go round (music.around): { from, to } in seconds
        around = null, // it, for a play that goes round it (one started past its end goes on to the song's end)
        held = null, // a preview that runs out first: { at: the song second it fades out at, time: the context time it does }
        resuming = null, // a hold being left: { at, time (as held's), until: the context time the song resumes, a moment ahead }
        stall = 0, // seconds this play has waited, held, for the song (music.stalled)
        longer = false; // a second, longer preview is baking (a slow machine)
    const bakeStarted = performance.now();
    let putOff = 0; // ms the bake waited its turn (options.hold): no part of how fast it goes

    const music =
    {
        ready: false,
        error: undefined,
        preview: 0, // quick: seconds from the top that can play before the song is ready
        previewFrom: 0, // (a window: where the preview starts)
        samples: undefined, song: undefined, layout: undefined, notes: undefined,
        voiceModes: validated.instruments.map(i => instrumentVoiceMode(i, renderCtx)),

        // bake for up to `ms` milliseconds; returns ready
        bakeStep(ms = 4)
        {
            for (const end = performance.now() + ms; !music.ready && !cancelled && !music.error && performance.now() < end;)
            {
                let s;
                try
                {
                    s = steps.next();
                }
                catch (e)
                {
                    // a bake that fails stops here, once: it is never stepped again
                    failed(e);
                    break;
                }
                if (s.done)
                    longer ? previewedLonger(s.value) : quick && !preview ? previewed(s.value) : finish(s.value);
            }
            return music.ready;
        },

        // play from a beat of the song (the top by default); a song already playing
        // restarts. Before the bake is done, it starts when it is, or quick, at once on
        // the preview if that reaches the beat. other: a load of this song playing on this
        // context, to take over from where it is (FROM ANOTHER LOAD; the beat is then its), so many beats further on (shift: its sections have moved)
        play(beat = 0, other = null, shift = 0)
        {
            music.stop();
            wanted = 1;
            from = beat;
            if (other && other.playing && audio() && context.state == 'running' && (music.ready || preview))
            {
                buffered();
                const at = context.currentTime + musicLead, offset = Math.max(0, other.timeAt(at) + shift*plan.beatSamples/musicRate);
                from = offset*musicRate/plan.beatSamples;
                if (music.ready || canPreview())
                    return other.stop(musicFollowFade, at), follow(at, offsetOf(from));
            }
            other && other.stop();
            (music.ready || canPreview()) && start();
        },

        // (fade: over how long, in seconds; at: from when, a time of the context, now by default)
        stop(fade = .015, at)
        {
            wanted = started = 0;
            held = resuming = around = null;
            waitForContext(false);
            fadeOut(fade, at ?? (context && context.currentTime));
        },

        // give up a bake still in progress (the song is not wanted any more); a baked
        // song is only stopped. playOn: what is sounding plays on, only the bake is given up (a
        // preview or a window plays to its end and holds there, for another load to take over:
        // the bench's next mute, overnight 11's review)
        cancel(playOn = false)
        {
            playOn || music.stop();
            cancelled = 1;
        },

        // (from a play until a stop, sounding or waiting on a gesture; an ending's, until it ends)
        get playing() { return !!started && !music.ended; },
        // (overnight 24) an ending's song goes round its loop as it plays, for a tool where the loop is being chosen: [from, to] in beats, or null, and it goes
        // on to its end. Heard at once, and it may be moved while it plays. What rings at the loop's end is cut there (a bake round the loop, a file of it by
        // itself, carries it over: layout.js songLoopOnly)
        get around() { return round && [round.from, round.to].map(s => s*musicRate/plan.beatSamples); },
        set around(beats)
        {
            const next = beats && beats[1] > beats[0] ? { from: beats[0]*plan.beatSamples/musicRate, to: Math.min(seconds, beats[1]*plan.beatSamples/musicRate) } : null;
            if (!ending || (next && next.from + ' ' + next.to) == (round && round.from + ' ' + round.to))
                return;
            round = next;
            // (a play goes on from where it is, on a voice that knows the loop. One on a preview too, which stops at the loop's end (holdAtEnd);
            // with a longer window about to take over, from where that starts. But one held already, silent, stays so until the song takes over)
            const at = started && Math.max(context.currentTime + musicLead, music.ready ? 0 : startTime + music.previewFrom + .01);
            if (started && held && at >= held.time)
                held.at = songTime(at), goRound(held.at);
            else if (started)
            {
                buffered();
                const offset = songTime(at);
                fadeOut(musicFollowFade, at), follow(at, offset);
            }
        },

        // an ending played to its last sample
        get ended() { return ending && !around && !!started && music.ready && context.currentTime - startTime >= music.samples[0].length/musicRate; },

        get volume() { return volume; },
        set volume(v)
        {
            volume = Math.min(4, Math.max(0, +v || 0));
            gain && (gain.gain.value = volume);
        },

        // when what is baked of this play runs out and it goes silent (a preview's last bar line, a time of the context), if the
        // rest is never baked (a page playing one song after another goes on to the next: dj.js); undefined with the whole song baked
        get runsOutAt() { return started && held ? held.time : undefined; },

        // where the music is, in seconds from the song's top and in beats; 0 when stopped
        get time() { return started ? songTime(context.currentTime) : 0; },
        // where the music will be at a time of the context (a moment ahead), in seconds; 0 when stopped
        timeAt(when) { return started ? songTime(when) : 0; },
        // seconds this play has waited in silence, held at a preview's bar line for the song to bake (a
        // player timing the song by the clock adds them: dj.js)
        // (a resume is scheduled a moment ahead: stall counts to that moment, and until it comes the part still
        // to wait is taken off, so the stall never runs ahead of the clock)
        get stalled()
        {
            const now = context && context.currentTime;
            return stall + (started && held && now > held.time ? now - held.time : 0) -
                (started && resuming && now < resuming.until ? resuming.until - Math.max(now, resuming.time) : 0);
        },
        get position() { return music.time*musicRate/plan.beatSamples; },
    };

    // the song's time at a time of the context: after the end, round the loop
    const songTime = at =>
    {
        // (held at a preview's bar line: the time holds there until the song takes over, and, that scheduled
        // a moment ahead, until the moment it does (resuming): the time never runs backwards)
        const r = resuming && at < resuming.until ? resuming : null,
            t = r ? Math.max(0, r.at - Math.max(0, r.time - at)) : held && at >= held.time ? held.at : Math.max(0, at - startTime);
        return ending ? wrapped(t) : t < seconds ? t : loopSeconds + (t - loopSeconds)%(seconds - loopSeconds);
    };
    // the loop a play goes round from a place on (seconds), and a place past its end, round it
    const goRound = at => around = round && at < round.to - .02 ? round : null;
    const wrapped = t => around && t >= around.to ? around.from + (t - around.from)%(around.to - around.from) : t;
    // where a play from a beat starts, in seconds, and whether the preview reaches it (an ending's whole song: up to its
    // ring-out's end, so a load taking over in the ring-out carries on there. Overnight 11's final review: it was the
    // song's end, the ring-out's start, and a mute clicked while it rang out played the ring-out again)
    const offsetOf = beat => Math.min(Math.max(0, beat*plan.beatSamples/musicRate || 0), (ending && music.ready ? music.samples[0].length/musicRate : seconds) - .001);
    const canPreview = () => !!preview && offsetOf(from) >= music.previewFrom && offsetOf(from) < music.preview - 1;

    const failed = e =>
    {
        music.error = e;
        options.onerror ? options.onerror(e) : console.warn(e); // (never lost without a word)
    };
    // what is baked taken up by the play there is; false if it cannot be (no memory for its sound): a failure too
    const takenUp = f =>
    {
        try
        {
            f();
            return true;
        }
        catch (e)
        {
            failed(e);
        }
        return false;
    };

    // the preview is baked: a play waiting starts on it, and the whole song bakes next; or, if
    // this machine is baking too slowly for the whole song to be ready before the preview runs
    // out, first a longer preview, sized from the rate the first was baked at so that it outlasts
    // the whole bake after it (each bake starts from the top: the cost of never going silent)
    const previewed = baked =>
    {
        preview = baked;
        music.previewFrom = windowed ? baked.from/musicRate : 0;
        music.preview = music.previewFrom + baked.samples[0].length/musicRate;
        const took = (performance.now() - bakeStarted - putOff)/1e3, rate = took/(music.preview - music.previewFrom); // (seconds of baking a second of song, now)
        // (a window's rate is no whole bake's: it reads every track from the cache, and is mostly warm-up. The
        // window plays on from where it starts as the clock goes, so it must last as long as the bakes after it
        // take, and a little)
        windowed || (musicBakeRate = (musicBakeRate + 1e3*rate)/2); // (for sizing the next song's preview)
        const bakeAll = 1.15*(windowed ? musicBakeRate/1e3 : rate)*seconds + 1,
            more = windowed ? Math.min(seconds, windowFrom + (took + bakeAll + 3)/(1 - Math.min(.85, 2*rate))) :
                rate < .85 ? (bakeAll + 3)/(1 - rate) : seconds;
        // (not manual: a game paces that bake by its frames, so the time it took says nothing of the machine; a
        // preview that runs out still holds at its last bar line)
        longer = !options.manual && (windowed ? more > music.preview + .5 : bakeAll > music.preview - 2 && more < seconds - 2);
        steps = musicBakeSteps(input, longer ? { ...bakeOptions, until: more*musicRate, ...windowOf(music.preview - 1) } : bakeOptions);
        options.onpreview && options.onpreview(music);
        takenUp(() => wanted && !started && canPreview() && start());
    };

    // the longer preview is baked: one playing takes it over where it is, and the whole song
    // bakes next
    const previewedLonger = baked =>
    {
        const was = music.preview;
        longer = false;
        preview = baked;
        opening = 0; // (its buffer is made anew)
        music.previewFrom = windowed ? baked.from/musicRate : 0;
        music.preview = music.previewFrom + baked.samples[0].length/musicRate;
        steps = musicBakeSteps(input, bakeOptions);
        takenUp(() => started ? handOver(was) : wanted && canPreview() && start());
    };

    // the whole song is baked: one playing on the preview hands over to it where it is
    const finish = baked =>
    {
        Object.assign(music, baked, { notes: baked.layout.notes, ready: true });
        musicBakeRate = (musicBakeRate + (performance.now() - bakeStarted - putOff)/seconds)/2;
        if (!takenUp(() => started ? handOver() : wanted && start()))
            return;
        preview = opening = 0; // (let go)
        options.onready && options.onready(music);
    };

    // an AudioBuffer of the song or the preview, made once
    const bufferOf = samples =>
    {
        const buffer = context.createBuffer(samples.length, samples[0].length, musicRate);
        samples.forEach((s, c) => buffer.getChannelData(c).set(s));
        return buffer;
    };

    // the buffer the next voice plays: made before a time is read to start it at (a whole song's takes a while to
    // fill, a tenth of a second or more on a loaded machine: started after it, the start time had passed, and the one
    // it took over from had already faded out at it, a moment's silence)
    // (a song going round a loop: a buffer of its own for that loop, the moment before the loop's end faded into the one before its start, so that what comes
    // round is in step with what it goes on to. Never the buffer being played: a browser may have taken a copy of it)
    const buffered = () =>
    {
        if (!music.ready)
            return opening ||= bufferOf(preview.samples);
        if (whole && seam == round)
            return whole;
        whole = bufferOf(music.samples), seam = round;
        if (round)
            for (let c = 0, n = Math.round(.012*musicRate), from = Math.round(round.from*musicRate), to = Math.round(round.to*musicRate); c < whole.numberOfChannels; ++c)
                for (let i = 0, d = whole.getChannelData(c); i < n; ++i)
                    d[to - n + i] = d[to - n + i]*(1 - (i + 1)/n) + (d[from - n + i] || 0)*(i + 1)/n;
        return whole;
    };
    let seam = null; // (the loop the whole song's buffer was made for)

    // a buffer playing from an offset, through a gain of its own for fading; the whole
    // song loops, the preview plays once
    const voice = (when, offset, level) =>
    {
        const source = context.createBufferSource(), fader = context.createGain();
        goRound(offset);
        if (music.ready)
        {
            source.buffer = buffered();
            source.loop = !ending || !!around;
            source.loopStart = around ? around.from : loopSeconds;
            source.loopEnd = around ? around.to : seconds;
        }
        else
        {
            source.buffer = buffered();
            offset -= music.previewFrom; // (a window's buffer starts where it does)
        }
        fader.gain.value = level;
        source.connect(fader);
        fader.connect(gain);
        source.start(when, offset);
        const v = { source, fader, level, ramps: [] };
        source.onended = () => voices = voices.filter(x => x != v);
        voices.push(v);
        return v;
    };
    // a voice's fader goes from one level (at t0) to another (at t1) in a straight line; kept, so the level it has at
    // any time is known without asking Web Audio (which reports only the level now)
    const ramp = (v, from, t0, to, t1) =>
    {
        v.fader.gain.setValueAtTime(from, t0);
        v.fader.gain.linearRampToValueAtTime(to, t1);
        v.ramps.push([from, t0, to, t1]);
    };
    const levelAt = (v, t) =>
    {
        let level = v.level;
        for (const [from, t0, to, t1] of [...v.ramps].sort((a, b) => a[1] - b[1]))
            t >= t1 ? level = to : t >= t0 && (level = from + (to - from)*(t - t0)/(t1 - t0));
        return level;
    };
    // (from the level it has then: a fade in or out under way at that moment goes on to it as it was, then falls from
    // there. Overnight 11's review: the level now was set at that time, a jump if a fade was under way then; and
    // cancelAndHoldAtTime, in Chrome, held nothing at a time ahead past the last ramp, so the fade out began at that
    // ramp's end, seconds early)
    const fadeOut = (time, at = context && context.currentTime) =>
    {
        for (const v of voices.splice(0))
        {
            const level = levelAt(v, at);
            v.fader.gain.cancelScheduledValues(at);
            // (a ramp under way then, cut there: it runs on to that level; else the level is set there)
            v.ramps.some(r => r[1] < at && at < r[3]) ? v.fader.gain.linearRampToValueAtTime(level, at) : v.fader.gain.setValueAtTime(level, at);
            v.fader.gain.linearRampToValueAtTime(0, at + time);
            v.ramps = [...v.ramps.filter(r => r[3] <= at), [level, at, 0, at + time]];
            v.source.stop(at + time);
        }
    };

    // start a play, on the song or the preview, if one is wanted and can, none is
    // sounding and the context is running
    const begin = () =>
    {
        context.state == 'running' && waitForContext(false);
        if (!wanted || started || context.state != 'running' || !music.ready && !canPreview())
            return;
        buffered();
        const offset = offsetOf(from), at = context.currentTime;
        started = 1, stall = 0, resuming = null;
        startTime = at - offset;
        const v = voice(at, offset, 1);
        music.ready || holdAtEnd(v, at, offset);
    };

    // a preview playing: if the whole song is not ready by then, it fades out at its last bar
    // line (handOver resumes the song from there)
    const holdAtEnd = (v, when, offset) =>
    {
        const bar = plan.stepSamples*plan.barSteps/musicRate, end = music.preview - .3;
        let at = windowed ? end : Math.floor(end/bar)*bar;
        at <= offset + .5 && (at = end); // (no bar line left in the preview: its end)
        // (or at the end of the loop it goes round, if that comes first: the preview may not hold the loop's start, and the time goes back there. The
        // sound went on past it while the playhead went round)
        around && (at = Math.min(at, around.to));
        const time = when + at - offset;
        held = { at, time };
        ramp(v, 1, Math.max(when, time - .04), 0, time);
    };

    // a voice taking over fades in (over before a hold close by fades it out, or it would come back up after)
    const fadeIn = (v, at, time) => ramp(v, 0, at, 1, held ? Math.max(at, Math.min(at + time, held.time - .04)) : at + time);

    // the whole song (or a longer preview) takes over from the preview where it is: scheduled a
    // moment ahead, so the two are in step to the sample, and crossfaded (was: the length of the
    // preview playing)
    const handOver = (was = music.preview) =>
    {
        // (a moment ahead; a window that starts later than that, where it starts, if the one playing is not held by then)
        buffered();
        let at = context.currentTime + .05;
        music.ready || held && at >= held.time || (at = Math.max(at, startTime + music.previewFrom + .01));
        // the preview ran out and faded at a bar line: the song picks up from that bar (or from its loop's start, if it ran out at
        // the loop's end: from a longer preview only if that reaches there, else it stays held for the whole song)
        if (held && at >= held.time)
        {
            const from = wrapped(held.at);
            if (!music.ready && (from < music.previewFrom || from > music.preview - .5))
                return;
            stall += at - held.time; // (counted to the resume moment: music.stalled takes off what is still to come)
            resuming = { at: from, time: held.time, until: at };
            fadeOut(.015, at);
            startTime = at - from;
            const v = voice(at, from, 1);
            held = null;
            music.ready || holdAtEnd(v, at, from);
            return;
        }
        held = null;
        const fade = .3, running = at - startTime < was - fade;
        fadeOut(running ? fade : .015, at);
        const offset = songTime(at), v = voice(at, offset, running ? 0 : 1);
        music.ready || holdAtEnd(v, at, offset);
        running && fadeIn(v, at, fade);
    };

    // a play taking over from another load at a time of the context (at), from a place (offset, seconds), fading in
    // as that one fades out (FROM ANOTHER LOAD)
    const follow = (at, offset) =>
    {
        started = 1, stall = 0;
        startTime = at - offset;
        const v = voice(at, offset, 0);
        music.ready || holdAtEnd(v, at, offset);
        fadeIn(v, at, musicFollowFade);
    };

    const unlock = () => context.resume().then(begin, () => {}); // (a refused resume waits for the next gesture)

    // a play on a context not running yet waits for a gesture, or for whatever else sets it running; and lets go of the
    // page's clicks and keys as soon as it runs, or the play is stopped (left behind, they answered a key long after:
    // the one that paused the page's context set it running again)
    let waiting = false;
    const waitForContext = on =>
    {
        if (on == waiting)
            return;
        waiting = on;
        for (const e of ['pointerdown', 'keydown'])
            on ? addEventListener(e, unlock) : removeEventListener(e, unlock);
        on ? context.addEventListener('statechange', begin) : context.removeEventListener('statechange', begin);
    };

    // the audio objects, made once (true)
    const audio = () =>
    {
        if (!gain)
        {
            context = options.context || (musicContext ||= new AudioContext);
            gain = context.createGain(); // createGain is more widely supported than the GainNode constructor
            gain.gain.value = volume;
            gain.connect(options.destination || context.destination);
        }
        return true;
    };

    // the first start makes the audio objects; a suspended context waits for a gesture
    const start = () =>
    {
        audio();
        if (context.state == 'running')
            begin();
        else
        {
            waitForContext(true);
            unlock();
        }
    };

    // bake on our own: a slice at a time, handing the thread back between slices (a
    // MessageChannel message is not throttled the way a zero-delay setTimeout is)
    if (!options.manual)
    {
        const channel = typeof MessageChannel == 'function' && new MessageChannel,
            next = () => channel ? channel.port2.postMessage(0) : setTimeout(run, 0),
            // (a window in longer slices, the first longest: heard sooner, while the page draws a few frames late)
            wait = (from = performance.now()) => setTimeout(() => (putOff += performance.now() - from, run()), 20),
            run = () => !cancelled && options.hold && options.hold() ? wait() : music.bakeStep(windowed && !preview ? 100 : windowed && longer ? 25 : 8) || cancelled || music.error ? channel && channel.port1.close() : next();
        channel && (channel.port1.onmessage = run);
        next();
    }

    return music;
}
