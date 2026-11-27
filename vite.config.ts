import { defineConfig } from 'vite'

export default defineConfig({
  root: 'web',
  base: './',
  build: { outDir: '../artifacts/generated/web', emptyOutDir: true },
})
