import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import content from './build/content-plugin.js'

export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    content(),
  ],
  test: {
    include: ['tests/unit/**/*.test.js'],
  },
  server: {
    proxy: {
      '/api': {
        // `pnpm dev:api` runs the Worker API locally (wrangler dev)
        target: 'http://localhost:8787',
        changeOrigin: true,
      },
    },
  },
})
