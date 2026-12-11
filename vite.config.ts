import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/base/',
  plugins: [tailwindcss()],
  build: {
    outDir: 'site-dist',
    rollupOptions: {
      input: {
        home: resolve(process.cwd(), 'index.html'),
        releases: resolve(process.cwd(), 'releases.html'),
      },
    },
  },
});
