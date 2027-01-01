// Puente con el motor de Rust. Los búferes son vistas directas sobre la memoria de WebAssembly.
interface Exporta {
  memory: WebAssembly.Memory;
  metas(): number; posiciones(): number; velocidades(): number; postura(): number; pies(): number;
  muelles(n: number, dt: number): number;
  marcha(t: number, camina: number, agacha: number, vivo: number, zancada: number): void;
  carrera(fase: number, corre: number): void; apoyar(peso: number): void;
  tendon(cierre: number, falange: number): number;
}
export interface Motor { metas: Float32Array; pos: Float32Array; vel: Float32Array; postura: Float32Array; pies: Float32Array; x: Exporta }

export async function cargarMotor(url: string): Promise<Motor> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`motor.wasm: ${r.status}`);
  const { instance } = await WebAssembly.instantiate(await r.arrayBuffer());
  const x = instance.exports as unknown as Exporta;
  const f = (p: number, n: number) => new Float32Array(x.memory.buffer, p, n);
  return { metas: f(x.metas(), 256), pos: f(x.posiciones(), 256), vel: f(x.velocidades(), 256), postura: f(x.postura(), 24), pies: f(x.pies(), 10), x };
}

/** Mismos valores que en Rust: ciclos por segundo y metros por ciclo. */
export const RITMO = 1.32, AVANCE = 1.70;
