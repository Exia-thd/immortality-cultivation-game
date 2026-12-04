import { defineConfig } from 'vite';

const port = Number(process.env.ADE_PORT || process.env.PORT || 4100);

export default defineConfig({
  server: {
    port,
    host: true,
    strictPort: false,
  },
  preview: {
    port,
    host: true,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
