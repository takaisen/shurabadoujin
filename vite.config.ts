import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // GitHub Pages: https://takaisen.github.io/shurabadoujin/
  base: process.env.NODE_ENV === 'production' ? '/shurabadoujin/' : './'
})
