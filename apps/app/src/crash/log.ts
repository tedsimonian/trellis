const LOG_TAG = 'trellis';

export function logFailure(act: string, reason: string): void {
  console.warn(`${LOG_TAG}: ${act}: ${reason}`);
}

export function ignoreFailure(): void {
  return;
}
