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
import { quietlyRebuilt } from './replan';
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
  answeredWith,
  beforesKept,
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
  readonly addSpace: (added: AddedSpace) => void;
  readonly addPlanting: (added: AddedPlantings) => void;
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
  readonly refreshForecast: (refreshed: RefreshedForecast) => void;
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
  const {
    storedSensorDays,
    sensorDays: rain,
    forgetSensorDays,
    receiveSensorDays,
  } = useSensorDays(update, answered);
  const { shownWire, holdRemoval, releaseRemoval } = usePendingRemovals(
    wire,
    answeredTaskIds,
    storedSensorDays,
  );

  const updateAndReplan = (
    today: CalendarDay,
    rebuild: Parameters<typeof rebuiltAround>[3],
    change: (current: WireSeededSeason) => WireSeededSeason,
  ): void => {
    update((current) =>
      rebuiltAround(current, change(current), today, rebuild, answered.current, rain.current),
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

  const addSpace = (added: AddedSpace): void => {
    update((current) => withSpace(current, added, answered.current, rain.current));
  };

  const addPlanting = (added: AddedPlantings): void => {
    update((current) => withPlantings(current, added, answered.current, rain.current));
  };

  const sow = (sown: Sown, today: CalendarDay): void => {
    update((current) => withSown(current, sown, today, answered.current, rain.current));
  };

  const stock = (stockings: readonly Stocking[], today: CalendarDay): void => {
    update((current) => withStocked(current, stockings, today, answered.current, rain.current));
  };

  const remove = (removal: Removal, today: CalendarDay): void => {
    update((current) => withRemoved(current, removal, today, answered.current, rain.current));
  };

  const end = (ending: Ending, today: CalendarDay): void => {
    update((current) => withEnded(current, ending, today, answered.current, rain.current));
  };

  const bringBack = (back: BringBack, today: CalendarDay): void => {
    const current = latest.current;
    if (current !== null) {
      owe(reversalsBetween(current.spaces, withPlantingBroughtBack(current, back, today).spaces));
    }
    update((now) => withBroughtBack(now, back, today, answered.current, rain.current));
  };

  const correctStage = (correction: StageCorrection, today: CalendarDay): void => {
    pinAfter([correction.plantingId]);
    update((current) => withCorrected(current, correction, today, answered.current, rain.current));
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
    const answeredAfter = answeredWith(answered.current, taskId, countsAsAnswered(answer));
    update((current) => withTakenBack(current, before, today, answeredAfter, rain.current));
  };

  const checkIn = (changes: CheckInChanges, today: CalendarDay): void => {
    pinAfter(changes.corrections.map((correction) => correction.plantingId));
    update((current) => withCheckedIn(current, changes, today, answered.current, rain.current));
  };

  const rest = (spaceId: string, since: CalendarDay | null, today: CalendarDay): void => {
    updateAndReplan(today, quietlyRebuilt, (current) => withSpaceResting(current, spaceId, since));
  };

  const restContainer = (
    spaceId: string,
    containerId: string,
    since: CalendarDay | null,
    today: CalendarDay,
  ): void => {
    updateAndReplan(today, quietlyRebuilt, (current) =>
      withWireContainerResting(current, spaceId, containerId, since),
    );
  };

  const restWhileAway = (spaceIds: readonly string[], today: CalendarDay): void => {
    setWire((current) => {
      if (current === null) return current;
      const rested = withWireRestedWhileAway(current, spaceIds, today);
      return rested === current
        ? current
        : rebuiltAround(current, rested, today, quietlyRebuilt, answered.current, rain.current);
    });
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
    updateAndReplan(today, quietlyRebuilt, (current) => withFitting(current, spaceId, fitted));
  };

  const recontain = <T,>(
    change: ContainerChange<T>,
    spaceId: string,
    containerId: string,
    value: T,
    today: CalendarDay,
  ): void => {
    updateAndReplan(today, quietlyRebuilt, (current) =>
      change(current, spaceId, containerId, value),
    );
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
    updateAndReplan(added.today, quietlyRebuilt, (current) =>
      withContainerAdded(current, added.spaceId, added.container, added.growing, added.crops),
    );
  };

  const movePlanting = (
    spaceId: string,
    plantingId: string,
    destination: { readonly spaceId: string; readonly containerId: string },
    today: CalendarDay,
  ): void => {
    updateAndReplan(today, quietlyRebuilt, (current) =>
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

  const observe = (observations: readonly Observation[], today: CalendarDay): void => {
    update((current) => withObserved(current, observations, today, answered.current, rain.current));
  };

  const resow = (resowings: readonly Resowing[], today: CalendarDay): void => {
    update((current) => withResown(current, resowings, today, answered.current, rain.current));
  };

  const work = (done: readonly WorkDone[], today: CalendarDay): void => {
    update((current) => withWorked(current, done, today, answered.current, rain.current));
  };

  const markOneTimeJobsDone = (jobs: readonly OneTimeJob[], today: CalendarDay): void => {
    update((current) => withOneTimeJobsDone(current, jobs, today, answered.current, rain.current));
  };

  const pick = (answers: readonly PickingAnswers[], today: CalendarDay): void => {
    update((current) => withPicked(current, answers, today, answered.current, rain.current));
  };

  const water = (waterings: readonly Watering[], today: CalendarDay): void => {
    update((current) => withWatered(current, waterings, today, answered.current, rain.current));
  };

  const shade = (shadings: readonly Shading[], today: CalendarDay): void => {
    update((current) => withShaded(current, shadings, today, answered.current, rain.current));
  };

  const [grownOn, setGrownOn] = useState<CalendarDay | null>(null);
  const grow = (today: CalendarDay, awaySince: CalendarDay | null): void => {
    update((current) => withGrowth(current, today, awaySince));
    setGrownOn(today);
  };

  const refreshForecast = (refreshed: RefreshedForecast): void => {
    update((current) => withForecast(current, refreshed, answered.current, rain.current));
  };

  const sayPlanMoved = (today: CalendarDay): void => {
    update((current) => withPlanMovedSaid(current, today));
  };

  const moveGarden = (moved: MovedGarden): void => {
    forgetSensorDays(moved.today);
    update((current) => withGardenMoved(current, moved, answered.current, NO_SENSOR_DAYS));
  };

  const adoptClimate = (
    adopted: Pick<MovedGarden, 'climate' | 'climateWarning'>,
    today: CalendarDay,
  ): void => {
    updateAndReplan(today, quietlyRebuilt, (current) => ({ ...current, ...adopted }));
  };

  const setTimeInvestment = (investment: TimeInvestment, today: CalendarDay): void => {
    updateAndReplan(today, quietlyRebuilt, (current) => withInvestment(current, investment));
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
        addSpace,
        addPlanting,
        sow,
        stock,
        setSupplyMark,
        observe,
        resow,
        work,
        markOneTimeJobsDone,
        pick,
        water,
        shade,
        remove,
        holdRemoval,
        releaseRemoval,
        end,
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
        refreshForecast,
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
