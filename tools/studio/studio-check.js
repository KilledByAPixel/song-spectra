'use strict';
// Overnight 16: a studio library held to its rules, and random combinations of its layers to the craft floor.
// A floor against known faults, never evidence that the music is good.
//   node tools/studio/studio-check.js STYLE [--draws 90] [--from 1001] [--quiet]    exit 1 on any failure
//   node tools/studio/studio-check.js STYLE --print HOOK [--with key=id,...]         the band's score, all parts aligned, for reading
const path = require('path'), L = require('../../tests/load.js'), { readHooks } = require('./hook-check.js'), { rulesOf } = require('./rules.js');
const P = L.loadAll(['generate', 'musicBuild', 'musicStyles', 'musicVoiceCap', 'songValidate', 'songLayout', 'arrangeLast', 'instrumentInfo', 'studioLibrary', 'studioParts', 'studioResolve', 'studioParse', 'studioChord', 'studioBar', 'studioTops', 'studioFits', 'studioFight', 'studioClean', 'musicScales', 'musicClone', 'musicKeyName']);
const { proofSong } = require('../proof.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };

// a song of a style with some of its choices named: { sHook: 'syn-h1a', ... } (a hook brings a loop of its own)
function songWith(style, want = {}, seed = 1001, pinned = {})
{
    const lib = P.studioLibrary[style], s = P.musicStyles[style], d = s.draw(pinned, L.seeded(seed));
    const hook = want.sHook && lib.hooks.find(h => h.id == want.sHook);
    if (hook)
        d.sLoop = want.sLoop || (hook.loops.includes(d.sLoop) ? d.sLoop : hook.loops[seed%hook.loops.length]);
    else if (want.sLoop)
        d.sLoop = want.sLoop;
    const loop = lib.loops.find(l => l.id == d.sLoop);
    d.scale = pinned.scale || loop.mode;
    const keys = loop.keys || lib.keys[loop.mode];
    pinned.key ?? (keys.includes(d.key) || (d.key = keys[seed%keys.length]));
    // (what the loop's own draw could not have drawn falls to what fits, as studioResolve does)
    // (nor what the library keeps apart: a hook asked for by name gets an intro it is drawn with)
    const intros = hook ? lib.intros.filter(i => !P.studioFight(lib, i.id, hook.id)) : [];
    intros.length && !intros.some(i => i.id == d.sIntro) && (d.sIntro = intros[seed%intros.length].id);
    // (and one of its own arps, where it names them)
    hook && hook.arps && !hook.arps.includes(d.sArp) && (d.sArp = hook.arps[seed%hook.arps.length]);
    Object.assign(d, want);
    const raw = s.build(d, pinned), before = JSON.stringify(raw.sections);
    const song = P.musicBuild(s, d, pinned);
    return { song, trace: P.arrangeLast(), capped: JSON.stringify(song.sections) != before };
}
module.exports = { songWith, P, seeded: L.seeded };

function lint(style)
{
    const rules = rulesOf(style);
    const lib = P.studioLibrary[style], bad = [], ids = new Set;
    const once = x => ids.has(x.id) ? bad.push('id used twice: ' + x.id) : ids.add(x.id);
    const read = (kind, text, who) => { try { return text && P.studioParse(kind, text); } catch (e) { bad.push(who + ': ' + e.message); } };
    for (const l of lib.loops)
    {
        once(l);
        for (const c of l.chords)
            try { P.studioBar(c, P.musicScales[l.mode]); } catch (e) { bad.push(l.id + ': ' + e.message); }
        for (const [list, top] of [[l.chords, l.top], [l.break, l.breakTop], [l.verse2 || l.chords, l.verse2Top], [l.chorus, l.chorusTop], [l.last, l.lastTop], [l.last, l.climbTop]])
            if (list && top)
                try
                {
                    const tops = P.studioTops(top, P.musicScales[l.mode]);
                    tops.length == list.length || bad.push(l.id + ': a top line names one degree a chord');
                    tops.forEach((x, i) => P.studioBar(list[i], P.musicScales[l.mode]).pad.includes(((x%12) + 12)%12) || bad.push(`${l.id}: ${list[i]} as voiced has no ${top.trim().split(/\s+/)[i]}`));
                } catch (e) { bad.push(l.id + ': ' + e.message); }
        l.break && l.break.forEach(c => { try { P.studioBar(c, P.musicScales[l.mode]); } catch (e) { bad.push(l.id + ' break: ' + e.message); } });
        l.last && (l.last.length == 8 || bad.push(l.id + ': last is 8 chords'), l.last.forEach(c => { try { P.studioBar(c, P.musicScales[l.mode]); } catch (e) { bad.push(l.id + ' last: ' + e.message); } }));
        if (l.close) try { P.studioBar(l.close, P.musicScales[l.mode]); } catch (e) { bad.push(l.id + ' close: ' + e.message); }
        l.verse2 && l.verse2.forEach(c => { try { P.studioBar(c, P.musicScales[l.mode]); } catch (e) { bad.push(l.id + ' verse2: ' + e.message); } });
        l.chorus && ([4, 8].includes(l.chorus.length) || bad.push(l.id + ': chorus is 4 or 8 chords'), l.chorusTop || bad.push(l.id + ': a chorus of its own needs its chorusTop'), l.chorus.forEach(c => { try { P.studioBar(c, P.musicScales[l.mode]); } catch (e) { bad.push(l.id + ' chorus: ' + e.message); } }));
        l.break && l.break.length != 4 && bad.push(l.id + ': a break progression is 4 chords');
        [4, 8].includes(l.chords.length) || bad.push(l.id + ': a loop is 4 or 8 bars');
        const mine = lib.hooks.filter(h => h.loops.includes(l.id)).map(h => h.strategy);
        // (run 17: a borrowed rhythm is a choice, not a quota: asking for one on every loop bred tunes too near the old ones)
        mine.some(s => s != 'groove') || rulesOf(style).tune === false || bad.push(l.id + ': no tune');
        for (const [kind, list] of [['pockets', lib.pockets], ['basses', lib.basses], ['comps', lib.comps], ['arps', lib.arps]])
            list.filter(x => P.studioFits(x, l)).length >= Math.min(2, list.length) || bad.push(`${l.id}: fewer than two ${kind} share its feel`);
    }
    const shape = new Map;
    for (const h of lib.hooks)
    {
        once(h);
        ['cell', 'groove', 'bones'].includes(h.strategy) || bad.push(h.id + ': strategy ' + h.strategy);
        h.loops.every(id => lib.loops.some(l => l.id == id)) || bad.push(h.id + ': names a loop that is not there');
        h.loops.length > 1 && new Set(h.loops.map(id => lib.loops.find(l => l.id == id).mode)).size > 1 && bad.push(h.id + ': its loops are in different modes');
        const v = read('line', h.verse, h.id + ' verse'), c = read('line', h.chorus, h.id + ' chorus');
        const v2 = read('line', h.verse2, h.id + ' verse2'), end = read('line', h.last, h.id + ' last');
        v2 && ![2, 4, 8].includes(v2.bars) && bad.push(h.id + ': verse2 is 2, 4 or 8 bars');
        const echo = read('line', h.echo, h.id + ' echo');
        echo && echo.bars != 8 && bad.push(h.id + ': echo is 8 bars');
        const v3 = read('line', h.verse3, h.id + ' verse3');
        v3 && ![4, 8].includes(v3.bars) && bad.push(h.id + ': verse3 is 4 or 8 bars');
        end && ![2, 4, 8].includes(end.bars) && bad.push(h.id + ': last is 2, 4 or 8 bars');
        const second = read('line', h.second, h.id + ' second');
        second && ![4, 8].includes(second.bars) && bad.push(h.id + ': second is 4 or 8 bars');
        const mid = read('line', h.again, h.id + ' again');
        mid && ![2, 4, 8].includes(mid.bars) && bad.push(h.id + ': again is 2, 4 or 8 bars');
        const far = read('line', h.away, h.id + ' away');
        far && (far.bars == 4 || bad.push(h.id + ': away is 4 bars'), h.loops.every(id => (lib.loops.find(l => l.id == id) || {}).break) || bad.push(h.id + ': away needs a loop with a break of its own'));
        h.arps && !h.arps.every(id => lib.arps.some(a => a.id == id)) && bad.push(h.id + ': names an arp that is not there');
        h.basses && !h.basses.every(id => lib.basses.some(b => b.id == id)) && bad.push(h.id + ': names a bass that is not there');
        c && ![4, 8].includes(c.bars) && bad.push(`${h.id}: a chorus is 4 or 8 bars, not ${c.bars}`);
        v && ![2, 4, 8].includes(v.bars) && bad.push(`${h.id}: a verse is 2, 4 or 8 bars, not ${v.bars}`);
        if (c && h.strategy != 'groove')
        {
            const two = c.notes.filter(x => x.at < 32), key = two.map(x => x.at).join() + '|' + two.slice(1).map((x, i) => Math.sign(x.degree + 7*x.octave - two[i].degree - 7*two[i].octave)).join();
            shape.has(key) ? bad.push(`${h.id} and ${shape.get(key)}: the same rhythm and contour`) : shape.set(key, h.id);
        }
    }
    for (const p of lib.pockets)
    {
        once(p);
        for (const v of ['intro', 'verse', 'chorus', 'fill', 'break'])
            p[v] ? Object.entries(p[v]).forEach(([r, text]) => read('drums', text, `${p.id} ${v} ${r}`)) : bad.push(`${p.id}: no ${v}`);
        // (and whatever else is written under a name: lift, turn, fill2, again, verse2, mid, build, a section's own variant)
        for (const v of Object.keys(p).filter(v => p[v] && typeof p[v] == 'object' && !Array.isArray(p[v])))
            Object.entries(p[v]).forEach(([r, text]) => read('drums', text, `${p.id} ${v} ${r}`));
        if (rules.snare)
            for (const v of ['verse', 'chorus'])
                P.studioParse('drums', p[v].snare).notes.some(([at]) => !rules.snare.includes(at%16)) && bad.push(`${p.id} ${v}: a clap off two and four`);
    }
    const lines = x => Object.keys(x).filter(k => k != 'id' && k != 'about' && typeof x[k] == 'string');
    for (const b of lib.basses) once(b), lines(b).forEach(k => read('line', b[k], b.id + ' ' + k)), b.leads && ![1, 2, 4].includes(b.leads) && bad.push(b.id + ': leads is 1, 2 or 4');
    for (const c of lib.comps) once(c), lines(c).forEach(k => read('comp', c[k], c.id + ' ' + k));
    for (const w of lib.ways || [])
        once(w), read('line', w.bass, w.id + ' bass'), read('comp', w.chords, w.id + ' chords'), Object.entries(w.drums || {}).forEach(([r, text]) => read('drums', text, w.id + ' ' + r));
    for (const a of lib.arps)
    {
        once(a), read('line', a.full, a.id), read('line', a.lift, a.id + ' lift');
        (a.gaps || []).forEach(text => read('line', text, a.id + ' gaps'));
        const thin = read('line', a.thin, a.id);
        thin && thin.notes.length/thin.bars > 8 && bad.push(a.id + ': its thin pattern is over 8 notes a bar');
    }
    lib.intros.forEach(once), lib.breaks.forEach(once), lib.forms.forEach(once);
    for (const pair of lib.avoid || []) pair.length == 2 && pair.every(id => ids.has(id)) || bad.push('avoid: ' + pair.join(' '));
    return bad;
}

function judge(style, { song, trace, capped })
{
    const bad = [], r = proofSong(song, P, trace, style == 'chiptune' ? ['chip'] : []), s = trace.studio, rules = rulesOf(style);
    r.share.held > 0 && bad.push(`held clash ${(100*r.share.held).toFixed(1)}% (${r.worst.filter(w => w.held).slice(0, 3).map(w => `step ${w.step} ${w.parts.join('/')} ${w.pitches.join('/')}`).join('; ')})`);
    r.share.mudHeld > 0 && bad.push(`held mud ${(100*r.share.mudHeld).toFixed(1)}%`);
    // (where there is no tune, the arp leads and stands over the odd word on purpose)
    // (on one keyboard the replies are the right hand's own, struck over a tune's held note: only the chords and the left hand can cover it)
    const cross = P.studioLibrary[style].hands ? proofSong({ ...song, patterns: song.patterns.map(p => p.inst == 7 ? { ...p, notes: [] } : p) }, P, trace).share.cross : r.share.cross;
    s.strategy != 'groove' && cross > .03 && bad.push(`parts cross ${(100*cross).toFixed(1)}%`);
    capped && bad.push('the voice cap changed it');
    for (const h of rules.tune ? readHooks(song, P, rules) : [])
        if (s.strategy == 'groove')
            h.notes > Math.ceil(h.bars/4)*6 && bad.push(`groove hook: ${h.notes} lead notes in ${h.bars} bars`);
        else if (h.fails.length || s.strategy == 'cell' && h.back < rules.back)
        {
            bad.push(`hook ${s.hook}: ${h.fails.join('+') || 'cell back only ' + h.back + ' times'} (${h.npb.toFixed(1)}/bar, rest ${(h.rest*100).toFixed(0)}%, ${h.degrees} degrees)`);
            break;
        }
    const seconds = P.songLayout(P.songValidate(song)).length/44100;
    (seconds < rules.seconds[0] || seconds > rules.seconds[1]) && bad.push(`lasts ${seconds.toFixed(0)} s`);
    return bad;
}

// pairs of layers whose hits fall a sixteenth apart more often than together: a flam, not a pocket (advice for `avoid`)
function pairs(style)
{
    const lib = P.studioLibrary[style], at = (kind, text) => { const p = P.studioParse(kind, text), hits = p.hits || p.notes, set = new Set(hits.map(x => Array.isArray(x) ? x[0] : x.at)); return b => [...set].filter(x => x < p.bars*16).flatMap(x => { const l = []; for (let k = x; k < 64; k += p.bars*16) l.push(k); return l; }); };
    const see = (x, y, tx, ty, kx, ky) =>
    {
        if (!tx || !ty) return;
        const a = new Set(at(kx, tx)()), b = new Set(at(ky, ty)()), same = [...a].filter(i => b.has(i)).length, near = [...a].filter(i => !b.has(i) && (b.has(i + 1) || b.has(i - 1))).length;
        near > same && console.log(`${x.id} + ${y.id}: together ${same}, a sixteenth apart ${near} (4 bars of chorus)${(lib.avoid || []).some(p => p.includes(x.id) && p.includes(y.id)) ? ' avoided' : lib.loops.some(l => P.studioFits(x, l) && P.studioFits(y, l)) ? '' : ' never drawn together'}`);
    };
    for (const b of lib.basses)
    {
        for (const p of lib.pockets) see(p, b, p.chorus.kick, b.chorus, 'drums', 'line');
        for (const c of lib.comps) see(b, c, b.chorus, c.chorus, 'line', 'comp');
    }
}

// all parts of a song on one grid, a bar a block
function print(song, only)
{
    const v = P.songValidate(P.musicClone(song)), l = P.songLayout(v), names = ['kick', 'snare', 'hat', 'perc', 'bass', 'lead', 'chords', 'arp', '', 'second'];
    const note = p => P.musicKeyName(((p%12) + 12)%12).replace('♭', 'b').replace('♯', '#') + (4 + Math.floor((p - 3)/12));
    l.sections.forEach((s, k) =>
    {
        // (counted in bars: a ritard moves the samples)
        const sec = v.sections[s.section], first = l.sections.slice(0, k).reduce((n, x) => n + v.sections[x.section].bars*l.barSteps, 0);
        if (only && !only.includes(k))
            return;
        console.log(`\n== ${k} ${sec.name}, ${sec.bars} bars, chords ${sec.qualities ? sec.qualities.join(' ') : ''} gain ${sec.gain} ${JSON.stringify(sec.auto || [])}`);
        for (let b = 0; b < sec.bars; b += 1)
        {
            console.log(` bar ${b + 1}`.padEnd(9) + '1       e       &       a       2               &               3               &               4               &'.slice(0, 0) + [...Array(16).keys()].map(i => (i%4 ? '.' : String(i/4 + 1)).padEnd(4)).join(''));
            names.forEach((name, inst) =>
            {
                const here = l.notes.filter(n => n.position == k && n.inst == inst && n.step - first >= b*16 && n.step - first < b*16 + 16);
                if (!here.length)
                    return;
                const row = Array(16).fill('.   ');
                for (const n of here)
                {
                    const at = n.step - first - b*16, len = Math.round(l.stepAt(n.time + n.length) - l.stepAt(n.time)); // (as written: a ritard stretches it)
                    row[at] = inst < 4 ? (n.vel >= .85 ? 'X' : n.vel >= .6 ? 'x' : 'o').padEnd(4) : inst == 6 ? 'CH  ' : note(Math.round(n.pitch)).padEnd(4);
                    if (inst > 3) for (let i = 1; i < len && at + i < 16; ++i) row[at + i] == '.   ' && (row[at + i] = '-   ');
                }
                console.log('  ' + name.padEnd(7) + row.join('') + (inst == 6 ? '  ' + [...new Set(here.map(n => note(Math.round(n.pitch))))].join(' ') : ''));
            });
        }
    });
}
module.exports.pairs = pairs, module.exports.print = print, module.exports.judge = judge, module.exports.lint = lint;

if (require.main == module)
{
    const style = process.argv[2], lib = P.studioLibrary[style], draws = +arg('draws', 90), from = +arg('from', 1001);
    if (!lib)
        console.error(`usage: node tools/studio/studio-check.js STYLE [--draws 90] [--from 1001] [--quiet] | STYLE --print HOOK [--with key=id,...] | STYLE --pairs\nstyles: ${Object.keys(P.studioLibrary).join(', ')}`), process.exit(1);
    if (process.argv.includes('--pairs'))
    {
        module.exports.pairs(style);
        process.exit(0);
    }
    if (process.argv.includes('--print'))
    {
        const want = { sHook: arg('print') };
        (arg('with', '') || '').split(',').filter(Boolean).forEach(x => { const [k, v] = x.split('='); want[k] = v; });
        const { song, trace } = songWith(style, want, from);
        console.log(JSON.stringify(trace.studio), song.bpm + ' bpm, key', P.musicKeyName(song.key));
        print(song);
        process.exit(0);
    }
    const errors = lint(style);
    let bad = errors.length;
    errors.forEach(e => console.log('LINT', e));
    const count = {}, seen = new Map, note = (id, why) => (seen.get(id) || seen.set(id, []).get(id)).push(why);
    // every hook with random other layers, then plain draws
    const tries = lib.hooks.flatMap((h, i) => [...Array(Math.max(2, Math.ceil(draws/2/lib.hooks.length))).keys()].map(k => [{ sHook: h.id }, from + i*97 + k]))
        .concat([...Array(Math.ceil(draws/2)).keys()].map(k => [{}, from + 5000 + k]));
    for (const [want, seed] of tries)
    {
        const made = songWith(style, want, seed), why = judge(style, made), s = made.trace.studio;
        for (const w of why)
            ++bad, note(`${s.loop} ${s.hook} ${s.bass} ${s.comp} ${s.arp}`, w);
        for (const k of Object.values(s)) count[k] = (count[k] || 0) + 1;
    }
    for (const [id, why] of seen) console.log('FAIL', id, '\n     ' + [...new Set(why)].slice(0, 4).join('\n     '));
    // distinct openings over 30 Randomize draws
    const opening = [], pairs = [];
    for (let k = 0; k < 30; ++k)
    {
        const song = P.generate(style, {}, L.seeded(from + 9000 + k)), s = P.arrangeLast().studio, v = P.songValidate(song), l = P.songLayout(v);
        const end = l.stepSamples*16*8;
        opening.push(l.notes.filter(n => n.time < end).map(n => `${n.inst}:${n.step}:${Math.round(n.pitch - (n.inst > 3 ? song.key : 0))}`).join());
        pairs.push(s.intro + s.hook);
    }
    const distinct = new Set(opening).size, adjacent = pairs.filter((p, i) => i && p == pairs[i - 1]).length;
    console.log(`${style}: ${lib.loops.length} loops, ${lib.hooks.length} hooks, ${lib.pockets.length} pockets, ${lib.basses.length} basses, ${lib.comps.length} comps, ${lib.arps.length} arps, ${lib.intros.length} intros, ${lib.breaks.length} breaks, ${lib.forms.length} forms, ${lib.palettes.length} palettes`);
    console.log(`${tries.length} songs, ${bad} failures; 30 Randomize draws: ${distinct} distinct openings (20 wanted), ${adjacent} neighbours with the same intro and hook (0 wanted)`);
    process.exitCode = bad ? 1 : 0;
}
