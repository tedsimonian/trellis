import process from 'node:process';

import { formatArtefact, writeArtefact } from '@trellis/artefacts';
import { argument } from '@trellis/config';

import { pullCatalogue } from './pull.js';
import { registeredModelIds, runProbes, type ProbedModel } from './probe-run.js';

const FAILURE = 1;

const USAGE = 2;

const USAGE_TEXT = [
  'usage: model-registry <pull|probe> [--model <id>]',
  '  pull            rewrites data/models/catalogue.json from the gateway listing',
  '  probe           rewrites data/models/conformance.json from a live probe run',
  '  probe --model   measures one model and prints it, without writing anything',
].join('\n');

const now = new Date();

async function pull(): Promise<number> {
  const { artefact, count } = await pullCatalogue(now);
  await writeArtefact(await formatArtefact(artefact));
  console.log(`wrote ${artefact.path}`);
  console.log(`${String(count)} language models, pulled ${now.toISOString()}`);
  return 0;
}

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
