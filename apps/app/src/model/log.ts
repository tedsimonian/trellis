const LOG_TAG = 'trellis';

export function logFailure(act: string, reason: string): void {
  console.warn(`${LOG_TAG}: ${act}: ${reason}`);
}

export function reasonOf(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

export function ignoreFailure(): void {
  return;
}
