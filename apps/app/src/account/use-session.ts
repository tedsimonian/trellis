import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { Session } from '@supabase/supabase-js';

import { clearLandingNote } from '../sign-in/landing-note';
import { supabase } from '../backend/supabase';

export type SessionState =
  | { readonly status: 'loading' }
  | { readonly status: 'signed-out' }
  | { readonly status: 'signed-in'; readonly session: Session };

function toState(session: Session | null): SessionState {
  return session ? { status: 'signed-in', session } : { status: 'signed-out' };
}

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

    // `@supabase/auth-js` never rejects `getSession`: its own load has no catch, so a keystore
    // entry that will not decrypt leaves this read pending for ever. An auth event can also land
    // before it resolves, so a stale first read is discarded rather than allowed to overwrite one.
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
    // `AppState` does not announce the state the app started in, hence the call before the listener.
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
