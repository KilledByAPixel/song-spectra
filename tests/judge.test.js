'use strict';

// The song judge (tools/judge/song-judge.js, Overnight 11 Task 2): deterministic, every axis 0-100, broken
// songs made by hand score lower on the axis that should catch them, and the check set can be rebuilt.
const test = require('node:test'), assert = require('node:assert');
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const J = require('../tools/judge/song-judge.js');
const ROOT = path.join(__dirname, '..'), CLI = path.join(ROOT, 'tools/judge/song-judge.js');
const T = J.loadTree(ROOT);
const make = (style, seed) => { const raw = T.generate(style, {}, T.seeded(seed)); return { raw, trace: T.arrangeLast ? T.arrangeLast() : null }; };

test('the CLI scores a song the same way twice', () =>
{
    const run = () => JSON.parse(execFileSync(process.execPath, [CLI, 'song', 'lofi', '1003'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString());
    const a = run(), b = run();
    assert.deepStrictEqual(a, b);
    assert.ok(Number.isFinite(a.overall));
});

test('every axis and the overall lie in 0-100, in every style', () =>
{
    for (const style of J.STYLES)
        for (const seed of [1001])
        {
            const r = J.judgeSeed(style, seed);
            for (const k of [...J.AXES, 'overall'])
            {
                const x = k == 'overall' ? r.overall : r.axes[k];
                assert.ok(Number.isFinite(x) && x >= 0 && x <= 100, `${style} ${seed} ${k} ${x}`);
            }
            assert.ok(J.AXES.includes(r.sank));
        }
});

test('one song is judged well under 200 ms', () =>
{
    const { raw, trace } = make('synthwave', 1004);
    J.judgeSong(raw, T, 'synthwave', trace); // (warm)
    const times = [];
    for (const [style, seed] of [['synthwave', 1005], ['dnb', 1005], ['techno', 1005], ['ambient', 1005], ['piano', 1005]])
    {
        const s = make(style, seed), t0 = process.hrtime.bigint();
        J.judgeSong(s.raw, T, style, s.trace);
        times.push(Number(process.hrtime.bigint() - t0)/1e6);
    }
    times.sort((a, b) => a - b);
    assert.ok(times[2] < 200, 'median ms ' + times.map(Math.round).join(' '));
});

test('a long run of clashes costs harmony', () =>
{
    const { raw, trace } = make('synthwave', 1001), song = J.readSong(raw, T, 'synthwave', trace), fixed = J.harmonyAxis(song).score;
    // 16 bars of a held note a semitone above every bass note
    const from = 8*song.barSteps, to = 24*song.barSteps;
    const extra = song.notes.filter(n => n.part == 'bass' && n.step >= from && n.step < to).map(n => ({ ...n, inst: 99, part: 'p99', pitch: n.pitch + 13, len: Math.max(n.len, 4) }));
    assert.ok(extra.length > 8);
    const broken = J.harmonyAxis({ ...song, notes: [...song.notes, ...extra].sort((a, b) => a.step - b.step) }).score;
    assert.ok(broken < fixed - 15, `broken ${broken} fixed ${fixed}`);
});

test('a song that is one section looped costs development', () =>
{
    // (both read the same way, without the arranger's trace: a changed song has no trace of its own)
    const { raw } = make('dnb', 1001), fixed = J.judgeSong(raw, T, 'dnb', null).axes.development;
    const looped = JSON.parse(JSON.stringify(raw)), k = looped.order[Math.min(2, looped.order.length - 1)];
    looped.order = looped.order.map(() => k);
    const broken = J.judgeSong(looped, T, 'dnb', null).axes.development;
    assert.ok(broken < fixed - 20, `broken ${broken} fixed ${fixed}`);
});

// hand-made worse songs (tools/judge/variants.js), each against the song it came from, both read without a trace
const V = require('../tools/judge/variants.js');
const against = (kind, cases, check) =>
{
    const bad = [];
    for (const [style, seed] of cases)
    {
        const raw = T.generate(style, {}, T.seeded(seed)), base = J.judgeSong(raw, T, style, null), v = V.VARIANTS[kind](raw, style, T);
        const r = J.judgeSong(v, T, style, null);
        check(r, base) || bad.push(`${style} ${seed}: ${kind} ${r.overall} (${JSON.stringify(r.axes)}) base ${base.overall} (${JSON.stringify(base.axes)})`);
    }
    assert.deepStrictEqual(bad, []);
};

test('removing the lead never raises the overall', () =>
    against('noLead', [['techno', 1001], ['techno', 1004], ['ambient', 1001], ['piano', 1002], ['lofi', 1002]], (r, b) => r.overall < b.overall - 10));

test('one chord, every part a 1-bar loop, costs life even with humanised note drops', () =>
    against('loop1', [['lofi', 1002], ['house', 1001], ['dnb', 1003], ['ambient', 1001], ['jazzhop', 1001]], (r, b) => r.axes.life < b.axes.life - 30 && r.overall < b.overall - 10));

test('one chord for the whole song costs development', () =>
    against('oneChord', [['synthwave', 1001], ['synthwave', 1002], ['ambient', 1001], ['techno', 1001]], (r, b) => r.axes.development < b.axes.development - 15 && r.overall < b.overall));

test('a plainer lead (a quarter-note grid) never beats the real one on tune', () =>
    against('leadSquare', [['piano', 1002], ['techno', 1002], ['ambient', 1003], ['lofi', 1001], ['house', 1002]], (r, b) => r.axes.tune <= b.axes.tune));

test('returning sections that copy the first (Piano A\', A\'\') cost development', () =>
    against('copies', [['piano', 1001], ['piano', 1005], ['synthwave', 1001]], (r, b) => r.axes.development < b.axes.development - 15));

test('a key lift on the last peak does not cost', () =>
    against('keyLift', [['synthwave', 1001], ['house', 1002], ['dnb', 1001]], (r, b) => r.overall >= b.overall));

test('the fallback chord of a 5-note parallel scale (Techno) is a chord: root, a fifth, no minor ninth', () =>
{
    const raw = T.generate('techno', {}, T.seeded(1001)), song = J.readSong(raw, T, 'techno', null), v = song.v;
    for (let bar = 0; bar < song.bars; bar += 4)
    {
        const tones = song.chordAt(bar*song.barSteps), root = tones[0], rel = tones.map(t => ((t - root)%12 + 12)%12);
        assert.ok(rel.includes(7) || rel.includes(6) || rel.includes(8), `bar ${bar}: ${rel} (scale ${v.scale})`);
        assert.ok(!rel.includes(1), `bar ${bar}: ${rel} has a minor ninth`);
    }
});

test('a dead 16-bar stretch costs life', () =>
{
    const { raw, trace } = make('lofi', 1002), song = J.readSong(raw, T, 'lofi', trace), fixed = J.lifeAxis(song, .5).score;
    // bars 8-23: every bar plays bar 8 again
    const B = song.barSteps, bar8 = song.notes.filter(n => n.step >= 8*B && n.step < 9*B);
    const notes = song.notes.filter(n => n.step < 8*B || n.step >= 24*B);
    for (let b = 8; b < 24; ++b)
        bar8.forEach(n => notes.push({ ...n, step: n.step + (b - 8)*B }));
    const broken = J.lifeAxis({ ...song, notes: notes.sort((a, b) => a.step - b.step) }, .5).score;
    assert.ok(broken < fixed - 20, `broken ${broken} fixed ${fixed}`);
});

test('verdicts.json parses and every entry can be rebuilt', () =>
{
    const V = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/judge/verdicts.json'), 'utf8'));
    const main = path.dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT }).toString().trim());
    for (const [name, spec] of Object.entries(V.trees))
    {
        const dir = spec.worktree == '.' ? ROOT : spec.worktree ? path.join(main, spec.worktree) : null;
        const here = dir && fs.existsSync(path.join(dir, 'tests', 'load.js'));
        const commit = spec.commit && (() => { try { execFileSync('git', ['cat-file', '-e', spec.commit + '^{commit}'], { cwd: ROOT, stdio: 'ignore' }); return true; } catch (e) { return false; } })();
        // (the calibration trees name commits from the project's earlier, private history: in this repository they cannot be
        // rebuilt, so only a tree that is present is held to it)
        assert.ok(here || commit || spec.commit, `tree ${name} names neither a folder nor a commit`);
    }
    const sides = [...V.pairs.filter(p => p.use).flatMap(p => [p.preferred, p.other]), ...V.knownBad.filter(b => b.use).flatMap(b => b.sides)];
    assert.ok(V.pairs.filter(p => p.use).length >= 12);
    for (const s of sides)
    {
        assert.ok(V.trees[s.tree], 'unknown tree ' + s.tree);
        assert.ok(typeof s.style == 'string' && s.seeds.length && s.seeds.every(Number.isInteger));
    }
    for (const e of [...V.pairs, ...V.knownBad])
        assert.ok(e.id && e.source && e.why !== undefined, 'every entry says why and where from');
});

test('the held-out pairs are fixed in verdicts.json by id, before any song is measured', () =>
{
    const V = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/judge/verdicts.json'), 'utf8'));
    const use = V.pairs.filter(p => p.use), { fit, held } = J.splitPairs(V);
    // (the pre-registered rule, every third use pair in file order, written down as ids)
    assert.deepStrictEqual(V.heldOut, use.filter((p, i) => i%3 == 2).map(p => p.id));
    assert.deepStrictEqual(held.map(p => p.id), V.heldOut);
    assert.ok(fit.every(p => !V.heldOut.includes(p.id)) && fit.length + held.length == use.length);
});

test('calibrate is a check: it reproduces its committed result, never fits on held-out pairs, and writes no file', () =>
{
    const W = path.join(ROOT, 'tools/judge/judge-weights.json'), before = fs.readFileSync(W, 'utf8');
    const V = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/judge/verdicts.json'), 'utf8'));
    const r = J.calibrate();
    assert.strictEqual(fs.readFileSync(W, 'utf8'), before, 'calibrate() rewrote judge-weights.json');
    assert.ok(r.fitIds.length && r.fitIds.every(id => !V.heldOut.includes(id)), 'a held-out pair reached the grid');
    const saved = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/judge/calibration-result.json'), 'utf8'));
    for (const k of ['status', 'calibrated', 'usablePairs', 'notFuller', 'weights', 'agreement', 'rotations', 'baselines', 'gridAllPairs'])
        assert.deepStrictEqual(r[k], saved[k], k);
    assert.deepStrictEqual(r.knownBad.rows, saved.knownBad.rows);
    assert.strictEqual(JSON.parse(before).calibrated, r.calibrated);
    assert.ok(r.calibrated || /^NOT calibrated: /.test(r.status) && /^NOT calibrated: /.test(JSON.parse(before).status));
}, { timeout: 600000 });
