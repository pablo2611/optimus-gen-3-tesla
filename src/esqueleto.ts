import { Object3D, Vector3 } from 'three';
import type { Motor } from './motor.ts';

type V3 = [number, number, number];
export type Juntas = Record<string, { p: string | null; c: V3 }>;
/** Gesto que se suma a la marcha: ángulos en radianes. */
export interface Gesto {
  brazoL: number; brazoR: number; abreL: number; abreR: number; codoL: number; codoR: number; giroL: number; giroR: number; giroHL: number; giroHR: number;
  manoL: number; manoR: number; cabezaY: number; cabezaX: number; torsoY: number; torsoX: number; torsoZ: number; yaw: number;
  /** La pelvis: cuánto se inclina y cuántos metros se echa hacia atrás. */
  cadera: number; echa: number;
}
export const QUIETO: Gesto = { brazoL: 0, brazoR: 0, abreL: 0, abreR: 0, codoL: 0, codoR: 0, giroL: 0, giroR: 0, giroHL: 0, giroHR: 0, manoL: .12, manoR: .12, cabezaY: 0, cabezaX: 0, torsoY: 0, torsoX: 0, torsoZ: 0, yaw: 0, cadera: 0, echa: 0 };

/** Una carga entre las manos: centro, giro, media anchura y dónde se apoyan las palmas respecto al centro. */
export interface Carga { y: number; z: number; giro: number; ancho: number; alto: number; fondo: number; manos: number }
const PALMA = .020;

const DEDOS = ['indice', 'medio', 'anular', 'menique'] as const;

/** Las juntas del robot, sin mallas: la página lo viste y las pruebas lo miden. */
export class Esqueleto {
  readonly raiz = new Object3D(); readonly juntas = new Map<string, Object3D>(); readonly reposo = new Map<string, Vector3>(); private v = new Vector3();

  constructor(juntas: Juntas) {
    for (const [n, j] of Object.entries(juntas)) { const o = n === 'raiz' ? this.raiz : new Object3D(); this.juntas.set(n, o); this.reposo.set(n, new Vector3(...j.c)); }
    for (const [n, j] of Object.entries(juntas)) {
      const o = this.juntas.get(n)!; o.position.fromArray(j.c);
      if (j.p) { o.position.sub(this.reposo.get(j.p)!); this.juntas.get(j.p)!.add(o); }
      if (n.startsWith('cadera')) o.rotation.order = 'ZXY'; else if (n.startsWith('tobillo')) o.rotation.order = 'XZY'; else if (n.startsWith('hombro')) o.rotation.order = 'XZY'; else if (n === 'torso' || n === 'cuello') o.rotation.order = 'YXZ';
    }
  }

  /** ¿La junta pertenece al brazo izquierdo? */
  brazoIzq(n: string) { for (let o: Object3D | null = this.juntas.get(n)!; o; o = o.parent) if (o === this.juntas.get('hombro_L')) return true; return false; }
  junta(n: string) { return this.juntas.get(n)!; }

  /** Aplica la postura que dejó Rust en memoria, más el gesto del capítulo. */
  postura(mo: Motor, g: Gesto) {
    const o = mo.postura, j = (n: string) => this.juntas.get(n)!; const R = this.reposo.get('raiz')!;
    // Al inclinar la pelvis, las caderas giran con ella: se compensa para que los pies no se muevan.
    const c = g.cadera, h = R.y - this.reposo.get('cadera_L')!.y, atras = h * Math.sin(c) - g.echa;
    this.raiz.position.set(R.x + o[1]! + atras * Math.sin(g.yaw), R.y + o[0]! - h * (1 - Math.cos(c)), R.z + atras * Math.cos(g.yaw)); this.raiz.rotation.y = g.yaw; j('pelvis').rotation.x = c;
    for (const [L, b, s] of [['L', 3, 1], ['R', 9, -1]] as const) {
      j(`cadera_${L}`).rotation.set(-o[b]! - c, 0, o[b + 3]!); j(`rodilla_${L}`).rotation.x = o[b + 1]!; j(`tobillo_${L}`).rotation.set(-o[b + 2]!, 0, -o[b + 3]!); j(`punta_${L}`).rotation.x = -o[b + 4]!;
      const izq = s === 1;
      j(`hombro_${L}`).rotation.set(o[b + 5]! + (izq ? g.brazoL : g.brazoR), izq ? g.giroHL : g.giroHR, s * (.07 + (izq ? g.abreL : g.abreR)));
      j(`codo_${L}`).rotation.x = -(o[15]! + (izq ? g.codoL : g.codoR));
      j(`muneca_${L}`).rotation.y = izq ? g.giroL : g.giroR;
      const cierra = izq ? g.manoL : g.manoR;
      DEDOS.forEach((d, k) => { for (let f = 0; f < 3; f++) j(`${d}${f}_${L}`).rotation.z = -s * mo.x.tendon(cierra * (1 + k * .04) + k * .015, f); });
      for (let f = 0; f < 3; f++) j(`pulgar${f}_${L}`).rotation.set(f === 0 ? .55 * cierra : .5 * mo.x.tendon(cierra, f), 0, f === 0 ? -s * .75 * cierra : 0);
    }
    j('torso').rotation.set(o[16]! + g.torsoX, o[17]! + g.torsoY, g.torsoZ);
    j('cuello').rotation.y = o[19]! + g.cabezaY; j('cabeza').rotation.x = o[18]! + g.cabezaX;
    this.raiz.updateMatrixWorld(true);
  }

  /** Lleva las palmas a los costados de la carga y deja los ángulos en `g`. Devuelve los metros que faltaron. */
  alcanzar(mo: Motor, g: Gesto, k: Carga, peso: number) {
    const torso = this.juntas.get('torso')!, o = mo.postura; let falta = 0;
    for (const [L, b0, s] of [['L', 3, 1], ['R', 9, -1]] as const) {
      const H = this.reposo.get(`hombro_${L}`)!, C = this.reposo.get(`codo_${L}`)!, M = this.reposo.get(`medio0_${L}`)!, x = s * (k.ancho + PALMA), cg = Math.cos(k.giro), sg = Math.sin(k.giro);
      const t = torso.worldToLocal(this.v.set(x * cg + k.fondo * sg, k.y + k.alto, k.z - x * sg + k.fondo * cg)).sub(this.juntas.get(`hombro_${L}`)!.position);
      const uy = C.y - H.y, uz = C.z - H.z, fy = M.y - C.y, fz = M.z - C.z, c = M.x - H.x;
      // Codo: el brazo y el antebrazo cierran la distancia hasta el punto.
      const A = uy * fy + uz * fz, B = uy * fz - uz * fy, K = (t.lengthSq() - c * c - uy * uy - uz * uz - fy * fy - fz * fz) / 2, q = K / Math.hypot(A, B), e = Math.max(0, Math.atan2(B, A) + Math.acos(Math.min(1, Math.max(-1, q))));
      const y = uy + fy * Math.cos(e) + fz * Math.sin(e), z = uz - fy * Math.sin(e) + fz * Math.cos(e);
      // Hombro: primero se abre hasta la anchura y luego gira hacia delante.
      const b = Math.asin(Math.min(1, Math.max(-1, t.x / Math.hypot(c, y)))) - Math.atan2(c, -y), w = c * Math.sin(b) + y * Math.cos(b);
      let a = Math.atan2(t.z, t.y) - Math.atan2(z, w); a = Math.atan2(Math.sin(a), Math.cos(a));
      const pon = (n: 'brazo' | 'abre' | 'codo', v: number) => { const i = `${n}${L}` as const; g[i] += (v - g[i]) * peso; };
      pon('brazo', a - o[b0 + 5]!); pon('abre', s * b - .07); pon('codo', e - o[15]!);
      this.juntas.get(`hombro_${L}`)!.rotation.set(o[b0 + 5]! + g[`brazo${L}`], g[`giroH${L}`], s * (.07 + g[`abre${L}`])); this.juntas.get(`codo_${L}`)!.rotation.x = -(o[15]! + g[`codo${L}`]);
      falta = Math.max(falta, Math.sqrt(t.lengthSq()) - Math.hypot(c, uy + fy, uz + fz));
    }
    this.raiz.updateMatrixWorld(true); return Math.max(0, falta);
  }
}
