'use strict';

// Whole Piano songs to listen to, all on the shipped sampled piano, so only the writing differs:
//   new-<seed>.wav   the lyrical writing (Pass 3 Run B), development seeds
//   old-<seed>.wav   the first writing (songs frozen before Pass 3), the same piano
//   *.txt            each song's printed score (tools/score-print.js)
//   node tools/piano-listen.js       writes renders/piano-lyrical/
const fs = require('fs'), path = require('path');
const { loadAll, seeded } = require('../tests/load.js');
const P = loadAll(['generate', 'musicBake', 'musicRegisterPack']);
const { wavBytes } = require('../src/wav.js');
const { printScore } = require('./score-print.js');
const { addRev } = require('./strip-rev.js');

const out = path.join(__dirname, '../renders/piano-lyrical');
fs.mkdirSync(out, { recursive: true });
P.musicRegisterPack(fs.readFileSync(path.join(__dirname, '../packs/piano-upright.mgpk')));
const write = (name, song) =>
{
    fs.writeFileSync(path.join(out, name + '.wav'), wavBytes(P.musicBake(song).samples));
    fs.writeFileSync(path.join(out, name + '.txt'), printScore(song));
    console.log(name, song.bpm + ' bpm', song.edit ? song.edit.draws.plan || (song.edit.draws.shape || []).join(' ') : '', song.edit && song.edit.draws.intro || '', song.edit && song.edit.draws.feel || '');
};
for (const seed of [1001, 1002, 1003, 1004, 1005, 1006])
    write('new-' + seed, P.generate('piano', {}, seeded(seed)));
for (const seed of [11, 23])
    write('old-' + seed, addRev(JSON.parse(fs.readFileSync(path.join(__dirname, `../tests/fixtures/baseline/piano-${seed}.json`), 'utf8'))));
