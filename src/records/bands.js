'use strict';

///////////////////////////////////////////////////////////////////////////////
// bands.js - Song Spectra Records: the made-up bands and their 54 albums
//
// Every band here is invented. Each name and album title was looked up online (2026-12-31), and changed if a musician, band or label of that name turned up.
//
// recordBands: { name, style, font, letters, albums: [...] }. An album: { id, title, kind, palette, letters, seed (its cover, covers.js), shape (flow.js),
//   sounds (its main set of sounds), sister (the other set, on one or two songs), pace (0 slow to 1 fast, in what its style allows), tracks (their titles) }.
// The titles say what a song is for: the one named like the album is its single, "(Interlude)" is short, "(Reprise)" plays the first song's tune again.
//
// Their next albums are made by next.js.
///////////////////////////////////////////////////////////////////////////////

const recordBands =
[
    // ---- Synthwave ----
    { name: 'Pacific Tollway', style: 'synthwave', font: 'script', letters: 'base', albums: [
        { id: 'SYNTH-01', title: 'Every Exit West', kind: 'sun', palette: 'dusk', seed: 11, shape: 'burn', sounds: 'Sunset Brass', sister: 'Coast Road', pace: .5,
            tracks: ['Toll Plaza', 'Sunglasses Indoors', 'Every Exit West', 'Palmetto', 'Rest Stop Payphone (Interlude)', 'Overpass', 'Convertible Weather', 'Where the Road Gets Wider'] },
        { id: 'SYNTH-05', title: 'Heat Haze Motel', kind: 'sun', palette: 'ember', letters: 'strip', seed: 26, shape: 'sides', sounds: 'Coast Road', sister: 'Sunset Brass', pace: .45,
            tracks: ['Vacancy', 'Heat Haze Motel', 'Ice Machine', 'Swimming Pool With No Water', 'Room 12', 'Mirage Maintenance', 'Bedside Radio (Interlude)', 'Checkout at Eleven'] }] },
    { name: 'Quartz Cabinet', style: 'synthwave', font: 'round', letters: 'crown', albums: [
        { id: 'SYNTH-02', title: 'Forty-One Facets', kind: 'crystal', palette: 'lagoon', seed: 23, shape: 'comedown', sounds: 'Glass Boulevard', sister: 'Velvet Horizon', pace: .4,
            tracks: ['Cut Glass', 'Refraction', 'Forty-One Facets', 'Display Case', 'Carat', 'A Light Behind the Quartz', 'Velvet Lining'] }] },
    { name: 'Far Relay', style: 'synthwave', font: 'type', letters: 'corners', albums: [
        { id: 'SYNTH-03', title: 'Moons We Rented', kind: 'planet', palette: 'peacock', seed: 17, shape: 'night', sounds: 'Midnight Pulse', sister: 'Neon Drive', pace: .6,
            tracks: ['Countdown, Casual', 'Moons We Rented', 'Perigee', 'Low Gravity Disco', 'Ring Traffic', 'Docking Lights', 'Leaving the Keys on the Moon'] }] },
    { name: 'Late Bus', style: 'synthwave', font: 'grotesk', letters: 'spine', albums: [
        { id: 'SYNTH-04', title: 'The 2:15 Downtown', kind: 'skyline', palette: 'blueprint', seed: 32, shape: 'peak', sounds: 'Neon Drive', sister: 'Midnight Pulse', pace: .7,
            tracks: ['Exact Change', 'Skyline Through Rain', 'Transfer', 'Third Street, Then Fourth', 'The 2:15 Downtown', 'Last Stop Announcements', 'Night Fare'] }] },
    { name: 'Arcade of Noon', style: 'synthwave', font: 'round', letters: 'crown', albums: [
        { id: 'SYNTH-06', title: 'Shadows at a Quarter Past', kind: 'monolith', palette: 'rust', seed: 103, shape: 'bookends', sounds: 'Velvet Horizon', sister: 'Glass Boulevard', pace: .3,
            tracks: ['Colonnade', 'Shadows at a Quarter Past', 'Sundial', 'Empty Fountain', 'Marble Weather', 'The Long Side of the Square', 'Colonnade (Reprise)'] }] },
    // ---- Techno ----
    { name: 'Halvorn', style: 'techno', font: 'fat', letters: 'corners', albums: [
        { id: 'TECH-01', title: 'Nineteen Doorways', kind: 'glow', palette: 'peacock', seed: 112, shape: 'suite', sounds: 'Dub Chamber', sister: 'Empty Platform', pace: .3,
            tracks: ['Threshold', 'First Door on the Left', 'Nineteen Doorways', 'Hinge', 'Corridor Pressure', 'Unlit Room', 'Way Out'] },
        { id: 'TECH-04', title: 'Furnace Etiquette', kind: 'glow', palette: 'ember', letters: 'crown', seed: 134, shape: 'night', sounds: 'Concrete Room', sister: 'Night Depot', pace: .5,
            tracks: ['Pilot Light', 'Furnace Etiquette', 'Slag', 'Nine Hundred Degrees', 'Bellows', 'Embers, Unattended'] }] },
    { name: 'KORD-9', style: 'techno', font: 'wide', letters: 'spine', albums: [
        { id: 'TECH-02', title: 'Phase Error 9', kind: 'moire', palette: 'acid', seed: 19, shape: 'peak', sounds: 'Acid Cellar', sister: 'First Machine', pace: .75,
            tracks: ['Calibrate', 'Interference', 'Slip Angle', 'Phase Error 9', 'Overcorrect', 'Nominal Again'] }] },
    { name: 'Staubform', style: 'techno', font: 'type', letters: 'corners', albums: [
        { id: 'TECH-03', title: 'Dust Takes a Shape', kind: 'attractor', palette: 'gold', seed: 101, shape: 'comedown', sounds: 'Night Depot', sister: 'Steel Tunnel', pace: .4,
            tracks: ['Particulate', 'Dust Takes a Shape', 'Orbit Without Center', 'Static Cling', 'Settling', 'Vacuum Seal', 'What the Light Left'] }] },
    { name: 'Oktavolt', style: 'techno', font: 'grotesk', letters: 'corners', albums: [
        { id: 'TECH-05', title: 'Two Pendulums at Dinner', kind: 'scope', palette: 'voltage', seed: 109, shape: 'trip', sounds: 'First Machine', sister: 'Acid Cellar', pace: .55,
            tracks: ['At Rest', 'Swing Low Voltage', 'Two Pendulums at Dinner', 'Oscilloscope Manners', 'Damping', 'Period', 'At Rest, Later'] }] },
    { name: 'Warpwell', style: 'techno', font: 'wide', letters: 'crown', albums: [
        { id: 'TECH-06', title: 'The Bent Floor', kind: 'stripes', palette: 'kelly', seed: 130, shape: 'burn', sounds: 'Steel Tunnel', sister: 'Dub Chamber', pace: .6,
            tracks: ['Level', 'Load Test', 'The Bent Floor', 'Girder', 'Warped Boards Everywhere', 'Everything Leans'] }] },
    // ---- Deep house ----
    { name: 'Concrete Choir', style: 'house', font: 'narrow', letters: 'base', albums: [
        { id: 'HOUSE-01', title: 'Loading Bay Hymnal', kind: 'words', palette: 'press', seed: 601, shape: 'night', sounds: 'Classic 909', sister: 'Basement Poly', pace: .6,
            tracks: ['Shutter Up', 'Loading Bay Hymnal', 'Pallets', 'Forklift Choir', 'Dock 4', 'Everyone Is on the List', 'Sweep the Floor Twice'] },
        { id: 'HOUSE-04', title: 'Told You Twice Already', kind: 'words', palette: 'lemon', seed: 21, shape: 'peak', sounds: 'Basement Poly', sister: 'Classic 909', pace: .7,
            tracks: ['Word Gets Around', 'Say It Slower', 'Echo Upstairs', 'Call the Neighbors', 'Told You Twice Already', 'Hush', 'Same Again, Please'] }] },
    { name: 'Modern Furniture', style: 'house', font: 'grotesk', letters: 'strip', albums: [
        { id: 'HOUSE-02', title: 'Rooms With Good Corners', kind: 'arcs', palette: 'primary', seed: 13, shape: 'comedown', sounds: 'Afterhours', sister: 'Velvet Deep', pace: .35,
            tracks: ['Floor Plan', 'Rooms With Good Corners', 'Credenza', 'Sofa Diplomacy', 'Lamp Switch', 'Cushion Fort', 'Nobody Moves the Table'] }] },
    { name: 'The Knotsmiths', style: 'house', font: 'retro', letters: 'pile', albums: [
        { id: 'HOUSE-03', title: 'Over, Under, Over Again', kind: 'ribbons', palette: 'seventies', seed: 120, shape: 'sides', sounds: 'Velvet Deep', sister: 'Afterhours', pace: .5,
            tracks: ['First Loop', 'Slipknot', 'Over, Under, Over Again', 'Tangle Theory', 'Loose End', 'Bowline', 'Double Hitch', 'Untied by Morning'] }] },
    { name: 'Pith & Peel', style: 'house', font: 'groovy', letters: 'crown', albums: [
        { id: 'HOUSE-05', title: 'Second Squeeze Social', kind: 'citrus', palette: 'mint', seed: 205, shape: 'daynight', sounds: 'Terrace Piano', sister: 'Last Train', pace: .4,
            tracks: ['Breakfast Terrace', 'Zest', 'Second Squeeze Social', 'Pulp Nonfiction', 'Paper Umbrellas', 'Bitter Orange', 'Rind'] }] },
    { name: 'Saint Voltage', style: 'house', font: 'fat', letters: 'strip', albums: [
        { id: 'HOUSE-06', title: 'Rose Window Disco', kind: 'glass', palette: 'garden', seed: 108, shape: 'bookends', sounds: 'Last Train', sister: 'Terrace Piano', pace: .45,
            tracks: ['Procession', 'Stained', 'Rose Window Disco', 'Lead Lines', 'Candle Budget', 'Sunday in Color', 'Procession (Reprise)'] }] },
    // ---- Lo-fi ----
    { name: 'Paper Lighthouse', style: 'lofi', font: 'serif', letters: 'pile', albums: [
        { id: 'LOFI-01', title: 'Slow Weather Report', kind: 'paper', palette: 'mint', seed: 14, shape: 'comedown', sounds: 'Rainy Upright', sister: 'Window Seat', pace: .35,
            tracks: ['Barometer', 'Slow Weather Report', 'Drizzle', 'Cloud Inventory', 'Wet Newspaper', 'Tea Before Thunder', 'Puddle', 'Clearing Later, Maybe'] },
        { id: 'LOFI-06', title: 'The Shallow End Is Closed', kind: 'paper', palette: 'voltage', letters: 'crown', seed: 501, shape: 'burn', sounds: 'Window Seat', sister: 'Tape Rhodes', pace: .6,
            tracks: ['Towel', 'Lifeguard on Lunch', 'Chlorine', 'The Shallow End Is Closed', 'Floaties', 'Cannonball Practice', 'Locker 31', 'Everybody Out of the Pool'] }] },
    { name: 'Pencil Rewind', style: 'lofi', font: 'retro', letters: 'crown', albums: [
        { id: 'LOFI-02', title: 'Side C Only', kind: 'cassette', palette: 'choco', seed: 921, shape: 'room', sounds: 'Tape Rhodes', sister: 'Corner Vibes', pace: .5,
            tracks: ['Press Play and Record', 'Side C Only', 'Hiss', 'Borrowed Walkman', 'Rewind With a Pencil', 'Track Names in Pen', 'Auto Stop'] }] },
    { name: 'Lampwing', style: 'lofi', font: 'book', letters: 'crown', albums: [
        { id: 'LOFI-03', title: 'Porch Light Regulars', kind: 'moth', palette: 'olive', seed: 202, shape: 'sides', sounds: 'Corner Vibes', sister: 'Low Lamp', pace: .5,
            tracks: ['Dusk Shift', 'Porch Light Regulars', 'Wingbeat', 'Screen Door', 'Sixty Watts', 'Small Talk With Moths', 'Crickets (Interlude)', 'Lights Out, Everyone'] }] },
    { name: 'Snowed Inn', style: 'lofi', font: 'book', letters: 'crown', albums: [
        { id: 'LOFI-04', title: 'Somebody Left a Light', kind: 'cabin', palette: 'slate', seed: 207, shape: 'bookends', sounds: 'Midnight Study', sister: 'Low Lamp', pace: .3,
            tracks: ['Footprints', 'Kettle', 'Somebody Left a Light', 'Wool Socks', 'Snowplow', 'Dominoes by the Stove', 'Icicle Arithmetic', 'Footprints (Reprise)'] }] },
    { name: 'Mossy Department', style: 'lofi', font: 'serif', letters: 'pile', albums: [
        { id: 'LOFI-05', title: 'Overnight, After Rain', kind: 'mushrooms', palette: 'forest', seed: 204, shape: 'trip', sounds: 'Wooden Attic', sister: 'Rainy Upright', pace: .45,
            tracks: ['Damp', 'Overnight, After Rain', 'Spore Print', 'Log Cabin for Beetles', 'Undergrowth', 'Little Umbrellas', 'Damp, but Later'] }] },
    // ---- Jazz-hop ----
    { name: 'Ferrow & Quince', style: 'jazzhop', font: 'groovy', letters: 'frame', albums: [
        { id: 'JAZZ-01', title: 'Slow Ink Hours', kind: 'marble', palette: 'lagoon', seed: 102, shape: 'sides', sounds: 'Corner Table', sister: 'Back Booth', pace: .45,
            tracks: ['Blotting Paper', 'Slow Ink Hours', 'Fountain Pen', 'Margin Notes', 'Half a Letter', 'Stamp', 'Yours, Eventually'] },
        { id: 'JAZZ-06', title: 'Parlor Swirl', kind: 'marble', palette: 'lilac', letters: 'strip', seed: 122, shape: 'daynight', sounds: 'Corner Table', sister: 'House Piano', pace: .5,
            tracks: ['Sunday Suit', 'Parlor Swirl', 'Lemonade', 'Checkers on the Porch', 'Wallpaper', 'Lamp Oil', 'Goodnight, Piano'] }] },
    { name: 'Perch Committee', style: 'jazzhop', font: 'heavy', letters: 'base', albums: [
        { id: 'JAZZ-02', title: 'Everyone on the Party Line', kind: 'wires', palette: 'lemon', seed: 210, shape: 'peak', sounds: 'Second Set', sister: 'Corner Table', pace: .65,
            tracks: ['Dial Tone', 'Pigeon Minutes', 'Telephone Pole Shuffle', 'Crosstalk', 'Everyone on the Party Line', 'Hang Up First', 'Busy Signal'] }] },
    { name: 'The Fizzmongers', style: 'jazzhop', font: 'round', letters: 'corners', albums: [
        { id: 'JAZZ-03', title: 'Lightly Carbonated', kind: 'bubbles', palette: 'olive', seed: 117, shape: 'trip', sounds: 'Wood and Wire', sister: 'House Piano', pace: .55,
            tracks: ['Bottle Cap', 'Lightly Carbonated', 'Fizz', 'Straw Poll', 'Soda Fountain Rules', 'Ginger', 'Gone Flat, Still Good'] }] },
    { name: 'Elspeth Quill', style: 'jazzhop', font: 'fat', letters: 'frame', albums: [
        { id: 'JAZZ-04', title: 'The Golden Angle Club', kind: 'seeds', palette: 'seventies', seed: 115, shape: 'burn', sounds: 'House Piano', sister: 'Second Set', pace: .5,
            tracks: ['Seedling', 'One Hundred Thirty-Seven Degrees', 'The Golden Angle Club', 'Spiral Bound', 'Sunflower Math', 'Full Bloom at the Bar'] }] },
    { name: 'Inkwell Twins', style: 'jazzhop', font: 'fat', letters: 'crown', albums: [
        { id: 'JAZZ-05', title: 'Tell Me What This Is', kind: 'blot', palette: 'chrome', seed: 121, shape: 'comedown', sounds: 'Back Booth', sister: 'Wood and Wire', pace: .35,
            tracks: ['A Butterfly, Obviously', 'Symmetry', 'Tell Me What This Is', 'Couch', 'Two Dogs Dancing', 'Inkling', 'Same Time Next Week'] }] },
    // ---- Drum and bass ----
    { name: 'Currentine', style: 'dnb', font: 'groovy', letters: 'pile', albums: [
        { id: 'DNB-01', title: 'Undertow Manners', kind: 'flow', palette: 'lagoon', seed: 24, shape: 'burn', sounds: 'Liquid Reese', sister: 'First Light', pace: .5,
            tracks: ['Ankle Deep', 'Undertow Manners', 'Riptide', 'Salt Line', 'Pull', 'Waist Deep', 'Current Affairs', 'Swim Parallel'] },
        { id: 'DNB-06', title: 'Where Two Rivers Argue', kind: 'flow', palette: 'blueprint', letters: 'frame', seed: 31, shape: 'trip', sounds: 'Soft Keys', sister: 'Liquid Reese', pace: .4,
            tracks: ['Headwater', 'Where Two Rivers Argue', 'Silt', 'Oxbow', 'Footbridge', 'Delta', 'Back Upstream'] }] },
    { name: 'Isohypse', style: 'dnb', font: 'type', letters: 'corners', albums: [
        { id: 'DNB-02', title: 'Lines of Equal Sunshine', kind: 'contour', palette: 'forest', seed: 12, shape: 'daynight', sounds: 'Night Vibes', sister: 'Soft Keys', pace: .45,
            tracks: ['Contour', 'Lines of Equal Sunshine', 'South Slope', 'Altitude', 'Shade Map', 'Watershed', 'Dark Side of the Valley'] }] },
    { name: 'Tape Orchard', style: 'dnb', font: 'heavy', letters: 'base', albums: [
        { id: 'DNB-03', title: 'Melt on Purpose', kind: 'glitch', palette: 'candy', seed: 735, shape: 'peak', sounds: 'String Room', sister: 'Night Vibes', pace: .7,
            tracks: ['Tracking', 'Dropout', 'Chew the Tape', 'Smear', 'Melt on Purpose', 'Generation Loss', 'Blank Leader'] }] },
    { name: 'Reef Assembly', style: 'dnb', font: 'serif', letters: 'pile', albums: [
        { id: 'DNB-04', title: 'A Soft Labyrinth', kind: 'coral', palette: 'choco', seed: 107, shape: 'sides', sounds: 'Wooden Roller', sister: 'String Room', pace: .55,
            tracks: ['Wrong Turn', 'A Soft Labyrinth', 'Polyp', 'Dead End With Flowers', 'Breadcrumbs', 'Left, Left, Left', 'Minotaur Nap (Interlude)', 'Surface'] }] },
    { name: 'Upward Bakers', style: 'dnb', font: 'round', letters: 'corners', albums: [
        { id: 'DNB-05', title: 'Ballast Optional', kind: 'balloons', palette: 'cobalt', seed: 206, shape: 'bookends', sounds: 'First Light', sister: 'Wooden Roller', pace: .5,
            tracks: ['Burner', 'Ballast Optional', 'Updraft', 'Sandbag', 'A Field We Can Land In', 'Basket', 'Burner (Reprise)'] }] },
    // ---- Chiptune ----
    { name: 'Dot Matron', style: 'chiptune', font: 'wide', letters: 'base', albums: [
        { id: 'CHIP-01', title: 'Flowerpot Physics', kind: 'halftone', palette: 'press', seed: 15, shape: 'burn', sounds: 'Grey Brick', sister: 'Grey Cartridge', pace: .4,
            tracks: ['Sprout', 'Flowerpot Physics', 'Petal Count', 'Bee Dash', 'Windowsill Level', 'Watering Can Boss', 'Pollen', 'Greenhouse Overflow'] },
        { id: 'CHIP-05', title: 'Perfectly Round', kind: 'halftone', palette: 'kelly', letters: 'corners', seed: 27, shape: 'peak', sounds: 'Red Cartridge', sister: 'Clay Flute', pace: .6,
            tracks: ['Roll', 'Bounce Pass', 'Slope', 'Marble Run', 'Downhill From Here', 'Perfectly Round', 'Rubber', 'Stops Eventually'] }] },
    { name: 'Coin Goblins', style: 'chiptune', font: 'pixel', letters: 'base', albums: [
        { id: 'CHIP-02', title: 'Please Insert Goblin', kind: 'sprites', palette: 'voltage', seed: 113, shape: 'sides', sounds: 'Coin Slot', sister: 'Red Cartridge', pace: .6,
            tracks: ['Press Start, Gently', 'Please Insert Goblin', 'Extra Life', 'Hopping Mad', 'High Score Thief', 'Continue?', 'Cave With a Shop in It', 'Loading (Interlude)', 'Game Over, Good Night'] }] },
    { name: 'Tiny Municipal', style: 'chiptune', font: 'round', letters: 'pile', albums: [
        { id: 'CHIP-03', title: 'Zoning Permit', kind: 'blocks', palette: 'sky', seed: 111, shape: 'trip', sounds: 'Clay Flute', sister: 'Coin Slot', pace: .35,
            tracks: ['Vacant Lot', 'Zoning Permit', 'Crosswalk', 'Tiny Traffic', 'Fountain, Two Tiles Wide', 'Mayor of Nowhere', 'Water Tower', 'City Limits'] }] },
    { name: 'Cartomantic', style: 'chiptune', font: 'fat', letters: 'base', albums: [
        { id: 'CHIP-04', title: 'Stars Nobody Named', kind: 'chart', palette: 'blueprint', seed: 118, shape: 'daynight', sounds: 'Grey Cartridge', sister: 'Cloud Save', pace: .5,
            tracks: ['Daylight Saving Quest', 'Telescope', 'Stars Nobody Named', 'Comet Paperwork', 'The Big Ladle', 'Parallax', 'Constellation Repair', 'Dark Sky Mode'] }] },
    { name: 'Loomhouse', style: 'chiptune', font: 'grotesk', letters: 'corners', albums: [
        { id: 'CHIP-06', title: 'Ninety-Nine Pins', kind: 'thread', palette: 'candy', seed: 105, shape: 'bookends', sounds: 'Cloud Save', sister: 'Grey Brick', pace: .45,
            tracks: ['Spool', 'Ninety-Nine Pins', 'Bobbin', 'Needle\'s Eye View', 'Cross-Stitch Dungeon', 'Hem', 'Pattern Piece', 'Seam Ripper', 'Spool (Reprise)'] }] },
    // ---- Ambient ----
    { name: 'Oskar Vennholt', style: 'ambient', font: 'book', letters: 'frame', albums: [
        { id: 'AMB-01', title: 'Four Rooms Facing North', kind: 'fields', palette: 'sky', seed: 400, shape: 'room', sounds: 'Slow Tines', sister: 'Felt and Dust', pace: .4,
            tracks: ['Room One', 'Unheated', 'Four Rooms Facing North', 'Curtain', 'Dust Sheet', 'Room Four'] },
        { id: 'AMB-06', title: 'Everything Was Lilac', kind: 'fields', palette: 'lilac', letters: 'corners', seed: 22, shape: 'suite', sounds: 'Glass Lantern', sister: 'Low Embers', pace: .5,
            tracks: ['Haze', 'Everything Was Lilac', 'Soft Edges', 'Blush', 'Colors Without Names', 'Afterimage'] }] },
    { name: 'Glasswarden', style: 'ambient', font: 'grotesk', letters: 'corners', albums: [
        { id: 'AMB-02', title: 'Three Lamps, One Window', kind: 'lights', palette: 'slate', seed: 119, shape: 'burn', sounds: 'Low Embers', sister: 'Glass Lantern', pace: .45,
            tracks: ['Filament', 'Three Lamps, One Window', 'Wick', 'Amber, Then Less', 'Overlap', 'Left On All Night'] }] },
    { name: 'Low Meridian', style: 'ambient', font: 'round', letters: 'crown', albums: [
        { id: 'AMB-03', title: 'North of Sleep', kind: 'ridges', palette: 'ice', seed: 20, shape: 'comedown', sounds: 'Felt and Dust', sister: 'Slow Tines', pace: .35,
            tracks: ['Foothills', 'North of Sleep', 'Snowfield', 'Breath You Can See', 'Hibernate', 'Valley Floor'] }] },
    { name: 'Outer Ferry', style: 'ambient', font: 'wide', letters: 'crown', albums: [
        { id: 'AMB-04', title: 'Night Arrives in Degrees', kind: 'crescent', palette: 'garden', seed: 116, shape: 'daynight', sounds: 'Night Vibes', sister: 'Harbour Light', pace: .5,
            tracks: ['Noon Side', 'Penumbra', 'Night Arrives in Degrees', 'Horizon Drift', 'Ferry Without Passengers', 'Umbra', 'The Other Half'] }] },
    { name: 'Stillwater Post', style: 'ambient', font: 'type', letters: 'corners', albums: [
        { id: 'AMB-05', title: 'Rain Seen From Below', kind: 'koi', palette: 'cobalt', seed: 702, shape: 'bookends', sounds: 'Harbour Light', sister: 'Night Vibes', pace: .4,
            tracks: ['Lily Shade', 'Rain Seen From Below', 'Gill', 'Slow Orange', 'Pond Ice', 'Lily Shade (Reprise)'] }] },
    // ---- Piano ----
    { name: 'Marta Ellwyn', style: 'piano', font: 'fat', letters: 'frame', albums: [
        { id: 'PIANO-01', title: 'The Greenhouse Pieces', kind: 'plant', palette: 'sand', seed: 18, shape: 'room', sounds: 'Felt', sister: 'Parlour', pace: .35,
            tracks: ['Seed Tray', 'The Greenhouse Pieces', 'Fern', 'Condensation', 'Potting Bench', 'Tendril', 'Latch'] },
        { id: 'PIANO-06', title: 'Lavender After Hours', kind: 'plant', palette: 'garden', letters: 'strip', seed: 34, shape: 'comedown', sounds: 'Late', sister: 'Felt', pace: .3,
            tracks: ['Closing the Gate', 'Lavender After Hours', 'Trellis', 'Moonflower', 'Watering Twice', 'Bees Asleep', 'Gravel Path'] }] },
    { name: 'Bent Recital', style: 'piano', font: 'round', letters: 'corners', albums: [
        { id: 'PIANO-02', title: 'Eighty-Eight and Bending', kind: 'keys', palette: 'primary', seed: 211, shape: 'peak', sounds: 'Concert', sister: 'Upright', pace: .6,
            tracks: ['Lid Open', 'Black Keys Only, Almost', 'Sostenuto', 'Cartwheel', 'Eighty-Eight and Bending', 'Crooked Little March', 'Lid Closed'] }] },
    { name: 'Ansel Wrenmoor', style: 'piano', font: 'book', letters: 'crown', albums: [
        { id: 'PIANO-03', title: 'Pieces for Bare Branches', kind: 'tree', palette: 'plum', seed: 106, shape: 'sides', sounds: 'Upright', sister: 'Late', pace: .45,
            tracks: ['November', 'First Frost', 'Pieces for Bare Branches', 'Wren', 'Kindling', 'Bark', 'A Nest, Empty', 'Thaw'] }] },
    { name: 'Tidewright', style: 'piano', font: 'serif', letters: 'pile', albums: [
        { id: 'PIANO-04', title: 'Row on Row on Row', kind: 'waves', palette: 'ice', seed: 209, shape: 'trip', sounds: 'Parlour', sister: 'Concert', pace: .5,
            tracks: ['Harbor Steps', 'Row on Row on Row', 'Swell', 'Oar', 'Low Tide Letters', 'Lighthouse Keeper\'s Day Off', 'Harbor Steps, Evening'] }] },
    { name: 'Hanae Orrin', style: 'piano', font: 'round', letters: 'crown', albums: [
        { id: 'PIANO-05', title: 'Nine Mist Studies', kind: 'ink', palette: 'press', seed: 110, shape: 'bookends', sounds: 'Felt', sister: 'Concert', pace: .3,
            tracks: ['Brush', 'Nine Mist Studies', 'Rice Paper', 'Crane', 'Unpainted River', 'Far Hills', 'Inkstone', 'A Boat, Barely', 'Brush (Reprise)'] }] },
];
