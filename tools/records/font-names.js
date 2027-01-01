'use strict';
///////////////////////////////////////////////////////////////////////////////
// font-names.js - the names inside a WOFF2 font: read, and given anew
//
// node tools/records/font-names.js IN.woff2 OUT.woff2 "New Name"
// A font under the SIL Open Font License may reserve its name for complete copies. The ones here hold Latin letters only, so those go by names of ours
// (docs/SOURCES.md THE FONTS OF THE RECORD COVERS). Only the names change: the copyright, the licence and every letter stay as they are.
///////////////////////////////////////////////////////////////////////////////
const fs = require('fs'), zlib = require('zlib');

// the tables in a WOFF2 file, in order: { tag, head (its bytes in the directory before its length), size, packed, data }. W3C, WOFF File Format 2.0
const nameTag = 5, glyfTag = 10, locaTag = 11, ownTag = 63;
function fontTables(file)
{
    if (file.toString('latin1', 0, 4) != 'wOF2')
        throw new Error('not a WOFF2 font');
    let p = 48;
    const number = () => { let v = 0, byte; do byte = file[p++], v = v*128 + (byte & 127); while (byte & 128); return v; };
    const tables = Array.from({ length: file.readUInt16BE(12) }, () =>
    {
        const from = p, flags = file[p++], tag = flags & 63, version = flags >> 6;
        tag == ownTag && (p += 4);
        const head = file.subarray(from, p), size = number(), changed = tag == glyfTag || tag == locaTag ? version != 3 : version != 0;
        return { tag, head, size, packed: changed ? number() : undefined };
    });
    const all = zlib.brotliDecompressSync(file.subarray(p, p + file.readUInt32BE(20)));
    let at = 0;
    for (const t of tables)
        t.data = all.subarray(at, at += t.packed ?? t.size);
    return tables;
}

// the records of its name table: { ids: platform, encoding, language, name; text }
const wide = ids => ids[0] != 1; // (the old Mac names are a byte a letter, all others two)
function fontNames(file)
{
    const t = fontTables(file).find(t => t.tag == nameTag).data, texts = t.readUInt16BE(4);
    return Array.from({ length: t.readUInt16BE(2) }, (_, i) =>
    {
        const at = 6 + 12*i, ids = [0, 2, 4, 6].map(k => t.readUInt16BE(at + k)), from = texts + t.readUInt16BE(at + 10), bytes = Buffer.from(t.subarray(from, from + t.readUInt16BE(at + 8)));
        return { ids, text: wide(ids) ? bytes.swap16().toString('utf16le') : bytes.toString('latin1') };
    });
}

// the same font by another name: its family, full, unique and PostScript names
function fontRenamed(file, name)
{
    const fresh = { 1: name, 3: `Song Spectra: ${name}`, 4: name, 6: name.replace(/[^A-Za-z0-9]/g, '') + '-Regular', 16: name, 18: name, 21: name };
    const records = fontNames(file).map(r => ({ ids: r.ids, text: fresh[r.ids[3]] ?? r.text }));
    const head = Buffer.alloc(6 + 12*records.length), texts = [];
    head.writeUInt16BE(records.length, 2), head.writeUInt16BE(head.length, 4);
    let at = 0;
    records.forEach(({ ids, text }, i) =>
    {
        const bytes = wide(ids) ? Buffer.from(text, 'utf16le').swap16() : Buffer.from(text, 'latin1');
        [...ids, bytes.length, at].forEach((v, k) => head.writeUInt16BE(v, 6 + 12*i + 2*k));
        texts.push(bytes), at += bytes.length;
    });
    const tables = fontTables(file), table = tables.find(t => t.tag == nameTag), room = n => n + 3 & ~3, was = room(table.size);
    table.data = Buffer.concat([head, ...texts]), table.size = table.data.length;
    const number = v => { const out = [v & 127]; while (v = Math.floor(v/128)) out.unshift(v & 127 | 128); return Buffer.from(out); };
    const all = Buffer.concat(tables.map(t => t.data)), packed = zlib.brotliCompressSync(all, { params: { [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_FONT, [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: all.length } });
    const out = [Buffer.from(file.subarray(0, 48)), ...tables.flatMap(t => [t.head, number(t.size), ...t.packed == undefined ? [] : [number(t.packed)]]), packed], length = out.reduce((n, b) => n + b.length, 0);
    out.push(Buffer.alloc(room(length) - length));
    out[0].writeUInt32BE(room(length), 8), out[0].writeUInt32BE(file.readUInt32BE(16) - was + room(table.size), 16), out[0].writeUInt32BE(packed.length, 20);
    out[0].fill(0, 28, 48); // (no metadata block and no private one)
    return Buffer.concat(out);
}

module.exports = { fontTables, fontNames, fontRenamed };
if (require.main == module)
{
    const [, , from, to, name] = process.argv;
    if (!name)
        return console.log('node tools/records/font-names.js IN.woff2 OUT.woff2 "New Name"');
    fs.writeFileSync(to, fontRenamed(fs.readFileSync(from), name));
    console.log(`${to}: ${fontNames(fs.readFileSync(to)).find(r => r.ids[3] == 4).text}`);
}
