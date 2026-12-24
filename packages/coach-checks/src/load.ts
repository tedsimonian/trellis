import { readFile } from 'node:fs/promises';

import { COACH_EVAL_FILE } from '@trellis/config';
import { z } from 'zod';

import { coachEvalDatasetSchema, type CoachEvalDataset } from './schema.js';

/** Reads the curated coach eval dataset from disk and refuses a file the schema rejects. */
export async function loadCoachEvals(): Promise<CoachEvalDataset> {
  const text = await readFile(COACH_EVAL_FILE, 'utf8');
  const parsed = coachEvalDatasetSchema.safeParse(JSON.parse(text) as unknown);
  if (!parsed.success) {
    throw new Error(`Coach eval dataset is not valid:\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}
