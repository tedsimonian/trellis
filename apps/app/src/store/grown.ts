import { type CalendarDay, forecastDays } from '@trellis/domain';
import { settledSpace } from '@trellis/task-engine';

import type { WireSeededSeason } from '../generated/seeded-season';

export function withGrowth(
  wire: WireSeededSeason,
  today: CalendarDay,
  awaySince: CalendarDay | null,
): WireSeededSeason {
  const crops = new Map(Object.entries(wire.crops));
  const season = {
    climate: wire.climate,
    weather: forecastDays(wire.forecast.days),
    forecastFrom: today,
    awaySince,
  };
  const spaces = wire.spaces.map((space) => settledSpace(space, crops, season, today));
  return spaces.every((space, at) => space === wire.spaces[at]) ? wire : { ...wire, spaces };
}
