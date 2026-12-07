import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const localModules = path.resolve(__dirname, 'node_modules')
const rootModules = path.resolve(__dirname, '../node_modules')
const resolvePkg = (pkg) =>
  fs.existsSync(path.join(localModules, pkg))
    ? path.join(localModules, pkg)
    : path.join(rootModules, pkg)

export default defineConfig({
  plugins: [
    react(),
    basicSsl()
  ],
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, '../shared'),
      react: resolvePkg('react'),
      'react-dom': resolvePkg('react-dom'),
      '@fingerprintjs/fingerprintjs': path.join(resolvePkg('@fingerprintjs/fingerprintjs'), 'dist/fp.esm.js')
    },
    dedupe: ['react', 'react-dom']
  },
  server: {
    https: true,
    host: 'localhost',
    port: 5173,
    fs: {
      allow: ['..']
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        secure: false
      },
      '/uploads': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        secure: false
      }
    }
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'vendor-qr', test: /node_modules[\\/](html5-qrcode|qrcode)/ },
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|react-router)/ },
            { name: 'vendor', test: /node_modules/ }
          ]
        }
      }
    }
  }
})
