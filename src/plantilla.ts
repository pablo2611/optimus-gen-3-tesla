import { TEXTOS, type Idioma } from './textos.ts';

/** Colores, acabado y luz. Aparece en el panel flotante y en el taller. */
export function paleta(l: Idioma): string {
  const T = TEXTOS[l], u = T.ui; const gota = (k: string, [n, h]: [string, string]) => `<button type="button" class="gota" style="--c:${h}" data-${k}="${h}" aria-label="${n}" title="${n}" aria-pressed="false"></button>`;
  return `<div class="paleta"><div class="fila" role="group" aria-label="${u.color}">${T.colores.map((c) => gota('pinta', c)).join('')}<label class="gota libre" title="${u.otroColor}"><input type="color" value="#7a3cff" data-libre aria-label="${u.otroColor}"></label></div>
    <div class="fila" role="group" aria-label="${u.acabado}">${(['brillo', 'mate', 'metal'] as const).map((k) => `<button type="button" class="ficha" data-acabado="${k}" aria-pressed="${k === 'brillo'}">${u[k]}</button>`).join('')}</div>
    <div class="fila" role="group" aria-label="${u.visor}"><span class="rotulo">${u.visor}</span>${T.luces.map((c) => gota('visor', c)).join('')}</div></div>`;
}

/** HTML de los capítulos. Lo usa Vite al compilar (español) y el navegador al cambiar de idioma. */
export function historia(l: Idioma): string {
  const T = TEXTOS[l], u = T.ui; const haz = (ids: [string, string][]) => `<div class="fila" role="group" aria-label="${u.haz}">${ids.map(([k, n]) => `<button type="button" class="ficha" data-haz="${k}" aria-pressed="false">${n}</button>`).join('')}</div>`;
  const extras: Record<string, string> = {
    inicio: `<p class="acciones"><button type="button" class="boton" data-accion="empezar">${u.empezar}</button><span>${u.empezarMudo}</span></p><p class="autor">${u.autor} <a href="https://github.com/pablo2611" rel="noopener" target="_blank">Pablo Sánchez</a></p>`,
    modelo: `<ol class="linea">${T.linea.map(([a, t]) => `<li><b>${a}</b><span>${t}</span></li>`).join('')}</ol>`,
    mano: `<label class="control"><span>${u.mano}</span><input type="range" min="0" max="100" value="12" data-control="mano"></label>`,
    calle: `<dl class="vivo"><div><dt data-vivo="vel">0</dt><dd>${u.velocidad}</dd></div><div><dt data-vivo="pasos">0</dt><dd>${u.pasos}</dd></div></dl>`,
    hace: `<div class="hazanas">${T.hazanas.map((h, i) => `<button type="button" data-hazana="${i}" aria-current="${i === 0}"><b>${h.nombre}</b><span>${h.texto}</span></button>`).join('')}</div>`,
    habla: `<div class="charla"><div class="globos" id="globos" role="log" aria-live="polite"><p class="robot">${T.charla.saludo}</p></div>
      <div class="ideas">${T.charla.ideas.map((t) => `<button type="button" data-idea>${t}</button>`).join('')}</div>
      <form id="pregunta"><input name="texto" type="text" maxlength="300" autocomplete="off" placeholder="${u.escribe}" aria-label="${u.escribe}"><button type="button" id="micro" aria-label="${u.microfono}" title="${u.microfono}" aria-pressed="false" hidden><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5a2.5 2.5 0 012.5 2.5v5a2.5 2.5 0 01-5 0V5A2.5 2.5 0 0110 2.5zM5 9.5a5 5 0 0010 0M10 14.5V18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button><button type="submit">${u.enviar}</button></form>
      <div class="conexion"><p id="conexion">${u.guardadas}</p><details id="conectar"><summary>${u.conectar}</summary><form id="clave"><label>${u.clave}<input name="clave" type="password" autocomplete="off" spellcheck="false" placeholder="xai-"></label><button type="submit">${u.guardar}</button><small>${u.claveNota}</small></form></details></div></div>`,
    taller: `<div class="mesa"><p class="pieza" data-pieza aria-live="polite">${u.ayuda}</p>${paleta(l)}
      ${haz(T.hazanas.map((h) => [h.id, h.nombre]))}
      <label class="control"><span>${u.separar}</span><input type="range" min="0" max="100" value="0" data-control="separar"></label>
      <div class="fila"><button type="button" class="ficha" aria-pressed="true" data-llave="piel">${u.piel}</button><button type="button" class="ficha" aria-pressed="false" data-llave="calle">${u.calle}</button></div></div>`,
  };
  return T.capitulos.map((c, i) => {
    const H = i === 0 ? 'h1' : 'h2'; const datos = c.datos ? `<dl>${c.datos.map(([v, n]) => `<div><dt>${v}</dt><dd>${n}</dd></div>`).join('')}</dl>` : '';
    return `<section class="cap" id="${c.id}" data-i="${i}"><div class="hoja"><div class="texto"><${H}>${c.titulo}</${H}>${c.texto ? `<p>${c.texto}</p>` : ''}${datos}${extras[c.id] ?? ''}</div></div></section>`;
  }).join('\n');
}
export function fuentes(l: Idioma): string {
  const f = TEXTOS[l].fuentes;
  return `<h2>${f.titulo}</h2><p class="intro">${f.intro}</p><ul>${f.filas.map(([d, e, url, s]) => `<li><strong>${d}</strong><span>${e}</span><a href="${url}" rel="noopener" target="_blank">${s}</a></li>`).join('')}</ul><p>${f.cierre}</p><p><a class="boton" href="https://github.com/pablo2611/optimus-gen-3-tesla" rel="noopener" target="_blank">${f.repo}</a></p><p class="aviso">${f.aviso}</p>`;
}
