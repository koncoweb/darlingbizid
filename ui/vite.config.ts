import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'ai-vendor': ['ai', '@ai-sdk/react'],
          'md-vendor': [
            'react-markdown',
            'remark-gfm',
            'remark-breaks',
            'highlight.js',
          ],
          'mastra-vendor': ['@mastra/client-js'],
          'ui-vendor': [
            'radix-ui',
            'class-variance-authority',
            'clsx',
            'tailwind-merge',
            'lucide-react',
            'use-stick-to-bottom',
          ],
        },
      },
    },
  },
  server: {
    port: 3000,
    host: 'localhost',
    proxy: {
      '/chat': {
        target: 'http://localhost:4111',
        changeOrigin: true,
      },
      '/gas-controller': {
        target: 'http://localhost:4111',
        changeOrigin: true,
      },
      '/gas-preview': {
        target: 'http://localhost:4111',
        changeOrigin: true,
      },
      '/workflow': {
        target: 'http://localhost:4111',
        changeOrigin: true,
      },
      '/api': {
        target: 'http://localhost:4111',
        changeOrigin: true,
      },
    },
  },
})
