import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { sourceSchema } from '@trellis/crop-schema';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';

/**
 * The shape of one `data/enums/<name>.yaml` file.
 *
 * This schema is the gate on the extension procedure in plan section 7.2.3.
 * A value without a rationale cannot be added, and a value that no crop record
 * uses must carry a written `reserved` note rather than sitting there unexplained.
 */
const ENUM_VALUE_SHAPE = {
  value: z.union([z.string().min(1), z.number().int()]),
  rationale: z.string().min(20),
};

export const enumValueSchema = z.strictObject({
  ...ENUM_VALUE_SHAPE,
  /** Which existing value was considered instead, for a proposed addition. */
  considered_instead: z.string().min(1).optional(),
  /** Why that existing value does not cover the case. Most proposals die here. */
  why_not: z.string().min(20).optional(),
  /**
   * Set when the value is declared but no curated record uses it yet. The
   * cross-crop consistency linter requires either a use or this note, per plan
   * section 7.7.
   */
  reserved: z.string().min(20).optional(),
});

/**
 * A value somebody wants and the catalogue does not have yet.
 *
 * Plan section 7.2.3 requires three parts before an enumeration may grow: the
 * value, a rationale saying how it differs from every neighbouring value, and
 * at least one tier 1 source showing a real crop needs it. The negative check
 * is the fourth, and most proposals die there.
 *
 * A proposal sits beside `values` rather than inside it, so it is a reviewable
 * diff in the file the plan names without the value becoming usable the moment
 * it is written. Promoting one is moving it into `values` by hand, which is the
 * deliberate act the procedure is asking for.
 */
export const enumProposalSchema = z.strictObject({
  ...ENUM_VALUE_SHAPE,
  considered_instead: z.string().min(1),
  why_not: z.string().min(20),
  sources: z.array(sourceSchema).min(1),
  proposed_by: z.string().min(1),
  proposed_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const enumSourceSchema = z.strictObject({
  name: z.string().regex(/^[a-z][a-z0-9_]*$/, 'enum names are snake_case'),
  /**
   * Which part of the system owns the vocabulary. `crop` values appear in
   * curated records, `database` values are columns, `engine` values are
   * internal to the task engine, and `shared` values are more than one of those.
   */
  scope: z.enum(['crop', 'database', 'engine', 'shared']),
  value_type: z.enum(['string', 'integer']),
  /**
   * The Postgres type name to generate, or null where the vocabulary never
   * reaches a column. An integer enumeration such as `difficulty` is stored as
   * a `smallint` with a check constraint rather than as a Postgres enum,
   * because `ALTER TYPE ... ADD VALUE` on a numeric scale buys nothing.
   */
  postgres_type: z
    .string()
    .regex(/^[a-z][a-z0-9_]*$/)
    .nullable(),
  /** True when the declaration order carries meaning the linter may compare on. */
  ordered: z.boolean(),
  summary: z.string().min(20),
  values: z.array(enumValueSchema).min(2),
  /** Values proposed but not yet adopted. Nothing generated reads them. */
  proposals: z.array(enumProposalSchema).default([]),
});

export type EnumValueSource = z.infer<typeof enumValueSchema>;
export type EnumProposal = z.infer<typeof enumProposalSchema>;
export type EnumSource = z.infer<typeof enumSourceSchema>;

/**
 * Reads and validates every enumeration definition in a directory.
 *
 * Fails on the first malformed file rather than collecting errors, because a
 * malformed enumeration means every generated artefact would be wrong and there
 * is nothing useful to report beyond the first cause.
 *
 * @param dir - Absolute path to the `data/enums` directory.
 * @returns Every enumeration, sorted by name so generated output is stable.
 * @throws {Error} When a file fails the schema or its name disagrees with the filename.
 */
/**
 * The checks the schema cannot express, all of which are about the file as a whole.
 *
 * @param file - The filename, which is also the identity the catalogue is keyed by.
 * @param source - The parsed enumeration.
 * @throws {Error} On a name that disagrees with the filename, a duplicate value, or a mistyped one.
 */
function assertWellFormed(file: string, source: EnumSource): void {
  if (`${source.name}.yaml` !== file) {
    throw new Error(`${file}: declares name "${source.name}", which must match the filename`);
  }

  const seen = new Set<string>();
  for (const value of source.values) {
    const key = String(value.value);
    if (seen.has(key)) throw new Error(`${file}: duplicate value "${key}"`);
    seen.add(key);

    if (source.value_type === 'integer' && typeof value.value !== 'number') {
      throw new Error(`${file}: value "${key}" is not an integer`);
    }
  }
}

/** Reads and validates one enumeration file. */
async function loadEnumSource(dir: string, file: string): Promise<EnumSource> {
  const raw = await readFile(path.join(dir, file), 'utf8');
  const parsed = enumSourceSchema.safeParse(parseYaml(raw));
  if (!parsed.success) throw new Error(`${file}: ${z.prettifyError(parsed.error)}`);

  assertWellFormed(file, parsed.data);
  return parsed.data;
}

export async function loadEnumSources(dir: string): Promise<readonly EnumSource[]> {
  const entries = await readdir(dir);
  const files = entries.filter((entry) => entry.endsWith('.yaml')).sort();

  const sources: EnumSource[] = [];
  for (const file of files) {
    sources.push(await loadEnumSource(dir, file));
  }
  return sources;
}
