import { sameInvestment, type TimeInvestment } from '@trellis/domain';

import type { WireSeededSeason } from '../generated/seeded-season';

export function withInvestment(
  wire: WireSeededSeason,
  investment: TimeInvestment,
): WireSeededSeason {
  if (wire.timeInvestment !== null && sameInvestment(wire.timeInvestment, investment)) return wire;
  return { ...wire, timeInvestment: investment };
}
