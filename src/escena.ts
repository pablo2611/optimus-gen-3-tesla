import { Color, DirectionalLight, HemisphereLight, LineBasicMaterial, LineSegments, BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Raycaster, Scene, ShadowMaterial, Vector2, Vector3, WebGLRenderer } from 'three';
import type { Rig, Pieza } from './rig.ts';

/** Encuadre: objetivo, distancia, giro y altura en grados. `gira` es lo que avanza durante el capítulo. */
export interface Toma { en: [number, number, number]; d: number; az: number; el: number; gira?: number }
export const TOMAS: Toma[] = [
  { en: [0, .93, 0], d: 5.0, az: 27, el: 5, gira: -14 },
  { en: [0, 1.25, 0], d: 1.95, az: -34, el: 7, gira: 62 },
  { en: [0, .95, 0], d: 1.75, az: 40, el: 6, gira: -30 },
  { en: [0, .50, 0], d: 2.5, az: 222, el: 5, gira: -46 },
  { en: [.03, .10, .01], d: 1.28, az: 62, el: 17, gira: -30 },
  { en: [.14, 1.17, .02], d: 1.95, az: 66, el: 5, gira: -32 },
  { en: [0, 0, 0], d: .80, az: 84, el: 18, gira: -40 },
  { en: [0, 1.61, 0], d: 1.08, az: 152, el: 9, gira: -122 },
  { en: [0, .92, 0], d: 4.2, az: -38, el: 5, gira: 64 },
  { en: [0, .90, 0], d: 4.3, az: 64, el: 6, gira: -30 },
  { en: [0, .90, 0], d: 4.3, az: 24, el: 5 },
];

export class Escena {
  readonly r: WebGLRenderer; readonly s = new Scene(); readonly cam = new PerspectiveCamera(28, 1, .05, 30);
  private hemi = new HemisphereLight(0xffffff, 0x888888, .9); private sol = new DirectionalLight(0xffffff, 2.5); private contra = new DirectionalLight(0xffffff, 1.1);
  private sombra = new ShadowMaterial({ opacity: .3 }); private marcas: LineSegments; private rayo = new Raycaster();
  private dpr = 1; private tope = 1; private lentos = 0; private cuadros = 0; private acum = 0; ancho = 1; alto = 1; movil = false;
  constructor(lienzo: HTMLCanvasElement) {
    this.r = new WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.r.toneMapping = NeutralToneMapping; this.r.toneMappingExposure = 1.02; this.r.shadowMap.enabled = true; this.r.shadowMap.type = PCFShadowMap; this.r.setClearAlpha(0);
    this.s.environment = this.estudio(); this.s.environmentIntensity = .85;
    this.sol.position.set(-1.9, 3.6, 2.7); this.sol.target.position.set(0, .8, 0); this.sol.castShadow = true; this.sol.shadow.mapSize.set(2048, 2048);
    const c = this.sol.shadow.camera; c.left = -1.5; c.right = 1.5; c.top = 1.6; c.bottom = -1.5; c.near = .5; c.far = 9; this.sol.shadow.bias = -.0004; this.sol.shadow.normalBias = .004; this.sol.shadow.radius = 5;
    this.contra.position.set(2.4, 2.2, -2.6); this.s.add(this.hemi, this.sol, this.sol.target, this.contra);
    const piso = new Mesh(new PlaneGeometry(12, 12), this.sombra); piso.rotation.x = -Math.PI / 2; piso.receiveShadow = true; this.s.add(piso);
    const p: number[] = [], a: number[] = [];
    for (let i = -14; i <= 14; i++) { const z = i * .25, l = i % 4 === 0 ? .62 : .46, f = Math.max(0, 1 - Math.abs(z) / 3.2); for (const s of [-1, 1]) { p.push(s * .34, .001, z, s * l, .001, z); a.push(1, 1, 1, f, 1, 1, 1, f); } }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('color', new Float32BufferAttribute(a, 4));
    this.marcas = new LineSegments(g, new LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, toneMapped: false })); this.s.add(this.marcas);
    this.tope = Math.min(devicePixelRatio || 1, 2); this.dpr = this.tope; this.medir();
  }
  /** Mesa de luces del estudio: solo existe en los reflejos. */
  private estudio() {
    const s = new Scene(); s.background = new Color(.20, .205, .215); const geo = new PlaneGeometry(1, 1);
    const caja = (x: number, y: number, z: number, w: number, h: number, i: number) => { const m = new Mesh(geo, new MeshBasicMaterial({ color: new Color(i, i, i * 1.01), side: 2 })); m.position.set(x, y, z); m.scale.set(w, h, 1); m.lookAt(0, 0, 0); s.add(m); };
    caja(0, 6, 1, 6, 5, 5); caja(-6, 1.5, 3, 1.5, 7, 9); caja(6, 2, 1.5, 2.6, 5, 4.5); caja(3, 1, -6, 1.1, 7, 8); caja(-4, 2, -5, 3, 3, 2.5); caja(1.6, .4, 7, 1.0, 5, 3); caja(0, -6, 0, 12, 12, .45);
    const pm = new PMREMGenerator(this.r), t = pm.fromScene(s, .025).texture; pm.dispose(); return t;
  }
  medir() { this.ancho = innerWidth; this.alto = innerHeight; this.movil = this.ancho < 820; this.r.setPixelRatio(this.dpr); this.r.setSize(this.ancho, this.alto, false); this.cam.aspect = this.ancho / this.alto; }
  encuadrar(t: Vector3, d: number, az: number, el: number, centrado: number) {
    const A = az * Math.PI / 180, E = el * Math.PI / 180; const asp = this.ancho / this.alto;
    const D = d * (this.movil ? Math.max(1.16, .80 / asp) : Math.max(1, 1.5 / asp));
    this.cam.position.set(t.x + D * Math.sin(A) * Math.cos(E), t.y + D * Math.sin(E), t.z + D * Math.cos(A) * Math.cos(E)); this.cam.position.y = Math.max(.05, this.cam.position.y); this.cam.lookAt(t);
    const dx = this.movil ? 0 : -this.ancho * Math.min(.19, .13 + Math.max(0, 1.6 - asp) * .15) * (1 - centrado), dy = this.movil ? this.alto * .17 : 0;
    this.cam.setViewOffset(this.ancho, this.alto, dx, dy, this.ancho, this.alto); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
  tono(c: Color, oscuro: number) { this.hemi.groundColor.copy(c); this.hemi.color.copy(c).lerp(new Color(1, 1, 1), .8); this.sombra.opacity = .2 + .25 * oscuro; }
  piso(avance: number, ver: number) { this.marcas.visible = ver > .01; (this.marcas.material as LineBasicMaterial).opacity = ver * .55; this.marcas.position.z = -(avance % 1); }
  proyectar(p: Vector3, v: Vector3) { v.copy(p).project(this.cam); return v.set((v.x * .5 + .5) * this.ancho, (-v.y * .5 + .5) * this.alto, v.z); }
  tocar(x: number, y: number, rig: Rig): Pieza | null {
    this.rayo.setFromCamera(new Vector2(x / this.ancho * 2 - 1, 1 - y / this.alto * 2), this.cam); const h = this.rayo.intersectObject(rig.malla)[0]; return h ? rig.piezas.find((p) => p.i === (h as { batchId?: number }).batchId) ?? null : null;
  }
  pintar(dt: number) {
    this.r.render(this.s, this.cam);
    // Si el equipo no llega a 40 cuadros por segundo, baja la nitidez; nunca vuelve a subirla sola.
    if (document.hidden || dt > .5) return; this.acum += dt; if (++this.cuadros === 45) { const m = this.acum / 45; this.lentos = m > 1 / 40 ? this.lentos + 1 : 0; this.cuadros = this.acum = 0; if (this.lentos >= 2 && this.dpr > .75) { this.dpr = Math.max(.75, this.dpr * .8); this.lentos = 0; this.medir(); } }
  }
}
