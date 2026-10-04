import type { StageKey } from '@trellis/domain';
import { useEffect, useState } from 'react';

import type { DayHandle } from '../day/use-day';
import { deviceDateOf } from '../model/calendar';
import { useClock } from '../device/use-clock';
import { useSeasonStore } from '../store/season';
import {
  awayCheckInFor,
  checkInChanges,
  withAnswer,
  withEverythingGone,
  withStage,
  type CheckIn,
  type CheckInAnswer,
  type CheckInPicks,
  type CheckInSpace,
} from './check-in';

export interface CheckInHandle {
  readonly picks: CheckInPicks;
  readonly answer: (plantingId: string, answer: CheckInAnswer) => void;
  readonly stage: (plantingId: string, stage: StageKey) => void;
  readonly allGone: (space: CheckInSpace) => void;
  readonly save: () => void;
}

export function useCheckInAnswers(checkIn: CheckIn): CheckInHandle {
  const store = useSeasonStore();
  const today = deviceDateOf(useClock());
  const [picks, setPicks] = useState<CheckInPicks>(() => new Map());

  return {
    picks,
    answer: (plantingId, answer) => {
      setPicks((held) => withAnswer(held, plantingId, answer));
    },
    stage: (plantingId, stage) => {
      setPicks((held) => withStage(held, plantingId, stage));
    },
    allGone: (space) => {
      setPicks((held) => withEverythingGone(held, space));
    },
    save: () => {
      const changes = checkInChanges(checkIn, picks, today);
      for (const ending of changes.endings) store.end(ending, today);
      for (const correction of changes.corrections) store.correctStage(correction, today);
    },
  };
}

export function useAwayCheckIn(day: DayHandle): CheckIn | null {
  const checkIn = awayCheckInFor(day.season, day.checkIn, day.today);
  const nothingToAsk = day.checkInOwed && checkIn === null;
  const { finishCheckIn } = day;

  useEffect(() => {
    if (nothingToAsk) finishCheckIn();
  }, [nothingToAsk, finishCheckIn]);

  return checkIn;
}
