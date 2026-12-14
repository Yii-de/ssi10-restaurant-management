import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // GitHub Codespaces serves the dev server on *.app.github.dev; Vite 6 rejects unknown hosts by default.
    allowedHosts: ['.app.github.dev'],
    // Used when VITE_API_BASE_URL is the relative "/api" (Codespaces): the browser only reaches this server.
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: false },
    },
  },
});
