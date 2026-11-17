import type { Session } from '@supabase/supabase-js';
import { createContext, useContext } from 'react';

import { useUnitPreferences, type UnitPreferencesHandle } from './use-unit-preferences';
import {
  useNotificationPreferences,
  type NotificationPreferencesHandle,
} from '../you/use-notification-preferences';
import { useTimeInvestment, type TimeInvestmentHandle } from '../you/use-time-investment';

export interface Account {
  readonly session: Session;
  readonly units: UnitPreferencesHandle;
  readonly notifications: NotificationPreferencesHandle;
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
  const notifications = useNotificationPreferences();
  const timeInvestment = useTimeInvestment();
  return (
    <AccountContext.Provider value={{ session, units, notifications, timeInvestment }}>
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
