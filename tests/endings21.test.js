'use strict';
// Overnight 21: one song in five let its tune end on the fifth of the last chord, a question where an answer belongs. The last word now
// falls home from there, or climbs home where the tune's lane has room; the third may stand (a soft close).
const test = require('node:test'), assert = require('node:assert/strict');
const { P, seeded } = require('../tools/studio/studio-check.js'), habit = require('../tools/studio/habits.js'), mod = (a, n) => ((a % n) + n) % n;

test('the tune\'s last word is seldom the fifth', () =>
{
    for (const style of ['synthwave', 'house', 'lofi', 'dnb', 'jazzhop', 'chiptune', 'piano', 'ambient'])
    {
        let n = 0, open = 0;
        for (let seed = 1; seed <= 40; ++seed)
        {
            const end = habit.read(P.generate(style, {}, seeded(seed))).pop(), late = slot => end.of(slot).sort((a, b) => a.at - b.at || a.p - b.p), last = late(5).pop();
            // (counted from the last chord's own root, which the bass has: a song may end on another chord than its key's)
            const at = last && Math.max(...late(4).map(x => x.at)), root = last && late(4).find(x => x.at == at);
            root && (++n, open += mod(last.p - root.p, 12) == 7);
        }
        assert(n >= 24, `${style}: ${n} last words`), assert(open <= n*.08, `${style}: ${open} of ${n} songs end on the fifth`);
    }
});
