'use strict';

// Timing for the tests that hold the player to a time. Other programs hold a run up for a moment, so a run
// that looks slow is timed again and its best time counts: what is slow in itself is slow every time.

// the best time of up to `tries` runs, in ms, stopping at the first within the limit: { ms, result }
function bestTime(limit, run, tries = 3)
{
    let best = Infinity, result;
    for (let k = 0; k < tries && best >= limit; ++k)
    {
        const t = performance.now();
        result = run();
        best = Math.min(best, performance.now() - t);
    }
    return { ms: best, result };
}

// how long each slice of a bake took
function slices(song, bake)
{
    const steps = bake(song), took = [];
    for (let done = 0; !done;)
    {
        const t = performance.now();
        done = steps.next().done;
        took.push(performance.now() - t);
    }
    return took;
}

// The longest slice, each slice's best time of up to five runs counted (two, and more only while one still looks slow).
// On a busy machine dozens of a song's 10,000 slices take 25 to 250 ms by the clock and no processor time at all, and
// now and then the same one twice.
function worstSlice(song, bake)
{
    let best = slices(song, bake);
    for (let run = 1; run < 5 && (run < 2 || Math.max(...best) >= 40); ++run)
    {
        const took = slices(song, bake);
        if (took.length != best.length)
            throw new Error('the same song bakes in the same slices');
        best = best.map((t, i) => Math.min(t, took[i]));
    }
    return Math.max(...best);
}

module.exports = { bestTime, slices, worstSlice };
