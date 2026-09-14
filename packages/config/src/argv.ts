import process from 'node:process';

export function argument(name: string, argv: readonly string[] = process.argv): string | undefined {
  const index = argv.indexOf(`--${name}`);
  return index === -1 ? undefined : argv[index + 1];
}

export function required(name: string, argv: readonly string[] = process.argv): string {
  const value = argument(name, argv);
  if (value === undefined) throw new Error(`Missing --${name}.`);
  return value;
}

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
