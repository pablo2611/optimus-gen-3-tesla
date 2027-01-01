import { BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector3 } from 'three';
import { acabado } from './material.ts';

/** Chispas donde encaja cada pieza y una onda que recorre el robot cuando un sistema queda completo. */
export class Efectos {
  readonly puntos: Points; private n = 260; private p = new Float32Array(this.n * 3); private v = new Float32Array(this.n * 3); private e = new Float32Array(this.n); private i = 0; private onda = 9; alto = { value: 800 };
  constructor() {
    const g = new BufferGeometry(); this.p.fill(-9); g.setAttribute('position', new BufferAttribute(this.p, 3)); g.setAttribute('e', new BufferAttribute(this.e, 1));
    this.puntos = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { alto: this.alto }, vertexShader: 'attribute float e; uniform float alto; varying float v; void main(){ v=e; vec4 q=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; gl_PointSize=e<=0.?0.:(.003+.0065*e)*alto*projectionMatrix[1][1]/-q.z; }', fragmentShader: 'varying float v; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.2,d)*min(1.,v*2.); gl_FragColor=vec4(mix(vec3(1.,.42,.06),vec3(1.,.95,.78),smoothstep(.3,.9,v)),a);\n#include <colorspace_fragment>\n}' }));
    this.puntos.frustumCulled = false; this.puntos.renderOrder = 7;
  }
  chispa(c: Vector3, n = 9) {
    for (let k = 0; k < n; k++) { const j = this.i++ % this.n, a = Math.random() * 6.283, b = Math.random() * 2 - 1, r = Math.sqrt(1 - b * b), f = .5 + Math.random() * 1.5; c.toArray(this.p, j * 3); this.v.set([Math.cos(a) * r * f, b * f + .7, Math.sin(a) * r * f], j * 3); this.e[j] = .7 + Math.random() * .3; }
  }
  ondaNueva() { this.onda = 0; }
  paso(dt: number) {
    let vivas = false; for (let j = 0; j < this.n; j++) { if (this.e[j]! <= 0) continue; vivas = true; this.e[j]! -= dt * 1.7; this.v[j * 3 + 1]! -= 5.5 * dt; for (let k = 0; k < 3; k++) this.p[j * 3 + k]! += this.v[j * 3 + k]! * dt; if (this.p[j * 3 + 1]! < .005) { this.p[j * 3 + 1] = .005; this.v[j * 3 + 1]! *= -.4; } }
    this.puntos.visible = vivas; if (vivas) { this.puntos.geometry.attributes['position']!.needsUpdate = true; this.puntos.geometry.attributes['e']!.needsUpdate = true; }
    this.onda += dt * 1.9; acabado.pulso.value = this.onda < 2.4 ? this.onda : -9;
  }
}
