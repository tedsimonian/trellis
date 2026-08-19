/**
 * One thing the app carries that somebody else owns, and the terms it is
 * carried under.
 *
 * The shape both halves of the generator produce, so the four bundled assets
 * and the five hundred packages become one list before anything sorts it or
 * writes it out. Nothing here is written by hand: every field is read from the
 * dependency tree, from a font's own name table, or from a licence file
 * committed beside the asset it covers.
 */
export interface Notice {
  /**
   * Which bundled thing this is about, or null for an npm package.
   *
   * It is what the app keys its own sentence about the notice on, so the set of
   * ids is a union in the generated module rather than a string: adding a fifth
   * bundled asset without saying anything about it fails to typecheck.
   */
  readonly id: string | null;
  /** What the thing is called, as its own source names it. */
  readonly name: string;
  /** Which release of it the app carries, or null where it has no version. */
  readonly version: string | null;
  /** What it is carried under, as an SPDX identifier or as the terms' own name. */
  readonly terms: string;
  /** Where the terms or the thing itself are published, or null where nowhere is. */
  readonly origin: string | null;
  /**
   * The copyright line, where it lives outside the licence text.
   *
   * Null for a package, whose licence file carries its own. A font carries its
   * copyright in its `name` table rather than in the licence file beside it,
   * and the Open Font Licence asks for that notice to travel with the file, so
   * it is read off the font and stated in its own right.
   */
  readonly copyright: string | null;
  /** The licence text as published, or null where nothing publishes one. */
  readonly text: string | null;
}

/**
 * Orders two notices the same way on every machine.
 *
 * By name and then by version, both compared as code units rather than through
 * `localeCompare`, which answers differently under different locales and would
 * make the artefact drift between the machine that writes it and the machine
 * that checks it. Case is folded first so that `Zod` and `ansi-regex` sort as a
 * reader expects rather than in two blocks.
 *
 * @param left - One notice.
 * @param right - The other.
 * @returns Negative, zero or positive, as a comparator answers.
 */
export function byNameAndVersion(left: Notice, right: Notice): number {
  const names = compareCodeUnits(left.name.toLowerCase(), right.name.toLowerCase());
  if (names !== 0) return names;
  return compareCodeUnits(left.version ?? '', right.version ?? '');
}

/**
 * Compares two strings by code unit, which is what `<` already does.
 *
 * @param left - One string.
 * @param right - The other.
 * @returns Negative, zero or positive.
 */
function compareCodeUnits(left: string, right: string): number {
  if (left < right) return -1;
  return left > right ? 1 : 0;
}
