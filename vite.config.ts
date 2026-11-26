import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Hôtes autorisés : l'hôte public du proxy Base44 (suffixe variable) et l'hôte
// interne du bac à sable. Aucune valeur n'est écrite en dur : tout vient de
// l'environnement, avec des valeurs de repli pour un usage local dans VS Code.
const allowedHosts = [
  '.localhost',
  process.env.BASE44_SANDBOX_HOST_DOMAIN ? `.${process.env.BASE44_SANDBOX_HOST_DOMAIN}` : '',
  process.env.BASE44_PUBLIC_HOST_SUFFIX ? `3000-${process.env.BASE44_PUBLIC_HOST_SUFFIX}` : '',
].filter(Boolean);

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts,
    watch: { usePolling: process.env.CHOKIDAR_USEPOLLING === 'true' },
    proxy: {
      // Origine unique : le client et l'API partagent le port 3000.
      '/api': {
        target: process.env.API_PROXY_TARGET || 'http://127.0.0.1:8000',
        changeOrigin: false,
      },
    },
  },
  preview: { host: '0.0.0.0', port: 3000, strictPort: true },
});
