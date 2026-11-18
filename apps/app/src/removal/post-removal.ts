import { env } from '../device/env';
import { SPACE_ACCOUNT_ID_STEPS } from '../account/account-id-store';
import { endSessionAfterRemoval } from '../account/google-auth';
import { recordLandingNote } from '../account/landing-note';
import { archiveContainer, archiveSpace, removePlanting } from '../backend/garden';
import { purgeProfile } from '../backend/profile';
import type { RpcAnswer } from '../backend/post-once';
import { readSession } from '../backend/session';
import { WRITE_TIMEOUT_MS } from '../backend/timeouts';
import { askToDeleteTheSignInIdentity, NO_SESSION, type SendCall } from './identity-call';
import type { RemovalCallAnswer, RemovalSteps } from './write';

const sendToTheEngine: SendCall = async (request) =>
  fetch(request.url, {
    method: request.method,
    headers: request.headers,
    signal: AbortSignal.timeout(WRITE_TIMEOUT_MS),
  });

const postSignInIdentityDeletion = async (): Promise<RemovalCallAnswer> => {
  const session = await readSession();
  return askToDeleteTheSignInIdentity(
    sendToTheEngine,
    env.EXPO_PUBLIC_ENGINE_URL,
    session?.access_token,
  );
};

const postAccountPurge = async (): Promise<RpcAnswer> => {
  const profile = (await readSession())?.user.id;
  if (profile === undefined) return { error: { message: NO_SESSION } };
  return await purgeProfile(profile);
};

export const removalSteps: RemovalSteps = {
  ...SPACE_ACCOUNT_ID_STEPS,
  purgeAccount: postAccountPurge,
  deleteSignInIdentity: postSignInIdentityDeletion,
  archiveSpace,
  archiveContainer,
  removePlanting,
  leaveNote: recordLandingNote,
  endSession: endSessionAfterRemoval,
};
