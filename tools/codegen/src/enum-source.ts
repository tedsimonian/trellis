import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { sourceSchema } from '@trellis/crop-schema';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';

const MIN_EXPLANATION_CHARS = 20;

const ENUM_VALUE_SHAPE = {
  value: z.union([z.string().min(1), z.number().int()]),
  rationale: z.string().min(MIN_EXPLANATION_CHARS),
};

export const enumValueSchema = z.strictObject({
  ...ENUM_VALUE_SHAPE,
  considered_instead: z.string().min(1).optional(),
  why_not: z.string().min(MIN_EXPLANATION_CHARS).optional(),
  reserved: z.string().min(MIN_EXPLANATION_CHARS).optional(),
});

export const enumProposalSchema = z.strictObject({
  ...ENUM_VALUE_SHAPE,
  considered_instead: z.string().min(1),
  why_not: z.string().min(MIN_EXPLANATION_CHARS),
  sources: z.array(sourceSchema).min(1),
  proposed_by: z.string().min(1),
  proposed_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const enumSourceSchema = z.strictObject({
  name: z.string().regex(/^[a-z][a-z0-9_]*$/, 'enum names are snake_case'),
  scope: z.enum(['crop', 'database', 'engine', 'shared']),
  value_type: z.enum(['string', 'integer']),
  postgres_type: z
    .string()
    .regex(/^[a-z][a-z0-9_]*$/)
    .nullable(),
  ordered: z.boolean(),
  summary: z.string().min(MIN_EXPLANATION_CHARS),
  values: z.array(enumValueSchema).min(2),
  proposals: z.array(enumProposalSchema).default([]),
});

export type EnumSource = z.infer<typeof enumSourceSchema>;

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
