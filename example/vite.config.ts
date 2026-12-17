import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

// The example imports the library straight from ../src, so the page always
// shows what the current source parses. `BASE` is set by the Pages workflow.
export default defineConfig({
  base: process.env.BASE ?? '/',
  resolve: {
    alias: {
      'dxf-json': fileURLToPath(new URL('../src/index.ts', import.meta.url)),
    },
  },
  server: {
    fs: { allow: ['..'] },
  },
  worker: { format: 'es' },
  build: { target: 'es2022' },
})
