import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['apps/**/*.test.ts', 'packages/**/*.test.ts', 'tools/**/*.test.ts'],
    // The immutability probes start an in-process PostgreSQL (PGlite) and a
    // whole-season simulation replays 200-plus days, so the default 5 s ceiling
    // is too tight for the two suites that matter most.
    testTimeout: 120_000,
    hookTimeout: 120_000,
    coverage: {
      // Istanbul-format output, which is what `fallow audit --coverage` reads
      // to score complexity against real test coverage rather than assuming
      // none. No threshold is set: coverage percentage is a vanity metric, and
      // the number is here to make another tool's judgement accurate.
      provider: 'istanbul',
      reporter: ['text-summary', 'json'],
      reportsDirectory: './coverage',
      include: ['apps/**/src/**/*.ts', 'packages/**/src/**/*.ts', 'tools/**/src/**/*.ts'],
      exclude: ['**/generated/**', '**/*.test.ts', '**/*.test-helper.ts'],
    },
  },
});
