import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { CROP_DIR } from '@trellis/config';
import { err, ok, type Result } from '@trellis/domain';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';

import { cropRecordSchema, type CropRecord } from './schema.js';

/** A record that failed to load, with enough detail to fix it without opening the schema. */
export interface CropLoadFailure {
  readonly file: string;
  readonly problem: string;
}

/**
 * Parses one crop record from YAML text.
 *
 * Validation is a Result rather than an exception because a bad record is an
 * expected outcome of curation, not an I/O failure. The caller collects every
 * failure and shows them together, which is what a curator working through
 * three files at once needs.
 *
 * @param file - The file name, used only in the failure message.
 * @param text - The YAML source.
 * @returns The validated record, or a readable description of what is wrong.
 */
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

/** Every crop record on disk, plus every record that could not be loaded. */
export interface CropLoadResult {
  readonly records: readonly CropRecord[];
  readonly failures: readonly CropLoadFailure[];
}

/**
 * Reads every curated crop record.
 *
 * The records live in git rather than in a database, per plan section 7.1: they
 * are reviewed in pull requests, versioned with the code that reads them, and
 * identical in every environment.
 *
 * @param directory - Where the records live. Defaults to `data/crops`.
 * @returns Loaded records and load failures, so one bad file does not hide the rest.
 */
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

/** Indexes records by slug, which is how the engine and the simulator reach them. */
export function indexCropsBySlug(records: readonly CropRecord[]): ReadonlyMap<string, CropRecord> {
  return new Map(records.map((record) => [record.slug, record]));
}
