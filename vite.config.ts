import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { federation } from '@module-federation/vite'
import moduleFederationConfig from './module-federation.config'

export default defineConfig({
  plugins: [tailwindcss(), react(), federation(moduleFederationConfig)],
  server: {
    port: 5003,
    strictPort: true,
    origin: 'http://localhost:5003',
    cors: true,
  },
  preview: {
    port: 5003,
    strictPort: true,
  },
  build: {
    target: 'esnext',
    modulePreload: false,
    minify: false,
    cssCodeSplit: false,
  },
})
