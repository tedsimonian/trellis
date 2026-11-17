import type { EndSessionCall, SignOutOutcome } from './sign-out';

const SIGN_OUT_WAIT_MS = 10_000;

export const SIGN_OUT_NOT_ANSWERED =
  'The sign-out did not answer in the time this act waits, so the act finished without it.';

/**
 * Bounds how long a sign-out is waited for. Neither the Supabase sign-out nor the native Google one
 * takes an `AbortSignal`, so the call runs on after the wait ends; only the waiting stops.
 */
export function withinTheWaitBudget(endSession: EndSessionCall): () => Promise<SignOutOutcome> {
  return async (): Promise<SignOutOutcome> => {
    let ranOut: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race<SignOutOutcome>([
        endSession(),
        new Promise<SignOutOutcome>((resolve) => {
          ranOut = setTimeout(() => {
            resolve({ kind: 'failed', message: SIGN_OUT_NOT_ANSWERED });
          }, SIGN_OUT_WAIT_MS);
        }),
      ]);
    } finally {
      clearTimeout(ranOut);
    }
  };
}
