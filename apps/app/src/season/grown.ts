import type { CalendarDay } from '@trellis/domain';
import { settledSpace } from '@trellis/task-engine';

import type { WireSeededSeason } from '../generated/seeded-season';

export function withGrowth(wire: WireSeededSeason, today: CalendarDay): WireSeededSeason {
  const crops = new Map(Object.entries(wire.crops));
  const spaces = wire.spaces.map((space) => settledSpace(space, crops, wire.climate, today));
  return spaces.every((space, at) => space === wire.spaces[at]) ? wire : { ...wire, spaces };
}
