import type { CalendarDay, GardenSpace, Planting, PlantingStatus } from '@trellis/domain';

import type { WireSeededDay, WireSeededSeason } from '../generated/seeded-season';
import type { PlantEnding } from '../model/what-goes';

export interface Ending {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly ending: PlantEnding | 'too-late';
  readonly on: CalendarDay;
}

const STATUS_OF_ENDING: Readonly<Record<Ending['ending'], PlantingStatus>> = {
  died: 'failed',
  'pulled-out': 'removed',
  finished: 'harvested',
  'too-late': 'removed',
};

function endedAs(planting: Planting, ended: Ending): Planting {
  const status = STATUS_OF_ENDING[ended.ending];
  const ending = { ...planting, status, ended_said_on: ended.on };
  return ended.ending === 'too-late' ? { ...ending, stopped_for_the_year: true } : ending;
}

const STILL_GOING: ReadonlySet<PlantingStatus> = new Set(['planned', 'active']);

function endedSpace(space: GardenSpace, ended: Ending): GardenSpace {
  if (space.id !== ended.spaceId) return space;
  const plantings = space.plantings.map((planting) =>
    planting.id === ended.plantingId && STILL_GOING.has(planting.status)
      ? endedAs(planting, ended)
      : planting,
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

function withoutOpenWork(
  days: readonly WireSeededDay[],
  plantingId: string,
  answered: ReadonlySet<string>,
): readonly WireSeededDay[] {
  const open = (candidate: { readonly id: string; readonly planting_id: string | null }): boolean =>
    candidate.planting_id === plantingId && !answered.has(candidate.id);
  const kept = days.map((day) =>
    day.released.some(open) ? { ...day, released: day.released.filter((one) => !open(one)) } : day,
  );
  return kept.every((day, at) => day === days[at]) ? days : kept;
}

export function withPlantingEnded(
  wire: WireSeededSeason,
  ended: Ending,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const spaces = wire.spaces.map((space) => endedSpace(space, ended));
  if (spaces.every((space, at) => space === wire.spaces[at])) return wire;
  return { ...wire, spaces, days: withoutOpenWork(wire.days, ended.plantingId, answered) };
}
