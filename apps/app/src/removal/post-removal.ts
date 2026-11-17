import { env } from '../device/env';
import { readAccountNames, readAccountIds, rememberSpace } from '../garden/sync/account-id-store';
import { readOwnSpaces } from '../garden/read-own-spaces';
import { WRITE_TIMEOUT_MS } from '../garden/writes/write-timeout';
import { endSessionAfterRemoval } from '../account/google-auth';
import { recordLandingNote } from '../account/landing-note';
import { supabase } from '../backend/supabase';
import { askToDeleteTheSignInIdentity, NO_SESSION, type SendCall } from './identity-call';
import type { RemovalCallAnswer, RemovalSteps } from './write';

const sendToTheEngine: SendCall = async (request) =>
  fetch(request.url, {
    method: request.method,
    headers: request.headers,
    signal: AbortSignal.timeout(WRITE_TIMEOUT_MS),
  });

const postSignInIdentityDeletion = async (): Promise<RemovalCallAnswer> => {
  const { data } = await supabase.auth.getSession();
  return askToDeleteTheSignInIdentity(
    sendToTheEngine,
    env.EXPO_PUBLIC_ENGINE_URL,
    data.session?.access_token,
  );
};

const postAccountPurge = async (): Promise<{
  readonly error: { readonly message: string } | null;
}> => {
  const { data } = await supabase.auth.getSession();
  const profile = data.session?.user.id;
  if (profile === undefined) return { error: { message: NO_SESSION } };
  const { error } = await supabase
    .rpc('purge_profile', { p_profile: profile })
    .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
  return { error };
};

export const removalSteps: RemovalSteps = {
  readAccountIds,
  readAccountNames,
  readSpaces: readOwnSpaces,
  remember: rememberSpace,
  purgeAccount: postAccountPurge,
  deleteSignInIdentity: postSignInIdentityDeletion,
  archiveSpace: async (space: string) => {
    const { error } = await supabase
      .rpc('archive_garden_space', { p_space: space })
      .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
    return { error };
  },
  archiveContainer: async (container: string, on: string) => {
    const { error } = await supabase
      .rpc('archive_container', { p_container: container, p_on: on })
      .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
    return { error };
  },
  removePlanting: async (planting: string, on: string) => {
    const { error } = await supabase
      .rpc('remove_planting', { p_planting: planting, p_on: on })
      .abortSignal(AbortSignal.timeout(WRITE_TIMEOUT_MS));
    return { error };
  },
  leaveNote: recordLandingNote,
  endSession: endSessionAfterRemoval,
};
