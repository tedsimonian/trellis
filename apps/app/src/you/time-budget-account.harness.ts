import { weeklyTimeBudgetSchema, type WeeklyTimeBudget } from '@trellis/domain';
import { Platform, type PlatformOSType } from 'react-native';

import {
  readTimeBudget as realReadTimeBudget,
  writeTimeBudget as realWriteTimeBudget,
} from './time-budget-account.ts';
import { ACCOUNT_DEFAULT_TIME_BUDGET } from './time-budget';

/**
 * What the account says a gardener's week holds, answered locally where nothing
 * can be read.
 *
 * `metro.config.js` resolves this file in place of `time-budget-account.ts`
 * when the visual harness asks it to, and never otherwise. It is the same
 * stand-in `reach-account.harness.ts` is, for the same reason and with the same
 * two platform readings: in a browser the session the web route seeds is a stub
 * the real project would refuse, so a live read there answers nothing at all
 * and the row would be missing from every picture of the You tab. On a phone it
 * delegates, because a phone can reach the account and what it draws should be
 * what the account said, including the state where it could not be reached.
 *
 * What it does not stand in for is any drawing. The row, the screen, the bands
 * and every sentence are the real ones.
 *
 * **The import above names its own file, and every stand-in does.** See
 * `namesItsOwnFile` in `metro.config.js`.
 */

/**
 * Where the harness names which band it wants. Device storage, as the others
 * are.
 *
 * One key answers two surfaces, because both read one store: `use-time-budget`
 * is held once for the app, so the You tab's row and the screen behind it
 * cannot say different things.
 */
export const HARNESS_TIME_BUDGET_KEY = 'trellis.harness.time-budget.v1';

/**
 * What the harness stands in for, given the platform and what a surface named.
 *
 * The names a surface may write are the vocabulary's own values, so a surface
 * and the answer it stands on are one word rather than two kept in step by
 * hand; the field is `timeBudgetAt` in `tools/visual-harness/src/surfaces.ts`,
 * which reads `WeeklyTimeBudget` itself, so a band added to the catalogue is
 * nameable here on the day it lands.
 *
 * @param os - The platform the app is running on.
 * @param named - Whatever the harness wrote, or null where it wrote nothing.
 * @returns The band to stand in with, or null to read the account.
 */
export function timeBudgetAsked(os: PlatformOSType, named: string | null): WeeklyTimeBudget | null {
  const parsed = weeklyTimeBudgetSchema.safeParse(named);
  if (parsed.success) return parsed.data;
  return os === 'web' ? ACCOUNT_DEFAULT_TIME_BUDGET : null;
}

/**
 * What the harness wrote, or null where it wrote nothing.
 *
 * `localStorage` and not `AsyncStorage`, for the reason the reach stand-in
 * gives: the row is drawn on the first frame the You tab paints.
 *
 * @returns The mark, or null.
 */
function markRead(): string | null {
  try {
    return globalThis.localStorage.getItem(HARNESS_TIME_BUDGET_KEY);
  } catch {
    return null;
  }
}

/**
 * The band this run stands in for, read once at module load.
 *
 * The flag is written before the bundle loads and nothing clears it while the
 * app runs.
 */
const ASKED: WeeklyTimeBudget | null = timeBudgetAsked(Platform.OS, markRead());

/**
 * What the account says this gardener's week holds.
 *
 * @returns The band the harness stands in for, or the account's own answer.
 * @throws {Error} When the row could not be read and nothing stood in for it.
 */
export async function readTimeBudget(): Promise<WeeklyTimeBudget> {
  return ASKED ?? (await realReadTimeBudget());
}

/**
 * Stores a change to it, which is nothing wherever the read was stood in for.
 *
 * @param budget - The band the account should hold.
 * @throws {Error} When the write did not land and nothing stood in for it.
 */
export async function writeTimeBudget(budget: WeeklyTimeBudget): Promise<void> {
  if (ASKED !== null) return;
  await realWriteTimeBudget(budget);
}
