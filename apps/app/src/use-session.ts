import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { Session } from '@supabase/supabase-js';

import { clearLandingNote } from './sign-in/landing-note';
import { supabase } from './supabase';

/**
 * Whether anybody is signed in, as three states rather than a nullable session
 * plus a boolean.
 *
 * `loading` exists so the sign-in button does not flash on top of a session
 * that is still being read out of device storage.
 */
export type SessionState =
  | { readonly status: 'loading' }
  | { readonly status: 'signed-out' }
  | { readonly status: 'signed-in'; readonly session: Session };

/**
 * @param session - A session, or null for none.
 * @returns The matching state.
 */
function toState(session: Session | null): SessionState {
  return session ? { status: 'signed-in', session } : { status: 'signed-out' };
}

/**
 * Follows the Supabase session for as long as the app is mounted.
 *
 * The session belongs to `supabase.auth`, not to React. This subscribes to it
 * rather than copying it, which is why signing in from anywhere updates every
 * screen without a refetch.
 *
 * **A session arriving is also where anything an act left waiting is cleared.**
 * `sign-in/landing-note.ts` holds one sentence for the screen an act on the way
 * out lands on, and the sign-in screen takes it once at mount; an act that could
 * not end its session at all mounts no such screen, and the sentence would then
 * sit there refusing every later act's for the life of the process. This is the
 * one seam that already knows a session has been established, and it is where
 * the last act is over by definition: whatever it could not say, this gardener
 * is signed in now and it is not about them. Only an arrival clears, never every
 * event carrying a session, because a token refreshing in the seconds after a
 * deletion left its sentence would otherwise wipe it.
 *
 * @returns The current session state.
 */
export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ status: 'loading' });

  useEffect(() => {
    let subscribed = true;
    let signedIn = false;

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (subscribed) {
        if (session !== null && !signedIn) clearLandingNote();
        signedIn = session !== null;
        setState(toState(session));
      }
    });

    // The stored session is read once at start-up. The functional update is
    // what makes this safe next to the listener above: if an auth event has
    // already landed, this stale first read is discarded rather than
    // overwriting it.
    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (subscribed) {
        setState((current) => (current.status === 'loading' ? toState(session) : current));
      }
    });

    return () => {
      subscribed = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    // Refreshing an access token on a timer while the app is in the background
    // wakes the radio for nothing, so the timer follows the app's foreground
    // state. `AppState` does not announce the state the app started in, hence
    // the call before the listener.
    void supabase.auth.startAutoRefresh();

    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') {
        void supabase.auth.startAutoRefresh();
      } else {
        void supabase.auth.stopAutoRefresh();
      }
    });

    return () => {
      subscription.remove();
      void supabase.auth.stopAutoRefresh();
    };
  }, []);

  return state;
}
