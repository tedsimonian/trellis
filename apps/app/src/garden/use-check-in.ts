import type { StageKey } from '@trellis/domain';
import { useEffect, useState } from 'react';

import type { DayHandle } from '../day/use-day';
import { deviceDateOf } from '../model/calendar';
import { useClock } from '../device/use-clock';
import { useSeasonStore } from '../store/season';
import {
  awayCheckInFor,
  checkInChanges,
  withCheckInAnswer,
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
      setPicks((current) => withCheckInAnswer(current, plantingId, answer));
    },
    stage: (plantingId, stage) => {
      setPicks((current) => withStage(current, plantingId, stage));
    },
    allGone: (space) => {
      setPicks((current) => withEverythingGone(current, space));
    },
    save: () => {
      store.checkIn(checkInChanges(checkIn, picks, today), today);
    },
  };
}

export function useAwayCheckIn(day: DayHandle): CheckIn | null {
  const { grownOn } = useSeasonStore();
  const checkIn = awayCheckInFor(day.season, day.checkIn, day.today);
  const nothingToAsk = day.checkInOwed && checkIn === null && grownOn === day.today;
  const asked = checkIn !== null;
  const { finishCheckIn, markCheckInShown } = day;

  useEffect(() => {
    if (nothingToAsk) finishCheckIn();
  }, [nothingToAsk, finishCheckIn]);

  useEffect(() => {
    if (asked) markCheckInShown();
  }, [asked, markCheckInShown]);

  return checkIn;
}
