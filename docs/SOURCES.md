# Sources

Every fetched or shipped third-party asset and reference, per Pass 3 §5. Only MIT-licensed third-party software
and CC0/PD assets are allowed (study-only data excepted: it was read for statistics, and nothing of it ships). Raw downloads live in `tools/.cache/` (git-ignored); only the
transformed, shipped output is committed.

Fields per entry: source URL, pinned commit/revision, exact path, stated licence text,
provenance, source SHA-256, transform script, output SHA-256, intended use.

## Software

| Component | Licence | Notes |
|---|---|---|
| All other code in this repository | AGPL-3.0-only, with the attribution term in README.md (LICENSE) | written for this project; the songs it makes are CC0 (OUTPUT.md) |
| DSP topologies (Cytomic TPT SVF, IMA-ADPCM) | published algorithms, implemented independently here (our code, AGPL-3.0-only) | no third-party code copied |
| The kit voices, boom (808-style bass drum) | published research, implemented independently (our code, AGPL-3.0-only) | after K. J. Werner, J. S. Abel and J. O. Smith, "A Physically-Informed, Circuit-Bendable, Digital Model of the Roland TR-808 Bass Drum Circuit", DAFx 2014; the simple resonator in `synth.js` is our approximation, not that paper's model (overnight 3) |
| The gated reverb (comb and allpass network) | published algorithm, implemented independently (our code, AGPL-3.0-only) | M. R. Schroeder, "Natural sounding artificial reverberation", JAES 1962 (overnight 3, `effects.js effectGateSteps`) |
| PolyBLEP (band-limited hats) | published algorithm, implemented independently (our code, AGPL-3.0-only) | V. Välimäki et al., polynomial band-limited step; already used by the synth voices |
| Style knowledge (docs/gates/style-*.md) | read only, paraphrased | the music-composition skills by Terry Jia (read for general technique; no text or quoted book passage is reproduced) |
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
  size, git SHA-1 and SHA-256 of all 154 files. Combined hash (SHA-256 over the "sha256  path
" lines in path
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
  6. The data is encoded as PCM16 (the reference) or IMA-ADPCM 4-bit (the shipping candidate), in the `.mgpk`
     format (`docs/pass-3-contracts.md` §6).

  Measurements and checks are in `docs/gates/pass-3-piano-samples.md`.
- **Output:** **`packs/piano-upright.mgpk` ships** (2026-11-23, on the owner's word after listening on the
  piano bench). Neither candidate passed the noise check declared before measuring (see the gate report), so
  the run left `packs/` empty. The owner judged the IMA-ADPCM `upright` pack good by ear, and their verdict
  overrides that check. The shipped file is byte-identical to the cached candidate:
  SHA-256 `be0dd48ff68cb26b0b25022591a381866dce11bcf8bc3906510e2a2448762d4a`. The candidates, in the git-ignored cache:

  | Pack | Size | SHA-256 | FNV-1a |
  |---|---|---|---|
  | `tools/.cache/packs/piano-upright-ima4.mgpk` (shipped: `--ship` copied it to `packs/piano-upright.mgpk`, byte-identical) | 1,456,468 bytes | `be0dd48ff68cb26b0b25022591a381866dce11bcf8bc3906510e2a2448762d4a` | `896c0159` |
  | `piano-upright-nr1-ima4.mgpk` | 989,764 bytes | `3cf040276c7afdddd72234a9b1957f11ec2521472ed3e63bb20f611c642a7de7` | — |

  The PCM16 references are `48106105…3093a87` (upright) and `29bf5f4f…3e9c6fb` (nr1).
- **Intended use:** the sampled voice of the rev-2 piano (`pack: "upright"`), loaded with `fetch` from `packs/`
  and never inlined into `player.js`. It also provides the owner's A/B comparison WAVs in
  `renders/pass-3/piano-samples/` (git-ignored).

### CC0 orchestral samples — VSCO-2 Community Edition (Overnight 4)

**Removed in Overnight 9:** `strings.mgpk`, `timpani.mgpk` and `horn.mgpk` no longer ship (no style draws
them); this section is their record. The packs that ship are the ones in `packs/`.

- **Source:** https://github.com/sgossner/VSCO-2-CE, the same pinned commit as the piano
  (`440300901dfe9275fd84e0b7763af1f8443ae62e`), fetched by `tools/fetch-sources.js` into `tools/.cache/vsco2-orch/`
  (git-ignored). Each file is checked against its git blob SHA-1 in the pinned tree; `files.json` there lists every
  path, size, SHA-1 and SHA-256 (485 files, 434 MB; combined SHA-256
  `0d7f2996dfd49900b1424531a88350fbaa55d2917b9e43fe256079d142ec38b8`). The fetch reads the repository `LICENSE`
  first and stops unless it is the CC0 1.0 text.
- **Folders fetched:** the violin, viola and cello sections' sustained (`susVib`/`susvib`), spiccato and pizzicato
  notes; `Percussion/Timpani` (hits and rolls); `Brass/F Horn` sustained and staccato. Plus `LICENSE`, `README.md`,
  `Readme.txt`. Nothing else.
- **Stated licence:** CC0 1.0 Universal (the repository `LICENSE`, quoted in the piano entry above). The readme's
  requests (do not sell the samples on their own; credit Versilian Studios / Sam Gossner) are honoured here.
- **Approved:** by the owner on 2026-11-26, before the run (`docs/plan-overnight-4.md`), as candidates: each pack
  is one commit, so either can be dropped after listening.
- **Transform:** `tools/build-pack.js` (reusing `tools/build-piano-pack.js`'s reading, pitch measurement,
  resampling and encoding):
  1. The pitch map from the file names (this library writes octaves with C3 = middle C), every sample's pitch
     measured and required within 50 cents of it (strings: the partial tracker; timpani: the principal mode,
     the strongest peak 50–300 Hz of the soft hit).
  2. Mono: R delay-aligned to L, then (L+R)/2. Trimmed 2 ms before the onset; resampled to 24 kHz.
  3. Strings: a sustain loop in the steadiest 1.6 s starting by 2.5 s, its end chosen by waveform correlation
     less a level-difference penalty, the 150 ms before `loopEnd` crossfaded with the 150 ms before `loopStart`;
     nothing after `loopEnd` kept. Timpani: 3 s with a 0.5 s fade.
  4. Each layer stored at its own scale, with one gain per layer bringing each zone to one loudness.
  5. IMA-ADPCM 4-bit, the `.mgpk` format with the optional `loopStart`/`loopEnd` per layer (Overnight 4).

  Checks are in `docs/gates/overnight-4-packs.md`.
- **Output** (the ima4 candidates, copied by `--ship`):

  | Pack | What | Size | SHA-256 | FNV-1a |
  |---|---|---|---|---|
  | `packs/strings.mgpk` | violin, viola and cello sections, sustained with vibrato: 16 zones (MIDI 36–86 roots, cello below G3, viola to C4, violins above), 2 layers (soft, loud), looped | 1,230,136 bytes | `c543f1a22a38622dabcaa19037df8502108c8a56a499d1c3ef803ff931563469` | `84f13466` |
  | `packs/timpani.mgpk` | five drums (principal modes MIDI 41, 47, 49, 52, 55), 2 layers, one-shot | 355,032 bytes | `3ea5206a261eb6cd1086c5f7c8e71eba5d5b4c57c1a0e0db8edc569e7819fad4` | `52c94913` |
  | `packs/horn.mgpk` | the F horn sustained: 8 zones (MIDI 36–60 roots, to C5), 2 layers, looped | 694,784 bytes | `febada4fa29e2d6668022b479331ba97ef01273ca23c9805a3b1127ab1a22311` | `52687ac9` |
- **Intended use:** the `orchstrings`, `timpani` and `horn` instrument types (`synth.js`), fetched by a page the first
  time a song uses them (`musicWantPacks`, `playback.js`); each falls back to a synthesized voice without its
  pack.

### CC0 kit samples — VCSL (Overnight 4)

- **Source:** https://github.com/sgossner/VCSL (Versilian Community Sample Library), pinned at
  `c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e` (2026-01-14, the newest when fetched), fetched by `tools/fetch-sources.js`
  (`vcsl-kit`) into `tools/.cache/vcsl-kit/`: the folders `Membranophones/Struck Membranophones/Snare Drum, Modern 1` and
  `Idiophones/Struck Idiophones/Hi-Hat Cymbal`, plus `LICENSE` and `README.md` (46 files, 20 MB; combined SHA-256
  `eba3311975465f443d39d50e2626fb6a9c6595f97af66a345612fde2a2a949ea`). Each file checked against its git blob SHA-1.
- **Licence:** the repository `LICENSE` is the CC0 1.0 text (checked in the download before anything else was fetched);
  the README says the collection "is under a Creative Commons 0 license". Approved by the owner on 2026-11-26.
- **Transform:** `tools/build-pack.js` (DRUM packs): one zone at the drum's own pitch, the velocity layers (snare with
  its wires on: `Snare2_HitSN_v3/5/7/9`; closed hat `HiHat_HitC_v1..v4`, round robin 1), mono, 24 kHz, trimmed with a
  fade, each layer at one loudness, IMA-ADPCM; the level set to the synthesized voice's, its fallback.
- **Output:**

  | Pack | Size | SHA-256 | FNV-1a |
  |---|---|---|---|
  | `packs/kitsnare.mgpk` | 61,216 bytes | `e981c2d02e48a8f2347db0ca2dcfb410d582b1c0e3af767a7726445e90c34363` | `54f068e1` |
  | `packs/kithat.mgpk` | 32,244 bytes | `8321b0eed5486ea7a1b45f7a4e8b9de4b6080ea47fbee88200b9b4f554675b02` | `1b255ef2` |
- **Intended use:** the `kitsnare` and `kithat` types (`synth.js`), Lo-fi's studio kit (`band.js` bandKits).

### CC0 mallets, kalimba, cymbal and FM piano samples — VCSL (Overnight 9)

- **Source:** https://github.com/sgossner/VCSL, the kit packs' pinned commit `c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e`
  (the tree read from the cached complete pinned tree, `tools/.cache/vcsl/tree.json`; files from raw.githubusercontent.com
  at that commit), fetched by `tools/fetch-vcsl-o9.js` into `tools/.cache/samples-o9/vcsl/` (git-ignored), single files
  rather than whole folders. Each file checked against its git blob SHA-1; `files.json` there lists path, size, SHA-1 and
  SHA-256 of all 118 files fetched (139 MB; combined SHA-256 `fe253861fe59a7fc95d0cd62a4265d11e36c18ab844dc7a8b2a5a50b20ea5da5`),
  43 of which were measured and not used (the Tanzanian kalimba, compared and not chosen; spare FM piano keys and
  duplicate kalimba tines; one cymbal hit). Fetched 2026-12-06.
- **Exact paths used:** `Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/` (F2, C3, G3, D4, A4, E5; v1, v2),
  `Idiophones/Struck Idiophones/Marimba/` (outrigger; C2, G2, B2, F3, C4, G4, B4; soft, loud),
  `Idiophones/Struck Idiophones/Glockenspiel/` (G4, C5, G5, C6, G6, C7; soft, medium),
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
- **Source SHA-256 of the files used** (75; combined SHA-256 over these lines in path order
  `3c4c74d0443ffa1ed40554903217eb671ded86c6f7f2f32b2efe73bcc194b65c`; each pack's manifest also lists its own under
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
635f898e0bcb6975b96b18efd9c896f6f1b97ff12174a339ada4814e49675660  Idiophones/Struck Idiophones/Glockenspiel/glock_medium_C5_01.wav
e942cbf502cf6731df2925945fe3234c876cb63f047d91007b6929887f9e4904  Idiophones/Struck Idiophones/Glockenspiel/glock_medium_C6_01.wav
b2ecbe0e60c983bbfaa49a1f45f8a11559f7dba27b8c8a032eb2cb7366a36910  Idiophones/Struck Idiophones/Glockenspiel/glock_medium_C7_01.wav
6c4649b13e24fa01e4634edad8fe8edf18aef33facc5d49fe53097b376bac4da  Idiophones/Struck Idiophones/Glockenspiel/glock_medium_G4_01.wav
7045c0ef7260e2f1ad11a64406cf7575ed898d1207a91104d33d78caefac63e4  Idiophones/Struck Idiophones/Glockenspiel/glock_medium_G5_01.wav
a2ba94e59119cd5272c1161fc8b8fbfb94c7b44de45a9a6cc5973b1c332103af  Idiophones/Struck Idiophones/Glockenspiel/glock_medium_G6_01.wav
4fa149e6f224557df5fab98ad660a8f192bc6fbf2556077dd1089509bf4424e2  Idiophones/Struck Idiophones/Glockenspiel/glock_soft_C5_02.wav
e0fdb3a134ee828530c654db7f94b04f94272984938875b0d5535ec40c658324  Idiophones/Struck Idiophones/Glockenspiel/glock_soft_C6_01.wav
68d823a0deffef138d4ed583bd027b9932643a630064274e73d67a644385be4c  Idiophones/Struck Idiophones/Glockenspiel/glock_soft_C7_03.wav
cd92f9402c28d3e951dc8d575ce61f0a550b7e316cb6427b1b455ac3aab09000  Idiophones/Struck Idiophones/Glockenspiel/glock_soft_G4_01.wav
73f6a6de89291d0292b303d641444de5e6e1561881f09f6cf20d77f245f7bec3  Idiophones/Struck Idiophones/Glockenspiel/glock_soft_G5_01.wav
b4407b60c2dff43a3a80fe5231beed95caad4d9b8f3f9cdbd80a27642207f35d  Idiophones/Struck Idiophones/Glockenspiel/glock_soft_G6_01.wav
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
  the cymbal 0.5 s, a swell its loudest 0.5 s), no layer peaking past 0.6; IMA-ADPCM 4-bit at 44.1 kHz. Checked by
  `tools/verify-packs-o9.js` (the player's decoder and sampler); details in `.superpowers/overnight-9/packs-report.md`.
- **Output:**

  | Pack | Size | SHA-256 | FNV-1a |
  |---|---|---|---|
  | `packs/vibes.mgpk` | 806,360 bytes | `52e0476aeb0d6adda3c557453586455309c59fd1b32c67c75c9b69abf0032a14` | `a9a74b58` |
  | `packs/marimba.mgpk` | 574,552 bytes | `e31f95a1353430d5fc65c3bfb9ef682c0c7ab19f8b700209120173ea2b9b475b` | `dcf4c1e4` |
  | `packs/glock.mgpk` | 380,952 bytes | `1fb6ce8794d5c0ae638ace65f6305822a945c00b2f9a37a28fd968fe9b5a8657` | `6ee1a5e7` | **Removed overnight 10 (2026-12-08): no style drew it.**
  | `packs/kalimba.mgpk` | 321,112 bytes | `2ea126f654a886cbedf198df5435b5304b108e586edc4472ecd65a60a6e1ba5a` | `3d390f14` |
  | `packs/fmpiano.mgpk` | 1,032,724 bytes | `6b99391826bb69d93284c9349c5fe0b5eed44012599f45c54497a4c06b883b5b` | `8e47b9a2` |
  | `packs/cymbal.mgpk` | 413,644 bytes | `bffb689f3f65c932f38165cdbfc26dc582caf452bd84578031bdf08df0551aae` | `b2221774` |
- **Intended use:** new sampled voices (vibraphone, marimba, glockenspiel, kalimba, FM electric piano; a suspended cymbal
  hit and swell), loaded with `fetch` from `packs/` like the others. Shipped.

### CC0 upright (double) bass samples — VSCO-2 Community Edition (Overnight 10)

- **Source:** https://github.com/sgossner/VSCO-2-CE, the piano's and the orchestral packs' pinned commit
  `440300901dfe9275fd84e0b7763af1f8443ae62e`, fetched by `tools/fetch-sources.js` (its `vsco2-orch` source, one folder
  added: `Strings/Solo Contrabass/Pizz/`) into `tools/.cache/vsco2-orch/` (git-ignored). The fetch read the repository
  `LICENSE` first and checked it is the CC0 1.0 text; every file was checked against its git blob SHA-1 in the pinned
  tree. `files.json` there now lists 525 files, 455 MB (combined SHA-256
  `7c449bdfc637fffbd7ee582e6cb9ec14b1bf4ec2e82b7f3f10d21c3dfec9d003`): the Overnight 4 folders and the 40 contrabass
  files. Fetched 2026-12-08.
- **Exact paths used:** `Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_<note>_v<1|3>_rr<1|2>.wav` at E0, F#0, G0, A#0, C1, D1,
  E1, F#1, G#1, A1, C#2, E2, G#2, B2 (VSCO's octave naming for this folder, measured: its E0 is the open low E, standard
  E1 at 41.2 Hz, so the 14 notes are standard E1 to B3), 28 of the 40 files: v1 and v3 of the six lowest notes that have
  both (E0's two v3 takes instead: its v1 takes have a noise floor at -56 dB), both v1 takes of the rest. Plus `LICENSE`.
- **Stated licence:** CC0 1.0 Universal (the repository `LICENSE`, quoted in the piano entry above). The readme's requests
  (do not sell the samples on their own; credit Versilian Studios / Sam Gossner) are honoured here.
- **Provenance:** Versilian Studios Chamber Orchestra 2, Community Edition (Sam Gossner), a solo contrabass played
  pizzicato. Sources are 44.1 kHz, 16-bit, stereo.
- **Approved:** found before the run and approved in `docs/plan-overnight-10.md` ("Upright bass sourcing"): plucked, a
  sample at most 4 semitones from every key E1 to G3, at most 2 dynamic layers, every file used with a noise floor at or
  under -60 dB (the quietest 50 ms that is not digital silence: -68 to -94 dB).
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
  DC, ends, tails, levels and peaks as `tools/verify-packs-o9.js`. Report: `tools/.cache/samples-o10/dbass-report.json`;
  audition strip: `renders/overnight-10/packs/dbass.wav`.
- **Output:**

  | Pack | Size | SHA-256 | FNV-1a |
  |---|---|---|---|
  | `packs/dbass.mgpk` | 639,500 bytes | `e003d037f549207ee13bb2ed71bb29ab54189d00a80dda7545fe79ad5c0ddd2e` | `c8857dec` |
- **Intended use:** the `dbass` instrument type (`synth.js`), Jazz-hop's upright bass, loaded with `fetch` from `packs/`
  the first time a song uses it (`musicWantPacks`, `playback.js`); it plays a warm DSP pluck until then. Shipped.

### The measured piano's table (Overnight 4)

- **What:** `src/player/piano-table.js`, numbers measured from the same CC0 VSCO-2 CE "Upright Piano" recordings as
  `packs/piano-upright.mgpk` (above), by `tools/piano-measure.js`: per recorded key (23) and dynamic (3), the tuning,
  the stiffness B, each partial's level, and smoothed early and late decay rates. No audio ships; only the numbers.
- **The model** (implemented from the papers, no code copied): the two-stage decay of a piano's coupled strings and
  per-partial modes after Bank, Zambon and Fontana, "A Modal-Based Real-Time Piano Synthesizer", IEEE Transactions on
  Audio, Speech, and Language Processing 18(4), 2010; the stiffness check against Rigaud et al.'s inharmonicity curve
  (DAFx-11), which the measurement matches at A4 (B about 7e-4).

### Public-domain piano scores (Mutopia Project): the Piano style's skeletons

- **Also used by the band styles (Overnight 5):** the same curated cells, as the `cells` melody method (`src/generator/blocks.js`): Synthwave, Lo-fi and Ambient draw a lead from them (Adventure did too, before it was retired) in about one song in five. No new source.
- **Source:** the Mutopia Project (https://www.mutopiaproject.org), a library of free scores typeset in LilyPond.
  Mutopia licenses each edition separately: some are dedicated to the public domain, others are CC BY or CC BY-SA.
  **Only editions whose listing states "Public Domain" are used.** The composer's dates alone are not enough.
- **Selection:** `tools/pd-piano-list.json`, scraped 2026-11-23 from Mutopia's piano listing (`make-table.cgi?Instrument=Piano`).
  It keeps solo-piano pieces ("for Piano") licensed Public Domain: 259 of 788 piano-tagged pieces.
- **Fetched:** each piece's MIDI file, which LilyPond generates from the score. They are stored in `tools/.cache/pd-piano/`
  (git-ignored) by `tools/fetch-pd-piano.js`, with each file's SHA-256 and listing entry in `index.json`.
- **Transform:** `tools/midi.js` (a bounded MIDI reader) and `tools/pd-skeletons.js` derive bar chords as numerals, 8-bar
  progressions with their cadences, two-bar melodic cells as chord tones and scale steps, and left-hand patterns.
  `tools/pd-library.js` then curates them (its header states the fixed rules) into `src/generator/library/piano-pd.js`.
  These are skeletons, not the pieces: a cell is realized over the song's own chords in its own key.
- **Intended use:** progressions, hooks and accompaniments for the Piano style's lyrical writing, alongside the
  reviewed authored library. No score text, recording or typeset image is shipped.
- **Pieces whose skeletons ship** (58, across library/piano-pd-1.js, the frozen first round, and library/piano-pd.js; the combined SHA-256 over their "sha256  id.mid" lines in id order is
  `5eda7cd67c1073b0ca65a99d40d45b7bcd427241420f9d57a28dc81fccd19059`):

| Mutopia id | Composer | Title | Licence | MIDI SHA-256 |
|---|---|---|---|---|
| 37 | E. Satie | Gymnopédie No. 1 | Public Domain | `09ce7337b4bf42ba…` |
| 98 | G. F. Handel | Sonatina in B-flat Major | Public Domain | `92d59f554dfc5fb6…` |
| 202 | J. F. F. Burgmüller | La Candeur | Public Domain | `ad185dbf3cb7e3e1…` |
| 215 | J. F. F. Burgmüller | Progrès | Public Domain | `d28e280d333d8a97…` |
| 216 | J. F. F. Burgmüller | Le Courant Limpide | Public Domain | `9547c21afbaa004c…` |
| 219 | J. F. F. Burgmüller | La Petite Réunion | Public Domain | `c88010cace8858c3…` |
| 225 | J. F. F. Burgmüller | La Styrienne | Public Domain | `99052280f7e0895f…` |
| 228 | J. F. F. Burgmüller | Douce Plainte | Public Domain | `c2ae841112f76ee0…` |
| 232 | F. Kuhlau | Sonatine I - Allegro | Public Domain | `d105169497a3bf92…` |
| 296 | L. V. Beethoven | Sonata No. 8 “Pathétique” (3rd Movement: Rondo) | Public Domain | `e0e27f158b9eac07…` |
| 341 | P. I. Tchaikovsky | Doumka | Public Domain | `4e84c44e348f9372…` |
| 356 | W. A. Mozart | Piano Sonata in C Minor - KV. 457 (1st Movement) | Public Domain | `2361be7e5ad57016…` |
| 358 | W. A. Mozart | Piano Sonata in C Minor - KV. 457 (3rd Movement) | Public Domain | `8854cb50a05e3704…` |
| 449 | J. Ascher | Alice, Where Art Thou? | Public Domain | `e664871b96729064…` |
| 471 | F. F. Chopin | Prelude: Op. 28, No. 15 | Public Domain | `bb9532e59bee378a…` |
| 482 | S. Joplin | Solace | Public Domain | `21ef2b529c4cb2bf…` |
| 498 | L. V. Beethoven | Rondo A Capriccio | Public Domain | `1f628f2abf5b0c19…` |
| 535 | J. Brahms | 2. Intermezzo | Public Domain | `70a6fc324bbc38b0…` |
| 592 | F. Mendelssohn-Bartholdy | Lied Ohne Worte - Opus 53, No. 5 - Volkslied | Public Domain | `83acfe599f76c69f…` |
| 608 | J. P. Sousa | Hail to the Spirit of Liberty | Public Domain | `53839a27c170593d…` |
| 609 | J. P. Sousa | Hands across the Sea | Public Domain | `b0982329d41c10e2…` |
| 611 | J. Blumenthal | Les Deux Anges | Public Domain | `c5c02e67141bcc5e…` |
| 623 | J. P. Sousa | The Gladiator | Public Domain | `6d0178de91290621…` |
| 626 | J. P. Sousa | The Stars and Stripes Forever | Public Domain | `73e75e76c0708dbe…` |
| 681 | Yaniewicz | Les Lanciers | Public Domain | `a8d2e98dde3aada8…` |
| 776 | L. V. Beethoven | Sonata No. 20 (1st Movement: Allegro, ma non troppo) | Public Domain | `02cd2ff58d6a98c1…` |
| 777 | L. V. Beethoven | Sonata No. 20 (2nd Movement: Tempo di Menuetto) | Public Domain | `bbc781ca46ebd2e2…` |
| 781 | E. Grieg | Wedding-day at Troldhaugen | Public Domain | `668205876de4597a…` |
| 794 | J. Brahms | Waltz No. 15 | Public Domain | `e081ef3fe7023cdf…` |
| 898 | I. M. F. Albéniz | Rumores de la Caleta | Public Domain | `7ab91e79a7d48333…` |
| 904 | L. V. Beethoven | Menuett Op. WoO 82 | Public Domain | `64cf1e5040bb857a…` |
| 906 | L. V. Beethoven | Sonata No. 27 (1st Movement: Mit Lebhaftigkeit) | Public Domain | `1cbb47cc075054c9…` |
| 914 | F. F. Chopin | Etüde C-Dur | Public Domain | `42c52ece86795168…` |
| 937 | L. V. Beethoven | Sonata No. 23 “Appassionata” (3rd Movement: Allegro, ma non troppo - Presto) | Public Domain | `cba2978986da8387…` |
| 955 | L. V. Beethoven | Sonata No. 25 (1st Movement: Presto alla tedesca) | Public Domain | `59e09a0eaa1c049b…` |
| 993 | L. V. Beethoven | Sonata No. 6 (2nd Movement: Allegretto) | Public Domain | `b70d9b70b901c227…` |
| 1006 | J. S. Bach | Chorale setting "Gib dich zufrieden und sei stille" in F major | Public Domain | `e93083ac39271b0b…` |
| 1137 | L. V. Beethoven | Sonata No. 24 (1st Movement: Adagio cantabile) | Public Domain | `0aff5d53da937a86…` |
| 1161 | L. V. Beethoven | Sonata No. 24 (2nd Movement: Allegro vivace) | Public Domain | `28123ebdf880d747…` |
| 1214 | G. Verdi | La Traviata - N1 Introduzione | Public Domain | `c5620935fa35454a…` |
| 1217 | G. Verdi | La Traviata - N4 Streta dell'introduzione | Public Domain | `ca71f6d2893168aa…` |
| 1276 | L. V. Beethoven | Sonata No. 1 (3rd Movement: Allegretto) | Public Domain | `ecb927974554efdf…` |
| 1277 | L. V. Beethoven | Sonata No. 1 (4th Movement: Prestissimo) | Public Domain | `0657fbc873711d6a…` |
| 1379 | W. A. Mozart | Piano Sonata in C Major - KV 309 (1st Part) | Public Domain | `52ef514bf46fd437…` |
| 1402 | G. Verdi | La Traviata - N9 Scena ed aria | Public Domain | `5c1bc33a8ef48765…` |
| 1509 | L. V. Beethoven | Sonata No. 17 (1st Movement: Largo - Allegro) | Public Domain | `9b307607864c5b8d…` |
| 1511 | G. Verdi | La Traviata - N10 Finale del Atto II | Public Domain | `50f1403061e7462e…` |
| 1514 | G. Verdi | La Traviata - N13 Seguito del Finale II | Public Domain | `a658de2394a1523c…` |
| 1516 | G. Verdi | La Traviata - N15 Scena ed Aria | Public Domain | `342842f9156842df…` |
| 1518 | G. Verdi | La Traviata - N17 Scena e duetto | Public Domain | `969414b5aa1b0529…` |
| 1613 | J. S. Bach | Minuet in C minor | Public Domain | `197d23ad4db1d3d6…` |
| 1622 | J. S. Bach | Aria “Warum betrübst du dich” | Public Domain | `ca9a940503121e00…` |
| 1628 | E. Grieg | Lualåt (The Mountaineer's Song) | Public Domain | `d888ea9380bc941e…` |
| 1693 | F. F. Chopin | Fantaisie-Impromptu | Public Domain | `b29f6add7473b6e9…` |
| 1777 | C. Debussy | Première Arabesque | Public Domain | `6732dc10799ec0af…` |
| 2012 | C. Hunter | Possum And Taters | Public Domain | `e6bca1f21c1321d8…` |
| 2034 | W. A. Mozart | Fantasy in D minor | Public Domain | `22a84b967a00f9d7…` |
| 2078 | C. Czerny | 160 Eight-Measure Exercises, No. 13 | Public Domain | `2f28a22b1a9ca38c…` |

## Study-only data (nothing of it ships)

### Groove MIDI Dataset v1.0.0 (Overnight 5): studied for the drums' feel

- **What:** about 13.6 hours of drumming, 1,150 MIDI files, played live by ten drummers on a Roland TD-11 electronic kit, with style, tempo and beat-or-fill labels (`info.csv`).
- **Source:** Google Magenta, https://magenta.tensorflow.org/datasets/groove, the MIDI-only archive `groove-v1.0.0-midionly.zip` (3,260,318 bytes, SHA-256 `651cbc524ffb891be1a3e46d89dc82a1cecb09a57c748c7b45b844c4841dcc1e`), fetched by `tools/fetch-groove.js` into `tools/.cache/groove/` (git-ignored), with every extracted file's size and SHA-256 in `tools/.cache/groove/files.json`.
- **Licence:** Creative Commons Attribution 4.0 International, as the archive's own `LICENSE` reads ("This work is licensed under the Creative Commons Attribution 4.0 International License").
- **Credit:** Jon Gillick, Adam Roberts, Jesse Engel, Douglas Eck and David Bamman, "Learning to Groove with Inverse Sequence Transformations", International Conference on Machine Learning (ICML), 2019.
- **How it is used (the user's ruling, 2026-11-27):** study only. `tools/groove-measure.js` reads it and writes derived statistics (`docs/reference/groove-stats.json`: velocity and timing averages by drum and position in the bar, by style and tempo band, with no onsets, sequences or per-performance data); the drum feel tables in `src/generator/styles.js` are rules written from those statistics. `tools/copy-check.js` checks that the generator's two-bar drum patterns do not reproduce a pattern distinctive to one or two of its performances. No performance, pattern or note sequence from it is in the repository, the packs or the browser.
- **The kit map** (written before any performance was read): `tools/groove-map.json`.

### POP909, the Nottingham Music Database and the Lakh MIDI dataset (from December 2026): studied for arrangement statistics

- **What and licence**, as recorded by `tools/corpus-stats.js`:
  - POP909 (Music X Lab): 909 Chinese pop songs arranged for piano; MIT licence.
  - The Nottingham Music Database (the jukedeck MIDI rendering): 1,036 British and American folk tunes; GPL-3.0.
  - The Lakh MIDI dataset, clean_midi subset (C. Raffel, 2016): CC BY 4.0 for the dataset; the MIDI files themselves are third-party.
- **How it is used:** study only. The files sat in the git-ignored `tools/.cache/corpus`; no fetch tool is committed.
  `tools/corpus-stats.js` reads them and writes aggregate numbers only (`docs/reference/arrangement-stats.json` and
  `.md`; the judge's `tools/judge/tune-model.json`, interval counts): rates, ranges, distributions and counts, no note sequence, melody or title of
  any song. Some test bounds and comments cite those numbers. **Nothing of these corpora ships.**

## Draw-from reference data (public domain; nothing ships yet)

### Tracker modules from The Mod Archive (Overnight 5)

- **What:** ProTracker `.mod` files listed under The Mod Archive's public-domain licence, each checked on its own module page ("Licensed under the Public Domain license") before it was fetched, and read by `tools/mod.js`. Fetched by `tools/fetch-modarchive.js` into `tools/.cache/modarchive/` (git-ignored), with each page, file, size and SHA-256 in its `files.json`.
- **Fetched 2026-11-27 (4 modules):** 201827 "10k Reggae Dub" (`10kdub.mod`, SHA-256 `4ef12d71…11b7`), 195782 "8-bit Castle" (`8bit_castle.mod`, `425d66d4…418c`), 32703 "absolute xtc" (`absolu.mod`, `7e8bcfb9…aaa6`), 33325 "allsorts!" (`allsort.mod`, `a421cbb3…f4fe5`). The listing's later pages were not reached (its page parameter seems to be something else); a later run can find more.
- **Use:** none in the product yet. Public domain may be drawn from directly (the user's ruling, 2026-11-27); any use will be recorded here.
