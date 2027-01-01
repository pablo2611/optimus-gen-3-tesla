import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, LineSegments, LinearFilter, LinearMipmapLinearFilter,
  Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Points, Quaternion, Scene, ShaderMaterial, ShapeUtils, SphereGeometry, SRGBColorSpace, Texture, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, HalfFloatType,
} from 'three';
import { abrirGLB, pintura } from './material.ts';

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

export class Ciudad {
  readonly grupo = new Group(); readonly t = { value: 0 }; entorno: Texture | null = null;
  private atlas = new WebGLRenderTarget(2048, 2048, { generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  private espejo = new WebGLRenderTarget(512, 512, { type: HalfFloatType }); private espejoCam = new PerspectiveCamera(); private suelo!: Mesh; private uEspejo = { value: this.espejo.texture }; readonly pies = { value: [new Vector3(), new Vector3()] }; private uTam = { value: new Vector2(1, 1) };
  private autos!: InstancedMesh; private letreros!: InstancedMesh; private tabla: { x: number; z: number; v: number; taxi: boolean }[] = []; private brillos!: Points; private nBrillos = 0;
  private lluvia!: LineSegments; private desplaza = { value: new Vector3() }; readonly carril = 4.2;
  caja!: Mesh;
  private m = new Matrix4(); private q = new Quaternion(); private v = new Vector3(); private s = new Vector3(1, 1, 1);

  static async cargar(base: string): Promise<Ciudad> {
    const [d, piezas] = await Promise.all([fetch(`${base}modelo/times-square.json`).then((r) => r.json() as Promise<{ edificios: Casa[] }>), abrirGLB(`${base}modelo/calle.glb`, base)]);
    return new Ciudad(d.edificios, piezas);
  }

  private constructor(casas: Casa[], g: Map<string, BufferGeometry>) {
    this.cielo(); this.edificios(casas); this.pantallas(casas); this.pavimento(); this.mobiliario(casas, g); this.gente(); this.vapor(); this.llueve();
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
    const m = new ShaderMaterial({ side: 2, uniforms: { t: this.t }, vertexShader: 'attribute vec4 dat; varying vec4 vd; varying vec2 vu; varying vec3 vn,vp,vw; void main(){ vd=dat; vu=uv; vn=normal; vp=position; vec4 w=modelMatrix*vec4(position,1.); vw=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */`varying vec4 vd; varying vec2 vu; varying vec3 vn,vp,vw; uniform float t; ${COMUN}
      void main(){
        float s=vd.x, an=vd.y; vec3 col; vec3 luz=resplandor(vp,t); vec3 V=vw-cameraPosition; float dist=length(V); V/=dist;
        if(an<-1.5){ col=vec3(.030,.030,.040)*(.6+.5*ruido(vp.xz*.35)); }
        else if(an<-.5){ float d=step(.5,fract(vu.x/.9))*.35+.65; col=vec3(.30,.27,.23)*d*luz*.42; }
        else {
          bool vid=an>1955.; float aw=vid?1.55:(2.5+s*.9), ah=vid?3.9:3.45; float nw=max(1.,floor(vd.w/aw+.5)); vec2 c=vec2(vu.x/vd.w*nw,(vu.y-5.2)/ah); aw=vd.w/nw;
          vec2 id=floor(c), f=fract(c); vec2 hueco=vid?vec2(.465,.40):vec2(.185+.06*s,.285); vec2 fw=fwidth(c); vec2 q=abs(f-.5);
          float v=smoothstep(hueco.x+fw.x,hueco.x-fw.x,q.x)*smoothstep(hueco.y+fw.y,hueco.y-fw.y,q.y); float lejos=clamp(max(fw.x,fw.y)*1.3-.25,0.,1.); v=mix(v,hueco.x*hueco.y*4.,lejos);
          float r=az(id+s*97.), r2=az(id*1.7+s*31.); bool bajo=vu.y<5.2;
          // Muro
          vec3 tono=s<.34?vec3(.36,.17,.12):s<.7?vec3(.46,.41,.34):vec3(.30,.27,.26); if(vid) tono=vec3(.10,.11,.13);
          float gr=ruido(vu*vec2(.6,.25))*.35+ruido(vu*5.)*.25+.55; float lad=vid?1.:mix(.86+.14*step(.12,fract(vu.y*3.2))*step(.06,fract(vu.x*1.9+step(.5,fract(vu.y*1.6))*.5)),.95,clamp(dist/45.,0.,1.));
          float franja=vid?1.:(1.-.35*smoothstep(.06,.0,abs(f.y-.965)-.01)); float ladoL=.72+.28*abs(vn.x);
          vec3 muro=tono*gr*lad*franja*ladoL*luz*.62; muro*=1.-.55*smoothstep(hueco.x+.10,hueco.x,q.x)*smoothstep(hueco.y+.09,hueco.y,q.y)*(1.-v)*(vid?0.:1.);
          // Cuarto detrás del vidrio, por trazado de una caja
          vec3 T=normalize(cross(vec3(0,1,0),vn)); vec3 rd=vec3(dot(V,T),V.y,max(-dot(V,vn),.05)); vec3 ro=vec3((f-.5)*vec2(aw,ah),0.); vec3 caj=vec3(aw,ah,3.6+2.*r2)*vec3(.5,.5,1.);
          vec3 k=(sign(rd)*caj-ro)/rd; float d=min(min(k.x,k.y),k.z); vec3 h=ro+rd*d;
          vec3 pared=mix(vec3(1.,.72,.42),vec3(.80,.90,1.),step(.68,r2)); if(vid) pared=mix(vec3(1.,.88,.68),vec3(.78,.90,1.),step(.5,r2));
          float som=(k.y<k.x&&k.y<k.z)?(rd.y>0.?1.25:.35):(k.z<k.x?.75+.25*ruido(h.xy*1.3+r*40.):.55); som*=1.-.45*h.z/caj.z;
          float prende=step(vid?.58:.66,r)*step(.18,fract(r*7.3)); prende*=.55+.9*r2; if(fract(r*53.)>.985) prende*=step(.3,sin(t*9.+r*99.));
          vec3 dentro=pared*som*prende*.55; float cortina=vid?0.:step(f.y-.5,.29-fract(r*19.)*.45); dentro=mix(pared*prende*.11,dentro,mix(cortina,.6,lejos));
          float marco=vid?0.:max(smoothstep(.022+fw.y,.022-fw.y,abs(f.y-.5)),smoothstep(.014+fw.x,.014-fw.x,abs(f.x-.5))*step(.5,fract(s*13.)))*(1.-lejos); dentro*=1.-.85*marco;
          // Vidrio: devuelve cielo y pantallas
          vec3 R=reflect(V,vn); float fr=.06+.60*pow(1.-max(-dot(V,vn),0.),4.); vec3 cielo=mix(vec3(.10,.065,.06),vec3(.020,.026,.055),smoothstep(0.,.5,R.y)); float pan=step(.62,ruido(vec2(atan(R.x,R.z)*9.,vp.y*.06+R.y*7.)+s*9.)); cielo+=pan*exp(-vp.y*.016)*mix(vec3(.9,.16,.30),vec3(.18,.45,1.),ruido(vec2(vp.y*.05,s*50.+t*.15)))*.55;
          vec3 vidrio=dentro+cielo*fr*(vid?1.6:.9)*(1.-.7*marco);
          if(bajo){ float pz=vu.x/4.6, pf=fract(pz), pi=az(vec2(floor(pz),s*77.)); float fx=fwidth(pz); float vt=smoothstep(.04-fx,.04+fx,pf)*smoothstep(.96+fx,.96-fx,pf)*step(.5,vu.y)*step(vu.y,3.7); vec3 tc=mix(vec3(1.,.80,.52),pi>.7?vec3(.55,.80,1.):vec3(1.,.93,.84),pi); float ey=vu.y-.5; vec2 mq=vec2(vu.x/.82,0.); float mi=az(vec2(floor(mq.x),s*41.)),mf=abs(fract(mq.x)-.5)*.82; float alto=1.0+mi*.9; float an2=mix(.085,.19,smoothstep(.25,alto-.42,ey))*mix(1.,.55,smoothstep(alto-.44,alto-.34,ey)); float cu=smoothstep(an2+.02,an2-.02,mf)*step(ey,alto-.30)+smoothstep(.115,.095,length(vec2(mf,ey-alto+.17))); cu*=step(.60,mi); float est=(.30+.75*smoothstep(.2,3.1,ey))*(1.-.78*min(1.,cu))+.9*smoothstep(.05,.0,abs(ey-2.85))*step(.3,fract(vu.x*.9)); est*=.9+.2*ruido(vu*vec2(1.3,1.9)); col=mix(tono*.30*luz,tc*est*(pi>.18?.80:.05)+cielo*fr*.5,vt);
            float rot=step(3.95,vu.y)*step(vu.y,4.85)*step(.08,pf)*step(pf,.92); vec3 rc=pi<.33?vec3(1.,.13,.16):pi<.66?vec3(.16,.55,1.):vec3(1.,.70,.22); col=mix(col,rc*(.22+1.15*step(.50,ruido(vec2(vu.x*5.5,pi*20.)))*step(.22,fract(vu.x*2.6))*smoothstep(.42,.34,abs(vu.y-4.4))),rot*.8); }
          else col=mix(muro,vidrio,v);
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
    // Tráfico: la Séptima baja hacia el sur.
    for (let i = 0; i < 20; i++) this.tabla.push({ x: [-6.1, -2.7, -6.1, -2.7, -6.2][i % 5]! + (azar(i) - .5) * .3, z: 285 - i * 25 + azar(i + 40) * 9, v: 6.5 + (i % 2) * 1.6, taxi: azar(i + 9) < .62 });
    this.autos = serie('auto', this.tabla.map((a) => [a.x, 0, a.z, Math.PI])); this.letreros = serie('letrero', this.tabla.map((a) => [a.x, a.taxi ? 0 : -9, a.z, Math.PI])); this.autos.instanceMatrix.setUsage(DynamicDrawUsage); this.letreros.instanceMatrix.setUsage(DynamicDrawUsage);
    const neg = [new Color(.012, .013, .016), new Color(.35, .36, .38), new Color(.05, .08, .16), new Color(.28, .02, .02)]; this.autos.instanceColor = new InstancedBufferAttribute(new Float32Array(this.tabla.flatMap((a, i) => (a.taxi ? new Color(.92, .50, .012) : neg[i % 4]!).toArray())), 3);
    this.caja = new Mesh(g.get('caja')!, mat); this.caja.castShadow = true; this.caja.visible = false;
    // Halos: farolas y semáforos fijos; faros y pilotos siguen a los autos.
    const n = luces.length + this.tabla.length * 4, p = new Float32Array(n * 3), c = new Float32Array(n * 4); luces.forEach((l, i) => { p.set(l.slice(0, 3), i * 3); c.set([l[4], l[5], l[6], l[3]], i * 4); }); this.nBrillos = luces.length;
    this.tabla.forEach((_, i) => { for (let k = 0; k < 4; k++) c.set(k < 2 ? [1, .85, .62, 1.1] : [1, .05, .03, .62], (luces.length + i * 4 + k) * 4); });
    const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(p, 3).setUsage(DynamicDrawUsage)); b.setAttribute('c', new BufferAttribute(c, 4));
    this.brillos = new Points(b, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { alto: this.altoPx }, vertexShader: 'attribute vec4 c; varying vec3 k; uniform float alto; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); k=c.rgb*(.30+.5*exp(q.z*.02)); gl_Position=projectionMatrix*q; gl_Position.z-=.0006*gl_Position.w; gl_PointSize=min(420.,c.a*alto*projectionMatrix[1][1]/-q.z); }', fragmentShader: 'varying vec3 k; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-d),3.)*.75+pow(max(0.,1.-d*3.2),2.)*.9; gl_FragColor=vec4(k*a,1.);\n#include <colorspace_fragment>\n}' }));
    this.brillos.frustumCulled = false; this.brillos.renderOrder = 5; this.grupo.add(this.brillos);
  }
  private personas!: InstancedMesh; private paraguas!: InstancedMesh; private paseo: { x: number; z: number; v: number; e: number; f: number }[] = [];
  /** Peatones en las aceras y la plaza. Siempre a varios metros: bastan abrigo, piernas, cabeza y paraguas. */
  private gente() {
    const P: number[] = [], C: number[] = [], I: number[] = [];
    const torno = (q: [number, number][], ex: number, ez: number, ox: number, c: [number, number, number], lados = 12) => { const o = P.length / 3; q.forEach(([r, y]) => { for (let i = 0; i <= lados; i++) { const a = i / lados * Math.PI * 2; P.push(ox + Math.cos(a) * r * ex, y, Math.sin(a) * r * ez); C.push(...c); } }); for (let j = 0; j < q.length - 1; j++) for (let i = 0; i < lados; i++) { const a = o + j * (lados + 1) + i, b = a + lados + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } };
    const abrigo: [number, number, number] = [1, 1, 1], tela: [number, number, number] = [.10, .11, .15], piel: [number, number, number] = [.55, .38, .29];
    torno([[.001, .0], [.055, .01], [.06, .10], [.07, .45], [.085, .82]], 1, 1.15, .085, tela, 8); torno([[.001, .0], [.055, .01], [.06, .10], [.07, .45], [.085, .82]], 1, 1.15, -.085, tela, 8);
    torno([[.20, .62], [.215, .70], [.19, .95], [.185, 1.15], [.215, 1.36], [.19, 1.44], [.07, 1.50], [.055, 1.54]], 1, .62, 0, abrigo, 14); torno([[.001, 1.50], [.07, 1.53], [.095, 1.62], [.09, 1.71], [.05, 1.76], [.001, 1.775]], .9, 1.05, 0, piel, 12); torno([[.098, 1.64], [.10, 1.71], [.06, 1.775], [.001, 1.79]], .92, 1.07, 0, [.05, .035, .03], 12);
    torno([[.055, .72], [.05, 1.05], [.07, 1.38]], 1, 1, .245, abrigo, 8); torno([[.055, .72], [.05, 1.05], [.07, 1.38]], 1, 1, -.245, abrigo, 8);
    const cuerpo = (p: number[], c: number[], i: number[]) => { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('color', new Float32BufferAttribute(c, 3)); g.setIndex(i); g.computeVertexNormals(); return g; };
    const g1 = cuerpo([...P], [...C], [...I]); P.length = C.length = I.length = 0;
    torno([[.60, 1.90], [.50, 2.03], [.30, 2.13], [.02, 2.18], [.008, 2.25]], 1, 1, .12, abrigo, 8); torno([[.009, 1.12], [.009, 2.16]], 1, 1, .12, [.3, .3, .3], 5); const g2 = cuerpo([...P], [...C], [...I]);
    const N = 110; for (let i = 0; i < N; i++) { const s = azar(i * 1.3) > .45 ? 1 : -1, z = azar(i * 3.7) * 330 - 190; this.paseo.push({ x: s > 0 ? 11 + azar(i * 5.1) * 4 : -10.6 - azar(i * 5.1) * 4.4, z, v: (azar(i + 7) > .5 ? 1 : -1) * (.8 + azar(i + 21) * .6), e: .93 + azar(i + 3) * .14, f: azar(i + 77) * 6 }); }
    const m = new MeshStandardMaterial({ vertexColors: true, roughness: .8, side: 2, envMapIntensity: .55 }), ropa = ['#17191d', '#2b2f3a', '#5a2323', '#b9a98a', '#1d2f4a', '#3c3a36', '#7a7f86', '#0e0f12'], tapas = ['#0d0e11', '#0d0e11', '#8f1414', '#15181f', '#d8b21a', '#1a2c55'];
    this.personas = new InstancedMesh(g1, m, N); this.paraguas = new InstancedMesh(g2, m, N); this.paseo.forEach((_, i) => { this.personas.setColorAt(i, new Color(ropa[i % 8])); this.paraguas.setColorAt(i, new Color(tapas[(i * 5) % 6])); });
    for (const e of [this.personas, this.paraguas]) { e.frustumCulled = false; e.instanceMatrix.setUsage(DynamicDrawUsage); this.grupo.add(e); }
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
    const antes = r.getRenderTarget(), al = r.getClearAlpha(), cl = r.getClearColor(new Color()), auto = r.autoClear, som = r.shadowMap.enabled; r.autoClear = false; r.shadowMap.enabled = false;
    const T = this.atlas; T.scissorTest = true; const casilla = (i: number) => { const x = (i % 4) * 512, y = Math.floor(i / 4) * 512; T.viewport.set(x, y, 512, 512); T.scissor.set(x, y, 512, 512); r.setRenderTarget(T); };
    if (retrato) for (let n = 0; n < 8; n++) { const q = retrato(n); casilla(n * 2 + (Math.floor(n / 2) % 2)); r.setClearColor(q.fondo, 1); r.clear(); r.render(q.escena, q.cam); }
    const tx = new CanvasTexture(lienzo); tx.colorSpace = SRGBColorSpace; const s = new Scene(), c = new PerspectiveCamera(), m = new ShaderMaterial({ depthTest: false, uniforms: { a: { value: tx }, n: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D a; uniform float n; varying vec2 u; void main(){ gl_FragColor=texture2D(a,vec2((u.x+mod(n,4.))*.25,1.-(floor(n/4.)+1.-u.y)*.5)); }' }); const q = new Mesh(new PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q);
    for (let n = 0; n < 8; n++) { casilla(n * 2 + 1 - (Math.floor(n / 2) % 2)); m.uniforms['n']!.value = n; r.render(s, c); }
    T.scissorTest = false; T.viewport.set(0, 0, 2048, 2048); T.scissor.set(0, 0, 2048, 2048); r.setRenderTarget(antes); r.setClearColor(cl, al); r.autoClear = auto; r.shadowMap.enabled = som; tx.dispose(); m.dispose();
  }

  /** Sitúa la ciudad para que el robot, que no se mueve del origen, esté en `z` metros de la avenida. */
  mover(t: number, dt: number, z: number, cam: Vector3) {
    this.t.value = t; this.grupo.position.set(-this.carril, 0, -z); this.desplaza.value.copy(cam); this.grupo.updateMatrixWorld();
    const p = this.brillos.geometry.attributes['position'] as BufferAttribute;
    this.tabla.forEach((a, i) => {
      a.z -= a.v * dt; if (a.z < z - 190) a.z += 420; else if (a.z > z + 240) a.z -= 420;
      this.m.makeRotationY(Math.PI).setPosition(a.x, 0, a.z); this.autos.setMatrixAt(i, this.m); this.letreros.setMatrixAt(i, this.m.setPosition(a.x, a.taxi ? 0 : -9, a.z));
      const o = this.nBrillos + i * 4; for (let k = 0; k < 4; k++) p.setXYZ(o + k, a.x + (k % 2 ? .6 : -.6), k < 2 ? .68 : .84, a.z + (k < 2 ? -2.5 : 2.48));
    });
    const Y = this.v.set(0, 1, 0).clone(); this.paseo.forEach((a, i) => {
      a.z += a.v * dt; if (a.z < z - 190) a.z += 330; else if (a.z > z + 140) a.z -= 330; const paso = t * 7.2 * Math.abs(a.v) + a.f;
      this.m.compose(this.v.set(a.x + Math.sin(t * .2 + a.f) * .3, Math.abs(Math.sin(paso)) * .035, a.z), this.q.setFromAxisAngle(Y, (a.v > 0 ? 0 : Math.PI) + Math.sin(paso) * .06), this.s.setScalar(a.e)); this.personas.setMatrixAt(i, this.m); if (azar(i + 13) > .62) this.m.scale(this.s.setScalar(0)); this.paraguas.setMatrixAt(i, this.m);
    }); this.s.setScalar(1); this.personas.instanceMatrix.needsUpdate = this.paraguas.instanceMatrix.needsUpdate = true;
    p.needsUpdate = true; this.autos.instanceMatrix.needsUpdate = true; this.letreros.instanceMatrix.needsUpdate = true;
  }

  /** La luz que la calle deja sobre el robot, fotografiada una vez desde donde está parado. */
  iluminar(r: WebGLRenderer) {
    const padre = this.grupo.parent, s = new Scene(), pm = new PMREMGenerator(r), v = this.grupo.visible; this.grupo.visible = true; this.lluvia.visible = false; s.add(this.grupo); this.mover(3, 0, 0, new Vector3());
    this.entorno = pm.fromScene(s, 0, .3, 1100, { position: new Vector3(0, 1.3, 0) }).texture; pm.dispose(); this.lluvia.visible = true; this.grupo.visible = v; padre?.add(this.grupo);
  }

  /** Reflejo en el asfalto: la misma vista con el mundo cabeza abajo. */
  reflejar(r: WebGLRenderer, s: Scene, cam: PerspectiveCamera, ancho: number, alto: number, dpr: number) {
    const k = Math.min(1, 640 / Math.max(ancho, alto)), w = Math.round(ancho * k), h = Math.round(alto * k); if (this.espejo.width !== w || this.espejo.height !== h) this.espejo.setSize(w, h);
    this.uTam.value.set(ancho * dpr, alto * dpr); this.altoPx.value = h * .5;
    const c = this.espejoCam; c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; this.m.makeScale(1, -1, 1); c.matrixWorld.copy(this.m).multiply(cam.matrixWorld).multiply(this.m); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrix.elements[9]! *= -1; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const antes = r.getRenderTarget(); this.suelo.visible = this.lluvia.visible = false; r.setRenderTarget(this.espejo); r.clear(); r.render(s, c); r.setRenderTarget(antes); this.suelo.visible = this.lluvia.visible = true; this.altoPx.value = alto * dpr * .5;
  }
}
