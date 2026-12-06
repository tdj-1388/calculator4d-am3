import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  base: '/calculator4d-am3/',
  plugins: [react()],
  resolve: {
    alias: {
      '@core': r('./src/core'),
      '@cas': r('./src/cas'),
      '@render': r('./src/render'),
      '@ui': r('./src/ui'),
      '@state': r('./src/state'),
    },
  },
  test: { environment: 'node', include: ['tests/unit/**/*.test.ts'] },
});
