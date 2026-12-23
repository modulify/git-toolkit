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
      formats: ['es', 'cjs'],
      entry: {
        'index': resolve(import.meta.dirname, './src/index.ts'),
        'git': resolve(import.meta.dirname, './src/git.ts'),
        'shell': resolve(import.meta.dirname, './src/shell.ts'),
        'stream': resolve(import.meta.dirname, './src/stream.ts'),
      },
      fileName: (format, name) => `${name}.${{
        es: 'mjs',
        cjs: 'cjs',
      }[format as 'es' | 'cjs']}`,
    },
    minify: false,
    rollupOptions: {
      external: [
        /node:[a-zA-Z]*/,
      ],
      output: {
        exports: 'named',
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
