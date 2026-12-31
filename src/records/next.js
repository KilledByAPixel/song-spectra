'use strict';

///////////////////////////////////////////////////////////////////////////////
// next.js - Song Spectra Records: every album by its id, and a band's next ones, without end
//
// recordAlbums: the 54 albums, each with its band, style, number (the band's first, second, ...) and songs (collection.js).
// recordFind(id): an album by its id, or nothing. 'LOFI-03' is one of the 54; 'LOFI-03.2' the second album of the band whose first record is LOFI-03.
// recordNext(band, n): the band's album number n, past those of the 54: the same for everyone, as only the band's name and n decide it. It has no songs yet:
//   recordChoose(album, recordAllowed(album)) chooses them.
//
// A band's tunes are dealt into three hands, one an album in turn, so no tune comes back within two albums. Its first records hold the first hands.
///////////////////////////////////////////////////////////////////////////////

const recordBandNamed = name => recordBands.find(b => b.name == name);

// a list in an order of its own for each text
const recordShuffled = (list, text) => list.map((x, i) => [recordHash(text + ' ' + i), x]).sort((a, b) => a[0] - b[0]).map(v => v[1]);

// a stored album's songs, whole again
const recordSongs = (album, stored) => stored.map(([seed, other, move, bpm, key, scale, hook, seconds], k) => ({ title: album.tracks[k], seed, sounds: other ? album.sister : album.sounds, move,
    ...(recordIsShort(album.tracks[k]) && { short: 1 }), ...(k == stored.length - 1 && { last: 1 }), bpm, key, scale, hook, seconds }));

const recordAlbums = recordBands.flatMap(band => band.albums.map((a, i) =>
{
    const album = { ...a, letters: a.letters || band.letters, font: band.font, style: band.style, band: band.name, number: i + 1 };
    typeof recordStored != 'undefined' && recordStored[a.id] && (album.songs = recordSongs(album, recordStored[a.id]));
    return album;
})).sort((a, b) => a.id < b.id ? -1 : 1);
const recordStyles = Object.keys(recordShapesOf).filter(s => recordAlbums.some(a => a.style == s));

function recordFind(id)
{
    const [, first, n] = /^([A-Z]+-\d\d)(?:\.([1-9]\d{0,2}))?$/.exec(id) || [], album = first && recordAlbums.find(a => a.id == first);
    if (!album || !n)
        return album;
    const band = recordBandNamed(album.band);
    return band.albums[0].id == first && +n > band.albums.length ? recordNext(band, +n) : undefined;
}
// the band's album after this one
const recordAfter = album => { const band = recordBandNamed(album.band), n = album.number + 1; return n <= band.albums.length ? recordAlbums.find(a => a.id == band.albums[n - 1].id) : recordNext(band, n); };

// which of its three hands of tunes a band plays on album n (of the tunes its style still draws: studioOn)
function recordTunes(band, n)
{
    const all = recordShuffled(studioOn(studioLibrary[band.style], studioLibrary[band.style].hooks).map(h => h.id), band.name + ' tunes'), mine = recordAlbums.filter(a => a.band == band.name).map(a => new Set(a.songs.map(s => s.hook))),
        size = Math.ceil(all.length/3), rest = all.filter(h => !mine.some(m => m.has(h)));
    const hands = [0, 1, 2].map(i => { const have = [...mine[i] || []]; return [...have, ...rest.splice(0, size - have.length)]; });
    hands[2].push(...rest);
    return new Set(hands[(n - 1)%3]);
}
function recordAllowed(album)
{
    const tunes = recordTunes(recordBandNamed(album.band), album.number);
    return d => tunes.has(d.sHook) ? 0 : 1000;
}

function recordNext(band, n)
{
    const home = band.albums[0], rng = musicSeeded(recordHash(`${band.name} album ${n}`)), of = list => musicPick(rng, list), past = n - 1 - band.albums.length,
        sounds = studioLibrary[band.style].palettes.map(p => p.name), mine = [...new Set(band.albums.flatMap(a => [a.sounds, a.sister]))];
    // (its own sounds more often than not, its shapes, colours and pictures each in an order of the band's own, so none comes twice running. Every third
    // album goes back to the kind of picture it began with)
    const main = rng() < .6 ? of(mine) : of(sounds), sister = of(sounds.filter(s => s != main)), last = band.albums[band.albums.length - 1];
    const turn = (list, what, was) => { const l = recordShuffled(list, band.name + what); return l[(past + (l[0] == was ? 1 : 0))%l.length]; };
    const kinds = Object.keys(coverKinds).filter(k => k != home.kind), palettes = Object.keys(coverPalettes).filter(p => !band.albums.some(a => a.palette == p));
    const shape = turn(recordShapesOf[band.style], 'shapes', last.shape), long = band.style == 'chiptune' ? 1 : band.style == 'ambient' ? -1 : 0;
    const album = { id: `${home.id}.${n}`, band: band.name, style: band.style, number: n, kind: past%3 == 2 ? home.kind : turn(kinds, 'kinds'), palette: turn(palettes, 'colours'),
        letters: rng() < .65 ? band.letters : of(Object.keys(coverLetters)), font: band.font, seed: 1000 + Math.floor(rng()*9000), shape, sounds: main, sister, pace: Math.round((.3 + .4*rng())*100)/100 };
    return Object.assign(album, recordTitles(band, n, 6 + long + Math.floor(rng()*3), shape, rng));
}

// ---- titles ----

// what an album can be about. one: titles of a word; n: things, one of them; a: what they are like; long: titles of their own
const recordThemes =
{
    sea:       { one: ['Swash', 'Kelp', 'Estuary', 'Ballast', 'Driftwood', 'Brine', 'Leeward', 'Sandbar'], n: ['Buoy', 'Pier', 'Sail', 'Tidepool', 'Dinghy', 'Foghorn', 'Gull', 'Anchor'], a: ['Salt', 'Tidal', 'Rusty', 'Windward', 'Shallow'], long: ['Nobody Swims in March', 'The Boat Has a Name Already', 'Salt in the Piano', 'Gulls Hold a Meeting'] },
    road:      { one: ['Merge', 'Hubcap', 'Mileage', 'Shoulder', 'Detour', 'Dashboard', 'Cruise', 'Odometer'], n: ['Exit', 'Headlight', 'Guardrail', 'Diner', 'Milepost', 'Toll Booth', 'Glovebox', 'Billboard'], a: ['Unpaved', 'Two-Lane', 'Rented', 'Late', 'Scenic'], long: ['Are We There Yet, Honestly', 'Radio Fades at the County Line', 'All the Good Songs Are on Side Roads', 'Coffee for the Driver'] },
    winter:    { one: ['Flurry', 'Mittens', 'Sleet', 'Hoarfrost', 'Drift', 'Shovel', 'Solstice', 'Slush'], n: ['Snowbank', 'Scarf', 'Sled', 'Radiator', 'Icicle', 'Chimney', 'Lantern', 'Skate'], a: ['Frosted', 'Knitted', 'Snowbound', 'Pale', 'January'], long: ['The Bus Is Not Coming', 'Six Blankets and a Dog', 'Dark by Four Thirty', 'Somebody Salted the Steps'] },
    machines:  { one: ['Flywheel', 'Solder', 'Torque', 'Gasket', 'Actuator', 'Ratchet', 'Coolant', 'Governor'], n: ['Gear', 'Piston', 'Lever', 'Conveyor', 'Valve', 'Switch', 'Crane', 'Spring'], a: ['Greased', 'Idle', 'Hydraulic', 'Spare', 'Overbuilt'], long: ['Do Not Remove This Panel', 'It Hums When It Is Happy', 'Turn It Off and On', 'Lunch Break for Robots'] },
    garden:    { one: ['Mulch', 'Clover', 'Perennial', 'Compost', 'Nectar', 'Arbor', 'Hydrangea', 'Dew'], n: ['Trowel', 'Hedge', 'Bulb', 'Beehive', 'Wheelbarrow', 'Sundew', 'Seedpod', 'Gatepost'], a: ['Overgrown', 'Potted', 'Climbing', 'Tangled', 'Sunlit'], long: ['The Tomatoes Have Won', 'Talking to the Ferns', 'Weeds With Ambition', 'Something Is Eating the Lettuce'] },
    space:     { one: ['Apogee', 'Payload', 'Regolith', 'Parsec', 'Splashdown', 'Aphelion', 'Airlock', 'Telemetry'], n: ['Comet', 'Satellite', 'Crater', 'Probe', 'Antenna', 'Spacesuit', 'Orbit', 'Capsule'], a: ['Outer', 'Weightless', 'Pressurized', 'Uncharted', 'Slow'], long: ['Houston Is Asleep', 'The View Is Mostly Black', 'Sandwiches in Zero Gravity', 'Signal Delay, Nine Minutes'] },
    hotel:     { one: ['Lobby', 'Turndown', 'Minibar', 'Concierge', 'Mezzanine', 'Bellhop', 'Linen', 'Occupancy'], n: ['Elevator', 'Keycard', 'Chandelier', 'Suitcase', 'Balcony', 'Hallway', 'Bathrobe', 'Doorman'], a: ['Vacant', 'Carpeted', 'Complimentary', 'Upstairs', 'Faded'], long: ['Please Do Not Disturb the Ghost', 'Breakfast Ends at Ten', 'Room With a Partial View', 'The Ice Bucket Knows'] },
    kitchen:   { one: ['Simmer', 'Colander', 'Crumbs', 'Yeast', 'Skillet', 'Cinnamon', 'Dishrag', 'Leftovers'], n: ['Teapot', 'Spoon', 'Oven', 'Lemon', 'Recipe', 'Toaster', 'Apron', 'Cupboard'], a: ['Buttered', 'Warm', 'Chipped', 'Second-Best', 'Slightly Burnt'], long: ['Too Many Cooks, Good Soup', 'Eat Standing Up', 'The Good Plates Come Out', 'Midnight Is for Toast'] },
    trains:    { one: ['Caboose', 'Trestle', 'Conductor', 'Junction', 'Railyard', 'Signalman', 'Timetable', 'Turnstile'], n: ['Platform', 'Sleeper Car', 'Tunnel', 'Whistle', 'Ticket', 'Boxcar', 'Crossing', 'Depot'], a: ['Express', 'Delayed', 'Northbound', 'Unscheduled', 'Second-Class'], long: ['Mind the Gap, Mind the Rain', 'Facing Backwards', 'The Quiet Carriage Is Not', 'All Change, Please'] },
    desert:    { one: ['Mesa', 'Saguaro', 'Adobe', 'Tumbleweed', 'Arroyo', 'Oasis', 'Sirocco', 'Dune'], n: ['Cactus', 'Canteen', 'Coyote', 'Windmill', 'Canyon', 'Lizard', 'Well', 'Rattle'], a: ['Sunbaked', 'Dry', 'Copper', 'Endless', 'Wide'], long: ['Shade Costs Extra', 'The Lizard Was Here First', 'Ninety Miles to Water', 'Everything Shimmers at Two'] },
    office:    { one: ['Stapler', 'Memo', 'Cubicle', 'Spreadsheet', 'Overtime', 'Toner', 'Payroll', 'Swivel'], n: ['Desk', 'Printer', 'Meeting', 'Paperclip', 'Filing Cabinet', 'Water Cooler', 'Inbox', 'Lanyard'], a: ['Beige', 'Mandatory', 'Quarterly', 'Ergonomic', 'Pending'], long: ['This Could Have Been a Letter', 'Reply All by Accident', 'Casual Friday, Formal Monday', 'Who Took the Good Chair'] },
    library:   { one: ['Overdue', 'Appendix', 'Marginalia', 'Hardcover', 'Footnote', 'Index', 'Foreword', 'Vellum'], n: ['Bookmark', 'Atlas', 'Reading Lamp', 'Card Catalog', 'Chapter', 'Ladder', 'Encyclopedia', 'Shelf'], a: ['Annotated', 'Dusty', 'Borrowed', 'Illustrated', 'Unabridged'], long: ['Shh, It Is Getting Good', 'Spoilers in the Preface', 'The Butler Did Not', 'Due Back Tuesday'] },
    fair:      { one: ['Carousel', 'Calliope', 'Popcorn', 'Raffle', 'Juggler', 'Stilts', 'Confetti', 'Trapeze'], n: ['Ferris Wheel', 'Ticket Booth', 'Candy Apple', 'Tent', 'Balloon', 'Funhouse Mirror', 'Goldfish', 'Bumper Car'], a: ['Striped', 'Dizzy', 'Sugared', 'Painted', 'Traveling'], long: ['You Must Be This Tall', 'The Clown Has a Day Job', 'Win One for the Shelf', 'Cotton Candy in the Rain'] },
    weather:   { one: ['Isobar', 'Mizzle', 'Overcast', 'Humid', 'Squall', 'Cumulus', 'Doldrums', 'Thunderhead'], n: ['Umbrella', 'Raincoat', 'Weathervane', 'Rainbow', 'Storm Door', 'Drainpipe', 'Puddle', 'Forecast'], a: ['Partly Cloudy', 'Damp', 'Breezy', 'Gray', 'Seasonal'], long: ['Forty Percent Chance of Something', 'The Sun Is Out, Look Busy', 'Wind From the Usual Direction', 'Good Drying Day'] },
    forest:    { one: ['Lichen', 'Acorn', 'Thicket', 'Sapwood', 'Burrow', 'Bramble', 'Understory', 'Conifer'], n: ['Owl', 'Clearing', 'Pinecone', 'Footpath', 'Fox', 'Tree Stump', 'Hollow', 'Fern'], a: ['Mossy', 'Whispering', 'Crooked', 'Evergreen', 'Unmarked'], long: ['The Trail Was Here Yesterday', 'Every Owl Has a Question', 'Deer Do Not Queue', 'Leave Only Footprints, Muddy Ones'] },
    museum:    { one: ['Plinth', 'Curator', 'Fresco', 'Artifact', 'Diorama', 'Marble', 'Provenance', 'Patina'], n: ['Statue', 'Vase', 'Dinosaur', 'Gift Shop', 'Velvet Rope', 'Portrait', 'Sundial', 'Gallery'], a: ['Priceless', 'Unsigned', 'Restored', 'Dim', 'Gilded'], long: ['Please Touch Nothing', 'Untitled, Oil on Tuesday', 'The Skeleton Is a Copy', 'Bench in Front of the Big One'] },
    cinema:    { one: ['Matinee', 'Usher', 'Montage', 'Intermission', 'Outtake', 'Subtitle', 'Celluloid', 'Projector'], n: ['Screen', 'Curtain', 'Reel', 'Ticket Stub', 'Close-Up', 'Trailer', 'Stunt Double', 'Balcony Seat'], a: ['Silent', 'Double', 'Black-and-White', 'Low-Budget', 'Widescreen'], long: ['The Dog Survives', 'Credits Nobody Reads', 'Seen It, Seen It Again', 'Based on a Mostly True Story'] },
    school:    { one: ['Recess', 'Chalk', 'Homeroom', 'Cafeteria', 'Protractor', 'Detention', 'Semester', 'Flashcards'], n: ['Locker', 'Lunchbox', 'Blackboard', 'Spelling Bee', 'Pencil Case', 'Bell', 'Field Trip', 'Report Card'], a: ['Sharpened', 'Absent', 'Folded', 'Permanent', 'Extra Credit'], long: ['The Substitute Plays Records', 'My Dog, the Critic', 'Longest Hour of the Week', 'Show Your Work'] },
    mountain:  { one: ['Summit', 'Scree', 'Basecamp', 'Cairn', 'Timberline', 'Echo', 'Ridgeline', 'Carabiner'], n: ['Goat', 'Chairlift', 'Avalanche', 'Rope Bridge', 'Boulder', 'Alpine Hut', 'Glacier', 'Compass'], a: ['Steep', 'Thin-Aired', 'Granite', 'Upper', 'Snowcapped'], long: ['The Goat Knows a Shortcut', 'It Looked Smaller on the Map', 'Yodel, Then Wait', 'Halfway Is Also a Place'] },
    island:    { one: ['Atoll', 'Hammock', 'Coconut', 'Castaway', 'Monsoon', 'Lagoon', 'Mango', 'Archipelago'], n: ['Palm Tree', 'Hut', 'Raft', 'Parrot', 'Seashell', 'Volcano', 'Bottle', 'Ferry'], a: ['Uninhabited', 'Barefoot', 'Volcanic', 'Shipwrecked', 'Lazy'], long: ['Population: Me', 'The Ferry Runs When It Runs', 'Message in the Wrong Bottle', 'Sand in the Tape Deck'] },
    toys:      { one: ['Yo-Yo', 'Marbles', 'Kaleidoscope', 'Dominoes', 'Jigsaw', 'Pinwheel', 'Hopscotch', 'Slinky Stairs'], n: ['Robot', 'Spinning Top', 'Kite', 'Music Box', 'Dollhouse', 'Train Set', 'Rubber Duck', 'Rocking Horse'], a: ['Wind-Up', 'Wooden', 'Plastic', 'Missing', 'Bouncy'], long: ['Batteries Not Included', 'One Piece Under the Sofa', 'Ages Three and Up and Up', 'The Bear Has Seen Things'] },
    workshop:  { one: ['Sawdust', 'Dovetail', 'Lathe', 'Varnish', 'Plywood', 'Calipers', 'Woodgrain', 'Rivet'], n: ['Hammer', 'Toolbox', 'Ladder', 'Workbench', 'Paint Can', 'Hinge', 'Tape Measure', 'Nail'], a: ['Unfinished', 'Sanded', 'Handmade', 'Leftover', 'Level'], long: ['Measure Twice, Shrug Once', 'It Was Like That When I Got Here', 'Glue Takes Twenty-Four Hours', 'One Screw Left Over'] },
    laundry:   { one: ['Lint', 'Fabric', 'Spin Cycle', 'Clothesline', 'Starch', 'Bleach', 'Tumble', 'Delicates'], n: ['Odd Sock', 'Quarter', 'Sweater', 'Washing Machine', 'Pillowcase', 'Button', 'Ironing Board', 'Pocket'], a: ['Shrunken', 'Pressed', 'Soapy', 'Mismatched', 'Line-Dried'], long: ['The Dryer Ate the Other One', 'Wash Dark Colors Separately', 'Twenty Minutes Left', 'Found a Note in the Pocket'] },
    birds:     { one: ['Plumage', 'Murmuration', 'Fledgling', 'Roost', 'Migration', 'Starling', 'Birdbath', 'Tailfeather'], n: ['Heron', 'Nest', 'Sparrow', 'Feather', 'Magpie', 'Birdhouse', 'Crow', 'Penguin'], a: ['Flightless', 'Early', 'Speckled', 'Southbound', 'Noisy'], long: ['The Crow Remembers You', 'Breadcrumb Economics', 'Penguins at a Bus Stop', 'Dawn Chorus, Take Two'] },
    town:      { one: ['Crosstown', 'Streetlight', 'Awning', 'Newsstand', 'Cobblestone', 'Fire Escape', 'Curfew', 'Side Street'], n: ['Corner Store', 'Phone Booth', 'Stoop', 'Taxi', 'Bakery', 'Clock Tower', 'Barbershop', 'Lamppost'], a: ['Downtown', 'Neighborly', 'Brick', 'Sunday', 'After-Hours'], long: ['The Bakery Opens at Five', 'Everybody Knows Your Dog', 'Parallel Parking in Public', 'The Clock Is Always Wrong'] },
};
const recordPatterns = [n => `Nobody Owns the ${n}`, n => `A ${n} for Every Room`, n => `Notes From the ${n}`, n => `The ${n} Is Not for Sale`, n => `Borrow My ${n}`, n => `How to Draw a ${n}`, n => `${n}, Slightly Used`, n => `The Last ${n} in Town`, n => `One ${n}, No Waiting`, n => `Ask the ${n}`,
    n => `Under the ${n}`, n => `Goodbye to the ${n}`, n => `${n} at Closing Time`, n => `The Other ${n}`, n => `Third ${n} on the Left`, n => `Waiting on a ${n}`];

// an album's title and its songs': on a theme the band has not had for as long as there are themes; titles of a word, of two and longer ones mixed, none that a
// record of the 54 has. Its single is named like the album
let recordTaken;
function recordTitles(band, n, count, shape, rng)
{
    recordTaken ||= new Set(recordBands.flatMap(b => b.albums.flatMap(a => a.tracks)));
    const themes = Object.keys(recordThemes), th = recordThemes[recordShuffled(themes, band.name + ' themes')[n%themes.length]], used = new Set, an = x => x.replace(/\b(a|A) (?=[AEIOU])/g, '$1n ');
    // (never the same thing named twice on an album)
    const fresh = make => { for (let i = 0; ; ++i) { const x = make(), words = x.split(/[^A-Za-z-]+/).filter(w => w.length > 2 && !/^(the|one|not|for|and|from|every|its|has|are|you|was|like)$/i.test(w)); if (i > 60 || !recordTaken.has(x) && !words.some(w => used.has(w))) return words.forEach(w => used.add(w)), x; } };
    const one = () => musicPick(rng, th.one), two = () => musicPick(rng, th.a) + ' ' + musicPick(rng, th.n), odd = () => an(musicPick(rng, recordPatterns)(musicPick(rng, th.n))), long = () => rng() < .5 ? musicPick(rng, th.long) : odd();
    const title = fresh(() => rng() < .2 ? musicPick(rng, th.long) : rng() < .65 ? odd() : two()), back = shape == 'bookends' ? 1 : 0, tracks = [];
    const kinds = recordShuffled([one, one, one, two, two, long, long, two, one], `${band.name} ${n} kinds`);
    while (tracks.length < count - 1 - back)
        tracks.push(fresh(kinds[tracks.length%kinds.length]));
    const at = shape == 'peak' || shape == 'night' ? Math.round((count - 1)*.6) : 1 + Math.floor(rng()*2);
    tracks.splice(at, 0, title);
    back && tracks.push(tracks[0] + ' (Reprise)');
    // (an interlude now and then, past the middle)
    const short = count - 2;
    rng() < .35 && count > 6 && !back && tracks[short] != title && (tracks[short] = tracks[short].split(' ').length < 4 ? tracks[short] + ' (Interlude)' : tracks[short]);
    return { title, tracks };
}
