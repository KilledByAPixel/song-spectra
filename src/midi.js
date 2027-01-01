'use strict';

///////////////////////////////////////////////////////////////////////////////
// midi.js - a song's notes as a standard MIDI file, for any music program
//
// A tool's file, not the player's: a game never needs it.
//
// The notes are songLayout's, as heard: their time (with swing and feel), pitch, length and how
// hard they are played. One track an instrument, all drums together on MIDI's drum channel, and
// a first track with the name, tempo, time signature, key and a marker at each section and at
// the loop's ends. No sounds, sweeps, echo or mix: only a program number a track (roughly the
// right instrument in a plain MIDI player), its volume and its side.
//
// TIME: midiTicks ticks a beat at one steady tempo, the song's own (a step is a whole number of
// samples, so 120 bpm may read as 119.99): beside the song's WAV the file stays with it to the end.
// Rubato and a slowing ending are in the notes' times, so they play as heard.
// A note struck again while it still sounds ends first: a MIDI key is either down or up.
//
// Called from: the bench's Export MIDI.
///////////////////////////////////////////////////////////////////////////////

const midiTicks = 480;

// each pitched voice's program (General MIDI, from 0)
const midiPrograms = { own: 0, piano: 0, mpiano: 0, keys: 4, fmpiano: 5, bell: 9, vibes: 11, marimba: 12, pluck: 24, dbass: 32, sbass: 38, reese: 38, sub: 39,
    strings: 48, brass: 62, chip: 80, slead: 81, fatlead: 81, fatbass: 39, growlbass: 38, acidbass: 38, rubberbass: 39, filterpluck: 81, warmpoly: 89, horns: 61, sax: 66, trumpet: 59, clarinet: 71, altosax: 65, flugelhorn: 56, cello: 42, fingerbass: 33, hollowbass: 39, softlead: 81, dubstab: 90, polybrass: 62, stringer: 50, spad: 89, drone: 95, kalimba: 108 };
// each drum's key on the standard drum map (a hat's when it is closed: midiDrumKey); 0: a noise, not a drum, left out
const midiDrums = { akick: 36, punchkick: 36, woodkick: 36, boomkick: 35, asnare: 38, punchsnare: 38, kitsnare: 38, woodsnare: 38, boomsnare: 40, clap: 39,
    ahat: 42, kithat: 42, ownhit: 37, tom: 45, woodtom: 41, cymbal: 49, suscymbal: 49, shaker: 70, tick: 76, crackle: 0, riser: 0, revswell: 0, downlifter: 0, impact: 0, airbed: 0 };
// a person's own sound says nothing of what it is: the part it plays does (kick, snare, hat, percussion; bass, tune, chords, arp, the tune's second voice, the pad)
const midiOwnDrums = [36, 38, 42, 37], midiOwnPrograms = { 4: 38, 5: 80, 6: 89, 7: 80, 8: 80, 9: 48, 10: 89 };
// (a hat that rings is an open one)
const midiDrumKey = (instrument, i) => instrument.type == 'ownhit' ? midiOwnDrums[i] || 37 : midiDrums[instrument.type] == 42 && instrument.knobs[0] > .3 ? 46 : midiDrums[instrument.type];

// song: from songValidate (songUnroll too). options: silence, the instruments left out;
// names, a track's name by its instrument; loop: only the loop, from its start (layout.js songLoopOnly)
// returns the file's bytes, a Uint8Array
function midiBytes(song, { silence = [], names = [], loop = false } = {})
{
    const layout = loop ? songLoopOnly(song).layout : songLayout(song), top = loop ? layout.loopStart : 0, clamp = (v, min, max) => Math.min(max, Math.max(min, Math.round(v))),
        tick = samples => Math.max(0, Math.round((samples - top)/layout.beatSamples*midiTicks)), end = tick(layout.length),
        utf8 = text => [...new TextEncoder().encode(text)],
        // a number in groups of seven bits, all but the last marked
        size = n => n < 128 ? [n] : [...size(Math.floor(n/128)).map(b => b | 128), n%128],
        meta = (type, bytes) => [255, type, ...size(bytes.length), ...bytes],
        capital = text => text.charAt(0).toUpperCase() + text.slice(1);

    // a track from its events [tick, order, bytes]: at one tick what ends goes before what begins
    const track = events =>
    {
        const out = [];
        let last = 0;
        for (const [at, , bytes] of events.sort((a, b) => a[0] - b[0] || a[1] - b[1]))
            out.push(...size(at - last), ...bytes), last = at;
        out.push(...size(Math.max(0, end - last)), ...meta(47, []));
        return [...utf8('MTrk'), ...[24, 16, 8, 0].map(s => out.length >> s & 255), ...out];
    };

    // notes [from, to, key, velocity] as events on a channel: one key once at a time
    const keys = (notes, channel) =>
    {
        const events = [], open = {};
        for (const n of notes.sort((a, b) => a[0] - b[0] || a[2] - b[2]))
        {
            const [from, to, key, velocity] = n, before = open[key];
            // (struck twice at one moment: one note, the longer and the harder of the two)
            if (before && before[0] == from)
                before[1] = Math.max(before[1], to), before[3] = Math.max(before[3], velocity);
            else
                before && before[1] > from && (before[1] = from), events.push(open[key] = [from, to, key, velocity]);
        }
        return events.flatMap(([from, to, key, velocity]) => [[from, 4, [144 + channel, key, velocity]], [to, 0, [128 + channel, key, 0]]]);
    };

    // the first track: the song itself
    const tonic = ((song.key + 9)%12 + 12)%12, minor = !song.scale.includes(4) && song.scale.includes(3),
        // sharps (over 0) or flats (under 0) of the key's major, or of its minor's relative major
        sharps = ((tonic + (minor ? 3 : 0))*7 + 5)%12 - 5,
        micros = Math.round(layout.beatSamples/musicRate*1e6),
        head = [
            [0, 0, meta(3, utf8(song.name || 'Song'))],
            [0, 1, meta(1, utf8('Made with Song Spectra'))],
            [0, 2, meta(81, [micros >> 16 & 255, micros >> 8 & 255, micros & 255])],
            [0, 3, meta(88, [song.beatsPerBar, 2, 24, 8])],
            [0, 4, meta(89, [sharps & 255, minor ? 1 : 0])],
            ...layout.sections.filter(s => s.start >= top).map(s => [tick(s.start), 5, meta(6, utf8(capital(song.sections[s.section].name || 'section')))]),
            [tick(layout.loopStart), 6, meta(6, utf8('Loop start'))],
            [tick(layout.loopEnd), 4.5, meta(6, utf8('Loop end'))]];
    const tracks = [track(head)], left = new Set(silence), drums = [],
        // (the drums share a channel, so a drum's volume, beside the loudest one's, goes into how hard it is hit)
        kit = Math.max(1e-6, ...song.instruments.filter(x => instrumentInfo(x).drum).map(x => x.vol)); // (muted or not: a mute changes no other drum)

    song.instruments.forEach((instrument, i) =>
    {
        const drum = instrumentInfo(instrument).drum, notes = left.has(i) || !instrument.vol ? [] : layout.notes.filter(n => n.inst == i);
        if (!notes.length || drum && !midiDrumKey(instrument, i))
            return;
        const list = notes.map(n =>
        {
            const from = tick(n.time);
            return [from, drum ? from + midiTicks/8 : Math.max(from + 1, tick(n.time + n.length)), drum ? midiDrumKey(instrument, i) : clamp(n.pitch + 57, 0, 127), clamp(n.vel*(n.gain ?? 1)*(drum ? Math.sqrt(instrument.vol/kit) : 1)*127, 1, 127)];
        });
        if (drum)
            return drums.push(...list);
        // (channel 10 is the drums'; past fifteen pitched parts, channels are shared)
        const k = (tracks.length - 1)%15, channel = k < 9 ? k : k + 1;
        tracks.push(track([
            [0, 0, meta(3, utf8(capital(names[i] || instrument.type)))],
            [0, 1, [192 + channel, (instrument.type == 'own' ? midiOwnPrograms[i] : midiPrograms[instrument.type]) || 0]],
            [0, 2, [176 + channel, 7, clamp(100*Math.sqrt(instrument.vol), 0, 127)]],
            [0, 2, [176 + channel, 10, clamp(64 + 63*instrument.pan, 0, 127)]],
            ...(layout.pedals[instrument.pedalGroup] || []).flatMap(([a, b]) => tick(b) > tick(a) ? [[tick(a), 3, [176 + channel, 64, 127]], [tick(b), 2.5, [176 + channel, 64, 0]]] : []),
            ...keys(list, channel)]));
    });
    drums.length && tracks.push(track([[0, 0, meta(3, utf8('Drums'))], ...keys(drums, 9)]));

    return Uint8Array.from([...utf8('MThd'), 0, 0, 0, 6, 0, 1, tracks.length >> 8, tracks.length & 255, midiTicks >> 8, midiTicks & 255, ...tracks.flat()]);
}
