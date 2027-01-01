import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { TEXTOS, IDS, nombrePieza } from '../src/textos.ts';
import { historia } from '../src/plantilla.ts';
import { crear } from '../scripts/servidor.mjs';

const rig = JSON.parse(readFileSync('public/modelo/rig.json', 'utf8'));
const glb = readFileSync('public/modelo/optimus.glb');
const gltf = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8'));

test('cada pieza del rig existe en el GLB y su junta existe', () => {
  const nodos = new Set(gltf.nodes.map((n) => n.name));
  for (const p of rig.piezas) {
    assert.ok(nodos.has(p.n), p.n); assert.ok(rig.juntas[p.j], `${p.n} → ${p.j}`);
    if (p.ap) assert.ok(rig.juntas[p.ap.j], p.ap.j);
  }
  assert.equal(nodos.size, rig.piezas.length);
});
test('las juntas forman un árbol con una sola raíz', () => {
  for (const n of Object.keys(rig.juntas)) { let a = n, k = 0; while (rig.juntas[a].p) { a = rig.juntas[a].p; assert.ok(++k < 20, n); } assert.equal(a, 'raiz'); }
});
test('los números del texto coinciden con el modelo', () => {
  const robot = rig.piezas.filter((p) => p.cap !== 20).length;
  for (const l of ['es', 'en']) { assert.ok(TEXTOS[l].capitulos[0].texto.includes(String(robot)), `${l}: ${robot}`); assert.ok(JSON.stringify(TEXTOS[l].capitulos[9].datos).includes(String(Object.keys(rig.juntas).length))); }
});
test('español e inglés tienen la misma estructura', () => {
  const { es, en } = TEXTOS; assert.deepEqual(Object.keys(es.ui), Object.keys(en.ui)); assert.deepEqual(Object.keys(es.nombres), Object.keys(en.nombres));
  es.capitulos.forEach((c, i) => { const d = en.capitulos[i]; assert.equal(c.id, IDS[i]); assert.equal(d.id, c.id); assert.equal(d.datos?.length, c.datos?.length); assert.deepEqual(d.marcas?.map((m) => m[0]), c.marcas?.map((m) => m[0])); });
});
test('las etiquetas apuntan a piezas reales y todas tienen nombre', () => {
  const n = new Set(rig.piezas.map((p) => p.n));
  for (const c of TEXTOS.es.capitulos) for (const [p] of c.marcas ?? []) assert.ok(n.has(p), p);
  for (const p of n) assert.notEqual(nombrePieza(p, TEXTOS.es), p);
  assert.equal(nombrePieza('motor_cadera_lado_L', TEXTOS.es), TEXTOS.es.nombres.motor_cadera_lado);
});
test('hay una narración por capítulo e idioma', () => { for (const l of ['es', 'en']) for (let i = 0; i < IDS.length; i++) assert.ok(existsSync(`public/audio/${l}-${i}.mp3`)); });
test('la página tiene un solo h1', () => { assert.equal(historia('es').match(/<h1/g).length, 1); assert.equal(historia('en').match(/<section/g).length, IDS.length); });
test('el motor de WebAssembly mueve una pieza hasta su sitio', async () => {
  const { instance: { exports: x } } = await WebAssembly.instantiate(readFileSync('public/modelo/motor.wasm'));
  const f = (p, n) => new Float32Array(x.memory.buffer, p, n); f(x.metas(), 1)[0] = 1; let golpes = 0; for (let i = 0; i < 120; i++) golpes += x.muelles(1, 1 / 60);
  assert.equal(golpes, 1); assert.ok(Math.abs(f(x.posiciones(), 1)[0] - 1) < .01);
  x.marcha(1.2, 1, 0, 1, .36); const o = f(x.postura(), 24); assert.ok(o[4] > 0 && o.every(Number.isFinite));
});
test('el servidor comprime, valida y no sale de su carpeta', async (t) => {
  const d = mkdtempSync(join(tmpdir(), 'opt-')); writeFileSync(join(d, 'index.html'), '<p>hola</p>');
  const s = crear(d).listen(0); t.after(() => s.close()); await new Promise((k) => s.once('listening', k)); const u = `http://localhost:${s.address().port}`;
  const a = await fetch(u); assert.equal(a.status, 200); assert.equal(await a.text(), '<p>hola</p>'); assert.equal((await fetch(u, { headers: { 'if-none-match': a.headers.get('etag') } })).status, 304); assert.equal((await fetch(u, { method: 'POST' })).status, 405);
  const fuera = await new Promise((k) => request({ port: s.address().port, path: '/..%2f..%2fpackage.json' }, (r) => { r.resume(); k(r.statusCode); }).end()); assert.ok(fuera === 403 || fuera === 404);
});
