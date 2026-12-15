import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the build works under GitHub Pages /brave-square/.
  base: './',
  build: {
    target: 'es2024',
    sourcemap: false,
    chunkSizeWarningLimit: 1600,
  },
});
