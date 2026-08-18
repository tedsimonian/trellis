import { createBroadcast, type Unwatch } from '../signals';
import type { PermissionState } from './asking';

/**
 * Whether the phone will let anything through, and the thing that keeps that
 * answer current.
 *
 * `screens-daily-message.html` is what needs it: the screen behind the
 * daily-message row draws a state of its own for a gardener whose phone will
 * deliver nothing, and the way out of that state is the phone's own settings.
 * So the answer is followed rather than taken, and the card says so outright:
 * the permission "is read again every time the screen comes back to the front
 * rather than once when it mounts, because leaving for the settings and coming
 * back is the whole of what this state asks the gardener to do".
 *
 * It is the same shape `reachability.ts` is, with one difference: there is no
 * timer. Nothing about a permission changes while the app is in front of
 * somebody, because the only place it can be changed is a screen this product
 * does not draw, and going there means leaving.
 *
 * **The card also says what not to branch on.** `canAskAgain` decides whether a
 * prompt would appear, and this state offers no prompt, so nothing here reads
 * it. Anything other than granted is the refused state.
 *
 * Everything here is pure. The platform half, the real `getPermissionsAsync`
 * and the real `AppState`, is in `use-permission.ts`.
 */

/** What the watch needs from the platform underneath it. */
export interface PermissionSource {
  /**
   * Asks the platform what it says right now.
   *
   * @returns What it says. It never rejects: a platform that cannot answer is
   *          read as a refusal, which `platform.ts` already does.
   */
  readonly read: () => Promise<PermissionState>;
  /**
   * Calls back each time the app comes back to the foreground.
   *
   * @param onForeground - What to do when it does.
   * @returns The way to stop listening.
   */
  readonly watchForeground: (onForeground: () => void) => Unwatch;
}

/** The answer, shaped as the external store React subscribes to. */
export interface PermissionWatch {
  /**
   * Follows the answer.
   *
   * @param onChange - Called each time the held answer is replaced.
   * @returns The way to stop.
   */
  readonly subscribe: (onChange: () => void) => Unwatch;
  /**
   * What the platform last said.
   *
   * @returns The permission. `unknown` before the first answer, which is the
   *          same thing the platform says about a gardener who has not been
   *          asked yet.
   */
  readonly read: () => PermissionState;
  /**
   * Asks again now, without waiting for the app to leave and come back.
   *
   * The one caller is `use-push.ts`, which puts the platform's own dialog up
   * after the first completed job. That dialog is answered without the app ever
   * leaving the foreground, so nothing else would tell this watch about it and
   * the You tab would go on saying notifications were off.
   */
  readonly refresh: () => void;
}

/**
 * Builds the app's permission watch over a platform.
 *
 * Nothing is read or watched until somebody subscribes, and both are dropped
 * again when the last listener leaves, so it costs nothing while nobody is
 * drawing the answer.
 *
 * @param source - The platform read and the foreground signal.
 * @returns The watch.
 */
export function createPermissionWatch(source: PermissionSource): PermissionWatch {
  let permission: PermissionState = 'unknown';
  let unwatchForeground: Unwatch | null = null;
  let asking = false;
  let running = false;
  const followers = createBroadcast(start, stop);

  /** Takes an answer and tells everybody listening, if anybody still is. */
  function settle(answer: PermissionState): void {
    asking = false;
    // Nobody is left to hear it, and the watch has already dropped its listener.
    if (!running || answer === permission) return;
    permission = answer;
    followers.tell();
  }

  /** Asks, unless an answer is already on its way. */
  function ask(): void {
    if (asking) return;
    asking = true;
    void source.read().then(settle, () => {
      // A source that rejects has still answered the only question being asked,
      // which is whether anything can get through. `platform.ts` reads a
      // platform that cannot answer as a refusal for the same reason.
      settle('denied');
    });
  }

  /** The first listener has arrived. */
  function start(): void {
    running = true;
    unwatchForeground = source.watchForeground(ask);
    ask();
  }

  /** The last listener has gone. */
  function stop(): void {
    running = false;
    unwatchForeground?.();
    unwatchForeground = null;
  }

  return {
    subscribe: followers.subscribe,
    read: () => permission,
    refresh: () => {
      if (running) ask();
    },
  };
}

/**
 * Whether the phone will let anything through.
 *
 * `screens-daily-message.html`: "The state is `getPermissionsAsync()` answering
 * anything other than granted." A gardener who has not been asked yet is in
 * that state as honestly as one who declined, because nothing reaches either of
 * them, and the row the card draws leads with what the app will do rather than
 * with why.
 *
 * @param permission - What the platform last said.
 * @returns True where a message would actually arrive.
 */
export function notificationsAreOn(permission: PermissionState): boolean {
  return permission === 'granted';
}
