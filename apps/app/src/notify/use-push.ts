import { useEffect, useRef, useState } from 'react';

import { useRecord } from '../record/provider';
import { shouldAskNow, type PermissionState } from './asking';
import { createNotificationChannels, readPermission, registrationCalls } from './platform';
import { registerThisPhone } from './register';
import { refreshNotificationPermission } from './use-permission';

/**
 * Being reachable, asked for at the moment it is earned.
 *
 * It lives above the tab bar rather than on the Tasks screen, because the
 * answer log it watches is already held there for both tabs and because the
 * question is about the app rather than about a screen. Nothing is drawn: the
 * platform draws its own dialog, and the reason in front of it is the first
 * completed job rather than a sentence this app writes.
 *
 * There is deliberately no failure state anywhere. A gardener who declines, a
 * phone with no signal and a build with no project id all end the same way,
 * which is with no address on file and no message sent. None of the three is
 * something a gardener could act on, and the design system draws no screen that
 * reports one.
 */

/**
 * Asks once the first job is done, and registers this phone if allowed.
 *
 * The three Android channels are created on mount rather than after the
 * permission is granted, because a channel is a declaration about how this app
 * would behave and creating them early costs nothing: Android shows a channel
 * in settings only once the app may notify at all.
 */
export function usePushRegistration(): void {
  const { log } = useRecord();
  const [permission, setPermission] = useState<PermissionState>('unknown');
  // Whether this launch has already put the question up. A ref rather than
  // state, because it must not cause a render and it must be true before the
  // asynchronous ask returns, or a second answer landing in the same tick would
  // raise a second dialog.
  const asked = useRef(false);

  useEffect(() => {
    void createNotificationChannels();
    void readPermission().then(setPermission);
  }, []);

  useEffect(() => {
    if (log === null || !shouldAskNow(log, permission, asked.current)) return;
    asked.current = true;
    void registerThisPhone(registrationCalls).then((outcome) => {
      setPermission(outcome.kind === 'registered' ? 'granted' : 'denied');
      // The platform's own dialog is answered without the app ever leaving the
      // foreground, so the watch that follows the permission would not hear
      // about it until the gardener next put the phone down and picked it up.
      // The You tab's daily-message row draws that answer; see
      // `notify/permission-watch.ts`.
      refreshNotificationPermission();
    });
  }, [log, permission]);
}
