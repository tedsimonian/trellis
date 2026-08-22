import type { Session } from '@supabase/supabase-js';
import { createContext, useContext } from 'react';

import { useUnitPreferences, type UnitPreferencesHandle } from './use-unit-preferences';
import { useReach, type ReachHandle } from './you/use-reach';
import { useTimeBudget, type TimeBudgetHandle } from './you/use-time-budget';

/**
 * The signed-in account, for every screen behind the tab bar.
 *
 * Four things belong to the account rather than to a screen: who is signed in,
 * the two unit settings, what the account says about being reached, and how much
 * time the gardener's week holds. Each is read once here, because a hook called
 * in two screens would give each of them its own copy and the gardener would
 * change their units on the You tab without the Tasks tab noticing. The last two
 * each have a row on that tab and a screen behind it, and a second copy would
 * let the row and the screen say different things.
 *
 * Everything else a screen needs is derived from the season, which is a module.
 */

/** What every screen behind the tab bar can read. */
export interface Account {
  readonly session: Session;
  readonly units: UnitPreferencesHandle;
  readonly reach: ReachHandle;
  readonly timeBudget: TimeBudgetHandle;
}

const AccountContext = createContext<Account | null>(null);

/**
 * Holds the account for the screens under it.
 *
 * @param props.session - The live session.
 * @param props.children - The tab shell.
 */
export function AccountProvider({
  session,
  children,
}: {
  readonly session: Session;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const units = useUnitPreferences();
  const reach = useReach();
  const timeBudget = useTimeBudget();
  return (
    <AccountContext.Provider value={{ session, units, reach, timeBudget }}>
      {children}
    </AccountContext.Provider>
  );
}

/**
 * The account, from inside a screen.
 *
 * @returns The session, the unit settings, the reach setting and the weekly
 *          time budget.
 * @throws {Error} When called outside the provider, which is a wiring mistake
 *         rather than a state a running app can reach.
 */
export function useAccount(): Account {
  const account = useContext(AccountContext);
  if (account === null) {
    throw new Error('useAccount was called outside AccountProvider.');
  }
  return account;
}
