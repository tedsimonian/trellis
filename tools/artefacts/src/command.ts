import {
  driftedArtefacts,
  formatArtefact,
  writeArtefact,
  type GeneratedArtefact,
} from './artefact.js';

/**
 * The command every generator in this repository is driven by.
 *
 * Three of them exist now, for the enumeration catalogue, the design tokens and
 * the seeded season, and they all do the same two things: write the artefacts,
 * or refuse to agree that the ones on disk are what the source would produce
 * today. That second mode is what makes a generated file trustworthy, so it is
 * worth having exactly one implementation of it rather than three that drift.
 *
 * What differs between them is only what they call things, which is what
 * `ArtefactCommand` carries.
 */

/** The exit code a word the command does not know produces. */
const USAGE_EXIT_CODE = 2;

/** The word every generator answers to, alongside the one that writes. */
const CHECK_WORD = 'check';

/** How one generator's command speaks. */
export interface ArtefactCommand {
  /** The word that asks for a write. It is also what the command does by default. */
  readonly writeWord: string;
  /** The usage line, printed when the word is neither that one nor `check`. */
  readonly usage: string;
  /** What a check prints when every artefact still matches its source. */
  readonly agrees: (count: number) => string;
  /** What a check prints above the files that no longer do. */
  readonly stale: string;
  /** The command that puts them right, as a person would type it. */
  readonly regenerate: string;
}

/** What a generator produced, and what it wants said about the run. */
export interface ArtefactRun {
  readonly artefacts: readonly GeneratedArtefact[];
  /** A line printed after the last file, where the file list does not say enough. */
  readonly summary?: string;
  /**
   * Says what actually differs, under the list of files that drifted.
   *
   * Naming a file is enough for a generator whose artefacts are short. It is
   * not enough for a document of a thousand keys, where finding the one that
   * moved otherwise means diffing two files by hand, so a generator that can
   * explain itself does.
   */
  readonly explain?: (drifted: readonly string[]) => Promise<readonly string[]>;
}

/** Writes every artefact over the copy in the repository. */
async function write(run: ArtefactRun): Promise<number> {
  for (const artefact of run.artefacts) {
    await writeArtefact(artefact);
    console.log(`wrote ${artefact.path}`);
  }
  if (run.summary !== undefined) console.log(run.summary);
  return 0;
}

/**
 * Reports every artefact on disk that the generator would not produce today.
 *
 * A hand edit and a stale regeneration look identical from here, and both are
 * refused.
 */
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

/**
 * Runs one generator's command.
 *
 * Writing is the default, because that is what someone who has just changed the
 * source wants, and `check` is what continuous integration asks for. The
 * artefacts are produced only once the word is known, so a mistyped one costs
 * nothing, and they are formatted before either mode sees them, which is what
 * makes `pnpm format` and a generator's own check agree.
 *
 * @param argv - The process argument vector, injected so this is testable.
 * @param command - What this generator calls things.
 * @param produce - Reads the sources and generates. Called once, after the word is read.
 * @returns The exit code.
 */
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
