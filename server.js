const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { RUNTIME_FILES } = require('./build.js');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.mp3': 'audio/mpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.gif': 'image/gif', '.webp': 'image/webp' };

function createAppServer(rootDir = __dirname) {
    return http.createServer(async (request, response) => {
        if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405, { Allow: 'GET, HEAD' }); response.end(); return; }
        let relative;
        try { relative = decodeURIComponent(new URL(request.url, 'http://localhost').pathname).replace(/^\/+/, '') || 'index.html'; }
        catch { response.writeHead(400); response.end('Bad request'); return; }
        if ((!RUNTIME_FILES.includes(relative) && !relative.startsWith('resources/')) || relative.includes('\0') || relative.split('/').includes('..')) {
            response.writeHead(404); response.end('Not found'); return;
        }
        try {
            const filename = await fs.realpath(path.resolve(rootDir, relative));
            const root = await fs.realpath(rootDir);
            if (!filename.startsWith(root + path.sep)) throw new Error('Outside app');
            const data = await fs.readFile(filename);
            response.writeHead(200, { 'Content-Type': TYPES[path.extname(filename)] || 'application/octet-stream', 'Content-Length': data.length, 'Cache-Control': 'no-store' });
            response.end(request.method === 'HEAD' ? undefined : data);
        } catch { response.writeHead(404); response.end('Not found'); }
    });
}

if (require.main === module) {
    const port = Number(process.env.PORT || 8765);
    if (!Number.isInteger(port) || port < 1 || port > 65535) { console.error('PORT must be an integer from 1 to 65535.'); process.exitCode = 1; }
    else {
        const server = createAppServer();
        server.on('error', error => { console.error('Server failed:', error.message); process.exitCode = 1; });
        server.listen(port, '127.0.0.1', () => console.log(`Sorry Neighbour!: http://127.0.0.1:${port}`));
    }
}

module.exports = { createAppServer };
