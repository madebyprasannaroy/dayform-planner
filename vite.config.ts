import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  define: { __APP_BUILD_ID__: JSON.stringify(new Date().toISOString()) },
  plugins: [react(), tailwindcss(), VitePWA({
    registerType: 'autoUpdate',
    includeAssets: ['favicon.svg', 'icons/*.png'],
    manifest: {
      id: '/', name: 'Dayform — Your daily command center', short_name: 'Dayform',
      description: 'Make room for a good day. Your personal habits, tasks, and reflections, available offline.',
      theme_color: '#F4F1EA', background_color: '#F4F1EA', display: 'standalone', orientation: 'portrait',
      start_url: '/', scope: '/', lang: 'en', categories: ['productivity', 'lifestyle'],
      shortcuts: [{ name: 'Add Task', short_name: '+ Task', url: '/?action=quick-add', description: 'Capture a task instantly.', icons: [{ src: '/icons/shortcut-add-192.png', sizes: '192x192', type: 'image/png' }] }],
      icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: { clientsClaim: true, skipWaiting: true, cleanupOutdatedCaches: true, globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'], navigateFallback: '/index.html' },
  })],
})
