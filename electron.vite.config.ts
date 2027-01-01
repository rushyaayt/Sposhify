import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function copySqlWasmPlugin() {
  return {
    name: 'copy-sql-wasm',
    closeBundle() {
      const src = resolve(__dirname, 'node_modules/sql.js/dist/sql-wasm.wasm')
      const destDir = resolve(__dirname, 'out/main')
      const dest = resolve(destDir, 'sql-wasm.wasm')
      if (existsSync(src)) {
        mkdirSync(destDir, { recursive: true })
        copyFileSync(src, dest)
      }
    }
  }
}

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin(), copySqlWasmPlugin()],
    resolve: {
      alias: {
        '@shared': resolve('src/shared'),
        '@main': resolve('src/main')
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@shared': resolve('src/shared')
      }
    }
  },
  renderer: {
    resolve: {
      alias: {
        '@shared': resolve('src/shared'),
        '@renderer': resolve('src/renderer/src')
      }
    },
    plugins: [react(), tailwindcss()]
  }
})
