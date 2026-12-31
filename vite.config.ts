import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'],
        // Caminhos reservados do Firebase, usados no login com o Google.
        navigateFallbackDenylist: [/^\/__\//],
      },
      manifest: {
        name: 'Agenda da família',
        short_name: 'Agenda',
        description: 'Eventos, consultas e compromissos da família',
        lang: 'pt-BR',
        display: 'standalone',
        background_color: '#292b2f',
        theme_color: '#292b2f',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
