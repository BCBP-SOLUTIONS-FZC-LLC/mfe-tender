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
    setupFiles: ['./test/setup.ts'],
    // Lazy routes and the first catalog load are slow under v8 coverage on shared CI runners.
    testTimeout: 20_000,
    include: ['test/{unit,integration,e2e,contract}/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      reportsDirectory: 'coverage',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.d.ts', 'src/**/*.css'],
      reportOnFailure: true,
    },
  },
})
