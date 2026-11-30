
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const repositoryRoot = fileURLToPath(
  new URL('../', import.meta.url)
);

const sharedDirectory = fileURLToPath(
  new URL('../shared/', import.meta.url)
);

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');

  return {
    plugins: [react()],

    resolve: {
      alias: {
        '@shared': sharedDirectory,
      },
    },

    server: {
      port: 5173,

      fs: {
        allow: [repositoryRoot],
      },

      proxy: {
        '/api': {
          target:
            env.VITE_API_PROXY_TARGET ||
            'http://localhost:4000',
          changeOrigin: true,
        },
      },
    },
  };
});
