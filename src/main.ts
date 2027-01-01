import '@fontsource-variable/hubot-sans/wdth.css';
import '@fontsource-variable/mona-sans/wght.css';
import './estilo.css';
import { Color, Vector3 } from 'three';
import { Escena, TOMAS } from './escena.ts';
import { Rig, QUIETO, type Gesto, type Pieza } from './rig.ts';
import { cargarMotor } from './motor.ts';
import { Audio3 } from './audio.ts';
import { IDS, TEXTOS, nombrePieza, type Idioma } from './textos.ts';
import { historia, fuentes } from './plantilla.ts';

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const BASE = import.meta.env.BASE_URL;
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Papel de fondo por sistema: rojo energía, acero estructura, latón husillos, salvia suelo, cobalto brazo, piel tacto, noche visión, niebla carcasa.
const PAPEL: [fondo: string, palabra: string, tinta: string][] = [
  ['#c4281b', '#e04a35', '#fff6ef'], ['#a51d14', '#c03a2a', '#fff6ef'], ['#8d9ba1', '#a5b2b7', '#0e1518'], ['#c9933b', '#dcae5d', '#1a1206'], ['#aebda6', '#c3d0bc', '#111a10'],
  ['#2748a0', '#3d61bf', '#f3f6ff'], ['#e6b19b', '#f1c8b6', '#23110a'], ['#14213d', '#253963', '#eef3ff'], ['#c8cfd3', '#dde2e4', '#10161a'], ['#c4281b', '#e04a35', '#fff6ef'], ['#d6dadb', '#e8eaea', '#10161a'],
];
const C = PAPEL.map((p) => p.map((h) => new Color(h)) as [Color, Color, Color]);
const fija = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mez = (a: number, b: number, t: number) => a + (b - a) * t;

const guardado = (() => { try { return localStorage.getItem('idioma'); } catch { return null; } })();
const pedido = new URLSearchParams(location.search).get('lang') ?? guardado ?? navigator.language;
let L: Idioma = pedido.toLowerCase().startsWith('es') ? 'es' : 'en';
const audio = new Audio3(BASE);
const est = { separar: 0, manos: .12, mano: -1, piel: true, caminar: false, agachar: false, giro: 0, vgiro: 0 };
let secs: HTMLElement[] = [], topes: number[] = [], altos: number[] = [], rig: Rig | null = null, auto = false, palabras: HTMLElement[] = [];

/* ── Textos e idioma ── */
const SILUETA: Record<string, string> = {
  cabeza: '<rect x="21" y="2" width="14" height="19" rx="7"/>', pecho: '<path d="M16 25h24l-3 27H19z"/>', brazo: '<path d="M8 26h6v25H8zM42 26h6v25h-6z"/>', mano: '<path d="M7 54h7v24H7zM42 54h7v24h-7z"/>',
  pelvis: '<path d="M18 55h20v11H18z"/>', pierna: '<path d="M17 69h10v46H17zM29 69h10v46H29z"/>', pie: '<path d="M14 118h13v8H14zM29 118h13v8H29z"/>',
};
function escribir(primera = false) {
  const T = TEXTOS[L]; document.documentElement.lang = L;
  if (!primera || L !== 'es') { document.title = T.titulo; $('meta[name=description]').setAttribute('content', T.descripcion); $('#historia').innerHTML = historia(L); $('#fuentes').innerHTML = fuentes(L); }
  document.querySelectorAll<HTMLElement>('[data-t]').forEach((e) => (e.textContent = T.ui[e.dataset['t'] as 'saltar']));
  $('#idioma').textContent = T.ui.otroIdioma; $('#idioma').lang = L === 'es' ? 'en' : 'es';
  $('#partes').setAttribute('aria-label', T.ui.partes);
  $('#partes').innerHTML = `<svg viewBox="0 0 56 130">${Object.entries(SILUETA).map(([k, d]) => `<a href="#${k}" data-parte="${k}" aria-label="${T.capitulos[IDS.indexOf(k as 'pie')]!.palabra}">${d}</a>`).join('')}</svg>`;
  $('#palabras').innerHTML = T.capitulos.map((c) => `<span>${c.palabra}</span>`).join(''); palabras = [...document.querySelectorAll<HTMLElement>('#palabras span')];
  botones(); enlazar(); medir();
}
function botones() {
  const u = TEXTOS[L].ui, s = $('#sonido'), a = $('#auto');
  s.setAttribute('aria-pressed', String(audio.activo)); s.querySelector('span')!.textContent = audio.activo ? u.sonidoNo : u.sonidoSi;
  a.setAttribute('aria-pressed', String(auto)); a.querySelector('span')!.textContent = auto ? u.pausar : u.reproducir;
}
function enlazar() {
  secs = [...document.querySelectorAll<HTMLElement>('.cap')];
  document.querySelector('[data-accion=empezar]')?.addEventListener('click', async () => { await audio.poner(true); dicho = -1; ponerAuto(true); });
  document.querySelectorAll<HTMLInputElement>('[data-control]').forEach((e) => {
    const k = e.dataset['control'] as 'separar' | 'manos' | 'mano'; if (est[k] >= 0) e.value = String(est[k] * 100);
    const f = () => e.style.setProperty('--v', `${e.value}%`); f(); e.addEventListener('input', () => { est[k] = +e.value / 100; f(); });
  });
  document.querySelectorAll<HTMLElement>('[data-llave]').forEach((e) => {
    const k = e.dataset['llave'] as 'piel' | 'caminar' | 'agachar'; e.setAttribute('aria-pressed', String(est[k]));
    e.addEventListener('click', () => { est[k] = !est[k]; if (est[k] && k === 'caminar') est.agachar = false; if (est[k] && k === 'agachar') est.caminar = false; document.querySelectorAll<HTMLElement>('[data-llave]').forEach((b) => b.setAttribute('aria-pressed', String(est[b.dataset['llave'] as 'piel']))); });
  });
  elegir(rig?.elegida ?? null);
}
function elegir(p: Pieza | null) { if (rig) rig.elegida = p; const e = document.querySelector('[data-pieza]'); if (e) e.textContent = p ? nombrePieza(p.n.startsWith('antebrazo_d') || p.n.startsWith('antebrazo_f') ? 'antebrazo_' : p.n, TEXTOS[L]) : TEXTOS[L].ui.ayuda; }

function medir() {
  escena?.medir(); topes = secs.map((s) => s.offsetTop); altos = secs.map((s) => s.offsetHeight);
  const ancho = innerWidth, max = ancho < 820 ? 92 : 125;
  for (const p of palabras) { p.style.fontSize = '100px'; p.style.fontStretch = `${max}%`; const w = p.offsetWidth; p.style.fontSize = `${Math.min(100 * ancho * .965 / w, innerHeight * .86)}px`; p.dataset['max'] = String(max); }
}
/** Posición en la historia: capítulo entero + avance de 0 a 1. */
function donde(y: number): [number, number] {
  let i = 0; while (i < secs.length - 1 && y >= topes[i + 1]! - innerHeight * .5) i++;
  const ini = i === 0 ? 0 : topes[i]! - innerHeight * .5, fin = i < secs.length - 1 ? topes[i + 1]! - innerHeight * .5 : topes[i]! + altos[i]! - innerHeight;
  return [i, Math.min(1, Math.max(0, (y - ini) / Math.max(1, fin - ini)))];
}

/* ── Recorrido automático ── */
let posAuto = 0;
function ponerAuto(si: boolean) { auto = si; posAuto = scrollY; if (si && donde(scrollY)[0] >= 10) { posAuto = 0; scrollTo(0, 0); } botones(); }
for (const ev of ['wheel', 'touchmove'] as const) addEventListener(ev, () => auto && ponerAuto(false), { passive: true });
addEventListener('keydown', (e) => { if (auto && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', 'Escape'].includes(e.key)) ponerAuto(false); });
$('#auto').addEventListener('click', () => ponerAuto(!auto));
$('#sonido').addEventListener('click', async () => { await audio.poner(!audio.activo); dicho = -1; botones(); });
$('#idioma').addEventListener('click', () => {
  const [i, p] = donde(scrollY); L = L === 'es' ? 'en' : 'es'; try { localStorage.setItem('idioma', L); } catch { /* sin almacenamiento */ }
  escribir(); const ini = i === 0 ? 0 : topes[i]! - innerHeight * .5, fin = i < 10 ? topes[i + 1]! - innerHeight * .5 : topes[i]! + altos[i]! - innerHeight; scrollTo(0, ini + (fin - ini) * p); posAuto = scrollY; dicho = -1;
});
$('#partes').addEventListener('click', (e) => { const a = (e.target as Element).closest('a'); if (!a) return; e.preventDefault(); ponerAuto(false); const i = IDS.indexOf(a.getAttribute('data-parte') as 'pie'); scrollTo({ top: topes[i]! + (altos[i]! - innerHeight) * .62, behavior: calmo ? 'auto' : 'smooth' }); });

/* ── Escena ── */
let escena: Escena | null = null, dicho = -1, quieto = 0;
try { escena = new Escena($<HTMLCanvasElement>('#lienzo')); } catch { document.body.classList.add('sin3d'); $('#carga').textContent = TEXTOS[L].ui.sin3d; }
escribir(true);
addEventListener('resize', medir); document.fonts.ready.then(medir);

const gesto: Gesto = { ...QUIETO }; const obj = new Vector3(), fin = new Vector3(), ini = new Vector3(), pr = new Vector3(), fondo = new Color(), pal = new Color(), tinta = new Color();
const cuerpo = { camina: 0, agacha: 0, vivo: 0, planta: 0 };

async function arrancar(e: Escena) {
  const c = $('#carga'), T = () => TEXTOS[L].ui; c.textContent = T().cargando;
  const [motor, r] = await Promise.all([cargarMotor(`${BASE}modelo/motor.wasm`), Rig.cargar(BASE, (p) => { c.style.setProperty('--p', String(p)); })]);
  rig = r; e.s.add(r.malla); c.hidden = true; document.body.classList.add('listo');
  let antes = performance.now(), t = 0, ys = scrollY, camino = 0, primera = true;
  const objetivo = (i: number, v: Vector3) => i === 6 ? v.setFromMatrixPosition(r.junta('medio0_L').matrixWorld).add(pr.set(0, .0, -.03)) : v.fromArray(TOMAS[i]!.en);

  const cuadro = (ahora: number) => {
    const real = (ahora - antes) / 1000, dt = Math.min(.1, real) || .016; antes = ahora; t += dt;
    if (auto) { const [k] = donde(posAuto); posAuto += (altos[k]! / (k === 0 ? 14 : 15.5)) * dt; if (donde(posAuto)[0] >= 10) { scrollTo({ top: topes[10]!, behavior: 'smooth' }); ponerAuto(false); } else scrollTo(0, posAuto); }
    ys = calmo || primera ? scrollY : mez(ys, scrollY, 1 - Math.exp(-dt * 8)); const [i, p] = donde(scrollY), [si, sp] = donde(ys);
    const S = topes[10]! + altos[10]!; document.body.classList.toggle('enfuentes', scrollY > S - innerHeight * .8);

    // Narración al asentarse en un capítulo.
    quieto = i === dicho ? 0 : quieto + dt; if (i !== dicho && quieto > .3) { dicho = i; void audio.decir(L, i); }
    audio.ambiente(i >= 9 ? 1 : 0);

    // Metas de ensamblaje: cada pieza tiene su turno dentro del capítulo.
    for (const q of r.piezas) { const cap = q.cap; motor.metas[q.i] = cap === 20 ? 1 : i === 10 ? 1 - est.separar : i > cap ? 1 : i === cap ? (p > .10 + .46 * q.turno ? 1 : 0) : 0; }
    if (primera || calmo) { motor.pos.set(motor.metas); motor.vel.fill(0); } else audio.encaje(motor.x.muelles(r.piezas.length, dt));

    // Cuerpo.
    const s = (k: keyof typeof cuerpo, v: number, vel = 2.6) => { cuerpo[k] = primera ? v : mez(cuerpo[k], v, 1 - Math.exp(-dt * vel)); };
    s('camina', (i === 9 && p > .2) || (i === 10 && est.caminar) ? 1 : 0); s('agacha', i === 3 ? fija(.60, .74, p) * (1 - fija(.84, .97, p)) : i === 10 && est.agachar ? 1 : 0, 6); s('vivo', calmo ? 0 : i >= 9 ? 1 : 0); s('planta', i === 10 && !est.caminar && est.separar < .04 ? 1 : 0, 4);
    motor.x.marcha(t, cuerpo.camina, cuerpo.agacha, cuerpo.vivo, .36); camino += cuerpo.camina * .36 * .78 / .6 * dt; r.planta = cuerpo.planta; r.luz.value = mez(r.luz.value, i === 0 ? .5 : i >= 9 ? 1 : i === 7 && p > .6 ? .7 : .12, 1 - Math.exp(-dt * 2));
    const g: Gesto = { ...QUIETO };
    if (i === 5) { const a = fija(.55, .75, p); g.brazoL = -.5 * a; g.abreL = .5 * a; g.codoL = .9 * a; }
    if (i === 6) { g.codoL = 1.28; g.brazoL = -.1; g.giroL = .55; g.manoL = est.mano >= 0 ? est.mano : p > .6 ? .5 - .5 * Math.cos((p - .6) / .4 * Math.PI * 2) : .08; }
    if (i === 7) { g.cabezaY = .22 * Math.sin(t * .6) * fija(.6, .8, p); g.cabezaX = .05 * Math.sin(t * .43); }
    if (i === 10) { const k = cuerpo.planta; g.codoL = 1.02 * k; g.brazoL = -.42 * k; g.giroL = 1.5 * k; g.abreL = .05 * k; g.manoL = Math.max(est.manos * (1 - k), .34 * k); g.manoR = est.manos; g.cabezaY = .3 * k; g.cabezaX = .2 * k; }
    for (const k of Object.keys(gesto) as (keyof Gesto)[]) gesto[k] = primera ? g[k] : mez(gesto[k], g[k], 1 - Math.exp(-dt * (k.startsWith('mano') ? 14 : 4)));
    r.postura(motor, gesto);
    r.colocar(motor.pos, calmo ? 0 : t, primera ? 9 : dt, (q) => (i === 0 ? (p > .8 && q.cap !== 1 ? 0 : 1) : q.cap === 8 && i === 10 && !est.piel ? 0 : i === 6 && p > .03 && p < .97 && !r.brazoIzq(q.j) ? 0 : q.cap <= i ? 1 : 0));

    // Cámara: entra al encuadre en el primer tercio y luego gira despacio.
    const B = TOMAS[si]!, A = TOMAS[Math.max(0, si - 1)]!; const k = si === 0 ? 1 : fija(0, .30, sp); objetivo(Math.max(0, si - 1), ini); objetivo(si, fin); obj.lerpVectors(ini, fin, k);
    const azA = A.az + (A.gira ?? 0); let azB = B.az + (B.gira ?? 0) * sp; azB += Math.round((azA - azB) / 360) * 360; if (i === 10) { est.giro += est.vgiro * dt; est.vgiro *= Math.exp(-dt * 3); } else est.giro = mez(est.giro, 0, 1 - Math.exp(-dt * 4));
    e.encuadrar(obj, mez(A.d, B.d, k) * (1 + .22 * Math.sin(Math.PI * k) * (si > 0 && si < 8 ? 1 : 0)) * (i === 10 ? 1 + est.separar * .22 : 1), mez(azA, azB, k) + est.giro, mez(A.el, B.el, k), 0);

    // Papel, palabra y tinta.
    const f = si === 0 ? 1 : fija(0, .16, sp), a = C[Math.max(0, si - 1)]!, b = C[si]!; fondo.lerpColors(a[0], b[0], f); pal.lerpColors(a[1], b[1], f); tinta.copy(f > .5 ? b[2] : a[2]);
    const D = document.documentElement.style; D.setProperty('--fondo', fondo.getStyle()); D.setProperty('--palabra', pal.getStyle()); D.setProperty('--tinta', tinta.getStyle()); document.body.classList.toggle('claro', tinta.r > .5);
    e.tono(fondo, tinta.r > .5 ? 1 : 0); e.piso(camino, cuerpo.camina);
    palabras.forEach((w, n) => {
      const o = n === si ? (n === 0 ? 1 : fija(.02, .16, sp)) * (n === 10 ? 1 : 1 - fija(.94, 1, sp)) : 0; if (w.style.opacity !== String(o)) w.style.opacity = String(o); if (!o) return;
      const mx = +w.dataset['max']!, st = Math.round(mez(75, mx, n === 0 ? 1 - .75 * fija(.3, 1, sp) : fija(.06, .58, sp)) * 2) / 2; if (w.dataset['st'] !== String(st)) { w.dataset['st'] = String(st); w.style.fontStretch = `${st}%`; }
    });
    secs.forEach((x, n) => { const o = n === i ? (n === 0 ? 1 : fija(.04, .14, p)) * (n === 10 ? 1 : 1 - fija(.90, .985, p)) : 0; const h = x.firstElementChild as HTMLElement; if (h.dataset['o'] !== o.toFixed(2)) { h.dataset['o'] = o.toFixed(2); h.style.opacity = o.toFixed(2); h.style.visibility = o < .02 ? 'hidden' : ''; } });
    document.querySelectorAll<SVGAElement>('#partes a').forEach((x) => { const n = IDS.indexOf(x.dataset['parte'] as 'pie'); x.classList.toggle('hecha', i > n || (i === n && p > .58)); x.classList.toggle('actual', i === n); });
    marcar(e, r, i, p); e.pintar(real); primera = false; requestAnimationFrame(cuadro);
  };
  requestAnimationFrame(cuadro);

  // Taller: girar y tocar.
  const z = $('#historia'); let x0 = 0, y0 = 0, xa = 0, agarra = false, mueve = 0;
  z.addEventListener('pointerdown', (v) => { if (donde(scrollY)[0] !== 10 || (v.target as Element).closest('.texto')) return; agarra = true; x0 = xa = v.clientX; y0 = v.clientY; mueve = 0; });
  addEventListener('pointermove', (v) => { if (!agarra) return; const d = v.clientX - xa; xa = v.clientX; mueve += Math.abs(d); est.giro -= d * .32; est.vgiro = -d * 9; });
  addEventListener('pointerup', (v) => { if (!agarra) return; agarra = false; if (mueve < 6 && Math.hypot(v.clientX - x0, v.clientY - y0) < 8) { const q = e.tocar(v.clientX, v.clientY, r); elegir(q === r.elegida ? null : q); } }); addEventListener('pointercancel', () => (agarra = false));
  if (import.meta.env.DEV || location.search.includes('prueba')) Object.assign(window, { __o: { r, e, motor, est, donde, elegir, topes: () => topes, altos: () => altos } });
}

/* ── Etiquetas con línea hasta la pieza ── */
let capMarcas = '';
function marcar(e: Escena, r: Rig, i: number, p: number) {
  const M = TEXTOS[L].capitulos[i]!.marcas ?? [], caja = $('#marcas'), svg = $<SVGSVGElement>('#lineas'), id = `${L}${i}`;
  if (capMarcas !== id) { capMarcas = id; caja.innerHTML = M.map(([, t]) => `<span>${t}</span>`).join(''); svg.innerHTML = M.map(() => '<path/><circle r="3.5"/>').join(''); }
  const o = e.movil ? 0 : i === 7 ? fija(.25, .29, p) * (1 - fija(.44, .48, p)) : fija(.50, .60, p) * (1 - fija(.88, .95, p)); caja.style.opacity = svg.style.opacity = String(o); if (!o) return;
  const pts = M.map(([n], k) => { const v = e.proyectar(r.porNombre.get(n)!.mundo, new Vector3()); return { k, x: v.x, y: v.y, l: 0 }; }).sort((a, b) => i === 6 ? b.x - a.x : a.y - b.y);
  const col = Math.min(e.ancho - 250, Math.max(e.ancho * .74, Math.max(...pts.map((q) => q.x)) + 90)); let y = i === 6 ? e.alto * .7 : 90; for (const q of pts) { q.l = Math.max(y, Math.min(q.y, e.alto - 90 - 46 * pts.length)); y = q.l + 46; }
  for (const q of pts) { const s = caja.children[q.k] as HTMLElement; s.style.transform = `translate(${col.toFixed(1)}px,${q.l.toFixed(1)}px)`; svg.children[q.k * 2]!.setAttribute('d', `M${q.x.toFixed(1)} ${q.y.toFixed(1)}L${(col - 34).toFixed(1)} ${q.l.toFixed(1)}H${(col - 8).toFixed(1)}`); const c = svg.children[q.k * 2 + 1]!; c.setAttribute('cx', q.x.toFixed(1)); c.setAttribute('cy', q.y.toFixed(1)); }
}
if (escena) arrancar(escena).catch((err) => { console.error(err); document.body.classList.add('sin3d'); const c = $('#carga'); c.hidden = false; c.textContent = TEXTOS[L].ui.sin3d; });
