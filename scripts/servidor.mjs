// Servidor de producción sin dependencias: sirve dist/ con brotli, caché y cabeceras seguras, y conecta el robot con Grok.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { brotliCompress, constants } from 'node:zlib';
import { promisify } from 'node:util';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { api } from './grok.mjs';

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const COMPRIME = new Set(['.html', '.js', '.css', '.json', '.svg', '.wasm']);
const brotli = promisify(brotliCompress);

export function crear(raiz = 'dist', grok = {}) {
  const base = resolve(raiz), memoria = new Map();
  return createServer(async (q, r) => {
    const cabeza = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' };
    try {
      if (await api(q, r, grok)) return;
      if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405, { ...cabeza, Allow: 'GET, HEAD' }).end(); return; }
      let ruta = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (ruta.endsWith('/')) ruta += 'index.html';
      const f = resolve(join(base, ruta)); if (!f.startsWith(base + sep)) { r.writeHead(403, cabeza).end(); return; }
      const e = extname(f), br = COMPRIME.has(e) && /\bbr\b/.test(q.headers['accept-encoding'] ?? ''), marca = `"${(await stat(f)).mtimeMs.toString(36)}"`;
      Object.assign(cabeza, { 'Content-Type': TIPOS[e] ?? 'application/octet-stream', ETag: marca, Vary: 'Accept-Encoding', 'Cache-Control': ruta.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate' });
      if (q.headers['if-none-match'] === marca) { r.writeHead(304, cabeza).end(); return; }
      const k = `${f}|${br}|${marca}`; let c = memoria.get(k);
      if (!c) { c = await readFile(f); if (br) c = await brotli(c, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } }); memoria.set(k, c); }
      if (br) cabeza['Content-Encoding'] = 'br';
      r.writeHead(200, { ...cabeza, 'Content-Length': c.length }).end(q.method === 'HEAD' ? undefined : c);
    } catch (err) { r.writeHead(err instanceof URIError ? 400 : 404, cabeza).end(); }
  });
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) { const p = Number(process.env.PORT ?? 4173); crear().listen(p, () => console.log(`http://localhost:${p}`)); }
