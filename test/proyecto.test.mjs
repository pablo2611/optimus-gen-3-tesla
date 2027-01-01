import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { gunzipSync } from 'node:zlib';
import { TEXTOS, IDS, nombrePieza } from '../src/textos.ts';
import { historia } from '../src/plantilla.ts';
import { crear } from '../scripts/servidor.mjs';
import { leer, pedido, ORDENES } from '../src/guion.ts';
import { ACCIONES, posar } from '../src/acciones.ts';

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
  for (const l of ['es', 'en']) { assert.ok(TEXTOS[l].charla.respuestas.quien.includes(String(robot)), `${l}: ${robot}`); assert.ok(TEXTOS[l].capitulos[IDS.indexOf('calle')].texto.includes(String(Object.keys(rig.juntas).length))); }
});
test('español e inglés tienen la misma estructura', () => {
  const { es, en } = TEXTOS; assert.deepEqual(Object.keys(es.ui), Object.keys(en.ui)); assert.deepEqual(Object.keys(es.charla.respuestas), Object.keys(en.charla.respuestas)); for (const k of ['linea', 'hazanas', 'colores', 'luces']) assert.equal(es[k].length, en[k].length, k); assert.deepEqual(es.colores.map((c) => c[1]), en.colores.map((c) => c[1])); assert.deepEqual(Object.keys(es.nombres), Object.keys(en.nombres));
  es.capitulos.forEach((c, i) => { const d = en.capitulos[i]; assert.equal(c.id, IDS[i]); assert.equal(d.id, c.id); assert.equal(d.datos?.length, c.datos?.length); assert.deepEqual(d.marcas?.map((m) => m[0]), c.marcas?.map((m) => m[0])); });
});
test('las etiquetas apuntan a piezas reales y todas tienen nombre', () => {
  const n = new Set(rig.piezas.map((p) => p.n));
  for (const c of TEXTOS.es.capitulos) for (const [p] of c.marcas ?? []) assert.ok(n.has(p), p);
  for (const p of n) assert.notEqual(nombrePieza(p, TEXTOS.es), p);
  assert.equal(nombrePieza('motor_cadera_lado_L', TEXTOS.es), TEXTOS.es.nombres.motor_cadera_lado);
});
test('hay una voz grabada por capítulo, por movimiento y por respuesta, en los dos idiomas', () => { for (const l of ['es', 'en']) for (const n of [...IDS.filter((i) => i !== 'hace'), ...TEXTOS.es.hazanas.map((h) => `h-${h.id}`), ...Object.keys(TEXTOS.es.charla.respuestas).map((k) => `r-${k}`)]) assert.ok(existsSync(`public/audio/${l}-${n}.mp3`), `${l}-${n}`); });
test('la página tiene un solo h1', () => { assert.equal(historia('es').match(/<h1/g).length, 1); assert.equal(historia('en').match(/<section/g).length, IDS.length); });
test('el motor de WebAssembly mueve una pieza hasta su sitio', async () => {
  const { instance: { exports: x } } = await WebAssembly.instantiate(readFileSync('public/modelo/motor.wasm'));
  const f = (p, n) => new Float32Array(x.memory.buffer, p, n); f(x.metas(), 1)[0] = 1; let golpes = 0; for (let i = 0; i < 120; i++) golpes += x.muelles(1, 1 / 60);
  assert.equal(golpes, 1); assert.ok(Math.abs(f(x.posiciones(), 1)[0] - 1) < .01);
  x.carrera(.3, 1); assert.ok(f(x.postura(), 24).every(Number.isFinite)); x.marcha(1.2, 1, 0, 1, .36); const o = f(x.postura(), 24); assert.ok(o[4] > 0 && o.every(Number.isFinite));
});
test('el servidor comprime, valida y no sale de su carpeta', async (t) => {
  const d = mkdtempSync(join(tmpdir(), 'opt-')); writeFileSync(join(d, 'index.html'), '<p>hola</p>');
  const s = crear(d).listen(0); t.after(() => s.close()); await new Promise((k) => s.once('listening', k)); const u = `http://localhost:${s.address().port}`;
  const a = await fetch(u); assert.equal(a.status, 200); assert.equal(await a.text(), '<p>hola</p>'); assert.equal((await fetch(u, { headers: { 'if-none-match': a.headers.get('etag') } })).status, 304); assert.equal((await fetch(u, { method: 'POST' })).status, 405);
  const fuera = await new Promise((k) => request({ port: s.address().port, path: '/..%2f..%2fpackage.json' }, (r) => { r.resume(); k(r.statusCode); }).end()); assert.ok(fuera === 403 || fuera === 404);
});

test('la versión ligera tiene las mismas piezas que la completa', () => {
  const b = readFileSync('public/modelo/optimus-ligero.glb'), g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')); assert.deepEqual(new Set(g.nodes.map((n) => n.name)), new Set(gltf.nodes.map((n) => n.name)));
});
test('los coches y las personas de la calle llegan completos y con su licencia', () => {
  const b = readFileSync('public/modelo/trafico.glb'), g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')); assert.deepEqual(g.nodes.map((n) => n.name).sort(), ['ambulancia', 'bus', 'camion', 'furgon', 'patrulla', 'sedan', 'suv', 'taxi']);
  const d = gunzipSync(readFileSync('public/modelo/gente.bin')), n = d.readUInt32LE(0), c = JSON.parse(d.subarray(4, 4 + n).toString('utf8')); assert.equal(c.length, 13); assert.equal(d.length, 4 + n + c.reduce((s, p) => s + p.t * 2 + p.n * 4 + p.n * 16 * 8, 0));
  const l = readFileSync('public/modelo/LICENCIAS.txt', 'utf8'); for (const k of ['8sianDude', 'alban', 'Daniel Zhabotinsky', 'own.guest', 'Max', 'MIT License']) { assert.ok(l.includes(k), k); if (k !== 'MIT License') for (const i of ['es', 'en']) assert.ok(TEXTOS[i].fuentes.filas.some((f) => f[3] === k), `${i} ${k}`); }
});
test('la sala de exhibición trae sus piezas y ocho personas con teléfono', () => {
  const b = readFileSync('public/modelo/sala.glb'), g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')); for (const k of ['tarima', 'pabellon', 'postes', 'tripode', 'telefono']) assert.ok(g.nodes.some((n) => n.name === k), k);
  for (let i = 0; i < 8; i++) {
    const p = readFileSync(`public/modelo/persona${i}.glb`), h = JSON.parse(p.subarray(20, 20 + p.readUInt32LE(12)).toString('utf8')), n = h.nodes.map((x) => x.name); assert.equal(h.skins.length, 1); assert.deepEqual(h.animations.map((a) => a.name), i === 4 ? ['Bip01'] : ['Bip01', 'telefono']);
    for (const k of ['cuerpo', 'lejos', 'Bip01 Head', 'Bip01 REyeBlinkTop', 'Bip01 LEyeBlinkTop', ...(i === 4 ? [] : ['telefono'])]) assert.ok(n.includes(k), `${i} ${k}`);
    const t = (k) => h.accessors[h.meshes[h.nodes.find((x) => x.name === k).mesh].primitives[0].indices].count / 3; assert.ok(t('cuerpo') > 18000, `${i} de cerca`); assert.ok(t('lejos') < 6500, `${i} de lejos`);
    for (const s of ['', '-g', '-n']) assert.equal(readFileSync(`public/modelo/persona${i}${s}.webp`).toString('latin1', 8, 12), 'WEBP');
  }
});
test('no llueve: ni en los textos ni en la calle', () => {
  for (const l of ['es', 'en']) assert.doesNotMatch(JSON.stringify(TEXTOS[l]), /lluvia|\brain|ambientCG/i); assert.doesNotMatch(readFileSync('src/ciudad.ts', 'utf8'), /lluvia|gota/i);
});
test('Times Square trae edificios cerrados, con altura y su fuente', () => {
  const c = JSON.parse(readFileSync('public/modelo/times-square.json', 'utf8')); assert.ok(c.edificios.length >= 250); assert.match(c.fuente, /OpenStreetMap/); assert.ok(c.edificios.some((e) => e.n === 'One Times Square'));
  for (const e of c.edificios) { assert.ok(e.p.length >= 6 && e.p.length % 2 === 0); assert.ok(e.h > e.b); }
});
test('ninguna acción da valores imposibles ni estira la pierna más de lo que mide', () => {
  for (const a of ACCIONES) for (let t = 0; t < 17; t += .05) { const p = posar(a, t); for (const [q, lado] of [[p.L, 1], [p.R, -1]]) { assert.ok(q.every(Number.isFinite), a); const d = Math.hypot(q[0], .813 - p.baja - q[1], q[2] - p.lado); assert.ok(d < .823, `${a} ${t.toFixed(2)} ${lado}: ${d.toFixed(3)}`); assert.ok(q[1] >= -1e-9); } }
});
test('Grok: el pedido lleva las instrucciones y la respuesta se separa de las órdenes', () => {
  const p = pedido('es', Array.from({ length: 20 }, (_, i) => ({ de: i % 2 ? 'robot' : 'yo', texto: 'x'.repeat(900) }))); assert.equal(p.input.length, 8); assert.ok(p.input.every((m) => m.content.length <= 500)); assert.match(p.instructions, /Spanish/);
  const de = (text) => leer({ output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text }] }] });
  assert.deepEqual(de('¡Vamos! [accion:bailar] [color:#FF0000]'), { texto: '¡Vamos!', accion: 'bailar', color: '#ff0000' }); assert.deepEqual(de('Hola [accion:borrar] [color:rojo]'), { texto: 'Hola' }); assert.deepEqual(leer(null), { texto: '' }); assert.ok(ORDENES.includes('kungfu'));
});
test('el puente con Grok guarda la clave, limita el uso y rechaza otras webs', async (t) => {
  const visto = []; const pedir = async (u, o) => { visto.push([u, o]); return u.endsWith('/tts') ? new Response('mp3') : Response.json({ output: [{ content: [{ type: 'output_text', text: 'Hola [accion:saludar]' }] }] }); };
  const abre = async (g) => { const s = crear('dist', g).listen(0); t.after(() => s.close()); await new Promise((k) => s.once('listening', k)); return `http://localhost:${s.address().port}`; };
  const u = await abre({ clave: 'secreta', pedir, tope: 5 }), post = (r, b, h = {}) => fetch(`${u}/api/${r}`, { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b), headers: h });
  assert.deepEqual(await (await fetch(`${u}/api/estado`)).json(), { grok: true });
  const r = await post('hablar', { idioma: 'es', charla: [{ de: 'yo', texto: 'hola' }] }), cuerpo = await r.text(); assert.deepEqual(JSON.parse(cuerpo), { texto: 'Hola', accion: 'saludar' }); assert.ok(!cuerpo.includes('secreta'));
  assert.equal(visto[0][0], 'https://api.x.ai/v1/responses'); assert.equal(visto[0][1].headers.Authorization, 'Bearer secreta');
  assert.equal((await post('voz', { idioma: 'es', texto: 'Hola' })).headers.get('content-type'), 'audio/mpeg');
  assert.equal((await post('hablar', { charla: [] }, { Origin: 'https://otra.example' })).status, 403); assert.equal((await post('hablar', '{mal')).status, 400); assert.equal((await fetch(`${u}/api/hablar`)).status, 405);
  for (let i = 0; i < 3; i++) await post('hablar', { charla: [{ de: 'yo', texto: 'a' }] }); assert.equal((await post('hablar', { charla: [{ de: 'yo', texto: 'a' }] })).status, 429);
  const v = await abre({ clave: '' }); assert.deepEqual(await (await fetch(`${v}/api/estado`)).json(), { grok: false }); assert.equal((await fetch(`${v}/api/hablar`, { method: 'POST', body: '{}' })).status, 503);
});
