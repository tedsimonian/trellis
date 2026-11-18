import type { CropRecord } from '@trellis/crop-schema/pure';
import type { CalendarDay, Container, Forecast, GardenSpace, Planting } from '@trellis/domain';

import type { WireReplanAdded, WireSeededSeason } from '../model/wire-season';
import { withGardenPlace, type MovedPlace } from '../model/season-changes';
import type { Reversal } from '../model/reversals';
import { mappedOrSame } from '../model/unchanged';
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
  forecastCarriesARebuild,
  quietlyRebuilt,
  replannedSeason,
  type ReplanContext,
} from './replan';
import { withAnswerTakenBack, type AnswerBefore, type AnswersBefore } from './taken-back';
import { withStockings, type Stocking } from './stocked';
import { withSowings, type Sown } from './sown';
import { withShadings, type Shading } from './shaded';
import { withWaterings, type Watering } from './watered';
import { withWorkDone, type WorkDone } from './worked';

export interface RefreshedForecast {
  readonly forecast: Forecast;
  readonly awaySince: CalendarDay | null;
}

export interface MovedGarden extends MovedPlace {
  readonly today: CalendarDay;
}

export interface AddedPlantings {
  readonly spaceId: string;
  readonly plantings: readonly Planting[];
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly forecast: Forecast;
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
}

export type SeasonUpdate = (fold: (current: WireSeededSeason) => WireSeededSeason | null) => void;

export type ReplanningUpdate = (
  today: CalendarDay,
  change: (current: WireSeededSeason) => WireSeededSeason,
) => void;

const SPACE_ADDED: WireReplanAdded = { noun: 'space', count: 1 };

const CITY_MOVED: WireReplanAdded = { noun: 'city', count: 1 };

export function withSpace(
  current: WireSeededSeason,
  added: AddedSpace,
  context: ReplanContext,
): WireSeededSeason {
  return replannedSeason({
    ...context,
    wire: current,
    spaces: [...current.spaces, added.space],
    crops: new Map([...Object.entries(current.crops), ...added.crops]),
    forecast: added.forecast,
    added: SPACE_ADDED,
  });
}

export function withPlantings(
  current: WireSeededSeason,
  added: AddedPlantings,
  context: ReplanContext,
): WireSeededSeason {
  const spaces = mappedOrSame(current.spaces, (space) =>
    space.id === added.spaceId
      ? { ...space, plantings: [...space.plantings, ...added.plantings] }
      : space,
  );
  if (spaces === current.spaces) return current;
  return replannedSeason({
    ...context,
    wire: current,
    spaces,
    crops: new Map([...Object.entries(current.crops), ...added.crops]),
    forecast: added.forecast,
    added: { noun: 'plant', count: added.plantings.length },
  });
}

export function withSown(
  current: WireSeededSeason,
  sown: Sown,
  context: ReplanContext,
): WireSeededSeason {
  return rebuiltAround(current, withSowings(current, sown), context);
}

export function withStocked(
  current: WireSeededSeason,
  stockings: readonly Stocking[],
  context: ReplanContext,
): WireSeededSeason {
  return rebuiltAround(current, withStockings(current, stockings), context);
}

export function withObserved(
  current: WireSeededSeason,
  observations: readonly Observation[],
  context: ReplanContext,
): WireSeededSeason {
  return rebuiltAround(current, withObservations(current, observations), context);
}

export function withResown(
  current: WireSeededSeason,
  resowings: readonly Resowing[],
  context: ReplanContext,
): WireSeededSeason {
  return rebuiltAround(current, withResowings(current, resowings), context);
}

export function withWorked(
  current: WireSeededSeason,
  done: readonly WorkDone[],
  context: ReplanContext,
): WireSeededSeason {
  return rebuiltAround(current, withWorkDone(current, done), context);
}

export function withOneTimeJobsDone(
  current: WireSeededSeason,
  jobs: readonly OneTimeJob[],
  context: ReplanContext,
): WireSeededSeason {
  return rebuiltAround(current, withOneTimeJobs(current, jobs), context);
}

export function withPicked(
  current: WireSeededSeason,
  answers: readonly PickingAnswers[],
  context: ReplanContext,
): WireSeededSeason {
  return rebuiltAround(current, withPickingAnswers(current, answers), context);
}

export function withWatered(
  current: WireSeededSeason,
  waterings: readonly Watering[],
  context: ReplanContext,
): WireSeededSeason {
  return rebuiltAround(current, withWaterings(current, waterings), context);
}

export function withShaded(
  current: WireSeededSeason,
  shadings: readonly Shading[],
  context: ReplanContext,
): WireSeededSeason {
  return rebuiltAround(current, withShadings(current, shadings), context);
}

export function withGardenMoved(
  current: WireSeededSeason,
  moved: MovedPlace,
  context: ReplanContext,
): WireSeededSeason {
  const relocated = withGardenPlace(current, moved);
  return replannedSeason({
    ...context,
    wire: relocated,
    spaces: relocated.spaces,
    crops: new Map(Object.entries(relocated.crops)),
    forecast: moved.forecast,
    added: CITY_MOVED,
  });
}

export function withForecast(
  current: WireSeededSeason,
  refreshed: RefreshedForecast,
  context: ReplanContext,
): WireSeededSeason {
  return quietlyRebuilt({
    ...context,
    wire: current,
    spaces: current.spaces,
    crops: new Map(Object.entries(current.crops)),
    forecast: refreshed.forecast,
    awaySince: refreshed.awaySince,
  });
}

export function withSensorDaysPlanned(
  current: WireSeededSeason,
  awaySince: CalendarDay | null,
  context: ReplanContext,
): WireSeededSeason {
  return withForecast(current, { forecast: current.forecast, awaySince }, context);
}

export function withRemoved(
  current: WireSeededSeason,
  removal: Removal,
  context: ReplanContext,
): WireSeededSeason | null {
  const left = withoutRemoved(current, removal);
  return left.spaces.length === 0 ? null : rebuiltAround(current, left, context);
}

export interface PendingRemoval {
  readonly removal: Removal;
  readonly today: CalendarDay;
}

export function withPendingRemovals(
  wire: WireSeededSeason | null,
  pending: readonly PendingRemoval[],
  known: Omit<ReplanContext, 'today'>,
): WireSeededSeason | null {
  return pending.reduce<WireSeededSeason | null>((shown, { removal, today }) => {
    if (shown === null) return shown;
    if (removal.kind === 'planting' && removal.ending !== undefined) {
      const { spaceId, plantingId, ending } = removal;
      return withEnded(shown, { spaceId, plantingId, ending, on: today }, { ...known, today });
    }
    return withRemoved(shown, removal, { ...known, today }) ?? shown;
  }, wire);
}

export function withEnded(
  current: WireSeededSeason,
  ending: Ending,
  context: ReplanContext,
): WireSeededSeason {
  return rebuiltAround(current, withPlantingEnded(current, ending, context.answered), context);
}

export function withBroughtBack(
  current: WireSeededSeason,
  back: BringBack,
  context: ReplanContext,
): WireSeededSeason {
  return rebuiltAround(current, withPlantingBroughtBack(current, back, context.today), context);
}

export function withCorrected(
  current: WireSeededSeason,
  correction: StageCorrection,
  context: ReplanContext,
): WireSeededSeason {
  return rebuiltAround(current, withStageCorrected(current, correction, context.answered), context);
}

/**
 * Replans even when no planting changed, because taking an answer back can change only the
 * answered set, and the replay reads that set.
 */
export function withTakenBack(
  current: WireSeededSeason,
  before: AnswerBefore,
  context: ReplanContext,
): WireSeededSeason {
  return rebuiltOnStoredForecast(withAnswerTakenBack(current, before), context);
}

export function withAnswered(answered: ReadonlySet<string>, taskId: string): ReadonlySet<string> {
  return new Set(answered).add(taskId);
}

export function withoutAnswered(
  answered: ReadonlySet<string>,
  taskId: string,
): ReadonlySet<string> {
  const left = new Set(answered);
  left.delete(taskId);
  return left;
}

export function beforesKept(read: AnswersBefore, current: AnswersBefore): AnswersBefore {
  return { ...read, ...current };
}

export function reversalsKept(
  read: readonly Reversal[],
  current: readonly Reversal[],
): readonly Reversal[] {
  return [...read, ...current];
}

export function withCheckedIn(
  current: WireSeededSeason,
  changes: CheckInChanges,
  context: ReplanContext,
): WireSeededSeason {
  const checked = withCheckInApplied(current, changes, context.answered, context.today);
  return withCheckInSpoken(rebuiltAround(current, checked, context), changes, context.today);
}

export function rebuiltAround(
  current: WireSeededSeason,
  applied: WireSeededSeason,
  context: ReplanContext,
): WireSeededSeason {
  return applied === current ? applied : rebuiltOnStoredForecast(applied, context);
}

function rebuiltOnStoredForecast(wire: WireSeededSeason, context: ReplanContext): WireSeededSeason {
  if (!forecastCarriesARebuild(wire.forecast, context.today)) return wire;
  return quietlyRebuilt({
    ...context,
    wire,
    spaces: wire.spaces,
    crops: new Map(Object.entries(wire.crops)),
    forecast: wire.forecast,
  });
}
