import path from 'node:path'
import { defineConfig } from 'vitest/config'

/**
 * Configuration dédiée à Vitest : évite de démarrer les plugins SSR/Nitro
 * de `vite.config.ts` pendant l'exécution des tests unitaires.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
      '#': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
})
