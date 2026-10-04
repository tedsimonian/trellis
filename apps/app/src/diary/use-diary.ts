import type { CalendarDay, UnitPreferences } from '@trellis/domain';

import { deviceDateOf } from '../model/calendar';
import { lastForecastDateBy } from '../model/season';
import { noticeFor, type Notice } from '../model/notice';
import { useReachability } from '../device/use-reachability';
import { useRecord } from '../store/answers';
import { useClock } from '../device/use-clock';
import { useSeason } from '../store/season';
import { bookChrome, bookRows, type DiaryChrome, type DiaryRow } from './book';

export interface DiaryHandle {
  readonly chrome: DiaryChrome;
  readonly rows: readonly DiaryRow[] | null;
  readonly notice: Notice | null;
  readonly today: CalendarDay;
  readonly retry: () => void;
}

export function useDiary(units: UnitPreferences): DiaryHandle {
  const SEASON = useSeason();
  const clock = useClock();
  const today = deviceDateOf(clock);
  const reachability = useReachability();
  const record = useRecord();
  const log = record.log;

  const chrome = bookChrome(SEASON, today);
  const rows = log === null ? null : bookRows(SEASON, { log, cards: record.cards }, today, units);

  const notice = noticeFor({
    today,
    lastKnown: lastForecastDateBy(SEASON, today),
    reachability,
    saveFailed: record.saveFailed,
    refusedJob: null,
    replan: null,
    away: null,
    offer: null,
    comingBack: null,
  });

  return { chrome, rows, notice, today, retry: record.retry };
}
