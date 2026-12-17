'use strict';

// A generated song without the ending the generator added after the loop (after overnight 2):
// its last section when it is the ending, loopEnd, and the patterns only that section used
// (added last, so every other pattern keeps its index). For the gates that compare a song with
// what its style made before (tests/pass3.test.js): the song up to its
// ending is still exactly that.
function withoutEnding(song)
{
    const s = JSON.parse(JSON.stringify(song));
    if (s.loopEnd === undefined)
        return s;
    const ending = s.sections.slice(s.order[s.loopEnd] ?? s.sections.length).filter(x => x.name == 'ending');
    s.sections = s.sections.filter(x => !ending.includes(x));
    s.order = s.order.slice(0, s.loopEnd);
    delete s.loopEnd;
    const used = new Set(s.sections.flatMap(x => x.patterns.map(p => Array.isArray(p) ? p[0] : p)));
    while (s.patterns.length && !used.has(s.patterns.length - 1))
        s.patterns.pop();
    return s;
}

module.exports = { withoutEnding };
