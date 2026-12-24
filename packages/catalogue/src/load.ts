import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { CATALOGUE_DIR } from '@trellis/config';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';

import { plantRecordSchema, type PlantRecord } from './schema.js';

export interface CatalogueLoadFailure {
  readonly file: string;
  readonly problem: string;
}

export interface CatalogueLoadResult {
  readonly records: readonly PlantRecord[];
  readonly failures: readonly CatalogueLoadFailure[];
}

function failure(file: string, problem: string): { readonly failure: CatalogueLoadFailure } {
  return { failure: { file, problem } };
}

function yamlDocument(text: string): unknown {
  return parseYaml(text);
}

function slugProblem(file: string, id: string): string | null {
  const expectedId = path.basename(file, '.yaml');
  if (id === expectedId) return null;
  return `The record's id is "${id}" but the file is named "${expectedId}.yaml".`;
}

function parsePlantRecord(
  file: string,
  text: string,
): { readonly record: PlantRecord } | { readonly failure: CatalogueLoadFailure } {
  let document: unknown;
  try {
    document = yamlDocument(text);
  } catch (error) {
    return failure(file, error instanceof Error ? error.message : String(error));
  }
  const parsed = plantRecordSchema.safeParse(document);
  if (!parsed.success) return failure(file, z.prettifyError(parsed.error));
  return recordOrSlugFailure(file, parsed.data);
}

function recordOrSlugFailure(
  file: string,
  record: PlantRecord,
): { readonly record: PlantRecord } | { readonly failure: CatalogueLoadFailure } {
  const problem = slugProblem(file, record.id);
  return problem === null ? { record } : failure(file, problem);
}

function isMissingDirectory(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';
}

async function catalogueFiles(): Promise<readonly string[]> {
  try {
    const names = await readdir(CATALOGUE_DIR);
    return names.filter((name) => name.endsWith('.yaml')).sort();
  } catch (error) {
    if (isMissingDirectory(error)) return [];
    throw error;
  }
}

export async function loadCatalogue(): Promise<CatalogueLoadResult> {
  const records: PlantRecord[] = [];
  const failures: CatalogueLoadFailure[] = [];
  for (const name of await catalogueFiles()) {
    const file = path.join(CATALOGUE_DIR, name);
    const parsed = parsePlantRecord(file, await readFile(file, 'utf8'));
    if ('failure' in parsed) failures.push(parsed.failure);
    else records.push(parsed.record);
  }
  return { records, failures };
}
