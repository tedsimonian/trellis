import { parseArgs } from 'node:util';

import { createAgentLayer } from '@trellis/agent';
import {
  projectRefIn,
  refuseAProjectThatIsGone,
  REPOSITORY_ENV_FILE_NAMES,
  runCommandLine,
} from '@trellis/config';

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

const SUCCESS = 0;

const REPORT_INDENT = 2;

interface Arguments {
  readonly spaceId: string;
  readonly at: Date;
}

function instantFrom(given: string | undefined): Date {
  const at = new Date(given ?? now());
  if (Number.isNaN(at.getTime())) throw new Error(`--at ${given ?? ''} is not an instant.`);
  return at;
}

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

function report(at: Date, swept: SweepResult, pass: PassResult): string {
  return JSON.stringify(
    {
      at: at.toISOString(),
      expired: swept.expired.map((task) => task.headline),
      filed: swept.filed.map((task) => task.headline),
      cancelled: pass.cancelled.map((entry) => ({ task: entry.task.id, why: entry.detail })),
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

async function refuseAGoneProject(url: string): Promise<void> {
  const projectRef = projectRefIn(url);
  if (projectRef === null) return;
  await refuseAProjectThatIsGone(
    projectRef,
    `SUPABASE_URL, from ${REPOSITORY_ENV_FILE_NAMES.development} at the repository root or a shell export over it`,
  );
}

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
