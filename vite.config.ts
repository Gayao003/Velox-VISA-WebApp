
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react()],
    server: {
      port: 5174,
      open: false,
      proxy: {
        '/api': {
          target: 'http://localhost:3002',
          changeOrigin: true,
          headers: {
            'x-api-key': env.API_TOKEN,
          },
        },
      },
    },
  };
});
