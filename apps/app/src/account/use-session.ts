import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';

import { clearLandingNote } from './landing-note';
import { supabase } from '../backend/supabase';
import { watchForeground, watchLeaving } from '../device/device-signals';

export type SessionState =
  | { readonly status: 'loading' }
  | { readonly status: 'signed-out' }
  | { readonly status: 'signed-in'; readonly session: Session };

function toState(session: Session | null): SessionState {
  return session ? { status: 'signed-in', session } : { status: 'signed-out' };
}

/**
 * Settles the state from the first `getSession` read only while it is still loading, because an
 * auth event can land before that read resolves, and the read must not overwrite it.
 */
function settleIfStillLoading(session: Session | null): (current: SessionState) => SessionState {
  return (current) => (current.status === 'loading' ? toState(session) : current);
}

/**
 * Keeps the session token refreshing while the app is in the foreground. It starts at once, because
 * `AppState` reports changes only, never the state the app starts in.
 */
function useTokenRefreshWhileActive(): void {
  useEffect(() => {
    void supabase.auth.startAutoRefresh();
    const unwatchForeground = watchForeground(() => {
      void supabase.auth.startAutoRefresh();
    });
    const unwatchLeaving = watchLeaving(() => {
      void supabase.auth.stopAutoRefresh();
    });
    return () => {
      unwatchForeground();
      unwatchLeaving();
      void supabase.auth.stopAutoRefresh();
    };
  }, []);
}

/**
 * Follows the signed-in session. It also settles from the auth subscription, because `getSession`
 * never rejects: a keystore entry that will not decrypt leaves that read pending for ever.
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

    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (subscribed) setState(settleIfStillLoading(session));
    });

    return () => {
      subscribed = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useTokenRefreshWhileActive();

  return state;
}
