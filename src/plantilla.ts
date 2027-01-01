import { TEXTOS, type Idioma } from './textos.ts';
/** HTML de los capítulos. Lo usa Vite al compilar (español) y el navegador al cambiar de idioma. */
export function historia(l: Idioma): string {
  const T = TEXTOS[l], u = T.ui;
  return T.capitulos.map((c, i) => {
    const H = i === 0 ? 'h1' : 'h2';
    const datos = c.datos ? `<dl>${c.datos.map(([v, n]) => `<div><dt>${v}</dt><dd>${n}</dd></div>`).join('')}</dl>` : '';
    const extra = i === 0
      ? `<p class="acciones"><button type="button" class="boton" data-accion="empezar">${u.empezar}</button><span>${u.empezarMudo}</span></p>`
      : c.id === 'mano' ? `<label class="control"><span>${u.mano}</span><input type="range" min="0" max="100" value="12" data-control="mano"></label>`
      : c.id === 'taller' ? `<div class="mesa"><p class="pieza" data-pieza aria-live="polite">${u.ayuda}</p>
        <label class="control"><span>${u.separar}</span><input type="range" min="0" max="100" value="0" data-control="separar"></label>
        <label class="control"><span>${u.cerrar}</span><input type="range" min="0" max="100" value="12" data-control="manos"></label>
        <div class="llaves"><button type="button" aria-pressed="true" data-llave="piel">${u.piel}</button><button type="button" aria-pressed="false" data-llave="caminar">${u.caminar}</button><button type="button" aria-pressed="false" data-llave="agachar">${u.agachar}</button></div></div>` : '';
    return `<section class="cap" id="${c.id}" data-i="${i}"><div class="hoja"><div class="texto"><${H}>${c.titulo}</${H}><p>${c.texto}</p>${datos}${extra}</div></div></section>`;
  }).join('\n');
}
export function fuentes(l: Idioma): string {
  const f = TEXTOS[l].fuentes;
  return `<h2>${f.titulo}</h2><p class="intro">${f.intro}</p><ul>${f.filas.map(([d, e, url, s]) => `<li><strong>${d}</strong><span>${e}</span><a href="${url}" rel="noopener" target="_blank">${s}</a></li>`).join('')}</ul><p>${f.cierre}</p><p><a class="boton" href="https://github.com/pablo2611/optimus-gen-3-tesla" rel="noopener" target="_blank">${f.repo}</a></p><p class="aviso">${f.aviso}</p>`;
}
