import type { SignOutOutcome } from '../account/sign-out';

import type { EndSessionCall } from './write';

export const WRITE_TIMEOUT_MS = 10_000;

export const SIGN_OUT_NOT_ANSWERED =
  'The sign-out did not answer in the time this act waits, so the act finished without it.';

// Neither the Supabase sign-out nor the Google Sign-In native call takes an `AbortSignal`, so nothing here can be cancelled and only the waiting can be bounded.
export function withinTheWaitBudget(endSession: EndSessionCall): () => Promise<SignOutOutcome> {
  return async (): Promise<SignOutOutcome> => {
    let ranOut: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race<SignOutOutcome>([
        endSession(),
        new Promise<SignOutOutcome>((resolve) => {
          ranOut = setTimeout(() => {
            resolve({ kind: 'failed', message: SIGN_OUT_NOT_ANSWERED });
          }, WRITE_TIMEOUT_MS);
        }),
      ]);
    } finally {
      clearTimeout(ranOut);
    }
  };
}
