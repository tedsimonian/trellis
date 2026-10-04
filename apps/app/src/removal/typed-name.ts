import { typeToBeSure } from './copy';

export interface TypedName {
  readonly label: string;
  readonly phrase: string;
}

export function typedNameFor(phrase: string): TypedName {
  return { label: typeToBeSure(phrase), phrase };
}

// A phone keyboard capitalises the first letter of a field by itself and leaves a space after a word it completed.
export function typedNameMatches(typed: TypedName | null, value: string): boolean {
  if (typed === null) return true;
  return value.trim().toLowerCase() === typed.phrase.trim().toLowerCase();
}
