import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Universal base path for both Electron (file://) and GitHub Pages (/shurabadoujin/)
export default defineConfig({
  plugins: [react()],
  base: './'
})

