import { defineConfig } from 'vite';
import { historia, fuentes } from './src/plantilla.ts';
import { TEXTOS } from './src/textos.ts';
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  plugins: [{
    name: 'historia',
    transformIndexHtml: { order: 'pre', handler: (h) => h.replaceAll('<!--titulo-->', TEXTOS.es.titulo).replaceAll('<!--descripcion-->', TEXTOS.es.descripcion).replace('<!--historia-->', historia('es')).replace('<!--fuentes-->', fuentes('es')) },
  }],
});
