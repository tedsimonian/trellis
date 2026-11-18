import { parseArgs } from 'node:util';

import {
  refuseAProjectThatIsGone,
  REPOSITORY_ENV_FILE_NAMES,
  resolveHostedProject,
} from '@trellis/config';
import {
  findProseThatWillNotRender,
  formatLintIssues,
  lintCropSet,
  loadCropRecords,
  type CropRecord,
} from '@trellis/crop-schema';
import { createSecretKeyClient, type SecretKeyClient } from '@trellis/db/secret-key-client';

export interface OpenCatalogue {
  readonly client: SecretKeyClient;
  readonly records: readonly CropRecord[];
}

function proseThatWillNotRender(records: readonly CropRecord[]): readonly string[] {
  return records.flatMap((record) =>
    findProseThatWillNotRender(record).map(
      (failure) => `${record.slug}: ${failure.path}\n      ${failure.message}`,
    ),
  );
}

async function loadPublishableRecords(): Promise<readonly CropRecord[] | null> {
  const { records, failures } = await loadCropRecords();
  for (const failure of failures) {
    console.error(`${failure.file}:`);
    console.error(failure.problem.replace(/^/gm, '  '));
  }
  const issues = lintCropSet(records);
  const unrenderable = proseThatWillNotRender(records);
  for (const line of unrenderable) {
    console.error(`  [render] ${line}`);
  }
  if (failures.length + issues.length + unrenderable.length > 0) {
    console.error(formatLintIssues(issues));
    console.error('\nRefusing to write. Fix the records and run pnpm crops:validate.');
    return null;
  }
  return records;
}

export interface PublishFlags {
  readonly expectProjectRef: string | undefined;
  readonly dryRun: boolean;
}

export function publishFlagsFrom(argv: readonly string[]): PublishFlags {
  const { values } = parseArgs({
    args: [...argv.slice(2)],
    options: { 'expect-project-ref': { type: 'string' }, 'dry-run': { type: 'boolean' } },
  });
  return { expectProjectRef: values['expect-project-ref'], dryRun: values['dry-run'] ?? false };
}

export async function openCatalogue(
  expectProjectRef: string | undefined,
): Promise<OpenCatalogue | null> {
  const project = resolveHostedProject(expectProjectRef);
  await refuseAProjectThatIsGone(
    project.projectRef,
    `${REPOSITORY_ENV_FILE_NAMES.development} at the repository root`,
  );

  console.log(`Supabase project ${project.projectRef}`);
  console.log(`  ${project.url}`);

  const records = await loadPublishableRecords();
  if (records === null) return null;

  console.log(`\n${records.length} curated crop records.`);
  return { client: createSecretKeyClient(project.url, project.secretKey), records };
}
