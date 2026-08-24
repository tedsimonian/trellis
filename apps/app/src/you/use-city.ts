import { useEffect, useRef, useState } from 'react';

import type { AccountCity } from './city';
import { readAccountCity, writeAccountCity } from './city-store';

/**
 * The city a new bed is planned against, held once for the app.
 *
 * The same shape `use-time-budget.ts` has, and for the same reason: the row on
 * the You tab and the screen behind it are one copy, so a change made on the
 * screen is on the row the moment the gardener comes back to it.
 *
 * **What is held is what the gardener changed it to, and never the fallback.**
 * A gardener who has never changed it has no stored city at all, and every
 * reader takes the garden's own place instead through `cityOf`. Holding the
 * fallback here would mean this file needed a season, and a store that needs
 * the thing it is meant to be independent of is a store that re-derives.
 *
 * **The write is local and the change is not undone by a failure.** There is no
 * account column for this yet, so the only thing that can refuse is device
 * storage; a refusal puts the held city back where it was and says so, which is
 * the rule the two account-backed stores beside it keep.
 */

/** The city as it stands, and the one way to change it. */
export interface CityHandle {
  /** What the gardener changed it to, or null where they never have. */
  readonly stored: AccountCity | null;
  /** True once the device has been read, so a stored city does not flash. */
  readonly ready: boolean;
  /** Changes the city a new bed is planned against, and nothing else. */
  readonly change: (city: AccountCity) => void;
  /** True when the last change was not stored. */
  readonly saveFailed: boolean;
}

/**
 * Follows the stored city for as long as the app is mounted.
 *
 * @returns The city, whether it has been read, and the way to change it.
 */
export function useCity(): CityHandle {
  const [stored, setStored] = useState<AccountCity | null>(null);
  const [ready, setReady] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // What the device is known to hold. A ref rather than state, because it
  // settles a write that has already happened and must not draw the screen
  // again.
  const held = useRef<AccountCity | null>(null);

  useEffect(() => {
    let subscribed = true;
    void readAccountCity().then((read) => {
      if (!subscribed) return;
      held.current = read;
      setStored(read);
      setReady(true);
    });
    return () => {
      subscribed = false;
    };
  }, []);

  useEffect(() => {
    // Nothing to write before the read lands, nothing to write where the device
    // already holds this city, and nothing to write while the app sits in the
    // failed state: one gardener action is one attempt.
    if (!ready || stored === held.current || stored === null || saveFailed) return;

    // Disarmed by the cleanup below when a later change starts its own write, so
    // an earlier write landing late cannot report on a city that is no longer
    // the one on screen.
    let current = true;
    void writeAccountCity(stored).then((written) => {
      if (!current) return;
      if (written) {
        held.current = stored;
        setSaveFailed(false);
        return;
      }
      setStored(held.current);
      setSaveFailed(true);
    });

    return () => {
      current = false;
    };
  }, [ready, stored, saveFailed]);

  return {
    stored,
    ready,
    saveFailed,
    change: (city) => {
      setStored(city);
      setSaveFailed(false);
    },
  };
}
