import { BatchedMesh, BufferGeometry, Euler, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { abrirGLB, pintura } from './material.ts';
import type { Motor } from './motor.ts';

type V3 = [number, number, number];
interface FichaPieza { n: string; j: string; cap: number; o: number; c: V3; d: V3; ap?: { j: string; a: V3; b: V3 } }
interface Ficha { piezas: FichaPieza[]; juntas: Record<string, { p: string | null; c: V3 }> }
export interface Pieza extends FichaPieza {
  i: number; centro: Vector3; dir: Vector3; giro: Vector3; fase: number; turno: number; vis: number; mundo: Vector3;
  a?: Vector3; b?: Vector3; d0?: Vector3;
}
/** Gesto que se suma a la marcha: ángulos en radianes. */
export interface Gesto {
  brazoL: number; brazoR: number; abreL: number; abreR: number; codoL: number; codoR: number; giroL: number; giroR: number; giroHL: number; giroHR: number;
  manoL: number; manoR: number; cabezaY: number; cabezaX: number; torsoY: number; torsoX: number; torsoZ: number; yaw: number;
}
export const QUIETO: Gesto = { brazoL: 0, brazoR: 0, abreL: 0, abreR: 0, codoL: 0, codoR: 0, giroL: 0, giroR: 0, giroHL: 0, giroHR: 0, manoL: .12, manoR: .12, cabezaY: 0, cabezaX: 0, torsoY: 0, torsoX: 0, torsoZ: 0, yaw: 0 };

const azar = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const DEDOS = ['indice', 'medio', 'anular', 'menique'] as const;

export class Rig {
  /** `ligera` tiene la quinta parte de triángulos: hace las sombras y los reflejos. */
  readonly malla: BatchedMesh; readonly ligera: BatchedMesh; readonly piezas: Pieza[] = []; readonly porNombre = new Map<string, Pieza>();
  readonly raiz = new Object3D(); readonly luz = { value: 0 };
  private juntas = new Map<string, Object3D>(); private reposo = new Map<string, Vector3>();
  private m = new Matrix4(); private m2 = new Matrix4(); private q = new Quaternion(); private v = new Vector3(); private w = new Vector3(); private e = new Euler(); private s = new Vector3();
  /** Pieza separada a mano en el taller. */
  elegida: Pieza | null = null; private saca = 0; planta = 0;

  static async cargar(base: string, avance: (p: number) => void): Promise<Rig> {
    const [ficha, alta, baja] = await Promise.all([
      fetch(`${base}modelo/rig.json`).then((r) => r.json() as Promise<Ficha>), abrirGLB(`${base}modelo/optimus.glb`, base, avance), abrirGLB(`${base}modelo/optimus-ligero.glb`, base),
    ]);
    return new Rig(ficha, alta, baja);
  }

  private constructor(f: Ficha, alta: Map<string, BufferGeometry>, baja: Map<string, BufferGeometry>) {
    const mat = pintura(this.luz);
    const juntar = (geos: Map<string, BufferGeometry>) => {
      let nv = 0, ni = 0; for (const p of f.piezas) { const g = geos.get(p.n); if (!g) throw new Error(`Falta la malla ${p.n}`); nv += g.attributes['position']!.count; ni += g.index!.count; }
      const m = new BatchedMesh(f.piezas.length, nv, ni, mat); m.frustumCulled = false; m.sortObjects = false; for (const p of f.piezas) { const g = geos.get(p.n)!; m.addInstance(m.addGeometry(g)); g.dispose(); } return m;
    };
    this.malla = juntar(alta); this.ligera = juntar(baja); this.malla.receiveShadow = true; this.ligera.castShadow = true; this.ligera.visible = false;
    for (const [n, j] of Object.entries(f.juntas)) { const o = n === 'raiz' ? this.raiz : new Object3D(); this.juntas.set(n, o); this.reposo.set(n, new Vector3(...j.c)); }
    for (const [n, j] of Object.entries(f.juntas)) {
      const o = this.juntas.get(n)!; o.position.fromArray(j.c);
      if (j.p) { o.position.sub(this.reposo.get(j.p)!); this.juntas.get(j.p)!.add(o); }
      if (n.startsWith('cadera')) o.rotation.order = 'ZXY'; else if (n.startsWith('tobillo')) o.rotation.order = 'XZY'; else if (n.startsWith('hombro')) o.rotation.order = 'XZY'; else if (n === 'torso' || n === 'cuello') o.rotation.order = 'YXZ';
    }
    const cuantas = new Map<number, number>();
    for (const p of f.piezas) cuantas.set(p.cap, Math.max(cuantas.get(p.cap) ?? 1, p.o + 1));
    f.piezas.forEach((p, k) => {
      const P: Pieza = { ...p, i: k, centro: new Vector3(...p.c), dir: new Vector3(...p.d), giro: new Vector3(azar(k) - .5, azar(k + 50) - .5, azar(k + 99) - .5), fase: azar(k + 7) * 6.28, turno: p.o / cuantas.get(p.cap)!, vis: 0, mundo: new Vector3() };
      if (p.ap) { P.a = new Vector3(...p.ap.a); P.b = new Vector3(...p.ap.b); P.d0 = P.b.clone().sub(P.a); }
      this.piezas.push(P); this.porNombre.set(p.n, P);
    });
  }

  /** ¿La junta pertenece al brazo izquierdo? */
  brazoIzq(n: string) { for (let o: Object3D | null = this.juntas.get(n)!; o; o = o.parent) if (o === this.juntas.get('hombro_L')) return true; return false; }
  junta(n: string) { return this.juntas.get(n)!; }

  /** Aplica la postura que dejó Rust en memoria, más el gesto del capítulo. */
  postura(mo: Motor, g: Gesto) {
    const o = mo.postura, j = (n: string) => this.juntas.get(n)!; const R = this.reposo.get('raiz')!;
    this.raiz.position.set(R.x + o[1]!, R.y + o[0]!, R.z); this.raiz.rotation.y = g.yaw;
    for (const [L, b, s] of [['L', 3, 1], ['R', 9, -1]] as const) {
      j(`cadera_${L}`).rotation.set(-o[b]!, 0, o[b + 3]!); j(`rodilla_${L}`).rotation.x = o[b + 1]!; j(`tobillo_${L}`).rotation.set(-o[b + 2]!, 0, -o[b + 3]!); j(`punta_${L}`).rotation.x = -o[b + 4]!;
      const izq = s === 1;
      j(`hombro_${L}`).rotation.set(o[b + 5]! + (izq ? g.brazoL : g.brazoR), izq ? g.giroHL : g.giroHR, s * (.07 + (izq ? g.abreL : g.abreR)));
      j(`codo_${L}`).rotation.x = -(o[15]! + (izq ? g.codoL : g.codoR));
      j(`muneca_${L}`).rotation.y = izq ? g.giroL : g.giroR;
      const c = izq ? g.manoL : g.manoR;
      DEDOS.forEach((d, k) => { for (let f = 0; f < 3; f++) j(`${d}${f}_${L}`).rotation.z = -s * mo.x.tendon(c * (1 + k * .04) + k * .015, f); });
      for (let f = 0; f < 3; f++) j(`pulgar${f}_${L}`).rotation.set(f === 0 ? .55 * c : .5 * mo.x.tendon(c, f), 0, f === 0 ? -s * .75 * c : 0);
    }
    j('torso').rotation.set(o[16]! + g.torsoX, o[17]! + g.torsoY, g.torsoZ);
    j('cuello').rotation.y = o[19]! + g.cabezaY; j('cabeza').rotation.x = o[18]! + g.cabezaX;
    this.raiz.updateMatrixWorld(true);
  }

  private deJunta(n: string, p: Vector3, a: Vector3) { return a.copy(p).sub(this.reposo.get(n)!).applyMatrix4(this.juntas.get(n)!.matrixWorld); }

  /** Coloca las piezas: 0 = separada, 1 = en su sitio. */
  colocar(pos: Float32Array, t: number, dt: number, vista: (p: Pieza) => number) {
    this.saca += ((this.elegida ? 1 : 0) - this.saca) * (1 - Math.exp(-dt * 9));
    for (const p of this.piezas) {
      const meta = p.cap === 20 ? this.planta : vista(p); p.vis += (meta - p.vis) * (1 - Math.exp(-dt * 7)); if (Math.abs(meta - p.vis) < .002) p.vis = meta;
      const ver = p.vis > .004; this.malla.setVisibleAt(p.i, ver); this.ligera.setVisibleAt(p.i, ver); if (!ver) continue;
      const fuera = p.cap === 20 ? 0 : 1 - pos[p.i]!;
      const J = this.juntas.get(p.j)!;
      if (p.cap === 20) {
        // La planta descansa en la palma izquierda.
        const M = this.juntas.get('muneca_L')!; this.v.set(-.0185, -.062, .004).applyMatrix4(M.matrixWorld);
        this.m.compose(this.v, this.q.identity(), this.s.setScalar(p.vis * 1.3)); p.mundo.copy(this.v); this.malla.setMatrixAt(p.i, this.m); this.ligera.setMatrixAt(p.i, this.m); continue;
      }
      if (p.ap) {
        const A = this.deJunta(p.j, p.a!, this.v), B = this.deJunta(p.ap.j, p.b!, this.w); B.sub(A);
        this.q.setFromUnitVectors(this.s.copy(p.d0!).normalize(), B.normalize());
        this.m.makeRotationFromQuaternion(this.q).setPosition(A); this.m.multiply(this.m2.makeTranslation(p.centro.x - p.a!.x, p.centro.y - p.a!.y, p.centro.z - p.a!.z));
      } else { const r = this.reposo.get(p.j)!; this.m.copy(J.matrixWorld).multiply(this.m2.makeTranslation(p.centro.x - r.x, p.centro.y - r.y, p.centro.z - r.z)); }
      const el = this.elegida === p ? this.saca : 0;
      if (Math.abs(fuera) > .0004 || el > .001) {
        const flota = Math.max(0, fuera) * .012; const k = fuera + el * .34;
        this.v.copy(p.dir).multiplyScalar(k).applyQuaternion(J.getWorldQuaternion(this.q)); this.v.y += Math.sin(t * .9 + p.fase) * flota;
        this.m.elements[12]! += this.v.x; this.m.elements[13]! += this.v.y; this.m.elements[14]! += this.v.z;
        const g = Math.max(0, fuera) * .55; this.e.set(p.giro.x * g, p.giro.y * g, p.giro.z * g); this.m.multiply(this.m2.makeRotationFromEuler(this.e));
      }
      p.mundo.setFromMatrixPosition(this.m);
      if (p.vis < 1) this.m.scale(this.s.setScalar(p.vis));
      this.malla.setMatrixAt(p.i, this.m); this.ligera.setMatrixAt(p.i, this.m);
    }
  }
}
