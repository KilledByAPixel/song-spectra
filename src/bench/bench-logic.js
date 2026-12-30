'use strict';

///////////////////////////////////////////////////////////////////////////////
// bench-logic.js - what the bench decides without its page: where a place in a song goes when its sections move
//
// Called from: src/bench/bench.js, tests/review-bench.test.js.
///////////////////////////////////////////////////////////////////////////////

// a place in a song (in beats) once its sections are in another order. from, to: how long each is, in beats, in the order it had and in the one it has now;
// ids: for each section of the new order, which one of the old it is; back: from the new order to the old (an undo). A section taken out: the place stays.
// The end ringing out is past them all
function benchPlaceMoved(beat, from, to, ids, back = false)
{
    const startOf = (list, n) => list.slice(0, n).reduce((a, b) => a + b, 0);
    let i = 0;
    while (i < from.length && beat >= startOf(from, i + 1)) ++i;
    const now = i == from.length ? to.length : back ? ids[i] : ids.indexOf(i);
    return now < 0 ? beat : beat + startOf(to, now) - startOf(from, i);
}

// how many beats on the song showing has the place that sounds, when another state of the song (next) is shown in place of one (was). beat: the place in the
// song playing (playing: the one it was baked for, which plays on until the next is baked); shifted: how many it was; ids, back: benchPlaceMoved's, if the
// sections moved. The song playing is itself again (an undo): it is where it is, whatever has been said since
function benchShift({ beat, shifted, playing, was, next, ids, back })
{
    const beatsOf = s => s.order.map(k => s.sections[k].bars*(s.beatsPerBar || 4)), same = (a, b) => a.order.join() == b.order.join() && beatsOf(a).join() == beatsOf(b).join();
    return same(playing, next) ? 0 : ids ? benchPlaceMoved(beat + shifted, beatsOf(was), beatsOf(next), ids, back) - beat : shifted;
}

if (typeof module == 'object')
    module.exports = { benchPlaceMoved, benchShift };
