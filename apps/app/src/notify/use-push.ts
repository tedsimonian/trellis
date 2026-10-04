import { useEffect, useRef, useState } from 'react';

import { useSeasonStore } from '../store/season';
import { shouldAskNow, type PermissionState } from './asking';
import { createNotificationChannels, readPermission, registrationCalls } from './platform';
import { registerThisPhone } from './register';
import { refreshNotificationPermission } from './use-permission';

// Android shows a channel in its settings only once the app may notify at all, so creating the channels before the ask costs nothing.
export function usePushRegistration(): void {
  const hasGarden = useSeasonStore().season !== null;
  const [permission, setPermission] = useState<PermissionState | null>(null);
  const asked = useRef(false);

  useEffect(() => {
    void createNotificationChannels();
    void readPermission().then(setPermission);
  }, []);

  useEffect(() => {
    if (!shouldAskNow(hasGarden, permission, asked.current)) return;
    asked.current = true;
    void registerThisPhone(registrationCalls).then((outcome) => {
      setPermission(outcome.kind === 'registered' ? 'granted' : 'denied');
      // The platform's own permission dialog is answered without the app ever leaving the foreground, so no foreground signal reports it.
      refreshNotificationPermission();
    });
  }, [hasGarden, permission]);
}
