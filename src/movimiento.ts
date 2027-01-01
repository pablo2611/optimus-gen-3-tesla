import { BufferAttribute, BufferGeometry, DataTexture, type MeshStandardMaterial, NearestFilter, RGBAIntegerFormat, UnsignedShortType } from 'three';

const ANCHO = 2048;
export interface Cabeza { n: number; t: number; c: number; tel: number[][]; g: string }
export interface Movimiento { cab: Cabeza[]; geo: BufferGeometry[]; mov: DataTexture }

/** GitHub Pages no comprime los binarios, así que llegan comprimidos y se abren aquí. */
export async function traerGz(url: string): Promise<ArrayBuffer> {
  const b = await (await fetch(url)).arrayBuffer(), c = new Uint8Array(b); if (c[0] !== 31 || c[1] !== 139) return b; // un servidor que ya lo abrió
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** El movimiento viaja como diferencias entre cuadros; aquí se reconstruye en una textura que lee el sombreador. */
export function abrirMovimiento(b: ArrayBuffer, cuadros: number): Movimiento {
  const n0 = new DataView(b).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n0))) as Cabeza[]; let o = 4 + n0;
  const total = cab.reduce((s, c) => s + c.n, 0), alto = Math.ceil(total * cuadros / ANCHO), tx = new Uint16Array(ANCHO * alto * 4), geo: BufferGeometry[] = [];
  for (const c of cab) { const g = new BufferGeometry(); g.setIndex(new BufferAttribute(new Uint16Array(b.slice(o, o += c.t * 2)), 1)); g.setAttribute('uv', new BufferAttribute(new Uint16Array(b.slice(o, o += c.n * 4)), 2, true)); geo.push(g); }
  let ini = 0;
  cab.forEach((c, k) => {
    const n = c.n, act = new Uint16Array(n * 4), pos = new Float32Array(n * 3), vid = new Float32Array(n);
    for (let f = 0; f < cuadros; f++) { const q = new Uint8Array(b, o, n * 8); o += n * 8; for (let a = 0; a < 4; a++) for (let i = 0; i < n; i++) act[i * 4 + a]! += q[a * n + i]! | q[n * 4 + a * n + i]! << 8; tx.set(act, (ini * cuadros + f * n) * 4); if (!f) for (let i = 0; i < n; i++) { pos[i * 3] = act[i * 4]! / 4095 * 2.5 - 1.25; pos[i * 3 + 1] = act[i * 4 + 1]! / 4095 * 2.5; pos[i * 3 + 2] = act[i * 4 + 2]! / 4095 * 2.5 - 1.25; vid[i] = i; } }
    geo[k]!.setAttribute('position', new BufferAttribute(pos, 3)); geo[k]!.setAttribute('vid', new BufferAttribute(vid, 1)); geo[k]!.userData['ini'] = ini * cuadros; ini += n;
  });
  const mov = new DataTexture(tx, ANCHO, alto, RGBAIntegerFormat, UnsignedShortType); mov.internalFormat = 'RGBA16UI'; mov.minFilter = mov.magFilter = NearestFilter; mov.needsUpdate = true; return { cab, geo, mov };
}

/** Anima el material: `cuadro` es el GLSL que deja en `fa` y `fb` los cuadros vecinos y en `me` la mezcla. */
export function animar(mat: MeshStandardMaterial, d: Movimiento, k: number, clave: string, declara: string, cuadro: string, extra: Record<string, { value: unknown }> = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uMov: { value: d.mov }, uIni: { value: d.geo[k]!.userData['ini'] }, uN: { value: d.cab[k]!.n } }, extra);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float vid; ${declara} uniform highp usampler2D uMov; uniform int uIni, uN;
      uvec4 lee(int f){ int i=uIni+f*uN+int(vid+.5); return texelFetch(uMov,ivec2(i%${ANCHO},i/${ANCHO}),0); }
      vec3 sitio(uvec4 q){ return vec3(q.xyz)*(2.5/4095.)-vec3(1.25,0.,1.25); }
      vec3 rumbo(uint w){ vec2 e=vec2(float(w&255u),float(w>>8))/127.5-1.; vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.); return normalize(n); }`)
      .replace('#include <beginnormal_vertex>', `float me; int fa,fb; ${cuadro} uvec4 qa=lee(fa), qb=lee(fb); vec3 objectNormal=normalize(mix(rumbo(qa.w),rumbo(qb.w),me));`)
      .replace('#include <begin_vertex>', 'vec3 transformed=mix(sitio(qa),sitio(qb),me);');
  };
  mat.customProgramCacheKey = () => clave;
}
