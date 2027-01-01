// Puente con Grok. La clave vive en XAI_API_KEY, en el servidor: nunca llega al navegador.
import { API, MODELO, leer, pedido, pedidoVoz } from '../src/guion.ts';

const MAX = 12_000, POR_MINUTO = 12;
const veces = new Map(); let dia = '', gastadas = 0;

/** Frena el abuso: un límite por visitante y otro por día para todo el sitio. */
function permitido(ip, tope) {
  const ahora = Date.now(), hoy = new Date(ahora).toISOString().slice(0, 10); if (hoy !== dia) { dia = hoy; gastadas = 0; veces.clear(); }
  const v = (veces.get(ip) ?? []).filter((t) => ahora - t < 60_000); if (v.length >= POR_MINUTO || gastadas >= tope) return false;
  v.push(ahora); veces.set(ip, v); gastadas++; return true;
}
const cuerpo = (q) => new Promise((si, no) => { let t = '', n = 0; q.on('data', (c) => { n += c.length; if (n > MAX) { no(Object.assign(new Error('largo'), { codigo: 413 })); q.destroy(); } else t += c; }); q.on('end', () => { try { si(JSON.parse(t)); } catch { no(Object.assign(new Error('json'), { codigo: 400 })); } }); q.on('error', no); });

/** Atiende /api/*. Devuelve false si la ruta no es suya. */
export async function api(q, r, { clave = process.env.XAI_API_KEY, modelo = process.env.XAI_MODELO || MODELO, tope = Number(process.env.XAI_TOPE_DIA || 500), pedir = fetch } = {}) {
  const ruta = new URL(q.url, 'http://x').pathname; if (!ruta.startsWith('/api/')) return false;
  const di = (c, j) => { r.writeHead(c, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }).end(JSON.stringify(j)); return true; };
  if (ruta === '/api/estado' && q.method === 'GET') return di(200, { grok: Boolean(clave) });
  if (ruta !== '/api/hablar' && ruta !== '/api/voz') return di(404, { error: 'ruta' });
  if (q.method !== 'POST') return di(405, { error: 'metodo' });
  // Otra web no puede gastar tus créditos desde el navegador de sus visitas.
  const origen = q.headers.origin; if (origen && new URL(origen).host !== q.headers.host) return di(403, { error: 'origen' });
  if (!clave) return di(503, { error: 'sin-clave' });
  try {
    const d = await cuerpo(q), l = d.idioma === 'es' ? 'es' : 'en'; if (!permitido(q.socket.remoteAddress ?? '', tope)) return di(429, { error: 'limite' });
    const manda = (u, b) => pedir(`${API}/${u}`, { method: 'POST', headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json' }, body: JSON.stringify(b), signal: AbortSignal.timeout(30_000) });
    if (ruta === '/api/voz') {
      if (typeof d.texto !== 'string' || !d.texto.trim()) return di(400, { error: 'texto' });
      const a = await manda('tts', pedidoVoz(l, d.texto)); if (!a.ok) { console.error('xAI voz', a.status); return di(502, { error: 'xai' }); }
      r.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' }).end(Buffer.from(await a.arrayBuffer())); return true;
    }
    if (!Array.isArray(d.charla) || !d.charla.length) return di(400, { error: 'charla' });
    const a = await manda('responses', pedido(l, d.charla, modelo)); if (!a.ok) { console.error('xAI', a.status, (await a.text()).slice(0, 300)); return di(502, { error: 'xai' }); }
    const s = leer(await a.json()); return s.texto ? di(200, s) : di(502, { error: 'vacio' });
  } catch (e) { return r.headersSent ? true : di(e.codigo ?? 502, { error: e.codigo ? e.message : 'xai' }); }
}
