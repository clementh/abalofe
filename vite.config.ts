import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// Canal de publication : la branche main est servie à la racine du site, la branche beta sous /beta/.
// La CI construit la bêta avec ABALOFE_CHANNEL=beta.
const isBeta = process.env.ABALOFE_CHANNEL === 'beta';

// Titre de l'onglet : on distingue la bêta d'un coup d'œil.
const channelTitle: Plugin = {
  name: 'abalofe-channel-title',
  transformIndexHtml(html) {
    return isBeta ? html.replace('<title>Abalofe</title>', '<title>Abalofe (bêta)</title>') : html;
  },
};

// base relative : le même build fonctionne sur GitHub Pages (/abalofe/ et /abalofe/beta/) et en local.
export default defineConfig({
  base: './',
  build: {
    // la vue 3D (three.js, environ 550 ko, 140 ko compressés) forme un morceau à part, chargé à son ouverture
    // seulement : le seuil d'alerte est relevé pour ce seul morceau, le reste du jeu fait 110 ko
    chunkSizeWarningLimit: 600,
  },
  plugins: [
    channelTitle,
    // Mode PWA : installable sur l'écran d'accueil et jouable hors ligne après une première visite.
    // Le service worker met en cache tout le jeu (code, styles, polices, icônes) ; une nouvelle version
    // se télécharge en arrière-plan et s'applique à l'ouverture suivante, sans interrompre une partie.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        // la bêta s'installe comme une appli à part, à côté de la version stable
        name: isBeta ? 'Abalofe bêta — barrer avec son poids' : 'Abalofe — barrer avec son poids',
        short_name: isBeta ? 'Abalofe bêta' : 'Abalofe',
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
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
        // Le service worker de la version stable couvre aussi /beta/ : sans cette exclusion, il servirait
        // sa propre page à la place de la bêta.
        navigateFallbackDenylist: isBeta ? [] : [/\/beta(\/|$)/],
      },
    }),
  ],
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
});
