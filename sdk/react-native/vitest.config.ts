import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    pool: 'forks',
    server: {
      deps: {
        inline: ['react', 'react/jsx-dev-runtime', 'react/jsx-runtime'],
      },
    },
    alias: {
      'expo-sqlite': path.resolve(__dirname, 'tests/mocks/expo-sqlite.ts'),
      react: path.resolve(__dirname, 'node_modules/react/index.js'),
    },
  },
});
