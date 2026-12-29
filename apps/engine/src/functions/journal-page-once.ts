import { parseArgs } from 'node:util';

import { runCommandLine } from '@trellis/config';

import { now } from '../clock.js';
import { engineDependencies } from '../dependencies.js';
import { calendarDayIn } from '../timezone.js';
import { writePageFor } from './journal-page.js';
import { listJournalGardens } from './journal-store.js';

const SUCCESS = 0;

const REPORT_INDENT = 2;

interface Arguments {
  readonly personId: string;
  readonly at: Date;
}

function instantNamed(written: string): Date {
  const at = new Date(written);
  if (Number.isNaN(at.getTime())) throw new Error(`--at ${written} is not an instant.`);
  return at;
}

function argumentsFrom(argv: readonly string[]): Arguments {
  const { values } = parseArgs({
    args: [...argv.slice(2)],
    options: { person: { type: 'string' }, at: { type: 'string' } },
  });
  if (values.person === undefined) {
    throw new Error('Usage: pnpm engine:journal-page --person <person id> [--at <instant>]');
  }
  return { personId: values.person, at: instantNamed(values.at ?? now()) };
}

export async function run(argv: readonly string[]): Promise<number> {
  const { personId, at } = argumentsFrom(argv);
  const { client, settings } = engineDependencies();
  const garden = (await listJournalGardens(client)).find((one) => one.person_id === personId);
  if (garden === undefined) {
    throw new Error(`${personId} names no gardener with a place and a plant in this project.`);
  }
  const today = calendarDayIn(garden.timezone, at);
  const written = await writePageFor({ client, settings, at }, { personId, today });
  console.log(JSON.stringify(written, null, REPORT_INDENT));
  return SUCCESS;
}

await runCommandLine(run);
