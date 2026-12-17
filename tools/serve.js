'use strict';

// A static file server for this folder, for the browser pages and the pack's fetch.
//   node tools/serve.js [port]      (default 8125)
// Serves files under the repository only; nothing else is reachable.

const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
    '.wav': 'audio/wav', '.mgpk': 'application/octet-stream', '.png': 'image/png', '.svg': 'image/svg+xml' };

function serve(port = 8125)
{
    const server = http.createServer((req, res) =>
    {
        const url = decodeURIComponent(req.url.split('?')[0]), file = path.resolve(root, '.' + (url.endsWith('/') ? url + 'index.html' : url));
        if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile())
        {
            res.writeHead(404);
            return res.end('not found');
        }
        res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        fs.createReadStream(file).pipe(res);
    });
    return new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve(server)));
}

module.exports = { serve };

if (require.main == module)
    serve(+process.argv[2] || 8125).then(s => console.log('serving', root, 'at http://127.0.0.1:' + s.address().port + '/'));
