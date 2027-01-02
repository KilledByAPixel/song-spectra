# Song Spectra

[![Song Spectra: a song on the timeline, with Randomize and the buttons that change one part of it](preview.png)](https://killedbyapixel.github.io/song-spectra/)

Infinite free music, made live in your browser. Pick a style, press Randomize until you like what you hear,
change anything you want, then export it. **Every song you make is yours**, free to use for
anything. Nothing to install, no account, no cost.

### [Make a song](https://killedbyapixel.github.io/song-spectra/) · [DJ mode](https://killedbyapixel.github.io/song-spectra/dj.html) · [Song Spectra Records](https://killedbyapixel.github.io/song-spectra/records.html)

## Make a song

- **Nine styles:** Synthwave, Techno, Drum and bass, Deep house, Chiptune, Lo-fi, Jazz-hop, Ambient
  and Piano.
- **Randomize** makes a whole new song. Keep pressing until one catches your ear.
- **Change one part and keep the rest:** the drums, bass, melody, chords, arrangement, tempo, key or sounds.
- **Rearrange it:** move, copy or delete sections on the timeline, and set where the song loops.
- **Shape the sound:** filter sweeps, pump, echo, swing, and a filter on every instrument.
- **Use your own sounds:** drop a recording or a MOD or XM module on any part. Nothing is uploaded.
- **Export** a WAV, an MP3, a MIDI file, or [ZzFXM](https://github.com/keithclark/ZzFXM) for a tiny
  game: the whole song, or only its loop.

## DJ mode

[![DJ mode: a song's notes scrolling by as glowing bars, over a spectrum](preview-dj.png)](https://killedbyapixel.github.io/song-spectra/dj.html)

Endless music: one new song after another in the styles you choose, with seven visuals that move
to the notes. Drag across the picture to play a filter over the music.

## Song Spectra Records

[![All 54 album covers of Song Spectra Records, each in its own style](docs/images/all-54-covers.jpg)](https://killedbyapixel.github.io/song-spectra/records.html)

A record collection by bands that don't exist: 54 albums by 45 made-up bands. The covers and the
songs are all made by code in your browser.

Hear every song of an album and the band sends you a new one, without end.

![The code that draws a cover, beside the cover it draws](docs/images/code-and-cover.jpg)

No image files and no image generator: each sleeve is drawn by a short piece of code like this one.

Any likeness to a real band is by accident: the names were looked up, and changed where one
turned up.

## Your songs are yours

Songs you generate belong to you. Use them in games, videos, streams or albums, commercially
or not, edited or as they are, with no fee and no credit required. The author waives any
rights in them under CC0, including in melodies and sounds that come from the built-in
libraries and sample packs. The details are in [OUTPUT.md](OUTPUT.md).

## Where AI was used, and where it wasn't

AI was used to make this tool. It wrote the code, and the built-in tunes, chords and patterns,
under Frank Force's direction.

AI is not used to make your songs. That is the difference from AI music services, where a
generative model produces the audio each time. Here, pressing Randomize runs ordinary code that
picks from the built-in material, arranges it and plays it. There is no model, no prompt and
nothing sent to an AI service. The sounds are synthesized or played from small public-domain
(CC0) sample packs.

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

## Credits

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
