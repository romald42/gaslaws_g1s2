import { defineConfig } from 'vite';

export default defineConfig({
  // відносні шляхи: dist/ відкривається з будь-якого статичного хостингу і з підпапки
  base: './',
  build: {
    chunkSizeWarningLimit: 1200,
  },
  test: {
    include: ['tests/**/*.test.js'],
    // тести термостата моделюють 1–1,5 години з кроком 1 мс
    testTimeout: 60000,
  },
});
