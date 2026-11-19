import {
  hasEnded,
  type CalendarDay,
  type GardenSpace,
  type Planting,
  type PlantingStatus,
} from '@trellis/domain';

import type { WireSeededDay, WireSeededSeason } from '../model/wire-season';
import type { PlantEnding } from '../model/what-goes';
import { mappedOrSame, withPlantingsMapped, withSpacesMapped } from '../model/unchanged';

export interface Ending {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly ending: PlantEnding;
  readonly on: CalendarDay;
}

const STATUS_OF_ENDING: Readonly<Record<PlantEnding, PlantingStatus>> = {
  died: 'failed',
  'pulled-out': 'removed',
  finished: 'harvested',
};

const STILL_GOING: ReadonlySet<PlantingStatus> = new Set(['planned', 'active']);

function endedSpace(space: GardenSpace, ended: Ending): GardenSpace {
  if (space.id !== ended.spaceId) return space;
  return withPlantingsMapped(space, (planting) =>
    planting.id === ended.plantingId && STILL_GOING.has(planting.status)
      ? { ...planting, status: STATUS_OF_ENDING[ended.ending], ended_said_on: ended.on }
      : planting,
  );
}

function withoutOpenWork(
  days: readonly WireSeededDay[],
  plantingId: string,
  answered: ReadonlySet<string>,
): readonly WireSeededDay[] {
  const open = (candidate: { readonly id: string; readonly planting_id: string | null }): boolean =>
    candidate.planting_id === plantingId && !answered.has(candidate.id);
  return mappedOrSame(days, (day) =>
    day.released.some(open) ? { ...day, released: day.released.filter((one) => !open(one)) } : day,
  );
}

export interface BringBack {
  readonly spaceId: string;
  readonly plantingId: string;
}

function endedOn(planting: Planting, day: CalendarDay): boolean {
  return hasEnded(planting.status) && planting.ended_said_on === day;
}

function withoutSaidEnding(planting: Planting): Planting {
  return Object.fromEntries(
    Object.entries(planting).filter(([field]) => field !== 'ended_said_on'),
  ) as unknown as Planting;
}

function backSpace(space: GardenSpace, back: BringBack, today: CalendarDay): GardenSpace {
  if (space.id !== back.spaceId) return space;
  return withPlantingsMapped(space, (planting) => {
    if (planting.id !== back.plantingId || !endedOn(planting, today)) return planting;
    return { ...withoutSaidEnding(planting), status: 'active' as const };
  });
}

export function withPlantingBroughtBack(
  wire: WireSeededSeason,
  back: BringBack,
  today: CalendarDay,
): WireSeededSeason {
  return withSpacesMapped(wire, (space) => backSpace(space, back, today));
}

function awaitingAnswer(planting: Planting): boolean {
  return (
    (planting.status === 'failed' || planting.status === 'harvested') &&
    planting.ending_awaits_answer === true
  );
}

function withoutFields(planting: Planting, fields: readonly string[]): Planting {
  return Object.fromEntries(
    Object.entries(planting).filter(([field]) => !fields.includes(field)),
  ) as unknown as Planting;
}

const ENDING_FIELDS = ['ended_on', 'ended_on_seen', 'last_clear_night', 'ending_awaits_answer'];

function answeredSpace(
  space: GardenSpace,
  answered: BringBack,
  answer: (planting: Planting) => Planting,
): GardenSpace {
  if (space.id !== answered.spaceId) return space;
  return withPlantingsMapped(space, (planting) =>
    planting.id === answered.plantingId && awaitingAnswer(planting) ? answer(planting) : planting,
  );
}

export function withEndingResumed(
  wire: WireSeededSeason,
  resumed: BringBack,
  today: CalendarDay,
): WireSeededSeason {
  const answer = (planting: Planting): Planting => ({
    ...withoutFields(planting, ENDING_FIELDS),
    status: 'active',
    kept_growing_on: today,
  });
  return withSpacesMapped(wire, (space) => answeredSpace(space, resumed, answer));
}

export function withEndingConfirmed(
  wire: WireSeededSeason,
  confirmed: BringBack,
): WireSeededSeason {
  const answer = (planting: Planting): Planting =>
    withoutFields(planting, ['ending_awaits_answer']);
  return withSpacesMapped(wire, (space) => answeredSpace(space, confirmed, answer));
}

export function withPlantingEnded(
  wire: WireSeededSeason,
  ended: Ending,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const spaces = mappedOrSame(wire.spaces, (space) => endedSpace(space, ended));
  if (spaces === wire.spaces) return wire;
  return { ...wire, spaces, days: withoutOpenWork(wire.days, ended.plantingId, answered) };
}
