import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// In dev (on the host) /api is proxied to the Traefik gateway; in Docker, Traefik routes /api itself.
const gateway = process.env.API_PROXY_TARGET ?? 'http://localhost:8080'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: { '/api': { target: gateway, changeOrigin: false } },
  },
  preview: { port: 4173, proxy: { '/api': { target: gateway } } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./test/setup.ts'],
    css: false,
    include: ['test/**/*.test.{ts,tsx}'],
  },
})
