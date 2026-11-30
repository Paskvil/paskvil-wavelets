/// <reference types="vitest/config" />
import { defineConfig } from 'vite'

export default defineConfig({
  // dev: the demo page will live in demo/, served at /demo/
  // fixed port - 5173 (the Vite default) is often taken, 5180 is paskvil-bdpt's
  server: { port: 5181, strictPort: true, open: '/demo/' },

  build: {
    lib: {
      entry: 'src/index.ts',
      name: 'WaveletDemo',
      formats: ['es', 'iife'],
      fileName: (format) => (format === 'es' ? 'wavelets.js' : `wavelets.${format}.js`),
    },
  },

  test: {
    include: ['src/**/*.test.ts'],
  },
})
