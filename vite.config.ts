import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

const webRoot = fileURLToPath(new URL('./web', import.meta.url));

export default defineConfig({
  base: '/base/',
  root: webRoot,
  plugins: [tailwindcss()],
  build: {
    outDir: resolve(webRoot, 'site-dist'),
    rollupOptions: {
      input: {
        home: resolve(webRoot, 'index.html'),
        releases: resolve(webRoot, 'releases.html'),
      },
    },
  },
});
