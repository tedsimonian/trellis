import { useCallback, useEffect, useState } from 'react';

import { logFailure } from '../model/log';
import { setUsageSharing } from './use-analytics';
import { readSharing, writeSharing } from './sharing-store';

const LOG_ACT = 'keep the usage data choice';

export interface UsageSharingHandle {
  readonly ready: boolean;
  readonly on: boolean;
  readonly setOn: (on: boolean) => void;
}

export function useUsageSharing(): UsageSharingHandle {
  const [ready, setReady] = useState(false);
  const [on, setOnState] = useState(true);

  useEffect(() => {
    let current = true;
    void readSharing().then((stored) => {
      if (!current) return;
      setOnState(stored);
      setReady(true);
    });
    return () => {
      current = false;
    };
  }, []);

  const setOn = useCallback((next: boolean): void => {
    setOnState(next);
    setUsageSharing(next);
    void writeSharing(next).then((saved) => {
      if (!saved) logFailure(LOG_ACT, 'the choice could not be kept, so it will be forgotten');
    });
  }, []);

  return { ready, on, setOn };
}
