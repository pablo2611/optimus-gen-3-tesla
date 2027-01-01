import type { Carga, Gesto } from './esqueleto.ts';

export const ACCIONES = ['bailar', 'kungfu', 'cargar', 'saludar', 'planta'] as const;
export type Accion = (typeof ACCIONES)[number];
/** Lo que pide una acción en un instante. Los pies van en metros: adelante, alto, lado y cabeceo. */
export interface Pose { baja: number; lado: number; L: number[]; R: number[]; g: Partial<Gesto>; yaw: number; carga: Carga | null; planta: number }

const su = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Sube, se mantiene y baja. */
const golpe = (a: number, b: number, c: number, d: number, x: number) => su(a, b, x) * (1 - su(c, d, x));
const PI = Math.PI;

const POSES: Record<Accion, (t: number, P: Pose) => void> = {
  bailar(t, P) {
    const b = t * 2.05, c = b % 16, s = Math.sin(b * PI), m = Math.sin(b * PI / 2), rebote = Math.abs(Math.sin(b * PI));
    P.baja = .055 + .060 * (1 - rebote); P.lado = .075 * m;
    const paso = (k: number) => .085 * Math.max(0, k * m) ** 1.4;
    P.L = [.02, paso(-1), .05, .55 * su(0, .06, paso(-1))]; P.R = [.02, paso(1), -.05, .55 * su(0, .06, paso(1))];
    const arriba = su(7.6, 8.4, c) * (1 - su(15.4, 16, c)), ola = 1 - arriba;
    P.g = {
      brazoL: ola * (-.75 - .55 * m) + arriba * (-2.45 + .22 * s), brazoR: ola * (-.75 + .55 * m) + arriba * (-2.45 + .22 * s),
      codoL: ola * (1.15 - .45 * m) + arriba * (.75 - .45 * rebote), codoR: ola * (1.15 + .45 * m) + arriba * (.75 - .45 * rebote),
      abreL: .22 + .15 * rebote, abreR: .22 + .15 * rebote, torsoY: .30 * m * ola, torsoZ: -.11 * m, torsoX: .06 + .05 * rebote, cabezaY: -.25 * m, cabezaX: .10 * (1 - rebote), manoL: .55 - .45 * arriba, manoR: .55 - .45 * arriba,
    };
    P.yaw = 2 * PI * su(11.2, 13.2, c);
  },
  kungfu(t, P) {
    const c = t % 6.4, pR = golpe(.35, .52, .70, 1.0, c) + golpe(1.75, 1.90, 1.98, 2.2, c), pL = golpe(1.05, 1.22, 1.40, 1.72, c), pat = golpe(2.55, 3.05, 3.25, 3.75, c), car = golpe(2.45, 2.8, 2.85, 3.0, c) * .0, gru = golpe(4.15, 4.75, 5.55, 6.05, c);
    P.baja = .15 - .10 * pat - .10 * gru; P.lado = .03 - .0 * car + .055 * pat + .055 * gru;
    P.L = [.20 - .17 * pat - .17 * gru, 0, .07, 0];
    P.R = [-.20 + .86 * pat + .36 * gru, .66 * pat + .42 * gru, -.10 + .06 * pat + .06 * gru, .32 * (1 - pat) * (1 - gru) * .3 - .25 * pat + .9 * gru];
    P.g = {
      brazoR: -.70 - .78 * pR + .25 * pat - .9 * gru, codoR: 1.75 - 1.62 * pR - .5 * pat - 1.05 * gru, abreR: .10 + .95 * gru + .25 * pat,
      brazoL: -.78 - .70 * pL - .9 * gru, codoL: 1.62 - 1.50 * pL - .95 * gru, abreL: .08 + .95 * gru + .3 * pat,
      torsoY: .42 * pR - .42 * pL + .12, torsoX: .10 - .36 * pat - .04 * gru, cabezaY: -.38 * pR + .38 * pL - .10, cabezaX: .16 * pat,
      manoR: .95 - .85 * gru, manoL: .95 - .85 * gru,
    };
  },
  cargar(t, P) {
    // Peso muerto: la cadera va atrás, la espalda se inclina recta y las espinillas quedan detrás de la caja.
    const c = t % 7.2, d = golpe(.3, 1.35, 1.65, 2.85, c) + golpe(4.8, 5.95, 6.25, 7.15, c), tiene = c > 1.5 && c < 6.1 ? 1 : 0, u = tiene * (1 - d), ofrece = golpe(3.1, 3.7, 4.0, 4.6, c), aprieta = su(1.15, 1.45, c) * (1 - su(6.12, 6.35, c));
    P.baja = .012 + .44 * d; P.lado = .012 * Math.sin(t * 1.3) * u; P.L = [.02 + .26 * d, 0, .05, 0]; P.R = [.02 + .26 * d, 0, -.05, 0];
    const giro = .30 * ofrece * Math.sin((c - 3.1) * 2.1);
    P.g = { echa: .26 * d, cadera: .55 * d, torsoX: .62 * d - .04 * u, cabezaX: -.42 * d + .20 * u * (1 - ofrece), torsoY: giro, manoL: .10, manoR: .10 };
    P.carga = { y: .143 + .87 * u + .05 * ofrece, z: .37 + .01 * u + .34 * u * (1 - u) + .08 * ofrece, giro, ancho: .19 + .07 * (1 - aprieta), alto: .05 - .08 * u, fondo: -.02 - .05 * u, manos: golpe(.35, 1.2, 6.35, 7.0, c) };
  },
  saludar(t, P) {
    const e = su(0, .6, t); P.baja = .012; P.lado = .018; P.L = [0, 0, .01, 0]; P.R = [0, 0, -.01, 0];
    P.g = { abreR: 1.18 * e, giroHR: -1.45 * e, codoR: (1.28 + .34 * Math.sin(t * 6.4)) * e, brazoR: -.12 * e, giroR: 1.4 * e, manoR: .02, cabezaY: -.10, torsoZ: .035 * e, cabezaX: -.04 + .03 * Math.sin(t * 3.2), manoL: .16 };
  },
  planta(t, P) {
    P.baja = .006; P.planta = 1; P.L = [0, 0, 0, 0]; P.R = [0, 0, 0, 0]; const m = .5 + .5 * Math.sin(t * .7);
    P.g = { codoL: 1.02, brazoL: -.42, giroL: 1.5, abreL: .05, manoL: .34, cabezaY: .30, cabezaX: .20, brazoR: -.72 - .1 * m, codoR: 1.05 + .1 * m, abreR: -.16, giroHR: .45, manoR: .28 + .1 * m };
  },
};
export const poseNueva = (): Pose => ({ baja: 0, lado: 0, L: [0, 0, 0, 0], R: [0, 0, 0, 0], g: {}, yaw: 0, carga: null, planta: 0 });
export function posar(a: Accion, t: number): Pose { const P = poseNueva(); POSES[a](t, P); return P; }
