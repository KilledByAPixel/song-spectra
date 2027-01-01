# Sources

Every third-party asset and piece of code that ships, and everything from outside that was read while making the
generator. The third-party code that ships is under the MIT licence, but for the MP3 encoder, LAME, which is under the LGPL and kept apart in `lib/lame/`; the samples, and the table measured from them, are
CC0; the fonts on the record covers are under the SIL Open Font License 1.1 or Apache 2.0. Data under other licences was
only studied, for statistics, and nothing of it ships. The tools that fetch and build the sample packs are in `tools/`; what they download
lands in `tools/.cache/` (git-ignored), and only the packs are committed.

Fields per entry: source URL, pinned commit/revision, exact path, stated licence text,
provenance, source SHA-256, transform script, output SHA-256, use.

## Software

| Component | Licence | Notes |
|---|---|---|
| ZzFX 1.4.1 (the sound function) | MIT, Copyright (c) 2019 Frank Force | https://github.com/KilledByAPixel/ZzFX, in `src/zzfxm-player.js` with its licence text: it plays the page's preview of a ZzFXM export |
| ZzFXM (the song player) | MIT, Copyright (c) 2020 Keith Clark; by Keith Clark and Frank Force | https://github.com/keithclark/ZzFXM, in `src/zzfxm-player.js` with its licence text, for the same preview |
| drip (synthesis of twenty voices) | MIT, Copyright (c) 2026 Dotan J. Nahum | https://github.com/jondot/dripsynth, rewritten in JavaScript and changed in `src/player/waves.js`, and so in `player.js`; its licence text is in THIRD-PARTY.md |
| github-corners (the corner link to GitHub) | MIT, Copyright (c) 2016 Tim Holman | https://github.com/tholman/github-corners, the drawing and its wave in `index.html` and `src/bench/bench.css`; its licence text is in THIRD-PARTY.md |
| LAME 3.100 (the MP3 encoder, as WebAssembly) | GNU Library General Public License, version 2 or later (`lib/lame/COPYING-LAME.txt`) | https://lame.sourceforge.io/, in `lib/lame/mp3.wasm`, unchanged from the npm package wasm-media-encoders 0.7.0 (its checksum is in `lib/lame/README.txt`); a file of its own, fetched when an MP3 is exported, and not part of `player.js` or `generator.js` |
| wasm-media-encoders 0.7.0 (runs LAME) | MIT, Copyright (c) 2020-2024 arseneyr (`lib/lame/LICENSE-wasm-media-encoders.txt`) | https://github.com/arseneyr/wasm-media-encoders, `lib/lame/WasmMediaEncoder.min.js`, unchanged; it also holds how `mp3.wasm` is built from LAME's source |
| All other code in this repository | AGPL-3.0-only, with the attribution term in README.md (LICENSE) | written for this project; the songs it makes are CC0 (OUTPUT.md) |
| DSP topologies (Cytomic TPT SVF, IMA-ADPCM) | published algorithms, implemented independently here (our code, AGPL-3.0-only) | no third-party code copied |
| The kit voices, boom (808-style bass drum) | published research, implemented independently (our code, AGPL-3.0-only) | after K. J. Werner, J. S. Abel and J. O. Smith, "A Physically-Informed, Circuit-Bendable, Digital Model of the Roland TR-808 Bass Drum Circuit", DAFx 2014; the simple resonator in `synth.js` is our approximation, not that paper's model |
| The gated reverb (comb and allpass network) | published algorithm, implemented independently (our code, AGPL-3.0-only) | M. R. Schroeder, "Natural sounding artificial reverberation", JAES 1962 (`effects.js`, `effectGateSteps`) |
| PolyBLEP (band-limited hats) | published algorithm, implemented independently (our code, AGPL-3.0-only) | V. Välimäki et al., polynomial band-limited step; already used by the synth voices |
| General knowledge of the styles | read only, nothing copied | the music-composition skills by Terry Jia (read for general technique; no text or quoted book passage is reproduced) |
| Reverbs: Freeverb, the Dattorro plate | published algorithms, implemented independently (our code, AGPL-3.0-only) | Freeverb after Jezar (public-domain design, `effects.js`); the plate after J. Dattorro, "Effect Design, Part 1", JAES 1997 (`effects.js`) |

## Assets

### CC0 piano samples — VSCO-2 Community Edition

- **Source:** https://github.com/sgossner/VSCO-2-CE
- **Pinned commit:** `440300901dfe9275fd84e0b7763af1f8443ae62e`. The tree comes from the GitHub API and the files from
  raw.githubusercontent.com at that commit. Each file is checked against its git blob SHA-1 in the pinned tree.
- **Exact paths fetched:** `Keys/Upright Piano/`, meaning `Player_dyn{1,2,3}_rr1_{000..044 even}.wav`
  (69 files) plus `Info.txt` and `MappingChart.txt`; `Keys/Upright Nr1/`, meaning `UR1_{C,G}{1..7}_{pp,mf,f}_RR{1,2}.wav`
  (79 files) plus `Notes.txt`; and the repository's `LICENSE`, `README.md` and `Readme.txt`. That is 154 files in all.
  Nothing else was fetched.
- **Stated licence:** the repository `LICENSE` is the full CC0 1.0 Universal text. It begins: "CC0 1.0 Universal
  … the person associating CC0 with a Work (the "Affirmer") … voluntarily elects to apply CC0 to the Work and
  publicly distribute the Work under its terms". Its Waiver section says the Affirmer "overtly, fully,
  permanently, irrevocably and unconditionally waives, abandons, and surrenders all of Affirmer's Copyright and
  Related Rights … for any purpose whatsoever, including without limitation commercial, advertising or
  promotional purposes".
- **Requests in the readme, not licence conditions:** `Readme.txt` asks "that you do not sell the samples
  directly", encourages keeping improvements "open and public", and asks for credit to "Versilian Studios/Sam
  Gossner, and/or Ivy Audio/Simon Dalzell where applicable". `Keys/Upright Piano/Info.txt` says: "Upright Piano
  sampled by Simon Dalzell of Ivy Audio, Winter 2015-16. Bearer is granted right to redistribute this sample set
  by Versilian Studios LLC. Credit to both original author and Versilian Studios is encouraged." Shipping a
  transformed pack inside a game honours these requests: the samples are not sold on their own, and credit is
  given here and in the README (each pack's manifest names its source repository and commit).
- **Provenance:** VS Chamber Orchestra: Community Edition, by Versilian Studios (Sam Gossner), recorded by Sam
  Gossner and Simon Dalzell. `Upright Piano` was sampled by Simon Dalzell (Ivy Audio): 24-bit, 44.1 kHz,
  stereo. `Upright Nr1` is the "direct samples from VS Upright Nr. 1" (VSCO 1.1.0 legacy): 16-bit, 44.1 kHz,
  stereo.
- **Source SHA-256:** `tools/.cache/vsco2/files.json` (written by `tools/fetch-piano-sources.js`) lists the path,
  size, git SHA-1 and SHA-256 of all 154 files. Combined hash (SHA-256 over the "sha256  path" lines in path
  order): `e8043ce3595b6f2043fa4abe8eba023d081b0bcde14aec71079d7364ff90b0a9`. The metadata files, and the 48
  samples the `upright` candidate pack uses (the pack's manifest also lists them, under `source.files`), are:

```
35a4ba1544bbe8326a2f04d79abb96e2e222c8b5bb646b6ec6a775492503d121  Keys/Upright Nr1/Notes.txt
a3bd9d49720187b10269e78b091316d043dcd7b059ec77edb582195152aaf1ce  Keys/Upright Piano/Info.txt
9ccfbdee3d58873e9632ba188ed5837979948eb7868e824ec24e0d3eb4e3fda8  Keys/Upright Piano/MappingChart.txt
485d6822e74b73f6bb38ff221fd7c4b55316c5653cf10d1edfcf471a32adf3dd  Keys/Upright Piano/Player_dyn1_rr1_006.wav
3b4cdd096b01b23a81b2ad8ad880c409c8a78d69cd0306fe9bf66795cd62acca  Keys/Upright Piano/Player_dyn1_rr1_008.wav
6bdbe8457f7b921ddfd2456aa5dd5932e60a687ca6fb255b3b80ffc6eecbd199  Keys/Upright Piano/Player_dyn1_rr1_010.wav
16be23a8378185f1b392600d3fa800a206945543866548640f7573534f76faf2  Keys/Upright Piano/Player_dyn1_rr1_012.wav
f3d00b63bb178680fdd4d9ed7ea43d1df1cf29e00b567ccb022c2bd411a20607  Keys/Upright Piano/Player_dyn1_rr1_014.wav
f1a3a542cf70a13aa865ce130d50d72cd735449e605d1c5a45dc06b5a60b27fd  Keys/Upright Piano/Player_dyn1_rr1_016.wav
01387cb5318c5abf11410ae8e2f4ef6aa83ec03254b4bccfe865aba262a2e412  Keys/Upright Piano/Player_dyn1_rr1_018.wav
08242e8d1c865c8cdc794cc7921d3d9663bedb5a12bfefe0de13aaa86fd23133  Keys/Upright Piano/Player_dyn1_rr1_020.wav
660e57ad8fd868ed9c56fe36e4862a6aff1cb65b7838a568d4c4f2f0865ad1ab  Keys/Upright Piano/Player_dyn1_rr1_022.wav
916c3ec2d61fb421e74fb4866ef75d3ef17e9d88e9dc858da24159846489d33f  Keys/Upright Piano/Player_dyn1_rr1_024.wav
254be5d34270e5eb78bbda3f7425c3e82b9596845db2c065b13179f23c23196b  Keys/Upright Piano/Player_dyn1_rr1_026.wav
a9fbd1af0703b294d3267f8f88fca4b4366e3b772f7d780acf2de1cbf2056355  Keys/Upright Piano/Player_dyn1_rr1_028.wav
d3d47e12108098d25a490fbac30cbbf29dfac801bbebd62b969cc1fe7a8342e5  Keys/Upright Piano/Player_dyn1_rr1_030.wav
2a903396ee7130c42a75aa10497c6ee018445e0934dde135e7f168f07d3b8a07  Keys/Upright Piano/Player_dyn1_rr1_032.wav
c9bdc616f2f289c16ebf40a33dd26c8cd55db92d6cfa6cda0792805ebfbf25dc  Keys/Upright Piano/Player_dyn1_rr1_034.wav
6dfbe8f959d75a52eadfa5802ac05e52684e8acacb5cb4ed39e858f7359e0385  Keys/Upright Piano/Player_dyn1_rr1_036.wav
80ade36a6030d83d868b6abbd1e9ab6f85ec2494cfe25d2affffd88f453e81e0  Keys/Upright Piano/Player_dyn2_rr1_006.wav
52be11ac2a57389f2d12cbd82df9b175da7b60e423d8a1154e1d7fc3340ecd6e  Keys/Upright Piano/Player_dyn2_rr1_008.wav
324c53abf03b2b32ff74f52886806ab5d4a7a37f6eb9c746558799037d7e12da  Keys/Upright Piano/Player_dyn2_rr1_010.wav
9accd92b779985736589d7bf25b93f1d6d508830d2f2aad3e76a481549cc1ca2  Keys/Upright Piano/Player_dyn2_rr1_012.wav
0bdf66b89c2cd8042118b2cf9898aab334820fff7538b8553655a3d11d2ba107  Keys/Upright Piano/Player_dyn2_rr1_014.wav
87b90b8161b5ddac5f1e81cce7895c726aff220e735586059c7ed684a5ae82dc  Keys/Upright Piano/Player_dyn2_rr1_016.wav
fb39ae501f7dde4aa3626d2e382b3709962cbe5d48b6c001ba7c911d1ffb6aeb  Keys/Upright Piano/Player_dyn2_rr1_018.wav
dc314226819e7af0768cd7fc08933f5e5b550083145e05af630fd7556f4d3913  Keys/Upright Piano/Player_dyn2_rr1_020.wav
9a4e03fa389b7e59ea6b3a6719eef52be8d607844283c7163662030f57b60942  Keys/Upright Piano/Player_dyn2_rr1_022.wav
a00ae1a2b2a78c154b067a9709afc1ce2d3be9f08d9f4ad3c9c869a7db80eb75  Keys/Upright Piano/Player_dyn2_rr1_024.wav
4e668e75c3922c79ef06bd46806224dbf8dbfa0be1569847a1cd17e573a967ec  Keys/Upright Piano/Player_dyn2_rr1_026.wav
84fe87bd24dc93d354213f730517a29f485c40715d5959af97976b364110b70a  Keys/Upright Piano/Player_dyn2_rr1_028.wav
4b558995c108f7f1dcede12c7e0444caa2658205fea34a314abf485dc6b7e710  Keys/Upright Piano/Player_dyn2_rr1_030.wav
8a4b127b8420c276d8935495d13b4e493c3eaa8f8aaef75bbc4f74d6437160f2  Keys/Upright Piano/Player_dyn2_rr1_032.wav
c5305eb820902b66b0a55768733956ff21d98692810d6e2cec24d68879ef5fcd  Keys/Upright Piano/Player_dyn2_rr1_034.wav
87ef3cb2e7f234b56ca70ff323e2714bccd80d771fc6ac02dfef3405c217085c  Keys/Upright Piano/Player_dyn2_rr1_036.wav
565fb26f15632002fb75c0cd42defcab8fa4cb23a504655d287b4a5b8642b7a0  Keys/Upright Piano/Player_dyn3_rr1_006.wav
19080adc5446961073aaeca7d5f5594cdd7c409ee0ffb95231400dfd8c2fd947  Keys/Upright Piano/Player_dyn3_rr1_008.wav
e5fe5e4ec9c4d4818a9ce651b284eee61d25deb228c7d9d3b46b1f90f894403b  Keys/Upright Piano/Player_dyn3_rr1_010.wav
ac6644ffc1aa25d194f024d3abdae4f06d6dff1ae42ba2a7e8edc1fddcdff12b  Keys/Upright Piano/Player_dyn3_rr1_012.wav
d1d7318686f6a5ae0e78560c171bb8f9cb4bffa3d2115f6e1ed32b5d4d07f81b  Keys/Upright Piano/Player_dyn3_rr1_014.wav
bbf92571a777aeadee8751bba780b8a9a0b5913980c252d805acde2069bedb89  Keys/Upright Piano/Player_dyn3_rr1_016.wav
0914913456c74ec906e7cfed81a4b2986658c8a006e2f278dfa49784215b1a4b  Keys/Upright Piano/Player_dyn3_rr1_018.wav
515e6d85e51050867174eb901dd2fdc8018e7be0e8f320d23cdeb854531ea4c8  Keys/Upright Piano/Player_dyn3_rr1_020.wav
c2c1f3d7f6ffa05d2a840094a3191537445436bc1ef6efe01af7f0876a39d06e  Keys/Upright Piano/Player_dyn3_rr1_022.wav
cc8b22d1779248f6edc88fa5d072b8ce8b51b06fbe62be3d3d19a324d1da9030  Keys/Upright Piano/Player_dyn3_rr1_024.wav
d89966bb53c4bdabdfe453c15d9779cf1eebae10069aaa7f78bd8074bad98b1a  Keys/Upright Piano/Player_dyn3_rr1_026.wav
bf6c7d1bbf94b66e4167ecafef413835eee568f6f750dae30c2f3b9250fd89f5  Keys/Upright Piano/Player_dyn3_rr1_028.wav
d19dfdb6db0ade3b2cb7a5f6d152adc8824c86c79b4b9da0a82ac0c8bb58c02e  Keys/Upright Piano/Player_dyn3_rr1_030.wav
403a1f1a4b9df06be59fb45382af40728755c92a225d9e7c3455159ed3ae3ba7  Keys/Upright Piano/Player_dyn3_rr1_032.wav
5263ea569e710d4cddb1da780b7806cd8dcbc4d3dee6f145f900fbba0fc972b1  Keys/Upright Piano/Player_dyn3_rr1_034.wav
06f39cb4f41cb2cb46f126b60b302269307cc397ead376c9186f182c4260cd78  Keys/Upright Piano/Player_dyn3_rr1_036.wav
36ffd9dc085d529a7e60e1276d73ae5a030b020313e6c5408593a6ae2af39673  LICENSE
8fbf399338661e6c76585ad9e75eb10324f823935168e0567553293a83f200a0  README.md
101ddb88eb013900cc911834ecbdfbd49497bcd913bf09417160b9677952bb38  Readme.txt
```

- **Transform:** `tools/build-piano-pack.js`. In order:
  1. R is delay-aligned to L, and (L+R)/2 is taken.
  2. The note is trimmed 2 ms before onset, to the register's length, with a raised-cosine fade.
  3. It is resampled to 24 kHz with a polyphase Kaiser-sinc filter.
  4. Gains are calibrated per layer.
  5. Each zone's tuning correction is measured.
  6. The data is encoded as PCM16 (the reference) or IMA-ADPCM 4-bit (what ships), in the `.mgpk` format
     (described at the top of `src/player/sampler.js`).

  The build prints its measurements and checks, and writes them to `tools/.cache/piano-report.json`.
- **Output:** `packs/piano-upright.mgpk` ships. Neither piano passed the noise check that was set before measuring
  (the recordings' own noise at least 60 dB under each note's peak); the `upright` pack was judged good by ear, and ships
  for that reason. `tools/build-piano-pack.js` builds both into `tools/.cache/packs/`:

  | Pack | Size | SHA-256 | FNV-1a |
  |---|---|---|---|
  | `piano-upright-ima4.mgpk` (ships: `--ship` copies it to `packs/piano-upright.mgpk`) | 1,456,468 bytes | `be0dd48ff68cb26b0b25022591a381866dce11bcf8bc3906510e2a2448762d4a` | `896c0159` |
  | `piano-upright-nr1-ima4.mgpk` | 989,764 bytes | `3cf040276c7afdddd72234a9b1957f11ec2521472ed3e63bb20f611c642a7de7` | — |

  The PCM16 references are `48106105…3093a87` (upright) and `29bf5f4f…3e9c6fb` (nr1).
- **Use:** the sampled piano, loaded with `fetch` from `packs/`, never part of `player.js`.

### CC0 orchestral samples — VSCO-2 Community Edition: no longer used

Until December 2026 `strings.mgpk` (violin, viola and cello sections), `timpani.mgpk` and `horn.mgpk` were built from
https://github.com/sgossner/VSCO-2-CE at the piano's pinned commit, under the same CC0 licence. No style plays them now,
and neither the packs nor the tools that built them are in the repository.

### CC0 kit samples — VCSL

- **Source:** https://github.com/sgossner/VCSL (Versilian Community Sample Library), pinned at
  `c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e` (2026-01-14, the newest when fetched), fetched by `tools/fetch-sources.js`
  (`vcsl-kit`) into `tools/.cache/vcsl-kit/`: the folders `Membranophones/Struck Membranophones/Snare Drum, Modern 1` and
  `Idiophones/Struck Idiophones/Hi-Hat Cymbal`, plus `LICENSE` and `README.md` (46 files, 20 MB; combined SHA-256
  `eba3311975465f443d39d50e2626fb6a9c6595f97af66a345612fde2a2a949ea`). Each file checked against its git blob SHA-1.
- **Licence:** the repository `LICENSE` is the CC0 1.0 text (checked in the download before anything else was fetched);
  the README says the collection "is under a Creative Commons 0 license".
- **Transform:** `tools/build-pack.js`: one zone at the drum's own pitch, the velocity layers (snare with
  its wires on: `Snare2_HitSN_v3/5/7/9`; closed hat `HiHat_HitC_v1..v4`, round robin 1), mono, 24 kHz, trimmed with a
  fade, each layer at one loudness, IMA-ADPCM; the level set to the synthesized voice's, its fallback.
- **Output:**

  | Pack | Size | SHA-256 | FNV-1a |
  |---|---|---|---|
  | `packs/kitsnare.mgpk` | 61,216 bytes | `e981c2d02e48a8f2347db0ca2dcfb410d582b1c0e3af767a7726445e90c34363` | `54f068e1` |
  | `packs/kithat.mgpk` | 32,244 bytes | `8321b0eed5486ea7a1b45f7a4e8b9de4b6080ea47fbee88200b9b4f554675b02` | `1b255ef2` |
- **Use:** the `kitsnare` and `kithat` types (`synth.js`), in Lo-fi's and Jazz-hop's kits.

### CC0 mallets, kalimba, cymbal and FM piano samples — VCSL

- **Source:** https://github.com/sgossner/VCSL, the kit packs' pinned commit `c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e`
  (the tree from the GitHub API, the files from raw.githubusercontent.com at that commit), fetched by
  `tools/fetch-vcsl-o9.js` into `tools/.cache/samples-o9/vcsl/` (git-ignored): only the files the packs use, not whole
  folders. Each file is checked against its git blob SHA-1; `files.json` there lists path, size, SHA-1 and SHA-256 of all
  63 files (81 MB).
- **Exact paths used:** `Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/` (F2, C3, G3, D4, A4, E5; v1, v2),
  `Idiophones/Struck Idiophones/Marimba/` (outrigger; C2, G2, B2, F3, C4, G4, B4; soft, loud),
  `Idiophones/Plucked Idiophones/Kalimba, Kenya/` (10 tines, B2 to A4), `Idiophones/Struck Idiophones/Suspended Cymbal 1/`
  (hit mp, hit fff, crescendo rolls of 2 s and 4 s), `Electrophones/TX81Z/FM Piano/` (E2, C3, E3, G#3, C4, E4, G#4, C5,
  E5, C6; vl1, vl3), plus `LICENSE`, `README.md`, `Electrophones/TX81Z/Origin.txt`.
- **Stated licence:** the repository `LICENSE` is the CC0 1.0 Universal text (checked by the fetch before anything else);
  the README: "This collection is under a Creative Commons 0 license. Essentially it's Public Domain- you can do whatever
  you want with these sounds (even make commercial software), no royalties, no credit, no special terms."
- **The TX81Z folder:** `Electrophones/TX81Z/Origin.txt` reads, in full: "These patches are user-created using the TX81Z
  Programmer application and sampled from the original FM hardware using Samplit." So the patches are not Yamaha's factory
  presets but sounds programmed by the contributor, recorded from the hardware, and published in the CC0 repository with
  the rest. Nothing in it reserves a right; used on that basis.
- **Provenance:** Versilian Community Sample Library, Versilian Studios LLC (Sam Gossner). Sources are 44.1 kHz (the
  kalimba 48 kHz), 16- or 24-bit, stereo (the TX81Z mono).
- **Source SHA-256 of the files used** (63; combined SHA-256 over these lines in path order
  `317f7c134d1b3d1959d84454a434ceb520ec3c30f66ae8f843c0c30ac9015ec7`; each pack's manifest also lists its own under
  `source.files`):

```
9150e50ad0796c00e79038f4dd7ec8a4d01040e8572144f32e498f81cf429d08  Electrophones/TX81Z/FM Piano/FMPiano_C3_vl1.wav
4e7a7d75bf01af25bcd8b321853e61f159c14432360705b319154d7010ffb1fc  Electrophones/TX81Z/FM Piano/FMPiano_C3_vl3.wav
416848bf8bf2e64135e61aca6f4cd07bdd3c705e9a7cb9eea4ceb1906b7f9a8c  Electrophones/TX81Z/FM Piano/FMPiano_C4_vl1.wav
c6c48556e88f4e153eb957efc999b7be4a7e8078f4869368b6164a65b6486d4e  Electrophones/TX81Z/FM Piano/FMPiano_C4_vl3.wav
53856231dd339780a422e2e6a27f0c45d3687c0279c228f2457633e7e8ef498f  Electrophones/TX81Z/FM Piano/FMPiano_C5_vl1.wav
2f87e9af276d12a21914f898e51c722f014b24f47c6c297e99a2b72da6a964d9  Electrophones/TX81Z/FM Piano/FMPiano_C5_vl3.wav
92f537fc442353ddfb5bec32c992fec3c2f0d52e7a553a6877978fd7a78df8a4  Electrophones/TX81Z/FM Piano/FMPiano_C6_vl1.wav
6dd8c60003989d345728b0a5223a8697f563bb85a2617753521da4fd62ee6c80  Electrophones/TX81Z/FM Piano/FMPiano_C6_vl3.wav
d51a38b184678b6144fe1882b44f09bbcffbb2ca31ff5b97d1145c31171e9a46  Electrophones/TX81Z/FM Piano/FMPiano_E2_vl1.wav
8f1ebb019293657ec90b35c17a0aa6a6a3117d97b073c171dcbe148db1148312  Electrophones/TX81Z/FM Piano/FMPiano_E2_vl3.wav
dff74f0f6ed2503fb9ff7c82ebabe9be842982480ac4542e752a3ebf40622f54  Electrophones/TX81Z/FM Piano/FMPiano_E3_vl1.wav
de156f5403de7abf8e0ad1e6ce62497ac340c3d2b4b5b8fad61a2040ff5fc955  Electrophones/TX81Z/FM Piano/FMPiano_E3_vl3.wav
516225632b3219f9c2bfc5e14e9b8dcb47ffed50367f093685caecf898bd8a56  Electrophones/TX81Z/FM Piano/FMPiano_E4_vl1.wav
93a401c8ce3e35a0edd67a931b3f4a5c0618a5cf837859f2fc24634cc1aca8e7  Electrophones/TX81Z/FM Piano/FMPiano_E4_vl3.wav
a3638079589690ec63917588c4e420c33de58fb7cad54f6280b28a17bcef8609  Electrophones/TX81Z/FM Piano/FMPiano_E5_vl1.wav
34418d569fc95951ef3ab50dce73c77aabe517f8f63e519368037ef625302fd4  Electrophones/TX81Z/FM Piano/FMPiano_E5_vl3.wav
727dea4aa6289323c9057c479340a7decc2d7a3e12dbe5ea64de395f67e21991  Electrophones/TX81Z/FM Piano/FMPiano_G#3_vl1.wav
200b0f603a63b251dee35cb5cf2609eba1add43c526fc2189aa207f176523c92  Electrophones/TX81Z/FM Piano/FMPiano_G#3_vl3.wav
0f18cb427c71fb68d36b08cdabad4e53699e57a68eab4612c8ab13292c6fad1e  Electrophones/TX81Z/FM Piano/FMPiano_G#4_vl1.wav
5c607b51af21ef1b8334dfe96c61a718d520b565b9c4f11908f22467f8c362f3  Electrophones/TX81Z/FM Piano/FMPiano_G#4_vl3.wav
a7304701c65f0acab64390c2ad591c38c78ede121eb997e88897c298ddf2a265  Electrophones/TX81Z/Origin.txt
153c55100dc25cdbec013b1153018e78fa094e5c0ee0b9f050ee57c2b198a500  Idiophones/Plucked Idiophones/Kalimba, Kenya/Mbira6_Normal_MainSpirit_A4_k1_vl3_rr2.wav
b4bd2db5c868be7398e2028ec818a3edc3979e49df620f2250b786f2e45b3905  Idiophones/Plucked Idiophones/Kalimba, Kenya/Mbira6_Normal_MainSpirit_B2_k8_vl3_rr2.wav
42a57057cfd5516545cb82c74b8512cc5d83fb2302c3c765eeae03031793e1eb  Idiophones/Plucked Idiophones/Kalimba, Kenya/Mbira6_Normal_MainSpirit_B3_k12_vl3_rr2.wav
3ba8ac79db31fbdb68f907de7c59da0c64ae48bc75350a4f7f0c957f72c420cc  Idiophones/Plucked Idiophones/Kalimba, Kenya/Mbira6_Normal_MainSpirit_C#3_k7_vl3_rr2.wav
79643a37ffc158acb9995390c3c20aa8d0246375e074e2ea38661313e58b6a5f  Idiophones/Plucked Idiophones/Kalimba, Kenya/Mbira6_Normal_MainSpirit_C#4_k2_vl3_rr2.wav
91d09e2ef04fb5fadfc2b279d28a8125e0b187c65987e12c598b1f5fbf4b896f  Idiophones/Plucked Idiophones/Kalimba, Kenya/Mbira6_Normal_MainSpirit_D#3_k9_vl3_rr2.wav
25cee2aabafa43a0acac052a93f95e43b61f12686c0b0f47176f80a06e10deee  Idiophones/Plucked Idiophones/Kalimba, Kenya/Mbira6_Normal_MainSpirit_D#4_k13_vl3_rr2.wav
274fff90bf95d9c39408387117a16a8d7732a42094f5ae6d32b9e26528c7fe24  Idiophones/Plucked Idiophones/Kalimba, Kenya/Mbira6_Normal_MainSpirit_F#3_k10_vl3_rr2.wav
534754f601c2a16577bd26e87b8c8241b5d76c53a01ed196e54bf53f22cea7bc  Idiophones/Plucked Idiophones/Kalimba, Kenya/Mbira6_Normal_MainSpirit_F#4_k14_vl3_rr2.wav
6b6fd6225b6589e21e49850d51405c7881ba2e297b6e1ec448b09383e0953155  Idiophones/Plucked Idiophones/Kalimba, Kenya/Mbira6_Normal_MainSpirit_G#3_k4_vl3_rr2.wav
a329138008daae1c03652822d7079c0e1e9941071b8c22195e1985f0c685fdeb  Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_B2_loud_01.wav
10e4a47853920c93423fd72f224e46bf1bce60319d5e7ae501d1b8431ec7d78a  Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_B2_soft_01.wav
d04aed26222822d14435fa61b88cdcce95606a5e94bb5e7167d266875343a39c  Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_B4_loud_01.wav
278f5123442162e7946fa68a48ed650e3838b1ddcd3e2173d3ea69f30079c534  Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_B4_soft_01.wav
bfad3b0e57d04c31e6079aba11fb0a6c5c84627fd4bc46e4e0923663586c460c  Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_C2_loud_01.wav
5fd3c75ab7eafebc24a693793e2c4404922dfad37d8dd9bf80e8ca483500ed80  Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_C2_soft_01.wav
4af539d47a452d7fad26e171b1c8adcca272cee97191f040d192680462c880b8  Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_C4_loud_01.wav
4d03d005166e8b366e6a983b7a4a89e0847e1d58a6d34dda35ddf74289cace94  Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_C4_soft_01.wav
379e749add43b12959fae06cc272f1871899cc05460faf41ead77b93e5d01843  Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_F3_loud_01.wav
6eb7ccf5fa10b1bdaf10f0cc7a50d8c42ef086636a9e88c6527fb3af58e5ee1f  Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_F3_soft_01.wav
3bd173f56481e537c3489a94d1e4dd59c304f9f98679c7c90890fc9f5795c25d  Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_G2_loud_01.wav
bb41b6fce6b5cf73086480754f83a4b33ae61a7e6f19c7e7ee3b01d0171e7f63  Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_G2_soft_01.wav
36f39f9f24789001add2b4c440defb7641178b0e8449c5cb7f1960bccaf0aaaf  Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_G4_loud_01.wav
d3e23f018b091a60d91c3c93b38b605d02a9e26c7cf5830ffb866cfe84130cd0  Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_G4_soft_01.wav
a5507bf116b33ee220f4eff54506be56fd455e908c8d53903f217590341e5008  Idiophones/Struck Idiophones/Suspended Cymbal 1/susCymb1_cresc_2s.wav
bb3b6b251b0b9dac23b7b0fae47aab84a70abbefa4a110b05c9f4ad733e70741  Idiophones/Struck Idiophones/Suspended Cymbal 1/susCymb1_cresc_4s.wav
993ceb041adaad19c88042e9d6e66707c30eda6e44a5a263d68bb4a3cdb2ca02  Idiophones/Struck Idiophones/Suspended Cymbal 1/susCymb1_hit_fff1.wav
426238ad2bfadab07895c7b8f89204fed623d865693cc02d72c68627a86df75e  Idiophones/Struck Idiophones/Suspended Cymbal 1/susCymb1_hit_mp1.wav
48e942290a982768d7a0038e28a76a99cb666673518b29ebdc55de5e1491025f  Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/Vibes_soft_A4_v1_rr1_Main.wav
fb507c5cb2f2023289fdf1384092f3c5e13f03a2b5b1c39f6792cc57aa77d58d  Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/Vibes_soft_A4_v2_rr1_Main.wav
1dda9a4c3205c365345d66dcb68c8e09c0dca76a310b8fe8108e43c7e8c1cd0a  Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/Vibes_soft_C3_v1_rr2_Main.wav
83950902ab4323f372bbf81b924fc05c6bd0ea42c9742db44464d562c20414bf  Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/Vibes_soft_C3_v2_rr1_Main.wav
daedf613863d4de0a383d66b2db6ab9ffd8dc492d16ff7d735cf3b3107046a26  Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/Vibes_soft_D4_v1_rr1_Main.wav
aa5626038a653de08057e1dae8a7160b12f2ce26c85a525bc545b8d14843ce80  Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/Vibes_soft_D4_v2_rr1_Main.wav
d2a9412550115bfdc4e1087cad3cd6e9d8146c1f4a91bf47f60aa7936c5f5dbe  Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/Vibes_soft_E5_v1_rr1_Main.wav
7e854b01269cd206cd863025c5b61416bba90362fa965597a7b174851d07648e  Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/Vibes_soft_E5_v2_rr1_Main.wav
df5cfcc72af80fac2191300d09922474c4ac25c5cbc43ff387953d607f7c1320  Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/Vibes_soft_F2_v1_rr1_Main.wav
14c3f7a2492f6a87aecd6463611bbbbfe2094383bfa267a2df67f94766e00df5  Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/Vibes_soft_F2_v2_rr1_Main.wav
9b479e4c84fb1caafba8c1c106a8922cea20bba81c37d65f93afae339626767f  Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/Vibes_soft_G3_v1_rr1_Main.wav
ecd350b0fec96ce465a185c44a9c3b2ee966d6b56784c27c17d42e9b5d887882  Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/Vibes_soft_G3_v2_rr1_Main.wav
a2010f343487d3f7618affe54f789f5487602331c0a8d03f49e9a7c547cf0499  LICENSE
6f7214a188f106c917d6503748485413c3e47cf56bce69f82beb9d16aa0894a9  README.md
```

- **Transform:** `tools/build-packs-o9.js` (reusing `tools/build-piano-pack.js`'s WAV reader, spectrum, stereo alignment
  and `.mgpk` writer): the key from the file name (VCSL writes C3 = MIDI 60; the TX81Z folder C4 = 60), checked by the
  spectral peak within 100 cents of it, whose offset is the zone's tuning correction; mono, R delay-aligned to L; trimmed 3 ms
  before the onset (a swell 20 ms) with a faded pre-roll; resampled to 44.1 kHz where needed; cut to a per-register length
  (or the ring's -70 dB point) with a raised-cosine fade; mean removed; each layer at one loudness (RMS of its first 0.25 s,
  the cymbal 0.5 s, a swell its loudest 0.5 s), no layer peaking past 0.6; IMA-ADPCM 4-bit at 44.1 kHz.
- **Output:**

  | Pack | Size | SHA-256 | FNV-1a |
  |---|---|---|---|
  | `packs/vibes.mgpk` | 806,360 bytes | `52e0476aeb0d6adda3c557453586455309c59fd1b32c67c75c9b69abf0032a14` | `a9a74b58` |
  | `packs/marimba.mgpk` | 574,552 bytes | `e31f95a1353430d5fc65c3bfb9ef682c0c7ab19f8b700209120173ea2b9b475b` | `dcf4c1e4` |
  | `packs/kalimba.mgpk` | 321,112 bytes | `2ea126f654a886cbedf198df5435b5304b108e586edc4472ecd65a60a6e1ba5a` | `3d390f14` |
  | `packs/fmpiano.mgpk` | 1,032,724 bytes | `6b99391826bb69d93284c9349c5fe0b5eed44012599f45c54497a4c06b883b5b` | `8e47b9a2` |
  | `packs/cymbal.mgpk` | 413,644 bytes | `bffb689f3f65c932f38165cdbfc26dc582caf452bd84578031bdf08df0551aae` | `b2221774` |
- **Use:** the `vibes`, `marimba`, `kalimba` and `fmpiano` types and the cymbal's hit and swell (`suscymbal`), loaded with
  `fetch` from `packs/` like the others. (A glockenspiel pack from the same source shipped for a few days in December 2026
  and was removed: no style played it.)

### CC0 upright (double) bass samples — VSCO-2 Community Edition

- **Source:** https://github.com/sgossner/VSCO-2-CE, the piano's pinned commit
  `440300901dfe9275fd84e0b7763af1f8443ae62e`, fetched by `tools/fetch-sources.js` (its `vsco2-orch` source: the folder
  `Strings/Solo Contrabass/Pizz/`) into `tools/.cache/vsco2-orch/` (git-ignored). The fetch reads the repository
  `LICENSE` first and stops unless it is the CC0 1.0 text; every file is checked against its git blob SHA-1 in the pinned
  tree. `files.json` there lists all 43 files, 21 MB (combined SHA-256
  `6563002020cf04c842faa7e838ede55c6c7be3dfe8aa285cae798610a06b17f2`): 40 contrabass files, `LICENSE` and two readmes.
- **Exact paths used:** `Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_<note>_v<1|3>_rr<1|2>.wav` at E0, F#0, G0, A#0, C1, D1,
  E1, F#1, G#1, A1, C#2, E2, G#2, B2 (VSCO's octave naming for this folder, measured: its E0 is the open low E, standard
  E1 at 41.2 Hz, so the 14 notes are standard E1 to B3), 28 of the 40 files: v1 and v3 of the six lowest notes that have
  both (E0's two v3 takes instead: its v1 takes have a noise floor at -56 dB), both v1 takes of the rest. Plus `LICENSE`.
- **Stated licence:** CC0 1.0 Universal (the repository `LICENSE`, quoted in the piano entry above). The readme's requests
  (do not sell the samples on their own; credit Versilian Studios / Sam Gossner) are honoured here.
- **Provenance:** Versilian Studios Chamber Orchestra 2, Community Edition (Sam Gossner), a solo contrabass played
  pizzicato. Sources are 44.1 kHz, 16-bit, stereo.
- **Chosen by these rules:** plucked, a sample at most 4 semitones from every key E1 to G3, at most 2 dynamic layers, every
  file used with a noise floor at or under -60 dB (the quietest 50 ms that is not digital silence: -68 to -94 dB).
- **Source SHA-256 of the files used** (29; combined SHA-256 over these lines in path order
  `ef4a22d5f7ba6e3e5b9b28d856bf6f1a860d9ba5d7444dfbc1fce948338bda9f`; the pack's manifest also lists them under
  `source.files`):

```
36ffd9dc085d529a7e60e1276d73ae5a030b020313e6c5408593a6ae2af39673  LICENSE
c172382a1c8db63d1893e909da3c0f7f96a60371dce0cfe712e64fd622066fbe  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_A#0_v1_rr1.wav
ffdcf783332627d78bb09c348ce5bbf64e833d529a1cfd48e05362f27a857c0a  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_A#0_v3_rr1.wav
c88e632ac4f716d4e85112d6ea5bbe2d27d67019296787c25d27178a9e5f18ac  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_A1_v1_rr1.wav
e7aaefac5eb3986fcec86040e1f7310e84ea38be5d13abe2b3de101c41f43b2b  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_A1_v1_rr2.wav
58d70398829e87b9bd3b43fb3d384d9bc3e0aa9bfe70175ec2f4e7a914226c8b  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_B2_v1_rr1.wav
22722d1cc3d2a997ec12b37b5dda0221c8d5477669dfa5ff9f77fdde6fd2ba1d  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_B2_v1_rr2.wav
41804fc70cf82bd1c475611e315b14b1adf5effbd3369028302a681b54064b3f  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_C#2_v1_rr1.wav
326fa0536c5487af2a500423e6b6d1c2acfe005cb40268c7c2f152b6ca71517c  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_C#2_v1_rr2.wav
d880b29cafc4b537a5097c9b65a7e20d1be15d60efaf7ceb15e20517b6ad455b  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_C1_v1_rr2.wav
706d82ca773408bb6cd6f22466d5d017c1d36a9055f3a6b6af864407b26c5a0d  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_C1_v3_rr1.wav
c4db29ae6949cb6c0d24201bb444c1d5b3806505bae47785cb199f5f0f4f02d2  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_D1_v1_rr1.wav
4f17f7c828a9d9123c8c6498a27aa6b7a2772a5b937183f3d622f41f56ce21ce  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_D1_v1_rr2.wav
790d1a480a0f38216d30ad6e9152bd26a744d9d651a7e822e1fe58883a9c673f  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_E0_v3_rr1.wav
f533b634b7f87d75234737b4acbf7bf6f9587f71ee93c12b0bda65bea3e40333  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_E0_v3_rr2.wav
818fd3e7cc5200774333fc5dbb37e021ed0f155918cafe129acc0e90d37f9d49  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_E1_v1_rr1.wav
7628daebe4a9f8524d46e6d58eee811f437e73c77eb6c21396152af58a062506  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_E1_v3_rr1.wav
b5c3dd4943ea9a3f1aa23ed07c827ec8851e28a7254bab7811b706c09fceb231  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_E2_v1_rr1.wav
24278fedd0c37885bc109bfa4620b32f447cd031d328f393cdc58898ff42cc37  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_E2_v1_rr2.wav
4709783a0fbbbf7290cb19e7fb39686f9deecbefec1f736da912b60f7b01ca96  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_F#0_v1_rr2.wav
4bfdab1976e121136ab5d0bfb1e4b79523d5b0c7adf0d35704c98f5cb26713d1  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_F#0_v3_rr1.wav
6f91a2747ce3cea061c670f7bf5dc8611eef1c3af8d6e2dca75b6dac5a65bfc6  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_F#1_v1_rr1.wav
7aece8942bd894dd7f6ed899f11a6c6a5d15ab5266a4a32f68e32babc99c3a08  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_F#1_v1_rr2.wav
bf377a41759c17794901957edc89ff48fb405f98879549916d9b228492f7f8d1  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_G#1_v1_rr1.wav
25ff38b5300151dd040fd4934e67dc668d3d63a66c4733d9971428116d1b08bc  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_G#1_v1_rr2.wav
f5d495c2184e6dacec7783719fbe3f6c1254995abb95ccf307026ef3dd7d5439  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_G#2_v1_rr1.wav
a3a5250bc7f561670cd429b0c72ae3b3f3de575d887c69cee48cc7f587be206e  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_G#2_v1_rr2.wav
805a41b3a153a8601c9308a106c33604030ff7f3c0c944a92b25663a1baa7873  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_G0_v1_rr2.wav
9dc3c010e20999e524a7694abf27c12fb55296f2d9946d70917fa82b1d076136  Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_G0_v3_rr1.wav
```

- **Transform:** `tools/build-dbass-o10.js` (reusing `tools/build-piano-pack.js`'s WAV reader, spectrum, stereo alignment and
  `.mgpk` writer; the method of `tools/build-packs-o9.js`): the key from the file name (name octave + 2: E0 = MIDI 28);
  each take's pitch measured (the median of its first six harmonics, 0.15–0.8 s in, and its period by autocorrelation,
  which must agree within 16 cents) and required within 50 cents of the key; mono, R delay-aligned to L; past the first
  60 ms (faded in over 60 ms) each sample replaced by the mean of itself and the samples 1 and 2 periods either side, a
  comb on the note's own harmonics that takes out the body's and the other strings' fixed tones (68, 104, 111 Hz, up to
  7 dB under the fundamental) and leaves the finger's attack as recorded; trimmed 3 ms before the onset with a 2 ms fade
  in; each take resampled on its own to 22.05 kHz with its own tuning correction (so `cents` is 0 in every zone); cut at
  2.6 s (the lowest) to 1.6 s (the highest) or the ring's -70 dB point, a 0.5 s raised-cosine fade; mean removed; each
  layer at one loudness (RMS of its first 0.25 s at 0.09), no layer peaking past 0.6; IMA-ADPCM 4-bit at 22.05 kHz. Two
  layers in every zone (velocity buckets 0–1: v1, or the first take; 2–3: v3, or the second take). The build checks the
  shipped bytes through the player's decoder and sampler: every key from MIDI 25 to 62 at buckets 0 and 3 finite,
  sounding, under full scale and within 10 cents by both the harmonics (worst 7.5) and autocorrelation (worst 7.3);
  and no offset, click at either end, cut-off ring or uneven level. Report: `tools/.cache/samples-o10/dbass-report.json`.
- **Output:**

  | Pack | Size | SHA-256 | FNV-1a |
  |---|---|---|---|
  | `packs/dbass.mgpk` | 639,500 bytes | `e003d037f549207ee13bb2ed71bb29ab54189d00a80dda7545fe79ad5c0ddd2e` | `c8857dec` |
- **Use:** the `dbass` instrument type (`synth.js`), the upright bass of Jazz-hop and Lo-fi, loaded with `fetch` from `packs/`
  the first time a song uses it (`musicWantPacks`, `playback.js`); it plays a warm synthesized pluck until then.

### The measured piano's table

- **What:** `src/player/piano-table.js`, numbers measured from the same CC0 VSCO-2 CE "Upright Piano" recordings as
  `packs/piano-upright.mgpk` (above), by `tools/piano-measure.js`: per recorded key (23) and dynamic (3), the tuning,
  the stiffness B, each partial's level, and smoothed early and late decay rates. No audio ships; only the numbers.
- **The model** (implemented from the papers, no code copied): the two-stage decay of a piano's coupled strings and
  per-partial modes after Bank, Zambon and Fontana, "A Modal-Based Real-Time Piano Synthesizer", IEEE Transactions on
  Audio, Speech, and Language Processing 18(4), 2010; the stiffness check against Rigaud et al.'s inharmonicity curve
  (DAFx-11), which the measurement matches at A4 (B about 7e-4).

### The fonts of the record covers

- **What:** the 16 files in `src/records/fonts/`, loaded by `src/records/fonts.js` to letter the covers of Song Spectra Records.
  Each font's licence, with its copyright line, is in `src/records/fonts/LICENSES.txt`.
- **Where from:** the `latin` files of Fontsource (https://fontsource.org), cut down from the complete fonts at
  https://github.com/google/fonts and packed as WOFF2. Checked 2027-01-01: fourteen of the files were byte for byte
  Fontsource's, before three were renamed; `space-mono` and `cormorant-garamond` matched none of its versions tried.
  Every one holds the letters of Western European languages (Basic Latin and Latin-1, but for a µ or a soft hyphen in some) with
  punctuation and a few more signs or accented letters, and no other alphabet. The table is what the files themselves say.
- **Reserved names:** the licences of Abril Fatface ("Abril", "Abril Fatface"), Press Start 2P and Righteous reserve those names,
  and by the OFL's own FAQ (2.2) a web font with fewer characters than the original may not go by one. So those three have names of
  ours, given by `tools/records/font-names.js`, which changes nothing else; their copyright lines are kept. Fontsource's files, before:
  Abril Fatface `f689b22f0b97c80b3d77d7e1eaa141066903af2d87d30b944e8a96aa34de28e4`, Press Start 2P
  `232c51e3a989c5db819c4b73a367ab12c018678b23e87868f2a1d02054a23b25`, Righteous
  `7a146cf28d6e6f814f34620d449172644d616713c3fa791e541d09d08199e885`. DM Serif Display's licence reserves "Source", which it is not called.

| File | Name | Version | Licence | Characters | SHA-256 |
|---|---|---|---|---|---|
| `cover-fat.woff2` | Cover Fat (was Abril Fatface) | 1.001 | OFL 1.1 | 215 | `bc70d19076e5f2863bda8bee9b5a4c6a993727f8f189af160661d66bca7d454b` |
| `anton.woff2` | Anton Regular | 2.116 | OFL 1.1 | 293 | `5868ee5347e6afb5110fc453ff8d67da63da7cfc26f8af48c865177a45731a45` |
| `archivo-black.woff2` | Archivo Black Regular | 1.006 | OFL 1.1 | 220 | `01b6aba2cf7d634ae81c203d7fb94f44743d2c0bedcf8749a84d0f7b796f7537` |
| `archivo.woff2` | Archivo SemiBold (variable, wght 100-900) | 2.001 | OFL 1.1 | 279 | `fe06a07fa5d6ad1ab36d05f53a9eea94ef00b4f8e936a56e8f8e1556c00e6c31` |
| `cormorant-garamond-italic.woff2` | Cormorant Garamond Light Italic | 4.001 | OFL 1.1 | 278 | `f68d6dac26b0f8607e4d88fbbb0dff49a6c66062ea3c630e178bca1dfb5f5a45` |
| `cormorant-garamond.woff2` | Cormorant Garamond Light | 4.001 | OFL 1.1 | 275 | `29861a916d28720bb9ddc1c58b58339ef0f110a89fe485d19e3ccae0e07a8fd3` |
| `dm-serif-display-italic.woff2` | DM Serif Display Italic | 5.200 | OFL 1.1 | 220 | `ccd4ad1314c05015029d2c27b0ce9a0bf315b77e11a0f11ab8c24819dd777c05` |
| `dm-serif-display.woff2` | DM Serif Display Regular | 5.200 | OFL 1.1 | 220 | `e345f3d8879cb4fc59c20e103ada0f2454cb7691ad9ca4ec2e9d8e44d23fe936` |
| `jost.woff2` | Jost Regular (variable, wght 100-900) | 3.710 | OFL 1.1 | 221 | `a06bf7352951009514c16b4ba88b8be85a7da61d26d98e3c1307a82b73b4d784` |
| `cover-pixel.woff2` | Cover Pixel (was Press Start 2P) | 3.000 | OFL 1.1 | 220 | `f8805525e8bc5ee19a8e3b79d19008c51bf15809c15312ca4d9c9e9ea30f4c33` |
| `cover-retro.woff2` | Cover Retro (was Righteous) | 1.000 | OFL 1.1 | 213 | `2d12d793d71c681decceda4971aef23f1d3dda1a534f1f3e8305d25f4619a139` |
| `shrikhand.woff2` | Shrikhand Regular | 1.001 | OFL 1.1 | 214 | `15d2c24c3b82093dfe2175b24d7bc5508ab150c3a26dd369a34dd6ada73eaee0` |
| `space-mono-bold.woff2` | Space Mono Bold | 1.003 | OFL 1.1 | 267 | `271ed97e8756a0589252fd3c9e9bfd678972137d5b590c857c667ea2460eeceb` |
| `space-mono.woff2` | Space Mono Regular | 1.003 | OFL 1.1 | 224 | `0b5e67eebaec062513f8cbb839da839d560eb81cd90e1ca7e74ad19d74057441` |
| `syne.woff2` | Syne Regular (variable, wght 400-800) | 2.200 | OFL 1.1 | 222 | `9fbbee5ac33ea6487adba48165c91fc9d734559e860bc93bdc459e49fc38d171` |
| `yellowtail.woff2` | Yellowtail Regular | 001.002 | Apache 2.0 | 215 | `69920f5eafe3a4a2df2a3cb88c21fb02e6d0782d6549503ae289e366ab658a8d` |

### Public-domain piano scores (Mutopia Project): no longer used

Until 2026-12-25 the first Piano style drew progressions and cells derived from 58 public-domain editions of the Mutopia
Project. That style and its library have left the project, and nothing derived from those scores ships.

## Study-only data (nothing of it ships)

The tools that read these are not in the repository any more.

### Groove MIDI Dataset v1.0.0: studied for the feel of the drums

- **What:** about 13.6 hours of drumming, 1,150 MIDI files, played live by ten drummers on a Roland TD-11 electronic kit, with style, tempo and beat-or-fill labels (`info.csv`).
- **Source:** Google Magenta, https://magenta.tensorflow.org/datasets/groove, the MIDI-only archive `groove-v1.0.0-midionly.zip` (3,260,318 bytes, SHA-256 `651cbc524ffb891be1a3e46d89dc82a1cecb09a57c748c7b45b844c4841dcc1e`).
- **Licence:** Creative Commons Attribution 4.0 International, as the archive's own `LICENSE` reads ("This work is licensed under the Creative Commons Attribution 4.0 International License").
- **Credit:** Jon Gillick, Adam Roberts, Jesse Engel, Douglas Eck and David Bamman, "Learning to Groove with Inverse Sequence Transformations", International Conference on Machine Learning (ICML), 2019.
- **How it was used:** study only, in November 2026. Averages of velocity and timing by drum and position in the bar, by style and tempo, with no onsets, sequences or per-performance data, informed the drum feel of an earlier version of the generator. No performance, pattern or note sequence from it is in the repository, the packs or the browser.

### POP909, the Nottingham Music Database and the Lakh MIDI dataset: studied for arrangement statistics

- **What and licence:**
  - POP909 (Music X Lab): 909 Chinese pop songs arranged for piano; MIT licence.
  - The Nottingham Music Database (the jukedeck MIDI rendering): 1,036 British and American folk tunes; GPL-3.0.
  - The Lakh MIDI dataset, clean_midi subset (C. Raffel, 2016): CC BY 4.0 for the dataset; the MIDI files themselves are third-party.
- **How it was used:** study only, in December 2026: aggregate numbers (rates, ranges, distributions and counts), and no note sequence, melody or title of any song. Some test bounds and comments cite those numbers (`tests/proof-gate.test.js`). **Nothing of these collections ships.**

### Tracker modules from The Mod Archive: fetched, not used

- **What:** four ProTracker `.mod` files listed under The Mod Archive's public-domain licence, each checked on its own module page ("Licensed under the Public Domain license") before it was fetched, on 2026-11-27: 201827 "10k Reggae Dub" (`10kdub.mod`), 195782 "8-bit Castle" (`8bit_castle.mod`), 32703 "absolute xtc" (`absolu.mod`) and 33325 "allsorts!" (`allsort.mod`).
- **Use:** none. Nothing in the product comes from them.
