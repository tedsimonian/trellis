import { type CalendarDay, forecastDays } from '@trellis/domain';
import { settledSpace } from '@trellis/task-engine';

import type { WireSeededSeason } from '../model/wire-season';
import { withSpacesMapped } from '../model/unchanged';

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
  return withSpacesMapped(wire, (space) => settledSpace(space, crops, season, today));
}
