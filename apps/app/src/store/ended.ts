import {
  hasEnded,
  type CalendarDay,
  type GardenSpace,
  type Planting,
  type PlantingStatus,
} from '@trellis/domain';

import type { WireSeededDay, WireSeededSeason } from '../model/wire-season';
import type { PlantEnding } from '../model/what-goes';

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
  const plantings = space.plantings.map((planting) =>
    planting.id === ended.plantingId && STILL_GOING.has(planting.status)
      ? { ...planting, status: STATUS_OF_ENDING[ended.ending], ended_said_on: ended.on }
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
  const plantings = space.plantings.map((planting) => {
    if (planting.id !== back.plantingId || !endedOn(planting, today)) return planting;
    return { ...withoutSaidEnding(planting), status: 'active' as const };
  });
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

export function withPlantingBroughtBack(
  wire: WireSeededSeason,
  back: BringBack,
  today: CalendarDay,
): WireSeededSeason {
  const spaces = wire.spaces.map((space) => backSpace(space, back, today));
  return spaces.every((space, at) => space === wire.spaces[at]) ? wire : { ...wire, spaces };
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

const ENDING_FIELDS = ['ended_on', 'last_clear_night', 'ending_awaits_answer'];

function answeredSpace(
  space: GardenSpace,
  answered: BringBack,
  answer: (planting: Planting) => Planting,
): GardenSpace {
  if (space.id !== answered.spaceId) return space;
  const plantings = space.plantings.map((planting) =>
    planting.id === answered.plantingId && awaitingAnswer(planting) ? answer(planting) : planting,
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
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
    ...(planting.ended_on === undefined
      ? {}
      : { frost_nights_kept: [...(planting.frost_nights_kept ?? []), planting.ended_on].sort() }),
  });
  const spaces = wire.spaces.map((space) => answeredSpace(space, resumed, answer));
  return spaces.every((space, at) => space === wire.spaces[at]) ? wire : { ...wire, spaces };
}

export function withEndingConfirmed(
  wire: WireSeededSeason,
  confirmed: BringBack,
): WireSeededSeason {
  const answer = (planting: Planting): Planting =>
    withoutFields(planting, ['ending_awaits_answer']);
  const spaces = wire.spaces.map((space) => answeredSpace(space, confirmed, answer));
  return spaces.every((space, at) => space === wire.spaces[at]) ? wire : { ...wire, spaces };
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
