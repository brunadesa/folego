import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Caminhos relativos no build: o app funciona em qualquer subpasta,
// como https://usuario.github.io/folego/ no GitHub Pages.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? './' : '/',
  plugins: [react()],
}))
