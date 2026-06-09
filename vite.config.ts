import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Proxy API calls to the backend during local dev so the browser only ever
    // talks to one origin (no CORS). Override the target with VITE_DEV_API_TARGET.
    proxy: {
      '/api': {
        target: process.env.VITE_DEV_API_TARGET ?? 'http://localhost:8787',
        changeOrigin: true,
      },
    },
  },
})
