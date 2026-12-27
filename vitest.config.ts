import { defineConfig } from 'vitest/config'
import { fishModelDefines } from './scripts/fish-model-sizes.ts'

export default defineConfig({
  define: fishModelDefines,
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
