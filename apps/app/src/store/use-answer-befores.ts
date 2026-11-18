import type { CalendarDay, SensorRainDay } from '@trellis/domain';
import type { RefObject } from 'react';

import { ANSWER_BEFORE_KEY } from '../device/device-keys';
import { useStoredOnPhone } from '../device/use-stored-on-phone';
import { countsAsAnswered } from '../model/answer-log';
import type { Answer } from '../model/job-answer';
import { reversalsBetween, type Reversal } from '../model/reversals';
import type { WireSeededSeason } from '../model/wire-season';
import {
  beforesKept,
  withAnswered,
  withoutAnswered,
  withTakenBack,
  type SeasonUpdate,
} from './season-folds';
import {
  answersBefore,
  answersBeforeFrom,
  answersBeforeOn,
  withAftersPinned,
  withAnswerTakenBack,
  NOTHING_BEFORE,
  type AnswerBefore,
} from './taken-back';

export interface SeasonAccess {
  readonly latest: RefObject<WireSeededSeason | null>;
  readonly answered: RefObject<ReadonlySet<string>>;
  readonly sensorDays: RefObject<readonly SensorRainDay[]>;
  readonly update: SeasonUpdate;
  readonly owe: (owed: readonly Reversal[]) => void;
}

export interface AnswerBeforesHandle {
  readonly keepBefore: (taskIds: readonly string[], answeredOn: CalendarDay) => void;
  readonly pinAfter: (plantingIds: readonly string[]) => void;
  readonly changeable: (today: CalendarDay) => ReadonlySet<string>;
  readonly takeBack: (taskId: string, answer: Answer, today: CalendarDay) => void;
}

interface TakenBack {
  readonly taskId: string;
  readonly answer: Answer;
  readonly today: CalendarDay;
  readonly before: AnswerBefore;
}

/**
 * Hands the replay the answered set after the change, not the store's, which still counts the
 * answer being taken back.
 */
function restoreBefore(season: SeasonAccess, { taskId, answer, today, before }: TakenBack): void {
  const current = season.latest.current;
  if (current !== null) {
    season.owe(reversalsBetween(current.spaces, withAnswerTakenBack(current, before).spaces));
  }
  const answeredAfter = countsAsAnswered(answer)
    ? withAnswered(season.answered.current, taskId)
    : withoutAnswered(season.answered.current, taskId);
  season.update((wire) =>
    withTakenBack(wire, before, {
      today,
      answered: answeredAfter,
      sensorDays: season.sensorDays.current,
    }),
  );
}

export function useAnswerBefores(season: SeasonAccess): AnswerBeforesHandle {
  const [befores, changeBefores] = useStoredOnPhone(
    ANSWER_BEFORE_KEY,
    answersBeforeFrom,
    NOTHING_BEFORE,
    beforesKept,
  );
  return {
    keepBefore: (taskIds, answeredOn) => {
      const current = season.latest.current;
      if (current === null) return;
      const kept = answersBefore(current, taskIds, answeredOn);
      if (Object.keys(kept).length === 0) return;
      changeBefores((stored) => answersBeforeOn({ ...stored, ...kept }, answeredOn));
    },
    pinAfter: (plantingIds) => {
      const current = season.latest.current;
      if (current === null || plantingIds.length === 0) return;
      changeBefores((stored) => withAftersPinned(stored, current, plantingIds));
    },
    changeable: (today) => new Set(Object.keys(answersBeforeOn(befores, today))),
    takeBack: (taskId, answer, today) => {
      const before = answersBeforeOn(befores, today)[taskId];
      if (before === undefined) return;
      changeBefores((stored) =>
        Object.fromEntries(Object.entries(stored).filter(([id]) => id !== taskId)),
      );
      restoreBefore(season, { taskId, answer, today, before });
    },
  };
}
