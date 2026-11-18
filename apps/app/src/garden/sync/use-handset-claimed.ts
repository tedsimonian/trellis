import { useEffect, useState } from 'react';

import { forgetGardener } from '../../device/forget-gardener';

import { handHandsetTo } from './claim';
import { claimHandset, readLedger } from '../../account/account-id-store';

export function useHandsetClaimed(profile: string): boolean {
  const [claimed, setClaimed] = useState(false);

  useEffect(() => {
    let alive = true;
    void handHandsetTo({ readLedger, forgetGardener, claim: claimHandset }, profile).then(() => {
      if (alive) setClaimed(true);
    });
    return () => {
      alive = false;
    };
  }, [profile]);

  return claimed;
}
