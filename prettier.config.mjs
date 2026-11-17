const config = {
  semi: true,
  singleQuote: true,
  trailingComma: 'all',
  printWidth: 100,
  proseWrap: 'preserve',
  overrides: [
    {
      files: ['data/**/*.yaml', 'supabase/migrations/*.sql'],
      options: { printWidth: 100 },
    },
  ],
};

export default config;
