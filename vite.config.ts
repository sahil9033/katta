import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Katta PWA build config.
// Design rules enforced here: fast first load (<200KB JS), installed full-screen app.
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Katta',
        short_name: 'Katta',
        description: 'Never miss what matters at college. Unofficial PVPPCOE student app.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F6F7FB',
        theme_color: '#3A36DB',
        categories: ['education', 'social'],
        icons: [
          { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: '/icons/maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        runtimeCaching: [
          {
            // Posters and note files: cache-first, keeps opened notes readable offline.
            urlPattern: /^https:\/\/(firebasestorage\.googleapis\.com|.*\.googleusercontent\.com)\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'katta-media',
              expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30 }
            }
          }
        ]
      },
      devOptions: { enabled: false }
    })
  ],
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks: {
          firebase: ['firebase/app', 'firebase/auth', 'firebase/database', 'firebase/storage']
        }
      }
    }
  }
})
