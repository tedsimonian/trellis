import { parseArgs } from 'node:util';

import { createAgentLayer } from '@trellis/agent';
import { runCommandLine } from '@trellis/command-line';
import { projectRefIn, refuseAProjectThatIsGone, REPOSITORY_ENV_FILE_NAMES } from '@trellis/config';

import { now } from './clock.js';
import { loadEngineEnv } from './env.js';
import { createPushSender } from './notify/push.js';
import {
  runExpirySweep,
  runSpacePass,
  type PassResult,
  type SweepResult,
} from './pipeline/pass.js';
import { createEngineClient } from './supabase.js';

/**
 * One pass over one garden space, run by hand.
 *
 * The same two functions the cron and the event run, against the same project,
 * with nothing mocked. It exists because a scheduled service is otherwise only
 * observable through its scheduler, and an operator asking "what would this
 * garden be told this morning" should not have to wait until morning or read a
 * trace to find out.
 *
 * Not in CI, for the same reason `pnpm crops:publish` is not: it needs a secret
 * and it writes to a live project.
 *
 *   pnpm engine:pass --space <garden space id>
 *
 * `--at` supplies the instant instead of the wall clock, which is the same
 * thing `--now` is on the simulator and the reason the clock is a parameter
 * everywhere below. A pass is a pure function of the assembled context and the
 * instant, so supplying one is how a morning is inspected before it arrives.
 */

/** The exit code a shell reads as success. */
const SUCCESS = 0;

/** How many spaces of indentation the printed report uses. */
const REPORT_INDENT = 2;

/** What the two arguments this command takes resolve to. */
interface Arguments {
  readonly spaceId: string;
  /** The instant the pass plans against, supplied or read from the wall clock. */
  readonly at: Date;
}

/**
 * The instant the pass plans against.
 *
 * The clock edge, exactly as the two Inngest functions read it: once, at the
 * top, and injected into everything below.
 *
 * @param given - What `--at` said, or nothing.
 * @returns The instant.
 * @throws {Error} When `--at` is not one.
 */
function instantFrom(given: string | undefined): Date {
  const at = new Date(given ?? now());
  if (Number.isNaN(at.getTime())) throw new Error(`--at ${given ?? ''} is not an instant.`);
  return at;
}

/**
 * Reads the two arguments, refusing anything the pass could not act on.
 *
 * @param argv - The process arguments, as `process.argv`.
 * @returns The space and the instant.
 * @throws {Error} When the space is not named, or `--at` is not an instant.
 */
function argumentsFrom(argv: readonly string[]): Arguments {
  const { values } = parseArgs({
    args: [...argv.slice(2)],
    options: { space: { type: 'string' }, at: { type: 'string' } },
  });
  if (values.space === undefined) {
    throw new Error('Usage: pnpm engine:pass --space <garden space id> [--at <instant>]');
  }
  return { spaceId: values.space, at: instantFrom(values.at) };
}

/** What the sweep and the pass did, in the shape this command prints. */
function report(at: Date, swept: SweepResult, pass: PassResult): string {
  return JSON.stringify(
    {
      at: at.toISOString(),
      expired: swept.expired.map((task) => task.headline),
      cancelled: pass.cancelled.map((entry) => ({ task: entry.task.id, why: entry.reason })),
      judged: pass.judged.map((entry) => ({
        template: entry.candidate.template_id,
        status: entry.status,
        reason: entry.reason,
      })),
      released: pass.released.map((task) => ({ id: task.id, headline: task.headline })),
      degradedReason: pass.degradedReason,
      interrupt: pass.interrupt,
    },
    null,
    REPORT_INDENT,
  );
}

/**
 * Refuses a hand-run pass aimed at a project that provably is not there.
 *
 * Here and not in `loadEngineEnv`, deliberately. That reader is what the
 * deployed function starts on, it is synchronous, and its values come from the
 * platform rather than from a file this repository keeps; a lookup in it would
 * put a name resolution in front of every serverless invocation to answer a
 * question about somebody's laptop. This command is the half that reads
 * `SUPABASE_URL` out of the repository's own `.env`, which is not in git, so it
 * is the half that can be aimed at a project that has been deleted.
 *
 * An address this cannot read a project reference out of is left alone rather
 * than refused: a self-hosted or local Supabase is a legitimate address and
 * this check has nothing to say about one.
 *
 * @param url - The project address the engine would talk to.
 * @throws {Error} When a name server says that project does not exist.
 */
async function refuseAGoneProject(url: string): Promise<void> {
  const projectRef = projectRefIn(url);
  if (projectRef === null) return;
  await refuseAProjectThatIsGone(
    projectRef,
    `SUPABASE_URL, from ${REPOSITORY_ENV_FILE_NAMES.development} at the repository root or a shell export over it`,
  );
}

/**
 * Runs the sweep and the pass over one space and prints what they did.
 *
 * @param argv - The process arguments, as `process.argv`.
 * @returns The exit code.
 * @throws {Error} When the space is not named, or a read or a write fails.
 */
export async function run(argv: readonly string[]): Promise<number> {
  const { spaceId, at } = argumentsFrom(argv);
  const env = loadEngineEnv();
  await refuseAGoneProject(env.SUPABASE_URL);
  const client = createEngineClient();
  const agent = await createAgentLayer({ now: () => at });
  const push = createPushSender(env.EXPO_ACCESS_TOKEN);

  const swept = await runExpirySweep(client, spaceId, at);
  const pass = await runSpacePass(client, agent, push, spaceId, at);
  if (pass === null) throw new Error(`${spaceId} names no live garden space in this project.`);

  console.log(report(at, swept, pass));
  return SUCCESS;
}

await runCommandLine(run);
