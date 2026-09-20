import { type ClockHour, type NotificationKind } from '@trellis/domain';
import { useEffect, useRef, useState } from 'react';

import { accountWrites } from '../account/account-writes';

import { readReach, writeReach } from './reach-account';
import { ACCOUNT_DEFAULT_REACH, withNotification, type Reach } from './reach';

export interface ReachHandle {
  readonly reach: Reach;
  readonly ready: boolean;
  readonly setNotification: (kind: NotificationKind, enabled: boolean) => void;
  readonly setHour: (value: ClockHour) => void;
  readonly saveFailed: boolean;
}

export function useReach(): ReachHandle {
  const [reach, setReach] = useState<Reach>(ACCOUNT_DEFAULT_REACH);
  const [ready, setReady] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [stored, setStored] = useState<Reach | null>(null);
  const writes = useRef(accountWrites<Reach>('notifications'));

  useEffect(() => {
    let subscribed = true;
    readReach().then(
      (read) => {
        if (!subscribed) return;
        setStored(read);
        setReach(read);
        setReady(true);
      },
      () => {
        // Deliberately empty.
      },
    );
    return () => {
      subscribed = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || reach === stored || saveFailed) return;

    writes.current.offer({
      value: reach,
      write: writeReach,
      landed: (value) => {
        setStored(value);
        setSaveFailed(false);
      },
      refused: () => {
        if (stored !== null) setReach(stored);
        setSaveFailed(true);
      },
    });
  }, [ready, reach, stored, saveFailed]);

  return {
    reach,
    ready,
    saveFailed,
    setNotification: (kind, enabled) => {
      setReach((current) => withNotification(current, kind, enabled));
      setSaveFailed(false);
    },
    setHour: (value) => {
      setReach((current) => ({ ...current, hourLocal: value }));
      setSaveFailed(false);
    },
  };
}
