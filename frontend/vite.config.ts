import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    proxy: {
      '/api': {
        target: process.env.VITE_BACKEND_ORIGIN || 'http://127.0.0.1:8009',
        changeOrigin: true,
        secure: false,
      },
      '/media': { target: process.env.VITE_BACKEND_ORIGIN || 'http://127.0.0.1:8009', changeOrigin: true },
      '/health': { target: process.env.VITE_BACKEND_ORIGIN || 'http://127.0.0.1:8009', changeOrigin: true },
      '/ws': {
        target: process.env.VITE_BACKEND_WS_ORIGIN || 'ws://127.0.0.1:8009',
        ws: true,
        changeOrigin: true,
      },
    },
  },
})
