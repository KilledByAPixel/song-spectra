# Song Spectra

A free, open-source music generator: pick a style, generate a song, tweak it, export it.
**Every song you make is yours**, free to use for anything (see below).

**[Make a song in your browser](https://killedbyapixel.github.io/song-spectra/)**, or let
**[DJ mode](https://killedbyapixel.github.io/song-spectra/dj.html)** play one after another, or browse
**[Song Spectra Records](https://killedbyapixel.github.io/song-spectra/records.html)**, albums by bands that don't exist.
Nothing to install.

- Pick a style, press Randomize until you like it, tweak if you want.
- Move, copy or delete its sections on the timeline, and set where it loops.
- Export it as a WAV or an MP3, as a MIDI file to use the notes in another music program, or as
  [ZzFXM](https://github.com/keithclark/ZzFXM), one or two kilobytes zipped, for a tiny game.
- No AI runs when you make a song. Plain code puts each one together in your browser, and the
  sounds are synthesized or played from small public-domain (CC0) sample packs.

Nine styles: Synthwave, Techno, Drum and bass, Deep house, Chiptune, Lo-fi, Jazz-hop, Ambient
and Piano. Each song combines a tune, chords, drums, sounds and a song shape from its style's
library into a full arrangement that builds, with a mix.

## Where AI was used, and where it wasn't

AI was used to make this tool. It wrote the code, and the built-in tunes, chords and patterns,
under Frank Force's direction.

AI is not used to make your songs. That is the difference from AI music services, where a
generative model produces the audio each time. Here, pressing Randomize runs ordinary code that
picks from the built-in material, arranges it and plays it. There is no model, no prompt and
nothing sent to an AI service.

## Your songs are yours

Songs you generate belong to you. Use them in games, videos, streams or albums, commercially
or not, edited or as they are, with no fee and no credit required. The author waives any
rights in them under CC0, including in melodies and sounds that come from the built-in
libraries and sample packs. The details are in [OUTPUT.md](OUTPUT.md).

## Use it

Serve this folder with any static server and open `index.html` (the bench):

    npx serve .                  # or: python -m http.server

Opening `index.html` straight from disk works too, but browsers don't let a page load the sample
packs that way, so every sound is synthesized.

- **The bench** (`index.html`): pick a style, Randomize, then reroll a part, rearrange, change
  the tempo, key or sounds; ▶ Audition plays one sound alone. Filter sweeps sets how far the
  filters open and close through a song, New filters draws other ones, Pump makes the
  band swell back after each kick (some House, Techno and Synthwave songs do it by themselves), Space sets the
  echo and room, Swing how late the off steps come, and each instrument has a filter of its own. Click a track's
  name in the pattern grid to mute it; shift-click to solo it (shift-click again brings everything back).
- **Arranging**: drag a section on the timeline to move it, or click it and use the buttons or
  the keyboard (Shift and the arrows move it, Ctrl+D copies, Delete deletes). Drag the ends of the
  bar above it, or use Loop from here and Loop to here, to set where the song loops.
- **Your own sounds**: any part can play a sound of yours instead. Press Use my own sound on its
  card, or drop a file there: a recording (WAV, MP3, OGG), or a MOD or XM module, whose sounds are
  listed for you to pick from. It is tuned by the note heard in it. The file stays in your browser
  tab; nothing is uploaded.
- **Export**: a WAV, an MP3 or a MIDI file, the whole song or only its loop (which repeats without a gap
  as a WAV; an MP3 is a tenth of the size, but has a moment of silence at each end).
  Export ZzFXM remakes the song as a small JavaScript array with ZzFX sounds close to these ones, for
  games where every byte counts, such as JS13K entries. It sounds simpler than the song, so
  there is a preview. "small" keeps only the drums, bass, tune and two notes of each chord.
- **DJ mode** (`dj.html`): endless music, one new song after another in the styles you light,
  with seven visuals (notes, a tunnel, a radial spectrum, particles, a landscape, an aurora and a
  kaleidoscope). Space pauses, N skips,
  V changes the visual, H hides everything for a clean screen recording, F goes full screen. Drag
  across the picture to play a filter over the music: left closes the highs, right takes the bass
  out, up and down sets how much it rings.

- **Song Spectra Records** (`records.html`): a record collection by 45 made-up bands, six albums in each style, with
  covers drawn by code. It is the same collection for everyone. Hear every song of an album through and the band's
  next one arrives, and so on without end. On the shelves a heart marks your favorites and a star the albums you have
  heard all of; both are kept in your browser.
  If a later version of the generator
  changes how songs are made, an album keeps its band, cover and titles, but its songs may change. Any likeness to a real
  band is by accident: the names were looked up, and changed where one turned up.

## Someday: music in games

The songs are built to play live from their small song files, not from WAVs, so one day a game
could include the player and generate or play its music on the spot. That is not supported yet;
for now, export a WAV. `player.js` and `generator.js` are the early pieces of it.

## Files

| File | What |
|---|---|
| `src/player/` | The player: song format, instruments (synth.js voices, the sampled piano), effects, bake, playback |
| `src/generator/` | The generator: `studio.js` puts a song together from the layers in `library/studio-*.js`, one file a style; `styles.js` lists the nine styles; `generate.js` holds the verbs |
| `src/bench/`, `index.html` | The bench |
| `src/wav.js`, `src/mp3.js`, `src/midi.js`, `src/zzfxm.js` | The exports; `src/zzfxm-player.js` is ZzFX and ZzFXM themselves, for the preview |
| `lib/lame/` | The MP3 encoder, not ours: LAME (LGPL) compiled to WebAssembly, fetched when an MP3 is exported |
| `src/own.js`, `src/modules.js` | Your own sounds: tuning and looping them, and reading MOD and XM files |
| `player.js`, `generator.js` | Built from `src/` by `node build.js`; commit them after changing `src/` |
| `packs/` | The CC0 sample packs (piano, mallets, kit, bass) |
| `dj.html` | DJ mode |
| `src/records/`, `records.html` | Song Spectra Records: the bands, the songs of their albums (`collection.js`, made by `node tools/records/collection.js` after a change to the generator), the covers, and their fonts |
| `songs/` | A song file the tests load |
| `tests/`, `tools/` | The tests, and the measuring and render tools used to build and check the generator |
| `docs/SOURCES.md` | Where every sample pack comes from, and its licence |

## Develop

    node --test --test-concurrency=1 tests/*.test.js    # every test (about 45 minutes)
    node build.js        # rebuild player.js and generator.js

Node 22 or newer.

## Licence

Song Spectra is free software: copyright (C) 2026 Frank Force, licensed under the
[GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only). You may use, study,
change and share it. If you share it, or run a changed version as a website or service,
you must release your source under the same licence.

**Additional term (AGPL-3.0 section 7(b)): attribution.** Any copy or modified version
must keep the author attribution, "Song Spectra by Frank Force" (or the project's name at
the time, by Frank Force). It must appear in the source and in the user interface, where
the program shows its credits or legal notices.

The AGPL covers the program, not the songs it makes. Those are yours ([OUTPUT.md](OUTPUT.md)).
The sample packs are CC0 or public domain from their own authors ([docs/SOURCES.md](docs/SOURCES.md)).

**Sample credits** (not required by CC0, but thanks): the VSCO-2 Community Edition and the
VCSL by Versilian Studios (Sam Gossner), and the upright piano by Simon Dalzell (Ivy Audio).
Details per pack in [docs/SOURCES.md](docs/SOURCES.md).

**The fonts on the record covers** are free ones by their own authors, under the SIL Open Font License or Apache 2.0:
[src/records/fonts/LICENSES.txt](src/records/fonts/LICENSES.txt).

**Thanks to Dotan J. Nahum for [drip](https://github.com/jondot/dripsynth)**, an open-source synth whose sounds and
methods inspired twenty of the voices here: eight basses and leads, the synth plucks, stabs, brass and strings, and the
horns, saxes, clarinet and cello. drip isn't written in JavaScript, so its synthesis
was rewritten for the browser and changed along the way. It is under the MIT licence ([THIRD-PARTY.md](THIRD-PARTY.md)).

**The GitHub corner** on the main page is by Tim Holman ([github-corners](https://github.com/tholman/github-corners)), under the
MIT licence ([THIRD-PARTY.md](THIRD-PARTY.md)).

**ZzFXM** is by Keith Clark and Frank Force, and **ZzFX** by Frank Force, both under the MIT licence,
which is in `src/zzfxm-player.js`.

**MP3 export** uses [LAME](https://lame.sourceforge.io/), the MP3 encoder, under the GNU Library General Public License,
compiled to WebAssembly by [wasm-media-encoders](https://github.com/arseneyr/wasm-media-encoders) (MIT). Both are in
[lib/lame/](lib/lame/README.txt) with their licences, apart from Song Spectra's own code, and are fetched only when an MP3 is exported.
