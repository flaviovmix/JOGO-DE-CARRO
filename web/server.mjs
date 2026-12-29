import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat, realpath } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 8814);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2', '.webp': 'image/webp' };
// `node server.mjs --rede` atende também o celular no mesmo Wi-Fi. Só entra endereço de rede de casa:
// quem vier pelo Tailscale (100.x) ou pela internet é recusado.
const isParaRede = process.argv.includes('--rede');
const REDE_DE_CASA = /^(::ffff:)?(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
const server = http.createServer(async (request, response) => {
  if (!REDE_DE_CASA.test(request.socket.remoteAddress ?? '')) {
    response.writeHead(403).end('Acesso negado');
    return;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  try {
    const url = new URL(request.url, 'http://localhost');
    const decoded = decodeURIComponent(url.pathname);
    const file = await realpath(path.resolve(root, '.' + (decoded === '/' ? '/index.html' : decoded)));
    const relative = path.relative(root, file);
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      response.writeHead(403).end('Acesso negado');
      return;
    }
    const info = await stat(file);
    if (!info.isFile()) { response.writeHead(404).end('Não encontrado'); return; }
    response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Content-Length': info.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    if (request.method === 'HEAD') { response.end(); return; }
    createReadStream(file).on('error', () => response.destroy()).pipe(response);
  } catch {
    response.writeHead(404).end('Não encontrado');
  }
});
server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `A porta ${port} já está em uso. Abra http://localhost:${port} ou defina outra PORT.` : error.message);
  process.exitCode = 1;
});
server.listen(port, isParaRede ? '0.0.0.0' : '127.0.0.1', () => console.log(`Pista de teste: http://localhost:${port}`));
