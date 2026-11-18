import type {
  CalendarDay,
  PositiveInt,
  ReadinessMark,
  SensorRainDay,
  SupplyKind,
  TimeInvestment,
} from '@trellis/domain';
import { createContext, useContext, useState } from 'react';

import { seasonFromWire, type Season } from '../model/season';
import {
  withPlanMovedSaid,
  withPlantingCount,
  withSupplyMarked,
  type PlantingRef,
} from '../model/season-changes';
import { reversalsBetween, type Reversal } from '../model/reversals';
import { useAnsweredTaskIds } from './answer-log';
import type { WireSeededSeason } from '../model/wire-season';
import { withGrowth } from './grown';
import type { Observation } from './observed';
import type { Resowing } from './resown';
import type { OneTimeJob } from './once';
import type { PickingAnswers } from './picking';
import type { Removal } from '../model/what-goes';
import type { StageCorrection } from './corrected';
import { withPlantingBroughtBack, type BringBack, type Ending } from './ended';
import type { CheckInChanges } from './checked-in';
import type { ReplanContext } from './replan';
import { withInvestment } from './retimed';
import type { Stocking } from './stocked';
import type { Sown } from './sown';
import type { Shading } from './shaded';
import type { Watering } from './watered';
import type { WorkDone } from './worked';

import {
  rebuiltAround,
  withGardenMoved,
  withBroughtBack,
  withCheckedIn,
  withCorrected,
  withEnded,
  withForecast,
  withObserved,
  withPicked,
  withPlantings,
  withRemoved,
  withResown,
  withOneTimeJobsDone,
  withShaded,
  withSown,
  withSpace,
  withStocked,
  withWatered,
  withWorked,
  type AddedPlantings,
  type AddedSpace,
  type MovedGarden,
  type RefreshedForecast,
  type ReplanningUpdate,
  type SeasonUpdate,
} from './season-folds';
import {
  containerChanges,
  spaceChanges,
  type ContainerChanges,
  type SpaceChanges,
} from './space-changes';
import { useAnswerBefores, type AnswerBeforesHandle } from './use-answer-befores';
import { usePendingRemovals } from './use-pending-removals';
import { useLatest } from './use-latest';
import { useReversals } from './use-reversals';
import { NO_SENSOR_DAYS } from './sensor-days';
import { useSensorDays } from './use-sensor-days';
import { useStoredSeason } from './use-stored-season';

export interface SeasonHandle
  extends SpaceChanges, ContainerChanges, Omit<AnswerBeforesHandle, 'pinAfter'> {
  readonly season: Season | null;
  readonly shown: Season | null;
  readonly reading: boolean;
  readonly storedSensorDays: readonly SensorRainDay[];
  readonly replaceSeason: (season: WireSeededSeason) => void;
  readonly setCount: (planting: PlantingRef, next: (count: number) => PositiveInt) => void;
  readonly addSpace: (added: AddedSpace, today: CalendarDay) => void;
  readonly addPlanting: (added: AddedPlantings, today: CalendarDay) => void;
  readonly sow: (sown: Sown, today: CalendarDay) => void;
  readonly stock: (stockings: readonly Stocking[], today: CalendarDay) => void;
  readonly setSupplyMark: (planting: PlantingRef, supply: SupplyKind, mark: ReadinessMark) => void;
  readonly observe: (observations: readonly Observation[], today: CalendarDay) => void;
  readonly resow: (resowings: readonly Resowing[], today: CalendarDay) => void;
  readonly work: (work: readonly WorkDone[], today: CalendarDay) => void;
  readonly markOneTimeJobsDone: (jobs: readonly OneTimeJob[], today: CalendarDay) => void;
  readonly pick: (answers: readonly PickingAnswers[], today: CalendarDay) => void;
  readonly water: (waterings: readonly Watering[], today: CalendarDay) => void;
  readonly shade: (shadings: readonly Shading[], today: CalendarDay) => void;
  readonly grow: (today: CalendarDay, awaySince: CalendarDay | null) => void;
  readonly grownOn: CalendarDay | null;
  readonly refreshForecast: (refreshed: RefreshedForecast, today: CalendarDay) => void;
  readonly receiveSensorDays: (
    days: readonly SensorRainDay[],
    today: CalendarDay,
    awaySince: CalendarDay | null,
  ) => void;
  readonly remove: (removal: Removal, today: CalendarDay) => void;
  readonly holdRemoval: (removal: Removal, today: CalendarDay) => void;
  readonly releaseRemoval: (removal: Removal) => void;
  readonly end: (ending: Ending, today: CalendarDay) => void;
  readonly bringBack: (back: BringBack, today: CalendarDay) => void;
  readonly correctStage: (correction: StageCorrection, today: CalendarDay) => void;
  readonly reversals: readonly Reversal[];
  readonly markReversalsSent: (sent: readonly Reversal[]) => void;
  readonly checkIn: (changes: CheckInChanges, today: CalendarDay) => void;
  readonly sayPlanMoved: (today: CalendarDay) => void;
  readonly moveGarden: (moved: MovedGarden) => void;
  readonly adoptClimate: (
    adopted: Pick<MovedGarden, 'climate' | 'climateWarning'>,
    today: CalendarDay,
  ) => void;
  readonly setTimeInvestment: (investment: TimeInvestment, today: CalendarDay) => void;
  readonly saveFailed: boolean;
}

const SeasonContext = createContext<SeasonHandle | null>(null);

type ReplanningFold<Change> = (
  current: WireSeededSeason,
  change: Change,
  context: ReplanContext,
) => WireSeededSeason | null;

export function SeasonProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const { wire, setWire, reading, replaceSeason, saveFailed } = useStoredSeason();
  const answeredTaskIds = useAnsweredTaskIds();
  const answered = useLatest(answeredTaskIds);
  const latest = useLatest(wire);
  const { reversals, owe, markReversalsSent } = useReversals();

  const update: SeasonUpdate = (fold) => {
    setWire((current) => (current === null ? current : fold(current)));
  };
  const replanContext = (today: CalendarDay, days: readonly SensorRainDay[]): ReplanContext => ({
    today,
    answered: answered.current,
    sensorDays: days,
  });
  const { storedSensorDays, sensorDays, forgetSensorDays, receiveSensorDays } = useSensorDays(
    update,
    replanContext,
  );
  const { shownWire, holdRemoval, releaseRemoval } = usePendingRemovals(
    wire,
    answeredTaskIds,
    storedSensorDays,
  );
  const { pinAfter, ...answerBefores } = useAnswerBefores({
    latest,
    answered,
    sensorDays,
    update,
    owe,
  });

  const replanning =
    <Change,>(fold: ReplanningFold<Change>) =>
    (change: Change, today: CalendarDay): void => {
      update((current) => fold(current, change, replanContext(today, sensorDays.current)));
    };

  const updateAndReplan: ReplanningUpdate = (today, change) => {
    update((current) =>
      rebuiltAround(current, change(current), replanContext(today, sensorDays.current)),
    );
  };

  const setCount = (planting: PlantingRef, next: (count: number) => PositiveInt): void => {
    update((current) => withPlantingCount(current, planting, next));
  };

  const bringBack = (back: BringBack, today: CalendarDay): void => {
    const current = latest.current;
    if (current !== null) {
      owe(reversalsBetween(current.spaces, withPlantingBroughtBack(current, back, today).spaces));
    }
    replanning(withBroughtBack)(back, today);
  };

  const correctStage = (correction: StageCorrection, today: CalendarDay): void => {
    pinAfter([correction.plantingId]);
    replanning(withCorrected)(correction, today);
  };

  const checkIn = (changes: CheckInChanges, today: CalendarDay): void => {
    pinAfter(changes.corrections.map((correction) => correction.plantingId));
    replanning(withCheckedIn)(changes, today);
  };

  const setSupplyMark = (planting: PlantingRef, supply: SupplyKind, mark: ReadinessMark): void => {
    pinAfter([planting.plantingId]);
    update((current) => withSupplyMarked(current, planting, supply, mark));
  };

  const [grownOn, setGrownOn] = useState<CalendarDay | null>(null);
  const grow = (today: CalendarDay, awaySince: CalendarDay | null): void => {
    update((current) => withGrowth(current, today, awaySince));
    setGrownOn(today);
  };

  const sayPlanMoved = (today: CalendarDay): void => {
    update((current) => withPlanMovedSaid(current, today));
  };

  const moveGarden = (moved: MovedGarden): void => {
    forgetSensorDays(moved.today);
    update((current) =>
      withGardenMoved(current, moved, replanContext(moved.today, NO_SENSOR_DAYS)),
    );
  };

  const adoptClimate = (
    adopted: Pick<MovedGarden, 'climate' | 'climateWarning'>,
    today: CalendarDay,
  ): void => {
    updateAndReplan(today, (current) => ({ ...current, ...adopted }));
  };

  const setTimeInvestment = (investment: TimeInvestment, today: CalendarDay): void => {
    updateAndReplan(today, (current) => withInvestment(current, investment));
  };

  const season = wire === null ? null : seasonFromWire(wire);
  const shown = shownWire === null || shownWire === wire ? season : seasonFromWire(shownWire);

  return (
    <SeasonContext.Provider
      value={{
        season,
        shown,
        reading,
        storedSensorDays,
        replaceSeason,
        ...spaceChanges(update, updateAndReplan),
        ...containerChanges(update, updateAndReplan),
        setCount,
        addSpace: replanning(withSpace),
        addPlanting: replanning(withPlantings),
        sow: replanning(withSown),
        stock: replanning(withStocked),
        setSupplyMark,
        observe: replanning(withObserved),
        resow: replanning(withResown),
        work: replanning(withWorked),
        markOneTimeJobsDone: replanning(withOneTimeJobsDone),
        pick: replanning(withPicked),
        water: replanning(withWatered),
        shade: replanning(withShaded),
        remove: replanning(withRemoved),
        holdRemoval,
        releaseRemoval,
        end: replanning(withEnded),
        bringBack,
        correctStage,
        ...answerBefores,
        reversals,
        markReversalsSent,
        checkIn,
        grow,
        grownOn,
        refreshForecast: replanning(withForecast),
        receiveSensorDays,
        sayPlanMoved,
        moveGarden,
        adoptClimate,
        setTimeInvestment,
        saveFailed,
      }}
    >
      {children}
    </SeasonContext.Provider>
  );
}
export function useSeason(): Season {
  const handle = useContext(SeasonContext);
  if (handle === null) throw new Error('useSeason outside SeasonProvider.');
  if (handle.shown === null) throw new Error('useSeason before there is a season.');
  return handle.shown;
}

export function useSeasonStoreIfAny(): SeasonHandle | null {
  return useContext(SeasonContext);
}

export function useSeasonStore(): SeasonHandle {
  const handle = useContext(SeasonContext);
  if (handle === null) throw new Error('useSeasonStore outside SeasonProvider.');
  return handle;
}
