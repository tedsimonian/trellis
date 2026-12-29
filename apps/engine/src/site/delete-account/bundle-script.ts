import path from 'node:path';

import { build } from 'esbuild';
import { z } from 'zod';

import type { DeletionPageSettings } from './browser/settings.js';
import { DELETION_SCRIPT_FILE } from './page.js';

const PRODUCT_API_URL = 'https://api.yudaelabs.com';

const BROWSER_DIR = path.join(import.meta.dirname, 'browser');

const publicSettings = z
  .object({
    SUPABASE_URL: z.url(),
    SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    API_URL: z.url().default(PRODUCT_API_URL),
  })
  .transform((found): DeletionPageSettings => ({
    supabaseUrl: found.SUPABASE_URL,
    publishableKey: found.SUPABASE_PUBLISHABLE_KEY,
    apiUrl: found.API_URL,
  }));

/**
 * Writes the script the deletion page runs, with this deployment's public settings inside it.
 *
 * @returns false when a setting is missing or wrong. The page then offers only the support email.
 */
export async function bundleDeletionScript(
  siteDir: string,
  environment: NodeJS.ProcessEnv,
): Promise<boolean> {
  const settings = publicSettings.safeParse(environment);
  if (!settings.success) return false;
  await build({
    stdin: {
      contents: [
        "import { startDeletionPage } from './start.ts';",
        `void startDeletionPage(${JSON.stringify(settings.data)});`,
      ].join('\n'),
      resolveDir: BROWSER_DIR,
      sourcefile: 'entry.ts',
      loader: 'ts',
    },
    outfile: path.join(siteDir, DELETION_SCRIPT_FILE),
    bundle: true,
    platform: 'browser',
    format: 'esm',
    target: 'es2022',
    minify: true,
    logLevel: 'warning',
  });
  return true;
}
