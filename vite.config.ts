import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// base './' para que funcione en GitHub Pages, Vercel o cualquier subcarpeta
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})
