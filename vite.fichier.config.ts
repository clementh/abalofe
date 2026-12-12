import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Build « fichier unique » : code, styles et polices dans un seul abalofe.html, utilisable hors ligne
// (ouvert depuis le disque, envoyé par message ou copié sur une clé USB).
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: {
    outDir: 'dist-fichier',
    emptyOutDir: true,
  },
});
