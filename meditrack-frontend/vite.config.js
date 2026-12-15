import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': {
        target: 'https://meditrack-backend-fee1.onrender.comhttps://meditrack-backend-fee1.onrender.com:8081',
        changeOrigin: true,
      },
    },
  },
});