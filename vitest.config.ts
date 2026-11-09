import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'happy-dom',
    environmentOptions: {
      happyDOM: {
        url: 'http://localhost:5003/',
      },
    },
    setupFiles: ['./src/tests/setup.ts'],
    // Lazy routes and the first catalog load are slow under v8 coverage on shared CI runners.
    testTimeout: 20_000,
    include: ['src/tests/**/*.test.ts', 'src/tests/**/*.test.tsx', 'test/**/*.test.ts', 'test/**/*.test.tsx'],
    exclude: ['test/smoke/**', 'test/browser/**', 'node_modules/**'],
    env: {
      PUBLIC_APP1_URL: 'http://localhost:5001',
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      reportsDirectory: 'coverage',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.d.ts', 'src/**/*.css', 'src/tests/**'],
      reportOnFailure: true,
    },
  },
})
