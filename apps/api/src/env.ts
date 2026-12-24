import process from 'node:process';

import { readRepositoryEnvFile } from '@trellis/config';
import { z } from 'zod';

const apiEnvSchema = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_SECRET_KEY: z.string().min(1),
  CLERK_GARDEN_SECRET_KEY: z.string().min(1),
  CLERK_GARDEN_PUBLISHABLE_KEY: z.string().min(1),
});

export type ApiEnv = z.infer<typeof apiEnvSchema>;

export function loadApiEnv(
  source: NodeJS.ProcessEnv = { ...readRepositoryEnvFile(), ...process.env },
): ApiEnv {
  const parsed = apiEnvSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Invalid API environment:\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}
