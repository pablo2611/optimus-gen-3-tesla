import {
  BufferAttribute, BufferGeometry, CanvasTexture, ClampToEdgeWrapping, Color, DataTexture, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, LinearMipmapLinearFilter, Matrix4, MeshBasicMaterial, MeshStandardMaterial, NearestFilter,
  PerspectiveCamera, PlaneGeometry, Quaternion, RGBAIntegerFormat, SRGBColorSpace, Texture, TextureLoader, UnsignedShortType, Vector3,
} from 'three';
import { abrirGLB, pintura } from './material.ts';

const azar = (n: number) => { const s = Math.sin(n * 91.7 + 17.3) * 43758.5453; return s - Math.floor(s); };
const ANDA = 12, QUIETO = 4, CUADROS = ANDA + QUIETO, ANCHO = 2048;
/** Media anchura entre faros, distancia al frente y atrás, y altura de faros y pilotos, en metros. */
const MODELOS = {
  taxi: [.68, 2.62, 2.62, .66, .78], sedan: [.62, 2.16, 2.22, .68, .86], suv: [.68, 2.05, 2.10, .76, .92], camion: [.76, 3.22, 3.20, .86, .78],
  ambulancia: [.72, 2.72, 2.70, .88, .92], furgon: [.72, 2.80, 2.88, .88, 1.1], bus: [1.02, 5.78, 5.74, .74, .95], patrulla: [.66, 2.42, 2.46, .70, .88],
} as const;
type Modelo = keyof typeof MODELOS;
const MEDIDA: Record<Modelo, [number, number]> = { taxi: [2.0, 5.4], sedan: [1.8, 4.6], suv: [1.9, 4.4], camion: [2.2, 6.6], ambulancia: [2.2, 5.7], furgon: [2.0, 5.9], bus: [2.6, 11.6], patrulla: [1.9, 5.1] };
const TRAFICO: Modelo[] = ['taxi', 'sedan', 'taxi', 'suv', 'bus', 'taxi', 'furgon', 'sedan', 'taxi', 'patrulla', 'taxi', 'camion', 'suv', 'taxi', 'sedan', 'taxi', 'ambulancia', 'taxi', 'suv', 'taxi', 'bus', 'sedan', 'furgon', 'taxi'];
const PINTURAS = ['#08090b', '#c9ccd1', '#2c3036', '#101c38', '#5b0d10', '#7e848c', '#e9eaec', '#1b2b25'];

interface Auto { x: number; z: number; v: number; m: Modelo; c: Color }
interface Peaton { x: number; z: number; v: number; g: number; e: number; f: number; a: number; c: Color; quieto: boolean }

/** Coches y peatones: modelos públicos preparados en Blender, dibujados por instancias. */
export class Vida {
  readonly grupo = new Group(); readonly autos: Auto[] = []; private gente: Peaton[] = [];
  private mallas = new Map<Modelo, InstancedMesh>(); private cuerpos: { e: InstancedMesh; fase: InstancedBufferAttribute; ciclo: number }[] = []; private sombras!: InstancedMesh;
  private m = new Matrix4(); private q = new Quaternion(); private p = new Vector3(); private s = new Vector3(); private d = new Vector3(); private readonly Y = new Vector3(0, 1, 0);

  static async cargar(base: string): Promise<Vida> {
    const T = new TextureLoader(), B = `${base}modelo/`;
    const [autos, pinta, datos, ropa] = await Promise.all([abrirGLB(`${B}trafico.glb`, base), T.loadAsync(`${B}trafico.webp`), fetch(`${B}gente.bin`).then((r) => r.arrayBuffer()).then(abrirGz), T.loadAsync(`${B}gente.webp`)]);
    for (const t of [pinta, ropa]) { t.colorSpace = SRGBColorSpace; t.flipY = false; t.anisotropy = 4; t.minFilter = LinearMipmapLinearFilter; t.wrapS = t.wrapT = ClampToEdgeWrapping; } ropa.flipY = true;
    const v = new Vida(); v.trafico(autos, pinta); v.peatones(datos, ropa); v.contacto(); return v;
  }

  private trafico(g: Map<string, BufferGeometry>, t: Texture) {
    const mat = pintura({ value: 1 }, true, t);
    // Dos carriles hacia el sur. Cada carril tiene su velocidad: nadie atraviesa a nadie.
    TRAFICO.forEach((m, i) => { const c = i % 2; this.autos.push({ x: (c ? -2.75 : -6.15) + (azar(i) - .5) * .22, z: 240 - Math.floor(i / 2) * 35 - c * 16 + azar(i + 40) * 8, v: c ? 8.1 : 6.5, m, c: new Color(m === 'sedan' || m === 'suv' || m === 'furgon' ? PINTURAS[Math.floor(azar(i + 9) * 8)]! : '#ffffff') }); });
    for (const m of Object.keys(MODELOS) as Modelo[]) { const e = new InstancedMesh(g.get(m)!, mat, TRAFICO.filter((x) => x === m).length); e.instanceColor = new InstancedBufferAttribute(new Float32Array(e.count * 3).fill(1), 3); e.instanceMatrix.setUsage(DynamicDrawUsage); e.frustumCulled = false; this.mallas.set(m, e); this.grupo.add(e); }
  }

  /** El movimiento viaja como diferencias entre cuadros; aquí se reconstruye en una textura que lee el sombreador. */
  private peatones(b: ArrayBuffer, ropa: Texture) {
    const n0 = new DataView(b).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n0))) as { n: number; t: number; c: number; p: boolean }[]; let o = 4 + n0;
    const total = cab.reduce((s, c) => s + c.n, 0), alto = Math.ceil(total * CUADROS / ANCHO), tx = new Uint16Array(ANCHO * alto * 4), geo: BufferGeometry[] = [];
    for (const c of cab) { const g = new BufferGeometry(); g.setIndex(new BufferAttribute(new Uint16Array(b.slice(o, o += c.t * 2)), 1)); g.setAttribute('uv', new BufferAttribute(new Uint16Array(b.slice(o, o += c.n * 4)), 2, true)); geo.push(g); }
    let ini = 0;
    cab.forEach((c, k) => {
      const n = c.n, act = new Uint16Array(n * 4), pos = new Float32Array(n * 3), vid = new Float32Array(n);
      for (let f = 0; f < CUADROS; f++) { const q = new Uint8Array(b, o, n * 8); o += n * 8; for (let a = 0; a < 4; a++) for (let i = 0; i < n; i++) act[i * 4 + a]! += q[a * n + i]! | q[n * 4 + a * n + i]! << 8; tx.set(act, (ini * CUADROS + f * n) * 4); if (!f) for (let i = 0; i < n; i++) { pos[i * 3] = act[i * 4]! / 4095 * 2.5 - 1.25; pos[i * 3 + 1] = act[i * 4 + 1]! / 4095 * 2.5; pos[i * 3 + 2] = act[i * 4 + 2]! / 4095 * 2.5 - 1.25; vid[i] = i; } }
      geo[k]!.setAttribute('position', new BufferAttribute(pos, 3)); geo[k]!.setAttribute('vid', new BufferAttribute(vid, 1)); geo[k]!.userData['ini'] = ini * CUADROS; ini += n;
    });
    const mov = new DataTexture(tx, ANCHO, alto, RGBAIntegerFormat, UnsignedShortType); mov.internalFormat = 'RGBA16UI'; mov.minFilter = mov.magFilter = NearestFilter; mov.needsUpdate = true;
    const movil = innerWidth < 820, N = movil ? 64 : 132;
    for (let i = 0; i < N; i++) {
      const lado = azar(i * 1.3) > .42 ? 1 : -1, quieto = azar(i + 33) < .24, v = azar(i + 7) > .5 ? 1 : -1, a = i % cab.length === 12 && i > 30 ? i % 7 : i % cab.length; let x = lado * ((quieto ? 10.7 : v * lado > 0 ? 11.4 : 13) + azar(i * 5.1) * 1.5);
      if (azar(i + 61) > .86) x += lado * 1.6;
      this.gente.push({ x, z: (i + azar(i * 3.7)) / N * 270, v: quieto ? 0 : v * (.95 + azar(i + 21) * .35), g: quieto ? -lado * Math.PI / 2 + (azar(i + 5) - .5) * 1.9 : v > 0 ? 0 : Math.PI, e: .95 + azar(i + 3) * .10, f: azar(i + 77), a, c: new Color().setScalar(.72 + azar(i + 91) * .5), quieto });
    }
    cab.forEach((c, k) => {
      const mat = new MeshStandardMaterial({ map: ropa, roughness: .74, side: 2, envMapIntensity: 1.35, alphaTest: .42 }), cuantos = Math.max(1, this.gente.filter((p) => p.a === k).length);
      mat.onBeforeCompile = (s) => {
        s.uniforms['uMov'] = { value: mov }; s.uniforms['uIni'] = { value: geo[k]!.userData['ini'] }; s.uniforms['uN'] = { value: c.n };
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
          attribute float vid; attribute vec2 fase; uniform highp usampler2D uMov; uniform int uIni, uN;
          uvec4 lee(int f){ int i=uIni+f*uN+int(vid+.5); return texelFetch(uMov,ivec2(i%${ANCHO},i/${ANCHO}),0); }
          vec3 sitio(uvec4 q){ return vec3(q.xyz)*(2.5/4095.)-vec3(1.25,0.,1.25); }
          vec3 rumbo(uint w){ vec2 e=vec2(float(w&255u),float(w>>8))/127.5-1.; vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.); return normalize(n); }`)
          .replace('#include <beginnormal_vertex>', `float cu=fase.y>.5?${QUIETO}.:${ANDA}., ff=fract(fase.x)*cu, me=fract(ff); int fa=int(ff), fb=int(mod(float(fa)+1.,cu)), de=fase.y>.5?${ANDA}:0; uvec4 qa=lee(fa+de), qb=lee(fb+de); vec3 objectNormal=normalize(mix(rumbo(qa.w),rumbo(qb.w),me));`)
          .replace('#include <begin_vertex>', 'vec3 transformed=mix(sitio(qa),sitio(qb),me);');
      };
      mat.customProgramCacheKey = () => 'gente'; const e = new InstancedMesh(geo[k]!, mat, cuantos), fase = new InstancedBufferAttribute(new Float32Array(cuantos * 2), 2); fase.setUsage(DynamicDrawUsage); e.geometry.setAttribute('fase', fase);
      e.instanceColor = new InstancedBufferAttribute(new Float32Array(cuantos * 3).fill(1), 3); e.instanceMatrix.setUsage(DynamicDrawUsage); e.frustumCulled = false; this.cuerpos.push({ e, fase, ciclo: c.c }); this.grupo.add(e);
    });
  }

  /** Sombra blanda bajo cada coche y cada persona: los asienta en el suelo. */
  private contacto() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, d = x.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const a = Math.abs((i % 64) / 31.5 - 1), b = Math.abs(Math.floor(i / 64) / 31.5 - 1), r = (a ** 3 + b ** 3) ** (1 / 3); d.data[i * 4 + 3] = 235 * Math.max(0, Math.min(1, (1 - r) * 2.6)) ** 1.5; } x.putImageData(d, 0, 0);
    const g = new PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); this.sombras = new InstancedMesh(g, new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }), this.autos.length + this.gente.length); this.sombras.renderOrder = 1; this.sombras.frustumCulled = false; this.sombras.instanceMatrix.setUsage(DynamicDrawUsage); this.grupo.add(this.sombras);
  }

  /** Avanza la calle. Solo prepara lo que la cámara puede ver. `z` es dónde está el robot en la avenida. */
  mover(t: number, dt: number, z: number, cam?: PerspectiveCamera, origen = 0) {
    const ve = (x: number, zz: number, r: number, lejos: number) => { if (!cam) return true; const a = x + origen - cam.position.x, b = zz - z - cam.position.z, k = a * this.d.x + b * this.d.z; return k > -r && k < lejos; };
    if (cam) cam.getWorldDirection(this.d).setY(0).normalize(); let ns = 0; const K = new Map<Modelo, number>();
    for (const a of this.autos) {
      a.z -= a.v * dt; if (a.z < z - 190) a.z += 420; else if (a.z > z + 240) a.z -= 420; if (!ve(a.x, a.z, 9, 230)) continue;
      const e = this.mallas.get(a.m)!, i = K.get(a.m) ?? 0; K.set(a.m, i + 1); this.m.makeRotationY(Math.PI).setPosition(a.x, 0, a.z); e.setMatrixAt(i, this.m); e.setColorAt(i, a.c);
      const [w, l] = MEDIDA[a.m]; this.sombras.setMatrixAt(ns++, this.m.makeScale(w * 1.35, 1, l * 1.10).setPosition(a.x, .012, a.z));
    }
    for (const [m, e] of this.mallas) { e.count = K.get(m) ?? 0; e.instanceMatrix.needsUpdate = true; e.instanceColor!.needsUpdate = true; }
    const C = this.cuerpos.map(() => 0);
    for (const a of this.gente) {
      a.z += a.v * dt; while (a.z < z - 120) a.z += 270; while (a.z > z + 150) a.z -= 270; const u = this.cuerpos[a.a]!; a.f = (a.f + (a.quieto ? dt / 15 : Math.abs(a.v) * dt / (u.ciclo * a.e))) % 1; if (!ve(a.x, a.z, 2, 125)) continue;
      const i = C[a.a]!++; u.e.setMatrixAt(i, this.m.compose(this.p.set(a.x, 0, a.z), this.q.setFromAxisAngle(this.Y, a.g), this.s.setScalar(a.e))); u.e.setColorAt(i, a.c); u.fase.setXY(i, a.f, a.quieto ? 1 : 0);
      this.sombras.setMatrixAt(ns++, this.m.makeScale(.95, 1, .95).setPosition(a.x, .012, a.z));
    }
    this.cuerpos.forEach((u, k) => { u.e.count = C[k]!; u.e.instanceMatrix.needsUpdate = true; u.e.instanceColor!.needsUpdate = true; u.fase.needsUpdate = true; }); this.sombras.count = ns; this.sombras.instanceMatrix.needsUpdate = true;
  }

  /** Dónde brillan los faros (0 y 1) y los pilotos (2 y 3) de un coche. */
  faros(a: Auto, k: number, p: BufferAttribute, i: number) { const [w, f, r, yf, yr] = MODELOS[a.m]; p.setXYZ(i, a.x + (k % 2 ? w : -w), k < 2 ? yf : yr, a.z + (k < 2 ? -f - .06 : r + .06)); }
}

/** GitHub Pages no comprime los binarios, así que llegan comprimidos y se abren aquí. */
async function abrirGz(b: ArrayBuffer): Promise<ArrayBuffer> {
  const c = new Uint8Array(b); if (c[0] !== 31 || c[1] !== 139) return b; // un servidor que ya lo abrió
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
