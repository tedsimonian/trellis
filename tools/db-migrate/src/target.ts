import { parseArgs } from 'node:util';

import type { RepositoryEnvFile } from '@trellis/config';

/**
 * Every environment this command will write to.
 *
 * Named rather than free text, so a typo is a refusal rather than a run against
 * a project nobody meant. The same two names `pnpm db:drift` sweeps, and the
 * same two files behind them.
 */
const EVERY_ENVIRONMENT: readonly RepositoryEnvFile[] = ['development', 'production'];

/**
 * Reads `--environment`, which this command cannot run without.
 *
 * `pnpm db:drift` defaults to both because asking is free and a project left
 * out of a sweep is the failure it exists to catch. This one writes, so there
 * is no default and no sweep: the one project being changed has to be a thing
 * the person running it typed.
 *
 * @param argv - The process argument vector.
 * @returns The environment to catch up.
 * @throws {Error} When the flag is absent, or names something else.
 */
export function chooseEnvironment(argv: readonly string[]): RepositoryEnvFile {
  const { values } = parseArgs({
    args: [...argv.slice(2)],
    options: {
      environment: { type: 'string' },
      'dry-run': { type: 'boolean' },
      'expect-project-ref': { type: 'string' },
    },
  });
  const named = values.environment;
  const found = EVERY_ENVIRONMENT.find((environment) => environment === named);
  if (found === undefined) {
    throw new Error(
      `--environment must be ${EVERY_ENVIRONMENT.join(' or ')}, and applying migrations to a hosted project is deliberate enough that there is no default.`,
    );
  }
  return found;
}
