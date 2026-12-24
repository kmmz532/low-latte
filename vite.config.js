import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: 'generateSW',
      filename: 'lumo-service-worker.js',
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['lumo-icon.svg'],
      manifest: {
        name: 'Lumo — AI Workspace',
        short_name: 'Lumo',
        id: './',
        description: 'ブラウザだけで使える、プライベートなAIワークスペース。',
        lang: 'ja',
        start_url: './',
        scope: './',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'any',
        background_color: '#0b0d12',
        theme_color: '#0b0d12',
        icons: [
          { src: './lumo-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }
        ]
      },
      workbox: {
        cleanupOutdatedCaches: true,
        globIgnores: ['**/assets/transformers-v4-*.js', '**/ai-wasm-worker/ai-wasm.worker.js'],
        navigateFallback: 'index.html',
        globPatterns: ['**/*.{js,css,html,svg,webmanifest,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /\/onnx-runtime(?:-v4)?\/.*\.(mjs|wasm)$/i,
            handler: 'CacheFirst',
            options: { cacheName: 'lumo-onnx-runtime', cacheableResponse: { statuses: [0, 200] }, expiration: { maxEntries: 4, maxAgeSeconds: 31536000 } }
          },
          {
            urlPattern: /\/assets\/.*wllama.*\.wasm$/i,
            handler: 'CacheFirst',
            options: { cacheName: 'lumo-wllama-runtime', cacheableResponse: { statuses: [0, 200] }, expiration: { maxEntries: 2, maxAgeSeconds: 31536000 } }
          },
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'lumo-fonts', expiration: { maxEntries: 12, maxAgeSeconds: 31536000 } }
          },
          {
            urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/npm\/(tesseract\.js@6\.0\.1|tesseract\.js-core@6\.0\.0)\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'lumo-ocr-engine', cacheableResponse: { statuses: [0, 200] }, expiration: { maxEntries: 24, maxAgeSeconds: 31536000 } }
          },
          {
            urlPattern: /^https:\/\/tessdata\.projectnaptha\.com\/4\.0\.0\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'lumo-ocr-language', cacheableResponse: { statuses: [0, 200] }, expiration: { maxEntries: 8, maxAgeSeconds: 31536000 } }
          }
        ]
      }
    })
  ],
  base: './',
  worker: { format: 'es' },
  build: { target: 'es2022', sourcemap: true }
});
