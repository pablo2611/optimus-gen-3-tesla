import { AnimationMixer, type Bone, LinearMipmapLinearFilter, LoopPingPong, MeshStandardMaterial, type Object3D, SkinnedMesh, SRGBColorSpace, type Texture, TextureLoader, Vector3, type WebGLRenderer } from 'three';
import { abrirPersona } from './material.ts';

/** Cuánto baja el párpado superior y sube el inferior, en el espacio de la cabeza y en centímetros. */
const ARRIBA = new Vector3(-1.13, .286, 0), ABAJO = new Vector3(.16, 0, 0);

const lee = async (url: string, color: boolean): Promise<Texture> => { const t = await new TextureLoader().loadAsync(url); if (color) t.colorSpace = SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter; return t; };

/** Piel, pelo, ropa y ojos en un solo material. El canal alfa de la textura dice qué es cada punto. */
function material(color: Texture, relieve: Texture) {
  const m = new MeshStandardMaterial({ map: color, roughness: .8, side: 2, alphaTest: .4 }), luz = { value: new Vector3() }, fuerza = { value: 0 };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uRel: { value: relieve }, uLuz: luz, uFue: fuerza });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 color; varying float vOcl; varying vec3 vMundo;').replace('#include <project_vertex>', '#include <project_vertex>\nvOcl=color.r; vMundo=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vOcl; varying vec3 vMundo; uniform sampler2D uRel; uniform vec3 uLuz; uniform float uFue; float piel,pelo,ojo,cerca; vec3 nLisa,tHebra;
      float az3(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float gr(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(az3(i),az3(i+vec2(1.,0.)),f.x),mix(az3(i+vec2(0.,1.)),az3(i+vec2(1.,1.)),f.x),f.y); }`)
      .replace('#include <map_fragment>', `vec4 tx=texture2D(map,vMapUv); float k=tx.a*255., mec=step(.6667,vMapUv.x)*step(.6,vMapUv.y); ojo=smoothstep(228.,246.,k)*(1.-mec); piel=smoothstep(182.,206.,k)*(1.-ojo)*(1.-mec); pelo=max(mec,1.-smoothstep(134.,160.,k));
        diffuseColor.rgb=tx.rgb; diffuseColor.a=mec>.5?tx.a:1.; cerca=1.-smoothstep(1.2,3.4,length(vMundo-cameraPosition));`)
      .replace('#include <roughnessmap_fragment>', `float lum=dot(tx.rgb,vec3(.3,.6,.1)); float roughnessFactor=mix(mix(.88,mix(.82,.56,smoothstep(.10,.35,lum)),pelo),.52,piel); roughnessFactor=mix(roughnessFactor,.07,ojo);`)
      .replace('#include <normal_fragment_maps>', `nLisa=normal; {
        vec3 p0=-vViewPosition, e0=dFdx(p0), e1=dFdy(p0); vec2 a0=dFdx(vMapUv), a1=dFdy(vMapUv); vec3 q0=cross(e1,normal), q1=cross(normal,e0); vec3 T=q0*a0.x+q1*a1.x, B=q0*a0.y+q1*a1.y; float dd=max(dot(T,T),dot(B,B)); float es=dd==0.?0.:inversesqrt(dd); T*=es; B*=es;
        vec2 r=vec2(texture2D(uRel,vec2(vMapUv.x*.5,vMapUv.y)).g,texture2D(uRel,vec2(vMapUv.x*.5+.5,vMapUv.y)).g)*2.-1.; r*=(1.-step(.6667,vMapUv.x)*step(.6,vMapUv.y))*(1.-ojo)*mix(1.2,.72,piel);
        // Detalle que la foto no alcanza: poros en la piel y trama en la tela. Solo de cerca.
        if(cerca>.01){ vec2 g=vMapUv*vec2(1536.,2560.); vec2 po=vec2(gr(g*1.1)-gr(g*1.1+vec2(.7,0.)),gr(g*1.1)-gr(g*1.1+vec2(0.,.7)))*.09; vec2 tr=vec2(sin(g.x*2.6),sin(g.y*2.6))*.10; r+=cerca*(po*piel+tr*(1.-piel)*(1.-pelo)*(1.-ojo)); }
        normal=normalize(T*r.x-B*r.y+normal*sqrt(max(.05,1.-dot(r,r)))); tHebra=normalize(B+T*.0001); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 V=normalize(vViewPosition); vec3 alb=diffuseColor.rgb*RECIPROCAL_PI;
        #if NUM_DIR_LIGHTS > 0
          for(int i=0;i<NUM_DIR_LIGHTS;i++){ vec3 L=directionalLights[i].direction, C=directionalLights[i].color; float a=dot(normal,L), b=dot(nLisa,L);
            // Luz que entra en la piel y sale más roja: suaviza el borde entre luz y sombra.
            vec3 w=vec3(.42,.16,.10), n=mix(vec3(a),vec3(b),vec3(.75,.35,.2)), sub=pow(clamp((n+w)/(1.+w),0.,1.),vec3(1.35)); reflectedLight.directDiffuse+=piel*alb*C*(sub-max(a,0.))*.92;
            // Brillo a lo largo de la hebra, en dos lóbulos.
            vec3 H=normalize(L+V); float d1=dot(normalize(tHebra+normal*(.10+.35*(lum-.3))),H), d2=dot(normalize(tHebra-normal*.16),H); float h=pow(max(0.,1.-d1*d1),60.)*.16+pow(max(0.,1.-d2*d2),18.)*.35*(.2+lum); reflectedLight.directSpecular+=pelo*h*C*smoothstep(-.25,.4,b)*(.12+diffuseColor.rgb)*.34*(1.-.6*step(.6667,vMapUv.x)); }
        #endif
          // La pantalla del teléfono ilumina un poco la cara.
          vec3 D=uLuz-vMundo; float r2=dot(D,D); vec3 ld=normalize((viewMatrix*vec4(D,0.)).xyz); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.80,.92,1.10)*uFue*max(0.,dot(normal,ld))/(r2*9.+.35);
          float fr=pow(1.-saturate(dot(normal,V)),4.); reflectedLight.indirectDiffuse+=diffuseColor.rgb*(1.-piel)*(1.-ojo)*fr*.35; }`)
      .replace('#include <aomap_fragment>', `{ float o=mix(vOcl,sqrt(vOcl),ojo); vec3 oc=mix(vec3(o),pow(vec3(o),vec3(.72,1.,1.08)),piel); reflectedLight.indirectDiffuse*=oc; reflectedLight.indirectSpecular*=oc*oc*mix(1.,.6,piel)*mix(1.,.45,pelo); reflectedLight.directDiffuse*=mix(vec3(1.),oc,.55); reflectedLight.directSpecular*=mix(1.,o,.6); }`);
  };
  m.customProgramCacheKey = () => 'persona'; return { m, luz, fuerza };
}

/** Quien fotografía al robot: esqueleto, parpadeo, respiración y la mirada puesta en el teléfono. */
export class Persona {
  readonly telefono: Object3D | undefined; private mezcla: AnimationMixer; private mat: ReturnType<typeof material>; private parpados: { b: Bone; p: Vector3; d: Vector3 }[] = []; private pecho: Object3D | undefined; private mallas: SkinnedMesh[] = []; private reloj = 0; private espera = 1; private cierre = 1; private v = new Vector3();

  static async cargar(base: string, k: number): Promise<Persona> {
    const B = `${base}modelo/persona${k}`, [g, c, n] = await Promise.all([abrirPersona(`${B}.glb`, base), lee(`${B}.webp`, true), lee(`${B}-n.webp`, false)]); return new Persona(g.escena, g.clips, c, n, `${B}-g.webp`);
  }

  private constructor(readonly raiz: Object3D, clips: Awaited<ReturnType<typeof abrirPersona>>['clips'], color: Texture, relieve: Texture, private grande: string) {
    this.mat = material(color, relieve); raiz.traverse((o) => { if (o instanceof SkinnedMesh) { o.material = this.mat.m; o.frustumCulled = false; this.mallas.push(o); } }); this.mallas.sort((a, b) => b.geometry.index!.count - a.geometry.index!.count); this.nivel(false);
    const hueso = (n: string) => raiz.getObjectByName(`Bip01_${n}`) as Bone | undefined; this.telefono = raiz.getObjectByName('telefono'); this.pecho = hueso('Spine2');
    for (const l of ['R', 'L']) for (const [n, d] of [['Top', ARRIBA], ['Bottom', ABAJO]] as const) { const b = hueso(`${l}EyeBlink${n}`); if (b) this.parpados.push({ b, p: b.position.clone(), d }); }
    this.mezcla = new AnimationMixer(raiz); for (const c of clips) { const a = this.mezcla.clipAction(c); a.loop = LoopPingPong; a.play(); } // el cuerpo y el teléfono van en pistas separadas
  }

  empieza(t: number, ritmo: number) { this.mezcla.timeScale = .1 * ritmo; this.reloj = t; this.espera = 1 + t % 3; this.mezcla.update(t); }

  /** La malla completa solo se dibuja de cerca; el reflejo y los teléfonos usan siempre la ligera. */
  nivel(cerca: boolean) { this.mallas.forEach((m, i) => (m.visible = (i === 0) === cerca)); }

  mover(dt: number) {
    this.mezcla.update(dt); this.reloj += dt; if ((this.espera -= dt) < 0) { this.cierre = 0; this.espera = Math.random() < .18 ? .32 : 2.2 + Math.random() * 3.6; }
    // Un parpadeo dura unas dos décimas: cierra deprisa y abre más despacio.
    this.cierre = Math.min(1, this.cierre + dt / .22); const c = this.cierre < .35 ? this.cierre / .35 : 1 - (this.cierre - .35) / .65;
    for (const q of this.parpados) q.b.position.copy(q.p).addScaledVector(q.d, c);
    if (this.pecho) { const r = 1 + .011 * Math.sin(this.reloj * 1.55); this.pecho.scale.set(1, r, 1); }
    if (this.telefono) { this.telefono.getWorldPosition(this.v); this.mat.luz.value.copy(this.v); this.mat.fuerza.value = .22; }
  }

  /** Cambia la ropa y la piel por las de alta resolución cuando la página ya está lista. */
  async afinar(r: WebGLRenderer) { const t = await lee(this.grande, true); r.initTexture(t); const antes = this.mat.m.map; this.mat.m.map = t; antes?.dispose(); }
}
