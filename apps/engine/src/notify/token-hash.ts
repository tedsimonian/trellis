import { createHash } from 'node:crypto';

export function hashPushToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function tokensHashedTo(
  tokens: readonly string[],
  hashes: readonly string[],
): readonly string[] {
  const wanted = new Set(hashes);
  return tokens.filter((token) => wanted.has(hashPushToken(token)));
}
