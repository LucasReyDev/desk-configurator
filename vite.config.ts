import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command, isPreview }) => ({
  plugins: [react()],
  // GitHub Pages serves the build from https://<user>.github.io/desk-configurator/
  base: command === 'build' || isPreview ? '/desk-configurator/' : '/',
}))
