import { useEffect, useState } from 'react';

import { clearLandingNote } from './landing-note';
import {
  readSession,
  startTokenRefresh,
  stopTokenRefresh,
  watchSession,
  type Session,
} from '../backend/session';
import { watchForeground, watchLeaving } from '../device/app-state';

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
    void startTokenRefresh();
    const unwatchForeground = watchForeground(() => {
      void startTokenRefresh();
    });
    const unwatchLeaving = watchLeaving(() => {
      void stopTokenRefresh();
    });
    return () => {
      unwatchForeground();
      unwatchLeaving();
      void stopTokenRefresh();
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

    const unwatchSession = watchSession((session) => {
      if (subscribed) {
        if (session !== null && !signedIn) clearLandingNote();
        signedIn = session !== null;
        setState(toState(session));
      }
    });

    void readSession().then((session) => {
      if (subscribed) setState(settleIfStillLoading(session));
    });

    return () => {
      subscribed = false;
      unwatchSession();
    };
  }, []);

  useTokenRefreshWhileActive();

  return state;
}
