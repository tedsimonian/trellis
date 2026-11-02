import { env } from '../device/env';
import { readAccountNames, readIdentities, rememberSpace } from '../garden/identity-store';
import { readOwnSpaces } from '../garden/writes/post-planting';
import { WRITE_TIMEOUT_MS } from '../garden/writes/write-timeout';
import { endSessionAfterRemoval } from '../account/google-auth';
import { recordLandingNote } from '../account/landing-note';
import { supabase } from '../backend/supabase';
import { askToDeleteTheIdentity, NO_SESSION, type SendCall } from './identity-call';
import type { RemovalCallAnswer, RemovalSteps } from './write';

const sendToTheEngine: SendCall = async (request) =>
  fetch(request.url, {
    method: request.method,
    headers: request.headers,
    signal: AbortSignal.timeout(WRITE_TIMEOUT_MS),
  });

// Deleting a sign-in identity needs Supabase's admin API and the secret key, which may not ship in a client bundle, so the phone asks the engine instead.
const postIdentityDeletion = async (): Promise<RemovalCallAnswer> => {
  const { data } = await supabase.auth.getSession();
  return askToDeleteTheIdentity(
    sendToTheEngine,
    env.EXPO_PUBLIC_ENGINE_URL,
    data.session?.access_token,
  );
};

// The signed-in Postgres role holds no DELETE and no UPDATE on these tables, so every write here is a `SECURITY DEFINER` function that takes the profile from the session and checks the row is the caller's own.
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
  readIdentities,
  readAccountNames,
  readSpaces: readOwnSpaces,
  remember: rememberSpace,
  purgeAccount: postAccountPurge,
  deleteIdentity: postIdentityDeletion,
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
