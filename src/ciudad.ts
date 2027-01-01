import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, DataArrayTexture, DynamicDrawUsage, Float32BufferAttribute, Group, ImageLoader, InstancedMesh, LineSegments, LinearFilter, LinearMipmapLinearFilter,
  Matrix4, Light, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, type PMREMGenerator, Points, Quaternion, RepeatWrapping, Scene, ShaderMaterial, ShapeUtils, SphereGeometry, SRGBColorSpace, Texture, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, HalfFloatType,
} from 'three';
import { abrirGLB, pintura } from './material.ts';
import { Vida } from './vida.ts';

interface Casa { p: number[]; b: number; h: number; a: number; n?: string }
const azar = (n: number) => { const s = Math.sin(n * 91.7 + 17.3) * 43758.5453; return s - Math.floor(s); };
/** Calles transversales: posición y media anchura reales, de la 42 a la 49. */
const CALLES: [number, number][] = [[-228, 9], [-143, 5], [-63, 5], [16.6, 5], [96, 5], [176, 5], [254, 5], [333, 5]];
const NIEBLA = 'vec3(.020,.021,.034)';
const COMUN = /* glsl */`
  float az(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float ruido(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(az(i),az(i+vec2(1,0)),f.x),mix(az(i+vec2(0,1)),az(i+vec2(1,1)),f.x),f.y); }
  vec3 bruma(vec3 c,float d,float y){ float f=1.-exp(-d*.0030*(1.15-.5*smoothstep(0.,120.,y))); return mix(c,${NIEBLA}+vec3(.085,.046,.040)*exp(-y*.030),clamp(f,0.,1.)); }
  /** Resplandor de las pantallas sobre las paredes. */
vec3 resplandor(vec3 p,float t){ float k=exp(-p.y*.022)*exp(-abs(p.x)*.010); float m=ruido(vec2(p.z*.045+3.,sign(p.x)*4.+t*.10)),q=ruido(vec2(p.z*.06+40.,sign(p.x)*9.-t*.08)); return k*(vec3(.40,.37,.36)+vec3(.55,.10,.10)*smoothstep(.50,.85,m)+vec3(.08,.22,.55)*smoothstep(.52,.85,q)+vec3(.34,.22,.05)*smoothstep(.5,.2,m)); }
`;

/** Nombres de negocio inventados para los rótulos de la calle. */
function rotulos(): CanvasTexture {
  const c = document.createElement('canvas'), N = ['Seventh Ave Deli', 'Pizza by the slice', 'Broadway Books', 'Café 24 hours', 'Midtown Phones', 'Hotel Marlowe', 'Lights & Lamps', 'Souvenirs', 'Empire Diner Bar', 'The Umbrella Shop', 'Pharmacy', 'Matinee Tickets', 'Nine Lives Records', 'Bagels']; c.width = 1024; c.height = 14 * 220;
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
  private lluvia!: LineSegments; private desplaza = { value: new Vector3() }; readonly carril = 4.2;
  caja!: Mesh;
  private m = new Matrix4(); private q = new Quaternion(); private v = new Vector3(); private s = new Vector3(1, 1, 1);

  static async cargar(base: string): Promise<Ciudad> {
    const [d, piezas, vida, muros, ventanas, tiendas] = await Promise.all([fetch(`${base}modelo/times-square.json`).then((r) => r.json() as Promise<{ edificios: Casa[] }>), abrirGLB(`${base}modelo/calle.glb`, base), Vida.cargar(base), fachadas(`${base}modelo/muros.webp`, 512), fachadas(`${base}modelo/ventanas.webp`, innerWidth < 820 ? 512 : 1024), fachadas(`${base}modelo/tiendas.webp`, 512)]);
    return new Ciudad(d.edificios, piezas, vida, muros, ventanas, tiendas);
  }

  private constructor(casas: Casa[], g: Map<string, BufferGeometry>, private vida: Vida, private muros: DataArrayTexture, private ventanas: DataArrayTexture, private tiendas: DataArrayTexture) {
    this.cielo(); this.edificios(casas); this.pantallas(casas); this.pavimento(); this.mobiliario(casas, g); this.grupo.add(vida.grupo); this.vapor(); this.llueve();
    this.grupo.visible = false;
  }

  private cielo() {
    const m = new ShaderMaterial({ side: BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; ${COMUN} void main(){ float h=normalize(d).y; vec3 c=mix(vec3(.115,.070,.066),vec3(.030,.034,.062),smoothstep(0.,.30,h)); c=mix(c,vec3(.007,.010,.024),smoothstep(.25,.9,h));
        vec2 q=normalize(d).xz/(h+.25); float n=ruido(q*1.6)*.6+ruido(q*3.7)*.3+ruido(q*8.)*.1; c+=vec3(.060,.038,.036)*smoothstep(.42,.85,n)*(1.-h*.7); gl_FragColor=vec4(c,1.); #include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` });
    m.fragmentShader = m.fragmentShader.replace('#include <tonemapping_fragment>', '\n#include <tonemapping_fragment>');
    const s = new Mesh(new SphereGeometry(560, 24, 16), m); s.renderOrder = 4; s.frustumCulled = false; this.grupo.add(s);
  }

  private edificios(casas: Casa[]) {
    const P: number[] = [], N: number[] = [], U: number[] = [], D: number[] = [], I: number[] = [];
    casas.forEach((c, k) => {
      const n = c.p.length / 2, q = Array.from({ length: n }, (_, i) => new Vector2(-c.p[i * 2]!, c.p[i * 2 + 1]!)); const s = azar(k);
      for (let i = 0; i < n; i++) {
        const a = q[i]!, b = q[(i + 1) % n]!, l = a.distanceTo(b), nx = -(b.y - a.y) / l, nz = (b.x - a.x) / l, o = P.length / 3;
        // Ajusta las ventanas para que entren completas en cada muro.
        for (const [p, u] of [[a, 0], [b, l]] as const) for (const y of [c.b, c.h]) { P.push(p.x, y, p.y); N.push(nx, 0, nz); U.push(u, y); D.push(s, c.a, c.h, l); }
        I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
        // Cornisa: un resalte da sombra y silueta.
        if (c.b < 1 && c.a < 1945 && l > 5) { const r = .7, y0 = c.h - .9, y1 = c.h + .35, t = P.length / 3; for (const [p, u] of [[a, 0], [b, l]] as const) { for (const [y, f] of [[y0, .05], [y1, r]] as const) { P.push(p.x + nx * f, y, p.y + nz * f); N.push(nx * .8, -.6, nz * .8); U.push(u, y); D.push(s, -1, c.h, l); } } I.push(t, t + 1, t + 2, t + 2, t + 1, t + 3); }
      }
      const o = P.length / 3; for (const p of q) { P.push(p.x, c.h, p.y); N.push(0, 1, 0); U.push(p.x, p.y); D.push(s, -2, c.h, 0); }
      for (const f of ShapeUtils.triangulateShape(q, [])) I.push(o + f[0]!, o + f[1]!, o + f[2]!);
    });
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('normal', new Float32BufferAttribute(N, 3)); g.setAttribute('uv', new Float32BufferAttribute(U, 2)); g.setAttribute('dat', new Float32BufferAttribute(D, 4)); g.setIndex(I);
    const m = new ShaderMaterial({ side: 2, uniforms: { t: this.t, uMuro: { value: this.muros }, uVent: { value: this.ventanas }, uTienda: { value: this.tiendas }, uRotulo: { value: rotulos() } }, vertexShader: 'attribute vec4 dat; varying vec4 vd; varying vec2 vu; varying vec3 vn,vp,vw; void main(){ vd=dat; vu=uv; vn=normal; vp=position; vec4 w=modelMatrix*vec4(position,1.); vw=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */`varying vec4 vd; varying vec2 vu; varying vec3 vn,vp,vw; uniform float t; uniform highp sampler2DArray uMuro,uVent,uTienda; uniform sampler2D uRotulo; ${COMUN}
      void main(){
        float s=vd.x, an=vd.y; vec3 col; vec3 luz=resplandor(vp,t); vec3 V=vw-cameraPosition; float dist=length(V); V/=dist;
        if(an<-1.5){ col=vec3(.030,.030,.040)*(.6+.5*ruido(vp.xz*.35)); }
        else if(an<-.5){ float d=step(.5,fract(vu.x/.9))*.35+.65; col=vec3(.30,.27,.23)*d*luz*.42; }
        else {
          bool vid=an>1955., bajo=vu.y<5.2; vec3 tono=s<.34?vec3(.36,.17,.12):s<.7?vec3(.46,.41,.34):vec3(.30,.27,.26); if(vid) tono=vec3(.10,.11,.13);
          // Cada edificio toma una fachada real según su época y su altura. cf: columnas y plantas que trae la foto.
          float k=vid?3.+floor(s*4.99):(vd.z>75.&&s>.45?6.+step(.72,s):floor(s*2.99)); vec2 cf=k<2.5?vec2(6.):k<3.5?vec2(16.,12.):k<4.5?vec2(12.):k<5.5?vec2(10.,8.):k<6.5?vec2(8.,12.):vec2(12.);
          float aw=k<2.5?3.5:k<3.5?2.5:k<4.5?3.1:k<5.5?3.6:k<6.5?4.4:3.2, ah=vid?3.8:3.5; float nw=max(1.,floor(vd.w/aw+.5)); vec2 c=vec2(vu.x/vd.w*nw,(vu.y-5.2)/ah)+floor(vec2(s*53.,fract(s*17.)*29.)); vec2 id=floor(c); vec3 tc3=vec3(c/cf,k);
          vec3 foto=texture(uMuro,tc3).rgb, lz=texture(uVent,tc3).rgb; float lejos=clamp(max(fwidth(c).x,fwidth(c).y)*1.6-.3,0.,1.); float r=az(id+s*97.), viva=mix(step(.30,r)*(.55+.75*fract(r*7.3)),.62,lejos); if(fract(r*53.)>.988) viva*=step(.3,sin(t*9.+r*99.));
          float cris=smoothstep(.10,.03,dot(foto,vec3(.33))); vec3 R=reflect(V,vn); float fr=.06+.60*pow(1.-max(-dot(V,vn),0.),4.); vec3 cielo=mix(vec3(.10,.065,.06),vec3(.020,.026,.055),smoothstep(0.,.5,R.y)); float pan=step(.62,ruido(vec2(atan(R.x,R.z)*9.,vp.y*.06+R.y*7.)+s*9.)); cielo+=pan*exp(-vp.y*.016)*mix(vec3(.9,.16,.30),vec3(.18,.45,1.),ruido(vec2(vp.y*.05,s*50.+t*.15)))*.55;
          float enc=max(lz.r,max(lz.g,lz.b)); vec3 muro=foto*(1.-.92*smoothstep(.04,.3,enc))*luz*(vid?1.5:.95)*(.72+.28*abs(vn.x))*(.75+.5*ruido(vu*vec2(.12,.07)+s*40.)); muro+=cielo*fr*(vid?cris*1.5:cris*.6); vec3 calidez=mix(vec3(1.06,.95,.80),vec3(.90,.98,1.08),step(.6,fract(r*3.7)));
          vec3 vidrio=lz*viva*calidez*(k<2.5?.50:.95);
          if(bajo){ float pz=vu.x/4.6, pf=fract(pz), pi=az(vec2(floor(pz),s*77.)); float fx=fwidth(pz); float vt=smoothstep(.04-fx,.04+fx,pf)*smoothstep(.96+fx,.96-fx,pf)*step(.5,vu.y)*step(vu.y,3.7); vec3 tc=mix(vec3(1.,.80,.52),pi>.7?vec3(.55,.80,1.):vec3(1.,.93,.84),pi); float ey=vu.y-.5;
            // Local real detrás del cristal: se desplaza con la mirada, como si tuviera fondo.
            vec3 Ts=normalize(cross(vec3(0,1,0),vn)); vec3 rs=vec3(dot(V,Ts),V.y,max(-dot(V,vn),.12)); vec2 pq=vec2((pf-.5)*4.6,ey-1.5)+rs.xy/rs.z*1.7; vec2 tu=pq/vec2(7.4,4.4)+.5; tu=1.-abs(1.-mod(tu,2.)); float gx=max(fwidth(pq.x)/7.4,fwidth(pq.y)/4.4);
            vec3 local=textureGrad(uTienda,vec3(tu,floor(az(vec2(floor(pz)*3.1,s*29.))*15.99)),vec2(min(gx,.2),0.),vec2(0.,min(gx,.2))).rgb; local=local*(.75+.9*local)*mix(vec3(1.),tc,.45); float est=.9+.45*smoothstep(1.6,3.1,ey);
            col=mix(tono*.30*luz,local*est*(pi>.10?.95:.06)+cielo*fr*.9,vt); col*=1.-.7*smoothstep(.012+fx,.012,abs(pf-.5))*step(.5,vu.y)*step(vu.y,3.7);
            float rot=step(3.95,vu.y)*step(vu.y,4.85)*step(.08,pf)*step(pf,.92); vec3 rc=pi<.33?vec3(1.,.13,.16):pi<.66?vec3(.16,.55,1.):vec3(1.,.70,.22); vec2 ru=vec2((pf-.08)/.84,1.-(floor(az(vec2(floor(pz)*7.3,s*13.))*13.99)+1.-(vu.y-3.95)/.9)/14.); float gr2=max(fwidth(vu.x)/4.6,fwidth(vu.y)/12.6); float le=textureGrad(uRotulo,ru,vec2(gr2,0.),vec2(0.,gr2)).r; bool caja=pi>.5; vec3 letra=caja?rc*1.9:vec3(1.35,1.28,1.15), base=caja?vec3(.020,.018,.024)+rc*.10:rc*.42; col=mix(col,mix(base,letra,le)+(caja?rc*.25*smoothstep(.0,.4,le)*.5:vec3(0.)),rot); }
          else col=muro+vidrio;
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
      const o = P.length / 3, s = id++; for (const [u, v] of [[0, 0], [0, 1], [1, 0], [1, 1]] as const) { P.push(ax + dx * (u0 + u * w) + nx * f, y0 + v * h, az_ + dz * (u0 + u * w) + nz * f); U.push(u, v); D.push(s, w, h); } I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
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
        while (u < l - 5) { const r = azar(k * 31 + i * 7 + u), w = Math.min(l - u - .6, 5 + r * 11); if (w < 4) break; let y = 6 + azar(u + k) * 1.5; while (y < tope - 4) { const r2 = azar(y * 3.1 + u * 1.7 + k), h = Math.min(tope - y, 4 + r2 * 13); if (h < 3) break; if (azar(y + u * 9 + k * 3) < (y > 30 ? .55 : .96)) pon(ax, az_, dx, dz, nx, nz, u, w, y, h, .5 + r2 * .8); y += h + .7; } u += w + .7; }
      }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('uv', new Float32BufferAttribute(U, 2)); g.setAttribute('dat', new Float32BufferAttribute(D, 3)); g.setIndex(I);
    const m = new ShaderMaterial({ side: 2, uniforms: { t: this.t, a: { value: this.atlas.texture } }, vertexShader: 'attribute vec3 dat; varying vec3 vd; varying vec2 vu; varying vec3 vw,vp; void main(){ vd=dat; vu=uv; vp=position; vec4 w=modelMatrix*vec4(position,1.); vw=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */`varying vec3 vd; varying vec2 vu; varying vec3 vw,vp; uniform float t; uniform sampler2D a; ${COMUN}
      vec3 cartel(float n,vec2 uv,float asp){ vec2 p=uv; if(asp>1.35){ p.x=fract(uv.x*max(1.,floor(asp+.5))); p.y=mix(.5,uv.y,min(1.,max(1.,floor(asp+.5))/asp)); } else if(asp<.74){ float k=max(1.,floor(1./asp+.5)); p.y=fract(uv.y*k); p.x=mix(.5,uv.x,min(1.,asp*k*1.4)); }
        vec2 o=vec2(mod(n,4.),floor(n/4.)); vec2 w=(o+clamp(p,.004,.996))*.25; vec2 dd=uv*vec2(asp>1.35?floor(asp+.5):1.,asp<.74?floor(1./asp+.5):1.)*.25; return textureGrad(a,w,dFdx(dd),dFdy(dd)).rgb; }
      void main(){
        float asp=vd.y/vd.z, d=length(vw-cameraPosition); vec2 uv=vu, led=vd.yz/.055; float cerca=1.-smoothstep(.15,.6,max(fwidth(uv.x*led.x),fwidth(uv.y*led.y)));
        vec2 uq=mix(uv,(floor(uv*led)+.5)/led,cerca);
        float ritmo=5.+3.*az(vec2(vd.x,3.)), e=t/ritmo+az(vec2(vd.x,9.))*20., n=floor(e), f=fract(e); float A=floor(az(vec2(vd.x,mod(n,40.)))*15.99), B=floor(az(vec2(vd.x,mod(n+1.,40.)))*15.99);
        float pasa=smoothstep(.90,1.,f); float dir=az(vec2(vd.x,n+5.)); float borde=dir<.5?uq.x:uq.y; vec3 c=borde<pasa?cartel(B,uq,asp):cartel(A,uq,asp);
        c=pow(c,vec3(1.15))*2.1; c+=vec3(1.)*smoothstep(.03,.0,abs(borde-pasa))*step(.001,pasa)*.8;
        vec2 pl=abs(fract(uv*led)-.5); c*=mix(1.,1.55*smoothstep(.55,.25,length(pl)),cerca); c*=.97+.03*sin(t*50.+vu.y*80.);
        vec2 m=min(vu,1.-vu)*vd.yz; c*=step(.16,min(m.x,m.y));
        gl_FragColor=vec4(bruma(c,d*.55,vp.y),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    const e = new Mesh(g, m); e.frustumCulled = false; e.renderOrder = 2; this.grupo.add(e);
  }

  private pavimento() {
    const g = new PlaneGeometry(420, 700); g.rotateX(-Math.PI / 2); const m = new MeshStandardMaterial({ color: 0xffffff, roughness: .5, metalness: 0, envMapIntensity: .07 }); const U = { uT: this.t, uEsp: this.uEspejo, uTam: this.uTam, uPies: this.pies };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPiso,vMun;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPiso=position; vMun=(modelMatrix*vec4(position,1.)).xyz;');
      const cruces = CALLES.map(([z, w]) => `c(z,${z.toFixed(1)},${w.toFixed(1)},d,w);`).join('');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
        varying vec3 vPiso,vMun; uniform float uT; uniform sampler2D uEsp; uniform vec2 uTam; uniform vec3 uPies[2]; ${COMUN}
        void c(float z,float q,float h,inout float d,inout float w){ float e=abs(z-q)-h; if(e<d){ d=e; w=h; } }
        float ln(float x,float a){ float f=fwidth(x); return smoothstep(a+f,a-f,abs(x)); }
        float charco; float mojado;`)
        .replace('#include <map_fragment>', /* glsl */`
        vec2 p=vPiso.xz; float z=p.y,x=p.x; float d=1e3,w=5.; ${cruces}
        float av=abs(x)-8.6; float calle=min(av,d); float dM=length(vMun-cameraPosition);
        float gr=ruido(p*9.)*.35+ruido(p*38.)*.35*(1.-smoothstep(8.,30.,dM))+ruido(p*.55)*.45; charco=smoothstep(.52,.70,ruido(p*.34+7.)*.72+ruido(p*1.3)*.28);
        vec3 k=vec3(.028,.0285,.030)*(.55+.8*gr); float grieta=smoothstep(.022,.0,abs(ruido(p*.8)-.5))*(1.-smoothstep(6.,24.,dM)); k*=1.-.45*grieta;
        // Pintura de la calle
        float gas=.55+.45*smoothstep(.25,.6,ruido(p*6.)); vec3 blanco=vec3(.52,.52,.50)*gas; float pint=0.;
        for(int i=-1;i<=1;i+=2){ pint=max(pint,ln(x-float(i)*2.9+.0,.065)*step(.45,fract(z/9.))*step(1.5,d)); } pint=max(pint,ln(x-8.1,.07)*step(0.,d)); pint=max(pint,ln(x+8.1,.07)*step(0.,d));
        float cebra=step(abs(d-3.2),1.7)*step(av,-.3); pint=max(pint,cebra*smoothstep(.30,.27,abs(fract(x/1.05)-.5))); pint=max(pint,ln(d-5.9,.22)*step(av,-.3));
        float ave2=step(abs(av-3.0),1.5)*step(d,-.4); pint=max(pint,ave2*smoothstep(.30,.27,abs(fract((z)/1.05)-.5)));
        float taz=ln(length(vec2(x-1.2,mod(z+14.,47.)-20.))-.38,.03)+ln(length(vec2(x+4.9,mod(z,61.)-20.))-.42,.03); k=mix(k,blanco,pint*.85); k*=1.-.5*min(1.,taz);
        // Acera y bordillo; Broadway es peatonal y lleva losas claras
        float acera=step(0.,calle); float bx=z<12.?mix(-12.,-48.,clamp((12.-z)/230.,0.,1.)):mix(17.,66.,clamp((z-25.)/220.,0.,1.)); float pea=smoothstep(7.5,7.2,abs(x-bx))*acera;
        vec2 lo=pea>.5?p/vec2(.9,.45):p/1.52; lo.x+=pea>.5?step(.5,fract(floor(lo.y)*.5))*.5:0.; vec2 lf=abs(fract(lo)-.5), lw=fwidth(lo); float jun=max(smoothstep(.49-lw.x,.5,lf.x),smoothstep(.49-lw.y,.5,lf.y))*(1.-smoothstep(12.,50.,dM));
        vec3 ac=(pea>.5?vec3(.15,.145,.15)*(.75+.5*az(floor(lo))):vec3(.155,.15,.145)*(.9+.2*az(floor(lo))))*(.7+.5*gr)*(1.-.45*jun); k=mix(k,ac,acera); k=mix(k,vec3(.24,.235,.23),smoothstep(.17,.15,abs(calle-.16))); k*=1.-.5*smoothstep(.0,-.35,calle)*smoothstep(-.9,-.3,calle);
        mojado=mix(.55,1.,charco)*mix(1.,.62,acera); k*=mix(1.,.60,charco); k+=k*resplandor(vPiso,uT)*1.5; float pisa=1.; for(int i=0;i<2;i++){ vec2 q=(vMun.xz-uPies[i].xz-vec2(0.,.04))*vec2(1.5,1.); float h=max(0.,uPies[i].y-.10); pisa*=1.-.88*exp(-dot(q,q)*(46./(1.+h*26.)))/(1.+h*9.); } k*=pisa; mojado*=mix(1.,pisa,.75); diffuseColor.rgb=k;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.62,.10,charco);')
        .replace('#include <opaque_fragment>', /* glsl */`
        { vec2 sp=gl_FragCoord.xy/uTam; vec3 V=normalize(vMun-cameraPosition); float ang=1.-abs(V.y); vec2 on=(vec2(ruido(vPiso.xz*7.+uT*.6),ruido(vPiso.xz*7.-uT*.5+9.))-.5)*vec2(mix(.009,.004,charco),mix(.034,.008,charco));
          float ab=mix(.060,.007,charco); vec3 rf=vec3(0.); for(int i=0;i<5;i++){ float q=float(i)-2.; rf+=texture2D(uEsp,vec2(sp.x+on.x+q*ab*.10*(az(sp*900.+q)-.5),1.-(sp.y+on.y+q*ab))).rgb; } rf*=.2;
          float fz=(.17+.83*pow(ang,3.2))*mojado; float gota=0.; vec2 gq=vPiso.xz*3.; vec2 gi=floor(gq); float gt=fract(uT*1.3+az(gi)*7.); float gl=length(fract(gq)-.5); gota=smoothstep(.03,.0,abs(gl-gt*.45))*(1.-gt)*(1.-smoothstep(4.,14.,length(vMun-cameraPosition)));
          outgoingLight+=rf*fz*.92+gota*.05*mojado; outgoingLight=bruma(outgoingLight,length(vMun-cameraPosition),0.); }
        #include <opaque_fragment>`);
    };
    this.suelo = new Mesh(g, m); this.suelo.receiveShadow = true; this.suelo.position.y = -.001; this.suelo.frustumCulled = false; this.suelo.renderOrder = 1; this.grupo.add(this.suelo);
  }

  private mobiliario(casas: Casa[], g: Map<string, BufferGeometry>) {
    const mat = pintura({ value: 1 }, true); const Y = new Vector3(0, 1, 0);
    const serie = (n: string, pos: [number, number, number, number][]) => { const e = new InstancedMesh(g.get(n)!, mat, pos.length); pos.forEach(([x, y, z, r], i) => e.setMatrixAt(i, this.m.compose(this.v.set(x, y, z), this.q.setFromAxisAngle(Y, r), this.s.setScalar(1)))); e.frustumCulled = false; e.instanceMatrix.needsUpdate = true; this.grupo.add(e); return e; };
    const luces: [number, number, number, number, number, number, number][] = [];
    const far: [number, number, number, number][] = [], sem: typeof far = [], hid: typeof far = [], pap: typeof far = [], vap: typeof far = [], dep: typeof far = [];
    for (let z = -205; z < 300; z += 27) for (const s of [-1, 1]) { const q = z + (s > 0 ? 9 : 0); if (CALLES.some(([c, w]) => Math.abs(q - c) < w + 2)) continue; far.push([s * 9.6, 0, q, s > 0 ? -Math.PI / 2 : Math.PI / 2]); luces.push([s * 6.8, 8.85, q, 1.9, 1, .66, .34]); pap.push([s * 9.7, 0, q + 6, 0]); if ((z + 205) % 54 === 0) hid.push([s * 9.5, 0, q - 7, s > 0 ? Math.PI / 2 : -Math.PI / 2]); }
    for (const [z, w] of CALLES) { sem.push([-9.5, 0, z + w + 1.2, Math.PI]); luces.push([-4.3, 5.03, z + w + 1.5, .8, .1, 1, .5]); sem.push([9.5, 0, z - w - 1.2, 0]); luces.push([4.3, 5.03, z - w - 1.5, .8, .1, 1, .5]); }
    for (const [x, z] of [[-.6, -34], [7.6, 41], [-7, 118], [1, -112]] as const) vap.push([x, 0, z, 0]); this.bocas = vap.map(([x, , z]) => [x, z]);
    casas.forEach((c, i) => { if (c.a < 1945 && c.b < 1 && c.h > 16 && c.h < 75 && azar(i + 5) > .45) { let x = 0, z = 0; const n = c.p.length / 2; for (let k = 0; k < n; k++) { x -= c.p[k * 2]! / n; z += c.p[k * 2 + 1]! / n; } dep.push([x, c.h, z, azar(i) * 3]); } });
    serie('farola', far); serie('semaforo', sem); serie('hidrante', hid); serie('papelera', pap); serie('vapor', vap); serie('deposito', dep);
    this.caja = new Mesh(g.get('caja')!, mat); this.caja.castShadow = true; this.caja.visible = false;
    // Halos: farolas y semáforos fijos; faros y pilotos siguen a los autos.
    const n = luces.length + this.vida.autos.length * 4, p = new Float32Array(n * 3), c = new Float32Array(n * 4); luces.forEach((l, i) => { p.set(l.slice(0, 3), i * 3); c.set([l[4], l[5], l[6], l[3]], i * 4); }); this.nBrillos = luces.length;
    this.vida.autos.forEach((_, i) => { for (let k = 0; k < 4; k++) c.set(k < 2 ? [1, .85, .62, 1.1] : [1, .05, .03, .62], (luces.length + i * 4 + k) * 4); });
    const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(p, 3).setUsage(DynamicDrawUsage)); b.setAttribute('c', new BufferAttribute(c, 4));
    this.brillos = new Points(b, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { alto: this.altoPx }, vertexShader: 'attribute vec4 c; varying vec3 k; uniform float alto; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); k=c.rgb*(.30+.5*exp(q.z*.02)); gl_Position=projectionMatrix*q; gl_Position.z-=.0006*gl_Position.w; gl_PointSize=min(420.,c.a*alto*projectionMatrix[1][1]/-q.z); }', fragmentShader: 'varying vec3 k; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-d),3.)*.75+pow(max(0.,1.-d*3.2),2.)*.9; gl_FragColor=vec4(k*a,1.);\n#include <colorspace_fragment>\n}' }));
    this.brillos.frustumCulled = false; this.brillos.renderOrder = 5; this.grupo.add(this.brillos);
  }
  private bocas: [number, number][] = []; private altoPx = { value: 800 };

  private vapor() {
    const N = 22, n = N * this.bocas.length, g = new BufferGeometry(), p = new Float32Array(n * 3), f = new Float32Array(n * 2); this.bocas.forEach(([x, z], b) => { for (let i = 0; i < N; i++) { p.set([x, 2.6, z], (b * N + i) * 3); f.set([i / N, azar(i + b * 31)], (b * N + i) * 2); } });
    g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('f', new BufferAttribute(f, 2)); const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; for (let i = 0; i < 26; i++) { const a = azar(i) * 6.28, r = azar(i + 50) * 34, R = 16 + azar(i + 90) * 22, X = 64 + Math.cos(a) * r, Y = 64 + Math.sin(a) * r, q = x.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, 'rgba(255,255,255,.17)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); }
    const m = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: this.t, a: { value: new CanvasTexture(c) }, alto: this.altoPx }, vertexShader: 'attribute vec2 f; uniform float t,alto; varying float v,s; void main(){ float e=fract(t*.14+f.x); vec3 p=position+vec3(sin(f.y*30.+e*3.)*.5*e+e*e*2.6,e*6.5,cos(f.y*20.+e*2.)*.5*e); v=smoothstep(0.,.10,e)*pow(1.-e,1.5); s=f.y; vec4 q=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=min(900.,(.9+e*4.4)*alto*projectionMatrix[1][1]/-q.z); }', fragmentShader: 'uniform sampler2D a; uniform float t; varying float v,s; void main(){ float k=s*6.28+t*.12; vec2 p=mat2(cos(k),-sin(k),sin(k),cos(k))*(gl_PointCoord-.5)+.5; gl_FragColor=vec4(mix(vec3(.62,.46,.52),vec3(.40,.46,.66),s),texture2D(a,p).a*v*.62);\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 4; this.grupo.add(m);
  }

  private llueve() {
    const n = 900, p = new Float32Array(n * 6), q = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = (azar(i) - .5) * 16, y = azar(i + .3) * 9, z = (azar(i + .6) - .5) * 16; p.set([x, y, z, x, y, z], i * 6); q.set([0, 1], i * 2); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('e', new BufferAttribute(q, 1));
    this.lluvia = new LineSegments(g, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { t: this.t, o: this.desplaza }, vertexShader: 'attribute float e; uniform float t; uniform vec3 o; varying float a; void main(){ vec3 p=position; p.y=mod(p.y-t*9.,9.)+e*.26; p.x+=e*.02; p.xz=mod(p.xz-o.xz+8.,16.)-8.+o.xz; vec4 q=viewMatrix*vec4(p,1.); a=(.05+.18*e)*smoothstep(.4,2.,-q.z)*(1.-smoothstep(6.,11.,-q.z)); gl_Position=projectionMatrix*q; }', fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(vec3(.75,.80,1.)*a,1.); }' })); this.lluvia.frustumCulled = false; this.lluvia.renderOrder = 6; this.grupo.add(this.lluvia);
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

  /** Sitúa la ciudad para que el robot, que no se mueve del origen, esté en `z` metros de la avenida. */
  mover(t: number, dt: number, z: number, cam: Vector3, vista?: PerspectiveCamera) {
    this.t.value = t; this.grupo.position.set(-this.carril, 0, -z); this.desplaza.value.copy(cam); this.grupo.updateMatrixWorld();
    const p = this.brillos.geometry.attributes['position'] as BufferAttribute;
    this.vida.mover(t, dt, z, vista, -this.carril); this.vida.autos.forEach((a, i) => { for (let k = 0; k < 4; k++) this.vida.faros(a, k, p, this.nBrillos + i * 4 + k); }); p.needsUpdate = true;
  }

  /** La luz que la calle deja sobre el robot, fotografiada una vez desde donde está parado. */
  iluminar(s: Scene, pm: PMREMGenerator) {
    // La misma escena con las luces a cero y sin el robot: reutiliza los sombreadores ya compilados.
    const ver = s.children.map((o) => o.visible), luz = s.children.map((o) => (o instanceof Light ? o.intensity : 0)), ei = s.environmentIntensity; s.environmentIntensity = 0;
    for (const o of s.children) if (o instanceof Light) o.intensity = 0; else o.visible = o === this.grupo; this.lluvia.visible = false; this.mover(3, 0, 0, new Vector3());
    this.entorno = pm.fromScene(s, 0, .3, 1100, { position: new Vector3(0, 1.3, 0) }).texture; this.lluvia.visible = true; s.environmentIntensity = ei; s.children.forEach((o, i) => { o.visible = ver[i]!; if (o instanceof Light) o.intensity = luz[i]!; });
  }

  /** Reflejo en el asfalto: la misma vista con el mundo cabeza abajo. */
  reflejar(r: WebGLRenderer, s: Scene, cam: PerspectiveCamera, ancho: number, alto: number, dpr: number) {
    const k = Math.min(1, 640 / Math.max(ancho, alto)), w = Math.round(ancho * k), h = Math.round(alto * k); if (this.espejo.width !== w || this.espejo.height !== h) this.espejo.setSize(w, h);
    this.uTam.value.set(ancho * dpr, alto * dpr); this.altoPx.value = h * .5;
    const c = this.espejoCam; c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; this.m.makeScale(1, -1, 1); c.matrixWorld.copy(this.m).multiply(cam.matrixWorld).multiply(this.m); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrix.elements[9]! *= -1; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const antes = r.getRenderTarget(); this.suelo.visible = this.lluvia.visible = false; r.setRenderTarget(this.espejo); r.clear(); r.render(s, c); r.setRenderTarget(antes); this.suelo.visible = this.lluvia.visible = true; this.altoPx.value = alto * dpr * .5;
  }
}
