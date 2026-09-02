import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO_ROOT } from './paths.js';

/**
 * What a command has to name to have asked whether its project is there.
 *
 * Two names rather than one, because the two callers want different things
 * from the same answer. A command that writes refuses outright through
 * `refuseAProjectThatIsGone`; `pnpm db:drift` asks about the project each
 * environment file names, in one run, and reports each answer, so it reads
 * `askWhetherProjectAnswers` and turns a project that is not there into a line
 * of its own report.
 *
 * They are strings rather than imports because what this reads is source: a
 * command that imported the guard and never called it would still typecheck,
 * and a command that never imports it at all is what this is looking for.
 */
const REFUSES = 'refuseAProjectThatIsGone';
const REPORTS = 'askWhetherProjectAnswers';
const HAS_ASKED = [REFUSES, REPORTS];

/**
 * What it looks like when a command resolves a hosted project.
 *
 * Every one of these turns an environment file into a Supabase project
 * reference, which is the moment the guard exists to sit after. Reading the
 * address alone is deliberately not on this list: `apps/app` reads it at run
 * time on a phone and the visual harness sets it for a dev server, and neither
 * of those is a command reaching a hosted project.
 */
const RESOLVES_A_PROJECT = [
  'resolvePublishTarget',
  'readDriftTarget',
  'resolveProductionEnv',
  'projectRefIn',
];

/** How a root script names the file it runs. */
const TSX_ENTRY_POINT = /(?:^|\s)tsx\s+(\S+\.ts)/u;

/**
 * The one file that resolves a project, is reached by a command, and does not
 * ask, with the reason it does not.
 *
 * `loadEngineEnv` is what the deployed serverless function starts on. It is
 * synchronous, and it is read by the daily pass, the digest, the forecast-
 * changed handler and the Supabase client alike, so a lookup inside it would
 * run on every cold start of a function that is already talking to the project
 * it would be asking about. `apps/engine/src/run-once.ts` is where the engine
 * asks instead, because that one is a command a person runs against whatever
 * `.env` happens to hold.
 */
const ASKS_NOWHERE = 'apps/engine/src/env.ts';

/**
 * Every file a command's own package holds, as one string.
 *
 * The whole directory rather than the entry point alone, because every command
 * in this repository is two lines calling a `run` beside it, so reading the
 * entry point would prove nothing about any of them.
 *
 * @param from - The directory to walk, relative to the repository root.
 * @returns Its source files joined, tests left out.
 */
function sourceUnder(from: string): string {
  const parts: string[] = [];
  for (const entry of readdirSync(path.join(REPO_ROOT, from), { withFileTypes: true })) {
    if (entry.isDirectory()) {
      parts.push(sourceUnder(`${from}/${entry.name}`));
      continue;
    }
    if (!entry.name.endsWith('.ts') || entry.name.includes('.test.')) continue;
    parts.push(readFileSync(path.join(REPO_ROOT, from, entry.name), 'utf8'));
  }
  return parts.join('\n');
}

/**
 * Every command this repository has, derived from the scripts that run them.
 *
 * The root `package.json` is what a person types, so it is the only honest
 * definition of what a command is here. A hand-kept list beside it would be a
 * hole in this check the day somebody adds a script.
 *
 * @returns One directory per command, without repeats.
 */
function commandDirectories(): readonly string[] {
  const { scripts } = JSON.parse(readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')) as {
    readonly scripts: Readonly<Record<string, string>>;
  };
  const directories = Object.values(scripts).flatMap((script) => {
    const entry = TSX_ENTRY_POINT.exec(script);
    return entry === null ? [] : [path.posix.dirname(entry[1] ?? '')];
  });
  return [...new Set(directories)].sort((left, right) => left.localeCompare(right));
}

describe('every command that resolves a hosted project asks whether it is there', () => {
  it.each(commandDirectories())('%s', (directory) => {
    const source = sourceUnder(directory);
    if (!RESOLVES_A_PROJECT.some((marker) => source.includes(marker))) return;
    // A command added tomorrow that reads a project reference out of an
    // environment file fails here until it asks, which is the half a written
    // list of commands could never do on its own.
    expect(HAS_ASKED.some((name) => source.includes(name))).toBe(true);
  });

  it("leaves the engine's own environment reader alone, on purpose", () => {
    // Stated as a test rather than as a comment, because this is the one place
    // somebody would helpfully add the guard and make every scheduled run in
    // production pay for a DNS lookup it has no use for.
    expect(readFileSync(path.join(REPO_ROOT, ASKS_NOWHERE), 'utf8')).not.toContain(REFUSES);
  });
});
