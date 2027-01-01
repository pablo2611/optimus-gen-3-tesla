import { BufferAttribute, BufferGeometry, Color, Mesh, MeshPhysicalMaterial, type Texture } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

/** Lo que se puede cambiar del acabado sin tocar la geometría. */
export const acabado = { color: { value: new Color(1, 1, 1) }, rugoso: { value: .34 }, metal: { value: 0 }, luz: { value: new Color(1, .97, .92) }, barrido: { value: 9 }, pulso: { value: -9 }, tiempo: { value: 0 } };

/** Material único: lee metal, rugosidad, oclusión y tipo de cada vértice. `calle` colorea por instancia; `mapa` añade la pintura horneada de los coches. */
export function pintura(luz: { value: number }, calle = false, mapa?: Texture): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: 1 }); if (mapa) m.map = mapa;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uLuz: luz, uColor: acabado.color, uRug: acabado.rugoso, uMet: acabado.metal, uTono: acabado.luz, uBarrido: acabado.barrido, uPulso: acabado.pulso });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 amr; varying vec4 vAmr; varying vec3 vMundo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAmr = amr;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w = vec4(transformed, 1.);
          #ifdef USE_BATCHING
            w = batchingMatrix * w;
          #endif
          #ifdef USE_INSTANCING
            w = instanceMatrix * w;
          #endif
          vMundo = (modelMatrix * w).xyz; }`);
    if (calle) s.vertexShader = s.vertexShader.replace('#include <color_vertex>', `vColor = vec4(color.rgb, 1.);
      #ifdef USE_INSTANCING_COLOR
        if (amr.w > 2.5) vColor.rgb = instanceColor;
      #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vAmr; varying vec3 vMundo; uniform float uLuz, uRug, uMet, uBarrido, uPulso; uniform vec3 uColor, uTono;\nbool esPanel; float filo;')
      .replace('#include <color_fragment>', calle ? '#include <color_fragment>\nesPanel = false; filo = 0.;' : `#include <color_fragment>
        esPanel = abs(vAmr.w - 1.) < .4 && vColor.r > .5; filo = 0.;
        if (esPanel) { diffuseColor.rgb *= uColor * 1.02; float y = vMundo.y - uBarrido; if (y > 0. && y < .46) discard; filo = smoothstep(.022, 0., min(abs(y), abs(y - .46))); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = esPanel ? uRug : vAmr.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = esPanel ? uMet : vAmr.x;')
      .replace('#include <emissivemap_fragment>', `${calle ? 'totalEmissiveRadiance += step(1.5, vAmr.w) * step(vAmr.w, 2.5) * vColor.rgb * ' + (mapa ? '(.35 + diffuseColor.rgb * 2.2);' : '2.4;') : 'totalEmissiveRadiance += step(1.5, vAmr.w) * uLuz * uTono * 2.6;'}
        totalEmissiveRadiance += filo * vec3(1.6, .35, .22); { float q = abs(length(vMundo.xy - vec2(0., 1.15)) - uPulso); totalEmissiveRadiance += smoothstep(.10, 0., q) * vec3(.55, .13, .07) * .8; }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nmaterial.clearcoat *= step(.5, vAmr.w) * ${calle ? '1. - step(1.5, vAmr.w) * step(vAmr.w, 2.5)' : 'step(vAmr.w, 1.5)'}; if (esPanel) material.clearcoat *= smoothstep(.62, .40, uRug);`)
      .replace('#include <aomap_fragment>', `float ao = vAmr.z;
        reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao;
        reflectedLight.directDiffuse *= mix(1.0, ao, .55); reflectedLight.directSpecular *= mix(1.0, ao, .55);
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= ao;
        #endif`);
  };
  m.customProgramCacheKey = () => (mapa ? 'trafico' : calle ? 'calle' : 'robot'); return m;
}

export async function abrirGLB(url: string, base: string, avance?: (p: number) => void): Promise<Map<string, BufferGeometry>> {
  const draco = new DRACOLoader().setDecoderPath(`${base}draco/`); const g = await new GLTFLoader().setDRACOLoader(draco).loadAsync(url, (e) => avance?.(Math.min(1, e.loaded / (e.total || 3.1e6)))); draco.dispose();
  const r = new Map<string, BufferGeometry>(); g.scene.traverse((o) => { if (o instanceof Mesh) r.set(o.name, adaptar(o.geometry as BufferGeometry)); }); return r;
}

/** Una persona con esqueleto y su clip de movimiento. */
let lector: GLTFLoader | null = null;
export async function abrirPersona(url: string, base: string) {
  lector ??= new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath(`${base}draco/`).setWorkerLimit(3)); const g = await lector.loadAsync(url); return { escena: g.scene, clips: g.animations };
}

/** Empaqueta metal, rugosidad, oclusión y tipo en un solo atributo. */
function adaptar(g: BufferGeometry): BufferGeometry {
  const o = new BufferGeometry(); const n = g.attributes['position']!.count;
  const copia = (a: string, k: number) => { const s = g.attributes[a]!; const d = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) d[i * k + c] = s.getComponent(i, c); return new BufferAttribute(d, k); };
  o.setAttribute('position', copia('position', 3)); o.setAttribute('normal', copia('normal', 3)); o.setAttribute('color', copia('color', 3));
  const mr = g.attributes['uv']!, ao = g.attributes['uv1']!, d = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { d[i * 4] = mr.getX(i); d[i * 4 + 1] = 1 - mr.getY(i); d[i * 4 + 2] = ao.getX(i); d[i * 4 + 3] = (1 - ao.getY(i)) * 4; }
  o.setAttribute('amr', new BufferAttribute(d, 4)); if (g.attributes['uv2']) o.setAttribute('uv', copia('uv2', 2)); o.setIndex(g.index); return o;
}
