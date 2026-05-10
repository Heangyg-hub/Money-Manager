import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    basicSsl()
  ],
  server: {
    https: true,
    host: '0.0.0.0',   // expose on all network interfaces (LAN access)
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://192.168.1.160:5000',
        changeOrigin: true,
        secure: false
      },
      '/uploads': {
        target: 'http://192.168.1.160:5000',
        changeOrigin: true,
        secure: false
      }
    }
  }
})

