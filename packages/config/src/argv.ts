import process from 'node:process';

/**
 * Reads a `--name value` flag from the command line.
 *
 * Every command in this repository takes long flags and nothing else. No
 * short forms, no positional arguments and no library: a tool that is run by
 * hand a few times a week is better served by a reader small enough to read
 * than by a dependency with a parser in it.
 *
 * @param name - The flag name, without the leading dashes.
 * @param argv - The argument vector, defaulting to this process's own.
 * @returns The value that followed the flag, or undefined when it is absent.
 */
export function argument(name: string, argv: readonly string[] = process.argv): string | undefined {
  const index = argv.indexOf(`--${name}`);
  return index === -1 ? undefined : argv[index + 1];
}

/**
 * Reads a flag that the command cannot run without.
 *
 * @param name - The flag name, without the leading dashes.
 * @param argv - The argument vector, defaulting to this process's own.
 * @returns The value that followed the flag.
 * @throws {Error} When the flag is absent.
 */
export function required(name: string, argv: readonly string[] = process.argv): string {
  const value = argument(name, argv);
  if (value === undefined) throw new Error(`Missing --${name}.`);
  return value;
}

/**
 * Reads a flag the command line may state more than once.
 *
 * `--space a.yaml --space b.yaml` is how a run names a garden of several
 * spaces, so the reader has to answer with all of them rather than with the
 * first. `argument` above stays the reader for everything that is stated once,
 * because a flag that quietly accepted a second value would hide a typo.
 *
 * @param name - The flag name, without the leading dashes.
 * @param argv - The argument vector, defaulting to this process's own.
 * @returns Every value that followed the flag, in the order they were written.
 */
export function argumentList(
  name: string,
  argv: readonly string[] = process.argv,
): readonly string[] {
  const flag = `--${name}`;
  const values: string[] = [];
  for (const [index, entry] of argv.entries()) {
    if (entry !== flag) continue;
    const value = argv[index + 1];
    if (value !== undefined) values.push(value);
  }
  return values;
}
