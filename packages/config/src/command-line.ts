import process from 'node:process';

const FAILURE = 1;

export async function runCommandLine(run: (argv: readonly string[]) => Promise<number>) {
  try {
    process.exitCode = await run(process.argv);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = FAILURE;
  }
}

export function requiredFlag(name: string, value: string | undefined): string {
  if (value === undefined) throw new Error(`Missing --${name}.`);
  return value;
}
