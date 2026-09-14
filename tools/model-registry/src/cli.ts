import process from 'node:process';

import { formatArtefact, writeArtefact } from '@trellis/artefacts';
import { argument } from '@trellis/config';

import { pullCatalogue } from './pull.js';
import { registeredModelIds, runProbes, type ProbedModel } from './probe-run.js';

/**
 * The two commands that keep `data/models` true.
 *
 * Neither belongs in continuous integration, and for the same reason the visual
 * harness does not: both need the gateway credential and both cost money.
 * `.github/workflows/ci.yml` is deliberately a workflow that needs no service
 * and no secret, and what holds the registry honest offline is the test beside
 * the package, which refuses a purpose routed to a model the probes never
 * admitted.
 *
 * Usage:
 *   pnpm models:pull
 *     pulls the gateway catalogue
 *   pnpm exec tsx tools/model-registry/src/cli.ts probe
 *     probes every registered model and commits the result
 *   pnpm exec tsx tools/model-registry/src/cli.ts probe --model <id>
 *     probes one and prints it, committing nothing
 *
 * Only the pull has a root script. The probe spends money on every run, so it is
 * typed out in full rather than sitting one word away in `package.json`.
 */

/** The exit code a shell reads as failure. */
const FAILURE = 1;

/** The exit code for a word this command does not know. */
const USAGE = 2;

const USAGE_TEXT = [
  'usage: model-registry <pull|probe> [--model <id>]',
  '  pull            rewrites data/models/catalogue.json from the gateway listing',
  '  probe           rewrites data/models/conformance.json from a live probe run',
  '  probe --model   measures one model and prints it, without writing anything',
].join('\n');

/** The wall clock, read once at the edge, which is the only place this product reads it. */
const now = new Date();

async function pull(): Promise<number> {
  const { artefact, count } = await pullCatalogue(now);
  await writeArtefact(await formatArtefact(artefact));
  console.log(`wrote ${artefact.path}`);
  console.log(`${String(count)} language models, pulled ${now.toISOString()}`);
  return 0;
}

/**
 * Probes the registry, or one model.
 *
 * `--model` deliberately writes nothing. Every record in the committed file
 * comes from one run of the whole suite, which is what lets `probed_at` mean
 * what it says and what makes the table it produces a comparison rather than a
 * pile of measurements taken on different days. So a single-model run is for
 * triaging one addition, and committing it means running the suite.
 *
 * @returns The exit code.
 */
async function probe(): Promise<number> {
  const named = argument('model');
  const modelIds = named === undefined ? await registeredModelIds() : [named];
  if (modelIds.length === 0) {
    console.error('No registry entries under data/models. Add one before probing.');
    return FAILURE;
  }

  const { artefact, probed } = await runProbes(modelIds, now, (message) => {
    console.log(message);
  });
  if (named === undefined) {
    await writeArtefact(await formatArtefact(artefact));
    console.log(`\nwrote ${artefact.path}`);
  } else {
    console.log('\nnot written: a committed record comes from a run of the whole suite.');
  }
  report(probed);
  return 0;
}

/**
 * Prints what the run measured, model by model.
 *
 * The judgement failures go to the terminal and not to the artefact, because
 * they are how an operator reads a score and the artefact is what the router
 * reads.
 *
 * @param probed - What the run produced.
 */
function report(probed: readonly ProbedModel[]): void {
  for (const entry of probed) {
    console.log(`${entry.modelId}: ${entry.record.tier ?? 'no tier'}`);
    for (const failure of entry.judgementFailures) console.log(`  ${failure}`);
  }
}

try {
  const word = process.argv[2];
  if (word === 'pull') process.exitCode = await pull();
  else if (word === 'probe') process.exitCode = await probe();
  else {
    console.error(USAGE_TEXT);
    process.exitCode = USAGE;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = FAILURE;
}
