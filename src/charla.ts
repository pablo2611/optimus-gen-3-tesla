import { TEXTOS, type Idioma } from './textos.ts';
import { API, leer, pedido, pedidoVoz, type Respuesta, type Turno } from './guion.ts';
import type { Audio3 } from './audio.ts';

type Clave = keyof (typeof TEXTOS)['es']['charla']['respuestas'];
const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const TEMAS: [Clave, RegExp][] = [
  ['precio', /cuest|preci|vale|compr|dolar|plata|cost|price|buy|how much|dollar/], ['bateria', /bateri|carga(r|s)? .*(energ|luz)|energia|cuanto dura|batter|charge|power|last/], ['manos', /mano|dedo|huevo|hand|finger|egg/],
  ['seguro', /peligr|segur|miedo|mata|dano|danger|safe|scar|afraid|kill|hurt/], ['historia', /musk|elon|histori|creo|creador|invent|naci|cuando|histor|born|made you|when/], ['donde', /donde|calle|ciudad|york|edifici|where|street|city|building/],
  ['chiste', /chiste|gracios|reir|broma|joke|funny|laugh/], ['hacer', /que (puedes|sabes)|haces|sirves|capaz|ayud|trabaj|can you do|what do you do|able|help|work/], ['quien', /quien|eres|te llamas|nombre|modelo|who|your name|what are you|model/], ['hola', /^(hola|hey|buen|saludos|que tal|hi|hello|good)/],
];
const ORDENES: [string, RegExp][] = [
  ['bailar', /\b(baila|bailes|bailar|bailame|dance|dancing)\b/], ['kungfu', /kung|karate|pelea|patada|artes marciales|fight|kick|martial/], ['cargar', /\bcaja|levanta|cargar?\b(?!.*bater)|\bbox|\blift\b/], ['saludar', /salud(a|ame|ar)\b|\bwave\b/], ['planta', /planta|plant\b/],
  ['correr', /\b(corre|corras|correr|run|running|sprint)\b/], ['caminar', /\b(camina|camines|caminar|walk)\b/], ['agachar', /agacha|sentadilla|squat|crouch/], ['quieto', /\b(para|parate|quieto|detente|alto|stop|still|halt)\b/],
];
const COLORES: [string, RegExp][] = [['#b3121d', /\broj[oa]|\bred\b/], ['#173f9e', /azul|\bblue/], ['#15171a', /negr[oa]|\bblack/], ['#ffffff', /blanc[oa]|\bwhite/], ['#9aa3a9', /platead|color plata|silver/], ['#f2a900', /amarill|taxi|yellow/], ['#1d5a42', /\bverde|\bgreen/], ['#b8693a', /cobre|naranja|copper|orange/], ['#e88fa6', /rosa|rosad|pink/], ['#c49a3a', /dorad|\boro\b|gold/], ['#5b2a86', /morad|violeta|purple|violet/]];

/** Responde sin internet: reconoce temas, movimientos y colores. */
export function local(t: string, l: Idioma): Respuesta & { clave: Clave } {
  const q = plano(t).replace(/[¿?¡!.,]/g, ' ').trim(), R = TEXTOS[l].charla.respuestas; const color = COLORES.find(([, r]) => r.test(q))?.[0], pide = ORDENES.find(([, r]) => r.test(q))?.[0];
  const clave: Clave = color || pide ? 'accion' : TEMAS.find(([, r]) => r.test(q))?.[0] ?? 'nose', accion = pide ?? (clave === 'hola' ? 'saludar' : undefined); // al «hola» responde también con la mano
  return { texto: R[clave], clave, ...(accion ? { accion } : {}), ...(color ? { color } : {}) };
}

interface Oido { lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: () => void; start(): void; stop(): void }

/** Conversación: usa Grok por el servidor, por la clave de la visita, o las respuestas guardadas. */
export class Charla {
  pensando = false; private clave = ''; private servidor = false; private turnos: Turno[] = []; private oido: Oido | null = null;
  constructor(private audio: Audio3, private base: string, private idioma: () => Idioma, private obedece: (r: Respuesta) => void, private prepara: () => Promise<void>) {}
  get grok() { return this.servidor || Boolean(this.clave); }

  /** GitHub Pages solo sirve archivos: ahí no hay servidor al que preguntar. */
  async buscar() { if (location.hostname.endsWith('github.io')) return; try { const r = await fetch(`${this.base}api/estado`); if (r.ok && r.headers.get('content-type')?.includes('json')) this.servidor = Boolean(((await r.json()) as { grok?: boolean }).grok); } catch { /* sin servidor */ } this.estado(); }

  enlazar() {
    const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!; const f = $<HTMLFormElement>('#pregunta'), campo = f.elements.namedItem('texto') as HTMLInputElement;
    if (this.turnos.length) { $('#globos').innerHTML = ''; for (const t of this.turnos) this.globo(t.de, t.texto); }
    f.addEventListener('submit', (e) => { e.preventDefault(); const t = campo.value.trim(); if (!t || this.pensando) return; campo.value = ''; void this.preguntar(t); });
    document.querySelectorAll<HTMLElement>('[data-idea]').forEach((b) => b.addEventListener('click', () => { if (!this.pensando) void this.preguntar(b.textContent!); }));
    const k = $<HTMLFormElement>('#clave'); k.addEventListener('submit', (e) => { e.preventDefault(); const c = k.elements.namedItem('clave') as HTMLInputElement; this.clave = c.value.trim(); c.value = ''; if (this.clave) $<HTMLDetailsElement>('#conectar').open = false; this.estado(); });
    const w = window as unknown as Record<string, (new () => Oido) | undefined>, O = w['SpeechRecognition'] ?? w['webkitSpeechRecognition'], m = $<HTMLButtonElement>('#micro');
    if (O) {
      m.hidden = false; m.addEventListener('click', () => {
        if (this.oido) { this.oido.stop(); return; } const o = (this.oido = new O()), u = TEXTOS[this.idioma()].ui; o.lang = this.idioma() === 'es' ? 'es-US' : 'en-US'; o.interimResults = true; campo.placeholder = u.oyendo; m.setAttribute('aria-pressed', 'true'); this.audio.callar();
        o.onresult = (e) => { campo.value = [...e.results].map((r) => r[0].transcript).join(''); }; o.onerror = () => {}; o.onend = () => { this.oido = null; m.setAttribute('aria-pressed', 'false'); campo.placeholder = u.escribe; if (campo.value.trim()) f.requestSubmit(); }; o.start();
      });
    }
    this.estado();
  }
  private estado(nota?: string) { const u = TEXTOS[this.idioma()].ui, e = document.querySelector('#conexion'); if (!e) return; e.textContent = nota ?? (this.grok ? u.conGrok : u.guardadas); document.querySelector<HTMLElement>('#conectar')!.hidden = this.grok; }
  private globo(de: 'yo' | 'robot', t: string) { const c = document.querySelector('#globos')!, p = document.createElement('p'); p.className = de; p.textContent = t; c.append(p); c.scrollTop = c.scrollHeight; return p; }

  async preguntar(t: string) {
    const l = this.idioma(); this.pensando = true; await this.prepara(); this.audio.callar(); this.turnos.push({ de: 'yo', texto: t }); this.globo('yo', t);
    const p = this.globo('robot', ''); p.classList.add('piensa'); p.setAttribute('aria-label', TEXTOS[l].ui.pensando); let r: Respuesta | null = null, nota: string | undefined, directo = Boolean(this.clave);
    if (this.grok) try { r = await this.grokea(l, directo); } catch (e) { nota = (e as Error).message === 'clave' ? TEXTOS[l].ui.claveMala : TEXTOS[l].ui.falla; if ((e as Error).message === 'clave') { this.clave = ''; directo = false; } }
    const fijo = r ? null : local(t, l), s = r ?? fijo!; if (!r) await new Promise((k) => setTimeout(k, 420));
    p.classList.remove('piensa'); p.removeAttribute('aria-label'); this.turnos.push({ de: 'robot', texto: s.texto }); this.turnos = this.turnos.slice(-12); this.estado(nota); this.obedece(s); this.pensando = false;
    if (fijo) void this.audio.decir(l, `r-${fijo.clave}`); else void this.voz(l, s.texto, directo);
    const palabras = s.texto.split(' '); const c = p.parentElement!; if (matchMedia('(prefers-reduced-motion: reduce)').matches) p.textContent = s.texto; else for (let i = 1; i <= palabras.length; i++) { p.textContent = palabras.slice(0, i).join(' '); c.scrollTop = c.scrollHeight; await new Promise((k) => setTimeout(k, 55)); }
  }
  private pide(u: string, b: unknown, directo: boolean) { return fetch(directo ? `${API}/${u}` : `${this.base}api/${u}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(directo ? { Authorization: `Bearer ${this.clave}` } : {}) }, body: JSON.stringify(b), signal: AbortSignal.timeout(30_000) }); }
  private async grokea(l: Idioma, directo: boolean): Promise<Respuesta> {
    const q = directo ? await this.pide('responses', pedido(l, this.turnos), true) : await this.pide('hablar', { idioma: l, charla: this.turnos.slice(-8) }, false);
    if (directo && [400, 401, 403].includes(q.status)) throw new Error('clave'); if (!q.ok) throw new Error('falla'); const j: unknown = await q.json(), r = directo ? leer(j) : (j as Respuesta); if (!r.texto) throw new Error('vacio'); return r;
  }
  private async voz(l: Idioma, t: string, directo: boolean) {
    if (!this.audio.activo) return; try { const q = directo ? await this.pide('tts', pedidoVoz(l, t), true) : await this.pide('voz', { idioma: l, texto: t }, false); if (!q.ok) throw new Error('voz'); await this.audio.tocar(await q.arrayBuffer()); }
    catch { if (!('speechSynthesis' in window)) return; const s = new SpeechSynthesisUtterance(t); s.lang = l === 'es' ? 'es-US' : 'en-US'; s.pitch = .55; speechSynthesis.cancel(); speechSynthesis.speak(s); }
  }
}
