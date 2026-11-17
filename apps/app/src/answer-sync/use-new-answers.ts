import type { CalendarDay } from '@trellis/domain';
import { useEffect, useRef } from 'react';

import { deviceDateOf } from '../model/calendar';
import type { Season } from '../model/season';
import { useClock } from '../device/use-clock';
import { useSeasonStore } from '../store/season';

import { useAnswerLog } from '../store/answer-log';
import type { AnswerLog } from '../model/answer-log';
import type { AnsweredCards } from '../model/answered-cards';

export function useNewAnswers(
  act: (season: Season, log: AnswerLog, today: CalendarDay, cards: AnsweredCards) => void,
): void {
  const { season } = useSeasonStore();
  const { log, cards } = useAnswerLog();
  const clock = useClock();
  const acted = useRef<AnswerLog | null>(null);

  useEffect(() => {
    if (season === null || log === null || acted.current === log) return;
    acted.current = log;
    act(season, log, deviceDateOf(clock), cards);
  }, [season, log, clock, cards, act]);
}
