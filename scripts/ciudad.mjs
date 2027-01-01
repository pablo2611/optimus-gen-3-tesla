// Convierte los edificios reales de Times Square (OpenStreetMap + NYC Open Data) en una maqueta compacta.
// Uso: node scripts/ciudad.mjs osm.json huellas.geojson
import { readFileSync, writeFileSync } from 'node:fs';
const [osm, nyc] = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8')));
// Origen: la plaza de Broadway con la 45. El eje z sigue la Séptima Avenida hacia el norte.
const LAT = 40.75783, LON = -73.98562, GIRO = 29 * Math.PI / 180, MX = 111320 * Math.cos(LAT * Math.PI / 180), MY = 111132;
const xz = (lon, lat) => { const e = (lon - LON) * MX, n = (lat - LAT) * MY; return [+(e * Math.cos(GIRO) - n * Math.sin(GIRO)).toFixed(1), +(e * Math.sin(GIRO) + n * Math.cos(GIRO)).toFixed(1)]; };
const area = (p) => p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * y; }, 0) / 2;
const centro = (p) => p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]);
const dentro = ([x, y], p) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
/** Quita vértices repetidos o alineados. */
const limpia = (p) => { let q = p.filter((a, i) => { const b = p[(i + 1) % p.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > .6; }); q = q.filter((b, i) => { const a = q[(i - 1 + q.length) % q.length], c = q[(i + 1) % q.length]; return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) > .8; }); return area(q) < 0 ? q.reverse() : q; };
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? (/'|ft/.test(v) ? n * .3048 : n) : undefined; };
const oficiales = nyc.features.flatMap((f) => (f.geometry?.coordinates ?? []).map((c) => ({ p: c[0].map(([a, b]) => xz(a, b)), h: +f.properties.height_roof * .3048, a: +f.properties.construction_year || 0 })));
const ways = osm.elements.filter((e) => e.geometry).map((e) => ({ t: e.tags, p: e.geometry.map((g) => xz(g.lon, g.lat)) }));
const partes = ways.filter((w) => w.t['building:part'] && w.t['building:part'] !== 'no'), casas = ways.filter((w) => w.t.building && w.t.building !== 'no' && !w.t['building:part']);
const salida = []; let sinAltura = 0;
const meter = (w, h0, h, a) => { const p = limpia(w.p.slice(0, -1)); if (p.length < 3 || Math.abs(area(p)) < 12 || h - h0 < 2) return; const c = centro(p); if (Math.abs(c[0]) > 190 || Math.abs(c[1]) > 330) return; salida.push({ p: p.flat(), b: +h0.toFixed(1), h: +h.toFixed(1), a, ...(w.t.name ? { n: w.t.name } : {}) }); };
for (const w of casas) {
  const c = centro(w.p), o = oficiales.find((q) => dentro(c, q.p)), suyas = partes.filter((q) => dentro(centro(q.p), w.p));
  let h = num(w.t.height) ?? o?.h ?? (num(w.t['building:levels']) ?? 0) * 3.6; if (!h) { h = 20; sinAltura++; }
  const año = parseInt(w.t.start_date) || o?.a || 1930;
  const cubre = suyas.reduce((s, q) => s + Math.abs(area(q.p)), 0) / Math.abs(area(w.p));
  if (suyas.length && cubre > .75) { for (const q of suyas) meter({ p: q.p, t: { name: w.t.name } }, num(q.t.min_height) ?? (num(q.t['building:min_level']) ?? 0) * 3.6, num(q.t.height) ?? ((num(q.t['building:levels']) ?? 0) * 3.6 || h), año); }
  else meter(w, num(w.t.min_height) ?? 0, h, año);
}
const calles = ways.filter((w) => /^(primary|secondary|tertiary|residential|unclassified|pedestrian|living_street)$/.test(w.t.highway ?? '') && w.t.name).map((w) => ({ n: w.t.name, k: w.t.highway, a: w.t.area === 'yes' ? 1 : 0, l: +(w.t.lanes ?? 0), p: w.p.flat() }));
writeFileSync('public/modelo/times-square.json', JSON.stringify({ fuente: '© OpenStreetMap contributors (ODbL) · NYC Open Data', edificios: salida }));
writeFileSync(process.env.CALLES ?? 'calles.tmp', JSON.stringify(calles));
console.log({ edificios: salida.length, sinAltura, conOficial: oficiales.length, masAlto: Math.max(...salida.map((s) => s.h)) });
