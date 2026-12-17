'use strict';

///////////////////////////////////////////////////////////////////////////////
// hash.js - the random numbers behind a song's subtle variation
//
// A draw is computed from the song's seed and the draw's own position, never from a running
// sequence, so adding a purpose or an instrument changes no draw that already exists.
// THIS FUNCTION IS PART OF THE SONG FORMAT: its output for given inputs must never change
// (tests/hash.test.js pins recorded values).
//
// Called from: layout.js songLayout.
///////////////////////////////////////////////////////////////////////////////

// the purposes: new ones take new numbers, these are never reused or renumbered
const hashDrop = 0, hashVelocity = 1, hashTime = 2, hashDrift = 3;

// a number from 0 up to, not including, 1
function hashRandom(seed, instrument, step, purpose)
{
    let h = seed ^ 0x9E3779B9;
    h = Math.imul(h ^ instrument, 0x85EBCA6B); h ^= h >>> 15;
    h = Math.imul(h ^ step, 0xC2B2AE35);       h ^= h >>> 13;
    h = Math.imul(h ^ purpose, 0x27D4EB2F);    h ^= h >>> 16;
    h = Math.imul(h, 0x85EBCA6B);              h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
}
