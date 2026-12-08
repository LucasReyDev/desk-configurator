import { readdirSync, statSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The .glb overrides shipped in public/models, known at build time so the page
// needs no network round trip to find out which models exist.
// Each with its size in bytes, so lite mode can keep the small ones.
const modelsDir = new URL('./public/models/', import.meta.url)
const glbModels = Object.fromEntries(
  readdirSync(modelsDir)
    .filter((f) => f.endsWith('.glb'))
    .map((f) => [f.slice(0, -4), statSync(new URL(f, modelsDir)).size]),
)

export default defineConfig(({ command, isPreview }) => ({
  plugins: [react()],
  base: command === 'build' || isPreview ? '/desk-configurator/' : '/',
  define: { __GLB_MODELS__: JSON.stringify(glbModels) },
}))
