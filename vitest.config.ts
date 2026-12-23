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
    reporters: process.env.VITEST_HTML_REPORT === '1'
      ? [['html', { outputDir: './reports/html' }]]
      : undefined,
    coverage: {
      provider: 'istanbul',
      include: ['src/**'],
    },
  },
})
