import type { CalendarDay, UnitPreferences } from '@trellis/domain';

import { isOnLastDay } from '../day/window';
import { deviceDateOf } from '../model/calendar';
import { revivedCard, wireCard } from '../model/answered-cards';
import { candidatesById, lastForecastDateBy } from '../model/season';
import { noticeFor, type Notice } from '../model/notice';
import { useReachability } from '../device/use-reachability';
import { useRecord } from '../store/answer-record';
import { useClock } from '../device/use-clock';
import { useSeason, useSeasonStore } from '../store/season';
import { useSnackbar } from '../ui/snackbar';
import { bookChrome, bookRows, type DiaryChrome, type DiaryRow } from './book';
import { ANSWER_CHANGED, type CHANGED_TO } from './copy';

export type ChangedTo = keyof typeof CHANGED_TO;

export interface DiaryHandle {
  readonly chrome: DiaryChrome;
  readonly rows: readonly DiaryRow[] | null;
  readonly notice: Notice | null;
  readonly today: CalendarDay;
  readonly retry: () => void;
  readonly change: (taskId: string, to: ChangedTo) => void;
  readonly isOnLastDay: (taskId: string) => boolean;
}

export function useDiary(units: UnitPreferences): DiaryHandle {
  const SEASON = useSeason();
  const clock = useClock();
  const today = deviceDateOf(clock);
  const reachability = useReachability();
  const record = useRecord();
  const store = useSeasonStore();
  const say = useSnackbar();
  const log = record.shown;

  const chrome = bookChrome(SEASON, today);
  const changeable = store.changeable(today);
  const rows =
    log === null ? null : bookRows(SEASON, { log, cards: record.cards, changeable }, today, units);

  const change = (taskId: string, to: ChangedTo): void => {
    const card = candidatesById(SEASON).get(taskId);
    const held = record.hold([{ answer: to, taskId, answeredOn: today }]);
    say(ANSWER_CHANGED, {
      write: () => {
        if (card !== undefined) record.keepCards({ [taskId]: wireCard(card) });
        store.takeBack(taskId, to, today);
        held.write();
      },
      undo: held.undo,
    });
  };

  const notice = noticeFor({
    today,
    lastKnown: lastForecastDateBy(SEASON, today),
    reachability,
    saveFailed: record.saveFailed,
    refusedJob: null,
    replan: null,
    away: null,
  });

  const onLastDay = (taskId: string): boolean => {
    const kept = record.cards[taskId];
    const card =
      candidatesById(SEASON).get(taskId) ?? (kept === undefined ? undefined : revivedCard(kept));
    return card === undefined || isOnLastDay(card, today);
  };

  return { chrome, rows, notice, today, retry: record.retry, change, isOnLastDay: onLastDay };
}
