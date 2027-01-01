import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, DataArrayTexture, DynamicDrawUsage, Float32BufferAttribute, Group, ImageLoader, InstancedMesh, LinearFilter, LinearMipmapLinearFilter,
  Matrix4, Light, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, type PMREMGenerator, Points, Quaternion, RepeatWrapping, Scene, ShaderMaterial, ShapeUtils, SphereGeometry, SRGBColorSpace, Texture, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, HalfFloatType,
} from 'three';
import { abrirGLB, pintura } from './material.ts';
import { Vida } from './vida.ts';
import { Sala, TARIMA } from './sala.ts';

interface Casa { p: number[]; b: number; h: number; a: number; n?: string }
const azar = (n: number) => { const s = Math.sin(n * 91.7 + 17.3) * 43758.5453; return s - Math.floor(s); };
/** Calles transversales: posición y media anchura reales, de la 42 a la 49. */
const CALLES: [number, number][] = [[-228, 9], [-143, 5], [-63, 5], [16.6, 5], [96, 5], [176, 5], [254, 5], [333, 5]];
/** Módulos de las fachadas horneadas: ancho y alto en metros, columnas y plantas. Coinciden con TIPOS en blender/fachadas.py. */
const FACHADAS: [number, number, number, number][] = [[2.5, 3.3, 4, 4], [2.5, 3.3, 4, 4], [2.1, 3.6, 6, 4], [4.6, 3.8, 3, 4], [1.5, 3.9, 8, 4], [1.5, 3.9, 10, 4], [2.4, 3.6, 6, 4], [1.7, 3.5, 9, 4]];
const COMUN = /* glsl */`
  float az(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float ruido(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(az(i),az(i+vec2(1,0)),f.x),mix(az(i+vec2(0,1)),az(i+vec2(1,1)),f.x),f.y); }
  /** Hora azul: naranja apagado en el horizonte, azul profundo arriba. */
  vec3 cielo(vec3 d){ float h=max(d.y,0.); vec3 c=mix(vec3(.47,.29,.23),vec3(.20,.22,.36),smoothstep(0.,.16,h)); c=mix(c,vec3(.060,.095,.215),smoothstep(.10,.48,h)); return mix(c,vec3(.022,.042,.115),smoothstep(.42,1.,h)); }
  vec3 bruma(vec3 c,float d,float y){ float f=1.-exp(-max(0.,d-20.)*.0021*(1.1-.6*smoothstep(0.,140.,y))); return mix(c,mix(vec3(.23,.185,.20),vec3(.12,.145,.24),smoothstep(0.,110.,y)),clamp(f,0.,1.)); }
  /** Resplandor de las pantallas sobre las paredes. */
  vec3 resplandor(vec3 p,float t){ float k=exp(-p.y*.030)*exp(-abs(p.x)*.010); float m=ruido(vec2(p.z*.045+3.,sign(p.x)*4.+t*.10)),q=ruido(vec2(p.z*.06+40.,sign(p.x)*9.-t*.08)); return k*(vec3(.36,.32,.29)+vec3(.30,.10,.08)*smoothstep(.50,.85,m)+vec3(.06,.14,.30)*smoothstep(.52,.85,q)+vec3(.20,.13,.05)*smoothstep(.5,.2,m)); }
`;

/** Nombres de negocio inventados para los rótulos de la calle. */
function rotulos(): CanvasTexture {
  const c = document.createElement('canvas'), N = ['Seventh Ave Deli', 'Pizza by the slice', 'Broadway Books', 'Café 24 hours', 'Midtown Phones', 'Hotel Marlowe', 'Lights & Lamps', 'Souvenirs', 'Empire Diner Bar', 'The Sneaker Shop', 'Pharmacy', 'Matinee Tickets', 'Nine Lives Records', 'Bagels']; c.width = 1024; c.height = 14 * 220;
  const x = c.getContext('2d')!; x.fillStyle = '#000'; x.fillRect(0, 0, 1024, c.height); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  N.forEach((t, i) => { const f = ['800 {}px "Hubot Sans Variable"', 'italic 700 {}px Georgia', '600 {}px "Mona Sans Variable"'][i % 3]!; x.font = f.replace('{}', '100'); const w = x.measureText(t).width; x.font = f.replace('{}', String(Math.min(138, 100 * 930 / w))); x.fillText(t, 512, i * 220 + 116); });
  const t = new CanvasTexture(c); t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 8; return t;
}

/** Separa la tira de fachadas en capas, para que cada una se repita sin contaminar a la vecina. */
async function fachadas(url: string, lado: number): Promise<DataArrayTexture> {
  const im = await new ImageLoader().loadAsync(url), c = document.createElement('canvas'), n = Math.round(im.height / im.width); c.width = lado; c.height = lado; const x = c.getContext('2d', { willReadFrequently: true })!, d = new Uint8Array(lado * lado * 4 * n);
  for (let i = 0; i < n; i++) { x.setTransform(1, 0, 0, -1, 0, lado); x.drawImage(im, 0, i * im.width, im.width, im.width, 0, 0, lado, lado); d.set(x.getImageData(0, 0, lado, lado).data, i * lado * lado * 4); }
  const t = new DataArrayTexture(d, lado, lado, n); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

export class Ciudad {
  readonly grupo = new Group(); readonly t = { value: 0 }; entorno: Texture | null = null;
  private atlas = new WebGLRenderTarget(2048, 2048, { generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  private espejo = new WebGLRenderTarget(512, 512, { type: HalfFloatType }); private espejoCam = new PerspectiveCamera(); private suelo!: Mesh; private uEspejo = { value: this.espejo.texture }; readonly pies = { value: [new Vector3(), new Vector3()] }; private uTam = { value: new Vector2(1, 1) };
  private brillos!: Points; private nBrillos = 0;
  readonly carril = 4.2; readonly sala: Sala; private mate!: ReturnType<typeof pintura>; private enSala = false; entornoSala: Texture | null = null;
  caja!: Mesh;
  private m = new Matrix4(); private q = new Quaternion(); private v = new Vector3(); private s = new Vector3(1, 1, 1);

  static async cargar(base: string): Promise<Ciudad> {
    const [d, piezas, vida, fachada, tiendas, sala] = await Promise.all([fetch(`${base}modelo/times-square.json`).then((r) => r.json() as Promise<{ edificios: Casa[] }>), abrirGLB(`${base}modelo/calle.glb`, base), Vida.cargar(base), fachadas(`${base}modelo/fachadas.webp`, innerWidth < 820 ? 512 : 1024), fachadas(`${base}modelo/tiendas.webp`, 512), Sala.cargar(base)]);
    return new Ciudad(d.edificios, piezas, vida, fachada, tiendas, sala);
  }

  private constructor(casas: Casa[], g: Map<string, BufferGeometry>, private vida: Vida, private fachada: DataArrayTexture, private tiendas: DataArrayTexture, sala: Awaited<ReturnType<typeof Sala.cargar>>) {
    this.cielo(); this.edificios(casas); this.pantallas(casas); this.pavimento(); this.mobiliario(casas, g); this.grupo.add(vida.grupo); this.vapor();
    this.sala = sala(this.mate, this.t, this.uEspejo, this.uTam); this.grupo.add(this.sala.grupo);
    this.grupo.visible = false;
  }

  private cielo() {
    const m = new ShaderMaterial({ side: BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; ${COMUN} void main(){ vec3 e=normalize(d); vec3 c=cielo(e); float h=max(e.y,0.); vec2 q=e.xz/(h+.22); float n=ruido(q*1.3)*.55+ruido(q*3.1+4.)*.28+ruido(q*7.)*.17; float nu=smoothstep(.50,.82,n)*smoothstep(.02,.14,h); c=mix(c,mix(vec3(.50,.30,.27),vec3(.15,.17,.27),smoothstep(.05,.5,h)),nu*.55); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` });
    const s = new Mesh(new SphereGeometry(560, 24, 16), m); s.renderOrder = 4; s.frustumCulled = false; this.grupo.add(s);
  }

  private edificios(casas: Casa[]) {
    const P: number[] = [], N: number[] = [], U: number[] = [], D: number[] = [], M: number[] = [], I: number[] = [];
    type V3 = [number, number, number];
    /** Cuadrilátero a-b abajo, c-d arriba. tipo ≥ 0: fachada; -1 piedra; -2 azotea; -3 metal. */
    const cara = (a: V3, b: V3, c: V3, d: V3, s: number, tipo: number, uv: number[], met: number[], h: number, b0: number) => {
      const o = P.length / 3; let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); const l = -Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      [a, b, c, d].forEach((p, i) => { P.push(...p); N.push(nx, ny, nz); U.push(uv[i * 2]!, uv[i * 2 + 1]!); M.push(met[i]!, met[4]!); D.push(s, tipo, h, b0); }); I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    };
    /** Mueve el contorno hacia fuera (o hacia dentro) con las esquinas a inglete. */
    const mueve = (q: Vector2[], r: number) => q.map((p, i) => { const n = q.length, a = q[(i + n - 1) % n]!, b = q[(i + 1) % n]!, l1 = a.distanceTo(p) || 1, l2 = p.distanceTo(b) || 1, x1 = -(p.y - a.y) / l1, z1 = (p.x - a.x) / l1, x2 = -(b.y - p.y) / l2, z2 = (b.x - p.x) / l2, k = r / Math.max(.35, 1 + x1 * x2 + z1 * z2); return new Vector2(p.x + (x1 + x2) * k, p.y + (z1 + z2) * k); });
    const area = (q: Vector2[]) => Math.abs(ShapeUtils.area(q));
    /** Moldura: une contornos sucesivos, cada uno con su vuelo y su altura. */
    const moldura = (q: Vector2[], perfil: [number, number][], s: number, tipo: number, h: number) => { const A = perfil.map(([r]) => mueve(q, r)); for (let k = 0; k < perfil.length - 1; k++) for (let i = 0; i < q.length; i++) { const j = (i + 1) % q.length, a = A[k]!, b = A[k + 1]!, y0 = perfil[k]![1], y1 = perfil[k + 1]![1]; cara([a[i]!.x, y0, a[i]!.y], [a[j]!.x, y0, a[j]!.y], [b[i]!.x, y1, b[i]!.y], [b[j]!.x, y1, b[j]!.y], s, tipo, [0, y0, 1, y0, 0, y1, 1, y1], [0, q[i]!.distanceTo(q[j]!), 0, q[i]!.distanceTo(q[j]!), 1], h, 0); } };
    const tapa = (q: Vector2[], y: number, s: number) => { const o = P.length / 3; for (const p of q) { P.push(p.x, y, p.y); N.push(0, 1, 0); U.push(p.x, p.y); M.push(0, 1); D.push(s, -2, y, 0); } for (const f of ShapeUtils.triangulateShape(q, [])) I.push(o + f[0]!, o + f[1]!, o + f[2]!); };
    casas.forEach((c, k) => {
      const n = c.p.length / 2, q0 = Array.from({ length: n }, (_, i) => new Vector2(-c.p[i * 2]!, c.p[i * 2 + 1]!)), s = azar(k), viejo = c.a < 1946, lado = Math.min(...q0.map((p, i) => p.distanceTo(q0[(i + 1) % n]!)));
      const tipo = viejo ? (c.h < 27 ? (s < .5 ? 0 : 1) : s < .55 ? 2 : 3) : c.a < 1965 ? (s < .5 ? 7 : 2) : c.a < 1986 ? (s < .7 ? 6 : 7) : s < .5 ? 4 : 5, [w, al] = FACHADAS[tipo]!;
      // Las torres de entreguerras suben en escalones, como mandaba la ordenanza de 1916.
      const pisos: [Vector2[], number, number][] = []; if (c.a < 1965 && c.h > 52 && c.b < 1 && area(q0) > 420) { const a = mueve(q0, -2.4), b = mueve(q0, -5.4); if (area(a) > area(q0) * .55 && lado > 5) { const h1 = c.h * (.52 + s * .12), h2 = c.h * .82, bien = area(b) > area(q0) * .32; pisos.push([q0, 0, h1], [a, h1, bien ? h2 : c.h]); if (bien) pisos.push([b, h2, c.h]); } } if (!pisos.length) pisos.push([q0, c.b, c.h]);
      pisos.forEach(([q, y0, y1], e) => {
        const base = y0 < 1 ? 5.4 : y0, filas = Math.max(1, Math.round((y1 - base) / al));
        for (let i = 0; i < q.length; i++) { const a = q[i]!, b = q[(i + 1) % q.length]!, l = a.distanceTo(b); if (l < .05) continue; const col = Math.max(1, Math.round(l / w)), u0 = Math.floor(azar(k * 7 + i) * 8) * 2, v = (y: number) => (y - base) / (y1 - base) * filas; cara([a.x, y0, a.y], [b.x, y0, b.y], [a.x, y1, a.y], [b.x, y1, b.y], s, tipo, [u0, v(y0), u0 + col, v(y0), u0, v(y1), u0 + col, v(y1)], [0, l, 0, l, l], y1, y0); }
        const ult = e === pisos.length - 1;
        if (y0 < 1 && lado > 1.5) moldura(q, [[.02, 5.02], [.26, 5.10], [.26, 5.34], [.02, 5.46]], s, tipo > 3 ? -3 : -1, c.h);
        if (c.a < 1965 && lado > 2.5) { moldura(q, ult ? [[.02, y1 - 1.3], [.22, y1 - 1.2], [.22, y1 - .8], [.72, y1 - .35], [.80, y1 + .15], [.02, y1 + .2]] : [[.02, y1 - .5], [.30, y1 - .35], [.30, y1 + .05], [.02, y1 + .1]], s, -1, c.h); if (y1 - y0 > 24) moldura(q, [[.02, base + al * 2 - .16], [.20, base + al * 2 - .08], [.20, base + al * 2 + .12], [.02, base + al * 2 + .2]], s, -1, c.h); }
        if (lado > 2.5) moldura(q, [[.02, y1], [.02, y1 + 1.05], [-.28, y1 + 1.05], [-.28, y1]], s, tipo > 3 ? -3 : -1, c.h); tapa(q, y1, s);
        // Casetas, conductos y máquinas de la azotea
        if (ult && area(q) > 90) { let cx = 0, cz = 0; for (const p of q) { cx += p.x / q.length; cz += p.y / q.length; } const R = Math.sqrt(area(q)); for (let m = 0; m < 3; m++) { const a = azar(k * 3 + m) * 6.28, x = cx + Math.cos(a) * R * .17, z = cz + Math.sin(a) * R * .17, g = (m ? .07 : .15) * R * (.8 + azar(k + m * 9) * .5), t = (m ? 1.6 : 3.6) + azar(k * 5 + m) * 1.8; const r = [new Vector2(x - g, z - g), new Vector2(x - g, z + g), new Vector2(x + g, z + g), new Vector2(x + g, z - g)]; if (ShapeUtils.area(r) * ShapeUtils.area(q) < 0) r.reverse(); moldura(r, [[0, y1], [0, y1 + t]], s, m ? -3 : -1, c.h); tapa(r, y1 + t, s); } }
      });
    });
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('normal', new Float32BufferAttribute(N, 3)); g.setAttribute('uv', new Float32BufferAttribute(U, 2)); g.setAttribute('met', new Float32BufferAttribute(M, 2)); g.setAttribute('dat', new Float32BufferAttribute(D, 4)); g.setIndex(I);
    const m = new ShaderMaterial({ side: 2, uniforms: { t: this.t, uFach: { value: this.fachada }, uTienda: { value: this.tiendas }, uRotulo: { value: rotulos() } }, vertexShader: 'attribute vec4 dat; attribute vec2 met; varying vec4 vd; varying vec2 vu,vm; varying vec3 vn,vp,vw; void main(){ vd=dat; vu=uv; vm=met; vn=normal; vp=position; vec4 w=modelMatrix*vec4(position,1.); vw=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */`varying vec4 vd; varying vec2 vu,vm; varying vec3 vn,vp,vw; uniform float t; uniform highp sampler2DArray uFach,uTienda; uniform sampler2D uRotulo; ${COMUN}
      vec4 modulo(float k){ ${FACHADAS.map(([w, h, a, b], i) => `if(k<${i}.5) return vec4(${w.toFixed(2)},${h.toFixed(2)},${a}.,${b}.);`).join(' ')} return vec4(3.,3.5,4.,4.); }
      vec3 reflejo(vec3 R,float s){ vec3 c=cielo(R); float p=step(.66,ruido(vec2(atan(R.x,R.z)*9.,vp.y*.06+R.y*7.)+s*9.))*smoothstep(.35,.0,abs(R.y)); return c+p*exp(-vp.y*.02)*mix(vec3(.9,.25,.22),vec3(.25,.45,.95),ruido(vec2(vp.y*.05,s*50.+t*.15)))*.45; }
      void main(){
        float s=vd.x, k=vd.y; vec3 col; vec3 V=vw-cameraPosition; float dist=length(V); V/=dist; vec3 n=vn; if(dot(n,V)>0.&&k<-.5) n=-n;
        // Luz del anochecer: cielo azul desde arriba, último sol rasante en lo alto y brillo de las pantallas abajo.
        vec3 luz=vec3(.215,.265,.40)*(.62+.38*n.y)*mix(.62,1.,smoothstep(0.,40.,vp.y))+vec3(.62,.34,.19)*max(0.,dot(n,normalize(vec3(-.80,.16,.55))))*smoothstep(14.,90.,vp.y)*.62+resplandor(vp,t)*.55;
        if(k<-2.5) col=vec3(.17,.18,.19)*(.85+.3*ruido(vp.xz*.7+vp.y))*luz;
        else if(k<-1.5) col=vec3(.13,.13,.14)*(.6+.6*ruido(vp.xz*.35))*luz*1.3;
        else if(k<-.5){ vec3 pie=s<.4?vec3(.46,.41,.34):s<.7?vec3(.40,.31,.24):vec3(.50,.47,.42); float so=.82+.18*ruido(vec2(vm.x*.6,vp.y*.9)+s*30.); col=pie*so*luz; }
        else {
          vec4 mo=modulo(k); vec3 T=vec3(n.z,0.,-n.x);
          if(vd.w<1.&&vp.y<5.3){
            float pz=vm.x/4.6, pf=fract(pz), pi=az(vec2(floor(pz),s*77.)), y=vp.y; float fx=fwidth(pz); float vt=smoothstep(.05-fx,.05+fx,pf)*smoothstep(.95+fx,.95-fx,pf)*step(.5,y)*step(y,3.7); vec3 tc=mix(vec3(1.,.84,.62),pi>.7?vec3(.78,.90,1.):vec3(1.,.95,.88),pi); float ey=y-.5;
            // Local real detrás del cristal: se desplaza con la mirada, como si tuviera fondo.
            vec3 rs=vec3(dot(V,T),V.y,max(-dot(V,n),.12)); vec2 pq=vec2((pf-.5)*4.6,ey-1.5)+rs.xy/rs.z*1.7; vec2 tu=pq/vec2(7.4,4.4)+.5; tu=1.-abs(1.-mod(tu,2.)); float gx=max(fwidth(pq.x)/7.4,fwidth(pq.y)/4.4);
            vec3 local=textureGrad(uTienda,vec3(tu,floor(az(vec2(floor(pz)*3.1,s*29.))*15.99)),vec2(min(gx,.2),0.),vec2(0.,min(gx,.2))).rgb; local=pow(local,vec3(1.35))*1.35*mix(vec3(1.),tc,.4); vec3 R=reflect(V,n); float fr=.05+.5*pow(1.-max(-dot(V,n),0.),4.);
            vec3 pil=mix(vec3(.30,.28,.26),vec3(.075,.078,.085),step(.45,s))*(.85+.3*ruido(vm.xy*vec2(2.,0.)+y*2.)); col=mix(pil*luz,local*(pi>.10?.80:.06)+reflejo(R,s)*fr*.55,vt);
            float ma=step(abs(pf-.5),.012)+step(abs(y-3.05),.045)+step(abs(pf-.055),.008)+step(abs(pf-.945),.008); col=mix(col,vec3(.05)*luz*2.,min(1.,ma)*step(.5,y)*step(y,3.7)*step(.05,pf)*step(pf,.95));
            float rot=step(3.90,y)*step(y,4.85)*step(.06,pf)*step(pf,.94); vec3 rc=pi<.33?vec3(.52,.055,.05):pi<.66?vec3(.05,.17,.34):vec3(.05,.19,.13); vec2 ru=vec2((pf-.08)/.84,1.-(floor(az(vec2(floor(pz)*7.3,s*13.))*13.99)+1.-(y-3.90)/.95)/14.); float gr2=max(fwidth(vm.x)/4.6,fwidth(y)/12.6); float le=textureGrad(uRotulo,ru,vec2(gr2,0.),vec2(0.,gr2)).r; col=mix(col,mix(rc*(luz*1.1+.10),vec3(1.15,1.06,.92),le),rot);
          } else {
            vec2 c=vu, id=floor(c), f=fract(c); vec4 ft=texture(uFach,vec3(c/mo.zw,k)); float lejos=clamp(max(fwidth(c).x,fwidth(c).y)*1.6-.3,0.,1.), vi=1.-ft.a;
            vec3 tinte=k<.5?vec3(1.05,.92,.88):k<1.5?vec3(1.05,.93,.90):k<3.5?vec3(1.34,1.22,1.16):k<5.5?vec3(1.1):k<6.5?vec3(1.25,1.18,1.10):vec3(1.05,.98,.95);
            vec3 muro=pow(ft.rgb,vec3(.92))*tinte*luz*1.25*(.80+.40*ruido(c*vec2(.35,.20)+s*40.))*(.86+.14*smoothstep(0.,10.,vd.z-vp.y));
            // Habitación detrás de cada ventana: caja con techo, fondo y paredes; unas encendidas y otras no.
            float r=az(id+s*97.), r2=fract(r*53.7), lit=step(1.-(k>3.5&&k<6.5?.46:.38),r); vec2 tam=mo.xy; vec3 rs=vec3(dot(V,T),V.y,max(-dot(V,n),.05)); vec3 p0=vec3((f-.5)*tam,0.), q=vec3((sign(rs.x)*tam.x*.5-p0.x)/(abs(rs.x)<1e-4?1e-4:rs.x),(sign(rs.y)*tam.y*.5-p0.y)/(abs(rs.y)<1e-4?1e-4:rs.y),4.2/rs.z); float tt=min(q.x,min(q.y,q.z)); vec3 h=p0+rs*tt;
            float fondo=step(q.z,min(q.x,q.y)), techo=step(q.y,min(q.x,q.z))*step(0.,rs.y); vec3 cal=r2<.55?vec3(1.,.76,.47):r2<.82?vec3(1.,.90,.74):vec3(.80,.91,1.); float mueble=fondo*step(h.y,-.30*tam.y+.9*az(vec2(floor(h.x*2.2),r*91.)));
            float lum=(.24+.16*fondo)*exp(-h.z*.10)+techo*(.22+1.3*step(abs(h.x),.5)*step(abs(h.z-2.),.9)); lum*=1.-.72*mueble; float cort=step(1.-r2*.62,f.y); lum=mix(lum,.44,cort); lum=mix(lum,.34,lejos); vec3 sala=cal*lum*(.65+.7*fract(r*7.3));
            vec3 R=reflect(V,n); float fr=.07+.62*pow(1.-max(-dot(V,n),0.),4.); vec3 apag=vec3(.010,.013,.020)+mix(0.,.10,cort)*luz; vec3 vid=mix(apag,sala,mix(lit,.42,lejos))+reflejo(R,s)*fr*(k>3.5&&k<5.5?1.25:.85);
            col=mix(muro,vid,vi);
          }
        }
        gl_FragColor=vec4(bruma(col,dist,vp.y),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    const e = new Mesh(g, m); e.frustumCulled = false; e.renderOrder = 3; this.grupo.add(e);
  }

  /** Pantallas sobre los muros que dan a la plaza, con más densidad cerca del cruce, como en la calle real. */
  private pantallas(casas: Casa[]) {
    const P: number[] = [], U: number[] = [], D: number[] = [], I: number[] = []; let id = 0;
    const pon = (ax: number, az_: number, dx: number, dz: number, nx: number, nz: number, u0: number, w: number, y0: number, h: number, f = .7) => {
      const s = id++, punto = (u: number, v: number, g: number) => [ax + dx * (u0 + u * w) + nx * g, y0 + v * h, az_ + dz * (u0 + u * w) + nz * g];
      const pl = (e: number[][], lado: number) => { const o = P.length / 3; e.forEach(([u, v, g]) => { P.push(...punto(u!, v!, g!)); U.push(u!, v!); D.push(s, w * lado, h); }); I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); };
      pl([[0, 0, f], [0, 1, f], [1, 0, f], [1, 1, f]], 1); pl([[0, 0, 0], [0, 1, 0], [0, 0, f], [0, 1, f]], -1); pl([[1, 0, 0], [1, 1, 0], [1, 0, f], [1, 1, f]], -1); pl([[0, 0, 0], [0, 0, f], [1, 0, 0], [1, 0, f]], -1); pl([[0, 1, 0], [0, 1, f], [1, 1, 0], [1, 1, f]], -1);
    };
    for (const [k, c] of casas.entries()) {
      const n = c.p.length / 2; if (c.b > 3 || c.h < 14) continue;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, ax = -c.p[i * 2]!, az_ = c.p[i * 2 + 1]!, bx = -c.p[j * 2]!, bz = c.p[j * 2 + 1]!, l = Math.hypot(bx - ax, bz - az_), dx = (bx - ax) / l, dz = (bz - az_) / l, nx = -dz, nz = dx, mx = (ax + bx) / 2, mz = (az_ + bz) / 2;
        const una = c.n === 'One Times Square' || c.n === 'Times Square Tower';
        if (una && nz > .8 && l > 5) { let y = 6; for (const h of [9, 13, 8, 17, 11, 9]) { if (y + h > c.h - 1) break; pon(ax, az_, dx, dz, nx, nz, .4, l - .8, y, h); y += h + .5; } continue; }
        if (l < 7 || Math.abs(mx) > 62 || mz < -240 || mz > 262) continue;
        // ¿Mira hacia la plaza?
        if (nx * -Math.sign(mx) < .45 && !(Math.abs(mx) < 48 && Math.abs(nz) > .8 && Math.abs(mz) > 120)) continue;
        const tapa = casas.some((q, kk) => { if (kk === k || q.b > 6 || q.h < 10) return false; const x = -(mx + nx * 5), z = mz + nz * 5; let d = false; const m = q.p.length / 2; for (let a = 0, b = m - 1; a < m; b = a++) { const X = q.p[a * 2]!, Z = q.p[a * 2 + 1]!, x2 = q.p[b * 2]!, z2 = q.p[b * 2 + 1]!; if ((Z > z) !== (z2 > z) && x < (x2 - X) * (z - Z) / (z2 - Z) + X) d = !d; } return d; }); if (tapa) continue;
        let u = .6; const tope = Math.min(c.h - 1, 46);
        while (u < l - 5) { const r = azar(k * 31 + i * 7 + u), w = Math.min(l - u - .6, 6 + r * 10); if (w < 4) break; let y = 6 + azar(u + k) * 1.5; while (y < tope - 4) { const r2 = azar(y * 3.1 + u * 1.7 + k), h = Math.min(tope - y, 5 + r2 * 10); if (h < 3.4) break; if (azar(y + u * 9 + k * 3) < (y > 24 ? .30 : .66)) pon(ax, az_, dx, dz, nx, nz, u, w, y, h, .5 + r2 * .8); y += h + 1.1; } u += w + 1.3; }
      }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('uv', new Float32BufferAttribute(U, 2)); g.setAttribute('dat', new Float32BufferAttribute(D, 3)); g.setIndex(I);
    const m = new ShaderMaterial({ side: 2, uniforms: { t: this.t, a: { value: this.atlas.texture } }, vertexShader: 'attribute vec3 dat; varying vec3 vd; varying vec2 vu; varying vec3 vw,vp; void main(){ vd=dat; vu=uv; vp=position; vec4 w=modelMatrix*vec4(position,1.); vw=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */`varying vec3 vd; varying vec2 vu; varying vec3 vw,vp; uniform float t; uniform sampler2D a; ${COMUN}
      // La imagen entra entera una sola vez; el resto del panel sigue con su color de fondo.
      vec3 cartel(float n,vec2 uv,float asp){ vec2 p=asp>1.?vec2((uv.x-.5)*asp+.5,uv.y):vec2(uv.x,uv.y/asp); vec2 o=vec2(mod(n,4.),floor(n/4.)), dd=(asp>1.?vec2(uv.x*asp,uv.y):vec2(uv.x,uv.y/asp))*.25; return textureGrad(a,(o+clamp(p,.012,.988))*.25,dFdx(dd),dFdy(dd)).rgb; }
      void main(){
        float d=length(vw-cameraPosition); if(vd.y<0.){ gl_FragColor=vec4(bruma(vec3(.030,.033,.042),d,vp.y),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return; } float asp=vd.y/vd.z; vec2 uv=vu, led=vd.yz/.055; float cerca=1.-smoothstep(.15,.6,max(fwidth(uv.x*led.x),fwidth(uv.y*led.y)));
        vec2 uq=mix(uv,(floor(uv*led)+.5)/led,cerca);
        float ritmo=5.+3.*az(vec2(vd.x,3.)), e=t/ritmo+az(vec2(vd.x,9.))*20., n=floor(e), f=fract(e); float A=floor(az(vec2(vd.x,mod(n,40.)))*15.99), B=floor(az(vec2(vd.x,mod(n+1.,40.)))*15.99);
        float pasa=smoothstep(.90,1.,f); float dir=az(vec2(vd.x,n+5.)); float borde=dir<.5?uq.x:uq.y; vec3 c=borde<pasa?cartel(B,uq,asp):cartel(A,uq,asp);
        c=pow(c,vec3(1.1))*1.35; c+=vec3(1.)*smoothstep(.03,.0,abs(borde-pasa))*step(.001,pasa)*.8;
        vec2 pl=abs(fract(uv*led)-.5); c*=mix(1.,1.55*smoothstep(.55,.25,length(pl)),cerca); 
        vec2 m=min(vu,1.-vu)*vd.yz; c*=step(.16,min(m.x,m.y));
        gl_FragColor=vec4(bruma(c,d*.55,vp.y),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    const e = new Mesh(g, m); e.frustumCulled = false; e.renderOrder = 2; this.grupo.add(e);
  }

  private pavimento() {
    const g = new PlaneGeometry(420, 700); g.rotateX(-Math.PI / 2); const m = new MeshStandardMaterial({ color: 0xffffff, roughness: .9, metalness: 0, envMapIntensity: .25 }); const U = { uT: this.t, uPies: this.pies };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPiso,vMun;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPiso=position; vMun=(modelMatrix*vec4(position,1.)).xyz;');
      const cruces = CALLES.map(([z, w]) => `c(z,${z.toFixed(1)},${w.toFixed(1)},d,w);`).join('');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
        varying vec3 vPiso,vMun; uniform float uT; uniform vec3 uPies[2]; ${COMUN}
        void c(float z,float q,float h,inout float d,inout float w){ float e=abs(z-q)-h; if(e<d){ d=e; w=h; } }
        float ln(float x,float a){ float f=fwidth(x); return smoothstep(a+f,a-f,abs(x)); }`)
        .replace('#include <map_fragment>', /* glsl */`
        vec2 p=vPiso.xz; float z=p.y,x=p.x; float d=1e3,w=5.; ${cruces}
        float av=abs(x)-8.6; float calle=min(av,d); float dM=length(vMun-cameraPosition);
        float gr=ruido(p*9.)*.35+ruido(p*38.)*.35*(1.-smoothstep(8.,30.,dM))+ruido(p*.55)*.45; float gastado=ruido(p*vec2(.9,.06)+5.);
        vec3 k=vec3(.105,.105,.110)*(.62+.55*gr)*(.84+.30*gastado); float grieta=smoothstep(.007,.0,abs(ruido(p*.55+.35*ruido(p*4.))-.5))*(1.-smoothstep(5.,16.,dM)); k*=1.-.30*grieta;
        // Pintura de la calle
        float gas=.55+.45*smoothstep(.25,.6,ruido(p*6.)); vec3 blanco=vec3(.62,.61,.58)*gas; float pint=0.;
        for(int i=-1;i<=1;i+=2){ pint=max(pint,ln(x-float(i)*2.9+.0,.065)*step(.45,fract(z/9.))*step(1.5,d)); } pint=max(pint,ln(x-8.1,.07)*step(0.,d)); pint=max(pint,ln(x+8.1,.07)*step(0.,d));
        float cebra=step(abs(d-3.2),1.7)*step(av,-.3); pint=max(pint,cebra*smoothstep(.30,.27,abs(fract(x/1.05)-.5))); pint=max(pint,ln(d-5.9,.22)*step(av,-.3));
        float ave2=step(abs(av-3.0),1.5)*step(d,-.4); pint=max(pint,ave2*smoothstep(.30,.27,abs(fract((z)/1.05)-.5)));
        float taz=ln(length(vec2(x-1.2,mod(z+14.,47.)-20.))-.38,.03)+ln(length(vec2(x+4.9,mod(z,61.)-20.))-.42,.03); k=mix(k,blanco,pint*.85); k*=1.-.5*min(1.,taz);
        // Acera y bordillo; Broadway es peatonal y lleva losas claras
        float acera=step(0.,calle); float bx=z<12.?mix(-12.,-48.,clamp((12.-z)/230.,0.,1.)):mix(17.,66.,clamp((z-25.)/220.,0.,1.)); float pea=smoothstep(7.5,7.2,abs(x-bx))*acera;
        vec2 lo=pea>.5?p/vec2(.9,.45):p/1.52; lo.x+=pea>.5?step(.5,fract(floor(lo.y)*.5))*.5:0.; vec2 lf=abs(fract(lo)-.5), lw=fwidth(lo); float jun=max(smoothstep(.49-lw.x,.5,lf.x),smoothstep(.49-lw.y,.5,lf.y))*(1.-smoothstep(12.,50.,dM));
        vec3 ac=(pea>.5?vec3(.27,.26,.255)*(.84+.32*az(floor(lo))):vec3(.29,.28,.27)*(.92+.16*az(floor(lo))))*(.7+.5*gr)*(1.-.45*jun); k=mix(k,ac,acera); k=mix(k,vec3(.34,.33,.32),smoothstep(.17,.15,abs(calle-.16))); k*=1.-.5*smoothstep(.0,-.35,calle)*smoothstep(-.9,-.3,calle);
        k*=vec3(.90,.88,.90)+resplandor(vPiso,uT)*1.35; float pisa=1.; for(int i=0;i<2;i++){ vec2 q=(vMun.xz-uPies[i].xz-vec2(0.,.04))*vec2(1.5,1.); float h=max(0.,uPies[i].y-.10); pisa*=1.-.88*exp(-dot(q,q)*(46./(1.+h*26.)))/(1.+h*9.); } k*=pisa; diffuseColor.rgb=k;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=.88;')
        .replace('#include <opaque_fragment>', /* glsl */`
        outgoingLight=bruma(outgoingLight,length(vMun-cameraPosition),0.);
        #include <opaque_fragment>`);
    };
    this.suelo = new Mesh(g, m); this.suelo.receiveShadow = true; this.suelo.position.y = -.001; this.suelo.frustumCulled = false; this.suelo.renderOrder = 1; this.grupo.add(this.suelo);
  }

  private mobiliario(casas: Casa[], g: Map<string, BufferGeometry>) {
    const mat = this.mate = pintura({ value: 1 }, true); const Y = new Vector3(0, 1, 0);
    const serie = (n: string, pos: [number, number, number, number][]) => { const e = new InstancedMesh(g.get(n)!, mat, pos.length); pos.forEach(([x, y, z, r], i) => e.setMatrixAt(i, this.m.compose(this.v.set(x, y, z), this.q.setFromAxisAngle(Y, r), this.s.setScalar(1)))); e.frustumCulled = false; e.instanceMatrix.needsUpdate = true; this.grupo.add(e); return e; };
    const luces: [number, number, number, number, number, number, number][] = [];
    const far: [number, number, number, number][] = [], sem: typeof far = [], hid: typeof far = [], pap: typeof far = [], vap: typeof far = [], dep: typeof far = [];
    for (let z = -205; z < 300; z += 27) for (const s of [-1, 1]) { const q = z + (s > 0 ? 9 : 0); if (CALLES.some(([c, w]) => Math.abs(q - c) < w + 2)) continue; far.push([s * 9.6, 0, q, s > 0 ? -Math.PI / 2 : Math.PI / 2]); luces.push([s * 6.8, 8.85, q, .95, 1, .74, .46]); pap.push([s * 9.7, 0, q + 6, 0]); if ((z + 205) % 54 === 0) hid.push([s * 9.5, 0, q - 7, s > 0 ? Math.PI / 2 : -Math.PI / 2]); }
    for (const [z, w] of CALLES) { sem.push([-9.5, 0, z + w + 1.2, Math.PI]); luces.push([-4.3, 5.03, z + w + 1.5, .30, .1, 1, .5]); sem.push([9.5, 0, z - w - 1.2, 0]); luces.push([4.3, 5.03, z - w - 1.5, .30, .1, 1, .5]); }
    for (const [x, z] of [[-.6, -34], [7.6, 41], [-7, 118], [1, -112]] as const) vap.push([x, 0, z, 0]); this.bocas = vap.map(([x, , z]) => [x, z]);
    casas.forEach((c, i) => { if (c.a < 1945 && c.b < 1 && c.h > 16 && c.h < 75 && azar(i + 5) > .45) { let x = 0, z = 0; const n = c.p.length / 2; for (let k = 0; k < n; k++) { x -= c.p[k * 2]! / n; z += c.p[k * 2 + 1]! / n; } dep.push([x, c.h, z, azar(i) * 3]); } });
    serie('farola', far); serie('semaforo', sem); serie('hidrante', hid); serie('papelera', pap); serie('vapor', vap); serie('deposito', dep);
    this.caja = new Mesh(g.get('caja')!, mat); this.caja.castShadow = true; this.caja.visible = false;
    // Halos: farolas y semáforos fijos; faros y pilotos siguen a los autos.
    const n = luces.length + this.vida.autos.length * 4, p = new Float32Array(n * 3), c = new Float32Array(n * 4); luces.forEach((l, i) => { p.set(l.slice(0, 3), i * 3); c.set([l[4], l[5], l[6], l[3]], i * 4); }); this.nBrillos = luces.length;
    // w negativo: faro que solo brilla de frente (coches hacia el sur, así que los faros miran a -z y los pilotos a +z).
    this.vida.autos.forEach((_, i) => { for (let k = 0; k < 4; k++) c.set(k < 2 ? [1, .93, .82, -.46] : [1, .07, .04, .20], (luces.length + i * 4 + k) * 4); });
    const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(p, 3).setUsage(DynamicDrawUsage)); b.setAttribute('c', new BufferAttribute(c, 4));
    this.brillos = new Points(b, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { alto: this.altoPx }, vertexShader: 'attribute vec4 c; varying vec3 k; uniform float alto; void main(){ vec4 w=modelMatrix*vec4(position,1.), q=viewMatrix*w; vec3 d=normalize(cameraPosition-w.xyz); float f=c.a<0.?pow(max(0.,-d.z),3.):c.r>.9&&c.g<.1?max(0.,d.z)*.55:.5; k=c.rgb*f*(.25+.75*exp(q.z*.012)); gl_Position=projectionMatrix*q; gl_Position.z-=.0006*gl_Position.w; gl_PointSize=f<.01?0.:min(90.,abs(c.a)*alto*projectionMatrix[1][1]/-q.z); }',
      // Núcleo pequeño y nítido con un halo muy tenue: se lee como una lámpara, no como una mancha.
      fragmentShader: 'varying vec3 k; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(.20,.08,d)*.85+pow(max(0.,1.-d),3.)*.30; gl_FragColor=vec4(k*a,1.);\n#include <colorspace_fragment>\n}' }));
    this.brillos.frustumCulled = false; this.brillos.renderOrder = 5; this.grupo.add(this.brillos);
  }
  private bocas: [number, number][] = []; private altoPx = { value: 800 };

  private vapor() {
    const N = 22, n = N * this.bocas.length, g = new BufferGeometry(), p = new Float32Array(n * 3), f = new Float32Array(n * 2); this.bocas.forEach(([x, z], b) => { for (let i = 0; i < N; i++) { p.set([x, 2.6, z], (b * N + i) * 3); f.set([i / N, azar(i + b * 31)], (b * N + i) * 2); } });
    g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('f', new BufferAttribute(f, 2)); const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; for (let i = 0; i < 26; i++) { const a = azar(i) * 6.28, r = azar(i + 50) * 34, R = 16 + azar(i + 90) * 22, X = 64 + Math.cos(a) * r, Y = 64 + Math.sin(a) * r, q = x.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, 'rgba(255,255,255,.17)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); }
    const m = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: this.t, a: { value: new CanvasTexture(c) }, alto: this.altoPx }, vertexShader: 'attribute vec2 f; uniform float t,alto; varying float v,s; void main(){ float e=fract(t*.14+f.x); vec3 p=position+vec3(sin(f.y*30.+e*3.)*.5*e+e*e*2.6,e*6.5,cos(f.y*20.+e*2.)*.5*e); v=smoothstep(0.,.10,e)*pow(1.-e,1.5); s=f.y; vec4 q=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=min(900.,(.9+e*4.4)*alto*projectionMatrix[1][1]/-q.z); }', fragmentShader: 'uniform sampler2D a; uniform float t; varying float v,s; void main(){ float k=s*6.28+t*.12; vec2 p=mat2(cos(k),-sin(k),sin(k),cos(k))*(gl_PointCoord-.5)+.5; gl_FragColor=vec4(mix(vec3(.62,.56,.58),vec3(.50,.55,.66),s),texture2D(a,p).a*v*.38);\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 4; this.grupo.add(m);
  }

  /** Dibuja los 16 carteles del atlas: retratos del robot y textos. `retrato` pinta la escena en la casilla pedida. */
  carteles(r: WebGLRenderer, retrato: ((n: number) => { escena: Scene; cam: PerspectiveCamera; fondo: Color }) | null, lienzo: HTMLCanvasElement) {
    const antes = r.getRenderTarget(), al = r.getClearAlpha(), cl = r.getClearColor(new Color()), auto = r.autoClear; r.autoClear = false;
    const T = this.atlas; T.scissorTest = true; const casilla = (i: number) => { const x = (i % 4) * 512, y = Math.floor(i / 4) * 512; T.viewport.set(x, y, 512, 512); T.scissor.set(x, y, 512, 512); r.setRenderTarget(T); };
    if (retrato) for (let n = 0; n < 8; n++) { const q = retrato(n); casilla(n * 2 + (Math.floor(n / 2) % 2)); r.setClearColor(q.fondo, 1); r.clear(); r.render(q.escena, q.cam); }
    const tx = new CanvasTexture(lienzo); tx.colorSpace = SRGBColorSpace; const s = new Scene(), c = new PerspectiveCamera(), m = new ShaderMaterial({ depthTest: false, uniforms: { a: { value: tx }, n: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D a; uniform float n; varying vec2 u; void main(){ gl_FragColor=texture2D(a,vec2((u.x+mod(n,4.))*.25,1.-(floor(n/4.)+1.-u.y)*.5)); }' }); const q = new Mesh(new PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q);
    for (let n = 0; n < 8; n++) { casilla(n * 2 + 1 - (Math.floor(n / 2) % 2)); m.uniforms['n']!.value = n; r.render(s, c); }
    T.scissorTest = false; T.viewport.set(0, 0, 2048, 2048); T.scissor.set(0, 0, 2048, 2048); r.setRenderTarget(antes); r.setClearColor(cl, al); r.autoClear = auto; tx.dispose(); m.dispose();
  }

  /** Sitúa la ciudad alrededor del robot, que no se mueve del origen: en la sala, sobre la tarima; en la calle, a `z` metros de la avenida. */
  mover(t: number, dt: number, z: number, cam: Vector3, vista?: PerspectiveCamera, sala = false) {
    const S = this.sala.grupo.position; this.enSala = sala; this.t.value = t; this.grupo.position.set(sala ? -S.x : -this.carril, sala ? -TARIMA : 0, sala ? -S.z : -z); this.grupo.updateMatrixWorld(); this.sala.mover(dt, this.altoPx.value, sala && vista ? cam : undefined, sala || Math.abs(S.z - z) < 70);
    const p = this.brillos.geometry.attributes['position'] as BufferAttribute;
    this.vida.mover(t, dt, sala ? S.z : z, vista, this.grupo.position.x); this.vida.autos.forEach((a, i) => { for (let k = 0; k < 4; k++) this.vida.faros(a, k, p, this.nBrillos + i * 4 + k); }); p.needsUpdate = true;
  }

  /** La luz que recibe el robot, fotografiada una vez en la sala y otra en la calle. */
  iluminar(s: Scene, pm: PMREMGenerator) {
    // La misma escena con las luces a cero y sin el robot: reutiliza los sombreadores ya compilados.
    const ver = s.children.map((o) => o.visible), luz = s.children.map((o) => (o instanceof Light ? o.intensity : 0)), ei = s.environmentIntensity; s.environmentIntensity = 0;
    for (const o of s.children) if (o instanceof Light) o.intensity = 0; else o.visible = o === this.grupo; const donde = { position: new Vector3(0, 1.3, 0) };
    this.mover(3, 0, 150, new Vector3()); this.entorno = pm.fromScene(s, 0, .3, 1100, donde).texture; this.mover(3, 0, 0, new Vector3(), undefined, true); this.entornoSala = pm.fromScene(s, 0, .2, 1100, donde).texture;
    s.environmentIntensity = ei; s.children.forEach((o, i) => { o.visible = ver[i]!; if (o instanceof Light) o.intensity = luz[i]!; });
  }

  /** Primer pase: sombra del robot y, en la sala, el reflejo del suelo pulido y la foto de los teléfonos. En la calle, seca, no hay reflejo. */
  reflejar(r: WebGLRenderer, s: Scene, cam: PerspectiveCamera, ancho: number, alto: number, dpr: number) {
    const k = Math.min(1, 720 / Math.max(ancho, alto)), w = Math.round(ancho * k), h = Math.round(alto * k); if (this.espejo.width !== w || this.espejo.height !== h) this.espejo.setSize(w, h);
    this.uTam.value.set(ancho * dpr, alto * dpr); this.altoPx.value = alto * dpr * .5; const S = this.sala; S.refleja.value = this.enSala ? 1 : 0; const antes = r.getRenderTarget();
    if (!this.enSala) { r.setRenderTarget(this.nada); r.render(s, cam); r.setRenderTarget(antes); return; }
    S.ligera(true); S.retratar(r, s); const c = this.espejoCam; c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; this.m.makeScale(1, -1, 1); c.matrixWorld.copy(this.m).multiply(cam.matrixWorld).multiply(this.m); c.matrixWorld.elements[13]! += 2 * (.012 - TARIMA); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrix.elements[9]! *= -1; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    this.suelo.visible = S.suelo.visible = false; r.setRenderTarget(this.espejo); r.clear(); r.render(s, c); r.setRenderTarget(antes); this.suelo.visible = S.suelo.visible = true; S.ligera(false);
  }
  private nada = new WebGLRenderTarget(1, 1);
}
