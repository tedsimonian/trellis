import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { CROP_DIR } from '@trellis/config';
import { err, ok, type Result } from '@trellis/domain';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';

import { cropRecordSchema, type CropRecord } from './schema.js';

export interface CropLoadFailure {
  readonly file: string;
  readonly problem: string;
}

export function parseCropRecord(file: string, text: string): Result<CropRecord, CropLoadFailure> {
  let document: unknown;
  try {
    document = parseYaml(text);
  } catch (error) {
    return err({ file, problem: error instanceof Error ? error.message : String(error) });
  }
  const parsed = cropRecordSchema.safeParse(document);
  if (!parsed.success) {
    return err({ file, problem: z.prettifyError(parsed.error) });
  }
  const record = parsed.data;
  const expectedSlug = path.basename(file, '.yaml');
  if (record.slug !== expectedSlug) {
    return err({
      file,
      problem: `The record's slug is "${record.slug}" but the file is named "${expectedSlug}.yaml". They must agree, because the slug is the identity.`,
    });
  }
  return ok(record);
}

export interface CropLoadResult {
  readonly records: readonly CropRecord[];
  readonly failures: readonly CropLoadFailure[];
}

export async function loadCropRecords(directory: string = CROP_DIR): Promise<CropLoadResult> {
  const entries = await readdir(directory);
  const files = entries
    .filter((name) => name.endsWith('.yaml'))
    .sort((left, right) => left.localeCompare(right));

  const records: CropRecord[] = [];
  const failures: CropLoadFailure[] = [];
  for (const file of files) {
    const text = await readFile(path.join(directory, file), 'utf8');
    const result = parseCropRecord(file, text);
    if (result.ok) {
      records.push(result.value);
    } else {
      failures.push(result.error);
    }
  }
  return { records, failures };
}

export function indexCropsBySlug(records: readonly CropRecord[]): ReadonlyMap<string, CropRecord> {
  return new Map(records.map((record) => [record.slug, record]));
}
