import { defineConfig } from 'vite'

import dts from 'unplugin-dts/vite'

import {
  join,
  resolve,
} from 'node:path'

export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, './src'),
    },
  },

  build: {
    lib: {
      name: '@modulify/git-toolkit',
      formats: ['es'],
      entry: {
        'index': resolve(import.meta.dirname, './src/index.ts'),
        'git': resolve(import.meta.dirname, './src/git.ts'),
        'shell': resolve(import.meta.dirname, './src/shell.ts'),
        'stream': resolve(import.meta.dirname, './src/stream.ts'),
      },
      fileName: (_format, name) => `${name}.mjs`,
    },
    minify: false,
    rollupOptions: {
      external: [
        /node:[a-zA-Z]*/,
      ],
      output: {
        dir: join(import.meta.dirname, '/dist'),
      },
    },
  },

  plugins: [
    dts({
      exclude: [
        'scripts/**/*.*',
        'tests/**/*.*',
      ],
      insertTypesEntry: true,
      staticImport: true,
    }),
  ],
})
