import { describe, expect, it } from 'vitest';

import type { Unwatch } from '../signals';
import type { PermissionState } from './asking';
import {
  createPermissionWatch,
  notificationsAreOn,
  type PermissionSource,
} from './permission-watch';

/**
 * Whether the phone will let anything through, followed rather than read once.
 *
 * `screens-daily-message.html` asks for exactly that and gives the reason:
 * leaving for the phone's own settings and coming back is the whole of what the
 * refused state asks the gardener to do, so a watch that read the permission on
 * mount would draw the same refusal to somebody who had just turned
 * notifications on.
 *
 * Everything here is the pure half. The real platform read and the real
 * `AppState` are in `use-permission.ts`.
 */

/** A platform whose answer this file decides, and whose foreground signal it fires. */
function platform(first: PermissionState = 'denied'): {
  source: PermissionSource;
  answer: (next: PermissionState) => void;
  foreground: () => void;
  reads: () => number;
  watching: () => boolean;
} {
  let answer = first;
  let count = 0;
  let listener: (() => void) | null = null;
  return {
    source: {
      read: () => {
        count += 1;
        return Promise.resolve(answer);
      },
      watchForeground: (onForeground): Unwatch => {
        listener = onForeground;
        return () => {
          listener = null;
        };
      },
    },
    answer: (next) => {
      answer = next;
    },
    foreground: () => {
      listener?.();
    },
    reads: () => count,
    watching: () => listener !== null,
  };
}

/** Lets whatever the platform promised land before the next assertion. */
async function settled(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

describe('what the watch does before anybody is listening', () => {
  it('asks nothing and watches nothing', () => {
    const phone = platform();
    createPermissionWatch(phone.source);

    expect(phone.reads()).toBe(0);
    expect(phone.watching()).toBe(false);
  });

  it('answers unknown, which is what a gardener who has not been asked is', () => {
    const watch = createPermissionWatch(platform().source);

    expect(watch.read()).toBe('unknown');
  });
});

describe('what it does once a screen draws the answer', () => {
  it('asks once and tells the screen when the answer lands', async () => {
    const phone = platform('granted');
    const watch = createPermissionWatch(phone.source);
    let told = 0;
    watch.subscribe(() => {
      told += 1;
    });

    await settled();

    expect(phone.reads()).toBe(1);
    expect(watch.read()).toBe('granted');
    expect(told).toBe(1);
  });

  it('asks again every time the app comes back to the front', async () => {
    // The gardener has gone to the phone's own settings, turned notifications
    // on, and come back. Nothing else in the app would notice.
    const phone = platform('denied');
    const watch = createPermissionWatch(phone.source);
    watch.subscribe(() => undefined);
    await settled();
    expect(watch.read()).toBe('denied');

    phone.answer('granted');
    phone.foreground();
    await settled();

    expect(watch.read()).toBe('granted');
  });

  it('says nothing when the answer has not moved, so nothing redraws', async () => {
    const phone = platform('denied');
    const watch = createPermissionWatch(phone.source);
    let told = 0;
    watch.subscribe(() => {
      told += 1;
    });
    await settled();

    phone.foreground();
    await settled();

    expect(phone.reads()).toBe(2);
    expect(told).toBe(1);
  });

  it('asks again on request, which is what the platform’s own dialog needs', async () => {
    // The dialog is answered without the app ever leaving the foreground, so
    // `use-push.ts` says so directly.
    const phone = platform('denied');
    const watch = createPermissionWatch(phone.source);
    watch.subscribe(() => undefined);
    await settled();

    phone.answer('granted');
    watch.refresh();
    await settled();

    expect(watch.read()).toBe('granted');
  });

  it('reads a platform that cannot answer as a refusal', async () => {
    const watch = createPermissionWatch({
      read: () => Promise.reject(new Error('no such module')),
      watchForeground: () => () => undefined,
    });
    watch.subscribe(() => undefined);

    await settled();

    expect(watch.read()).toBe('denied');
  });

  it('drops the foreground listener with the last reader', async () => {
    const phone = platform();
    const watch = createPermissionWatch(phone.source);
    const stop = watch.subscribe(() => undefined);
    await settled();
    expect(phone.watching()).toBe(true);

    stop();

    expect(phone.watching()).toBe(false);
    // And nothing it does afterwards reaches a screen that is no longer drawn.
    watch.refresh();
    expect(phone.reads()).toBe(1);
  });
});

describe('what counts as the phone letting a message through', () => {
  it('is granted and nothing else, which the card states outright', () => {
    // "The state is `getPermissionsAsync()` answering anything other than
    // granted." A gardener who has not been asked yet is in it as honestly as
    // one who declined, because nothing reaches either of them.
    expect(notificationsAreOn('granted')).toBe(true);
    expect(notificationsAreOn('denied')).toBe(false);
    expect(notificationsAreOn('unknown')).toBe(false);
  });
});
