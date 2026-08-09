import { createHash } from 'node:crypto';

import { formatArtefact, type GeneratedArtefact } from '@trellis/artefacts';

import { DESIGN_PROJECT_ID, type TokenSource } from './token-document.js';

/** Where the generated package keeps its artefacts, relative to the repository root. */
const GENERATED_DIR = 'packages/design-tokens/src/generated';

/** The committed copy of the design system's token file. */
export const TOKENS_JSON_PATH = `${GENERATED_DIR}/tokens.json`;

/** The typed module the application imports. */
export const TOKENS_TS_PATH = `${GENERATED_DIR}/tokens.ts`;

/** The provenance record the offline drift check reads. */
export const SOURCE_JSON_PATH = `${GENERATED_DIR}/source.json`;

/**
 * The banner every generated file carries.
 *
 * The same rule as the enumeration catalogue: a hand edit fails the build
 * rather than drifting quietly, because `pnpm design:check` regenerates and
 * diffs.
 */
function banner(commentPrefix: string): string {
  return [
    `${commentPrefix} GENERATED FILE. DO NOT EDIT.`,
    `${commentPrefix} Source of truth: the Trellis design system project,`,
    `${commentPrefix} ${DESIGN_PROJECT_ID}.`,
    `${commentPrefix} Regenerate with: pnpm design:pull`,
    `${commentPrefix} A value this file does not carry is a value the design system does not`,
    `${commentPrefix} define. Extend the system there, never here.`,
  ].join('\n');
}

/** The SHA-256 of the token file, which is what makes a hand edit detectable. */
export function tokenHash(raw: string): string {
  return createHash('sha256').update(raw, 'utf8').digest('hex');
}

/**
 * Artefact 1: the design system's token file, verbatim.
 *
 * This is the input to everything else, and it is committed so that the two
 * derived artefacts can be checked against it with no network and no
 * credential.
 */
function generateTokenJson(source: TokenSource): GeneratedArtefact {
  return { path: TOKENS_JSON_PATH, contents: source.raw, verbatim: true };
}

/**
 * Artefact 2: the typed module `@trellis/design-tokens` resolves to.
 *
 * The object literal is the token file itself: JSON is a subset of TypeScript
 * object syntax, so the values and their order are the design system's rather
 * than a transcription of them. `as const` is what turns the file into types,
 * and it is why `color()` below cannot be handed a role the system does not
 * define.
 */
function generateTokenModule(source: TokenSource): GeneratedArtefact {
  const contents = [
    banner('//'),
    '',
    `export const tokens = ${source.raw.trim()} as const;`,
    '',
    '/** The whole token document, as a type. */',
    'export type Tokens = typeof tokens;',
    '',
    '/** A semantic colour role, such as `text.primary`. Both themes declare every role. */',
    'export type ColorRole = keyof typeof tokens.color.light;',
    '',
    '/** One step of the type scale, such as `bodyLarge`. */',
    'export type TypeToken = keyof typeof tokens.type.scale;',
    '',
    '/** One step of the spacing scale, such as `md`. */',
    'export type SpaceToken = keyof typeof tokens.space;',
    '',
    '/** Which palette a surface is drawn in. */',
    "export type ColorScheme = 'light' | 'dark';",
    '',
    '/**',
    ' * Resolves a colour role for a theme.',
    ' *',
    ' * @param role - The semantic role, such as `text.primary`.',
    ' * @param scheme - Which theme to read.',
    ' * @returns The hex colour.',
    ' */',
    'export function color(role: ColorRole, scheme: ColorScheme): string {',
    '  return tokens.color[scheme][role];',
    '}',
    '',
  ].join('\n');

  return { path: TOKENS_TS_PATH, contents };
}

/**
 * Artefact 3: where the tokens came from and what they hashed to.
 *
 * The hash is the whole of the offline drift check. Regenerating from the
 * committed token file reproduces this record exactly, so an edit to any of the
 * three artefacts moves one of them out of step with the other two.
 */
function generateSourceRecord(source: TokenSource): GeneratedArtefact {
  const record = {
    $comment: 'GENERATED FILE. DO NOT EDIT. Regenerate with: pnpm design:pull',
    project: DESIGN_PROJECT_ID,
    version: source.document.version,
    tokensSha256: tokenHash(source.raw),
  };
  return { path: SOURCE_JSON_PATH, contents: `${JSON.stringify(record, null, 2)}\n` };
}

/**
 * Produces every artefact of the design-token package from one token file.
 *
 * @param source - The token file and the document it parsed to.
 * @returns The three artefacts, formatted, in a stable order.
 */
export async function generateAll(source: TokenSource): Promise<readonly GeneratedArtefact[]> {
  const artefacts = [
    generateTokenJson(source),
    generateTokenModule(source),
    generateSourceRecord(source),
  ];
  return Promise.all(artefacts.map(formatArtefact));
}
