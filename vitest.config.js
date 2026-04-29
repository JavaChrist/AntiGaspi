import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Config Vitest dédiée — séparée de vite.config.js pour que les tests
// ne dépendent pas de la config PWA / build de production.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    // globals: true permet à @testing-library/react de récupérer afterEach
    // automatiquement et de cleanup le DOM entre chaque test.
    globals: true,
    include: ['src/**/*.{test,spec}.{js,jsx}'],
    css: false,
  },
})
