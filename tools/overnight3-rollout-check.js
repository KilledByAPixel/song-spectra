'use strict';
// Overnight 3, the revision rollout: technical checks for one style moved to voiceRev 2 /
// mixRev 2.  node tools/overnight3-rollout-check.js <style> [bake]
// 1. writing unchanged: seeds 1001-1040 generate the frozen baseline songs exactly, but for
//    the revision fields (voiceRev on instruments, master.mixRev)
// 2. with "bake": seeds 1001 and 1002 baked (looping, as the old bench made them) by the
//    baseline worktree and by this tree: finite, peak <= 1, and the finish's gain and the
//    loudness printed, so a level jump shows. One bake at a time (shared machine).
const fs = require('fs'), path = require('path');
const style = process.argv[2], bake = process.argv[3] == 'bake';
const here = require('../tests/load.js'), base = require('../.superpowers/baseline-overnight-3/tests/load.js');
const P = here.loadAll(['generate', 'songValidate', 'musicBake', 'musicRegisterPack', 'musicRate']);
const dir = path.join(__dirname, '../renders/overnight-3/baseline');
const strip = s => { const c = JSON.parse(JSON.stringify(s)); c.instruments.forEach(i => delete i.voiceRev); delete c.master.mixRev; const d = c.edit && c.edit.draws; d && (delete d.voiceRev, d.master && delete d.master.mixRev); return JSON.stringify(c); };
let same = 0, revised = 0;
for (let seed = 1001; seed <= 1040; ++seed)
{
    const now = P.songValidate(P.generate(style, {}, here.seeded(seed))), was = JSON.parse(fs.readFileSync(path.join(dir, `${style}-${seed}.json`), 'utf8'));
    if (strip(now) != strip(was))
        throw new Error(`${style}-${seed}: the writing changed`);
    ++same;
    now.instruments.every(i => i.type == 'none' || i.voiceRev == 2) && now.master.mixRev == 2 && ++revised;
}
console.log(`${style}: writing unchanged in ${same}/40 songs; revised voices and mix in ${revised}/40`);
if (bake)
{
    const pack = fs.readFileSync(path.join(__dirname, '../packs/piano-upright.mgpk'));
    P.musicRegisterPack(pack);
    const B = base.loadAll(['musicBake', 'musicRegisterPack']);
    B.musicRegisterPack(pack);
    const stats = s => { let e = 0, p = 0, bad = 0; for (const ch of s) for (const x of ch) { isFinite(x) ? (e += x*x, p = Math.max(p, Math.abs(x))) : ++bad; } return { rms: Math.sqrt(e/(s.length*s[0].length)), peak: p, bad }; };
    for (const seed of [1001, 1002])
    {
        const song = JSON.parse(fs.readFileSync(path.join(dir, `${style}-${seed}.json`), 'utf8'));
        const old = B.musicBake(song), now = P.musicBake(P.songValidate(P.generate(style, {}, here.seeded(seed))));
        const a = stats(old.samples), b = stats(now.samples);
        console.log(`  ${seed}: before rms ${a.rms.toFixed(4)} peak ${a.peak.toFixed(3)} gain ${old.gain?.toFixed?.(3)} | after rms ${b.rms.toFixed(4)} peak ${b.peak.toFixed(3)} gain ${now.gain?.toFixed?.(3)} bad ${b.bad}`);
        if (b.bad || b.peak > 1 + 1e-6)
            throw new Error(`${style}-${seed}: ${b.bad} bad samples, peak ${b.peak}`);
    }
}
