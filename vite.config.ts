import { fileURLToPath } from 'node:url'
import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'

const page = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  base: './',
  plugins: [preact()],
  build: {
    target: 'es2022',
    rollupOptions: { input: { sensor: page('sensor-test/index.html') } },
  },
})
