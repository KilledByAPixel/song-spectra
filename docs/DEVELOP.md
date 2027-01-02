# Working on Song Spectra

For anyone who wants to run Song Spectra on their own computer or change its code. To just make music,
use [the site](https://killedbyapixel.github.io/song-spectra/).

## Run it

Serve this folder with any static server and open `index.html` (the bench):

    npx serve .                  # or: python -m http.server

Opening `index.html` straight from disk works too, but browsers don't let a page load the sample
packs that way, so every sound is synthesized.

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
| `docs/images/` | The pictures in the README |

## Tests and build

    node --test --test-concurrency=1 tests/*.test.js    # every test (about 45 minutes)
    node build.js        # rebuild player.js and generator.js

Node 22 or newer.

## Someday: music in games

The songs are built to play live from their small song files, not from WAVs, so one day a game
could include the player and generate or play its music on the spot. That is not supported yet;
for now, export a WAV. `player.js` and `generator.js` are the early pieces of it.
