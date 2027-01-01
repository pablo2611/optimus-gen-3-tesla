import { ACCIONES, posar, poseNueva, type Accion } from './acciones.ts';
import { QUIETO, type Carga, type Gesto } from './esqueleto.ts';
import { AVANCE, RITMO, type Motor } from './motor.ts';

export type Modo = 'quieto' | 'caminar' | 'correr' | 'agachar' | Accion;
export const MODOS: readonly Modo[] = ['quieto', 'caminar', 'correr', 'agachar', ...ACCIONES];
const CLAVES = Object.keys(QUIETO) as (keyof Gesto)[];
const esAccion = (m: Modo): m is Accion => (ACCIONES as readonly string[]).includes(m);
const PASEO = .36 * .78 / .6;

/** Decide la postura: marcha, carrera o una acción, y funde una con otra sin saltos. */
export class Cuerpo {
  modo: Modo = 'quieto'; t = 0; fase = 0; velocidad = 0; carga: Carga | null = null; peso = 0; planta = 0; readonly g: Gesto = { ...QUIETO };
  private camina = 0; private corre = 0; private agacha = 0; private vivo = 0; private apoyo = 0; private k = 1; private deG: Gesto = { ...QUIETO }; private deP = new Float32Array(10); private P = new Float32Array(10);

  paso(mo: Motor, dt: number, t: number, modo: Modo, extra: Partial<Gesto>, op: { vivo: number; agacha: number; planta: boolean }, salto: boolean) {
    if (modo !== this.modo) { this.modo = modo; this.t = 0; this.k = 0; Object.assign(this.deG, this.g); this.deG.yaw = Math.atan2(Math.sin(this.g.yaw), Math.cos(this.g.yaw)); this.deP.set(this.P); } else this.t += dt;
    if (salto) this.k = 1; else this.k = Math.min(1, this.k + dt / .5); const f = this.k * this.k * (3 - 2 * this.k);
    const a = (v: number, m: number, r: number) => (salto ? m : v + (m - v) * (1 - Math.exp(-dt * r)));
    this.camina = a(this.camina, modo === 'caminar' || modo === 'correr' ? 1 : 0, 3); this.corre = a(this.corre, modo === 'correr' ? 1 : 0, 3.2); this.agacha = a(this.agacha, modo === 'agachar' ? 1 : op.agacha, 6); this.vivo = a(this.vivo, op.vivo, 2.6);
    const ac = esAccion(modo) ? posar(modo, this.t) : poseNueva(); this.apoyo = a(this.apoyo, esAccion(modo) ? 1 : 0, 9);
    this.fase += RITMO * dt * (.7 + .3 * this.corre); this.velocidad = (PASEO * this.camina * (1 - this.corre) + RITMO * AVANCE * this.corre);
    mo.x.marcha(t, this.camina, this.agacha, this.vivo, .36); if (this.corre > .001) mo.x.carrera(this.fase, this.corre);
    const meta = [ac.baja, ac.lado, ...ac.L, ...ac.R]; for (let i = 0; i < 10; i++) this.P[i] = this.deP[i]! + (meta[i]! - this.deP[i]!) * f;
    if (this.apoyo > .001) { mo.pies.set(this.P); mo.x.apoyar(this.apoyo); }
    const base = esAccion(modo) ? {} : extra;
    for (const c of CLAVES) {
      const m = (ac.g[c] ?? base[c] ?? (c.startsWith('mano') ? (modo === 'correr' ? .5 : .12) : 0)) + (c === 'yaw' ? ac.yaw : 0);
      // Las acciones ya traen su propio ritmo; los gestos sueltos se suavizan.
      this.g[c] = esAccion(modo) || this.k < 1 ? this.deG[c] + (m - this.deG[c]) * f : a(this.g[c], m, c.startsWith('mano') ? 14 : 4);
    }
    this.carga = ac.carga; this.peso = (ac.carga?.manos ?? 0) * f; this.planta = a(this.planta, ac.planta || op.planta ? 1 : 0, 4);
  }
}
