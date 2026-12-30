import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './', // radi i iz podfoldera
  plugins: [react()],
  server: { port: 5187 },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
})
