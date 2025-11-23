import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    open: true,
    // Desactivar caché para desarrollo
    headers: {
      'Cache-Control': 'no-store'
    }
  },
  // Forzar recarga de dependencias
  optimizeDeps: {
    force: true
  }
})
