// openings that hide the beat: before the kick or snare states it, the bars whose struck notes fall mostly off the beat (of 4 beats a bar), with two parts or more; and the bar the kick first comes in on
const C = require(process.cwd() + '/tools/studio/studio-check.js'), Q = require(process.cwd() + '/tests/load.js').loadAll(['songValidate', 'songLayout']);
for (const style of ['synthwave', 'house', 'lofi', 'dnb', 'jazzhop', 'techno', 'chiptune'])
{
    const by = {}; let n = 0, bad = 0;
    for (let s = 1; s <= 120; ++s)
    {
        const raw = C.P.generate(style, {}, C.seeded(s)), st = C.P.arrangeLast().studio, l = Q.songLayout(Q.songValidate(raw)), B = l.barSteps, name = raw.sections[raw.order[0]].name == 'intro' ? st.intro : raw.sections[raw.order[0]].name;
        const notes = l.notes.filter(x => x.step < 4*B && !(raw.instruments[x.inst].type == 'crackle')), beat = notes.filter(x => x.inst < 2), first = Math.min(4*B, ...beat.map(x => Math.floor(x.step/B)*B)); let on = 0, off = 0; ++n;
        const seen = new Set; notes.filter(x => x.step < Math.max(B, first)).forEach(x => { const at = Math.round(x.step); if (seen.has(at + ':' + x.inst)) return; seen.add(at + ':' + x.inst); at%4 == 0 ? ++on : ++off; });
        const heard = new Set(notes.filter(x => x.step < Math.max(B, first)).map(x => Math.round(x.step)).filter(x => x%4 == 0)), beats = Math.max(B, first)/4, hidden = off > 1.5*on && heard.size < .5*beats && off >= 4;
        const e = by[name] = by[name] || [0, 0]; ++e[0]; hidden && (++bad, ++e[1]);
    }
    console.log(style.padEnd(10), `${bad} of ${n} openings hide the beat |`, Object.entries(by).filter(x => x[1][1]).map(([k, v]) => `${k} ${v[1]}/${v[0]}`).join(', '));
}
