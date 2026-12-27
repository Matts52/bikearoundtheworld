import { defineConfig } from 'vite'
// Built city packs are served and shipped as they are.
export default defineConfig({ base: './', publicDir: 'data/packs', build: { target: 'es2023', chunkSizeWarningLimit: 1500 }, server: { port: 5173 } })
