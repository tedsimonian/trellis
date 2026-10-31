import type { Session } from '@supabase/supabase-js';
import { createContext, useContext } from 'react';

import { useUnitPreferences, type UnitPreferencesHandle } from './use-unit-preferences';
import { useReach, type ReachHandle } from '../you/use-reach';
import { useTimeInvestment, type TimeInvestmentHandle } from '../you/use-time-investment';

export interface Account {
  readonly session: Session;
  readonly units: UnitPreferencesHandle;
  readonly reach: ReachHandle;
  readonly timeInvestment: TimeInvestmentHandle;
}

const AccountContext = createContext<Account | null>(null);

export function AccountProvider({
  session,
  children,
}: {
  readonly session: Session;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const units = useUnitPreferences();
  const reach = useReach();
  const timeInvestment = useTimeInvestment();
  return (
    <AccountContext.Provider value={{ session, units, reach, timeInvestment }}>
      {children}
    </AccountContext.Provider>
  );
}

export function useAccount(): Account {
  const account = useContext(AccountContext);
  if (account === null) {
    throw new Error('useAccount was called outside AccountProvider.');
  }
  return account;
}
