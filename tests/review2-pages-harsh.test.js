'use strict';

// The pad only a pumping song has is measured for harshness like the other parts, and rings no harder than its style lets chords.
const test = require('node:test'), assert = require('node:assert');
const { measure } = require('../tools/studio/harsh.js'), { songWith } = require('../tools/studio/studio-check.js'), { chordLimit } = require('../tools/studio/limits.js');

// (one style for each of the two voices the pad is played on)
for (const [style, type] of [['house', 'warmpoly'], ['techno', 'stringer']])
    test(`${style}: the Pump pad is measured, and is not harsh`, () =>
    {
        const [pad] = measure(songWith(style, {}, 1001, { pump: 1 }).song, ['pad']);
        assert.ok(pad, 'the pad was not measured');
        assert.strictEqual(pad.type, type);
        assert.ok(pad.ring <= chordLimit(style), `rings at ${pad.ring.toFixed(1)}, over ${chordLimit(style)}`);
    });
