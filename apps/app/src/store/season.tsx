import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  CalendarDay,
  PositiveInt,
  ReadinessMark,
  ShadeLevel,
  SpacePurpose,
  SupplyKind,
  TimeInvestment,
} from '@trellis/domain';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';

import {
  seasonFromWire,
  storedSeasonFrom,
  withContainerAdded,
  withContainerFilled,
  withContainerLabel,
  withContainerQuantity,
  withWireContainerResting,
  withContainerSize,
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
import type { WireSeededSeason } from '../model/wire-season';
import { withGrowth } from './grown';
import type { Observation } from './observed';
import type { Resowing } from './resown';
import type { OneTimeJob } from './once';
import type { PickingAnswers } from './picking';
import type { Removal } from '../model/what-goes';
import type { StageCorrection } from './corrected';
import type { Ending } from './ended';
import type { CheckInChanges } from './checked-in';
import { recontainedSeason, refittedSeason, restedSeason, retimedSeason } from './replan';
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
  reversalsKept,
  withBedsMoved,
  withCheckedIn,
  withCorrected,
  withEnded,
  withForecast,
  withHeldRemovals,
  withObserved,
  withPicked,
  withPlantings,
  withRemoved,
  withResown,
  withSettled,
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
  type HeldRemoval,
  type MovedBeds,
  type RefreshedForecast,
} from './season-folds';
import { ignoreFailure } from '../crash/log';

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

  const update = (fold: (current: WireSeededSeason) => WireSeededSeason | null): void => {
    setWire((current) => (current === null ? current : fold(current)));
  };

  const plant = (planted: WireSeededSeason): void => {
    setWire(planted);
    setReading(false);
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
    update((current) => withSpace(current, added, answered.current));
  };

  const addPlanting = (added: AddedPlantings): void => {
    update((current) => withPlantings(current, added, answered.current));
  };

  const sow = (sown: Sown, today: CalendarDay): void => {
    update((current) => withSown(current, sown, today, answered.current));
  };

  const stock = (stockings: readonly Stocking[], today: CalendarDay): void => {
    update((current) => withStocked(current, stockings, today, answered.current));
  };

  const remove = (removal: Removal, today: CalendarDay): void => {
    update((current) => withRemoved(current, removal, today, answered.current));
  };

  const holdRemoval = (removal: Removal, today: CalendarDay): void => {
    setHeld((current) => [...current, { removal, today }]);
  };

  const releaseRemoval = (removal: Removal): void => {
    setHeld((current) => current.filter((one) => one.removal !== removal));
  };

  const end = (ending: Ending, today: CalendarDay): void => {
    update((current) => withEnded(current, ending, today, answered.current));
  };

  const correctStage = (correction: StageCorrection, today: CalendarDay): void => {
    pinAfter([correction.plantingId]);
    update((current) => withCorrected(current, correction, today, answered.current));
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
    update((current) => withTakenBack(current, before, today, settled));
  };

  const settleReversals = (settled: readonly Reversal[]): void => {
    if (settled.length === 0) return;
    changeReversals((held) =>
      held.filter((reversal) => !settled.some((one) => sameReversal(one, reversal))),
    );
  };

  const checkIn = (changes: CheckInChanges, today: CalendarDay): void => {
    pinAfter(changes.corrections.map((correction) => correction.plantingId));
    update((current) => withCheckedIn(current, changes, today, answered.current));
  };

  const rest = (spaceId: string, since: CalendarDay | null, today: CalendarDay): void => {
    update((current) =>
      rebuiltAround(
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
    update((current) =>
      rebuiltAround(
        current,
        withWireContainerResting(current, spaceId, containerId, since),
        today,
        restedSeason,
        answered.current,
      ),
    );
  };

  const restWhileAway = (spaceIds: readonly string[], today: CalendarDay): void => {
    setWire((current) => {
      if (current === null) return current;
      const rested = withWireRestedWhileAway(current, spaceIds, today);
      return rested === current
        ? current
        : rebuiltAround(current, rested, today, restedSeason, answered.current);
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
    update((current) =>
      rebuiltAround(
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
    update((current) =>
      rebuiltAround(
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
    update((current) =>
      rebuiltAround(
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
    update((current) =>
      rebuiltAround(
        current,
        withContainerFilled(current, spaceId, containerId, filled),
        today,
        recontainedSeason,
        answered.current,
      ),
    );
  };

  const addContainer = (added: AddedContainer): void => {
    update((current) =>
      rebuiltAround(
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
    update((current) =>
      rebuiltAround(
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
    update((current) => withSupplyMarked(current, spaceId, plantingId, supply, mark));
  };

  const observe = (observations: readonly Observation[], today: CalendarDay): void => {
    update((current) => withObserved(current, observations, today, answered.current));
  };

  const resow = (resowings: readonly Resowing[], today: CalendarDay): void => {
    update((current) => withResown(current, resowings, today, answered.current));
  };

  const work = (done: readonly WorkDone[], today: CalendarDay): void => {
    update((current) => withWorked(current, done, today, answered.current));
  };

  const settle = (jobs: readonly OneTimeJob[], today: CalendarDay): void => {
    update((current) => withSettled(current, jobs, today, answered.current));
  };

  const pick = (answers: readonly PickingAnswers[], today: CalendarDay): void => {
    update((current) => withPicked(current, answers, today, answered.current));
  };

  const water = (waterings: readonly Watering[], today: CalendarDay): void => {
    update((current) => withWatered(current, waterings, today, answered.current));
  };

  const shade = (shadings: readonly Shading[], today: CalendarDay): void => {
    update((current) => withShaded(current, shadings, today, answered.current));
  };

  const grow = (today: CalendarDay, awaySince: CalendarDay | null): void => {
    update((current) => withGrowth(current, today, awaySince));
  };

  const refreshForecast = (refreshed: RefreshedForecast): void => {
    update((current) => withForecast(current, refreshed, answered.current));
  };

  const sayPlanMoved = (today: CalendarDay): void => {
    update((current) => withPlanMovedSaid(current, today));
  };

  const moveBeds = (moved: MovedBeds): void => {
    update((current) => withBedsMoved(current, moved, answered.current));
  };

  const setTimeInvestment = (investment: TimeInvestment, today: CalendarDay): void => {
    update((current) =>
      rebuiltAround(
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
    AsyncStorage.setItem(key, JSON.stringify(value)).catch(ignoreFailure);
  }, [key, value]);

  return [
    value ?? empty,
    (change) => {
      setValue((current) => change(current ?? empty));
    },
  ];
}
