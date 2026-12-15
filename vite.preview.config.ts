import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Self-contained single-file preview: JS + CSS inlined, no external assets.
// Output: preview/brave-square.html (renamed from index.html by the plugin
// via the rollup output naming below is not possible, so we emit to preview/
// and scripts/build-preview.mjs is not needed: viteSingleFile inlines into
// the generated index.html; `npm run build:preview` then renames it.)
export default defineConfig({
  plugins: [viteSingleFile()],
  build: {
    target: 'es2024',
    outDir: 'preview',
    emptyOutDir: false,
    sourcemap: false,
    chunkSizeWarningLimit: 4096,
    rollupOptions: {
      output: { inlineDynamicImports: true },
    },
  },
});
