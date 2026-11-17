import { type ClockHour, type NotificationKind } from '@trellis/domain';
import { useEffect, useRef, useState } from 'react';

import { accountWrites } from '../backend/account-writes';

import {
  readNotificationPreferences,
  writeNotificationPreferences,
} from './notification-preferences-account';
import {
  ACCOUNT_DEFAULT_NOTIFICATION_PREFERENCES,
  withNotification,
  type NotificationPreferences,
} from './notification-preferences';
import { ignoreFailure } from '../crash/log';

export interface NotificationPreferencesHandle {
  readonly preferences: NotificationPreferences;
  readonly ready: boolean;
  readonly setNotification: (kind: NotificationKind, enabled: boolean) => void;
  readonly setHour: (value: ClockHour) => void;
  readonly saveFailed: boolean;
}

export function useNotificationPreferences(): NotificationPreferencesHandle {
  const [preferences, setPreferences] = useState<NotificationPreferences>(
    ACCOUNT_DEFAULT_NOTIFICATION_PREFERENCES,
  );
  const [ready, setReady] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [stored, setStored] = useState<NotificationPreferences | null>(null);
  const writes = useRef(accountWrites<NotificationPreferences>('notifications'));

  useEffect(() => {
    let subscribed = true;
    readNotificationPreferences().then((read) => {
      if (!subscribed) return;
      setStored(read);
      setPreferences(read);
      setReady(true);
    }, ignoreFailure);
    return () => {
      subscribed = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || preferences === stored || saveFailed) return;

    writes.current.offer({
      value: preferences,
      write: writeNotificationPreferences,
      landed: (value) => {
        setStored(value);
        setSaveFailed(false);
      },
      refused: () => {
        if (stored !== null) setPreferences(stored);
        setSaveFailed(true);
      },
    });
  }, [ready, preferences, stored, saveFailed]);

  return {
    preferences,
    ready,
    saveFailed,
    setNotification: (kind, enabled) => {
      setPreferences((current) => withNotification(current, kind, enabled));
      setSaveFailed(false);
    },
    setHour: (value) => {
      setPreferences((current) => ({ ...current, hourLocal: value }));
      setSaveFailed(false);
    },
  };
}
