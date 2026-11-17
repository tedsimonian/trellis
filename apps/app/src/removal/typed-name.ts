import { typeToBeSure } from './copy';

export interface TypedName {
  readonly label: string;
  readonly phrase: string;
}

export function typedNameFor(phrase: string): TypedName {
  return { label: typeToBeSure(phrase), phrase };
}

/**
 * Tells whether the typed value matches the phrase, ignoring case and outer spaces, which a phone
 * keyboard adds by itself.
 *
 * @param typed - The phrase to type, or null when none is asked for, which anything matches.
 */
export function typedNameMatches(typed: TypedName | null, value: string): boolean {
  if (typed === null) return true;
  return value.trim().toLowerCase() === typed.phrase.trim().toLowerCase();
}
