import { typeToBeSure, WORDS_BY_KIND } from './copy';

import type { RemovalKind } from '../model/what-goes';

export interface TypedName {
  readonly label: string;
  readonly phrase: string;
}

export function typedNameFor(kind: RemovalKind): TypedName | null {
  if (kind !== 'account') return null;
  const phrase = WORDS_BY_KIND.account.act;
  return { label: typeToBeSure(phrase), phrase };
}

// A phone keyboard capitalises the first letter of a field by itself and leaves a space after a word it completed.
export function typedNameMatches(typed: TypedName | null, value: string): boolean {
  if (typed === null) return true;
  return value.trim().toLowerCase() === typed.phrase.trim().toLowerCase();
}
