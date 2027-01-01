import { BatchedMesh, BufferGeometry, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { abrirGLB, pintura } from './material.ts';
import { Esqueleto, type Juntas } from './esqueleto.ts';

type V3 = [number, number, number];
interface FichaPieza { n: string; j: string; cap: number; o: number; c: V3; d: V3; ap?: { j: string; a: V3; b: V3 } }
interface Ficha { piezas: FichaPieza[]; juntas: Juntas }
export interface Pieza extends FichaPieza {
  i: number; centro: Vector3; dir: Vector3; giro: Vector3; fase: number; turno: number; vis: number; mundo: Vector3;
  a?: Vector3; b?: Vector3; d0?: Vector3;
}
const azar = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export class Rig extends Esqueleto {
  /** `ligera` tiene la quinta parte de triángulos: hace las sombras y los reflejos. */
  readonly malla: BatchedMesh; readonly ligera: BatchedMesh; readonly piezas: Pieza[] = []; readonly porNombre = new Map<string, Pieza>();
  readonly luz = { value: 0 };
  private m = new Matrix4(); private m2 = new Matrix4(); private q = new Quaternion(); private p = new Vector3(); private w = new Vector3(); private e = new Euler(); private s = new Vector3();
  /** Pieza separada a mano en el taller. */
  elegida: Pieza | null = null; private saca = 0; planta = 0;

  static async cargar(base: string, avance: (p: number) => void): Promise<Rig> {
    const [ficha, alta, baja] = await Promise.all([
      fetch(`${base}modelo/rig.json`).then((r) => r.json() as Promise<Ficha>), abrirGLB(`${base}modelo/optimus.glb`, base, avance), abrirGLB(`${base}modelo/optimus-ligero.glb`, base),
    ]);
    return new Rig(ficha, alta, baja);
  }

  private constructor(f: Ficha, alta: Map<string, BufferGeometry>, baja: Map<string, BufferGeometry>) {
    super(f.juntas); const mat = pintura(this.luz);
    const juntar = (geos: Map<string, BufferGeometry>) => {
      let nv = 0, ni = 0; for (const p of f.piezas) { const g = geos.get(p.n); if (!g) throw new Error(`Falta la malla ${p.n}`); nv += g.attributes['position']!.count; ni += g.index!.count; }
      const m = new BatchedMesh(f.piezas.length, nv, ni, mat); m.frustumCulled = false; m.sortObjects = false; for (const p of f.piezas) { const g = geos.get(p.n)!; m.addInstance(m.addGeometry(g)); g.dispose(); } return m;
    };
    this.malla = juntar(alta); this.ligera = juntar(baja); this.malla.receiveShadow = true; this.ligera.castShadow = true; this.ligera.visible = false;
    const cuantas = new Map<number, number>();
    for (const p of f.piezas) cuantas.set(p.cap, Math.max(cuantas.get(p.cap) ?? 1, p.o + 1));
    f.piezas.forEach((p, k) => {
      const P: Pieza = { ...p, i: k, centro: new Vector3(...p.c), dir: new Vector3(...p.d), giro: new Vector3(azar(k) - .5, azar(k + 50) - .5, azar(k + 99) - .5), fase: azar(k + 7) * 6.28, turno: p.o / cuantas.get(p.cap)!, vis: 0, mundo: new Vector3() };
      if (p.ap) { P.a = new Vector3(...p.ap.a); P.b = new Vector3(...p.ap.b); P.d0 = P.b.clone().sub(P.a); }
      this.piezas.push(P); this.porNombre.set(p.n, P);
    });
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
        const M = this.juntas.get('muneca_L')!; this.p.set(-.0185, -.062, .004).applyMatrix4(M.matrixWorld);
        this.m.compose(this.p, this.q.identity(), this.s.setScalar(p.vis * 1.3)); p.mundo.copy(this.p); this.malla.setMatrixAt(p.i, this.m); this.ligera.setMatrixAt(p.i, this.m); continue;
      }
      if (p.ap) {
        const A = this.deJunta(p.j, p.a!, this.p), B = this.deJunta(p.ap.j, p.b!, this.w); B.sub(A);
        this.q.setFromUnitVectors(this.s.copy(p.d0!).normalize(), B.normalize());
        this.m.makeRotationFromQuaternion(this.q).setPosition(A); this.m.multiply(this.m2.makeTranslation(p.centro.x - p.a!.x, p.centro.y - p.a!.y, p.centro.z - p.a!.z));
      } else { const r = this.reposo.get(p.j)!; this.m.copy(J.matrixWorld).multiply(this.m2.makeTranslation(p.centro.x - r.x, p.centro.y - r.y, p.centro.z - r.z)); }
      const el = this.elegida === p ? this.saca : 0;
      if (Math.abs(fuera) > .0004 || el > .001) {
        const flota = Math.max(0, fuera) * .012; const k = fuera + el * .34;
        this.p.copy(p.dir).multiplyScalar(k).applyQuaternion(J.getWorldQuaternion(this.q)); this.p.y += Math.sin(t * .9 + p.fase) * flota;
        this.m.elements[12]! += this.p.x; this.m.elements[13]! += this.p.y; this.m.elements[14]! += this.p.z;
        const g = Math.max(0, fuera) * .55; this.e.set(p.giro.x * g, p.giro.y * g, p.giro.z * g); this.m.multiply(this.m2.makeRotationFromEuler(this.e));
      }
      p.mundo.setFromMatrixPosition(this.m);
      if (p.vis < 1) this.m.scale(this.s.setScalar(p.vis));
      this.malla.setMatrixAt(p.i, this.m); this.ligera.setMatrixAt(p.i, this.m);
    }
  }
}
