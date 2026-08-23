import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    alias: {
      '@': resolve(__dirname, './src'),
    },
    // We want to hit the local Supabase DB
    env: {
      NODE_ENV: 'test',
    },
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
});
