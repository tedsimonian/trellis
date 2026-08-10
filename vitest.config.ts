import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // `.tsx` is listed beside `.ts` so a test written against a drawn surface
    // runs rather than being silently skipped. Nothing renders components yet;
    // this is the pattern being ready before the first such test is written.
    include: [
      'apps/**/*.test.ts',
      'apps/**/*.test.tsx',
      'packages/**/*.test.ts',
      'packages/**/*.test.tsx',
      'tools/**/*.test.ts',
      'tools/**/*.test.tsx',
    ],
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
      // `.tsx` is measured too, so the figure `fallow audit --coverage` reads
      // describes the whole app rather than a repository where the drawing
      // layer does not exist. It is currently uncovered, and saying so is the
      // point.
      include: [
        'apps/**/src/**/*.ts',
        'apps/**/src/**/*.tsx',
        'packages/**/src/**/*.ts',
        'packages/**/src/**/*.tsx',
        'tools/**/src/**/*.ts',
        'tools/**/src/**/*.tsx',
      ],
      exclude: ['**/generated/**', '**/*.test.ts', '**/*.test.tsx', '**/*.test-helper.ts'],
    },
  },
});
