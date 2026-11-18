import type { SecretKeyClient } from '@trellis/db/secret-key-client';

import type { PublishStep } from './publish-steps.js';
import { insertRevision, replaceChildRows, upsertCrop } from './supabase.js';

/**
 * Writes one crop's rows. PostgREST has no transaction to wrap these statements in, so a failure
 * part way through leaves the crop half written.
 */
export async function applyStep(client: SecretKeyClient, step: PublishStep): Promise<void> {
  const { rows } = step;
  const cropId = await upsertCrop(client, rows.crop);

  await replaceChildRows(client, 'crop_stages', cropId, rows.stages);
  await replaceChildRows(client, 'crop_greenhouse_targets', cropId, rows.greenhouseTargets);
  await replaceChildRows(client, 'crop_problems', cropId, rows.problems);
  await replaceChildRows(client, 'crop_sources', cropId, rows.sources);
  await replaceChildRows(client, 'crop_conflicts', cropId, rows.conflicts);

  await insertRevision(client, cropId, rows.crop.published_version, rows.crop.document);
}
