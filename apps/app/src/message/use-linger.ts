import { useEffect, useRef } from 'react';

/**
 * The timer a message stands for, which is the one thing about dismissal that
 * reaches outside React.
 *
 * It is a module of its own rather than an effect inside the drawing for the
 * reason the clock and the reachability watch are: the visual harness has to be
 * able to hold a message still, and a stand-in can only replace a file.
 * `use-linger.harness.ts` beside it is that stand-in.
 */

/**
 * Lets a message take itself away once it has stood long enough.
 *
 * The timer is armed by the linger alone. What it calls is read at the moment it
 * fires rather than captured when it was armed, so a message re-rendering under
 * a fresh callback keeps the time it has already stood instead of starting
 * again: a message that restarted its own timer on every render of the screen
 * behind it would never leave, which is the state this whole module exists to
 * end.
 *
 * @param linger - How long it stands, in milliseconds, or null where it waits to
 *        be pushed instead. See `leavesOnItsOwn`.
 * @param onLingered - What to do when the time is up. Called once per arming.
 */
export function useLinger(linger: number | null, onLingered: () => void): void {
  const latest = useRef(onLingered);
  useEffect(() => {
    latest.current = onLingered;
  }, [onLingered]);

  useEffect(() => {
    if (linger === null) return undefined;
    const timer = setTimeout(() => {
      latest.current();
    }, linger);
    return () => {
      clearTimeout(timer);
    };
  }, [linger]);
}
