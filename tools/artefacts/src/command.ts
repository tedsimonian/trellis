import {
  driftedArtefacts,
  formatArtefact,
  writeArtefact,
  type GeneratedArtefact,
} from './artefact.js';

const USAGE_EXIT_CODE = 2;

const CHECK_WORD = 'check';

export interface ArtefactCommand {
  readonly writeWord: string;
  readonly usage: string;
  readonly agrees: (count: number) => string;
  readonly stale: string;
  readonly regenerate: string;
}

export interface ArtefactRun {
  readonly artefacts: readonly GeneratedArtefact[];
  readonly summary?: string;
  readonly explain?: (drifted: readonly string[]) => Promise<readonly string[]>;
}

async function write(run: ArtefactRun): Promise<number> {
  for (const artefact of run.artefacts) {
    await writeArtefact(artefact);
    console.log(`wrote ${artefact.path}`);
  }
  if (run.summary !== undefined) console.log(run.summary);
  return 0;
}

async function check(run: ArtefactRun, command: ArtefactCommand): Promise<number> {
  const drifted = await driftedArtefacts(run.artefacts);
  if (drifted.length === 0) {
    console.log(command.agrees(run.artefacts.length));
    return 0;
  }

  console.error(`${command.stale}\n`);
  for (const file of drifted) console.error(`  ${file}`);
  for (const line of (await run.explain?.(drifted)) ?? []) console.error(line);
  console.error(`\nRun \`${command.regenerate}\` and commit the result.`);
  return 1;
}

export async function runArtefactCommand(
  argv: readonly string[],
  command: ArtefactCommand,
  produce: () => Promise<ArtefactRun>,
): Promise<number> {
  const requested = argv[2] ?? command.writeWord;
  if (requested !== command.writeWord && requested !== CHECK_WORD) {
    console.error(command.usage);
    return USAGE_EXIT_CODE;
  }

  const produced = await produce();
  const artefacts = await Promise.all(produced.artefacts.map(formatArtefact));
  const run = { ...produced, artefacts };
  return requested === CHECK_WORD ? check(run, command) : write(run);
}
