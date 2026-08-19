/**
 * How a hosted Supabase project gets this repository's schema.
 *
 * Exported so the pieces can be tested and read on their own. The command is
 * `cli.ts`, and everything it decides is in `run.ts`.
 */

export { pushMigrations, stageMigrations } from './push.js';
export { run } from './run.js';
export { chooseEnvironment } from './target.js';
