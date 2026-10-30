import { sameInvestment, type TimeInvestment } from '@trellis/domain';

import type { WireSeededSeason } from '../generated/seeded-season';

export function withInvestment(
  wire: WireSeededSeason,
  investment: TimeInvestment,
): WireSeededSeason {
  if (wire.timeInvestment !== null && sameInvestment(wire.timeInvestment, investment)) return wire;
  return { ...wire, timeInvestment: investment };
}

export interface AccountTime {
  readonly holdsGarden: () => PromiseLike<boolean>;
  readonly readTime: () => PromiseLike<TimeInvestment>;
}

export async function accountTimeToAdopt(account: AccountTime): Promise<TimeInvestment | null> {
  if (!(await account.holdsGarden())) return null;
  return await account.readTime();
}
