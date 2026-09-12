import { timePeriodSchema, timeUnitSchema, type TimeInvestment } from '@trellis/domain';
import { Platform, type PlatformOSType } from 'react-native';
import { z } from 'zod';

import {
  readTimeInvestment as realReadTimeInvestment,
  writeTimeInvestment as realWriteTimeInvestment,
} from './time-investment-account.ts';
import { ACCOUNT_DEFAULT_TIME_INVESTMENT } from './time-investment';

/**
 * What the account says a gardener can give the garden, answered locally where
 * nothing can be read.
 *
 * `metro.config.js` resolves this file in place of `time-investment-account.ts`
 * when the visual harness asks it to, and never otherwise. It is the same
 * stand-in `reach-account.harness.ts` is, for the same reason and with the same
 * two platform readings: in a browser the session the web route seeds is a stub
 * the real project would refuse, so a live read there answers nothing at all
 * and the row would be missing from every picture of the You tab. On a phone it
 * delegates, because a phone can reach the account and what it draws should be
 * what the account said, including the state where it could not be reached.
 *
 * What it does not stand in for is any drawing. The row, the view, the dial,
 * the two selectors and every sentence are the real ones.
 *
 * **The import above names its own file, and every stand-in does.** See
 * `namesItsOwnFile` in `metro.config.js`.
 */

/**
 * Where the harness names which week it wants. Device storage, as the others
 * are.
 *
 * One key answers two surfaces, because both read one store: `use-time-investment`
 * is held once for the app, so the You tab's row and the view behind it cannot
 * say different things.
 */
export const HARNESS_TIME_INVESTMENT_KEY = 'trellis.harness.time-investment.v1';

/**
 * How a surface states a week in one string.
 *
 * The amount, the unit and the period in that order, which is the order the
 * view draws them in and the order the sentence under it reads. A mark is one
 * string because that is what device storage holds, and a week is three parts
 * rather than a label, so the three are stated rather than named: there is no
 * vocabulary of weeks left to name one out of.
 */
const STATED_INVESTMENT = /^(\d+) ([a-z_]+) ([a-z_]+)$/;

/** The three parts, once the string has been taken apart. */
const statedSchema = z.object({
  amount: z.number().int().positive(),
  unit: timeUnitSchema,
  period: timePeriodSchema,
});

/**
 * The three parts a stated week is made of, or null where the string is not one.
 *
 * It answers `unknown` rather than a shape, because whether the parts are a
 * week at all is the schema's question and answering it twice is two places for
 * them to disagree.
 *
 * @param named - Whatever the harness wrote, or null where it wrote nothing.
 * @returns The parts as they were stated, for the schema to judge.
 */
function statedParts(named: string | null): unknown {
  const stated = STATED_INVESTMENT.exec(named ?? '');
  if (stated === null) return null;
  return { amount: Number(stated[1]), unit: stated[2], period: stated[3] };
}

/**
 * What the harness stands in for, given the platform and what a surface named.
 *
 * The unit and the period are read through the catalogue's own schemas, so a
 * period added to the catalogue is nameable here on the day it lands and a
 * surface naming one that does not exist stands in for nothing rather than
 * drawing a week the product cannot hold.
 *
 * @param os - The platform the app is running on.
 * @param named - Whatever the harness wrote, or null where it wrote nothing.
 * @returns The week to stand in with, or null to read the account.
 */
export function timeInvestmentAsked(
  os: PlatformOSType,
  named: string | null,
): TimeInvestment | null {
  const parsed = statedSchema.safeParse(statedParts(named));
  if (parsed.success) return parsed.data;
  return os === 'web' ? ACCOUNT_DEFAULT_TIME_INVESTMENT : null;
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
    return globalThis.localStorage.getItem(HARNESS_TIME_INVESTMENT_KEY);
  } catch {
    return null;
  }
}

/**
 * The week this run stands in for, read once at module load.
 *
 * The flag is written before the bundle loads and nothing clears it while the
 * app runs.
 */
const ASKED: TimeInvestment | null = timeInvestmentAsked(Platform.OS, markRead());

/**
 * What the account says this gardener can give the garden.
 *
 * @returns The week the harness stands in for, or the account's own answer.
 * @throws {Error} When the row could not be read and nothing stood in for it.
 */
export async function readTimeInvestment(): Promise<TimeInvestment> {
  return ASKED ?? (await realReadTimeInvestment());
}

/**
 * Stores a change to it, which is nothing wherever the read was stood in for.
 *
 * @param investment - The week the account should hold.
 * @throws {Error} When the write did not land and nothing stood in for it.
 */
export async function writeTimeInvestment(investment: TimeInvestment): Promise<void> {
  if (ASKED !== null) return;
  await realWriteTimeInvestment(investment);
}
