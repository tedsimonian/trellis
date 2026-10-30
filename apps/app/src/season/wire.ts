import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, TaskCandidate } from '@trellis/domain';

import type { WireCandidate, WireSeededSeason } from '../generated/seeded-season';
import type { PlannedSeason } from './season-for';

export interface PlannedWire {
  readonly spaces: readonly GardenSpace[];
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly planned: PlannedSeason;
}

export function wireOf(input: PlannedWire): WireSeededSeason {
  const { planned } = input;
  return {
    spaces: input.spaces,
    crops: Object.fromEntries(input.crops),
    climate: planned.climate,
    climateWarning: planned.climateWarning,
    forecast: planned.forecast,
    timeInvestment: planned.timeInvestment,
    replan: null,
    days: planned.season.days.map((day) => ({
      date: day.date,
      released: day.released.map(toWire),
      held: day.held,
      heldByBudget: day.heldByBudget,
      withdrawn: day.withdrawn.map(toWire),
    })),
  };
}

function toWire(candidate: TaskCandidate): WireCandidate {
  return {
    ...candidate,
    window_start: candidate.window_start.toISOString(),
    window_end: candidate.window_end.toISOString(),
  };
}
