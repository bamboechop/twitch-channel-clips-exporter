import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'

const local = {
  host: 'localhost',
  port: 5173,
  strictPort: true,
  headers: {
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    'Cache-Control': 'no-store',
  },
}
export default defineConfig({ plugins: [vue(), tailwind()], server: local, preview: local })
