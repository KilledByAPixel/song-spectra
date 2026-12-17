'use strict';

// Overnight 5, task 12: Google Magenta's Groove MIDI Dataset v1.0.0 (MIDI only), STUDY ONLY.
// Licence: Creative Commons Attribution 4.0 (CC BY 4.0), as the dataset's page states
// (https://magenta.tensorflow.org/datasets/groove). Citation: Jon Gillick, Adam Roberts, Jesse
// Engel, Douglas Eck, David Bamman, "Learning to Groove with Inverse Sequence Transformations",
// ICML 2019. Nothing of it ships: it is read by tools/groove-measure.js and tools/copy-check.js,
// and only derived numbers enter the repository (docs/SOURCES.md).
//   node tools/fetch-groove.js     -> tools/.cache/groove/ (git-ignored): the zip, files.json, x/
// The download is untrusted data: it is only read as bytes (tools/midi.js) and CSV text.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const url = 'https://storage.googleapis.com/magentadata/datasets/groove/groove-v1.0.0-midionly.zip';
const dir = path.join(__dirname, '.cache', 'groove'), zip = path.join(dir, 'groove-v1.0.0-midionly.zip'), out = path.join(dir, 'x');
fs.mkdirSync(dir, { recursive: true });
if (!fs.existsSync(zip))
{
    for (let attempt = 1; ; ++attempt)
        try
        {
            execFileSync('curl', ['-sSfL', '--max-time', '600', '-o', zip + '.part', url], { stdio: 'inherit' });
            fs.renameSync(zip + '.part', zip);
            break;
        }
        catch (e)
        {
            if (attempt >= 3) throw e;
            console.log(`retrying (${attempt})`);
        }
}
const bytes = fs.readFileSync(zip), sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
if (!fs.existsSync(out))
    // (unzip: PowerShell's Expand-Archive read this archive as empty, 2026-11-27)
    execFileSync('unzip', ['-q', '-o', zip, '-d', out], { stdio: 'inherit' });
// every file extracted, with its size and SHA-256
const files = [];
const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e =>
{
    const p = path.join(d, e.name);
    e.isDirectory() ? walk(p) : files.push({ path: path.relative(out, p).split(path.sep).join('/'), size: fs.statSync(p).size,
        sha256: crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex') });
});
walk(out);
fs.writeFileSync(path.join(dir, 'files.json'), JSON.stringify({ url, size: bytes.length, sha256, files }, null, 1));
console.log(`groove: ${bytes.length} bytes, sha256 ${sha256}, ${files.length} files`);
