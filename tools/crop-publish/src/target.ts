import process from 'node:process';

import { projectAddress, PROJECT_REF_PATTERN, readRepositoryEnvFile } from '@trellis/config';

const PROJECT_REF_NAME = 'SUPABASE_PROJECT_REF';
const URL_NAME = 'SUPABASE_URL';
const SECRET_KEY_NAME = 'SUPABASE_SECRET_KEY';

const SECRET_KEY_PREFIX = 'sb_secret_';

export interface PublishTarget {
  readonly projectRef: string;
  readonly url: string;
  readonly secretKey: string;
}

function checkPublishTarget(
  source: Readonly<Record<string, string | undefined>>,
  expectedProjectRef?: string,
): PublishTarget {
  const projectRef = source[PROJECT_REF_NAME];
  if (projectRef === undefined || !PROJECT_REF_PATTERN.test(projectRef)) {
    throw new Error(
      `${PROJECT_REF_NAME} must be a Supabase project reference, which is twenty lower-case letters. Fill it in at the repository root, in .env.`,
    );
  }

  if (expectedProjectRef !== undefined && expectedProjectRef !== projectRef) {
    throw new Error(
      `Refusing to publish. --expect-project-ref says ${expectedProjectRef} and ${PROJECT_REF_NAME} says ${projectRef}.`,
    );
  }

  const url = source[URL_NAME];
  if (url !== projectAddress(projectRef)) {
    throw new Error(
      `${URL_NAME} is ${url ?? 'unset'}, which is not the address of project ${projectRef}. The two name different projects, so one of them is wrong.`,
    );
  }

  const secretKey = source[SECRET_KEY_NAME];
  if (secretKey?.startsWith(SECRET_KEY_PREFIX) !== true) {
    throw new Error(
      `${SECRET_KEY_NAME} must be the project's secret key, which begins ${SECRET_KEY_PREFIX}. The publishable key cannot write to the crop tables.`,
    );
  }

  return { projectRef, url, secretKey };
}

export function resolvePublishTarget(expectedProjectRef?: string): PublishTarget {
  return checkPublishTarget({ ...readRepositoryEnvFile(), ...process.env }, expectedProjectRef);
}
