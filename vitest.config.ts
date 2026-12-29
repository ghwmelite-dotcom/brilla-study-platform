import { defineConfig } from 'vitest/config'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}', 'workers/**/*.test.ts', 'shared/**/*.test.ts'],
    // Canvas/Fabric suites are CPU-heavy. Bounding concurrency prevents
    // resource contention from turning deterministic 5s tests into flakes.
    // Local runs cap at 2 workers: this suite flakes on memory-constrained
    // Windows dev machines with unhandled `Timeout calling "onTaskUpdate"`
    // RPC errors (vitest#6479) when worker heaps push the machine into
    // paging — the main vitest process then stalls past birpc's hardcoded
    // 60s RPC timeout even though every test passes. Fewer live workers
    // keeps the combined node heap small enough to avoid the stalls.
    // CI runners are clean VMs with headroom, so they keep 4.
    maxWorkers: process.env.CI ? 4 : 2,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      // Mirror the test include patterns: instrument the modules the suites
      // actually exercise, not build output, scripts, or test scaffolding.
      include: ['src/**/*.{ts,tsx}', 'workers/**/*.ts'],
      exclude: [
        '**/*.test.{ts,tsx}',
        '**/*.d.ts',
        'src/types/**',
        'src/main.tsx',
        'src/vite-env.d.ts',
        'workers/api/tests/**',
      ],
      // P18 measured 23.28% statements. Keep CI above the previous baseline.
      thresholds: {
        lines: 23,
        functions: 35,
        statements: 23.28,
        branches: 60,
      },
    },
  },
})
