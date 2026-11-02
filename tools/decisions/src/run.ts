import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { runArtefactCommand, type ArtefactCommand } from '@trellis/artefacts';
import { REPO_ROOT } from '@trellis/config';

import {
  decisionIndex,
  isRecordFile,
  readRecord,
  unknownNumbers,
  type DecisionRecord,
} from './records.js';

const DECISIONS_DIRECTORY = 'decisions';

const COMMAND: ArtefactCommand = {
  writeWord: 'generate',
  usage: 'usage: decisions <generate|check>',
  agrees: () => 'decisions/README.md matches the decision records it is built from.',
  stale: 'decisions/README.md no longer matches the decision records it is built from:',
  regenerate: 'pnpm generate',
};

async function readRecords(): Promise<readonly DecisionRecord[]> {
  const directory = path.join(REPO_ROOT, DECISIONS_DIRECTORY);
  const names = (await readdir(directory)).filter(isRecordFile).sort();
  return Promise.all(
    names.map(async (name) =>
      readRecord({ name, text: await readFile(path.join(directory, name), 'utf8') }),
    ),
  );
}

export async function run(argv: readonly string[]): Promise<number> {
  const records = await readRecords();

  const unknown = unknownNumbers(records);
  if (unknown.length > 0) {
    console.error('A decision record changes a number no record holds:\n');
    for (const fault of unknown) console.error(`  ${fault}`);
    return 1;
  }

  return runArtefactCommand(argv, COMMAND, () =>
    Promise.resolve({
      artefacts: [decisionIndex(records)],
      summary: `${String(records.length)} decision records.`,
    }),
  );
}
