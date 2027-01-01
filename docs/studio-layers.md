# Writing layers for a Studio style

Studio styles build a song from one compatible choice of each hand-written layer. The engine and
the exact pattern format are in `src/generator/studio.js` (read its header first); each style's layers are in
`src/generator/library/studio-<style>.js`.

## The layers

| Layer | Fields |
| --- | --- |
| `loops` | `id, mode` (minor, dorian, major), `feel` (tags), `chords` (4 or 8 numerals, one a bar), optional `home` |
| `hooks` | `id, loops` (ids, all of one mode), `strategy` (`cell`, `groove`, `bones`), `about`, `verse` (or null), `chorus` |
| `pockets` | `id, feel, intro, verse, chorus, fill, break`, optional `lift`: each `{ kick, snare, hat, perc }` drum lines |
| `basses` | `id, feel, verse, chorus`: degrees count from each bar's chord |
| `comps` | `id, feel, verse, chorus, break`: chord rhythms |
| `arps` | `id, feel, full, thin` (or null): `full` plays where the lead rests, `thin` where it sings (8 notes a bar at most) |
| `intros` | `id, enter` (the bar each part comes in), `drums` (which variant), `bass`/`chords` (`verse`, `chorus`, `hold`), `open` (parts whose filter opens), `from`, `lead` (the line of the hook an intro says, in place of the chorus: `verse`; the first verse after it sings `verse2`) |
| `breaks` | `id, chords` (`hold` or `verse`), `bass` (`hold`, true, or none), `arp`, `lead` (recalls the hook's first two bars, or, the draw `sRecall`, its last two or its third and fourth, where they stand as a phrase and fit the break's chords), `drums` (rows), `whole` (true: the chords play their own `break` row for all eight bars, or the row it names, as `'float'`; otherwise the verse's comes back halfway) |
| `forms` | `id, sections`: `[kind, bars]`; a 16-bar `final`, like two of 8, is the chorus again (with the lift's kick where the last one still has `comps.last` and a bass `lift` of its own) and then the lift |
| `palettes` | `name, eq`, and an instrument for each slot, with an optional `level` (its trim) |

**Two chords in a bar:** join them with a plus, `'ii7+V7'`; the second starts on the third beat, and the bass, the chords and the arp
turn with it (degrees count from the chord that is sounding). A `top` line still names one degree a bar, the first chord's.
**Chords that last two bars:** write the numeral twice.

**A `build` section** (`['build', 8]` in a form, before a drop): the tune waits, the bass holds back from halfway, the chords take the
chorus's rhythm and their filter opens. A pocket may have its own `build` variant.
**`rise`** (the library's, a bass line of two bars): the second build's bass plays it from halfway, where the first one's holds. **`bassClear: true`** (the library's): the octave of a bass's root a half step
over a voice of the chord (the low seventh of a major seventh chord) is the fifth in its place.

**A section that names its parts:** a third item in a form's row, for styles built by adding and taking away.
`['groove', 8, { with: 'kick hat bass', play: 'verse', filter: { bass: [.4, .8] } }]`
- `with`: who plays, of `kick snare hat perc bass lead chords arp second`; `thin` is the arp's thin pattern; `fill` lets a drumless section
  have the pocket's fill in its last bar before a drop.
- `play`: whose lines, `verse` (the default), `chorus` or `lift` (the lifts, and the hook's `last`). `bass: 'hold'` and `chords: 'hold'` hold.
- `filter`: a slot's filter from and to over the section, as a share of its own cutoff (never past it). `gain: [from, to]`. `pull: false`: no pullback.
- `variant: 'third'`: a name; the pocket's rows, the bass line, the chord rhythm and the arp's figure (which then starts with the section) a library writes under it are this section's own (Drum and bass's drop after the build). `variant: 'half'`: the pockets' half-time rows, a second verse at half the pace (Drum and bass's `halftime`). `tune` names any of the hook's lines, so also a `third` (8 bars).
- `over: 'last'` or `'break'`: the section stands on `loops.last` or `loops.break` instead of the loop's own chords. Its tune must fit them.  `'close'` (with `tune: 'last'`, four bars): the last chorus's own last four chords, for a soft ending that closes.
- `enter: { perc: 4 }`: a part comes in at that bar of the section. Where the hook has no tune, the arp takes the place of a `lead` or a `second` the
  section names. A last section that names `second` plays `hooks.second` if there is one. `pockets.turn` plays in peaks that name their drums; a fill adds no kick to a section without one.
- Its kind is its name: `groove`, `break`, and `drop`, `chorus` or `final` for the peaks.
- `wide: true`: the section's chords stand higher and further apart, in the library's `registers.wide` (`[lowest, highest, middle, cost of a second low down, cost of an open voicing]`; a cost under 0 asks for
  open ones). Ambient's last chorus.

**Slow styles:** the library's `fade: true` ends on a held chord that dies away, with no drum, or, where it names other `endings` beside (Ambient's are `fade`, `hold` and `run`, drawn about as often), one of those; `pull: null` has no pullback before a chorus;
`tie: true` lets a chord's voice sound on over a bar line when the next bar would only strike it again (a tone two chords share too), keeps its arp in
one octave for a whole section (the one clear of the held pads, where the tune would push half of it onto their keys), and folds a bass note that stands too high; `arpRuns: true` counts an arp's bars from the start of the song, so a figure of 3 bars does not begin again with each section. An
arp or a bass line may be 3 bars long over chords of 4, so the two keep meeting differently. With `tie`, a chord of two bars may be written as two chords on one root (`Imaj9 I6`, `IV9sus4 IV9`): only
the voices that differ move in the second bar, and the bass holds on. `secondHeld: true`: the library's written second voices are all long notes, so strings and pads sing them too.
**`hooks.away`** (4 bars; House, Techno, Synthwave, Drum and bass): the hook thinned and turned another way, written over every one of its loops' `break` chords. An eight-bar break says it in its last four bars, whatever it remembers
before (a groove hook's too: its few words); a section that names its parts asks for it with `over: 'break', tune: 'away'`.
**Words for the middle**: `hooks.again` written over `loops.break`: a break's `lead: 'again'` says it in its last four bars (with `twice: true` a long break opens on its first two bars as well), a section that names its parts with `over: 'break', tune: 'again'`.
**A goodbye**: `hooks.farewell` (2 bars) is written over the loop's second root, a step from home. A section with `tune: 'farewell'` says it in its last two bars; one of eight bars comes back to the chords of bars 3 and 4 there.
**`hooks.bridge`** (4 bars over `loops.break`): a break's `lead: 'bridge'` sings it, so the chorus after the break is the first to say the hook again. `lead` may name any line of the hook. **`hooks.coda`** (4 bars): a soft
ending's own words (`over: 'close', tune: 'coda'`), written over the last four chords of the last chorus. Piano has both for every hook, Chiptune the bridge
(which strikes no first beat: its stop-time break gives that to the band).
**`says: 'echo'`** (a section that names `second`): the second voice says that line of the hook, written out: Ambient's `hooks.echo` (8 bars) answers a first verse in its gaps.
**`duet: true`** (a section that names `lead` and `second`, not a lift): a plain second voice under the tune there, though a written one (`hooks.second`) is kept for later.

A layer goes with a loop when they share a `feel` tag. Every combination the tags allow has to work.

### What makes a song develop (all optional, all worth writing)

- `climb: true`, a section on the last chorus's chords: their top is the loop's `climbTop` (degrees of the pads, `studio-check.js` says which), a line that never comes down, in `registers.high` (as `wide`'s, with a sixth entry `true`: up only). A loop without a `climbTop` opens wide instead.
- **`loops.bpm`**: `[from, to]`, a loop's own tempos inside the style's: a sleepy one is never drawn at a run.
- **`loops.top`**: the line the top of the chords sings, a degree of the key a chord (`'5 7 6 5'`), each a tone the chord is
  voiced with (a chord with a ninth has no root in its voicing). Without it the voicings move as little as they can, and the
  top may never move. **`loops.break`** (4 numerals) and **`breakTop`**: another progression for the break.
  **`loops.close`**: one numeral, the last chorus's last bar, where the loop's own last chord does not lead home. **`loops.pedal: true`**: the bass waits on the home note for a first verse's four bars before the voice.
- **The tune over its chords**: a voice of the chords above the tune goes an octave down or rests; one on the very key the tune holds (an eighth and a half or longer) goes an octave down too, or leaves that
  tone to the tune where three other voices stay. So a tune may be written on chord tones without vanishing into the pads.
- **`hooks.last`** (2, 4 or 8 bars): how the tune ends the last chorus, over its last bars. It may peak a third above the
  register. **`hooks.again`** (2, 4 or 8 bars): how it ends the choruses between the first and the last, or sings all of them (a `groove` hook too, which may have a word in its `verse`). **`hooks.verse3`** (4 or 8 bars): the line of
  a later verse in a style whose first verse sings verse2 already (`verseLate`). **`hooks.verse2`**: the line of
  every verse after the first, and of the second half of a first one of eight bars or more, in a form that names its parts, where `verse` is a riff of four bars or two. A verse of four bars whose words stop after two borrows the other verse's third and fourth. **`hooks.basses`**, **`hooks.arps`**: the only basses, the only arps it is drawn with (an arp written as its reply).
- **`basses.walk: true`**: a line, as long as the loop or as its first four bars, that leads to each next root. It keeps its place in the loop wherever it comes in. **Over chords it was not written over** (the loop's second four, a `last`, a
  break's own) the engine keeps the rhythm and the degrees, gives a second chord in the bar its root on the half, plays a bar that would go under the instrument an octave up, and turns the last step (one on beat four or after) to the next root: a tone of the bar's chord
  a step away, a half step no chord tone rubs, or a fifth. So write four bars over the first four chords, and the loop may answer with four of its own.
- **`comps.lift`** plays from the second chorus on, **`basses.again`** from the second chorus until the last (the same riff with a turn of its own), **`basses.lift`** in the last one, **`pockets.lift`** (`hat` from the second;
  `hat`, `perc`, `kick` in the last). Write new hits, not accents.
- **`loops.last`** (8 numerals, with `lastTop`): the last chorus's own chords, where a tune over them still fits. **`hooks.second`** (4 or 8 bars):
  the last chorus's second voice, written out (degrees of the key, in the lead's octave), in place of the one the engine finds.
- **`loops.chorus`** (4 or 8 numerals, with `chorusTop`): the chords of every chorus and drop, in place of the loop's, so the chorus arrives somewhere the
  verse has not been: start it away from home (VI, IV, III), and let `loops.last` or the verse be the homecoming. The last chorus stands on it too where the loop
  has no `last`. Every tune over the loop must fit it: its `chorus`, `again` (and `last` without `loops.last`); the bass and the chords follow by themselves.
- **`pockets.turn`**: a chorus's last bar where no fill is coming: before a quieter section, and between two drops. A `build` shorter than its pattern plays the pattern's last bars.
- **The bass keeps its shape**: a note of 3 to 6 steps that would stand among the chords is cut to 2 steps, not dropped an octave; a longer one drops. `breaks.bass: 'chorus'` plays the chorus's line.
- **A run of arp keeps running**: an arp note over the tune is left out, but where that would take more than a quarter of a bar of ten notes or more, each
  of them is the figure's next tone under the tune instead. Not with `replies`, `tie` or `hands`.
- **A tune over held pads** needs notes of its own: a `top` that holds the note the tune rests on hides the tune.
- **`pockets.fill2`**: every other fill.
- **`replies: true`** (the library's): the arp's short figure is an answer. It speaks in any bar where the tune leaves its whole span free, first
  verses too, in its written octave. With `hands`, **`arps.short`** is a word of one beat for a bar where the longer one has no room, never straight after another word; and replies in a quarter of a section's bars or fewer are left out. **`arps.lift`** (any library's): the same words with a new ending, from the second chorus.
- **`breaks`** of other kinds: `home: true` stays on the loop's chords; `chords: 'none'` or `'stop'` (one strike a bar); `bass: true` (its verse
  line), `'hold'` or `'stop'`; `beat: 'verse'` (or `'chorus'`) plays the `drums` rows of that pattern in place of the break's.
- **`breaks.twice: true`**: a break whose arp runs still says the tune's second phrase in its second half (without it, the arp has that half).
- **`buildSays: true`** (the library's; Drum and bass, House): once a drop has sung the tune, or where nothing has sung yet, a build says its opening bar in shorter and shorter pieces (a bar, a bar, halves, quarters) and is silent before the drop.
- **`finalArp: .75`** (the library's; every style but Ambient and Piano): how loud the arp runs on under the last chorus's second voice, and room for one more line there. Its notes a half step from that voice are left out.
  **`finalAnswers: true`** (House, Lo-fi, Drum and bass, Jazz-hop, beside `finalArp`: the arp is an answer there, no motor): a word of it is left out where the second voice strikes twice or more while it is said.
- **`awayShort: true`** (House, Synthwave): a break of four bars too says the hook's `away`, not only one of eight.
- **`breaks.tune: 'again'`**: a break remembers that line of the hook in place of its chorus, where the break's chords take its opening bar.
- **`weight: 2`** on any pocket, bass, comp, arp, intro, break or form: drawn twice as often as the others.
- **How a style sounds as a whole** (the library's): **`peakName`**: what its peaks are called, `chorus` (the default) or `drop`. **`master`**: its settings for the master bus, over the engine's; a palette's own `master` and `eq` go over
  these. **`gains`**: `{ verse: [.84, .88] }`, how loud each kind of section starts and ends, in place of the engine's; a section's own `gain` comes before it. **`verseCutoff`** (.82): how far the chords' filter is open in a verse, as a share of
  its cutoff; it opens fully over the last two bars before a chorus. The engine closes the chords' filter further than the number written, though not below a cutoff of .5 (some 1.1 kHz) by itself; **`openChords: true`** (Chiptune) takes the numbers as they are.
- **`touch`** (the library's, .08; 0 for a machine's): how much the tune and the second voice are shaped as a player would: each phrase swells to its top and lets go, a repeated note is said differently, a short one off the beat is lighter.
- **`clearReplies: true`** (Drum and bass, Lo-fi): an answer of the arp's, half of whose notes or more are keys the chords already hold, is said an octave up where the tune rests, the register has room and no chord note rubs.
- **`keyLift`** (`{ by: semitones, share }`): in that share of songs, a last chorus that a break or a build leads into is that much higher, and the ending with it, where no chord is pushed over the bar line and the tune stays in its register.
  It works, but no style uses it.
- **`avoid`** (the library's): pairs of layer ids never drawn together. `--pairs` lists basses that flam with a kick or a stab.
- **`grooveShare`**: how often a song has no tune (.15). **`arpUnder`**: the arp's full run plays in a chorus bar where the tune
  has this many notes or fewer (0: only where it rests). **`verseArp`**: a first verse gets the arp's full run in its second half (and its thin one before that, where the song opens on the verse). **`callBack`**: a later verse whose tune is silent in its fifth and sixth bars calls once more there, in the first verse's words over the same chords. **`bareShare`**: the share of songs whose last chorus opens on the chords and the tune alone (.5 where not said). **`verseSoft`**: how hard a verse's bass, chords and tune are played beside the chorus's. **`verseSoon`**: the voice sings a first verse from its first bar. **`verseLate`**: the voice, late into a first verse, sings `verse2`'s second half. **`finalBare`**: bars the last chorus starts on chords and tune alone, in half the songs that could (the draw `sBare`); where it does not, a chord voice in the bass's lane goes up an octave there, clear of the bass's lift. **`bareSung: true`**: a song drawn with a groove hook never opens so: its few words would leave a hole (a reroll of the tune keeps the draw, so it moves no drum).
- **`endings`** (the library's): the endings it draws from (`sEnd`), in place of all four. `hold`: one kick and the home chord held. `stab`: one bar, home struck short, all together, and
  silence. `run`: the drums stop, the tune says its first two bars once more over the loop's first two chords, held, and then the last chord (under 90 bpm that chord lasts one bar, and a
  song near 2:20 ends held instead). `beat`: the last chord and the last word over two more bars (one under 90 bpm) of the chorus's drums and the verse's bass, which stop on the one.
  `rolled` (one keyboard): the last chord a note at a time, up to the last word. Lo-fi has no stab, Piano `hold` and `rolled`, a `fade` style its fade and any others it names (Ambient: `hold` and `run`).

**The shape's own draws** (`studioShape`) are made after all the others, so adding one moves no other draw. A style has only those its library gives a use to: `sEnd`, how the song ends; `sBare`, whether its last
chorus opens bare; `sRecall`, which words a break remembers; `sWay`, the first of its `ways`; `sMove`, how its filters move; `sPulse`, its pulse; and `sLift`, a last chorus in a higher key (`keyLift`). A reroll of a part keeps them,
Rearrange draws them again, a mutation may change one. Where a song has none of the first three it ends held (or fades, in a `fade` style), its last chorus opens bare, and a break says the tune's first words. `node tools/studio/habits.js [STYLES] [--list]` counts them.

### Arranging: a band that moves on

All optional. Tests: `tests/studio19.test.js`.

- **`verse2`** on a pocket, a bass, a comp: what every verse after the first plays in place of `verse`. A pocket's `verse2` is the whole beat: a row it leaves out is silent (without one,
  a later verse has the verse's beat under the chorus's hats). Its bass plays until halfway, where the chorus's comes in as before. Also in a section that names its parts with `play: 'verse'`.
  `comps: { id: 'x-c1', verse: 'X-......x-......', verse2: '..X-....X---....', ... }`
- **`loops.verse2Top`**: the line the chords' top sings in those verses, so the same chords are voiced another way; **`loops.verse2`**: other chords (as many as the loop's), where every tune over the loop fits them.
  `{ chords: ['i7', 'i11', 'IV9', 'IV9'], top: '5 7 6 5', verse2Top: '3 4 2 3' }`
- **`pockets.mid`**: the rows of every chorus between the first and the last, whatever `again` and `lift` say; rows it leaves out follow them. `mid: { kick: 'X...X...X...X.x.', perc: '..X...X..X....X.' }`
- **`arps.verse2`**: the arp's words under the tune in every verse after the first, in place of `thin`.
- **`arps.again`** (with `replies`): what the figure says in the second chorus, between its first way (`full`) and its `lift`, which then waits for the third. Another rhythm in the same room:
  bar by bar it starts no earlier and ends no later than `full`, since the free bars were chosen for that.
- **`arps.gaps`**: a list of short words, each in its own place of the bar. In a bar where the tune sings but leaves one of those places free (a sixteenth either side), the first that fits is said:
  never before the tune has spoken, never beside another bar of the arp, so not with a `thin` that plays in every bar. They may be several bars long, so the word changes, or rests (a bar of rests in every one of them); one that loses a note to the tune or the chords is not said. Works with `replies` too.
  `gaps: ['. . . . . . . . . . 5 . 1^ . . . | . . . . . . . . . . 5 . 3^ . . .', '. . 5 . 7 . . . . . . . . . . .']`
- **`basses.leads`: 2 or 4** (1: every bar), for a bass that is not a `walk`: in every second (fourth) bar the last step, where there is one on beat four or after and the next chord has another root, becomes a tone that leads
  there: a step from the next root, a fifth, or a half step (from outside the chord it is two steps long at most). Write the riff as usual, with a note late in those bars.
- **`inPlace: true`** (the library's): a part that comes in partway through a section joins its line at the bar the section has got to, not at its first, so a line of four or eight bars keeps its turn at the end.
- **`yields: true`** (the library's): the chords leave the tune its beats. While a tune note sounds, their softer hits (`x`) and single voices rest, up to four steps long; strong hits (`X`), pushes, the first hit of
  each bar, breaks, intros and the last chorus stay. So write what answers as `x`: it is heard where the tune rests. `chorus: 'X-....x-..x-....'` over a tune in the bar's second half plays `X-....x-........`
- **`exit: { part: bar }`** in a section that names its parts: it leaves there, the counterpart of `enter`; a held note is let go at the bar line, and the fill does not bring it back.
  `['groove', 8, { with: 'kick hat bass chords arp', enter: { arp: 4 }, exit: { bass: 6 } }]`
- **`ways`** (the library's): other ways into a chorus than the fill, each the last bar before it. A song draws one (`sWay`, with the shape's draws) and takes the next in the list the second time, so with six of them each
  is in about a third of the songs. `drums`: rows for that bar in place of the pocket's fill (a row left out is silent; no `drums`: the fill); `keep: true`: rows it does not write go on. `bass`: a line of one bar, its last
  step led to the next chord; `chords`: a chord rhythm of one bar (a `P` at the end pushes into the chorus). `playing: true`: its bass and chords only where the section has that part
  already (a break without a floor stays without). `pull`: the step at which a part lets go (bass 8, chords 12, arp 12; those with a line of their own play it out). Out of a
  break the kick still waits for the chorus.
  `stop: true` marks one that leaves its bar all but empty: a tune whose chorus starts late (at step 8 or after) gets the one after next instead, so that the song is not made with two empty bars in a row.
  Rerolling the melody keeps the way, so a new tune that starts late can still bring them about.
  `ways: [{ id: 'fill' }, { id: 'climb', keep: true, bass: '1 - . . 2 - . . 3 - . . 5 - . .' }, { id: 'stop', drums: { kick: 'X...............' }, chords: 'X---............', pull: { bass: 4 } }]`

What the engine does by itself: a first verse has only the thin arp; the choruses have the arp and
the last one the second voice instead (new at the end); the bass moves with a chord that comes in early; a break keeps its kick for the chorus; the
key is one the hook sits in; the ending lands by the tune's last note; an arp keeps one octave while a chord stays, in a four-bar phrase, where it has the room.

## Checks

    node tools/studio/studio-check.js STYLE                       the library's rules and random combinations
    node tools/studio/studio-check.js STYLE --print HOOK-ID       the whole band on one grid, to read
    node tools/studio/studio-check.js STYLE --pairs               basses that flam with a kick or a stab
    node tools/studio/mix-check.js STYLE --palettes               rendered: section levels, part levels, harshness

They are floors against known faults. Passing them does not make a layer good.

## What a hook has to do

- **cell**: a 1-2 bar figure with one unmistakable rhythm, on the same notes at least three times in 8 bars, only the last
  one's tail changed. Long notes against short ones. Never an even run up or down the scale.
- **groove**: no tune. The stabs, the arp or the bass is the hook; the lead says 1-3 notes every other bar at most. (House and Techno have none: their quietest hooks are a word and its answer.)
- **bones**: the rhythm and phrase plan of a public-domain melody, with our own notes over our chords. Say which melody in
  `about`. Nobody should be able to name the tune.

How many notes a bar, how much rest and how long a phrase: the style's row in `tools/studio/rules.js` (Synthwave, House, Lo-fi: three
tenths of the chorus at rest, 1.2 to 3.2 notes a bar, five degrees at most in the first two bars).

**The third chorus before the last** plays the bass's `chorus` and then, from halfway, its `lift` (where the bass has an `again` too), and the chords' `lift`, then `last`: so each has something the one before did not.

**One keyboard** (`hands: { rubato: [lo, hi], ritard, octaves }`, Piano; `octaves: true` doubles the tune's long notes an octave down in the last chorus): every slot is a part of two hands on one piano. `bass` is the left hand's low
line, `chords` its (or the right thumb's) inner notes, `arp` a rolling figure, `lead` the tune, `second` a second voice of the right hand. Its
palettes give each slot `type: 'piano'` and `pedalGroup: 1`. The engine strikes no key twice at once, nor one the tune is holding; puts one pedal
under it all, which lifts at every bar, every chord and wherever the tune steps; lets each four-bar phrase breathe (`rubato`, .02 to .05); slows
into the end (`ritard`); and moves no filter. Drum slots are left out of the palettes, and the pockets are empty rows.

**What two hands do** (each read by its own key; only Piano uses them):
- In a bass line, `1+3^` strikes notes together; `>2 >1` are steps up to the next bar's root and `<2 <1` down to it, a tone of the chord where the scale's own would rub (and always
  before the bar's last eighth); `*` is a rest where the pedal lifts too, so nothing rings on.
- `left`, `right` on a break or on a section that names its parts: the two hands' own lines there, a bass line and a chord rhythm.
- **`seams`** (the library's): how the two hands leave a section, a bar of their own in place of the pattern's last: `{ id, to: 'chorus final', bass, chords, feel }`; `to` names what follows (`chorus`, `final`,
  `soft` for any other). A song uses none twice while it has another. A section without a bass has none.
- `hands.under: 4`: a reply may also speak under a note the tune has held for that many steps, whole or not at all; **`arps.run`**: a longer one for a section's fourth bar, from the first chorus on.
- `hands.thin`: under a tune that moves, the chords are not struck again but ring on (in the last chorus only the soft ones rest); and the last chorus answers in its gaps with the second voice.
- `hands.reach: 16`: what is struck at one moment fits two hands, five notes and so many half steps each: chord notes rest until it does, and a wider pair in the left hand is rolled.

**A tune that stays away too long.** A section that names its parts may say which ending its tune takes:
`tune: 'again'` (or `last`), and with `enter: { lead: 4 }` it sings only its second half. **`pockets.again`**: rows (kick, snare...) for the choruses
between the first and the last. **`pockets.turn`** is played by a verse too, where a break follows. **`lift.snare`** is read by the last chorus.
**`intros.soon: true`**: the groove has spoken, so the first verse sings from its first bar. A named section's second voice moves with the tune on a
struck sound and holds on strings, pads and brass. The song's last word is the home note where that is a step away. Intros are drawn beside the arp
(`avoid` pairs of the two hold).

## Movement, a pulse, and openings that show the beat

**Movement** (`src/generator/studio-moves.js`): the filters of the bass, tune, chords, arpeggio and second voice open and close over a section, with slow
waves, a muffled bar before some choruses, and a phrase's last words thrown into the echo. One row a style in `studioMoves`; it changes no note. The
draw is `sMove` (0: the same song standing still). A library with `hands` has none. On the page: Filter sweeps (`pinned.move` 0, 1, 2) and New filters.
**Space and Swing** (`musicFeel` in `generate.js`): `pinned.space` scales every part's echo and reverb but the kick's and the bass's
(in a library with `hands`, part 4 is the left hand and is scaled as the right one is);
`pinned.swing` (kept with the song as `draws.swung`) is straight, light (as made, where the style swings) or heavy.
**`library.pulses`** (Ambient): `{ id, row, peak }`, a sparse line of clicks from the first verse on, counted from the song's start so that a row of
three or five bars keeps turning; `peak` is for choruses. The draw is `sPulse` (0: none, one song in five). The voice is `tick`. The snare's Euclid
dial plays in its place, over the same bars.
**The bass's Euclid dial** sets when the bass strikes; its notes are chord tones the drawn bass line has reached by then, so another bass is another one there too.
**`intros.mark: true`**: until the kick or the snare states the beat, a soft kick marks it (one and three, or all four where the groove has them). For the
openings that hide the beat in one song of seven or more (`tools/studio/beat.js`). It belongs to the opening alone: another bass, chords or tune leaves
the drums as they are.
**`library.countIn: true`** (Synthwave, House, Techno): in an opening, until the snare comes, a bar whose kick is broken and says nothing after the one gets a
soft kick on three as well, so that one can count along.
**`intros` that sing the chorus** (`enter.lead`, and no `lead`) stand on `loops.chorus` where the loop has one: the same words, the same chords.
**`breaks.hats`** (a bar): where the hats of a break that turns come back in, when that is not at its turn.
**`library.bareShare`** (.5): how many songs of the style begin their last chorus bare (`finalBare`). **`library.callBack: true`** (Ambient): a later verse with nothing in its
fifth and sixth bars calls once more there, in the first verse's words.
