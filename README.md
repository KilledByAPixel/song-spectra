# Song Spectra

A free, open-source music generator: pick a style, generate a song, tweak it, export it.
**Every song you make is yours**, free to use for anything (see below).

- Pick a style, press Randomize until you like it, tweak if you want.
- Export it as a WAV.
- No AI. The sounds are synthesized, or played from small public-domain (CC0) sample packs.

Nine styles: Synthwave, Techno, Drum and bass, Deep house, Chiptune, Lo-fi, Jazz-hop, Ambient
and Piano. Each song is composed from scratch: a theme that develops, harmony, an arrangement
that builds, and a mix.

## Your songs are yours

Songs you generate belong to you. Use them in games, videos, streams or albums, commercially
or not, edited or as they are, with no fee and no credit required. The author waives any
rights in them under CC0, including in melodies and sounds that come from the built-in
libraries and sample packs. The details are in [OUTPUT.md](OUTPUT.md).

## Use it

Serve this folder with any static server and open `index.html` (the bench):

    npx serve .                  # or: python -m http.server

- **The bench** (`index.html`): pick a style, Randomize, then reroll a part, rearrange, change
  the tempo, key or sounds; ▶ Audition plays one sound alone. Click a track's name in the
  pattern grid to mute it; shift-click to solo it (shift-click again brings everything back).
  Export a WAV.
- **DJ mode** (`dj.html`): endless music, one new song after another in the styles you light,
  with visuals (notes, a shader tunnel, a radial spectrum, particles). Space pauses, N skips,
  V changes the visual, H hides everything for a clean screen recording, F goes full screen.

## Someday: music in games

The songs are built to play live from their small song files, not from WAVs, so one day a game
could include the player and generate or play its music on the spot. That is not supported yet;
for now, export a WAV. `player.js` and `generator.js` are the early pieces of it.

## Files

| File | What |
|---|---|
| `src/player/` | The player: song format, instruments (synth.js voices, the sampled piano), effects, bake, playback |
| `src/generator/` | The styles and the generator's verbs |
| `src/bench/`, `index.html` | The bench |
| `player.js`, `generator.js` | Built from `src/` by `node build.js`; commit them after changing `src/` |
| `packs/` | The CC0 sample packs (piano, mallets, kit, bass) |
| `dj.html` | DJ mode |
| `songs/` | Song files the tests and `piano-test.html` load |
| `piano-bench.html`, `piano-test.html` | Developer tools for the piano voice |
| `tests/`, `tools/` | The tests, and the measuring and render tools used to build and check the generator |
| `docs/SOURCES.md` | Where every sample pack comes from, and its licence |

## Develop

    node --test --test-concurrency=1 tests/*.test.js    # every test (about 1.5 hours)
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
