/**
 * Prettier configuration for the whole repository.
 *
 * `.mjs` rather than `.ts` because Prettier resolves a TypeScript config only
 * when a loader is present, and the format gate has to run with no extra setup.
 *
 * @type {import('prettier').Config}
 */
const config = {
  semi: true,
  singleQuote: true,
  trailingComma: 'all',
  printWidth: 100,
  proseWrap: 'preserve',
  overrides: [
    {
      // Curated data and generated SQL are read by people far more often than
      // they are edited, so they keep their own hand-chosen line breaks.
      files: ['data/**/*.yaml', 'supabase/migrations/*.sql'],
      options: { printWidth: 100 },
    },
  ],
};

export default config;
