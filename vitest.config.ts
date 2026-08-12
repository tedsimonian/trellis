import { defineConfig } from 'vitest/config';
import { reactNative } from 'vitest-native';

/**
 * Two suites, one runner.
 *
 * Almost everything in this repository is a pure module: it takes its inputs as
 * arguments, reads no clock and draws nothing, and it is tested in plain Node in
 * milliseconds. That split is deliberate and nothing here is allowed to erode
 * it.
 *
 * The drawing layer is the exception, and 2026-08-10 is why it stopped being
 * untested. Two defects shipped that day and neither was reachable from a pure
 * module: the clock was read once per mount so the app never rolled over to a
 * new day, and the have-or-need mark drew two of its three states identically.
 * A renderer is the only thing that can see either one.
 *
 * So the two suites are separated rather than merged. `pure` runs exactly as it
 * did before, with no React Native anywhere near it. `drawn` mounts real React
 * Native components, and only the files that need it pay for the Flow-stripping
 * transform that makes React Native's own source loadable under Node.
 *
 * The line between them is the file extension: a `.test.ts` is a pure module's
 * test and a `.test.tsx` renders something. That is a rule a reader can apply
 * without opening the file.
 */

/**
 * Where each suite looks for its tests, given an extension.
 *
 * The three workspace roots are listed rather than a bare `**` so that a stray
 * test in `node_modules` or in a build output can never be collected.
 *
 * @param extension - `ts` for the pure suite, `tsx` for the drawn one.
 * @returns The glob list for that suite.
 */
function testsEnding(extension: 'ts' | 'tsx'): string[] {
  return [
    `apps/**/*.test.${extension}`,
    `packages/**/*.test.${extension}`,
    `tools/**/*.test.${extension}`,
  ];
}

/**
 * How long a single test may take, in milliseconds.
 *
 * The immutability probes start an in-process PostgreSQL (PGlite) and a
 * whole-season simulation replays 200-plus days, so the default 5 s ceiling is
 * too tight for the two suites that matter most.
 */
const TEST_TIMEOUT_MS = 120_000;

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'pure',
          include: testsEnding('ts'),
          testTimeout: TEST_TIMEOUT_MS,
          hookTimeout: TEST_TIMEOUT_MS,
        },
      },
      {
        // Android rather than the plugin's iOS default, because Android is the
        // platform this app builds for; iOS is deferred per plan section 2.5.
        // `ambient-light.ts` branches on `Platform.OS`, so the answer is not
        // cosmetic.
        plugins: [reactNative({ platform: 'android' })],
        // Rooted in the app rather than in the repository, because React, React
        // Native and the JSX runtime are the app's dependencies and nothing else
        // in this workspace draws. Resolving from here is what keeps one copy of
        // React in the tree; a second copy is the classic way a renderer starts
        // reporting hook errors that the real app never sees.
        root: 'apps/app',
        test: {
          name: 'drawn',
          include: ['**/*.test.tsx'],
          // Unmounts what the last test drew. React Native Testing Library does
          // this itself only where `afterEach` is a global, and Vitest's globals
          // are off here on purpose; `vitest.setup.ts` says what goes wrong
          // without it.
          setupFiles: ['./vitest.setup.ts'],
          testTimeout: TEST_TIMEOUT_MS,
          hookTimeout: TEST_TIMEOUT_MS,
        },
      },
    ],
    coverage: {
      // Istanbul-format output, which is what `fallow audit --coverage` reads
      // to score complexity against real test coverage rather than assuming
      // none. No threshold is set: coverage percentage is a vanity metric, and
      // the number is here to make another tool's judgement accurate.
      provider: 'istanbul',
      reporter: ['text-summary', 'json'],
      reportsDirectory: './coverage',
      include: [
        'apps/**/src/**/*.ts',
        'apps/**/src/**/*.tsx',
        'packages/**/src/**/*.ts',
        'packages/**/src/**/*.tsx',
        'tools/**/src/**/*.ts',
        'tools/**/src/**/*.tsx',
      ],
      exclude: [
        '**/generated/**',
        '**/*.test.ts',
        '**/*.test.tsx',
        '**/*.test-helper.ts',
        '**/*.test-helper.tsx',
      ],
    },
  },
});
