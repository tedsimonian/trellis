import { readFile } from 'node:fs/promises';

import { z } from 'zod';

/**
 * The design system's sunlight measurements, and the one figure this repository
 * reads out of them.
 *
 * `foundations-sunlight.html` models every foreground-and-background pair in
 * both palettes under real illuminance, veiling the contrast with light
 * reflected off the panel, and records the illuminance at which each pair drops
 * through the floor its role is held to. That per-pair figure is what makes the
 * dark theme's ceiling a measurement rather than an opinion: dark gives out at
 * 12,250 lux because one status marker does, not because anybody chose 12,250.
 *
 * The whole results file is committed beside the token file for the same reason
 * the token file is: what is derived from it can then be checked with no network
 * and no credential.
 */

/** The scheme half of a pair id, which is how a ceiling says which palette it is in. */
const SCHEME_PREFIXES = { light: 'light-', dark: 'dark-' } as const;

/** Which palette a pair belongs to. The same two the token document declares. */
export type CeilingScheme = keyof typeof SCHEME_PREFIXES;

/**
 * One pair's ceiling: the illuminance above which it stops meeting its floor.
 *
 * `id` is the design system's own pair name, prefixed with the palette it was
 * measured in, such as `dark-rest-base-on-canvas`.
 */
const ceilingSchema = z.looseObject({
  id: z.string(),
  role: z.string(),
  gateFloor: z.number(),
  failsAboveLux: z.number(),
});

/**
 * What this repository requires of the results file.
 *
 * Loose for the same reason the token schema is loose: the design system owns
 * the document and adds to it. `ceilings` is declared because it is the part
 * this repository reads, so its removal fails at the pull rather than at
 * runtime on a phone in a garden.
 */
export const sunlightResultsSchema = z.looseObject({
  ceilings: z.array(ceilingSchema).nonempty(),
});

/** The results document, as far as this repository is concerned. */
export type SunlightResults = z.infer<typeof sunlightResultsSchema>;

/** A results document together with the exact bytes it arrived as. */
export interface SunlightSource {
  /** The file verbatim. The committed copy is these bytes. */
  readonly raw: string;
  /** `JSON.parse` of `raw`. */
  readonly results: SunlightResults;
}

/** The pair that gives out first in one palette, and where it gives out. */
export interface SchemeCeiling {
  /** The illuminance above which this palette can no longer be read, in lux. */
  readonly lux: number;
  /** The pair that gives out there, without its palette prefix. */
  readonly pair: string;
  /** The role whose floor that pair drops through. */
  readonly role: string;
  /** The floor itself, as a contrast ratio. */
  readonly floor: number;
}

/**
 * The weakest measured pair in each palette.
 *
 * A palette is legible up to the point its worst pair gives out, so the ceiling
 * is the minimum rather than an average: an unreadable status marker is an
 * unreadable screen even when every other pair still holds. Ties keep the
 * document's own order, so the same file always derives the same answer.
 *
 * @param results - The parsed results document.
 * @returns The ceiling for each palette.
 * @throws {Error} When a palette has no measured pair, which would leave the
 *   switching rule with nothing to enforce.
 */
export function schemeCeilings(
  results: SunlightResults,
): Readonly<Record<CeilingScheme, SchemeCeiling>> {
  const entries = Object.entries(SCHEME_PREFIXES).map(([scheme, prefix]) => {
    const measured = results.ceilings.filter((ceiling) => ceiling.id.startsWith(prefix));
    const weakest = measured.reduce<(typeof measured)[number] | null>(
      (lowest, ceiling) =>
        lowest === null || ceiling.failsAboveLux < lowest.failsAboveLux ? ceiling : lowest,
      null,
    );
    if (weakest === null) {
      throw new Error(
        `The sunlight results carry no measured pair for the ${scheme} palette, so that palette has no ceiling to enforce.`,
      );
    }
    return [
      scheme,
      {
        lux: weakest.failsAboveLux,
        pair: weakest.id.slice(prefix.length),
        role: weakest.role,
        floor: weakest.gateFloor,
      },
    ] as const;
  });

  return Object.fromEntries(entries) as Readonly<Record<CeilingScheme, SchemeCeiling>>;
}

/**
 * Reads and validates a sunlight results file.
 *
 * @param absolutePath - The file to read, which is either the freshly pulled
 *   copy or the one committed to this repository.
 * @returns The bytes and the parsed document.
 * @throws {Error} When the file is not valid JSON or does not satisfy the schema.
 */
export async function loadSunlightSource(absolutePath: string): Promise<SunlightSource> {
  const raw = await readFile(absolutePath, 'utf8');
  return { raw, results: sunlightResultsSchema.parse(JSON.parse(raw)) };
}
