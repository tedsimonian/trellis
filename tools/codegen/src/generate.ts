import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { format, getFileInfo, resolveConfig } from 'prettier';

import type { EnumSource } from './enum-source.js';

/** One generated artefact: where it goes and what goes in it. */
export interface GeneratedArtefact {
  /** Path relative to the repository root. */
  readonly path: string;
  readonly contents: string;
}

/**
 * The banner every generated file carries.
 *
 * Plan section 11.3 requires it, and CI regenerates and diffs, so a
 * hand-edited artefact fails the build rather than drifting quietly.
 */
function banner(commentPrefix: string): string {
  return [
    `${commentPrefix} GENERATED FILE. DO NOT EDIT.`,
    `${commentPrefix} Source of truth: data/enums/*.yaml`,
    `${commentPrefix} Regenerate with: pnpm enums:generate`,
    `${commentPrefix} Adding a value is the extension procedure in docs/enum-extension.md,`,
    `${commentPrefix} not an edit to this file.`,
  ].join('\n');
}

/** `frost_tolerance` -> `FrostTolerance`. */
function toPascalCase(name: string): string {
  return name
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

/** `frost_tolerance` -> `frostTolerance`. */
function toCamelCase(name: string): string {
  const pascal = toPascalCase(name);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

/** `sow.direct` -> `SOW_DIRECT`, so a value with punctuation still yields a legal identifier. */
function toConstantCase(name: string): string {
  return name.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
}

function literal(source: EnumSource, value: string | number): string {
  return source.value_type === 'integer' ? String(value) : `'${String(value)}'`;
}

/**
 * Wraps prose at a fixed width and prefixes every line.
 *
 * @param text - The prose to wrap. Internal whitespace is collapsed.
 * @param prefix - What to put in front of every produced line.
 * @param width - Maximum characters per line including the prefix.
 * @returns The wrapped lines, without trailing newlines.
 */
function wrap(text: string, prefix: string, width = 100): readonly string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (current !== '' && prefix.length + current.length + 1 + word.length > width) {
      lines.push(prefix + current);
      current = word;
    } else {
      current = current === '' ? word : `${current} ${word}`;
    }
  }
  lines.push(prefix + current);
  return lines;
}

/** Renders prose as a TSDoc block comment at the given indentation. */
function docBlock(text: string): string {
  return ['/**', ...wrap(text, ' * '), ' */'].join('\n');
}

/** Renders prose as a run of SQL line comments. */
function sqlComment(text: string): string {
  return wrap(text, '-- ').join('\n');
}

/**
 * Artefact 1: the TypeScript unions, Zod schemas and value lists in
 * `packages/domain`.
 *
 * A union with an exhaustive switch and a `never` default is what turns "we
 * added a value and forgot the rule for it" from a runtime surprise into a
 * build failure, which plan section 7.2.4 calls the single largest engineering
 * benefit of the enumerations.
 *
 * @param sources - Every enumeration definition, already validated.
 * @returns The artefact for `packages/domain/src/generated/enums.ts`.
 */
function generateDomainEnums(sources: readonly EnumSource[]): GeneratedArtefact {
  const parts: string[] = [banner('//'), '', "import { z } from 'zod';", ''];

  for (const source of sources) {
    const pascal = toPascalCase(source.name);
    const camel = toCamelCase(source.name);
    const constant = toConstantCase(source.name);
    const values = source.values.map((entry) => literal(source, entry.value));

    parts.push(docBlock(source.summary));
    parts.push(`export const ${constant}_VALUES = [${values.join(', ')}] as const;`);
    parts.push('');
    parts.push(`export type ${pascal} = (typeof ${constant}_VALUES)[number];`);
    parts.push('');
    if (source.value_type === 'integer') {
      const literals = values.map((value) => `z.literal(${value})`).join(', ');
      parts.push(`export const ${camel}Schema = z.union([${literals}]);`);
    } else {
      parts.push(`export const ${camel}Schema = z.enum(${constant}_VALUES);`);
    }
    parts.push('');
  }

  parts.push(
    '/** Everything the curator, the linter and the schema generators need about a vocabulary. */',
  );
  parts.push('export interface EnumDefinition {');
  parts.push('  readonly name: string;');
  parts.push("  readonly scope: 'crop' | 'database' | 'engine' | 'shared';");
  parts.push("  readonly valueType: 'string' | 'integer';");
  parts.push('  readonly postgresType: string | null;');
  parts.push('  readonly ordered: boolean;');
  parts.push('  readonly summary: string;');
  parts.push('  readonly values: readonly EnumValueDefinition[];');
  parts.push('}');
  parts.push('');
  parts.push('/** One value, with the prose that justifies its existence. */');
  parts.push('export interface EnumValueDefinition {');
  parts.push('  readonly value: string | number;');
  parts.push('  readonly rationale: string;');
  parts.push('  /** Present when the value is declared but no curated record uses it yet. */');
  parts.push('  readonly reserved: string | null;');
  parts.push('}');
  parts.push('');
  parts.push('/**');
  parts.push(' * Every enumeration, keyed by name.');
  parts.push(' *');
  parts.push(' * The cross-crop consistency linter reads this to check that every declared');
  parts.push(' * value is either used by a record or carries a written reserved note.');
  parts.push(' */');
  parts.push('export const ENUM_DEFINITIONS: Readonly<Record<string, EnumDefinition>> = {');
  for (const source of sources) {
    parts.push(`  ${source.name}: {`);
    parts.push(`    name: '${source.name}',`);
    parts.push(`    scope: '${source.scope}',`);
    parts.push(`    valueType: '${source.value_type}',`);
    parts.push(
      `    postgresType: ${source.postgres_type === null ? 'null' : `'${source.postgres_type}'`},`,
    );
    parts.push(`    ordered: ${String(source.ordered)},`);
    parts.push(`    summary: ${JSON.stringify(source.summary.replace(/\s+/g, ' ').trim())},`);
    parts.push('    values: [');
    for (const entry of source.values) {
      const reserved =
        entry.reserved === undefined
          ? 'null'
          : JSON.stringify(entry.reserved.replace(/\s+/g, ' ').trim());
      parts.push(
        `      { value: ${literal(source, entry.value)}, rationale: ${JSON.stringify(
          entry.rationale.replace(/\s+/g, ' ').trim(),
        )}, reserved: ${reserved} },`,
      );
    }
    parts.push('    ],');
    parts.push('  },');
  }
  parts.push('};');
  parts.push('');

  return { path: 'packages/domain/src/generated/enums.ts', contents: parts.join('\n') };
}

/**
 * Artefact 2: the Postgres `CREATE TYPE` migration.
 *
 * Only enumerations with a `postgres_type` reach a column. Integer scales are
 * deliberately excluded: `ALTER TYPE ... ADD VALUE` on a five-point scale buys
 * nothing that a check constraint does not, and removing an enum value is not
 * supported at all.
 *
 * @param sources - Every enumeration definition, already validated.
 * @returns The artefact for `supabase/migrations/0001_enums.sql`.
 */
function generatePostgresEnums(sources: readonly EnumSource[]): GeneratedArtefact {
  const parts: string[] = [banner('--'), ''];

  for (const source of sources) {
    if (source.postgres_type === null) {
      continue;
    }
    parts.push(sqlComment(source.summary));
    const values = source.values.map((entry) => `  '${String(entry.value)}'`).join(',\n');
    parts.push(`CREATE TYPE ${source.postgres_type} AS ENUM (\n${values}\n);`);
    parts.push('');
  }

  return { path: 'supabase/migrations/0001_enums.sql', contents: parts.join('\n') };
}

/**
 * Artefact 3: JSON Schema fragments for structured model output.
 *
 * A closed vocabulary is the one constraint a structured-output schema layer
 * genuinely enforces. Numeric bounds are not supported by any provider and are
 * stripped before the request is sent, which is why every number in this
 * product comes from the curated record and never from a model, and why the
 * range checks live in the validator instead.
 *
 * @param sources - Every enumeration definition, already validated.
 * @returns The artefact for `packages/domain/src/generated/enum-json-schema.ts`.
 */
function generateJsonSchemaEnums(sources: readonly EnumSource[]): GeneratedArtefact {
  const defs: Record<string, unknown> = {};
  for (const source of sources) {
    defs[source.name] = {
      description: source.summary.replace(/\s+/g, ' ').trim(),
      type: source.value_type === 'integer' ? 'integer' : 'string',
      enum: source.values.map((entry) => entry.value),
    };
  }

  const contents = [
    banner('//'),
    '',
    '/**',
    ' * JSON Schema `$defs` for every closed vocabulary, for use as structured-model',
    ' * output constraints. Referenced as `{ "$ref": "#/$defs/<name>" }`.',
    ' */',
    `export const ENUM_JSON_SCHEMA_DEFS = ${JSON.stringify(defs, null, 2)} as const;`,
    '',
  ].join('\n');

  return { path: 'packages/domain/src/generated/enum-json-schema.ts', contents };
}

/**
 * Artefact 4: the curator's dropdown options.
 *
 * The curator offers enumerated fields as dropdowns with no free-text escape,
 * so drift cannot be typed in. The rationale travels with the option because
 * the curator has to be able to see why two neighbouring values differ without
 * leaving the form.
 *
 * @param sources - Every enumeration definition, already validated.
 * @returns The artefact for `apps/curator/src/generated/enum-options.ts`.
 */
function generateCuratorOptions(sources: readonly EnumSource[]): GeneratedArtefact {
  const options: Record<string, unknown> = {};
  for (const source of sources) {
    options[source.name] = {
      summary: source.summary.replace(/\s+/g, ' ').trim(),
      options: source.values.map((entry) => ({
        value: entry.value,
        // The dropdown label is the value itself. Enumerated values are the
        // product's own vocabulary, so translating them into prose here would
        // put a second name on every concept.
        label: String(entry.value),
        rationale: entry.rationale.replace(/\s+/g, ' ').trim(),
        reserved: entry.reserved === undefined ? null : entry.reserved.replace(/\s+/g, ' ').trim(),
      })),
    };
  }

  const contents = [
    banner('//'),
    '',
    '/** One selectable value in a curator dropdown. */',
    'export interface EnumOption {',
    '  readonly value: string | number;',
    '  readonly label: string;',
    '  readonly rationale: string;',
    '  readonly reserved: string | null;',
    '}',
    '',
    '/** One dropdown: what the field means, and what may be chosen. */',
    'export interface EnumOptionGroup {',
    '  readonly summary: string;',
    '  readonly options: readonly EnumOption[];',
    '}',
    '',
    `export const ENUM_OPTIONS: Readonly<Record<string, EnumOptionGroup>> = ${JSON.stringify(
      options,
      null,
      2,
    )};`,
    '',
  ].join('\n');

  return { path: 'apps/curator/src/generated/enum-options.ts', contents };
}

/**
 * Runs an artefact through Prettier, using the repository's own configuration.
 *
 * A generated file is checked by two gates that would otherwise disagree:
 * `pnpm format` demands the repository's house style, and `pnpm enums:check`
 * demands that regenerating produces no diff. Formatting here is what makes
 * both true at once, and it means the generator emits the exact bytes the
 * formatter would, rather than approximating them by hand.
 *
 * @param artefact - The artefact as the generator assembled it.
 * @returns The same artefact with formatted contents.
 */
async function formatArtefact(artefact: GeneratedArtefact): Promise<GeneratedArtefact> {
  const absolute = path.join(REPO_ROOT, artefact.path);
  // Prettier ships no SQL parser, so the migration is left exactly as written.
  // Asking it to format one throws rather than passing the file through.
  const { inferredParser } = await getFileInfo(absolute);
  if (inferredParser === null) {
    return artefact;
  }
  const options = await resolveConfig(absolute);
  const contents = await format(artefact.contents, { ...options, filepath: absolute });
  return { path: artefact.path, contents };
}

/**
 * Produces every generated artefact from the enumeration catalogue.
 *
 * @param sources - Every enumeration definition, already validated.
 * @returns The four artefacts, formatted, in a stable order.
 */
export async function generateAll(
  sources: readonly EnumSource[],
): Promise<readonly GeneratedArtefact[]> {
  const artefacts = [
    generateDomainEnums(sources),
    generatePostgresEnums(sources),
    generateJsonSchemaEnums(sources),
    generateCuratorOptions(sources),
  ];
  return Promise.all(artefacts.map(formatArtefact));
}

/**
 * The artefacts whose file on disk no longer matches what the catalogue produces.
 *
 * This is what `pnpm enums:check` fails on. It catches two different mistakes
 * with one comparison: a catalogue edited without regenerating, and a generated
 * file edited by hand despite its banner.
 *
 * @param artefacts - Freshly generated artefacts.
 * @returns The repository-relative paths that drifted, in generation order.
 */
export async function driftedArtefacts(
  artefacts: readonly GeneratedArtefact[],
): Promise<readonly string[]> {
  const drifted: string[] = [];
  for (const artefact of artefacts) {
    let current: string | null;
    try {
      current = await readFile(path.join(REPO_ROOT, artefact.path), 'utf8');
    } catch {
      current = null;
    }
    if (current !== artefact.contents) drifted.push(artefact.path);
  }
  return drifted;
}
