'use strict';

///////////////////////////////////////////////////////////////////////////////
// bench-logic.js - what the bench decides without its page: what a key press does, and where a place in a song goes when its sections move
//
// Called from: src/bench/bench.js, tests/review-bench.test.js.
///////////////////////////////////////////////////////////////////////////////

// a key pressed anywhere but in a field: { act: 'undo', 'redo', 'toggle', 'randomize' or 'mutate', ours: the browser must not have it too }, each only if so.
// onButton: the keyboard is on a button, and Space is its own. (Ctrl, or Cmd as on a Mac. A key held down acts once, but for undo and redo, which step on)
function benchKey({ key, code, ctrlKey, metaKey, shiftKey, altKey, repeat }, onButton = false)
{
    key = key.toLowerCase();
    if (altKey)
        return {};
    if (ctrlKey || metaKey)
        return key == 'z' ? { ours: true, act: shiftKey ? 'redo' : 'undo' } : key == 'y' ? { ours: true, act: 'redo' } : {};
    if (code == 'Space')
        return onButton ? {} : repeat ? { ours: true } : { ours: true, act: 'toggle' };
    const act = !repeat && { r: 'randomize', m: 'mutate' }[key];
    return act ? { act } : {};
}

// what a control with the focus keeps from the page (tag, type: the element's; keyed: the keyboard brought the focus there, or is working it): 'all', a field
// typed in and a list, whose letters choose; 'space', a button or a box the keyboard is on; '' after a mouse, and for a slider, which has no use for these keys
function benchKeeps(tag, type, keyed)
{
    return /^(SELECT|TEXTAREA)$/.test(tag) || tag == 'INPUT' && !/^(range|checkbox)$/.test(type) ? 'all' : keyed && /^(BUTTON|SUMMARY|INPUT)$/.test(tag) && type != 'range' ? 'space' : '';
}

// a key pressed on the timeline, the same way: act: 'pick' or 'move' (step: which way), 'copy', 'delete' or 'play'. (Held, the arrows go on)
function benchTimelineKey({ key, ctrlKey, metaKey, shiftKey, altKey, repeat })
{
    const step = { ArrowLeft: -1, ArrowRight: 1 }[key], mod = ctrlKey || metaKey;
    if (step)
        return mod || altKey ? {} : { ours: true, act: shiftKey ? 'move' : 'pick', step };
    const act = mod && key.toLowerCase() == 'd' ? 'copy' : { Delete: 'delete', Backspace: 'delete', Enter: 'play' }[key];
    return !act ? {} : repeat ? { ours: true } : { ours: true, act };
}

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
    module.exports = { benchKey, benchKeeps, benchTimelineKey, benchPlaceMoved, benchShift };
