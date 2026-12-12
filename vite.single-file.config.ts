import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Le fichier unique ne référence aucun fichier voisin : favicon intégrée, pas d'icône d'écran d'accueil
// (l'installation passe par la version en ligne, en mode PWA).
const selfContained: Plugin = {
  name: 'abalofe-self-contained',
  transformIndexHtml(html) {
    const favicon = readFileSync('public/favicon.svg').toString('base64');
    return html
      .replace('href="./favicon.svg"', `href="data:image/svg+xml;base64,${favicon}"`)
      .replace(/\s*<link rel="apple-touch-icon"[^>]*>/, '');
  },
};

// Build « fichier unique » : code, styles et polices dans un seul abalofe.html, utilisable hors ligne
// (ouvert depuis le disque, envoyé par message ou copié sur une clé USB).
export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [selfContained, viteSingleFile()],
  build: {
    outDir: 'dist-single',
    emptyOutDir: true,
  },
});
