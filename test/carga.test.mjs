import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { Esqueleto } from '../src/esqueleto.ts';
import { Cuerpo } from '../src/cuerpo.ts';

const { juntas } = JSON.parse(readFileSync('public/modelo/rig.json', 'utf8'));
const { instance: { exports: x } } = await WebAssembly.instantiate(readFileSync('public/modelo/motor.wasm'));
const f = (p, n) => new Float32Array(x.memory.buffer, p, n), motor = { postura: f(x.postura(), 24), pies: f(x.pies(), 10), x };
const CAJA = [.19, .14, .15];

test('al levantar la caja nada la atraviesa, las manos la tocan y los pies no patinan', () => {
  const e = new Esqueleto(juntas), c = new Cuerpo(), v = new Vector3(), w = new Vector3(), dt = 1 / 60; let peor = { libre: 9, t: 0, que: '' }, mano = 0, pie = 0;
  const en = (n, a) => e.junta(n).getWorldPosition(a);
  for (let i = 0; i < 60 * 9; i++) {
    c.paso(motor, dt, i * dt, 'cargar', {}, { vivo: 1, agacha: 0, planta: false }, i === 0); e.postura(motor, c.g); const k = c.carga; e.alcanzar(motor, c.g, k, c.peso);
    // Distancia de un punto a la caja, en el marco de la caja.
    const dist = (p) => { const X = p.x * Math.cos(k.giro) - (p.z - k.z) * Math.sin(k.giro), Z = p.x * Math.sin(k.giro) + (p.z - k.z) * Math.cos(k.giro), q = [Math.abs(X) - CAJA[0], Math.abs(p.y - k.y) - CAJA[1], Math.abs(Z) - CAJA[2]]; return Math.hypot(...q.map((n) => Math.max(0, n))) + Math.min(0, Math.max(...q)); };
    for (const L of ['L', 'R']) {
      for (const [a, b, r, que] of [['cadera', 'rodilla', .065, 'muslo'], ['rodilla', 'tobillo', .055, 'espinilla'], ['tobillo', 'punta', .045, 'pie']]) for (let s = 0; s <= 8; s++) { en(`${a}_${L}`, v).lerp(en(`${b}_${L}`, w), s / 8); const d = dist(v) - r; if (d < peor.libre) peor = { libre: d, t: i * dt, que }; }
      if (k.manos > .99 && k.ancho < .191) mano = Math.max(mano, Math.abs(dist(en(`medio0_${L}`, v)) - .02));
      pie = Math.max(pie, Math.abs(en(`tobillo_${L}`, v).z - .006) + Math.abs(v.y - .092));
    }
    for (const y of [0, .1, .2, .3]) { e.junta('torso').localToWorld(v.set(0, y, 0)); const d = dist(v) - .115; if (d < peor.libre) peor = { libre: d, t: i * dt, que: `torso ${y}` }; }
  }
  if (process.env.MIDE) console.log(peor, { mano, pie });
  assert.ok(peor.libre > .005, `${peor.que} queda a ${(peor.libre * 100).toFixed(1)} cm de la caja a los ${peor.t.toFixed(2)} s`); assert.ok(mano < .012, `la palma queda a ${(mano * 100).toFixed(1)} cm de la caja`); assert.ok(pie < .03, `el pie se mueve ${(pie * 100).toFixed(1)} cm`);
});
