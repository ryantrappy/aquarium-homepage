import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import { nitro } from 'nitro/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fishModelDefines } from './scripts/fish-model-sizes.ts'

export default defineConfig({
  define: fishModelDefines,
  cacheDir: 'node_modules/.vite-main',
  plugins: [tanstackStart(), nitro(), react()],
})
