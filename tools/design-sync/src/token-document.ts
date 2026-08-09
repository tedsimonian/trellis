import { readFile } from 'node:fs/promises';

import { z } from 'zod';

/**
 * The design project the tokens are pulled from.
 *
 * Recorded in the generated `source.json` so a committed artefact says which
 * project produced it. There is exactly one, and it is the captain's.
 */
export const DESIGN_PROJECT_ID = '815381a1-3be3-429e-a89c-153cd81223b5';

/** One step of the type scale, as the design system states it. */
const typeStepSchema = z.looseObject({
  family: z.string(),
  size: z.number(),
  lineHeight: z.number(),
  weight: z.string(),
  letterSpacing: z.number(),
});

/** A group of numeric tokens, such as the spacing scale. */
const numberGroupSchema = z.record(z.string(), z.number());

/**
 * What this repository requires of the token document.
 *
 * Every level is loose, because the design system owns the document and may add
 * to it at any time: a new group must not fail the pull. What is declared here
 * is the part the repository reads, so a removal or a type change fails loudly
 * at the pull instead of quietly at runtime.
 */
export const tokenDocumentSchema = z.looseObject({
  name: z.string(),
  version: z.string(),
  color: z.looseObject({
    light: z.record(z.string(), z.string()),
    dark: z.record(z.string(), z.string()),
  }),
  type: z.looseObject({
    scale: z.record(z.string(), typeStepSchema),
  }),
  space: numberGroupSchema,
  layout: numberGroupSchema,
  touch: numberGroupSchema,
  radius: numberGroupSchema,
  border: numberGroupSchema,
  renderRule: numberGroupSchema,
});

/** The token document, as far as this repository is concerned. */
export type TokenDocument = z.infer<typeof tokenDocumentSchema>;

/** A token document together with the exact bytes it arrived as. */
export interface TokenSource {
  /** The file verbatim. Everything downstream is derived from these bytes. */
  readonly raw: string;
  /** `JSON.parse` of `raw`, which preserves the document's own key order. */
  readonly document: TokenDocument;
}

/**
 * Fails when the two palettes do not describe the same set of roles.
 *
 * The generated `color(role, scheme)` helper is only sound while they agree: a
 * role present in light and absent from dark would resolve to `undefined` on a
 * dark phone, which is the one failure a type would otherwise not catch.
 *
 * @param document - The parsed token document.
 * @throws {Error} When a role is missing from either palette.
 */
function assertPalettesAgree(document: TokenDocument): void {
  const light = Object.keys(document.color.light);
  const dark = new Set(Object.keys(document.color.dark));
  const missingFromDark = light.filter((role) => !dark.has(role));
  const missingFromLight = [...dark].filter((role) => !(role in document.color.light));
  if (missingFromDark.length === 0 && missingFromLight.length === 0) return;

  throw new Error(
    [
      'The light and dark palettes declare different roles, so a theme swap would resolve to undefined.',
      missingFromDark.length === 0 ? null : `  Missing from dark: ${missingFromDark.join(', ')}`,
      missingFromLight.length === 0 ? null : `  Missing from light: ${missingFromLight.join(', ')}`,
      'Fix it in the design system, then pull again.',
    ]
      .filter((line) => line !== null)
      .join('\n'),
  );
}

/**
 * Reads and validates a token document.
 *
 * @param absolutePath - The file to read, which is either the freshly pulled
 *   copy or the one committed to this repository.
 * @returns The bytes and the parsed document.
 * @throws {Error} When the file is not valid JSON, does not satisfy the schema,
 *   or declares palettes that disagree.
 */
export async function loadTokenSource(absolutePath: string): Promise<TokenSource> {
  const raw = await readFile(absolutePath, 'utf8');
  const document = tokenDocumentSchema.parse(JSON.parse(raw));
  assertPalettesAgree(document);
  return { raw, document };
}
