import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// base relative : le même build fonctionne sur GitHub Pages (/abalofe/) et en local.
export default defineConfig({
  base: './',
  plugins: [
    // Mode PWA : installable sur l'écran d'accueil et jouable hors ligne après une première visite.
    // Le service worker met en cache tout le jeu (code, styles, polices, icônes) ; une nouvelle version
    // se télécharge en arrière-plan et s'applique à l'ouverture suivante, sans interrompre une partie.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Abalofe — barrer avec son poids',
        short_name: 'Abalofe',
        description:
          "Jeu pour apprendre l'influence du poids de l'équipage sur la trajectoire d'un dériveur ou d'un catamaran.",
        lang: 'fr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        theme_color: '#0f5f6e',
        background_color: '#eef5f5',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,svg}'],
        // le fichier unique hors ligne est servi à part, sans passer par le cache de l'appli
        globIgnores: ['abalofe.html'],
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
});
