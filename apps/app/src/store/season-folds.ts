import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  CalendarDay,
  Container,
  Forecast,
  GardenSpace,
  Planting,
  SensorRainDay,
} from '@trellis/domain';

import type { WireSeededSeason } from '../model/wire-season';
import { withBedsPlace, type MovedPlace } from '../model/season';
import type { Reversal } from '../model/reversals';
import { withObservations, type Observation } from './observed';
import { withResowings, type Resowing } from './resown';
import { withOneTimeJobs, type OneTimeJob } from './once';
import { withPickingAnswers, type PickingAnswers } from './picking';
import type { Removal } from '../model/what-goes';
import { withoutRemoved } from './gone';
import { withStageCorrected, type StageCorrection } from './corrected';
import { withPlantingBroughtBack, withPlantingEnded, type BringBack, type Ending } from './ended';
import { withCheckInApplied, withCheckInSpoken, type CheckInChanges } from './checked-in';
import {
  broughtBackSeason,
  correctedSeason,
  endedSeason,
  relocatedSeason,
  reforecastSeason,
  removedSeason,
  repickedSeason,
  replannedSeason,
  resettledSeason,
  resownSeason,
  restagedSeason,
  restockedSeason,
  reshadedSeason,
  rewateredSeason,
  reworkedSeason,
  sownAgainSeason,
  takenBackSeason,
  type ReplanInput,
} from './replan';
import { withAnswerTakenBack, type AnswerBefore, type AnswersBefore } from './taken-back';
import { withStockings, type Stocking } from './stocked';
import { forecastStillReaches, withSowings, type Sown } from './sown';
import { withShadings, type Shading } from './shaded';
import { withWaterings, type Watering } from './watered';
import { withWorkDone, type WorkDone } from './worked';

export interface RefreshedForecast {
  readonly forecast: Forecast;
  readonly today: CalendarDay;
  readonly awaySince: CalendarDay | null;
}

export interface MovedBeds extends MovedPlace {
  readonly today: CalendarDay;
}

export interface AddedPlantings {
  readonly spaceId: string;
  readonly plantings: readonly Planting[];
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly forecast: Forecast;
  readonly today: CalendarDay;
}

export interface AddedContainer {
  readonly spaceId: string;
  readonly container: Container;
  readonly growing: readonly Planting[];
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly today: CalendarDay;
}

export interface AddedSpace {
  readonly space: GardenSpace;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly forecast: Forecast;
  readonly today: CalendarDay;
}

export function withSpace(
  current: WireSeededSeason,
  added: AddedSpace,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  return replannedSeason({
    wire: current,
    spaces: [...current.spaces, added.space],
    crops: new Map([...Object.entries(current.crops), ...added.crops]),
    forecast: added.forecast,
    today: added.today,
    answered,
    sensorDays,
    added: { noun: 'space', count: 1 },
  });
}

export function withPlantings(
  current: WireSeededSeason,
  added: AddedPlantings,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  const spaces = current.spaces.map((space) =>
    space.id === added.spaceId
      ? { ...space, plantings: [...space.plantings, ...added.plantings] }
      : space,
  );
  if (spaces.every((space, at) => space === current.spaces[at])) return current;
  return replannedSeason({
    wire: current,
    spaces,
    crops: new Map([...Object.entries(current.crops), ...added.crops]),
    forecast: added.forecast,
    today: added.today,
    answered,
    sensorDays,
    added: { noun: 'plant', count: added.plantings.length },
  });
}

export function withSown(
  current: WireSeededSeason,
  sown: Sown,
  today: CalendarDay,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  const planted = withSowings(current, sown);
  if (planted === current || !forecastStillReaches(planted, today)) return planted;
  return resownSeason({
    wire: planted,
    spaces: planted.spaces,
    crops: new Map(Object.entries(planted.crops)),
    forecast: planted.forecast,
    today,
    answered,
    sensorDays,
  });
}

export function withStocked(
  current: WireSeededSeason,
  stockings: readonly Stocking[],
  today: CalendarDay,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  const stocked = withStockings(current, stockings);
  if (stocked === current || !forecastStillReaches(stocked, today)) return stocked;
  return restockedSeason({
    wire: stocked,
    spaces: stocked.spaces,
    crops: new Map(Object.entries(stocked.crops)),
    forecast: stocked.forecast,
    today,
    answered,
    sensorDays,
  });
}

export function withObserved(
  current: WireSeededSeason,
  observations: readonly Observation[],
  today: CalendarDay,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  const moved = withObservations(current, observations);
  if (moved === current || !forecastStillReaches(moved, today)) return moved;
  return restagedSeason({
    wire: moved,
    spaces: moved.spaces,
    crops: new Map(Object.entries(moved.crops)),
    forecast: moved.forecast,
    today,
    answered,
    sensorDays,
  });
}

export function withResown(
  current: WireSeededSeason,
  resowings: readonly Resowing[],
  today: CalendarDay,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  const moved = withResowings(current, resowings);
  if (moved === current || !forecastStillReaches(moved, today)) return moved;
  return sownAgainSeason({
    wire: moved,
    spaces: moved.spaces,
    crops: new Map(Object.entries(moved.crops)),
    forecast: moved.forecast,
    today,
    answered,
    sensorDays,
  });
}

export function withWorked(
  current: WireSeededSeason,
  done: readonly WorkDone[],
  today: CalendarDay,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  const moved = withWorkDone(current, done);
  if (moved === current || !forecastStillReaches(moved, today)) return moved;
  return reworkedSeason({
    wire: moved,
    spaces: moved.spaces,
    crops: new Map(Object.entries(moved.crops)),
    forecast: moved.forecast,
    today,
    answered,
    sensorDays,
  });
}

export function withSettled(
  current: WireSeededSeason,
  jobs: readonly OneTimeJob[],
  today: CalendarDay,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  const settled = withOneTimeJobs(current, jobs);
  if (settled === current || !forecastStillReaches(settled, today)) return settled;
  return resettledSeason({
    wire: settled,
    spaces: settled.spaces,
    crops: new Map(Object.entries(settled.crops)),
    forecast: settled.forecast,
    today,
    answered,
    sensorDays,
  });
}

export function withPicked(
  current: WireSeededSeason,
  answers: readonly PickingAnswers[],
  today: CalendarDay,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  const picked = withPickingAnswers(current, answers);
  if (picked === current || !forecastStillReaches(picked, today)) return picked;
  return repickedSeason({
    wire: picked,
    spaces: picked.spaces,
    crops: new Map(Object.entries(picked.crops)),
    forecast: picked.forecast,
    today,
    answered,
    sensorDays,
  });
}

export function withWatered(
  current: WireSeededSeason,
  waterings: readonly Watering[],
  today: CalendarDay,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  const watered = withWaterings(current, waterings);
  if (watered === current || !forecastStillReaches(watered, today)) return watered;
  return rewateredSeason({
    wire: watered,
    spaces: watered.spaces,
    crops: new Map(Object.entries(watered.crops)),
    forecast: watered.forecast,
    today,
    answered,
    sensorDays,
  });
}

export function withShaded(
  current: WireSeededSeason,
  shadings: readonly Shading[],
  today: CalendarDay,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  const shaded = withShadings(current, shadings);
  if (shaded === current || !forecastStillReaches(shaded, today)) return shaded;
  return reshadedSeason({
    wire: shaded,
    spaces: shaded.spaces,
    crops: new Map(Object.entries(shaded.crops)),
    forecast: shaded.forecast,
    today,
    answered,
    sensorDays,
  });
}

export function withBedsMoved(
  current: WireSeededSeason,
  moved: MovedBeds,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  const relocated = withBedsPlace(current, moved);
  return relocatedSeason({
    wire: relocated,
    spaces: relocated.spaces,
    crops: new Map(Object.entries(relocated.crops)),
    forecast: moved.forecast,
    today: moved.today,
    answered,
    sensorDays,
  });
}

export function withForecast(
  current: WireSeededSeason,
  refreshed: RefreshedForecast,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  return reforecastSeason({
    wire: current,
    spaces: current.spaces,
    crops: new Map(Object.entries(current.crops)),
    forecast: refreshed.forecast,
    today: refreshed.today,
    awaySince: refreshed.awaySince,
    answered,
    sensorDays,
  });
}

export function withSensorDaysPlanned(
  current: WireSeededSeason,
  today: CalendarDay,
  awaySince: CalendarDay | null,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  return reforecastSeason({
    wire: current,
    spaces: current.spaces,
    crops: new Map(Object.entries(current.crops)),
    forecast: current.forecast,
    today,
    awaySince,
    answered,
    sensorDays,
  });
}

export function withRemoved(
  current: WireSeededSeason,
  removal: Removal,
  today: CalendarDay,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason | null {
  const left = withoutRemoved(current, removal);
  if (left.spaces.length === 0) return null;
  if (left === current || !forecastStillReaches(left, today)) return left;
  return removedSeason({
    wire: left,
    spaces: left.spaces,
    crops: new Map(Object.entries(left.crops)),
    forecast: left.forecast,
    today,
    answered,
    sensorDays,
  });
}

export interface HeldRemoval {
  readonly removal: Removal;
  readonly today: CalendarDay;
}

export function withHeldRemovals(
  wire: WireSeededSeason | null,
  held: readonly HeldRemoval[],
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason | null {
  return held.reduce<WireSeededSeason | null>((shown, { removal, today }) => {
    if (shown === null) return shown;
    if (removal.kind === 'planting' && removal.ending !== undefined) {
      const { spaceId, plantingId, ending } = removal;
      return withEnded(
        shown,
        { spaceId, plantingId, ending, on: today },
        today,
        answered,
        sensorDays,
      );
    }
    return withRemoved(shown, removal, today, answered, sensorDays) ?? shown;
  }, wire);
}

export function withEnded(
  current: WireSeededSeason,
  ending: Ending,
  today: CalendarDay,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  const ended = withPlantingEnded(current, ending, answered);
  if (ended === current || !forecastStillReaches(ended, today)) return ended;
  return endedSeason({
    wire: ended,
    spaces: ended.spaces,
    crops: new Map(Object.entries(ended.crops)),
    forecast: ended.forecast,
    today,
    answered,
    sensorDays,
  });
}

export function withBroughtBack(
  current: WireSeededSeason,
  back: BringBack,
  today: CalendarDay,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  return rebuiltAround(
    current,
    withPlantingBroughtBack(current, back, today),
    today,
    broughtBackSeason,
    answered,
    sensorDays,
  );
}

export function withCorrected(
  current: WireSeededSeason,
  correction: StageCorrection,
  today: CalendarDay,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  const corrected = withStageCorrected(current, correction, answered);
  if (corrected === current || !forecastStillReaches(corrected, today)) return corrected;
  return correctedSeason({
    wire: corrected,
    spaces: corrected.spaces,
    crops: new Map(Object.entries(corrected.crops)),
    forecast: corrected.forecast,
    today,
    answered,
    sensorDays,
  });
}

export function withTakenBack(
  current: WireSeededSeason,
  before: AnswerBefore,
  today: CalendarDay,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  const restored = withAnswerTakenBack(current, before);
  if (!forecastStillReaches(restored, today)) return restored;
  return takenBackSeason({
    wire: restored,
    spaces: restored.spaces,
    crops: new Map(Object.entries(restored.crops)),
    forecast: restored.forecast,
    today,
    answered,
    sensorDays,
  });
}

export function answeredWith(
  answered: ReadonlySet<string>,
  taskId: string,
  settles: boolean,
): ReadonlySet<string> {
  const next = new Set(answered);
  if (settles) next.add(taskId);
  else next.delete(taskId);
  return next;
}

export function beforesKept(read: AnswersBefore, held: AnswersBefore): AnswersBefore {
  return { ...read, ...held };
}

export function reversalsKept(
  read: readonly Reversal[],
  held: readonly Reversal[],
): readonly Reversal[] {
  return [...read, ...held];
}

export function withCheckedIn(
  current: WireSeededSeason,
  changes: CheckInChanges,
  today: CalendarDay,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  const checked = withCheckInApplied(current, changes, answered, today);
  return withCheckInSpoken(
    replannedAfterCheckIn(current, checked, today, answered, sensorDays),
    changes,
    today,
  );
}

function replannedAfterCheckIn(
  current: WireSeededSeason,
  checked: WireSeededSeason,
  today: CalendarDay,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  if (checked === current || !forecastStillReaches(checked, today)) return checked;
  return correctedSeason({
    wire: checked,
    spaces: checked.spaces,
    crops: new Map(Object.entries(checked.crops)),
    forecast: checked.forecast,
    today,
    answered,
    sensorDays,
  });
}

export function rebuiltAround(
  current: WireSeededSeason,
  changed: WireSeededSeason,
  today: CalendarDay,
  rebuild: (input: ReplanInput) => WireSeededSeason,
  answered: ReadonlySet<string>,
  sensorDays: readonly SensorRainDay[],
): WireSeededSeason {
  if (changed === current || !forecastStillReaches(changed, today)) return changed;
  return rebuild({
    wire: changed,
    spaces: changed.spaces,
    crops: new Map(Object.entries(changed.crops)),
    forecast: changed.forecast,
    today,
    answered,
    sensorDays,
  });
}
