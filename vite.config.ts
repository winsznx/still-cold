import { fileURLToPath } from 'node:url'
import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'
import { contentPages, offlineSite } from './scripts/vite-plugins.ts'

const page = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  base: './',
  plugins: [preact(), contentPages(), offlineSite()],
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        landing: page('index.html'),
        app: page('app/index.html'),
        evidence: page('evidence/index.html'),
        sensor: page('sensor-test/index.html'),
      },
    },
  },
})
