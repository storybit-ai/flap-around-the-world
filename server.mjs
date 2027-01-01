// A tiny local web server. Browsers only allow camera access from a real address, and "localhost" counts.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { POST as room } from './api/room.mjs';

const root = fileURLToPath(new URL('.', import.meta.url)), port = +(process.env.PORT || 4321);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm', '.json': 'application/json', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
createServer(async (req, res) => {
  try {
    if (req.url === '/api/room') {        // the meeting place for friends, as on the website
      if (req.method !== 'POST') { res.writeHead(405); return res.end(); }
      let text = ''; for await (const part of req) { text += part; if (text.length > 20000) { res.writeHead(413); return res.end(); } }
      const r = await room(new Request('http://localhost/api/room', { method: 'POST', body: text })); res.writeHead(r.status, Object.fromEntries(r.headers)); return res.end(await r.text());
    }
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)), file = join(root, path.endsWith(sep) ? path + 'index.html' : path);
    if (!file.startsWith(root)) throw new Error('outside');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': (types[extname(file)] ?? 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store' }); res.end(body);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`Flap Around the World is running at http://localhost:${port}`));
