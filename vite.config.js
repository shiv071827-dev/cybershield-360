import { defineConfig } from 'vite';

export default defineConfig({
  base: '/cybershield-360/',
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          gsap: ['gsap'],
        },
      },
    },
  },
});
