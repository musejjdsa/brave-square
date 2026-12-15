import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'es2024',
    sourcemap: false,
    chunkSizeWarningLimit: 1600,
  },
});
