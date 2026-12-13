import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  site: 'https://archgridstudio.com',
  trailingSlash: 'always',
  output: 'static',
  compressHTML: true,
  build: {
    format: 'directory',
    inlineStylesheets: 'never',
    // keep CSS grouped per-page to stay within the 40KB gzip budget
    assets: '_assets',
  },
  vite: {
    build: {
      cssCodeSplit: true,
      assetsInlineLimit: 2048,
      rollupOptions: {
        output: {
          // Three.js is isolated into its own lazily-loaded chunk (see src/scripts/webgl-loader.ts)
          manualChunks(id) {
            if (id.includes('node_modules/three')) return 'three';
            if (id.includes('node_modules/gsap')) return 'gsap';
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  },
  devToolbar: { enabled: false },
});
