import { useEffect, useState } from 'react';

import { forgetGardener } from '../../device/device-store';

import { settleHandset } from './claim';
import { claimHandset, readLedger } from './account-id-store';

export function useHandsetSettled(profile: string): boolean {
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    let alive = true;
    void settleHandset({ readLedger, forgetGardener, claim: claimHandset }, profile).then(() => {
      if (alive) setSettled(true);
    });
    return () => {
      alive = false;
    };
  }, [profile]);

  return settled;
}
