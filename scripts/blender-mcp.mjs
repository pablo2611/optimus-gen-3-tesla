// Cliente mínimo del servidor MCP de Blender (extensión oficial de Blender Lab).
// Uso: node scripts/blender-mcp.mjs blender/modelo.py [otro.py ...]
import net from 'node:net';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export function ejecutar(codigo, { host = 'localhost', port = 9876 } = {}) {
  return new Promise((ok, mal) => {
    const s = net.connect({ host, port }, () =>
      s.write(JSON.stringify({ type: 'execute', code: codigo, strict_json: false }) + '\0'));
    const trozos = [];
    s.on('data', (d) => {
      trozos.push(d);
      if (d.at(-1) === 0) {
        s.end();
        ok(JSON.parse(Buffer.concat(trozos).toString('utf8').replace(/\0$/, '')));
      }
    });
    s.on('error', mal);
  });
}

const raiz = resolve('.').replaceAll('\\', '/');
let codigo = `RAIZ = ${JSON.stringify(raiz)}\n`;
for (const f of process.argv.slice(2)) codigo += (await readFile(f, 'utf8')) + '\n';
const t = Date.now();
const r = await ejecutar(codigo);
const txt = (r.stdout ?? '').split('\n').filter((l) => l && !/INFO|Fra:|Saved|Time:/.test(l)).join('\n');
if (txt) console.log(txt);
if (r.status !== 'ok') { console.error(r.message); process.exit(1); }
console.log(JSON.stringify(r.result), `${((Date.now() - t) / 1000).toFixed(1)} s`);
