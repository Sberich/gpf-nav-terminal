import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['apexcharts', 'flatpickr'],
        },
      },
    },
  },
  server: {
    port: 3000,
    open: false,
  },
});
