import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Group, HalfFloatType, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, PerspectiveCamera, PlaneGeometry, Points,
  type Scene, ShaderMaterial, type Texture, Vector3, type WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { abrirGLB, type pintura } from './material.ts';
import { Persona } from './persona.ts';
import { PLAZA } from './vida.ts';

const RAD = Math.PI / 180, EJES = new Matrix4().makeRotationX(-Math.PI / 2);
/** Altura de la tarima: el robot está de pie sobre ella, así que la ciudad baja esto. */
export const TARIMA = .16;
/** Dónde se para cada persona: ángulo y distancia al robot, hacia dónde mira respecto a él y cuánto dura su vaivén. */
const SITIOS: [az: number, r: number, mira: number, dura: number][] = [[223, 2.42, 0, 8], [157, 2.50, 0, 9.5], [-56, 2.36, 180, 7.5], [126, 2.34, 0, 10], [103, 3.05, 180, 6.5], [189, 3.02, 0, 9], [-112, 3.5, 40, 11], [66, 2.46, 0, 8.6]];

/** El pabellón de vidrio de la plaza, su tarima y la gente que fotografía al robot con el teléfono. */
export class Sala {
  readonly grupo = new Group(); readonly cinta = { value: 0 }; readonly refleja = { value: 0 };
  private vista = new WebGLRenderTarget(288, 512, { type: HalfFloatType }); private ojo = new PerspectiveCamera(40, 288 / 512, .1, 400);
  private tel!: InstancedMesh; private pan!: InstancedMesh; private chispas!: Points; private destello = new Float32Array(SITIOS.length); private prox = 1.5; private cuadro = 0; 
  private m = new Matrix4(); private m2 = new Matrix4(); private m3 = new Matrix4(); private cerca: boolean[] = []; private v = new Vector3();

  static async cargar(base: string): Promise<(mat: ReturnType<typeof pintura>, t: { value: number }, espejo: { value: Texture }, tam: { value: unknown }) => Sala> {
    const [g, gente] = await Promise.all([abrirGLB(`${base}modelo/sala.glb`, base), Promise.all(SITIOS.map((_, k) => Persona.cargar(base, k)))]);
    return (mat, t, espejo, tam) => new Sala(g, gente, mat, t, espejo, tam);
  }

  private constructor(g: Map<string, BufferGeometry>, readonly gente: Persona[], mat: ReturnType<typeof pintura>, t: { value: number }, espejo: { value: Texture }, tam: { value: unknown }) {
    const G = this.grupo; G.position.set(PLAZA.x, 0, PLAZA.z); const pon = (o: Object3D) => { o.frustumCulled = false; G.add(o); return o; };
    // Los postes que quedan junto a la cámara se desvanecen: no tapan ni el texto ni al robot.
    const lejos = mat.clone(); lejos.onBeforeCompile = (s, r) => { mat.onBeforeCompile(s, r); s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{ vec2 q=floor(mod(gl_FragCoord.xy,4.)); float d=length(vViewPosition); if(smoothstep(2.0,2.5,d)<fract(q.x*.5+q.y*.25+floor(q.x*.5)*.125+floor(q.y*.5)*.0625)+.03) discard; }'); }; lejos.customProgramCacheKey = () => mat.customProgramCacheKey() + 'lejos';
    for (const n of ['tarima', 'pabellon', 'postes']) { const o = pon(new Mesh(g.get(n)!, n === 'postes' ? lejos : mat)); o.receiveShadow = n === 'tarima'; }
    const tri = pon(new Mesh(g.get('tripode')!, mat)), [az, r] = [103 * RAD, 4.05]; tri.position.set(Math.sin(az) * r, 0, Math.cos(az) * r); tri.rotation.y = az + Math.PI;
    this.piso(espejo, tam); this.corredor(t); this.vidrio(t); this.rotulo(); this.publico(); this.telefonos(g.get('telefono')!, mat, tri.position, tri.rotation.y); this.sombras();
  }

  /** Terrazo pulido que refleja la sala. */
  private piso(espejo: { value: Texture }, tam: { value: unknown }) {
    const g = new PlaneGeometry(12.4, 10.4); g.rotateX(-Math.PI / 2); const m = new MeshStandardMaterial({ roughness: .34, envMapIntensity: .55 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uEsp: espejo, uTam: tam, uRef: this.refleja }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position; vM=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vP,vM; uniform sampler2D uEsp; uniform vec2 uTam; uniform float uRef;
        vec2 az2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(vec2(p.x*p.y,p.x+p.y*3.1)); }
        float chinas(vec2 p,out float tono){ vec2 i=floor(p),f=fract(p); float d=9.; tono=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)),h=az2(i+o); float q=length(o+h-f)/(.5+h.x*.6); if(q<d){ d=q; tono=h.y; } } return d; }`)
        .replace('#include <map_fragment>', `float dM=length(vM-cameraPosition), to; float q=chinas(vP.xz*26.,to); float ve=smoothstep(.34,.26,q)*(1.-smoothstep(3.,9.,dM)); vec3 base=vec3(.40,.395,.385); base=mix(base,mix(vec3(.16,.155,.15),vec3(.62,.58,.52),to),ve*.75);
          vec2 jl=abs(fract(vP.xz/2.07+.5)-.5)*2.07; float ju=1.-smoothstep(.003,.006+dM*.0012,min(jl.x,jl.y)); base*=1.-.35*ju; base*=1.-.55*smoothstep(1.72,1.30,length(vP.xz)); diffuseColor.rgb=base;`)
        .replace('#include <opaque_fragment>', `{ vec3 V=normalize(vM-cameraPosition); float fr=.05+.62*pow(1.-abs(V.y),3.); vec2 sp=gl_FragCoord.xy/uTam; vec3 rf=vec3(0.); for(int i=0;i<5;i++){ float k=float(i)-2.; rf+=texture2D(uEsp,vec2(sp.x+k*.0022*(az2(sp*900.+k).x-.5),1.-(sp.y+k*.0035))).rgb; } outgoingLight+=rf*.2*fr*uRef; }
          #include <opaque_fragment>`);
    };
    const o = new Mesh(g, m); o.position.y = .012; o.receiveShadow = true; o.frustumCulled = false; this.grupo.add(o); this.suelo = o;
  }
  suelo!: Mesh;

  /** Cinta de correr empotrada en la tarima: así puede correr sin moverse del sitio. */
  private corredor(t: { value: number }) {
    const g = new PlaneGeometry(.78, 2.06); g.rotateX(-Math.PI / 2); const m = new ShaderMaterial({ uniforms: { uZ: this.cinta, t }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 p; uniform float uZ; void main(){ vec2 b=vec2(.39,1.03)-abs(p); float k=min(b.x,b.y); float z=p.y+uZ; float fz=fwidth(z); float r=smoothstep(.5-fz*9.,.5+fz*9.,abs(fract(z*18.)-.5)*2.); vec3 c=mix(vec3(.020),vec3(.040),r*clamp(1.-fz*26.,0.,1.)+.3*(1.-clamp(1.-fz*26.,0.,1.)));
        float ma=step(abs(abs(p.x)-.30),.012)*step(.72,fract(z*2.)); c=mix(c,vec3(.55),ma); c*=1.-.72*exp(-dot(p*vec2(2.4,2.1),p*vec2(2.4,2.1))*3.); c=mix(vec3(.30,.30,.31),c,smoothstep(.010,.016,k)); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    const o = new Mesh(g, m); o.position.y = TARIMA + .0006; o.frustumCulled = false; this.grupo.add(o);
  }

  private vidrio(t: { value: number }) {
    const m = new ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { t }, vertexShader: 'varying vec3 n,w,p; void main(){ p=position; n=normalize((modelMatrix*vec4(normal,0.)).xyz); vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
      fragmentShader: `varying vec3 n,w,p; void main(){ vec3 V=normalize(w-cameraPosition); float c=abs(dot(V,n)); float fr=.035+.55*pow(1.-c,4.); vec3 R=reflect(V,n); vec3 P=w+R*((4.3-.1-w.y-.16)/max(R.y,.02)); float l=R.y>.02?smoothstep(.22,.05,abs(fract(P.x/1.6)-.5)*1.6)*exp(-length(P-w)*.10):0.; vec3 k=vec3(.20,.21,.23)+l*vec3(1.5,1.45,1.35);
        float mot=.012*smoothstep(1.35,1.30,abs(w.y-1.25+.16)); gl_FragColor=vec4(k,fr*(.5+.5*l)+mot);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    for (const [x, z, r, a] of [[-6.2, 0, Math.PI / 2, 10.3], [6.2, 0, -Math.PI / 2, 10.3], [0, -5.2, 0, 12.3]] as const) { const o = new Mesh(new PlaneGeometry(a, 4.2), m); o.position.set(x, 2.12, z); o.rotation.y = r; o.renderOrder = 4; o.frustumCulled = false; this.grupo.add(o); }
  }

  /** Nombre del modelo en el canto de la cubierta, por los cuatro lados. */
  private rotulo() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.font = '700 104px "Hubot Sans Variable"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Optimus Gen 3', 512, 70);
    const t = new CanvasTexture(c); t.anisotropy = 8; const m = new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }); m.color.setRGB(1.5, 1.45, 1.38);
    for (const [px, pz, r] of [[0, 5.96, 0], [0, -5.96, Math.PI], [-6.96, 0, -Math.PI / 2], [6.96, 0, Math.PI / 2]] as const) { const o = new Mesh(new PlaneGeometry(2.3, .2875), m); o.position.set(px, 4.475, pz); o.rotation.y = r; this.grupo.add(o); }
  }

  private publico() {
    this.gente.forEach((p, k) => { const [az, r, mira, dura] = SITIOS[k]!, a = az * RAD; p.raiz.position.set(Math.sin(a) * r, .012, Math.cos(a) * r); p.raiz.rotation.y = a + Math.PI + mira * RAD; p.empieza(k * 1.7, 8.5 / dura); this.grupo.add(p.raiz); });
  }

  /** Los teléfonos siguen a las manos y su pantalla enseña lo que la cámara ve en ese momento. */
  private telefonos(g: BufferGeometry, mat: ReturnType<typeof pintura>, tri: Vector3, giro: number) {
    const n = SITIOS.length; this.tel = new InstancedMesh(g, mat, n); this.pan = new InstancedMesh(new PlaneGeometry(.0675, .1456), new ShaderMaterial({ uniforms: { a: { value: this.vista.texture } }, vertexShader: 'attribute float gira; varying vec2 u; varying float g; void main(){ u=uv; g=gira; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
      // La aplicación de cámara: imagen, botón de disparo y zoom. Con el teléfono apaisado, la imagen gira.
      fragmentShader: `varying vec2 u; varying float g; uniform sampler2D a; void main(){ vec2 m=vec2(.0675,.1456), q=(u-.5)*m; float e=.0095; vec2 d=abs(q)-(m*.5-e); float fu=length(max(d,0.))-e; if(fu>0.) discard; vec3 c=vec3(.004);
        float y=u.y; if(y>.17&&y<.90){ vec2 v=vec2(u.x,(y-.17)/.73); if(g>.5){ v=vec2(v.y,1.-v.x); v=(v-.5)*vec2(1.,.42)+vec2(.5,.56); } c=texture2D(a,v).rgb*1.25; }
        vec2 b=(q-vec2(0.,-.0565)); float r=length(b); c=mix(c,vec3(.95),smoothstep(.0052,.0047,r)+smoothstep(.0067,.0063,r)*smoothstep(.0057,.0061,r)); vec2 z=q-vec2(0.,-.0405); c=mix(c,vec3(.9,.75,.2),smoothstep(.0024,.0020,length(z))); vec2 is=abs(q-vec2(0.,.0665))-vec2(.0068,.0006); c*=smoothstep(.0016,.0020,length(max(is,0.))); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }), n);
    this.pan.geometry.setAttribute('gira', new InstancedBufferAttribute(new Float32Array(SITIOS.map((_, k) => (k === 1 ? 1 : 0))), 1));
    for (const o of [this.tel, this.pan]) { o.frustumCulled = false; this.grupo.add(o); }
    const k = 4; this.m.makeRotationY(giro).setPosition(tri.x, 1.56, tri.z); this.tel.setMatrixAt(k, this.m); this.pan.setMatrixAt(k, this.m.multiply(this.m2.makeTranslation(0, 0, .0045))); this.ponTelefonos();
    const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3)); b.setAttribute('b', new BufferAttribute(this.destello, 1));
    this.chispas = new Points(b, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { alto: { value: 800 } }, vertexShader: 'attribute float b; uniform float alto; varying float k; void main(){ k=b; vec4 q=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; gl_PointSize=b>.01?.34*alto*projectionMatrix[1][1]/-q.z:0.; }', fragmentShader: 'varying float k; void main(){ vec2 p=gl_PointCoord*2.-1.; float d=length(p); float a=pow(max(0.,1.-d),4.)+smoothstep(.10,.03,d)*1.6+.35*pow(max(0.,1.-abs(p.x)),3.)*smoothstep(.05,0.,abs(p.y)); gl_FragColor=vec4(vec3(1.,.97,.92)*a*k,1.);\n#include <colorspace_fragment>\n}' }));
    this.chispas.frustumCulled = false; this.chispas.renderOrder = 6; this.grupo.add(this.chispas);
  }
  private ponTelefonos() {
    this.grupo.updateWorldMatrix(true, false); this.m3.copy(this.grupo.matrixWorld).invert();
    this.gente.forEach((p, k) => {
      if (!p.telefono) return; if (!p.raiz.visible) { this.m.makeScale(0, 0, 0); this.tel.setMatrixAt(k, this.m); this.pan.setMatrixAt(k, this.m); return; }
      p.telefono.updateWorldMatrix(true, false); this.m.copy(this.m3).multiply(p.telefono.matrixWorld).multiply(EJES); this.tel.setMatrixAt(k, this.m);
      if (this.chispas) { this.v.set(-.0045, .064, -.010).applyMatrix4(this.m); (this.chispas.geometry.attributes['position'] as BufferAttribute).setXYZ(k, this.v.x, this.v.y, this.v.z); }
      this.pan.setMatrixAt(k, this.m.multiply(this.m2.makeTranslation(0, 0, .0045)));
    });
    this.tel.instanceMatrix.needsUpdate = this.pan.instanceMatrix.needsUpdate = true; if (this.chispas) this.chispas.geometry.attributes['position']!.needsUpdate = true;
  }

  private sombras() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, q = x.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,.62)'); q.addColorStop(.45, 'rgba(0,0,0,.30)'); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64);
    const g = new PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const o = new InstancedMesh(g, new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), SITIOS.length);
    SITIOS.forEach(([az, r], i) => o.setMatrixAt(i, this.m.makeScale(1.05, 1, 1.05).setPosition(Math.sin(az * RAD) * r, .016, Math.cos(az * RAD) * r))); o.frustumCulled = false; o.renderOrder = 1; this.grupo.add(o);
  }

  /** `dt` 0 deja todo quieto: así se ve con movimiento reducido. */
  mover(dt: number, alto: number, cam?: Vector3, hay = true) {
    // Nadie tapa al robot: se aparta quien quede pegado a la cámara o en la línea de visión.
    const d = cam ? Math.hypot(cam.x, cam.z) : 0; SITIOS.forEach(([az, r], k) => { const a = az * RAD, x = Math.sin(a) * r, z = Math.cos(a) * r; let ve = hay; if (ve && cam && d > .1) { const s = (x * cam.x + z * cam.z) / d, l = Math.abs(x * cam.z - z * cam.x) / d; ve = Math.hypot(x - cam.x, z - cam.z) > 1.9 && !(s > .6 && s < d && l < .62); } this.gente[k]!.raiz.visible = ve; this.gente[k]!.nivel(this.cerca[k] = !!cam && Math.hypot(x - cam.x, z - cam.z) < 2.5); });
    for (const p of this.gente) if (p.raiz.visible) p.mover(dt); this.ponTelefonos(); (this.chispas.material as ShaderMaterial).uniforms['alto']!.value = alto;
    for (let k = 0; k < this.destello.length; k++) this.destello[k]! *= Math.exp(-dt * 11);
    if (dt && (this.prox -= dt) < 0) { const k = [0, 1, 3, 5, 0, 7, 1][Math.floor(Math.random() * 7)]!; this.destello[k] = 1; this.prox = 1.3 + Math.random() * 2.6; } this.chispas.geometry.attributes['b']!.needsUpdate = true;
  }

  /** Mientras se dibuja el reflejo o la foto de un teléfono, todos van en versión ligera. */
  ligera(si: boolean) { this.gente.forEach((p, k) => p.nivel(!si && !!this.cerca[k])); }

  /** Trae la ropa y la piel en alta resolución, de una persona en una para no frenar la página. */
  async afinar(r: WebGLRenderer) { for (const k of [0, 1, 5, 3, 2, 6, 7, 4]) { await this.gente[k]!.afinar(r); await new Promise((f) => setTimeout(f, 120)); } }

  /** Fotografía la escena desde un teléfono, unas siete veces por segundo. */
  retratar(r: WebGLRenderer, s: Scene, cada = 9) {
    if (this.cuadro++ % cada) return; const c = this.ojo, a = 62 * RAD; c.position.set(Math.sin(a) * 2.5, 1.45, Math.cos(a) * 2.5); c.lookAt(0, .98, 0); c.updateMatrixWorld();
    const antes = r.getRenderTarget(), ref = this.refleja.value; this.refleja.value = 0; this.pan.visible = this.tel.visible = false; r.setRenderTarget(this.vista); r.clear(); r.render(s, c); r.setRenderTarget(antes); this.pan.visible = this.tel.visible = true; this.refleja.value = ref;
  }
}
