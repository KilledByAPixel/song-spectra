'use strict';

///////////////////////////////////////////////////////////////////////////////
// styles.js - the nine styles, in the order the pages list them
//
// What a style plays is all in its library (library/studio-*.js), and studio.js makes a song of
// it; here are its name and what the pages show of it.
//
// Called from: generate.js and the pages (through musicStyles).
///////////////////////////////////////////////////////////////////////////////

musicStyles.techno = studioStyle('techno', 'Techno');

// (two hands on one keyboard, on the melodic slots: no drums, no dials)
musicStyles.piano = studioStyle('piano', 'Piano',
{
    parts: ['melody', 'bass', 'chords', 'form'], euclidRows: [],
    rows: [['left', [4], 'var(--bass)'], ['chords', [6], 'var(--pad)'], ['right', [5], 'var(--lead)'], ['figure', [7], 'var(--counter)'], ['voice 2', [9], 'var(--counter)']],
});

musicStyles.synthwave = studioStyle('synthwave', 'Synthwave');
musicStyles.chiptune = studioStyle('chiptune', 'Chiptune');
musicStyles.dnb = studioStyle('dnb', 'Drum and bass');
musicStyles.ambient = studioStyle('ambient', 'Ambient', { lines: 3 }); // (sparser: three melodic lines at most in a section)
musicStyles.lofi = studioStyle('lofi', 'Lo-fi');
musicStyles.house = studioStyle('house', 'Deep house');
musicStyles.jazzhop = studioStyle('jazzhop', 'Jazz-hop');
