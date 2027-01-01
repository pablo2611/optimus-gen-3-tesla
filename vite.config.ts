import { defineConfig } from 'vite';
import { historia, fuentes } from './src/plantilla.ts';
import { TEXTOS } from './src/textos.ts';
// @ts-expect-error módulo de Node sin tipos
import { api } from './scripts/grok.mjs';
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  plugins: [{
    name: 'historia',
    configureServer(s) { s.middlewares.use((q, r, sigue) => { api(q, r).then((mio: boolean) => { if (!mio) sigue(); }, sigue); }); },
    transformIndexHtml: { order: 'pre', handler: (h) => h.replaceAll('<!--titulo-->', TEXTOS.es.titulo).replaceAll('<!--descripcion-->', TEXTOS.es.descripcion).replace('<!--historia-->', historia('es')).replace('<!--fuentes-->', fuentes('es')) },
  }],
});
