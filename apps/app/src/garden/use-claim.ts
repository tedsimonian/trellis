import { useEffect, useState } from 'react';

import { forgetGardener } from '../device-store';

import { settleHandset } from './claim';
import { claimHandset, readLedger } from './identity-store';

/**
 * The one question asked of the device before any provider reads it.
 *
 * `claim.ts` holds the rule and this is the wiring, which is the split every
 * surface in this app keeps. It is a hook rather than a provider because
 * nothing draws the answer: the app is a blank canvas until it settles, and
 * once it has settled it never changes for the life of the session.
 *
 * The signed-in gardener cannot change under it. A sign-out unmounts everything
 * below the session, so the next sign-in mounts this again and asks once more.
 */

/**
 * Whether the garden on this handset has been settled as this gardener's.
 *
 * @param profile - The signed-in gardener, which is their auth user's id.
 * @returns False until the device has answered, and true from then on.
 */
export function useHandsetSettled(profile: string): boolean {
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    let alive = true;
    void settleHandset(
      // The same act signing out performs, through the same wiring, because
      // there is one place the gardener's own keys leave this phone and a
      // second one would eventually clear a shorter list.
      { readLedger, forgetGardener, claim: claimHandset },
      profile,
    ).then(() => {
      if (alive) setSettled(true);
    });
    return () => {
      alive = false;
    };
  }, [profile]);

  return settled;
}
