import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Build a physically separate CPU-only Transformers.js worker. The default
// Transformers.js v4 backend imports the WebGPU ORT bundle, whose reduced
// operator build omits the CPU GatherBlockQuantized kernel required by LFM2.5 Q4.
export default defineConfig({
  base: './',
  publicDir: false,
  resolve: {
    alias: [
      { find: 'onnxruntime-web/webgpu', replacement: 'onnxruntime-web/wasm' }
    ]
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    outDir: 'public/ai-wasm-worker',
    emptyOutDir: true,
    lib: {
      entry: resolve(process.cwd(), 'src/ai-wasm.worker.js'),
      formats: ['es'],
      fileName: () => 'ai-wasm.worker.js'
    },
    rollupOptions: {
      output: {
        entryFileNames: 'ai-wasm.worker.js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]'
      }
    }
  }
});
