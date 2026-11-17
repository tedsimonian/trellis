import { type CalendarDay, lastUsableDate } from '@trellis/domain';

import type { WireCandidate, WireSeededSeason } from '../../src/model/wire-season';

export const PLANTING_ID = 'planting-basil';

const FROST_FAMILY = 'frost.protect';

export interface FrostCard {
  readonly id: string;
  readonly night: CalendarDay;
}

function isTheFrostCard(candidate: WireCandidate): boolean {
  return candidate.family === FROST_FAMILY && candidate.planting_id === PLANTING_ID;
}

function frostCardOf(candidate: WireCandidate): FrostCard {
  return {
    id: candidate.id,
    night: lastUsableDate({ window_end: new Date(candidate.window_end) }),
  };
}

export function releasedBy(wire: WireSeededSeason, today: CalendarDay): FrostCard[] {
  return wire.days
    .filter((day) => day.date <= today)
    .flatMap((day) => day.released.filter(isTheFrostCard).map(frostCardOf));
}

export function takenBackIn(wire: WireSeededSeason): FrostCard[] {
  return wire.days.flatMap((day) => day.withdrawn.filter(isTheFrostCard).map(frostCardOf));
}

export function visibleOn(wire: WireSeededSeason, today: CalendarDay): FrostCard[] {
  return releasedBy(wire, today).filter((card) => card.night >= today);
}

export function isStillGrowing(wire: WireSeededSeason): boolean {
  return wire.spaces.some((space) =>
    space.plantings.some((planting) => planting.id === PLANTING_ID && planting.status === 'active'),
  );
}
