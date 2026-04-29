import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icones/favicon.ico',
        'icones/apple-touch-icon.png',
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
          { src: '/icones/logo-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*\.supabase\.co\/.*/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'supabase-api',
              networkTimeoutSeconds: 10,
              expiration: { maxEntries: 50, maxAgeSeconds: 60 * 5 },
            },
          },
        ],
        navigateFallback: '/offline.html',
      },
    }),
  ],
})
