import { defineConfig } from 'vitest/config'
import { join } from 'node:path'

export default defineConfig({
  resolve: {
    alias: {
      '@': join(import.meta.dirname, './src/'),
      '~tests': join(import.meta.dirname, './tests/'),
      '~types': join(import.meta.dirname, './types/'),
    },
  },
  test: {
    coverage: {
      provider: 'istanbul',
      include: ['src/**'],
    },
  },
})
