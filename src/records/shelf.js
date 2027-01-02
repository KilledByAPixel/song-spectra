'use strict';

///////////////////////////////////////////////////////////////////////////////
// shelf.js - Song Spectra Records: the page: the wall of sleeves, an album opened, the player at the bottom
//
// The address says what shows: # everything, #lofi a genre, #favorites, #LOFI-03 an album, #LOFI-03/2 the same with its second song picked out.
//
// Called from: records.html, after everything else.
///////////////////////////////////////////////////////////////////////////////

const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)');
// an element: make('li', { class: 'x', onclick: f, text: '…' }, child, …)
const make = (tag, props = {}, ...children) =>
{
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props))
        v === undefined || v === false || (k == 'text' ? e.textContent = v : k.startsWith('on') ? e[k] = v : e.setAttribute(k, v === true ? '' : v));
    e.append(...children.filter(Boolean));
    return e;
};
const minutes = s => `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2, '0')}`, plural = (n, what) => `${n} ${what}${n == 1 ? '' : 's'}`;
const keyOf = s => musicKeyName(s.key) + (recordMinor(s.scale) ? 'm' : '');
// each genre's paint: its hue, how strong, how light
const paint = { synthwave: [286, 32, 23], techno: [205, 14, 19], house: [28, 42, 25], lofi: [160, 24, 23], jazzhop: [356, 38, 24], dnb: [186, 48, 19], chiptune: [232, 38, 27], ambient: [215, 24, 31], piano: [40, 10, 17] };

let sayTimer;
// (stay: until hush)
function say(text, button, stay)
{
    $('said').replaceChildren(text, ...(button ? [button] : []));
    $('said').classList.add('up');
    clearTimeout(sayTimer), stay || (sayTimer = setTimeout(hush, button ? 12000 : 5000));
}
const hush = () => $('said').classList.remove('up');

// ---- covers: drawn once each, those in sight first, one at a time ----

const coverMade = new Map, coverWaiting = [], coverSize = Math.min(560, Math.round(330*Math.min(2, devicePixelRatio || 1)));
let coverReady = false, coverBusy = false;
const coverSettings = a => ({ seed: a.seed, kind: a.kind, palette: a.palette, letters: a.letters, font: a.font, band: a.band, title: a.title });
const inSight = new IntersectionObserver(list => list.forEach(x => (x.target.near = x.isIntersecting, x.isIntersecting && coverNext())), { rootMargin: '300px 0px' });
function coverInto(canvas, album)
{
    canvas.width = canvas.height = coverSize;
    if (coverMade.has(album.id))
        return coverPut(canvas, album);
    coverWaiting.push([canvas, album]);
    inSight.observe(canvas);
    coverNext();
}
const coverPut = (canvas, album) => { canvas.getContext('2d').drawImage(coverMade.get(album.id), 0, 0, canvas.width, canvas.height), canvas.classList.add('drawn'); };
function coverOf(album)
{
    if (!coverMade.has(album.id))
    {
        // (drawn as large as its choices are made at, and shrunk if it is kept smaller: quicker than drawing it once for each)
        const sheet = coverSheet(coverJudged), c = coverSize == coverJudged ? sheet : coverSheet(coverSize), g = c.getContext('2d');
        coverDraw(sheet, coverSettings(album));
        c == sheet || (g.imageSmoothingQuality = 'high', g.drawImage(sheet, 0, 0, coverSize, coverSize));
        coverMade.set(album.id, c);
    }
    return coverMade.get(album.id);
}
function coverNext()
{
    if (!coverReady || coverBusy || !coverWaiting.length)
        return;
    coverBusy = true;
    const go = () =>
    {
        coverBusy = false;
        // (those no longer on the page are let go)
        for (let i = coverWaiting.length; i--;)
            coverWaiting[i][0].isConnected || coverWaiting.splice(i, 1);
        const i = Math.max(0, coverWaiting.findIndex(([c]) => c.near)), [job] = coverWaiting.splice(i, 1);
        if (!job)
            return;
        inSight.unobserve(job[0]);
        coverOf(job[1]), coverPut(...job);
        coverNext();
    };
    // (what is in sight at the next frame; the rest when nothing else is going on)
    coverWaiting.some(([c]) => c.near) || typeof requestIdleCallback != 'function' ? setTimeout(go, 12) : requestIdleCallback(go, { timeout: 1500 });
}

// ---- the wall ----

let byKeys = true; // (whether the page was last used by the keyboard)

const favorite = id => recordKept.favorites.includes(id);
// what stands under a sleeve: a heart behind the name of a favorite, a star behind that of an album heard from the first song to the last
function nameSleeve(li, album)
{
    const wrapped = recordKept.wrapped.includes(album.id), paper = li.querySelector('.paper'), loved = !wrapped && favorite(album.id), whole = !wrapped && recordWhole(album);
    if (!wrapped && paper)
        li.classList.remove('wrapped', 'torn'), paper.remove();
    li.querySelector('.sleeve').setAttribute('aria-label', wrapped ? `A new record by ${album.band}, still wrapped` : `${album.title} by ${album.band}, ${musicStyles[album.style].name}${loved ? ', a favorite' : ''}${whole ? ', heard all of it' : ''}`);
    // (a space that does not break, so no mark stands on a line of its own; \uFE0E: as a letter, not as a picture)
    li.querySelector('.name').replaceChildren(make('b', { text: album.band }), make('span', { text: wrapped ? 'Unwrap it' : album.title }),
        ...[loved && make('i', { class: 'loved', text: '\u00a0♥\uFE0E', title: 'A favorite' }), whole && make('i', { class: 'whole', text: '\u00a0★\uFE0E', title: 'You have heard all of it' })].filter(Boolean));
}
const nameAgain = album => document.querySelectorAll(`li[data-id="${album.id}"]`).forEach(li => nameSleeve(li, album));
// a sleeve on a shelf, with its name under it
function sleeve(album)
{
    const { ink } = coverPalettes[album.palette], wrapped = recordKept.wrapped.includes(album.id), canvas = make('canvas', { 'aria-hidden': 'true' });
    const button = make('button', { class: 'sleeve', style: `--edge:${ink[3]}` },
        make('span', { class: 'bare', 'aria-hidden': 'true', style: `background:${ink[1]};color:${ink[4]}`, text: album.band }), canvas, wrapped && make('span', { class: 'paper' }));
    const li = make('li', { class: wrapped ? 'wrapped' : '', 'data-id': album.id }, button, make('div', { class: 'name', 'aria-hidden': 'true' }));
    nameSleeve(li, album);
    button.onclick = () => li.classList.contains('wrapped') ? unwrap(li, album) : (flyFrom = button.getBoundingClientRect(), location.hash = album.id);
    coverInto(canvas, album);
    return li;
}
function unwrap(li, album)
{
    recordPut('wrapped', album.id, false);
    li.classList.add('torn');
    setTimeout(() => (nameAgain(album), location.hash = album.id), calm.matches ? 300 : 800);
}
const row = albums => make('ul', { class: 'row' }, ...albums.map(sleeve));
function shelf(style, one)
{
    const [h, s, l] = paint[style], earned = recordBands.filter(b => b.style == style).flatMap(recordEarned);
    return make('section', { class: 'shelf' + (one ? ' one' : ''), id: 'shelf-' + style, style: `--hue:${h};--sat:${s}%;--lit:${l}%` }, make('h2', { text: musicStyles[style].name }), row(recordAlbums.filter(a => a.style == style)),
        earned.length > 0 && make('h3', { text: 'Records you earned' }), earned.length > 0 && row(earned));
}
// (wallOld: what it shows has changed, so it is made again the next time it is seen, with the same things in the same place)
let wallShows, wallOld = false, flyFrom = null, scrolled = 0;
function showWall(what)
{
    const wall = $('wall');
    if (wallShows !== what || wallOld)
    {
        const on = wallShows === what && sleeveAt(document.activeElement, '#wall');
        const favorites = what == 'favorites' && recordKept.favorites.map(recordFind).filter(Boolean);
        wall.replaceChildren(...(!what ? recordStyles.map(s => shelf(s)) : favorites ? [make('section', { class: 'shelf', style: '--hue:340;--sat:24%;--lit:24%;flex:1' }, make('h2', { text: 'Favorites' }),
            favorites.length ? row(favorites) : make('p', { class: 'empty', text: 'No favorites yet. Open an album and press Favorite, and it will stand here.' }))] : [shelf(what, true)]));
        wallShows = what, wallOld = false;
        on && focusSleeve(wall, on);
    }
    markPlaying(), fitLedge();
}
// the album whose sleeve has the focus in a part of the page, and the focus given to it there
const sleeveAt = (e, part) => e && e.closest(part) && e.closest('li[data-id]')?.dataset.id;
const focusSleeve = (part, id) => part.querySelector(`[data-id="${id}"] .sleeve`)?.focus({ preventScroll: true });
// (the ledge stands at the sleeves' feet, however large they are)
function fitLedge()
{
    for (const r of document.querySelectorAll('.row'))
        r.firstChild && r.style.setProperty('--side', r.querySelector('.sleeve').offsetWidth + 'px');
}
// the sleeves lean toward where the pointer is
$('wall').addEventListener('pointermove', e =>
{
    if (e.pointerType != 'mouse' || calm.matches)
        return;
    const x = e.clientX/innerWidth, on = e.target.closest('.sleeve');
    for (const s of $('wall').querySelectorAll('.sleeve'))
        s.near !== false && s.style.setProperty('--turn', ((x - .5)*-34).toFixed(1) + 'deg');
    if (on)
    {
        const r = on.getBoundingClientRect();
        on.style.setProperty('--point', (((e.clientX - r.left)/r.width - .5)*18).toFixed(1) + 'deg');
    }
});
// (the arrow keys go from sleeve to sleeve)
$('wall').addEventListener('keydown', e =>
{
    const all = [...$('wall').querySelectorAll('.sleeve')], i = all.indexOf(e.target), across = i < 0 ? 0 : getComputedStyle(e.target.closest('.row')).gridTemplateColumns.split(' ').length;
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + across, ArrowUp: i - across }[e.key];
    if (i >= 0 && to !== undefined && all[to])
        e.preventDefault(), all[to].focus({ preventScroll: true }), all[to].closest('li').scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
});

// ---- an album ----

let opened = null, picked = -1;
// an album's songs, chosen here if it is not one of the 54, a little at a time; kept for next time
const choosing = new Map;
function songsOf(album)
{
    const stored = recordStored[album.id] || recordKept.songs[album.id];
    if (album.songs && album.songs.length == album.tracks.length)
        return Promise.resolve(album);
    if (stored && stored.length == album.tracks.length)
        return album.songs = recordSongs(album, stored), Promise.resolve(album);
    if (!choosing.has(album.id))
        choosing.set(album.id, new Promise((yes, no) =>
        {
            const work = { ...album }, steps = recordChoose(work, recordAllowed(album));
            const run = () =>
            {
                try
                {
                    for (const end = performance.now() + 9; performance.now() < end;)
                        if (steps.next().done)
                        {
                            recordKept.songs[album.id] = work.songs.map(s => [s.seed, s.sounds == album.sounds ? 0 : 1, s.move, s.bpm, s.key, s.scale, s.hook, s.seconds]);
                            recordKeep();
                            return yes();
                        }
                    setTimeout(run, 4);
                }
                catch (e) { choosing.delete(album.id), no(e); }
            };
            run();
        }));
    return choosing.get(album.id).then(() => (album.songs = recordSongs(album, recordKept.songs[album.id]), album));
}

// the record itself: grooves, and a label in the album's colours
function drawRecord(canvas, album)
{
    const n = canvas.width = canvas.height = 760, c = canvas.getContext('2d'), r = n/2, { ink, accent } = coverPalettes[album.palette], rng = musicSeeded(recordHash(album.id));
    c.fillStyle = '#121114', c.beginPath(), c.arc(r, r, r, 0, 7), c.fill();
    c.lineWidth = 1;
    // (a gap between songs, as on a real one)
    const count = recordFlip(album) || album.tracks.length, bands = Array.from({ length: count + 1 }, (x, i) => .97 - i*.55/count);
    for (let q = r*.42; q < r*.97; q += 2.4)
        c.strokeStyle = `rgba(255,255,255,${bands.some(b => Math.abs(b*r - q) < 2.5) ? .2 : .035 + .05*rng()})`, c.beginPath(), c.arc(r, r, q, 0, 7), c.stroke();
    c.fillStyle = ink[3], c.beginPath(), c.arc(r, r, r*.34, 0, 7), c.fill();
    c.fillStyle = ink[1], c.beginPath(), c.arc(r, r, r*.34, Math.PI, 0), c.fill();
    c.fillStyle = accent, c.fillRect(r*.68, r - 3, r*.64, 6);
    const face = `"Cover ${album.font}", sans-serif`, line = (text, y, size, colour, wide) => { c.font = `${size}px ${face}`; const w = c.measureText(text).width; c.font = `${size*Math.min(1, wide/w)}px ${face}`, c.fillStyle = colour, c.fillText(text, r, y); };
    c.textAlign = 'center', c.textBaseline = 'middle';
    line(album.band, r - r*.17, 30, ink[4], r*.5), line(album.title, r + r*.12, 22, ink[0], r*.56), line(album.id + (recordFlip(album) ? ' · side A' : ''), r + r*.22, 16, ink[0], r*.42);
    c.fillStyle = '#121114', c.beginPath(), c.arc(r, r, r*.024, 0, 7), c.fill();
}

function songList(album)
{
    const flip = recordFlip(album), list = (from, to) => make('ol', { class: 'songs', start: from + 1 }, ...album.tracks.slice(from, to).map((title, i) =>
    {
        const k = from + i, s = album.songs && album.songs[k], heard = recordHeard(album.id, k), now = recordEntry && recordEntry.album.id == album.id && recordEntry.k == k;
        return make('li', {}, make('button', { 'data-k': k, 'aria-current': now || k == picked ? 'true' : undefined, onclick: () => start(album, k) }, make('i', { text: now ? '▶' : k + 1 }), make('span', { text: title }),
            make('i', { class: 'mark', text: heard ? '●' : '', title: heard ? 'Heard' : undefined, 'aria-label': heard ? 'heard' : undefined }), make('i', { class: 'r', text: s ? minutes(s.seconds) : '…' }), make('i', { class: 'r key', text: s ? `${keyOf(s)} ${s.bpm}` : '' })));
    }));
    return flip ? [make('div', { class: 'side', text: 'Side A' }), list(0, flip), make('div', { class: 'side', text: 'Side B' }), list(flip, album.tracks.length)] : [list(0, album.tracks.length)];
}
function unlockLine(album)
{
    const n = album.tracks.length, heard = recordHeardOf(album);
    if (!recordOwned(album))
        return [make('p', { text: `This is ${album.band}'s album number ${album.number}. You can play it from this link. To get it on your own shelf, listen to their albums: each one you finish brings their next.` })];
    if (heard < n)
        return [make('progress', { max: n, value: heard, 'aria-label': 'Songs heard' }), make('p', { text: `${heard} of ${plural(n, 'song')} heard. Listen to them all and ${album.band} will send you their next album.` })];
    return [make('p', { text: `You have heard all of it, and ${album.band} sent you a new album for it.` })];
}
function alsoBy(album)
{
    const band = recordBandNamed(album.band), others = [...recordAlbums.filter(a => a.band == album.band), ...recordEarned(band)].filter(a => a.id != album.id);
    return others.length ? [make('h3', { text: `Also by ${album.band}` }), make('ul', {}, ...others.map(sleeve))] : [];
}
function refreshAlbum()
{
    if (!opened)
        return;
    const total = opened.songs && opened.songs.reduce((s, x) => s + x.seconds, 0), focus = document.activeElement && document.activeElement.dataset.k, also = sleeveAt(document.activeElement, '.also');
    document.querySelector('.facts').textContent = `${musicStyles[opened.style].name} · ${plural(opened.tracks.length, 'song')}${total ? ` · ${Math.round(total/60)} min` : ''} · ${opened.id}`;
    document.querySelector('.list').replaceChildren(...songList(opened));
    focus && document.querySelector(`[data-k="${focus}"]`)?.focus({ preventScroll: true });
    document.querySelector('.unlock').replaceChildren(...unlockLine(opened));
    document.querySelector('.also').replaceChildren(...alsoBy(opened));
    also && focusSleeve(document.querySelector('.also'), also);
    markPlaying();
}
function showHeart()
{
    const on = favorite(opened.id);
    $('favorite').setAttribute('aria-pressed', on), $('favorite').textContent = on ? '♥ Favorite' : '♡ Favorite';
}
// another tab has changed what is kept: shown here too, and what plays plays on
recordNews = () => setTimeout(() =>
{
    wallOld = true;
    opened ? (showHeart(), refreshAlbum()) : showWall(wallShows);
    recordContext || ($('volume').value = 100*recordKept.volume); // (one that plays keeps its own)
});
function showAlbum(album, k)
{
    opened = album, picked = k;
    const { ink } = coverPalettes[album.palette], cover = make('canvas', { 'aria-hidden': 'true' }), record = make('canvas', { 'aria-hidden': 'true' }), box = $('album');
    const heart = make('button', { id: 'favorite' });
    heart.onclick = () =>
    {
        recordPut('favorites', album.id, !favorite(album.id));
        showHeart(), wallOld ||= wallShows == 'favorites', nameAgain(album);
    };
    const link = make('button', { text: 'Copy link' });
    link.onclick = async () => { const url = location.href.replace(/#.*/, '') + '#' + album.id; try { await navigator.clipboard.writeText(url), say('Link copied'); } catch (e) { say(url); } };
    box.style.setProperty('--room', coverMix(ink[0], ink[1], .3)), box.style.setProperty('--edge', ink[3]);
    box.replaceChildren(make('button', { id: 'back', text: '← All records', onclick: goBack }), make('div', { class: 'open' },
        make('div', { class: 'object' }, make('div', { class: 'cover' }, cover), make('div', { class: 'record' }, record)),
        make('div', { class: 'info' }, make('h2', { text: album.title, tabindex: -1 }), make('p', { class: 'band', text: album.band }), make('p', { class: 'facts' }),
            make('div', { class: 'acts' }, make('button', { class: 'main', id: 'playalbum', text: 'Play album', onclick: () => recordEntry && recordEntry.album.id == album.id ? press.play() : start(album, Math.max(0, picked)) }), heart, link),
            make('div', { class: 'list' })), make('div', { class: 'below' }, make('div', { class: 'unlock' }), make('div', { class: 'also' }))));
    showHeart(), refreshAlbum(), state();
    // the cover: as it is on the wall at once, then drawn as large as it shows
    const large = Math.min(1200, Math.round(cover.offsetWidth*Math.min(2, devicePixelRatio || 1)));
    cover.width = cover.height = coverSize;
    const paintIt = () =>
    {
        if (opened != album || !coverReady)
            return;
        coverPut(cover, (coverOf(album), album)), drawRecord(record, album);
        const from = flyFrom;
        flyFrom = null;
        if (from && !calm.matches)
        {
            const to = cover.getBoundingClientRect();
            cover.parentNode.animate([{ transform: `translate(${from.left + from.width/2 - to.left - to.width/2}px,${from.top + from.height/2 - to.top - to.height/2}px) scale(${from.width/to.width})` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
        }
        large > coverSize*1.15 && setTimeout(() =>
        {
            if (opened != album)
                return;
            const c = document.createElement('canvas');
            c.width = c.height = large, coverDraw(c, coverSettings(album)), cover.width = cover.height = large, cover.getContext('2d').drawImage(c, 0, 0);
        }, 1100);
    };
    coverReady ? paintIt() : coversWait.push(paintIt);
    songsOf(album).then(() => opened == album && (refreshAlbum(), setTimeout(() => opened == album && recordWantPacks(album), 700)), e => (console.warn(e), say('This record could not be made.')));
}
const coversWait = [];
function goBack()
{
    // (a step back, if that is the wall; else on to the wall as it was last. Each place in the browser's history keeps which it is, whichever way one comes to it)
    history.state?.fromWall ? history.back() : location.hash = wallShows || '';
}
const address = () => { const hash = location.hash.slice(1); try { return decodeURIComponent(hash); } catch (e) { return hash; } }; // (a stray % is no code for a letter)
let at;
function route()
{
    asked && $('said').textContent == making || hush();
    const hash = address(), [id, k] = hash.split('/'), album = recordFind(id), before = opened;
    history.state || history.replaceState({ fromWall: at !== undefined && !before }, '');
    before || (scrolled = scrollY);
    if (album)
    {
        $('wall').hidden = true, $('album').hidden = false;
        showAlbum(album, k > 0 && k <= album.tracks.length ? k - 1 : -1);
        scrollTo({ top: 0, behavior: 'instant' });
        at !== undefined && document.querySelector('.info h2').focus({ preventScroll: true });
        document.title = `${album.title} by ${album.band} · Song Spectra Records`;
    }
    else
    {
        const what = hash == 'favorites' || recordStyles.includes(hash) ? hash : '';
        opened = null, $('wall').hidden = false, $('album').hidden = true, $('album').replaceChildren();
        const same = wallShows === what;
        showWall(what);
        if (before && same)
            scrollTo({ top: scrolled, behavior: 'instant' }), byKeys && focusSleeve($('wall'), before.id); // (by the mouse, the keys stay the page's: Space pauses)
        else
            scrollTo({ top: 0, behavior: 'instant' });
        document.title = 'Song Spectra Records';
    }
    at = hash;
    for (const a of $('genres').children)
        a.getAttribute('href') == '#' + (album ? album.style : hash) ? (a.setAttribute('aria-current', 'page'), $('genres').scrollLeft = a.offsetLeft - $('genres').offsetLeft - 40) : a.removeAttribute('aria-current');
}
$('genres').append(...[['', 'All'], ...recordStyles.map(s => [s, musicStyles[s].name]), ['favorites', '♥ Favorites']].map(([k, name]) => make('a', { href: '#' + k, text: name })));
addEventListener('hashchange', route);
addEventListener('resize', fitLedge);

// ---- the player ----

// (asked: the album asked for while its songs are still being chosen; what is asked for, or done with the player, since then lets go of it)
const making = 'Making the songs…';
let asked = null;
function start(album, k)
{
    letGo();
    const mine = asked = { id: album.id }, done = f => asked == mine && (letGo(), f());
    songsOf(album).then(() => done(() => recordPlay(album, k)), () => done(() => say('This record could not be made.')));
    album.songs || say(making, null, true);
    recordAudio(), recordSound();
    picked = -1, state();
}
function letGo()
{
    if (asked)
        asked = null, $('said').textContent == making && hush(), state();
}
const player = f => () => (letGo(), f());
const press = { play: player(recordPause), next: player(() => recordStepTo(1)), previous: player(() => recordStepTo(-1)) };
function markPlaying()
{
    const id = recordEntry && recordEntry.album.id;
    for (const li of document.querySelectorAll('li[data-id]'))
        li.classList.toggle('playing', li.dataset.id == id);
}
// (the page keeps free at its foot what the player takes, which changes with the window)
const fitBar = () => document.documentElement.style.setProperty('--bar', recordEntry ? $('player').offsetHeight + 'px' : '0px');
new ResizeObserver(fitBar).observe($('player'));
const drawThumb = () => recordEntry && $('thumb').firstChild.getContext('2d').drawImage(coverOf(recordEntry.album), 0, 0, 112, 112);
coversWait.push(() => recordEntry && (drawThumb(), mediaSay(recordEntry)));
recordOn('song', () =>
{
    const e = recordEntry;
    $('player').hidden = !e;
    fitBar();
    if (e)
    {
        $('song').textContent = e.album.tracks[e.k];
        $('length').textContent = minutes(e.seconds || 0), $('seek').max = Math.floor(e.seconds || 1);
        coverReady && drawThumb();
        mediaSay(e);
    }
    refreshAlbum(), markPlaying(), state(), clockHand();
});
function state()
{
    const e = recordEntry, on = !!e && !recordPaused, mine = e && opened && e.album.id == opened.id;
    $('player').classList.toggle('paused', !on), $('player').classList.toggle('waiting', recordWaiting());
    e && ($('by').textContent = recordWaiting() ? recordTime() > 1 ? 'Still making this part…' : 'Making the song…' : `${e.album.band}, ${e.album.title}`);
    $('play').setAttribute('aria-label', on ? 'Pause' : 'Play');
    document.querySelector('.record')?.classList.toggle('on', !!mine && on);
    $('playalbum') && ($('playalbum').textContent = asked && asked.id == opened.id ? making : mine ? on ? 'Pause' : 'Play' : 'Play album');
    'mediaSession' in navigator && (navigator.mediaSession.playbackState = !e ? 'none' : on ? 'playing' : 'paused');
}
recordOn('state', state);
recordOn('failed', whole => say(whole ? 'These songs could not be made here: this device may be short of memory.' : 'That song could not be made, so on to the next one.'));
let dragging = false;
// the bar: played, there to play, being made (past what is there, nothing is played: a jump ahead leaves the bar showing how far the making is)
function reach()
{
    const { ready, doing } = recordReach(), s = $('seek');
    for (const [name, v] of [['--at', Math.min(ready, s.value/(s.max || 1))], ['--ready', ready], ['--doing', doing]])
        s.style.setProperty(name, v.toFixed(4));
    s.title = ready < 1 ? 'The bright part can play now. The rest is still being made.' : '';
}
function clockHand()
{
    const t = recordTime();
    $('time').textContent = minutes(t);
    dragging || ($('seek').value = t);
    reach();
    $('seek').setAttribute('aria-valuetext', minutes(t));
    comingUp();
}
setInterval(() => recordEntry && !document.hidden && clockHand(), 250);
$('seek').oninput = () => (dragging = true, reach(), $('time').textContent = minutes(+$('seek').value));
// (let go where it was taken up, a slider says nothing of a change: so the end of the press is asked for as well)
const drop = () => dragging && (dragging = false, recordSeek(+$('seek').value));
$('seek').onchange = drop;
for (const type of ['pointerup', 'pointercancel'])
    addEventListener(type, () => setTimeout(drop));
$('volume').value = 100*recordKept.volume;
$('volume').oninput = () => recordVolume($('volume').value/100);
$('volume').onchange = () => recordVolumeSet($('volume').value/100);
$('play').onclick = press.play, $('next').onclick = press.next, $('previous').onclick = press.previous;
$('thumb').onclick = () => recordEntry && (location.hash = recordEntry.album.id);

// the album a band sends for this one heard whole: its songs are chosen while the last song it takes is half over, and it comes as that one is heard
const nextOf = album => recordOwned(album) ? recordComing(recordBandNamed(album.band)) : null;
let comingFor = null;
function comingUp()
{
    const e = recordEntry;
    if (!e || comingFor == e || !e.whole || recordTime() < e.seconds/2 || recordHeard(e.album.id, e.k) || recordHeardOf(e.album) < e.album.tracks.length - 1)
        return;
    comingFor = e;
    const next = nextOf(e.album);
    next && songsOf(next).catch(() => {});
}
recordOn('heard', album =>
{
    // (what this album brought: more than one, where one of them was heard whole from a link before)
    const band = recordBandNamed(album.band), came = recordWhole(album) ? recordEarned(band).slice(recordEarned(band, album).length).filter(a => !recordKept.changed.wrapped[a.id]) : []; // (each comes once)
    nameAgain(album);
    if (came.length)
    {
        for (const next of came)
            recordPut('wrapped', next.id, true), songsOf(next).catch(() => {});
        wallOld = true, opened || showWall(wallShows);
        say(`${album.band} sent you ${came.length > 1 ? 'new records' : 'a new record'}.`, make('button', { text: 'See it', onclick: () => (location.hash = album.id, setTimeout(() => document.querySelector('.also .wrapped')?.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' }), 60)) }));
    }
    refreshAlbum();
});

// (the keyboard's and the phone's own play buttons)
function mediaSay(e)
{
    if (!('mediaSession' in navigator) || typeof MediaMetadata != 'function')
        return;
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: e.album.tracks[e.k], artist: e.album.band, album: e.album.title, artwork: coverMade.has(e.album.id) ? [{ src: coverMade.get(e.album.id).toDataURL('image/jpeg', .85), sizes: `${coverSize}x${coverSize}`, type: 'image/jpeg' }] : [] }); } catch (x) {}
}
if ('mediaSession' in navigator)
    for (const [what, f] of [['play', () => recordPaused && press.play()], ['pause', () => recordPaused || press.play()], ['nexttrack', press.next], ['previoustrack', press.previous], ['seekto', d => recordSeek(d.seekTime)]])
        try { navigator.mediaSession.setActionHandler(what, f); } catch (e) {}
addEventListener('keydown', e =>
{
    byKeys = true;
    if (e.ctrlKey || e.metaKey || e.altKey)
        return;
    // (a button the keyboard has come to answers Space itself; the sliders have no use for these keys)
    if (e.key == ' ' && !e.target.closest('button') && recordEntry) e.preventDefault(), e.repeat || press.play();
    else if (!e.repeat && e.key == 'Escape' && opened) goBack();
    else if (!e.repeat && e.code == 'KeyN') press.next();
    else if (!e.repeat && e.code == 'KeyP') press.previous();
});
// (a button or a link pressed with a mouse or a finger gives the keys back to the page: only the keyboard's own way to it keeps them there. The one that
// has the focus by now: the list of songs may have been made again since the press)
addEventListener('pointerdown', () => byKeys = false);
addEventListener('click', e => e.detail && e.target.closest('button,a') && document.activeElement?.closest('button,a')?.blur());

route();
coverFontsLoad().then(() => (coverReady = true, coversWait.splice(0).forEach(f => f()), coverNext()));
