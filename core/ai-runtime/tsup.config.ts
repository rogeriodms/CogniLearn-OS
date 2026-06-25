import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  dts: true,
  clean: true,
  external: ['node-llama-cpp', /^@node-llama-cpp\//, /^@reflink\//],
});
