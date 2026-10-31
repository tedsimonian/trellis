import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  type CalendarDay,
  type Container,
  type Forecast,
  type GardenSpace,
  type Planting,
  type PositiveInt,
  type ReadinessMark,
  type ShadeLevel,
  type SpacePurpose,
  type SupplyKind,
  type TimeInvestment,
} from '@trellis/domain';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';

import {
  seasonFromWire,
  storedSeasonFrom,
  withContainerAdded,
  withContainerFilled,
  withContainerLabel,
  withContainerQuantity,
  withContainerResting,
  withBedsPlace,
  withContainerSize,
  withFitting,
  withPlanMovedSaid,
  withPlantingCount,
  withPlantingMovedToSpace,
  withRestedWhileAway,
  withRestOffered,
  withSpaceName,
  withSpaceResting,
  withSpaceSun,
  withSpacePurpose,
  withStillTending,
  withSupplyMarked,
  type ContainerSize,
  type MovedPlace,
  type GardenFitting,
  type Season,
} from '../model/season';
import { ANSWER_BEFORE_KEY, ANSWER_REVERSALS_KEY, SEASON_KEY } from '../device/device-keys';
import {
  NO_REVERSALS,
  reversalsBetween,
  reversalsFrom,
  sameReversal,
  type Reversal,
} from '../model/reversals';
import { answerSettles } from '../model/answer-log';
import type { Answer } from '../model/job-answer';
import { useSettledJobs } from './answers';
import type { WireSeededSeason } from '../generated/seeded-season';
import { withGrowth } from './grown';
import { withObservations, type Observation } from './observed';
import { withResowings, type Resowing } from './resown';
import { withOneTimeJobs, type OneTimeJob } from './once';
import { withPickingAnswers, type PickingAnswers } from './picking';
import type { Removal } from '../model/what-goes';
import { withoutRemoved } from './gone';
import { withStageCorrected, type StageCorrection } from './corrected';
import { withPlantingEnded, type Ending } from './ended';
import { withCheckInApplied, withCheckInSpoken, type CheckInChanges } from './checked-in';
import {
  correctedSeason,
  endedSeason,
  recontainedSeason,
  refittedSeason,
  relocatedSeason,
  reforecastSeason,
  removedSeason,
  repickedSeason,
  replannedSeason,
  resettledSeason,
  resownSeason,
  restagedSeason,
  restedSeason,
  restockedSeason,
  retimedSeason,
  reshadedSeason,
  rewateredSeason,
  reworkedSeason,
  sownAgainSeason,
  takenBackSeason,
  type ReplanInput,
} from './replan';
import {
  answerBefore,
  answersBeforeFrom,
  answersBeforeOn,
  withAfterPinned,
  withAnswerTakenBack,
  NOTHING_BEFORE,
  type AnswerBefore,
  type AnswersBefore,
} from './taken-back';
import { withInvestment } from './retimed';
import { withStockings, type Stocking } from './stocked';
import { forecastStillReaches, withSowings, type Sown } from './sown';
import { withShadings, type Shading } from './shaded';
import { withWaterings, type Watering } from './watered';
import { withWorkDone, type WorkDone } from './worked';

export interface SeasonHandle {
  readonly season: Season | null;
  readonly shown: Season | null;
  readonly reading: boolean;
  readonly plant: (season: WireSeededSeason) => void;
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
  readonly settle: (jobs: readonly OneTimeJob[], today: CalendarDay) => void;
  readonly pick: (answers: readonly PickingAnswers[], today: CalendarDay) => void;
  readonly water: (waterings: readonly Watering[], today: CalendarDay) => void;
  readonly shade: (shadings: readonly Shading[], today: CalendarDay) => void;
  readonly grow: (today: CalendarDay, awaySince: CalendarDay | null) => void;
  readonly refreshForecast: (refreshed: RefreshedForecast) => void;
  readonly remove: (removal: Removal, today: CalendarDay) => void;
  readonly holdRemoval: (removal: Removal, today: CalendarDay) => void;
  readonly releaseRemoval: (removal: Removal) => void;
  readonly end: (ending: Ending, today: CalendarDay) => void;
  readonly correctStage: (correction: StageCorrection, today: CalendarDay) => void;
  readonly keepBefore: (taskIds: readonly string[], answeredOn: CalendarDay) => void;
  readonly changeable: (today: CalendarDay) => ReadonlySet<string>;
  readonly takeBack: (taskId: string, answer: Answer, today: CalendarDay) => void;
  readonly reversals: readonly Reversal[];
  readonly settleReversals: (settled: readonly Reversal[]) => void;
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
  readonly addContainer: (added: AddedContainer) => void;
  readonly movePlanting: (
    spaceId: string,
    plantingId: string,
    destination: { readonly spaceId: string; readonly containerId: string },
    today: CalendarDay,
  ) => void;
  readonly sayPlanMoved: (today: CalendarDay) => void;
  readonly moveBeds: (moved: MovedBeds) => void;
  readonly setTimeInvestment: (investment: TimeInvestment, today: CalendarDay) => void;
  readonly saveFailed: boolean;
}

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

const SeasonContext = createContext<SeasonHandle | null>(null);

// A `Date` does not survive `JSON.stringify` and back, so what is stored is the wire shape rather than the drawn season.
async function readStored(): Promise<WireSeededSeason | null> {
  try {
    const raw = await AsyncStorage.getItem(SEASON_KEY);
    if (raw === null) return null;
    return storedSeasonFrom(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function SeasonProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const [wire, setWire] = useState<WireSeededSeason | null>(null);
  const [reading, setReading] = useState(true);
  const [saveFailed, setSaveFailed] = useState(false);
  const settled = useSettledJobs();
  const answered = useRef(settled);
  useEffect(() => {
    answered.current = settled;
  }, [settled]);
  const opened = useRef<WireSeededSeason | null>(null);
  const [held, setHeld] = useState<readonly HeldRemoval[]>([]);
  const latest = useRef(wire);
  useEffect(() => {
    latest.current = wire;
  }, [wire]);
  const [befores, changeBefores] = useStoredOnPhone(
    ANSWER_BEFORE_KEY,
    answersBeforeFrom,
    NOTHING_BEFORE,
    beforesKept,
  );
  const [reversals, changeReversals] = useStoredOnPhone(
    ANSWER_REVERSALS_KEY,
    reversalsFrom,
    NO_REVERSALS,
    reversalsKept,
  );

  useEffect(() => {
    let alive = true;
    void readStored().then((stored) => {
      if (!alive) return;
      opened.current = stored;
      setWire(stored);
      setReading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (reading) return;
    let alive = true;
    if (wire === null) {
      void AsyncStorage.removeItem(SEASON_KEY).catch(() => {
        if (alive) setSaveFailed(true);
      });
      return () => {
        alive = false;
      };
    }
    if (wire === opened.current) return;
    void AsyncStorage.setItem(SEASON_KEY, JSON.stringify(wire))
      .then(() => {
        if (alive) setSaveFailed(false);
      })
      .catch(() => {
        if (alive) setSaveFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [reading, wire]);

  const plant = (planted: WireSeededSeason): void => {
    setWire(planted);
    setReading(false);
  };

  const setSpaceName = (spaceId: string, name: string): void => {
    setWire((current) => (current === null ? current : withSpaceName(current, spaceId, name)));
  };

  const setContainerLabel = (spaceId: string, containerId: string, label: string): void => {
    setWire((current) =>
      current === null ? current : withContainerLabel(current, spaceId, containerId, label),
    );
  };

  const setCount = (
    spaceId: string,
    plantingId: string,
    next: (count: number) => PositiveInt,
  ): void => {
    setWire((current) =>
      current === null ? current : withPlantingCount(current, spaceId, plantingId, next),
    );
  };

  const addSpace = (added: AddedSpace): void => {
    setWire((current) =>
      current === null ? current : withSpace(current, added, answered.current),
    );
  };

  const addPlanting = (added: AddedPlantings): void => {
    setWire((current) =>
      current === null ? current : withPlantings(current, added, answered.current),
    );
  };

  const sow = (sown: Sown, today: CalendarDay): void => {
    setWire((current) =>
      current === null ? current : withSown(current, sown, today, answered.current),
    );
  };

  const stock = (stockings: readonly Stocking[], today: CalendarDay): void => {
    setWire((current) =>
      current === null ? current : withStocked(current, stockings, today, answered.current),
    );
  };

  const remove = (removal: Removal, today: CalendarDay): void => {
    setWire((current) =>
      current === null ? current : withRemoved(current, removal, today, answered.current),
    );
  };

  const holdRemoval = (removal: Removal, today: CalendarDay): void => {
    setHeld((current) => [...current, { removal, today }]);
  };

  const releaseRemoval = (removal: Removal): void => {
    setHeld((current) => current.filter((one) => one.removal !== removal));
  };

  const end = (ending: Ending, today: CalendarDay): void => {
    setWire((current) =>
      current === null ? current : withEnded(current, ending, today, answered.current),
    );
  };

  const correctStage = (correction: StageCorrection, today: CalendarDay): void => {
    pinAfter([correction.plantingId]);
    setWire((current) =>
      current === null ? current : withCorrected(current, correction, today, answered.current),
    );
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
      const owed = reversalsBetween(current.spaces, withAnswerTakenBack(current, before).spaces);
      if (owed.length > 0) changeReversals((held) => [...held, ...owed]);
    }
    const settled = answeredWith(answered.current, taskId, answerSettles(answer));
    setWire((current) =>
      current === null ? current : withTakenBack(current, before, today, settled),
    );
  };

  const settleReversals = (settled: readonly Reversal[]): void => {
    if (settled.length === 0) return;
    changeReversals((held) =>
      held.filter((reversal) => !settled.some((one) => sameReversal(one, reversal))),
    );
  };

  const checkIn = (changes: CheckInChanges, today: CalendarDay): void => {
    pinAfter(changes.corrections.map((correction) => correction.plantingId));
    setWire((current) =>
      current === null ? current : withCheckedIn(current, changes, today, answered.current),
    );
  };

  const rest = (spaceId: string, since: CalendarDay | null, today: CalendarDay): void => {
    setWire((current) =>
      current === null
        ? current
        : rebuiltAround(
            current,
            withSpaceResting(current, spaceId, since),
            today,
            restedSeason,
            answered.current,
          ),
    );
  };

  const restContainer = (
    spaceId: string,
    containerId: string,
    since: CalendarDay | null,
    today: CalendarDay,
  ): void => {
    setWire((current) =>
      current === null
        ? current
        : rebuiltAround(
            current,
            withContainerResting(current, spaceId, containerId, since),
            today,
            restedSeason,
            answered.current,
          ),
    );
  };

  const restWhileAway = (spaceIds: readonly string[], today: CalendarDay): void => {
    setWire((current) => {
      if (current === null) return current;
      const rested = withRestedWhileAway(current, spaceIds, today);
      return rested === current
        ? current
        : rebuiltAround(current, rested, today, restedSeason, answered.current);
    });
  };

  const sayRestOffered = (spaceId: string, today: CalendarDay): void => {
    setWire((current) => (current === null ? current : withRestOffered(current, spaceId, today)));
  };

  const sayStillTending = (spaceId: string, today: CalendarDay): void => {
    setWire((current) => (current === null ? current : withStillTending(current, spaceId, today)));
  };

  const setSun = (spaceId: string, hours: number | undefined, shade: ShadeLevel): void => {
    setWire((current) =>
      current === null ? current : withSpaceSun(current, spaceId, hours, shade),
    );
  };

  const setPurpose = (spaceId: string, purpose: SpacePurpose): void => {
    setWire((current) =>
      current === null ? current : withSpacePurpose(current, spaceId, purpose),
    );
  };

  const setFitting = (spaceId: string, fitted: GardenFitting, today: CalendarDay): void => {
    setWire((current) =>
      current === null
        ? current
        : rebuiltAround(
            current,
            withFitting(current, spaceId, fitted),
            today,
            refittedSeason,
            answered.current,
          ),
    );
  };

  const setContainerSize = (
    spaceId: string,
    containerId: string,
    size: ContainerSize,
    today: CalendarDay,
  ): void => {
    setWire((current) =>
      current === null
        ? current
        : rebuiltAround(
            current,
            withContainerSize(current, spaceId, containerId, size),
            today,
            recontainedSeason,
            answered.current,
          ),
    );
  };

  const setContainerCount = (
    spaceId: string,
    containerId: string,
    quantity: PositiveInt,
    today: CalendarDay,
  ): void => {
    setWire((current) =>
      current === null
        ? current
        : rebuiltAround(
            current,
            withContainerQuantity(current, spaceId, containerId, quantity),
            today,
            recontainedSeason,
            answered.current,
          ),
    );
  };

  const setContainerFilled = (
    spaceId: string,
    containerId: string,
    filled: boolean,
    today: CalendarDay,
  ): void => {
    setWire((current) =>
      current === null
        ? current
        : rebuiltAround(
            current,
            withContainerFilled(current, spaceId, containerId, filled),
            today,
            recontainedSeason,
            answered.current,
          ),
    );
  };

  const addContainer = (added: AddedContainer): void => {
    setWire((current) =>
      current === null
        ? current
        : rebuiltAround(
            current,
            withContainerAdded(current, added.spaceId, added.container, added.growing, added.crops),
            added.today,
            recontainedSeason,
            answered.current,
          ),
    );
  };

  const movePlanting = (
    spaceId: string,
    plantingId: string,
    destination: { readonly spaceId: string; readonly containerId: string },
    today: CalendarDay,
  ): void => {
    setWire((current) =>
      current === null
        ? current
        : rebuiltAround(
            current,
            withPlantingMovedToSpace(
              current,
              spaceId,
              plantingId,
              destination.spaceId,
              destination.containerId,
            ),
            today,
            recontainedSeason,
            answered.current,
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
    setWire((current) =>
      current === null ? current : withSupplyMarked(current, spaceId, plantingId, supply, mark),
    );
  };

  const observe = (observations: readonly Observation[], today: CalendarDay): void => {
    setWire((current) =>
      current === null ? current : withObserved(current, observations, today, answered.current),
    );
  };

  const resow = (resowings: readonly Resowing[], today: CalendarDay): void => {
    setWire((current) =>
      current === null ? current : withResown(current, resowings, today, answered.current),
    );
  };

  const work = (done: readonly WorkDone[], today: CalendarDay): void => {
    setWire((current) =>
      current === null ? current : withWorked(current, done, today, answered.current),
    );
  };

  const settle = (jobs: readonly OneTimeJob[], today: CalendarDay): void => {
    setWire((current) =>
      current === null ? current : withSettled(current, jobs, today, answered.current),
    );
  };

  const pick = (answers: readonly PickingAnswers[], today: CalendarDay): void => {
    setWire((current) =>
      current === null ? current : withPicked(current, answers, today, answered.current),
    );
  };

  const water = (waterings: readonly Watering[], today: CalendarDay): void => {
    setWire((current) =>
      current === null ? current : withWatered(current, waterings, today, answered.current),
    );
  };

  const shade = (shadings: readonly Shading[], today: CalendarDay): void => {
    setWire((current) =>
      current === null ? current : withShaded(current, shadings, today, answered.current),
    );
  };

  const grow = (today: CalendarDay, awaySince: CalendarDay | null): void => {
    setWire((current) => (current === null ? current : withGrowth(current, today, awaySince)));
  };

  const refreshForecast = (refreshed: RefreshedForecast): void => {
    setWire((current) =>
      current === null ? current : withForecast(current, refreshed, answered.current),
    );
  };

  const sayPlanMoved = (today: CalendarDay): void => {
    setWire((current) => (current === null ? current : withPlanMovedSaid(current, today)));
  };

  const moveBeds = (moved: MovedBeds): void => {
    setWire((current) =>
      current === null ? current : withBedsMoved(current, moved, answered.current),
    );
  };

  const setTimeInvestment = (investment: TimeInvestment, today: CalendarDay): void => {
    setWire((current) =>
      current === null
        ? current
        : rebuiltAround(
            current,
            withInvestment(current, investment),
            today,
            retimedSeason,
            answered.current,
          ),
    );
  };

  const season = wire === null ? null : seasonFromWire(wire);
  const shownWire = useMemo(() => withHeldRemovals(wire, held, settled), [wire, held, settled]);
  const shown = shownWire === null || shownWire === wire ? season : seasonFromWire(shownWire);

  return (
    <SeasonContext.Provider
      value={{
        season,
        shown,
        reading,
        plant,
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
        settle,
        pick,
        water,
        shade,
        remove,
        holdRemoval,
        releaseRemoval,
        end,
        correctStage,
        keepBefore,
        changeable,
        takeBack,
        reversals,
        settleReversals,
        checkIn,
        grow,
        refreshForecast,
        sayPlanMoved,
        moveBeds,
        setTimeInvestment,
        saveFailed,
      }}
    >
      {children}
    </SeasonContext.Provider>
  );
}

function withSpace(
  current: WireSeededSeason,
  added: AddedSpace,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  return replannedSeason({
    wire: current,
    spaces: [...current.spaces, added.space],
    crops: new Map([...Object.entries(current.crops), ...added.crops]),
    forecast: added.forecast,
    today: added.today,
    answered,
    added: { noun: 'space', count: 1 },
  });
}

function withPlantings(
  current: WireSeededSeason,
  added: AddedPlantings,
  answered: ReadonlySet<string>,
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
    added: { noun: 'plant', count: added.plantings.length },
  });
}

function withSown(
  current: WireSeededSeason,
  sown: Sown,
  today: CalendarDay,
  answered: ReadonlySet<string>,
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
  });
}

function withStocked(
  current: WireSeededSeason,
  stockings: readonly Stocking[],
  today: CalendarDay,
  answered: ReadonlySet<string>,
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
  });
}

function withObserved(
  current: WireSeededSeason,
  observations: readonly Observation[],
  today: CalendarDay,
  answered: ReadonlySet<string>,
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
  });
}

function withResown(
  current: WireSeededSeason,
  resowings: readonly Resowing[],
  today: CalendarDay,
  answered: ReadonlySet<string>,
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
  });
}

function withWorked(
  current: WireSeededSeason,
  done: readonly WorkDone[],
  today: CalendarDay,
  answered: ReadonlySet<string>,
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
  });
}

function withSettled(
  current: WireSeededSeason,
  jobs: readonly OneTimeJob[],
  today: CalendarDay,
  answered: ReadonlySet<string>,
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
  });
}

function withPicked(
  current: WireSeededSeason,
  answers: readonly PickingAnswers[],
  today: CalendarDay,
  answered: ReadonlySet<string>,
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
  });
}

function withWatered(
  current: WireSeededSeason,
  waterings: readonly Watering[],
  today: CalendarDay,
  answered: ReadonlySet<string>,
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
  });
}

function withShaded(
  current: WireSeededSeason,
  shadings: readonly Shading[],
  today: CalendarDay,
  answered: ReadonlySet<string>,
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
  });
}

function withBedsMoved(
  current: WireSeededSeason,
  moved: MovedBeds,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const relocated = withBedsPlace(current, moved);
  return relocatedSeason({
    wire: relocated,
    spaces: relocated.spaces,
    crops: new Map(Object.entries(relocated.crops)),
    forecast: moved.forecast,
    today: moved.today,
    answered,
  });
}

function withForecast(
  current: WireSeededSeason,
  refreshed: RefreshedForecast,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  return reforecastSeason({
    wire: current,
    spaces: current.spaces,
    crops: new Map(Object.entries(current.crops)),
    forecast: refreshed.forecast,
    today: refreshed.today,
    awaySince: refreshed.awaySince,
    answered,
  });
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

function withRemoved(
  current: WireSeededSeason,
  removal: Removal,
  today: CalendarDay,
  answered: ReadonlySet<string>,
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
  });
}

interface HeldRemoval {
  readonly removal: Removal;
  readonly today: CalendarDay;
}

function withHeldRemovals(
  wire: WireSeededSeason | null,
  held: readonly HeldRemoval[],
  answered: ReadonlySet<string>,
): WireSeededSeason | null {
  return held.reduce<WireSeededSeason | null>((shown, { removal, today }) => {
    if (shown === null) return shown;
    if (removal.kind === 'planting' && removal.ending !== undefined) {
      const { spaceId, plantingId, ending } = removal;
      return withEnded(shown, { spaceId, plantingId, ending, on: today }, today, answered);
    }
    return withRemoved(shown, removal, today, answered) ?? shown;
  }, wire);
}

function withEnded(
  current: WireSeededSeason,
  ending: Ending,
  today: CalendarDay,
  answered: ReadonlySet<string>,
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
  });
}

function withCorrected(
  current: WireSeededSeason,
  correction: StageCorrection,
  today: CalendarDay,
  answered: ReadonlySet<string>,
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
  });
}

function withTakenBack(
  current: WireSeededSeason,
  before: AnswerBefore,
  today: CalendarDay,
  answered: ReadonlySet<string>,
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
  });
}

function answeredWith(
  answered: ReadonlySet<string>,
  taskId: string,
  settles: boolean,
): ReadonlySet<string> {
  const next = new Set(answered);
  if (settles) next.add(taskId);
  else next.delete(taskId);
  return next;
}

function beforesKept(read: AnswersBefore, held: AnswersBefore): AnswersBefore {
  return { ...read, ...held };
}

function reversalsKept(read: readonly Reversal[], held: readonly Reversal[]): readonly Reversal[] {
  return [...read, ...held];
}

function useStoredOnPhone<TStored>(
  key: string,
  readFrom: (raw: string | null) => TStored,
  empty: TStored,
  merged: (read: TStored, held: TStored) => TStored,
): readonly [TStored, (change: (stored: TStored) => TStored) => void] {
  const [value, setValue] = useState<TStored | null>(null);
  const stored = useRef<TStored | null>(null);

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(key).then((raw) => {
      if (!alive) return;
      const read = readFrom(raw);
      stored.current = read;
      setValue((current) => (current === null ? read : merged(read, current)));
    });
    return () => {
      alive = false;
    };
  }, [key, readFrom, merged]);

  useEffect(() => {
    if (value === null || stored.current === null || value === stored.current) return;
    stored.current = value;
    AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {
      // Storage refused.
    });
  }, [key, value]);

  return [
    value ?? empty,
    (change) => {
      setValue((current) => change(current ?? empty));
    },
  ];
}

function withCheckedIn(
  current: WireSeededSeason,
  changes: CheckInChanges,
  today: CalendarDay,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  const checked = withCheckInApplied(current, changes, answered);
  return withCheckInSpoken(
    replannedAfterCheckIn(current, checked, today, answered),
    changes,
    today,
  );
}

function replannedAfterCheckIn(
  current: WireSeededSeason,
  checked: WireSeededSeason,
  today: CalendarDay,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  if (checked === current || !forecastStillReaches(checked, today)) return checked;
  return correctedSeason({
    wire: checked,
    spaces: checked.spaces,
    crops: new Map(Object.entries(checked.crops)),
    forecast: checked.forecast,
    today,
    answered,
  });
}

function rebuiltAround(
  current: WireSeededSeason,
  changed: WireSeededSeason,
  today: CalendarDay,
  rebuild: (input: ReplanInput) => WireSeededSeason,
  answered: ReadonlySet<string>,
): WireSeededSeason {
  if (changed === current || !forecastStillReaches(changed, today)) return changed;
  return rebuild({
    wire: changed,
    spaces: changed.spaces,
    crops: new Map(Object.entries(changed.crops)),
    forecast: changed.forecast,
    today,
    answered,
  });
}
