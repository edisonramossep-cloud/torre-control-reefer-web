/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Configuración de Vite + Vitest
export default defineConfig({
  plugins: [react()],
  // Rutas relativas: la app funciona en GitHub Pages (subcarpeta) y en local
  base: './',
  build: { chunkSizeWarningLimit: 1500 },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
