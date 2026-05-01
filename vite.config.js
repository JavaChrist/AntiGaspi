import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf-8'))

export default defineConfig(({ mode }) => {
  // Charge .env / .env.local pour exposer process.env aux helpers Vite
  // (sans casser le contrat habituel : on ne fait QUE lire ici).
  const env = loadEnv(mode, process.cwd(), '')

  return {
    // Injecte la version du package.json comme valeur par défaut de
    // VITE_APP_VERSION si la variable n'est pas explicitement fournie.
    // Permet à Sentry de grouper les erreurs par release sans config manuelle.
    define: {
      'import.meta.env.VITE_APP_VERSION': JSON.stringify(env.VITE_APP_VERSION || pkg.version),
    },
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        includeAssets: [
          'icones/favicon.ico',
          'icones/apple-touch-icon.png',
          'icones/avatar-christian.png',
          'offline.html',
        ],
        manifest: {
          name: 'AntiGaspi — Anti-gaspi alimentaire',
          short_name: 'AntiGaspi',
          description: 'Suivez vos produits, évitez le gaspillage et générez des recettes IA.',
          theme_color: '#10B981',
          background_color: '#0A0A0A',
          display: 'standalone',
          orientation: 'portrait',
          scope: '/',
          start_url: '/',
          lang: 'fr',
          icons: [
            { src: '/icones/logo-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icones/logo-512.png', sizes: '512x512', type: 'image/png' },
            {
              src: '/icones/logo-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,webp}'],
          // Importe le handler de notifications Web Push dans le SW généré
          // (cf. public/push-handler.js : événements `push` et `notificationclick`).
          importScripts: ['/push-handler.js'],
          // Le nouveau SW prend le contrôle immédiatement (évite que le mobile
          // reste bloqué sur une vieille version cachée après un déploiement)
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          // Pour un SPA React, toutes les navigations doivent renvoyer index.html
          // (sinon React Router ne peut pas gérer les routes côté client).
          // offline.html est utilisé uniquement quand index.html n'est pas en cache.
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/icones\//, /\.[a-zA-Z0-9]+$/],
          runtimeCaching: [
            {
              // Cache UNIQUEMENT les GET vers l'API REST Supabase.
              // Les Edge Functions (POST, dynamique) et le Realtime
              // (WebSocket) ne doivent JAMAIS passer par le SW.
              urlPattern: ({ url, request, sameOrigin: _ }) =>
                request.method === 'GET' &&
                url.hostname.endsWith('.supabase.co') &&
                !url.pathname.startsWith('/functions/') &&
                !url.pathname.startsWith('/realtime/'),
              handler: 'NetworkFirst',
              method: 'GET',
              options: {
                cacheName: 'supabase-api',
                networkTimeoutSeconds: 10,
                expiration: { maxEntries: 50, maxAgeSeconds: 60 * 5 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: ({ url, request }) =>
                request.method === 'GET' && url.hostname === 'world.openfoodfacts.org',
              handler: 'NetworkFirst',
              method: 'GET',
              options: {
                cacheName: 'openfoodfacts-api',
                networkTimeoutSeconds: 8,
                expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts',
                expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
      }),
    ],
  }
})
