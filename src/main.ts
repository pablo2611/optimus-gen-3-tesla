import '@fontsource-variable/hubot-sans/wdth.css';
import '@fontsource-variable/mona-sans/wght.css';
import './estilo.css';
import { Color, PerspectiveCamera, Vector3 } from 'three';
import { Escena, TOMAS, type Toma } from './escena.ts';
import { Rig, type Gesto, type Pieza } from './rig.ts';
import { Cuerpo, MODOS, type Modo } from './cuerpo.ts';
import { Efectos } from './efectos.ts';
import { Ciudad } from './ciudad.ts';
import { acabado } from './material.ts';
import { cargarMotor, RITMO } from './motor.ts';
import { Audio3 } from './audio.ts';
import { Charla } from './charla.ts';
import type { Respuesta } from './guion.ts';
import { IDS, TEXTOS, nombrePieza, type Id, type Idioma } from './textos.ts';
import { historia, fuentes, paleta } from './plantilla.ts';

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const todos = (s: string) => document.querySelectorAll<HTMLElement>(s);
const BASE = import.meta.env.BASE_URL;
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Papel de fondo por sistema: rojo energía, acero estructura, latón husillos, salvia suelo, cobalto brazo, piel tacto, noche visión, niebla carcasa.
const NOCHE: [string, string, string] = ['#0b0a16', '#0b0a16', '#f6f3ff'];
const PAPEL: Record<Id, [fondo: string, palabra: string, tinta: string]> = {
  inicio: NOCHE, modelo: ['#c4281b', '#e04a35', '#fff6ef'], pecho: ['#7f140d', '#a52a1d', '#fff6ef'], pelvis: ['#8d9ba1', '#a5b2b7', '#0e1518'], pierna: ['#c9933b', '#dcae5d', '#1a1206'], pie: ['#aebda6', '#c3d0bc', '#111a10'],
  brazo: ['#2748a0', '#3d61bf', '#f3f6ff'], mano: ['#e6b19b', '#f1c8b6', '#23110a'], cabeza: ['#14213d', '#253963', '#eef3ff'], piel: ['#c8cfd3', '#dde2e4', '#10161a'], calle: NOCHE, hace: NOCHE, habla: NOCHE, taller: ['#b9c2c6', '#cdd5d8', '#10161a'],
};
const C = IDS.map((k) => PAPEL[k].map((h) => new Color(h)) as [Color, Color, Color]), TINTA_NOCHE = new Color(NOCHE[2]);
const n = (id: Id) => IDS.indexOf(id), ULTIMO = IDS.length - 1, PIEL = n('piel');
const fija = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mez = (a: number, b: number, t: number) => a + (b - a) * t;
/** Punto del capítulo en que la narradora dice cada año de la línea de tiempo. */
const ANIOS = [0, .325, .46, .59, .757];
const lugarDe = (t: Toma) => (t.sala ? 2 : t.calle ? 1 : 0);
const GESTO_VACIO: Partial<Gesto> = {};

const guardado = (() => { try { return localStorage.getItem('idioma'); } catch { return null; } })();
const pedido = new URLSearchParams(location.search).get('lang') ?? guardado ?? navigator.language;
let L: Idioma = pedido.toLowerCase().startsWith('es') ? 'es' : 'en';
const audio = new Audio3(BASE);
const est = { separar: 0, manos: .12, mano: -1, piel: true, calle: false, giro: 0, vgiro: 0, modo: 'quieto' as Modo, color: '#ffffff', acabado: 'brillo', visor: '#fff7eb' };
/** Orden dada en la conversación: manda sobre el capítulo mientras dura. */
const orden = { modo: 'quieto' as Modo, queda: 0 };
let secs: HTMLElement[] = [], topes: number[] = [], altos: number[] = [], rig: Rig | null = null, auto = false, palabras: HTMLElement[] = [], sonidoTocado = false;
const metaColor = new Color(1, 1, 1), metaLuz = new Color('#fff7eb'); let metaRug = .34, metaMet = 0;

/* ── Textos e idioma ── */
const SILUETA: Record<string, string> = {
  cabeza: '<rect x="21" y="2" width="14" height="19" rx="7"/>', pecho: '<path d="M16 25h24l-3 27H19z"/>', brazo: '<path d="M8 26h6v25H8zM42 26h6v25h-6z"/>', mano: '<path d="M7 54h7v24H7zM42 54h7v24h-7z"/>',
  pelvis: '<path d="M18 55h20v11H18z"/>', pierna: '<path d="M17 69h10v46H17zM29 69h10v46H29z"/>', pie: '<path d="M14 118h13v8H14zM29 118h13v8H29z"/>',
};
function escribir(primera = false) {
  const T = TEXTOS[L]; document.documentElement.lang = L;
  if (!primera || L !== 'es') { document.title = T.titulo; $('meta[name=description]').setAttribute('content', T.descripcion); $('#historia').innerHTML = historia(L); $('#fuentes').innerHTML = fuentes(L); }
  todos('[data-t]').forEach((e) => (e.textContent = T.ui[e.dataset['t'] as 'saltar']));
  $('#idioma').textContent = T.ui.otroIdioma; $('#idioma').lang = L === 'es' ? 'en' : 'es'; $('#pintar span').textContent = T.ui.color; $('#panel').innerHTML = paleta(L);
  $('#partes').setAttribute('aria-label', T.ui.partes);
  $('#partes').innerHTML = `<svg viewBox="0 0 56 130">${Object.entries(SILUETA).map(([k, d]) => `<a href="#${k}" data-parte="${k}" aria-label="${T.capitulos[n(k as Id)]!.palabra}">${d}</a>`).join('')}</svg>`;
  $('#palabras').innerHTML = T.capitulos.map((c) => `<span>${c.palabra}</span>`).join(''); palabras = [...todos('#palabras span')];
  botones(); enlazar(); pintarBotones(); medir(); carteles?.();
}
function botones() {
  const u = TEXTOS[L].ui, s = $('#sonido'), a = $('#auto');
  s.setAttribute('aria-pressed', String(audio.activo)); s.querySelector('span')!.textContent = audio.activo ? u.sonidoNo : u.sonidoSi;
  a.setAttribute('aria-pressed', String(auto)); a.querySelector('span')!.textContent = auto ? u.pausar : u.reproducir;
}
function enlazar() {
  secs = [...todos('.cap')];
  $('[data-accion=empezar]')?.addEventListener('click', async () => { sonidoTocado = true; await audio.poner(true); dicho = ''; ponerAuto(true); });
  document.querySelectorAll<HTMLInputElement>('[data-control]').forEach((e) => {
    const k = e.dataset['control'] as 'separar' | 'manos' | 'mano'; if (est[k] >= 0) e.value = String(est[k] * 100);
    const f = () => e.style.setProperty('--v', `${e.value}%`); f(); e.addEventListener('input', () => { est[k] = +e.value / 100; f(); });
  });
  charla.enlazar(); elegir(rig?.elegida ?? null);
}
function elegir(p: Pieza | null) { if (rig) rig.elegida = p; const e = document.querySelector('[data-pieza]'); if (e) e.textContent = p ? nombrePieza(p.n.startsWith('antebrazo_d') || p.n.startsWith('antebrazo_f') ? 'antebrazo_' : p.n, TEXTOS[L]) : TEXTOS[L].ui.ayuda; }

/* ── Color, acabado y acciones ── */
function pintarBotones() {
  const marca = (s: string, k: string, v: string) => todos(s).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[k] === v)));
  marca('[data-pinta]', 'pinta', est.color); marca('[data-acabado]', 'acabado', est.acabado); marca('[data-visor]', 'visor', est.visor); marca('[data-haz]', 'haz', est.modo);
  todos('[data-llave]').forEach((b) => b.setAttribute('aria-pressed', String(est[b.dataset['llave'] as 'piel' | 'calle']))); $('#pintar i').style.background = est.color;
  todos('.libre').forEach((b) => b.classList.toggle('puesta', !TEXTOS.es.colores.some(([, h]) => h === est.color)));
}
function pintar(h: string) { est.color = h; metaColor.set(h); efectos.ondaNueva(); pintarBotones(); }
function terminar(a: string) { est.acabado = a; [metaRug, metaMet] = a === 'mate' ? [.78, 0] : a === 'metal' ? [.24, .92] : [.34, 0]; pintarBotones(); }
function obedecer(r: Respuesta) { if (r.color) pintar(r.color); if (r.accion && (MODOS as readonly string[]).includes(r.accion)) { orden.modo = r.accion as Modo; orden.queda = r.accion === 'saludar' ? 5 : r.accion === 'quieto' ? .1 : 13; } }
document.addEventListener('click', (v) => {
  const b = (v.target as Element).closest<HTMLElement>('button'), panel = $('#panel'), abre = $('#pintar'); const abrir = (si: boolean) => { panel.hidden = !si; abre.setAttribute('aria-expanded', String(si)); };
  if (b === abre) { abrir(panel.hidden); return; } if (!panel.hidden && !panel.contains(v.target as Node)) abrir(false); if (!b) return; const d = b.dataset;
  if (d['pinta']) pintar(d['pinta']); else if (d['acabado']) terminar(d['acabado']); else if (d['visor']) { est.visor = d['visor']; metaLuz.set(est.visor); pintarBotones(); }
  else if (d['haz']) { est.modo = est.modo === d['haz'] ? 'quieto' : (d['haz'] as Modo); orden.queda = 0; pintarBotones(); }
  else if (d['llave']) { const k = d['llave'] as 'piel' | 'calle'; est[k] = !est[k]; pintarBotones(); }
  else if (d['hazana']) { ponerAuto(false); irA(n('hace'), .06 + .88 * (+d['hazana'] + .35) / 5); }
});
document.addEventListener('input', (v) => { const e = v.target as HTMLInputElement; if (e.dataset['libre'] !== undefined) pintar(e.value); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#panel').hidden) { $('#pintar').click(); $('#pintar').focus(); } });

/* ── Medidas y recorrido ── */
function medir() {
  escena?.medir(); topes = secs.map((s) => s.offsetTop); altos = secs.map((s) => s.offsetHeight);
  const ancho = innerWidth, max = ancho < 820 ? 92 : 125;
  for (const p of palabras) { p.style.fontSize = '100px'; p.style.fontStretch = `${max}%`; const w = p.offsetWidth; p.style.fontSize = `${Math.min(100 * ancho * .965 / w, innerHeight * .86)}px`; p.dataset['max'] = String(max); }
}
const limites = (i: number): [number, number] => [i === 0 ? 0 : topes[i]! - innerHeight * .5, i < secs.length - 1 ? topes[i + 1]! - innerHeight * .5 : topes[i]! + altos[i]! - innerHeight];
/** Posición en la historia: capítulo entero + avance de 0 a 1. */
function donde(y: number): [number, number] {
  let i = 0; while (i < secs.length - 1 && y >= topes[i + 1]! - innerHeight * .5) i++; const [a, b] = limites(i);
  return [i, Math.min(1, Math.max(0, (y - a) / Math.max(1, b - a)))];
}
function irA(i: number, p: number, suave = true) { const [a, b] = limites(i); scrollTo({ top: a + (b - a) * p, behavior: calmo || !suave ? 'auto' : 'smooth' }); }
let posAuto = 0;
const DURA: Partial<Record<Id, number>> = { inicio: 14, modelo: 18.5, calle: 15, hace: 30 };
const hazanaEn = (p: number) => Math.min(4, Math.max(0, Math.floor((p - .06) / .88 * 5)));
/** Nombre de la grabación que toca en cada punto: una por capítulo y, en «Hace», una por movimiento. */
const claveEn = (i: number, p: number) => IDS[i] === 'hace' ? `h-${TEXTOS[L].hazanas[hazanaEn(p)]!.id}` : IDS[i]!;
function siguiente(c: string) { const h = TEXTOS[L].hazanas.map((x) => `h-${x.id}`), k = h.indexOf(c); return c === 'calle' ? h[0] : k >= 0 ? h[k + 1] ?? 'habla' : IDS[n(c as Id) + 1]; }
/** Avance por segundo del modo automático: con sonido, el capítulo dura lo que dura la voz. */
function ritmo(i: number, p: number) {
  const id = IDS[i]!, d = audio.activo ? audio.dura(L, claveEn(i, p)) : 0; if (!d) return 1 / (DURA[id] ?? 15.5);
  return id === 'hace' ? .176 / (d + 1) : .88 / (d + .55);
}
function ponerAuto(si: boolean) { auto = si; posAuto = scrollY; if (si && donde(scrollY)[0] >= n('habla')) { posAuto = 0; scrollTo(0, 0); } botones(); }
for (const ev of ['wheel', 'touchmove'] as const) addEventListener(ev, () => auto && ponerAuto(false), { passive: true });
addEventListener('keydown', (e) => { if (auto && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', 'Escape'].includes(e.key)) ponerAuto(false); });
$('#auto').addEventListener('click', () => ponerAuto(!auto));
$('#sonido').addEventListener('click', async () => { sonidoTocado = true; await audio.poner(!audio.activo); dicho = ''; botones(); });
$('#idioma').addEventListener('click', () => { const [i, p] = donde(scrollY); L = L === 'es' ? 'en' : 'es'; try { localStorage.setItem('idioma', L); } catch { /* sin almacenamiento */ } escribir(); irA(i, p, false); posAuto = scrollY; dicho = ''; });
$('#partes').addEventListener('click', (e) => { const a = (e.target as Element).closest('a'); if (!a) return; e.preventDefault(); ponerAuto(false); irA(n(a.getAttribute('data-parte') as Id), .66); });

/* ── Escena ── */
let escena: Escena | null = null, dicho = '', quieto = 0, carteles: (() => void) | null = null; const efectos = new Efectos();
// Si nadie ha tocado el sonido, la primera pregunta lo enciende: así el robot contesta con voz.
const charla: Charla = new Charla(audio, BASE, () => L, obedecer, async () => { ponerAuto(false); if (!sonidoTocado && !audio.activo) { sonidoTocado = true; dicho = claveEn(...donde(scrollY)); await audio.poner(true); botones(); } });
try { escena = new Escena($<HTMLCanvasElement>('#lienzo')); } catch { document.body.classList.add('sin3d'); $('#carga').textContent = TEXTOS[L].ui.sin3d; }
escribir(true); void charla.buscar();
addEventListener('resize', medir); document.fonts.ready.then(medir);
const raton = { x: 0, y: 0, sx: 0, sy: 0 }; if (!calmo && matchMedia('(hover: hover)').matches) addEventListener('pointermove', (v) => { raton.x = v.clientX / innerWidth * 2 - 1; raton.y = v.clientY / innerHeight * 2 - 1; }, { passive: true });

const obj = new Vector3(), fin = new Vector3(), ini = new Vector3(), pr = new Vector3(), fondo = new Color(), pal = new Color(), tinta = new Color();
/** Interior que la carcasa tapa por completo: no se dibuja cuando nadie puede verlo. */
const DENTRO = /^(modulo|placa_fria|control_bateria|computadora|disipador)/;

/** Los carteles de la plaza: ocho retratos del propio robot y ocho textos. */
function letrerosTexto(l: Idioma): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d')!, es = l === 'es'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const T: [string, string, string[]][] = [['#c4281b', '#fff6ef', ['Optimus']], ['#f4f4f0', '#101418', ['Gen 3']], ['#14213d', '#8fc1ff', es ? ['Mide', '1,73 m'] : ['5 ft', '8 in']], ['#f2b21b', '#1a1206', es ? ['Corre', '8 km/h'] : ['Runs', '5 mph']], ['#0c5b4a', '#d6ffe9', ['22', es ? 'por mano' : 'per hand']], ['#e36a8c', '#2a0713', es ? ['Habla', 'con él'] : ['Talk', 'to it']], ['#101014', '#ff4a36', es ? ['153', 'piezas'] : ['153', 'parts']], ['#2748a0', '#ffffff', es ? ['Hola,', 'Nueva York'] : ['Hello,', 'New York']]];
  T.forEach(([f, t, r], i) => { const X = (i % 4) * 512, Y = Math.floor(i / 4) * 512; x.fillStyle = f; x.fillRect(X, Y, 512, 512); x.fillStyle = t; const tam = r.map((s) => { x.font = '800 100px "Hubot Sans Variable"'; return Math.min(250, 100 * 452 / x.measureText(s).width); }); const s = tam.reduce((p, q) => p + q, 0) * .9; let y = Y + 256 - s / 2; r.forEach((w, k) => { x.font = `800 ${tam[k]}px "Hubot Sans Variable"`; y += tam[k]! * .45; x.fillText(w, X + 256, y); y += tam[k]! * .45; }); }); return c;
}

async function arrancar(e: Escena) {
  const c = $('#carga'); c.textContent = TEXTOS[L].ui.cargando;
  const [motor, r, ciudad] = await Promise.all([cargarMotor(`${BASE}modelo/motor.wasm`), Rig.cargar(BASE, (p) => { c.style.setProperty('--p', String(p)); }), Ciudad.cargar(BASE), document.fonts.load('800 100px "Hubot Sans Variable"')]);
  rig = r; e.s.add(r.malla, r.ligera, ciudad.grupo, efectos.puntos, ciudad.caja); e.ciudad = ciudad;
  const cuerpo = new Cuerpo(); await e.compilar(r, ciudad);

  // Sesión de fotos para las pantallas: el robot posa con varios colores y acciones.
  { const cam = new PerspectiveCamera(30, 1, .05, 30), fondos = ['#b3121d', '#1c3fa8', '#e9a21a', '#0f6e63', '#d9dfe2', '#5a2a8c', '#f06a3a', '#0e1a33'], tonos = ['#ffffff', '#f2a900', '#15171a', '#ffffff', '#b3121d', '#9aa3a9', '#ffffff', '#ffffff'];
    const fotos: [Modo, number, number, number, number, number][] = [['quieto', 0, 1.60, .95, 18, 2], ['correr', .55, .95, 3.7, 62, 2], ['kungfu', 3.15, .95, 3.9, -58, 2], ['quieto', 0, 1.35, 1.9, -36, 3], ['bailar', 5.0, 1.05, 4.1, 12, 2], ['quieto', 0, .90, 3.7, 24, 3], ['saludar', 1.1, 1.25, 2.8, -8, 2], ['correr', .2, 1.3, 2.3, -30, 0]];
    motor.pos.fill(1); r.luz.value = 1; r.malla.visible = false; r.ligera.visible = true;
    ciudad.carteles(e.r, (i) => {
      const [m, t, y, d, az, el] = fotos[i]!; cuerpo.paso(motor, 0, 0, m, GESTO_VACIO, { vivo: 0, agacha: 0, planta: false }, true); cuerpo.paso(motor, t, 0, m, GESTO_VACIO, { vivo: 0, agacha: 0, planta: false }, true); r.postura(motor, cuerpo.g); r.colocar(motor.pos, 0, 9, (q) => (q.cap === 20 ? 0 : 1)); acabado.color.value.set(tonos[i]!);
      const A = az * Math.PI / 180, E = el * Math.PI / 180; cam.position.set(d * Math.sin(A) * Math.cos(E), y + d * Math.sin(E), d * Math.cos(A) * Math.cos(E)); cam.lookAt(0, y, 0); cam.updateMatrixWorld(); return { escena: e.s, cam, fondo: new Color(fondos[i]!) };
    }, letrerosTexto(L)); acabado.color.value.set(1, 1, 1); motor.pos.fill(0); }
  ciudad.iluminar(e.s, e.pm); carteles = () => ciudad.carteles(e.r, null, letrerosTexto(L));
  c.hidden = true; document.body.classList.add('listo');

  let antes = performance.now(), t = 0, ys = scrollY, camino = 0, primera = true, zona = 142, antesI = -1, faltaban = 0; const previas = new Float32Array(r.piezas.length);
  const objetivo = (i: number, v: Vector3) => IDS[i] === 'mano' ? v.setFromMatrixPosition(r.junta('medio0_L').matrixWorld).add(pr.set(0, 0, -.03)) : v.fromArray(TOMAS[IDS[i]!].en);

  const cuadro = (ahora: number) => {
    const real = (ahora - antes) / 1000, dt = Math.min(.1, real) || .016; antes = ahora; t += dt;
    if (auto) { const [k, pk] = donde(posAuto), [a, b] = limites(k), va = posAuto + (b - a) * ritmo(k, pk) * Math.min(1, real); if (!audio.hablando || claveEn(...donde(va)) === dicho) posAuto = va; // espera a que termine la frase
      if (donde(posAuto)[0] >= n('habla')) { irA(n('habla'), .5); ponerAuto(false); } else scrollTo(0, posAuto); }
    ys = calmo || primera ? scrollY : mez(ys, scrollY, 1 - Math.exp(-dt * 8)); const [i, p] = donde(scrollY), [si, sp] = donde(ys), id = IDS[i]!, sid = IDS[si]!;
    document.body.classList.toggle('enfuentes', scrollY > topes[ULTIMO]! + altos[ULTIMO]! - innerHeight * .8);

    // Narración al asentarse en un capítulo.
    const clave = claveEn(i, p); quieto = clave === dicho ? 0 : quieto + dt; if (clave !== dicho && quieto > .3) { dicho = clave; void audio.decir(L, clave, siguiente(clave)); }
    const enSala = TOMAS[sid].sala === true || (sid === 'taller' && est.calle), enCalle = enSala || TOMAS[sid].calle === true; e.lugar(enCalle, enSala); document.body.classList.toggle('ciudad', e.enCalle); audio.ambiente(enCalle || id === 'taller' ? 1 : 0);
    if (i !== antesI) { if (id === 'calle' && antesI < i) zona = 142; if (antesI >= 0) orden.queda = 0; if (id === 'habla' && !calmo) { orden.modo = 'saludar'; orden.queda = 3.4; } antesI = i; }

    // Metas de ensamblaje: cada pieza tiene su turno dentro del capítulo.
    const cap = i - 1; let faltan = 0;
    for (const q of r.piezas) {
      const m = q.cap === 20 || id === 'inicio' || i > PIEL && id !== 'taller' ? 1 : id === 'taller' ? 1 - est.separar : id === 'modelo' ? (p > .86 + .07 * q.turno ? 0 : 1) : cap > q.cap ? 1 : cap === q.cap ? (p > .08 + .44 * q.turno ? 1 : 0) : 0; motor.metas[q.i] = m;
      if (cap === q.cap && id !== 'taller') { if (motor.pos[q.i]! < .985) faltan++; else if (previas[q.i]! < .985 && m === 1 && !primera && !calmo && previas[q.i]! > 0) efectos.chispa(q.mundo); } previas[q.i] = motor.pos[q.i]!;
    }
    if (faltaban > 0 && faltan === 0 && cap >= 1 && i <= PIEL && !calmo) efectos.ondaNueva(); faltaban = faltan;
    if (primera || calmo) { motor.pos.set(motor.metas); motor.vel.fill(0); } else audio.encaje(motor.x.muelles(r.piezas.length, dt)); efectos.paso(dt);

    // Cuerpo: qué hace el robot en este punto de la historia.
    let modo: Modo = 'quieto'; const cual = hazanaEn(p), habla = audio.hablando && audio.robot;
    if (orden.queda > 0) { orden.queda -= dt; modo = orden.modo; } else if (id === 'inicio') modo = p < .5 && !calmo ? 'saludar' : 'quieto'; else if (id === 'calle') modo = calmo ? 'quieto' : p < (audio.activo ? .45 : .26) ? 'caminar' : 'correr'; else if (id === 'hace') modo = TEXTOS[L].hazanas[cual]!.id; else if (id === 'taller') modo = est.modo;
    if (est.separar > .04 && id === 'taller') modo = 'quieto';
    const g: Partial<Gesto> = {}, nivel = habla ? audio.nivel() : 0;
    if (id === 'inicio' && habla) { g.cabezaX = .05 * Math.sin(t * 2.6); g.cabezaY = .08 * Math.sin(t * 1.1); if (modo === 'quieto') { g.codoL = .55 + .16 * Math.sin(t * 2.1); g.brazoL = -.15; g.giroL = .7; } }
    if (id === 'modelo') { g.cabezaY = .10 * Math.sin(t * .5); g.abreL = g.abreR = .05; }
    if (id === 'brazo') { const a = fija(.60, .76, p); g.brazoL = -.5 * a; g.abreL = .5 * a; g.codoL = .9 * a; }
    if (id === 'mano') { g.codoL = 1.28; g.brazoL = -.1; g.giroL = .55; g.manoL = est.mano >= 0 ? est.mano : p > .74 && p < .94 ? .54 - .46 * Math.cos((p - .74) / .2 * Math.PI * 2) : .08; }
    if (id === 'cabeza') { g.cabezaY = .22 * Math.sin(t * .6) * fija(.5, .62, p) * (1 - fija(.74, .82, p)); g.cabezaX = .05 * Math.sin(t * .43); }
    if (id === 'habla') { const h = habla ? 1 : .25; g.cabezaY = .20 + .07 * Math.sin(t * .9); g.cabezaX = (charla.pensando ? -.14 : 0) + .05 * h * Math.sin(t * 2.7); g.codoL = .75 * h + .18 * h * Math.sin(t * 2.1); g.brazoL = -.20 * h; g.giroL = .9 * h; g.codoR = .45 * h + .16 * h * Math.sin(t * 1.7 + 1); g.brazoR = -.12 * h; g.giroR = -.7 * h; g.manoL = .15 + .12 * Math.sin(t * 1.9); }
    if (id === 'taller') g.manoL = g.manoR = est.manos;
    cuerpo.paso(motor, dt, t, modo, g, { vivo: calmo || (i > 1 && i < PIEL) ? 0 : 1, agacha: id === 'pierna' ? fija(.62, .74, p) * (1 - fija(.82, .95, p)) : 0, planta: id === 'taller' && modo === 'quieto' && est.separar < .04 && !rig!.elegida }, primera);
    if (cuerpo.planta > .01 && modo === 'quieto') { const k = cuerpo.planta, G = cuerpo.g; G.codoL = mez(G.codoL, 1.02, k); G.brazoL = mez(G.brazoL, -.42, k); G.giroL = mez(G.giroL, 1.5, k); G.manoL = mez(G.manoL, .34, k); G.cabezaY = mez(G.cabezaY, .3, k); G.cabezaX = mez(G.cabezaX, .2, k); }
    r.planta = cuerpo.planta; camino += cuerpo.velocidad * dt; r.luz.value = mez(r.luz.value, habla && nivel > 0 ? .5 + nivel * 1.6 : i <= 1 || i > PIEL ? 1 : id === 'cabeza' && p > .76 ? 1 : .12, 1 - Math.exp(-dt * (nivel > 0 ? 22 : 2)));
    r.postura(motor, cuerpo.g);
    const cerrado = (id === 'inicio' || i >= PIEL) && est.piel && est.separar < .01 && (i > PIEL || id === 'inicio' || p > .8) && !r.elegida;
    r.colocar(motor.pos, calmo ? 0 : t, primera ? 9 : dt, (q) => (cerrado && DENTRO.test(q.n) ? 0 : id === 'modelo' ? (p > .965 && q.cap !== 1 ? 0 : 1) : q.cap === 8 && id === 'taller' && !est.piel ? 0 : id === 'mano' && p > .03 && p < .97 && !r.brazoIzq(q.j) ? 0 : i === 0 || q.cap <= cap ? 1 : 0));

    // Color, acabado y barrido de rayos X.
    const s = primera ? 1 : 1 - Math.exp(-dt * 5); acabado.color.value.lerp(metaColor, s); acabado.luz.value.lerp(metaLuz, s); acabado.rugoso.value = mez(acabado.rugoso.value, metaRug, s); acabado.metal.value = mez(acabado.metal.value, metaMet, s); acabado.tiempo.value = t;
    acabado.barrido.value = id === 'modelo' && p > .20 && p < .84 ? 1.85 - 2.35 * (.5 - .5 * Math.cos((p - .20) / .64 * Math.PI * 2)) : 9;

    // La caja que levanta: en el suelo y luego entre las manos.
    const K = ciudad.caja, tiene = Math.max(0, cuerpo.caja - 1); K.visible = cuerpo.caja > 0; if (K.visible) { ini.setFromMatrixPosition(r.junta('medio0_L').matrixWorld); fin.setFromMatrixPosition(r.junta('medio0_R').matrixWorld); K.rotation.y = Math.atan2(fin.z - ini.z, ini.x - fin.x) * tiene; ini.lerp(fin, .5); ini.y -= .045; ini.z += .035; K.position.set(0, .143, .40).lerp(ini, tiene); K.position.y = Math.max(.143, K.position.y); }

    // Cámara: entra al encuadre en el primer tercio y luego gira despacio. Entre estudio y calle corta detrás de la cortina.
    const B = TOMAS[sid], A = TOMAS[IDS[Math.max(0, si - 1)]!], corte = lugarDe(A) !== lugarDe(B); const k = si === 0 || corte ? 1 : fija(0, .30, sp); objetivo(Math.max(0, si - 1), ini); objetivo(si, fin); obj.lerpVectors(ini, fin, k);
    const azA = A.az + (A.gira ?? 0); let azB = B.az + (B.gira ?? 0) * sp; azB += Math.round((azA - azB) / 360) * 360; if (id === 'taller') { est.giro += est.vgiro * dt; est.vgiro *= Math.exp(-dt * 3); } else est.giro = mez(est.giro, 0, 1 - Math.exp(-dt * 4));
    raton.sx = mez(raton.sx, raton.x, 1 - Math.exp(-dt * 3)); raton.sy = mez(raton.sy, raton.y, 1 - Math.exp(-dt * 3)); const fovB = sid === 'taller' && e.enCalle ? 44 : B.fov ?? 28, dB = sid === 'taller' && e.enCalle ? 3.4 : B.d, entra = corte && !calmo ? 1 + .35 * (1 - fija(0, .22, sp)) : 1;
    e.encuadrar(obj, mez(A.d, dB, k) * entra * (1 + .22 * Math.sin(Math.PI * k) * (si > 1 && si < PIEL ? 1 : 0)) * (sid === 'taller' ? 1 + est.separar * .22 : 1), mez(azA, azB, k) + est.giro - raton.sx * 3.5, mez(A.el, B.el, k) + raton.sy * 1.6, 0, mez(A.fov ?? 28, fovB, k));
    if (e.enCalle) { if (!enSala) zona += cuerpo.velocidad * dt; else ciudad.sala.cinta.value = camino; if (zona > 235) zona = -40; ciudad.pies.value[0]!.setFromMatrixPosition(r.junta('tobillo_L').matrixWorld); ciudad.pies.value[1]!.setFromMatrixPosition(r.junta('tobillo_R').matrixWorld); ciudad.mover(calmo ? 1 : t, calmo ? 0 : dt, zona, e.cam.position, e.cam, enSala); efectos.alto.value = e.alto; } else efectos.alto.value = e.alto;

    // Papel, palabra, tinta y cortina.
    const f = si === 0 ? 1 : fija(0, .16, sp), a = C[Math.max(0, si - 1)]!, b = C[si]!; fondo.lerpColors(a[0], b[0], f); pal.lerpColors(a[1], b[1], f); tinta.copy(e.enCalle ? TINTA_NOCHE : f > .5 || corte ? b[2] : a[2]); if (e.enCalle) fondo.set(NOCHE[0]);
    const D = document.documentElement.style, nx = TOMAS[IDS[Math.min(ULTIMO, si + 1)]!], sale = si < ULTIMO && lugarDe(nx) !== lugarDe(B) ? fija(.93, .995, sp) : 0, llega = corte && si > 0 ? fija(.0, .075, sp) : 1;
    D.setProperty('--fondo', fondo.getStyle()); D.setProperty('--palabra', pal.getStyle()); D.setProperty('--tinta', tinta.getStyle()); document.body.classList.toggle('claro', tinta.r > .5);
    D.setProperty('--antes', a[0].getStyle()); D.setProperty('--ahora', b[0].getStyle()); D.setProperty('--onda', `${corte ? 150 : (f * 150).toFixed(1)}%`);
    const Q = $('#cortina'); Q.hidden = sale <= 0 && llega >= 1; if (!Q.hidden) { const sub = 130 * (sale > 0 ? 1 - sale : 0), baja = sale > 0 ? 130 : 130 * (1 - llega); Q.style.background = (sale > 0 ? C[si + 1]! : b)[0].getStyle(); Q.style.clipPath = `polygon(0 ${sub}%, 100% ${sub - 30}%, 100% ${baja - 30}%, 0 ${baja}%)`; }
    e.tono(fondo, tinta.r > .5 ? 1 : 0); e.piso(camino, e.enCalle ? 0 : Math.min(1, cuerpo.velocidad * 2));
    palabras.forEach((w, m) => {
      const o = m === si && !e.enCalle ? (m === 0 ? 1 : fija(.02, .16, sp)) * (m === ULTIMO ? 1 : 1 - fija(.94, 1, sp)) : 0; if (w.style.opacity !== String(o)) w.style.opacity = String(o); if (!o) return;
      const st = Math.round(mez(75, +w.dataset['max']!, fija(.06, .58, sp)) * 2) / 2; if (w.dataset['st'] !== String(st)) { w.dataset['st'] = String(st); w.style.fontStretch = `${st}%`; }
    });
    secs.forEach((x, m) => { const o = m === i ? (m === 0 ? 1 : fija(.04, .14, p)) * (m === ULTIMO ? 1 : 1 - fija(.84, .89, p)) : 0; if (m === i) D.setProperty('--velo', o.toFixed(2)); const h = x.firstElementChild as HTMLElement; if (h.dataset['o'] !== o.toFixed(2)) { h.dataset['o'] = o.toFixed(2); h.style.opacity = o.toFixed(2); h.style.visibility = o < .02 ? 'hidden' : ''; } });
    document.querySelectorAll<SVGAElement>('#partes a').forEach((x) => { const m = n(x.dataset['parte'] as Id); x.classList.toggle('hecha', i === 0 || i > m || (i === m && p > .56) || (id === 'modelo' && p < .9)); x.classList.toggle('actual', i === m); });
    if (id === 'calle') { const v = cuerpo.velocidad; $('[data-vivo=vel]').textContent = (v * (L === 'es' ? 3.6 : 2.237)).toLocaleString(L, { minimumFractionDigits: 1, maximumFractionDigits: 1 }); $('[data-vivo=pasos]').textContent = String(Math.round(modo === 'correr' ? RITMO * 120 : v > .1 ? 72 : 0)); }
    if (id === 'hace') todos('[data-hazana]').forEach((x, m) => { if (x.getAttribute('aria-current') !== String(m === cual)) x.setAttribute('aria-current', String(m === cual)); });
    if (id === 'modelo') { const u = ANIOS.filter((x) => p >= x).length - 1; todos('.linea li').forEach((x, m) => x.classList.toggle('ya', m <= u)); }
    marcar(e, r, i, p); e.pintar(real, r); primera = false; requestAnimationFrame(cuadro);
  };
  requestAnimationFrame(cuadro);

  // Taller: girar y tocar.
  const z = $('#historia'); let x0 = 0, y0 = 0, xa = 0, agarra = false, mueve = 0;
  z.addEventListener('pointerdown', (v) => { if (donde(scrollY)[0] !== ULTIMO || (v.target as Element).closest('.texto')) return; agarra = true; x0 = xa = v.clientX; y0 = v.clientY; mueve = 0; });
  addEventListener('pointermove', (v) => { if (!agarra) return; const d = v.clientX - xa; xa = v.clientX; mueve += Math.abs(d); est.giro -= d * .32; est.vgiro = -d * 9; });
  addEventListener('pointerup', (v) => { if (!agarra) return; agarra = false; if (mueve < 6 && Math.hypot(v.clientX - x0, v.clientY - y0) < 8) { const q = e.tocar(v.clientX, v.clientY, r); elegir(q === r.elegida ? null : q); } }); addEventListener('pointercancel', () => (agarra = false));
  if (import.meta.env.DEV || location.search.includes('prueba')) Object.assign(window, { __o: { r, e, motor, est, orden, cuerpo, ciudad, donde, irA, n, elegir, obedecer, audio, ponerAuto, voz: () => dicho, botones } });
}

/* ── Etiquetas con línea hasta la pieza, y la regla de altura de la presentación ── */
let capMarcas = ''; const pa = new Vector3(), pb = new Vector3();
function marcar(e: Escena, r: Rig, i: number, p: number) {
  const M = TEXTOS[L].capitulos[i]!.marcas ?? [], caja = $('#marcas'), svg = $<SVGSVGElement>('#lineas'), cid = `${L}${i}`, id = IDS[i]!;
  if (capMarcas !== cid) { capMarcas = cid; caja.innerHTML = id === 'modelo' ? `<span class="alto">${TEXTOS[L].capitulos[i]!.datos![0]![0]}</span>` : M.map(([, t]) => `<span>${t}</span>`).join(''); svg.innerHTML = id === 'modelo' ? '<path/>' : M.map(() => '<path/><circle r="3.5"/>').join(''); }
  const o = e.movil ? 0 : id === 'modelo' ? fija(.10, .18, p) * (1 - fija(.80, .86, p)) : 1 - (id === 'cabeza' ? fija(.46, .50, p) : fija(.88, .95, p)); caja.style.opacity = svg.style.opacity = String(o); if (!o) return;
  if (id === 'modelo') {
    e.proyectar(pa.set(0, 0, 0), pb); const y1 = pb.y, cx = pb.x; e.proyectar(pa.set(0, 1.73, 0), pb); const y0 = mez(y1, pb.y, fija(.12, .30, p)), x = Math.min(e.ancho - 130, cx + (y1 - pb.y) * .36); let d = `M${x} ${y1}V${y0}M${x - 14} ${y1}H${x + 14}M${x - 14} ${y0}H${x + 14}`; for (let k = 1; k < 17; k++) { const y = y1 + (pb.y - y1) * k / 17.3; if (y > y0) d += `M${x} ${y}h${k % 5 ? 6 : 11}`; }
    svg.firstElementChild!.setAttribute('d', d); (caja.firstElementChild as HTMLElement).style.transform = `translate(${x + 24}px,${y0}px)`; return;
  }
  const pts = M.map(([m], k) => { const v = e.proyectar(r.porNombre.get(m)!.mundo, new Vector3()); return { k, x: v.x, y: v.y, l: 0 }; }).sort((a, b) => id === 'mano' ? b.x - a.x : a.y - b.y);
  const col = Math.min(e.ancho - 250, Math.max(e.ancho * .74, Math.max(...pts.map((q) => q.x)) + 90)); let y = id === 'mano' ? e.alto * .7 : 90; for (const q of pts) { q.l = Math.max(y, Math.min(q.y, e.alto - 90 - 46 * pts.length)); y = q.l + 46; }
  for (const q of pts) { const sale = id === 'cabeza' ? .14 + .07 * q.k : .46 + .09 * q.k, v = String(fija(sale, sale + .05, p)), s = caja.children[q.k] as HTMLElement; s.style.opacity = v; for (const z of [0, 1]) (svg.children[q.k * 2 + z] as SVGElement).style.opacity = v; s.style.transform = `translate(${col.toFixed(1)}px,${q.l.toFixed(1)}px)`; svg.children[q.k * 2]!.setAttribute('d', `M${q.x.toFixed(1)} ${q.y.toFixed(1)}L${(col - 34).toFixed(1)} ${q.l.toFixed(1)}H${(col - 8).toFixed(1)}`); const c = svg.children[q.k * 2 + 1]!; c.setAttribute('cx', q.x.toFixed(1)); c.setAttribute('cy', q.y.toFixed(1)); }
}
if (escena) arrancar(escena).catch((err) => { console.error(err); document.body.classList.add('sin3d'); const c = $('#carga'); c.hidden = false; c.textContent = TEXTOS[L].ui.sin3d; });
