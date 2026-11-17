import type {
  CalendarDay,
  ContainerForm,
  PositiveInt,
  ReadinessMark,
  SensorRainDay,
  ShadeLevel,
  SpacePurpose,
  SupplyKind,
  TimeInvestment,
} from '@trellis/domain';
import { createContext, useContext, useState } from 'react';

import {
  seasonFromWire,
  withContainerAdded,
  withContainerFilled,
  withContainerLabel,
  withContainerQuantity,
  withWireContainerResting,
  withContainerSize,
  withContainerType,
  withFitting,
  withPlanMovedSaid,
  withPlantingCount,
  withPlantingMovedToSpace,
  withWireRestedWhileAway,
  withRestOffered,
  withSpaceName,
  withSpaceResting,
  withSpaceSun,
  withSpacePurpose,
  withStillTending,
  withSupplyMarked,
  type ContainerSize,
  type GardenFitting,
  type Season,
} from '../model/season';
import { ANSWER_BEFORE_KEY } from '../device/device-keys';
import { reversalsBetween, type Reversal } from '../model/reversals';
import { countsAsAnswered } from '../model/answer-log';
import type { Answer } from '../model/job-answer';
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
import {
  answerBefore,
  answersBeforeFrom,
  answersBeforeOn,
  withAfterPinned,
  withAnswerTakenBack,
  NOTHING_BEFORE,
} from './taken-back';
import { withInvestment } from './retimed';
import type { Stocking } from './stocked';
import type { Sown } from './sown';
import type { Shading } from './shaded';
import type { Watering } from './watered';
import type { WorkDone } from './worked';

import {
  beforesKept,
  rebuiltAround,
  withAnswered,
  withGardenMoved,
  withBroughtBack,
  withCheckedIn,
  withCorrected,
  withEnded,
  withForecast,
  withObserved,
  withoutAnswered,
  withPicked,
  withPlantings,
  withRemoved,
  withResown,
  withOneTimeJobsDone,
  withShaded,
  withSown,
  withSpace,
  withStocked,
  withTakenBack,
  withWatered,
  withWorked,
  type AddedContainer,
  type AddedPlantings,
  type AddedSpace,
  type MovedGarden,
  type RefreshedForecast,
} from './season-folds';
import { usePendingRemovals } from './use-pending-removals';
import { useLatest } from './use-latest';
import { useReversals } from './use-reversals';
import { NO_SENSOR_DAYS } from './sensor-days';
import { useSensorDays } from './use-sensor-days';
import { useStoredSeason } from './use-stored-season';
import { useStoredOnPhone } from '../device/use-stored-on-phone';

export interface SeasonHandle {
  readonly season: Season | null;
  readonly shown: Season | null;
  readonly reading: boolean;
  readonly storedSensorDays: readonly SensorRainDay[];
  readonly replaceSeason: (season: WireSeededSeason) => void;
  readonly setSpaceName: (spaceId: string, name: string) => void;
  readonly setContainerLabel: (spaceId: string, containerId: string, label: string) => void;
  readonly setCount: (
    spaceId: string,
    plantingId: string,
    next: (count: number) => PositiveInt,
  ) => void;
  readonly addSpace: (added: AddedSpace, today: CalendarDay) => void;
  readonly addPlanting: (added: AddedPlantings, today: CalendarDay) => void;
  readonly sow: (sown: Sown, today: CalendarDay) => void;
  readonly stock: (stockings: readonly Stocking[], today: CalendarDay) => void;
  readonly setSupplyMark: (
    spaceId: string,
    plantingId: string,
    supply: SupplyKind,
    mark: ReadinessMark,
  ) => void;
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
  readonly keepBefore: (taskIds: readonly string[], answeredOn: CalendarDay) => void;
  readonly changeable: (today: CalendarDay) => ReadonlySet<string>;
  readonly takeBack: (taskId: string, answer: Answer, today: CalendarDay) => void;
  readonly reversals: readonly Reversal[];
  readonly markReversalsSent: (sent: readonly Reversal[]) => void;
  readonly checkIn: (changes: CheckInChanges, today: CalendarDay) => void;
  readonly rest: (spaceId: string, since: CalendarDay | null, today: CalendarDay) => void;
  readonly restContainer: (
    spaceId: string,
    containerId: string,
    since: CalendarDay | null,
    today: CalendarDay,
  ) => void;
  readonly restWhileAway: (spaceIds: readonly string[], today: CalendarDay) => void;
  readonly sayRestOffered: (spaceId: string, today: CalendarDay) => void;
  readonly sayStillTending: (spaceId: string, today: CalendarDay) => void;
  readonly setSun: (spaceId: string, hours: number | undefined, shade: ShadeLevel) => void;
  readonly setPurpose: (spaceId: string, purpose: SpacePurpose) => void;
  readonly setFitting: (spaceId: string, fitted: GardenFitting, today: CalendarDay) => void;
  readonly setContainerSize: (
    spaceId: string,
    containerId: string,
    size: ContainerSize,
    today: CalendarDay,
  ) => void;
  readonly setContainerCount: (
    spaceId: string,
    containerId: string,
    quantity: PositiveInt,
    today: CalendarDay,
  ) => void;
  readonly setContainerFilled: (
    spaceId: string,
    containerId: string,
    filled: boolean,
    today: CalendarDay,
  ) => void;
  readonly setContainerType: (
    spaceId: string,
    containerId: string,
    type: ContainerForm,
    today: CalendarDay,
  ) => void;
  readonly addContainer: (added: AddedContainer) => void;
  readonly movePlanting: (
    spaceId: string,
    plantingId: string,
    destination: { readonly spaceId: string; readonly containerId: string },
    today: CalendarDay,
  ) => void;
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

type ContainerChange<T> = (
  wire: WireSeededSeason,
  spaceId: string,
  containerId: string,
  value: T,
) => WireSeededSeason;

export function SeasonProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const { wire, setWire, reading, replaceSeason, saveFailed } = useStoredSeason();
  const answeredTaskIds = useAnsweredTaskIds();
  const answered = useLatest(answeredTaskIds);
  const latest = useLatest(wire);
  const [befores, changeBefores] = useStoredOnPhone(
    ANSWER_BEFORE_KEY,
    answersBeforeFrom,
    NOTHING_BEFORE,
    beforesKept,
  );
  const { reversals, owe, markReversalsSent } = useReversals();

  const update = (fold: (current: WireSeededSeason) => WireSeededSeason | null): void => {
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

  const replanning =
    <Change,>(fold: ReplanningFold<Change>) =>
    (change: Change, today: CalendarDay): void => {
      update((current) => fold(current, change, replanContext(today, sensorDays.current)));
    };

  const updateAndReplan = (
    today: CalendarDay,
    change: (current: WireSeededSeason) => WireSeededSeason,
  ): void => {
    update((current) =>
      rebuiltAround(current, change(current), replanContext(today, sensorDays.current)),
    );
  };

  const setSpaceName = (spaceId: string, name: string): void => {
    update((current) => withSpaceName(current, spaceId, name));
  };

  const setContainerLabel = (spaceId: string, containerId: string, label: string): void => {
    update((current) => withContainerLabel(current, spaceId, containerId, label));
  };

  const setCount = (
    spaceId: string,
    plantingId: string,
    next: (count: number) => PositiveInt,
  ): void => {
    update((current) => withPlantingCount(current, spaceId, plantingId, next));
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

  const keepBefore = (taskIds: readonly string[], answeredOn: CalendarDay): void => {
    const current = latest.current;
    if (current === null) return;
    const kept = taskIds.flatMap((taskId) => {
      const before = answerBefore(current, taskId, answeredOn);
      return before === null ? [] : [[taskId, before] as const];
    });
    if (kept.length === 0) return;
    changeBefores((stored) =>
      answersBeforeOn({ ...stored, ...Object.fromEntries(kept) }, answeredOn),
    );
  };

  const pinAfter = (plantingIds: readonly string[]): void => {
    const current = latest.current;
    if (current === null || plantingIds.length === 0) return;
    changeBefores((stored) => {
      const pinned = Object.entries(stored).map(
        ([taskId, before]) => [taskId, withAfterPinned(before, current, plantingIds)] as const,
      );
      return pinned.every(([taskId, before]) => stored[taskId] === before)
        ? stored
        : Object.fromEntries(pinned);
    });
  };

  const changeable = (today: CalendarDay): ReadonlySet<string> =>
    new Set(Object.keys(answersBeforeOn(befores, today)));

  const takeBack = (taskId: string, answer: Answer, today: CalendarDay): void => {
    const before = answersBeforeOn(befores, today)[taskId];
    if (before === undefined) return;
    changeBefores((stored) =>
      Object.fromEntries(Object.entries(stored).filter(([id]) => id !== taskId)),
    );
    const current = latest.current;
    if (current !== null) {
      owe(reversalsBetween(current.spaces, withAnswerTakenBack(current, before).spaces));
    }
    const answeredAfter = countsAsAnswered(answer)
      ? withAnswered(answered.current, taskId)
      : withoutAnswered(answered.current, taskId);
    update((current) =>
      withTakenBack(current, before, {
        today,
        answered: answeredAfter,
        sensorDays: sensorDays.current,
      }),
    );
  };

  const checkIn = (changes: CheckInChanges, today: CalendarDay): void => {
    pinAfter(changes.corrections.map((correction) => correction.plantingId));
    replanning(withCheckedIn)(changes, today);
  };

  const rest = (spaceId: string, since: CalendarDay | null, today: CalendarDay): void => {
    updateAndReplan(today, (current) => withSpaceResting(current, spaceId, since));
  };

  const restContainer = (
    spaceId: string,
    containerId: string,
    since: CalendarDay | null,
    today: CalendarDay,
  ): void => {
    updateAndReplan(today, (current) =>
      withWireContainerResting(current, spaceId, containerId, since),
    );
  };

  const restWhileAway = (spaceIds: readonly string[], today: CalendarDay): void => {
    updateAndReplan(today, (current) => withWireRestedWhileAway(current, spaceIds, today));
  };

  const sayRestOffered = (spaceId: string, today: CalendarDay): void => {
    update((current) => withRestOffered(current, spaceId, today));
  };

  const sayStillTending = (spaceId: string, today: CalendarDay): void => {
    update((current) => withStillTending(current, spaceId, today));
  };

  const setSun = (spaceId: string, hours: number | undefined, shade: ShadeLevel): void => {
    update((current) => withSpaceSun(current, spaceId, hours, shade));
  };

  const setPurpose = (spaceId: string, purpose: SpacePurpose): void => {
    update((current) => withSpacePurpose(current, spaceId, purpose));
  };

  const setFitting = (spaceId: string, fitted: GardenFitting, today: CalendarDay): void => {
    updateAndReplan(today, (current) => withFitting(current, spaceId, fitted));
  };

  const recontain = <T,>(
    change: ContainerChange<T>,
    spaceId: string,
    containerId: string,
    value: T,
    today: CalendarDay,
  ): void => {
    updateAndReplan(today, (current) => change(current, spaceId, containerId, value));
  };

  const setContainerSize: SeasonHandle['setContainerSize'] = (...args) => {
    recontain(withContainerSize, ...args);
  };
  const setContainerCount: SeasonHandle['setContainerCount'] = (...args) => {
    recontain(withContainerQuantity, ...args);
  };
  const setContainerFilled: SeasonHandle['setContainerFilled'] = (...args) => {
    recontain(withContainerFilled, ...args);
  };
  const setContainerType: SeasonHandle['setContainerType'] = (...args) => {
    recontain(withContainerType, ...args);
  };

  const addContainer = (added: AddedContainer): void => {
    updateAndReplan(added.today, (current) =>
      withContainerAdded(current, added.spaceId, added.container, added.growing, added.crops),
    );
  };

  const movePlanting = (
    spaceId: string,
    plantingId: string,
    destination: { readonly spaceId: string; readonly containerId: string },
    today: CalendarDay,
  ): void => {
    updateAndReplan(today, (current) =>
      withPlantingMovedToSpace(
        current,
        spaceId,
        plantingId,
        destination.spaceId,
        destination.containerId,
      ),
    );
  };

  const setSupplyMark = (
    spaceId: string,
    plantingId: string,
    supply: SupplyKind,
    mark: ReadinessMark,
  ): void => {
    pinAfter([plantingId]);
    update((current) => withSupplyMarked(current, spaceId, plantingId, supply, mark));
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
        setSpaceName,
        setContainerLabel,
        rest,
        restContainer,
        restWhileAway,
        sayRestOffered,
        sayStillTending,
        setSun,
        setPurpose,
        setFitting,
        setContainerSize,
        setContainerCount,
        setContainerFilled,
        setContainerType,
        addContainer,
        movePlanting,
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
        keepBefore,
        changeable,
        takeBack,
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
